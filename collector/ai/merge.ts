// 비슷한 이슈 합치기: 최근 이슈 목록을 AI에 보여주고 "확실히 같은 대상"인 것만 하나로 합친다.
// 예) "Meta outage" + "Instagram outage" + "WhatsApp down" → "Meta outage"
import type { SupabaseClient } from "@supabase/supabase-js";
import { callJson } from "./providers";

const SYSTEM = `You deduplicate topics on a trending-topics website. You get a list of topics (id, English name, category).
Find groups of topics that refer to the SAME real-world subject or event, e.g. "Meta outage", "Instagram outage" and "WhatsApp down" happening together; "Avengers: Doomsday" and "Avengers Doomsday trailer".
Be conservative: do NOT group merely related things (a film and its actor, two different matches of the same team, a game and its sequel, a company and its product in general).
Never group everyday searches about different places (weather, lottery results, exchange rates, fuel prices of different cities or countries); only a named storm or disaster is one shared event.
For each group pick "keep": the id whose name is the best general name. Return JSON {"groups":[{"keep":id,"merge":[ids]}]}; return {"groups":[]} if none.`;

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
  let parsed: { groups?: { keep?: unknown; merge?: unknown }[] } = {};
  try {
    parsed = JSON.parse(text);
  } catch {
    return { merged: 0, model };
  }

  // 검사: 존재하는 id만, 한 id는 한 그룹에만
  const valid = new Set(topics.map((t) => t.id));
  const used = new Set<number>();
  const groups: { keep: number; merge: number[] }[] = [];
  for (const g of parsed.groups ?? []) {
    const keep = Number(g.keep);
    const merge = (Array.isArray(g.merge) ? g.merge : []).map(Number).filter((id) => id !== keep && valid.has(id) && !used.has(id));
    if (!valid.has(keep) || used.has(keep) || !merge.length) continue;
    used.add(keep);
    merge.forEach((id) => used.add(id));
    groups.push({ keep, merge });
  }
  if (!groups.length) return { merged: 0, model };

  const names = new Map(topics.map((t) => [t.id, t.name]));
  for (const g of groups) console.log(`  합침: ${g.merge.map((id) => names.get(id)).join(", ")} → ${names.get(g.keep)}`);

  const { data, error: e } = await db.rpc("merge_topics", { p_groups: groups });
  if (e) throw new Error(`이슈 합치기 저장 실패: ${e.message}`);
  return { merged: data as number, model };
}
