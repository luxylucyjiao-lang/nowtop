// 비슷한 이슈 합치기: 최근 이슈 목록을 AI에 보여주고 "확실히 같은 대상"인 것만 하나로 합친다.
// 예) "Meta outage" + "Instagram outage" + "WhatsApp down" → "Meta outage"
import type { SupabaseClient } from "@supabase/supabase-js";
import { callJson } from "./providers";

const SYSTEM = `You deduplicate topics on a trending-topics website. You get a list of topics (id, English name, category).
Find groups of topics that refer to the SAME real-world subject or event, e.g. "Meta outage", "Instagram outage" and "WhatsApp down" happening together; "Avengers: Doomsday" and "Avengers Doomsday trailer".
Be conservative: do NOT group merely related things (a film and its actor, two different matches of the same team, a game and its sequel, a company and its product in general).
Never group everyday searches about different places (weather, lottery results, exchange rates, fuel prices of different cities or countries); only a named storm or disaster is one shared event.
For each group pick "keep": the id whose name is the best general name. Return JSON {"groups":[{"keep":id,"merge":[ids]}]}; return {"groups":[]} if none.`;

// 띄어쓰기·문장부호만 다른 이름 (예: "범죄도시5" / "범죄도시 5")
// 경기 이름은 팀 순서가 바뀌어도 같은 이름으로 본다 ("A vs B" = "B vs A")
const normName = (s: string) => {
  const n = (x: string) => x.toLowerCase().normalize("NFKC").replace(/[\s\p{P}\p{S}]/gu, "");
  const sides = s.split(/\s+(?:vs\.?|v|대|対|对|พบ)\s+/i);
  return sides.length === 2 ? sides.map(n).sort().join("vs") : n(s);
};

const SAME_NAME_SYSTEM = `You check candidate duplicates on a trending-topics website. Each group holds topics whose names are written almost the same.
For each group decide from the summaries whether they are the SAME real-world subject. Different people with the same name, different matches between the same teams, or different seasons/editions are NOT the same.
For a group that is the same, pick "keep": the id whose English name is most accurate for the subject. Return JSON {"groups":[{"keep":id,"merge":[ids]}]} with only the confirmed groups; {"groups":[]} if none.`;

type Loc = { locale: string; title: string; summary: string | null };

// 이름이 사실상 같은 이슈 후보를 찾아 AI가 설명을 보고 확인한 것만 합친다 (매 수집마다, 후보가 있을 때만 AI 호출)
export async function mergeSameNameTopics(db: SupabaseClient): Promise<{ merged: number; model?: string }> {
  const since = new Date(Date.now() - 72 * 3600e3).toISOString();
  const { data: topics, error } = await db
    .from("topics")
    .select("id, name, category, topic_localizations(locale, title, summary)")
    .gte("last_seen_at", since)
    .limit(1000);
  if (error) throw new Error(`이슈 조회 실패: ${error.message}`);

  // 영어 대표 이름 또는 언어별 이름이 (정규화해서) 같으면 같은 후보 묶음
  const parent = new Map<number, number>();
  const find = (x: number): number => (parent.get(x) === x ? x : find(parent.get(x)!));
  const byKey = new Map<string, number>();
  for (const t of topics ?? []) {
    parent.set(t.id, t.id);
    const keys = [`n:${normName(t.name)}`, ...((t.topic_localizations ?? []) as Loc[]).map((l) => `${l.locale}:${normName(l.title)}`)];
    for (const k of keys) {
      if (k.endsWith(":")) continue;
      const other = byKey.get(k);
      if (other === undefined) byKey.set(k, t.id);
      else parent.set(find(t.id), find(other));
    }
  }
  const groups = new Map<number, typeof topics>();
  for (const t of topics ?? []) groups.set(find(t.id), [...(groups.get(find(t.id)) ?? []), t]);
  const candidates = [...groups.values()].filter((g) => g.length > 1).slice(0, 30);
  if (!candidates.length) return { merged: 0 };

  const input = candidates.map((g) =>
    g.map((t) => {
      const locs = (t.topic_localizations ?? []) as Loc[];
      const en = locs.find((l) => l.locale === "en");
      return { id: t.id, name: t.name, ko: locs.find((l) => l.locale === "ko")?.title, category: t.category, summary: en?.summary ?? "" };
    }),
  );
  const { model, text } = await callJson(SAME_NAME_SYSTEM, JSON.stringify({ groups: input }));
  return applyGroups(db, text, new Map((topics ?? []).map((t) => [t.id, t.name])), model);
}

// AI 응답 검사 후 합치기: 존재하는 id만, 한 id는 한 그룹에만
async function applyGroups(db: SupabaseClient, text: string, names: Map<number, string>, model?: string) {
  let parsed: { groups?: { keep?: unknown; merge?: unknown }[] } = {};
  try {
    parsed = JSON.parse(text);
  } catch {
    return { merged: 0, model };
  }
  const used = new Set<number>();
  const groups: { keep: number; merge: number[] }[] = [];
  for (const g of parsed.groups ?? []) {
    const keep = Number(g.keep);
    const merge = (Array.isArray(g.merge) ? g.merge : []).map(Number).filter((id) => id !== keep && names.has(id) && !used.has(id));
    if (!names.has(keep) || used.has(keep) || !merge.length) continue;
    used.add(keep);
    merge.forEach((id) => used.add(id));
    groups.push({ keep, merge });
  }
  if (!groups.length) return { merged: 0, model };
  for (const g of groups) console.log(`  합침: ${g.merge.map((id) => names.get(id)).join(", ")} → ${names.get(g.keep)}`);
  const { data, error } = await db.rpc("merge_topics", { p_groups: groups });
  if (error) throw new Error(`이슈 합치기 저장 실패: ${error.message}`);
  return { merged: data as number, model };
}

export async function mergeSimilarTopics(db: SupabaseClient): Promise<{ merged: number; model?: string }> {
  // 최근 3일 동안 보인 이슈만 비교 (오래된 이슈는 이미 정리된 것으로 본다)
  const since = new Date(Date.now() - 72 * 3600e3).toISOString();
  const { data: topics, error } = await db
    .from("topics")
    .select("id, name, category")
    .gte("last_seen_at", since)
    .order("last_seen_at", { ascending: false })
    .limit(400);
  if (error) throw new Error(`이슈 조회 실패: ${error.message}`);
  if (!topics || topics.length < 2) return { merged: 0 };

  const { model, text } = await callJson(SYSTEM, JSON.stringify({ topics }));
  return applyGroups(db, text, new Map(topics.map((t) => [t.id, t.name])), model);
}
