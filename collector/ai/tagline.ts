// "왜 떴는지" 짧은 문구: 이슈 이름 옆에 붙는 한 구절 (예: "티저 예고편 공개", "8주년 이벤트")
// 설명(summary)과 검색어·뉴스 제목만 근거로 쓴다. 이유를 모르면 "무엇/누구인지"를 짧게 쓴다.
// 그래도 쓸 말이 없으면 빈 문자열로 저장해 다시 묻지 않는다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { AI_LOCALES as LOCALES, TRANSLATED_LOCALES } from "../../config/limits";
import { accuses, checkClaims, type Claim } from "./accuse";
import { mapLimit, wikiIntro } from "./evidence";
import { deathIsOwn, saysDeath } from "./death";
import { unsupportedNumber } from "./numbers";
import { callJson } from "./providers";
import { topicReach } from "./reach";

const BATCH = 15; // 위키백과 첫 문단까지 넣으면 요청이 커서 작게 나눔
const MAX_PER_RUN = 200;
const TIME_BUDGET_MS = 2 * 60_000;
const MAX_LEN = { ko: 18, en: 32 } as const;

export const SYSTEM = `You write a very short phrase shown next to a topic name on a trending-topics website.
Input: "today" (date), and topics with "id", "name" and "summary" per language, plus "evidence": the Wikipedia intro, original search terms, video titles and news headlines (any language).
For each topic return {"id", ${LOCALES.map((l) => `"${l}"`).join(", ")}} where each value is a short noun phrase in that language.
1) Prefer WHY it trends now. Look hard for a recent event in the evidence first: news headlines, a death or birth date close to "today" in the Wikipedia intro, a release, match, election or announcement (e.g. "티저 예고편 공개", "8주년 이벤트 시작", "규모 5.8 지진 발생", "87세로 별세" / "Teaser trailer released", "Dies at 87"). Only state a death if the evidence gives the death date or says so.
   A Wikipedia description like "[American actor (1939–2026)]" with the current year as the end year means the person died this year: write "별세" / "Dies". Add the age only if the input gives the full birth and death dates or states the age (e.g. "87세로 별세" / "Dies at 87"); with years only, write just "별세" / "Dies".
2) Otherwise say briefly and SPECIFICALLY who or what it is, naming a famous work, role, team or place (e.g. "'6백만 달러의 사나이' 주연", "NBA 정규시즌 경기" / "Six Million Dollar Man star"). Avoid vague phrases like "미국의 배우" or "영화". Never guess a reason (death, scandal, award) that the input does not state.
If the evidence lists "Series entry" items, the topic is a whole franchise: say what kind of franchise it is (e.g. "마블 영화 시리즈", "SF 영화 시리즈" / "Marvel film series"), not news about one entry.
Never include the topic name or any part of it in the phrase (bad: "G20 정상회의 개최" for "G20" → good: "정상회의 개최").
For a match ("A vs B"), never repeat the team names: give the result, competition or stage (e.g. "118-100 매직 승리", "NBA 정규시즌", "세리에 A 16라운드").
When a person died, the death is the phrase (e.g. "87세로 별세" / "Dies at 87"), not their famous role.
For an investigation, arrest, lawsuit, trial or allegation, the phrase must show WHO is the target whenever it is not the topic itself (police investigate hospital staff over the death of A → for A: "사망 관련 의료진 수사" / "Hospital staff probed over death"; never just "경찰 수사 진행" / "Police investigation"). If the input does not make the target clear, use rule 2 instead.
Korean: at most ${MAX_LEN.ko} characters, headline style without a sentence ending. English: at most ${MAX_LEN.en} characters.
Do not repeat the topic name. Use ONLY facts in the input. Return "" only if the input says nothing useful.
Also return "summary": {${LOCALES.map((l) => `"${l}"`).join(", ")}} for each topic. If your phrase gives a recent event (a death, release, match result, election, announcement...), the summary's FIRST sentence must be about that event (never put the event at the end after a background description), then say briefly who or what it is (e.g. "Lee Majors, the American actor best known for The Six Million Dollar Man, has died at 87." / "\"6백만 달러의 사나이\"로 유명한 미국 배우 리 메이저스가 87세로 별세했습니다."). If the given summary already starts with why it trends, or there is no event, return the given summary unchanged. 1-2 sentences, Korean ends in ~습니다/~입니다, names as in "name", only facts in the input.
Return JSON {"items":[...]} with one object per input id.`;

