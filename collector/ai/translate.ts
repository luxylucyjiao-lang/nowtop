// 영어·한국어 외 화면 언어(일본어·중국어·스페인어·포르투갈어·인도네시아어·독일어·프랑스어) 번역.
// AI 정리 단계는 en·ko만 쓰고, 여기서는 "지금 순위에 보이는 이슈"만 골라 영어 이름·설명·짧은 문구를 옮긴다.
// (순위 밖 수천 개 검색어까지 번역하면 무료 AI 한도를 금방 다 쓰기 때문)
// 아직 번역이 없는 이슈는 화면에서 영어로 보인다 (lib/data.ts).
import type { SupabaseClient } from "@supabase/supabase-js";
import { TRANSLATED_LOCALES } from "../../config/limits";
import { latestShownItems, latestSnapshots } from "../ranking";
import { mapLimit } from "./evidence";
import { POLITICS, callJson } from "./providers";

const BATCH = 6; // 이슈 6개 × 7개 언어를 한 번에 (답이 너무 길어지지 않게)
const MAX_PER_RUN = Number(process.env.TRANSLATE_MAX ?? 120);
const TIME_BUDGET_MS = 4 * 60_000;

const LANG_NAMES: Record<string, string> = {
  ja: "Japanese",
  zh: "Simplified Chinese",
  es: "Spanish",
  pt: "Brazilian Portuguese",
  id: "Indonesian",
  de: "German",
  fr: "French",
};
const SHORT = new Set(["ja", "zh"]); // 글자 수가 적어도 뜻이 많은 언어
const TAG_MAX = (l: string) => (SHORT.has(l) ? 20 : 40);

function system(langs: string[]) {
  return `You translate text for a trending-topics news website.
Target languages: ${langs.map((l) => `"${l}" (${LANG_NAMES[l]})`).join(", ")}.
Input: topics with "topic_id", "en" {"title", "summary", "tagline"}, and "terms" (the original search terms people typed, in any language).
For each topic return {"topic_id", ${langs.map((l) => `"${l}": {"title","summary","tagline"}`).join(", ")}}.
Rules:
1) "title": the name as that language's media write it. Use the official local title of a film, song, show, game, book or event and the usual local spelling of a person, team or place. If a search term is already in the target language's script (Japanese for ja, Chinese for zh), prefer that spelling (Chinese in Simplified characters). Never guess a reading or invent a local title; if unsure, keep the English/Latin name. Keep "A vs B" with "vs".
2) "summary": translate the English summary faithfully in 1-2 sentences, neutral news tone. Do not add, drop or soften facts. Keep numbers, dates and names exactly.
3) "tagline": translate the English tagline as a very short headline phrase without a sentence ending (Japanese/Chinese: at most 16 characters; others: at most 36 characters). Never include the topic name in it. If the English tagline is "", return "".
Never write Korean (Hangul) in any of these languages.
Return JSON {"items":[...]} with one object per input topic_id.`;
}

// 정치·사회 이슈 (중국 본토 모델에게 중국어 번역을 맡기지 않는다, providers.ts)
async function politicalIds(db: SupabaseClient, ids: number[]): Promise<Set<number>> {
  const out = new Set<number>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("topics").select("id").in("id", ids.slice(i, i + 200)).eq("category", POLITICS);
    for (const t of data ?? []) out.add(t.id);
  }
  return out;
}

type Row = { topic_id: number; locale: string; title: string; summary: string | null; tagline: string | null };

