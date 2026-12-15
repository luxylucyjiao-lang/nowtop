// "왜 떴는지" 짧은 문구: 이슈 이름 옆에 붙는 한 구절 (예: "티저 예고편 공개", "8주년 이벤트")
// 이미 만든 설명(summary)만 근거로 쓴다. 설명에 이유가 없으면 빈 문자열로 저장해 다시 묻지 않는다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { LOCALES } from "../../config/limits";
import { latestShownItems, latestSnapshots } from "../ranking";
import { mapLimit } from "./evidence";
import { callJson } from "./providers";

const BATCH = 40;
const MAX_PER_RUN = 200;
const TIME_BUDGET_MS = 2 * 60_000;
const MAX_LEN = { ko: 18, en: 32 } as const;

const SYSTEM = `You write a very short "why it is trending" phrase for topics on a trending-topics website.
Input: topics with "id", "name" and "summary" per language.
For each topic return {"id", ${LOCALES.map((l) => `"${l}"`).join(", ")}} where each value is a short noun phrase in that language saying WHY it trends now.
Korean: at most ${MAX_LEN.ko} characters, news-headline style without a sentence ending (e.g. "티저 예고편 공개", "8주년 이벤트 시작", "규모 5.8 지진 발생"). English: at most ${MAX_LEN.en} characters (e.g. "Teaser trailer released").
Do not repeat the topic name. Use ONLY facts in the summary. If the summary does not say why it is trending (it only describes what the subject is), return "" for that language.
Return JSON {"items":[...]} with one object per input id.`;

type Row = { topic_id: number; locale: string; title: string; summary: string | null; tagline: string | null };

export async function fillTaglines(db: SupabaseClient): Promise<{ done: number; model?: string }> {
  // 지금 화면에 보이는 이슈 (종합 순위 순서를 우선)
  const { data: last } = await db.from("global_rankings").select("computed_at").order("computed_at", { ascending: false }).limit(1);
  const order: number[] = [];
  if (last?.[0]) {
    const { data: gr } = await db
      .from("global_rankings")
      .select("topic_id")
      .eq("computed_at", last[0].computed_at)
      .not("topic_id", "is", null)
      .order("rank");
    for (const r of gr ?? []) order.push(r.topic_id);
  }
  const shown = await latestShownItems(db, await latestSnapshots(db));
  for (const r of shown) if (r.keywords?.topic_id) order.push(r.keywords.topic_id);
  const ids = [...new Set(order)];
  if (!ids.length) return { done: 0 };

  // 아직 문구가 없는(tagline이 null) 이슈만
  const pending = new Map<number, Row[]>();
  for (let i = 0; i < ids.length && pending.size < MAX_PER_RUN; i += 200) {
    const { data, error } = await db
      .from("topic_localizations")
      .select("topic_id, locale, title, summary, tagline")
      .in("topic_id", ids.slice(i, i + 200))
      .is("tagline", null);
    if (error) throw new Error(`문구 대상 조회 실패: ${error.message}`);
    for (const r of (data ?? []) as Row[]) pending.set(r.topic_id, [...(pending.get(r.topic_id) ?? []), r]);
  }
  const targets = ids.filter((id) => pending.has(id)).slice(0, MAX_PER_RUN);
  if (!targets.length) return { done: 0 };

  const until = Date.now() + TIME_BUDGET_MS;
  let done = 0;
  let model: string | undefined;
  for (let i = 0; i < targets.length; i += BATCH) {
    if (Date.now() > until - 20_000) break;
    const batch = targets.slice(i, i + BATCH);
    const input = batch.map((id) => ({
      id,
      ...Object.fromEntries(pending.get(id)!.map((r) => [r.locale, { name: r.title, summary: r.summary ?? "" }])),
    }));
    let parsed: { items?: Record<string, unknown>[] } = {};
    try {
      const res = await callJson(SYSTEM, JSON.stringify({ topics: input }), until);
      model = res.model;
      parsed = JSON.parse(res.text);
    } catch (e) {
      console.log(`  문구 만들기 중단: ${e instanceof Error ? e.message : e}`);
      break;
    }
    const updates: { id: number; locale: string; tagline: string }[] = [];
    for (const o of parsed.items ?? []) {
      const id = Number(o.id);
      const rows = pending.get(id);
      if (!rows || !batch.includes(id)) continue;
      for (const r of rows) {
        const max = MAX_LEN[r.locale as keyof typeof MAX_LEN] ?? 32;
        let v = typeof o[r.locale] === "string" ? (o[r.locale] as string).trim().replace(/[.。]$/, "") : "";
        if (v.length > max + 6 || v === r.title) v = ""; // 너무 길거나 이름을 그대로 반복하면 버림
        updates.push({ id, locale: r.locale, tagline: v });
      }
    }
    await mapLimit(updates, 10, async (u) => {
      const { error } = await db.from("topic_localizations").update({ tagline: u.tagline }).eq("topic_id", u.id).eq("locale", u.locale);
      if (error) throw new Error(`문구 저장 실패: ${error.message}`);
    });
    done += new Set(updates.map((u) => u.id)).size;
  }
  return { done, model };
}