// 근거: 이 이슈에 묶인 검색어(유튜브는 영상 제목)와 뉴스 제목 몇 개
// span: 뉴스를 볼 기간 (기본은 최근 3일). 주간 정리(collector/weekly.ts)는 그 주의 뉴스를 본다
export async function evidenceFor(db: SupabaseClient, topicIds: number[], span: { since?: string; until?: string; max?: number } = {}) {
  const max = span.max ?? 6;
  const out = new Map<number, string[]>();
  const { data: ks } = await db.from("keywords").select("id, text, topic_id").in("topic_id", topicIds);
  const byKw = new Map<number, number>();
  for (const k of ks ?? []) {
    byKw.set(k.id, k.topic_id);
    const list = out.get(k.topic_id) ?? [];
    if (list.length < 3) list.push(k.text);
    out.set(k.topic_id, list);
  }
  // 시리즈 이슈는 자기 검색어가 없으므로 하위 항목 이름을 근거로 (예: Avengers ← "Avengers: Doomsday")
  const { data: kids } = await db.from("topics").select("name, parent_id").in("parent_id", topicIds).limit(200);
  for (const k of kids ?? []) {
    const list = out.get(k.parent_id) ?? [];
    if (list.length < 4) list.push(`Series entry: ${k.name}`);
    out.set(k.parent_id, list);
  }
  const kwIds = [...byKw.keys()];
  // 위키백과에서 뜬 이슈는 문서 첫 문단도 근거로 (최근 사망일 같은 사실이 들어 있는 경우가 많다)
  const wiki = new Map<number, { project: string; article: string }>();
  for (let i = 0; i < kwIds.length; i += 200) {
    const { data: items } = await db
      .from("snapshot_items")
      .select("keyword_id, raw_title, extra")
      .in("keyword_id", kwIds.slice(i, i + 200))
      .not("extra->>project", "is", null)
      .order("snapshot_id", { ascending: false })
      .limit(400);
    for (const it of items ?? []) {
      const t = byKw.get(it.keyword_id)!;
      const project = (it.extra as { project?: unknown } | null)?.project;
      if (!wiki.has(t) && typeof project === "string") wiki.set(t, { project, article: it.raw_title });
    }
  }
  const wikiTopics = [...wiki.keys()];
  const intros = await mapLimit(wikiTopics, 5, (t) => wikiIntro(wiki.get(t)!.project, wiki.get(t)!.article));
  wikiTopics.forEach((t, i) => {
    if (intros[i]) out.set(t, [`Wikipedia: ${intros[i]!.slice(0, 400)}`, ...(out.get(t) ?? [])]);
  });
  for (let i = 0; i < kwIds.length; i += 200) {
    const { data: news } = await db
      .from("news_links")
      .select("keyword_id, title")
      .in("keyword_id", kwIds.slice(i, i + 200))
      .gte("first_seen_at", span.since ?? new Date(Date.now() - 3 * 86400e3).toISOString()) // 예전에 떴을 때의 뉴스는 지금의 이유가 아니다
      .lt("first_seen_at", span.until ?? new Date(Date.now() + 86400e3).toISOString())
      .order("published_at", { ascending: false })
      .limit(400);
    for (const n of news ?? []) {
      const t = byKw.get(n.keyword_id)!;
      const list = out.get(t) ?? [];
      if (list.length < max && !list.includes(n.title)) list.push(n.title);
      out.set(t, list);
    }
  }
  return out;
}

type Row = { topic_id: number; locale: string; title: string; summary: string | null; tagline: string | null };