// 지금 화면에 보이는 이슈 (종합 순위 순서를 먼저, 다음으로 나라별 목록)
async function shownTopicIds(db: SupabaseClient): Promise<number[]> {
  const order: number[] = [];
  const { data: last } = await db.from("global_rankings").select("computed_at").order("computed_at", { ascending: false }).limit(1);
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
  return [...new Set(order)];
}

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function translateTopics(db: SupabaseClient): Promise<{ done: number; model?: string }> {
  const ids = await shownTopicIds(db);
  if (!ids.length) return { done: 0 };

  // 이슈마다 있는 번역과 영어 원문 모으기
  const rows = new Map<number, Map<string, Row>>();
  // 이슈 하나에 언어가 9줄까지 있어 한 번에 100개씩 (DB가 한 번에 1000줄까지만 돌려주므로)
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db
      .from("topic_localizations")
      .select("topic_id, locale, title, summary, tagline")
      .in("topic_id", ids.slice(i, i + 100));
    if (error) throw new Error(`번역 대상 조회 실패: ${error.message}`);
    for (const r of (data ?? []) as Row[]) {
      const m = rows.get(r.topic_id) ?? new Map<string, Row>();
      m.set(r.locale, r);
      rows.set(r.topic_id, m);
    }
  }
  // 영어 설명과 짧은 문구까지 준비된 이슈 중에서 빠진 언어가 있는 것만 (문구는 fillTaglines가 먼저 만든다)
  const missing = new Map<number, string[]>();
  for (const id of ids) {
    const m = rows.get(id);
    const en = m?.get("en");
    if (!en || en.tagline === null) continue;
    const need = TRANSLATED_LOCALES.filter((l) => !m!.has(l));
    if (need.length) missing.set(id, need);
    if (missing.size >= MAX_PER_RUN) break;
  }
  if (!missing.size) return { done: 0 };

  // 원래 검색어 (일본어·중국어 이름을 그대로 쓰기 위한 근거)
  const targets = [...missing.keys()];
  const terms = new Map<number, string[]>();
  for (let i = 0; i < targets.length; i += 200) {
    const { data } = await db.from("keywords").select("text, topic_id").in("topic_id", targets.slice(i, i + 200)).limit(1000);
    for (const k of data ?? []) {
      const list = terms.get(k.topic_id) ?? [];
      if (list.length < 4 && !list.includes(k.text)) list.push(k.text.slice(0, 80));
      terms.set(k.topic_id, list);
    }
  }

  const until = Date.now() + TIME_BUDGET_MS;
  const political = await politicalIds(db, targets);
  let done = 0;
  let model: string | undefined;
  let mainDown = false; // 다른 모델이 모두 막힘 → 이후로는 중국어만 중국 본토 모델로
  for (let i = 0; i < targets.length; i += BATCH) {
    if (Date.now() > until - 30_000) break;
    let batch = targets.slice(i, i + BATCH);
    let langs = [...new Set(batch.flatMap((id) => missing.get(id)!))];
    let cnOk = false;
    if (mainDown) {
      batch = batch.filter((id) => missing.get(id)!.includes("zh") && !political.has(id));
      if (!batch.length) continue;
      langs = ["zh"];
      cnOk = true;
    }
    const input = batch.map((id) => {
      const m = rows.get(id)!;
      const en = m.get("en")!;
      return {
        topic_id: id,
        en: { title: en.title, summary: en.summary ?? "", tagline: en.tagline ?? "" },
        terms: terms.get(id) ?? [],
      };
    });
    let parsed: { items?: Record<string, unknown>[] } = {};
    try {
      const res = await callJson(system(langs), JSON.stringify({ topics: input.filter((x) => batch.includes(x.topic_id)) }), until, { cnOk });
      model = res.model;
      parsed = JSON.parse(res.text);
    } catch (e) {
      if (!mainDown && langs.includes("zh")) {
        console.log(`  번역: 다른 모델이 모두 막혀 중국어만 중국 본토 모델로 계속 — ${e instanceof Error ? e.message.slice(0, 120) : e}`);
        mainDown = true;
        i -= BATCH; // 같은 묶음을 중국어만 다시
        continue;
      }
      console.log(`  번역 중단: ${e instanceof Error ? e.message : e}`);
      break;
    }
    const inserts: (Row & { model: string | undefined })[] = [];
    for (const o of parsed.items ?? []) {
      const id = Number(o.topic_id);
      const need = missing.get(id);
      if (!need || !batch.includes(id)) continue;
      const enTag = rows.get(id)!.get("en")!.tagline ?? "";
      for (const l of need.filter((x) => langs.includes(x))) {
        const v = (o[l] ?? {}) as Record<string, unknown>;
        const title = clean(v.title);
        if (!title || title.length > 120) continue; // 이상한 답은 버리고 다음 수집 때 다시
        // 한국어 글자가 섞여 나온 번역은 버림 (원래 이름이 한글인 경우는 제외)
        const hangul = /\p{Script=Hangul}/u;
        if (!hangul.test(rows.get(id)!.get("en")!.title) && (hangul.test(title) || hangul.test(clean(v.summary)))) continue;
        let tagline = enTag ? clean(v.tagline).replace(/[.。]$/, "") : "";
        if (tagline.includes(title)) tagline = tagline.replace(title, "").replace(/^[\s·:,、-]+|[\s·:,、-]+$/g, "");
        if (tagline.length > TAG_MAX(l) || tagline.length < 2) tagline = "";
        inserts.push({ topic_id: id, locale: l, title, summary: clean(v.summary) || null, tagline, model });
      }
    }
    if (inserts.length) {
      // 같은 이슈·언어가 이미 있으면 그대로 둔다
      const { error } = await db.from("topic_localizations").upsert(inserts, { onConflict: "topic_id,locale", ignoreDuplicates: true });
      if (error) throw new Error(`번역 저장 실패: ${error.message}`);
    }
    done += new Set(inserts.map((r) => r.topic_id)).size;
  }
  return { done, model };
}

// 수동 점검용: 번역이 얼마나 채워졌는지
export async function translationCoverage(db: SupabaseClient) {
  const ids = await shownTopicIds(db);
  const counts = await mapLimit(TRANSLATED_LOCALES as string[], 4, async (l) => {
    let n = 0;
    for (let i = 0; i < ids.length; i += 200) {
      const { count } = await db
        .from("topic_localizations")
        .select("topic_id", { count: "exact", head: true })
        .eq("locale", l)
        .in("topic_id", ids.slice(i, i + 200));
      n += count ?? 0;
    }
    return [l, n] as const;
  });
  return { shown: ids.length, ...Object.fromEntries(counts) };
}
