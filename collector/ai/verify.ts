// 이슈에 잘못 묶인 검색어 떼어 내기: 순위에 보이는 이슈마다 묶인 검색어 목록을 AI에 보여주고,
// 확실히 다른 대상인 검색어만 이슈에서 떼어 내고, 바로 다시 분류한다 (원래 이슈로는 다시 묶지 않게 알려 준다).
// 예) "G20" 이슈에 묶인 "stany zjednoczone"(폴란드어 '미국') → 떼어 냄
import type { SupabaseClient } from "@supabase/supabase-js";
import { processPendingKeywords } from "./process";
import { callJson } from "./providers";

const SYSTEM = `You check search terms grouped under topics on a trending-topics website.
Each topic has an English name, a summary and the search terms (id, text, where it trends) grouped under it.
For each topic, list the ids of search terms that are clearly about a DIFFERENT subject, e.g. a plain country name, an unrelated person, song or show.
A term IS about the topic if it is the same subject in another language or script, a translation, a nickname, a news headline or phrase about it, a part of it (a player in a match, an actor or song of the film, a song of the album), or a search people make because of it.
When unsure, keep the term. Return JSON {"stray":[ids]}; {"stray":[]} if all fit.`;

const TOPICS_PER_CALL = 25;

type Kw = { id: number; text: string; topic_id: number };

export async function detachStrayKeywords(db: SupabaseClient): Promise<{ detached: number; model?: string }> {
  // 최신 종합 순위에 보이는 이슈만 확인
  const { data: last } = await db.from("global_rankings").select("computed_at").order("computed_at", { ascending: false }).limit(1);
  if (!last?.[0]) return { detached: 0 };
  const { data: ranked, error } = await db
    .from("global_rankings")
    .select("topic_id")
    .eq("computed_at", last[0].computed_at)
    .not("topic_id", "is", null);
  if (error) throw new Error(`순위 조회 실패: ${error.message}`);
  const topicIds = [...new Set((ranked ?? []).map((r) => r.topic_id as number))];
  if (!topicIds.length) return { detached: 0 };

  const [{ data: kws, error: e1 }, { data: topics, error: e2 }] = await Promise.all([
    db.from("keywords").select("id, text, topic_id").in("topic_id", topicIds),
    db.from("topics").select("id, name, topic_localizations(locale, summary)").in("id", topicIds),
  ]);
  if (e1 || e2) throw new Error(`이슈·검색어 조회 실패: ${(e1 ?? e2)!.message}`);

  const byTopic = new Map<number, Kw[]>();
  for (const k of (kws ?? []) as Kw[]) byTopic.set(k.topic_id, [...(byTopic.get(k.topic_id) ?? []), k]);
  // 검색어가 하나뿐인 이슈는 떼어 낼 것이 없다
  const input = (topics ?? [])
    .filter((t) => (byTopic.get(t.id)?.length ?? 0) > 1)
    .map((t) => ({
      name: t.name,
      summary: ((t.topic_localizations ?? []) as { locale: string; summary: string | null }[]).find((l) => l.locale === "en")?.summary ?? "",
      terms: byTopic.get(t.id)!.map((k) => ({ id: k.id, text: k.text })),
    }));

  const avoid = new Map<number, string>(); // 떼어 낸 검색어 → 원래 이슈 이름
  let detached = 0;
  let model: string | undefined;
  for (let i = 0; i < input.length; i += TOPICS_PER_CALL) {
    const batch = input.slice(i, i + TOPICS_PER_CALL);
    let stray: number[] = [];
    try {
      const res = await callJson(SYSTEM, JSON.stringify({ topics: batch }));
      model = res.model;
      const parsed = JSON.parse(res.text) as { stray?: unknown };
      stray = (Array.isArray(parsed.stray) ? parsed.stray : []).map(Number);
    } catch (e) {
      console.log(`  검색어 확인 실패: ${e instanceof Error ? e.message.slice(0, 120) : e}`);
      continue;
    }
    // 이 묶음에 있는 검색어만, 그리고 이슈마다 적어도 하나는 남긴다
    const ids: number[] = [];
    for (const t of batch) {
      const out = t.terms.filter((k) => stray.includes(k.id));
      if (!out.length || out.length >= t.terms.length) continue;
      console.log(`  떼어 냄: ${out.map((k) => k.text).join(", ")} ← ${t.name}`);
      ids.push(...out.map((k) => k.id));
      for (const k of out) avoid.set(k.id, t.name);
    }
    if (!ids.length) continue;
    const { error: e3 } = await db.from("keywords").update({ topic_id: null, ai_status: "pending", ai_attempts: 0 }).in("id", ids);
    if (e3) throw new Error(`검색어 떼어 내기 저장 실패: ${e3.message}`);
    detached += ids.length;
  }
  // 떼어 낸 검색어를 바로 다시 분류 (실패한 것은 다음 수집 때 보통 방식으로 처리)
  if (avoid.size) {
    const re = await processPendingKeywords(db, { only: [...avoid.keys()], avoid });
    console.log(`  떼어 낸 검색어 다시 분류: ${re.done}개`);
  }
  return { detached, model };
}