export async function fillTaglines(db: SupabaseClient): Promise<{ done: number; model?: string }> {
  // 여러 곳에 뜬 이슈 먼저, 그다음 뉴스가 없는 위키백과·유튜브 이슈 (reach.ts)
  const { wide, rest } = await topicReach(db);
  const ids = [...wide, ...rest];
  if (!ids.length) return { done: 0 };

  // 아직 문구가 없는(tagline이 null) 이슈만
  const pending = new Map<number, Row[]>();
  for (let i = 0; i < ids.length && pending.size < MAX_PER_RUN; i += 200) {
    const { data, error } = await db
      .from("topic_localizations")
      .select("topic_id, locale, title, summary, tagline")
      .in("topic_id", ids.slice(i, i + 200))
      .in("locale", LOCALES) // 다른 언어는 번역 단계(translate.ts)에서 en 문구를 옮긴다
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
    const evidence = await evidenceFor(db, batch);
    const input = batch.map((id) => ({
      id,
      ...Object.fromEntries(pending.get(id)!.map((r) => [r.locale, { name: r.title, summary: r.summary ?? "" }])),
      evidence: (evidence.get(id) ?? []).map((s) => s.slice(0, 140)),
    }));
    let parsed: { items?: Record<string, unknown>[] } = {};
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await callJson(SYSTEM, JSON.stringify({ today, topics: input }), until);
      model = res.model;
      parsed = JSON.parse(res.text);
    } catch (e) {
      console.log(`  문구 만들기 중단: ${e instanceof Error ? e.message : e}`);
      break;
    }
    const claims: (Claim & { id: number; locale: string })[] = [];
    const updates: { id: number; locale: string; tagline: string; summary?: string }[] = [];
    for (const o of parsed.items ?? []) {
      const id = Number(o.id);
      const rows = pending.get(id);
      if (!rows || !batch.includes(id)) continue;
      for (const r of rows) {
        const max = MAX_LEN[r.locale as keyof typeof MAX_LEN] ?? 32;
        let v = typeof o[r.locale] === "string" ? (o[r.locale] as string).trim().replace(/[.。]$/, "") : "";
        // 이름이 문구 안에 그대로 들어 있으면 빼고, 남는 게 너무 짧으면 버림
        if (v.includes(r.title)) v = v.replace(r.title, "").replace(/^[\s·:,-]+|[\s·:,-]+$/g, "");
        // 근거에 없는 숫자가 들어간 문구·설명은 쓰지 않는다 (numbers.ts)
        const facts = [...(evidence.get(id) ?? []), ...rows.flatMap((x) => [x.title, x.summary ?? ""])];
        if (v && unsupportedNumber(v, facts) !== null) v = "";
        v = v.replace(/ 대 /g, " vs ");
        if (v.length > max + 6 || v.length < 2) v = ""; // "별세"처럼 두 글자도 허용
        // 설명이 이유를 빠뜨렸으면 이유부터 시작하는 설명으로 바꾼다
        const fix = (o.summary as Record<string, unknown> | undefined)?.[r.locale];
        const given = (r.summary ?? "").trim();
        const summary = typeof fix === "string" && fix.trim().length >= 10 && fix.trim() !== given && unsupportedNumber(fix, facts) === null ? fix.trim().slice(0, 400) : undefined;
        if (r.locale === "en" && /\p{Script=Hangul}/u.test(v)) v = ""; // 영어 자리에 한국어 문구를 쓴 것
        if (saysDeath(v) && !deathIsOwn(r.title, summary ?? given)) v = ""; // 가족의 별세를 본인의 별세로 쓰지 않게 (death.ts)
        if (accuses(v)) claims.push({ id, locale: r.locale, name: r.title, phrase: v, facts: [summary ?? given, ...(evidence.get(id) ?? [])].filter(Boolean) });
        updates.push({ id, locale: r.locale, tagline: v, ...(v && summary ? { summary } : {}) });
      }
    }
    // 수사·의혹 문구는 이름과 함께 읽어 오해가 없는지 한 번 더 확인한다 (accuse.ts)
    const verdicts = await checkClaims(claims, until);
    const retry = new Set<number>();
    claims.forEach((c, k) => {
      if (verdicts[k] === null) retry.add(c.id);
      else if (!verdicts[k]) {
        console.log(`  오해할 수 있는 문구 뺌: ${c.name} — ${c.phrase}`);
        // 한 언어에서라도 오해할 수 있으면 두 언어 모두 비운다
        for (const u of updates) if (u.id === c.id) u.tagline = "";
      }
    });
    for (let k = updates.length - 1; k >= 0; k--) if (retry.has(updates[k].id)) updates.splice(k, 1);
    await mapLimit(updates, 10, async (u) => {
      const patch = u.summary ? { tagline: u.tagline, summary: u.summary } : { tagline: u.tagline };
      const { error } = await db.from("topic_localizations").update(patch).eq("topic_id", u.id).eq("locale", u.locale);
      if (error) throw new Error(`문구 저장 실패: ${error.message}`);
    });
    // 영어 설명이 바뀐 이슈는 다른 언어 번역을 지워 다음 번역 단계에서 새 설명으로 다시 옮긴다
    const changed = [...new Set(updates.filter((u) => u.summary && u.locale === "en").map((u) => u.id))];
    if (changed.length) {
      const { error } = await db.from("topic_localizations").delete().in("topic_id", changed).in("locale", TRANSLATED_LOCALES);
      if (error) throw new Error(`번역 초기화 실패: ${error.message}`);
    }
    done += new Set(updates.map((u) => u.id)).size;
  }
  return { done, model };
}
