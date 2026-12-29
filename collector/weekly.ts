// 주간 정리: 지난 한 주(월~일, UTC) 동안 세계가 많이 찾은 이슈 10개와 스포츠 5개.
//  - 매시간 저장한 종합 순위의 점수를 시간만큼 곱해 더한다 (8일이 지나면 기록이 6시간에 하나로 줄어서, 다음 기록까지의 시간을 곱한다)
//  - 왜 떴는지 말할 수 없는 이슈("TV 시리즈", "날씨")는 AI에게 그 주의 뉴스로 한 번 물어보고, 그래도 모르면 뺀다
//  - 다른 이슈 때문에 함께 뜬 것(고인의 출연작·가족)은 그 이슈 아래에 붙인다
//  - 이름과 문구는 그때 것으로 얼려 둔다. 빠진 번역만 며칠 동안 채운다
import type { SupabaseClient } from "@supabase/supabase-js";
import { AwsClient } from "aws4fetch";
import { LOCALES, type Locale } from "../config/limits";
import { lastWeek, weekEnd, weekStart, type Week, type WeekItem, type WeekLoc, type WeekTopic } from "../lib/weekly";
import { accuses, checkClaims } from "./ai/accuse";
import { deathIsOwn, saysDeath } from "./ai/death";
import { unsupportedNumber } from "./ai/numbers";
import { mapLimit } from "./ai/evidence";
import { BUCKET } from "./bundle";
import { callJson } from "./ai/providers";
import { evidenceFor } from "./ai/tagline";

const ISSUES = 10;
const SPORTS = 5;
const POOL = { issues: 30, sports: 12 }; // 빼거나 묶을 것을 생각해 넉넉히 살펴본다
const MAX_GAP_H = 6;
const WAIT_AI_MS = 48 * 3600e3; // AI 한도가 끝나 있으면 이때까지 기다렸다가 올린다
const CLOSE_MS = 3 * 86400e3; // 번역을 채우는 기간
const MAX_TRIES = 6; // 끝내 채워지지 않는 번역 때문에 AI를 매시간 부르지 않게
const PAGE = 1000;

export type RankRow = { computed_at: string; topic_id: number | null; score: number; country_count: number };
export type WeekSum = { id: number; score: number; hours: number; countries: number };

// 이슈별 한 주 합계 (점수 큰 순서)
export function sumWeek(rows: RankRow[], week: string): WeekSum[] {
  const times = [...new Set(rows.map((r) => Date.parse(r.computed_at)))].sort((a, b) => a - b);
  const hours = new Map(times.map((t, i) => [t, Math.min(MAX_GAP_H, ((times[i + 1] ?? weekEnd(week)) - t) / 3600e3)]));
  const byTopic = new Map<number, Map<number, RankRow>>(); // 합쳐진 이슈는 같은 시각에 두 줄일 수 있다: 큰 것 하나만
  for (const r of rows) {
    if (!r.topic_id) continue;
    const m = byTopic.get(r.topic_id) ?? byTopic.set(r.topic_id, new Map()).get(r.topic_id)!;
    const t = Date.parse(r.computed_at);
    if (Number(r.score) > Number(m.get(t)?.score ?? -1)) m.set(t, r);
  }
  return [...byTopic]
    .map(([id, m]) => {
      let score = 0;
      let h = 0;
      let countries = 0;
      for (const [t, r] of m) {
        score += Number(r.score) * hours.get(t)!;
        h += hours.get(t)!;
        countries = Math.max(countries, r.country_count);
      }
      return { id, score, hours: Math.max(1, Math.round(h)), countries };
    })
    .sort((a, b) => b.score - a.score || a.id - b.id);
}

type Loc = { title: string; summary: string; tagline: string };
export type Cand = WeekSum & { slug: string; category: string | null; loc: Partial<Record<Locale, Loc>>; texts?: string[] }; // texts: 그 주의 검색어·뉴스 제목·백과사전 첫 문단

// 몇 달 뒤에 읽으면 틀린 말이 되는 문구
const RELATIVE = /오늘|내일|어제|이번 주|다음 주|예정|앞두고|\b(today|tonight|tomorrow|yesterday|this week|next week|upcoming|set to|ahead of)\b/iu;
export const stale = (tagline: string) => RELATIVE.test(tagline);
// 여러 해 전의 죽음은 이번 주에 뜬 이유가 아니다 ("2018년 별세")
export const oldDeath = (tagline: string, week: string) => saysDeath(tagline) && (tagline.match(/\b(?:19|20)\d\d/g) ?? []).some((y) => y !== week.slice(0, 4));
// 이슈가 아니라 명단인 위키백과 문서
export const isList = (enTitle: string) => /^(deaths in|list of|lists of|index of)\b/i.test(enTitle.trim());
// 한 가지 이슈가 아니라 넓은 말: 이번 주 뉴스 아무거나 이유로 붙기 쉬워서 AI에게 묻지 않고 뺀다 ("TV 시리즈: 해리포터 방영", "날씨: 머틀비치 폭우")
const BROAD = /^(the )?(weather( forecast)?|(tv|television|web) (series|shows?|programs?)|series|news|breaking news|films?|movies?|cinema|music|songs?|albums?|video games?|games?|sports?|football|soccer|basketball|cricket|baseball|tennis|live scores?|lottery|lotto|horoscopes?|translate|translation|maps?|calendar|holidays?|public holidays?|artificial intelligence|ai|gold price|stock market|currency)$/i;
export const isBroad = (enTitle: string) => BROAD.test(enTitle.trim());

// 딸린 이슈: 설명이나 백과사전 첫 문단, 또는 뉴스 제목 셋 중 하나 이상에 더 높은 순위의 이름이 나오면 그 아래로 (연예·음악끼리만. 정치인 이름은 온갖 이슈의 설명에 나온다)
const NESTABLE = new Set(["entertainment", "music", "lifestyle", "other"]);
export function parentOf(c: Cand, higher: Cand[]): Cand | undefined {
  if (!NESTABLE.has(c.category ?? "other")) return undefined;
  const text = (l: Locale) => ` ${[c.loc[l]?.title, c.loc[l]?.tagline, c.loc[l]?.summary].filter(Boolean).join(" ").toLowerCase()} `;
  return higher.find((h) => {
    const en = h.loc.en?.title.toLowerCase() ?? "";
    if (!["entertainment", "music"].includes(h.category ?? "") || !/\S\s+\S/.test(en)) return false; // 한 낱말 이름은 우연히 겹치기 쉽다
    const ko = h.loc.ko?.title ?? "";
    const names = Object.values(h.loc).map((l) => l.title.toLowerCase()).filter((n) => n.length >= 5);
    const says = (t: string) => names.some((n) => t.toLowerCase().includes(n));
    const heads = (c.texts ?? []).filter((t) => !t.startsWith("Wikipedia: "));
    const hits = heads.filter(says).length;
    if ((c.texts ?? []).some((t) => t.startsWith("Wikipedia: ") && says(t)) || (hits >= 2 && hits * 3 >= heads.length)) return true;
    return new RegExp(`[^\\p{L}\\p{N}]${en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\p{L}\\p{N}]`, "u").test(text("en")) || (ko.length >= 5 && text("ko").includes(ko.toLowerCase()));
  });
}

const REASON = `You write a very short phrase telling why a topic was widely searched around the world during one past week. It is shown next to the topic name in a weekly archive that people read months later.
Input: "week" (first and last day) and topics with "id", "name", "summary" and "evidence" (search terms, Wikipedia intro, news headlines of that week, in any language).
For each topic return {"id","general","en","ko"}.
"general": true if the name is a broad word rather than one particular person, work, team, place or event (weather, TV series, news, a holiday, a calendar date, artificial intelligence).
"en" and "ko": a short noun phrase with the specific thing that happened that week and is ABOUT this topic, stated in the evidence (e.g. "Dies at 87" / "87세로 별세", "First trailer released" / "첫 예고편 공개"). If headlines are about unrelated things, or no event is stated, return "" for both. Never guess.
Never use words that depend on the reading date (today, tomorrow, upcoming, this week, 오늘, 예정). Never repeat the topic name.
For an investigation, arrest, lawsuit or allegation, name WHO is the target when it is not the topic itself; otherwise return "".
Korean: at most 18 characters, headline style. English: at most 32 characters. Use only facts in the input.
Return JSON {"items":[...]} with one object per input id.`;

// 문구가 없는 이슈의 이유를 그 주의 뉴스에서 찾는다. 확인을 통과하지 못하면 빈 채로 둔다
async function explain(list: Cand[], week: string, until: number) {
  if (!list.length) return;
  const facts = new Map(list.map((c) => [c.id, c.texts ?? []]));
  const input = {
    week: [week, new Date(weekEnd(week) - 1).toISOString().slice(0, 10)],
    topics: list.map((c) => ({ id: c.id, name: c.loc.en!.title, summary: c.loc.en!.summary, evidence: facts.get(c.id)!.map((s) => s.slice(0, 160)) })),
  };
  const res = JSON.parse((await callJson(REASON, JSON.stringify(input), until, { best: true, strict: true })).text) as { items?: Record<string, unknown>[] };
  const claims: { c: Cand; name: string; phrase: string; facts: string[] }[] = [];
  for (const o of res.items ?? []) {
    const c = list.find((x) => x.id === Number(o.id));
    if (!c || o.general === true) continue;
    const known = [...facts.get(c.id)!, ...Object.values(c.loc).flatMap((l) => [l.title, l.summary])];
    const pick = (l: "en" | "ko") => {
      const v = typeof o[l] === "string" ? (o[l] as string).trim().replace(/[.。]$/, "") : "";
      const own = `${c.loc[l]?.summary ?? ""}`;
      if (v.length < 2 || v.length > (l === "ko" ? 24 : 40) || stale(v) || oldDeath(v, week) || (l === "en" && /\p{Script=Hangul}/u.test(v))) return "";
      if (unsupportedNumber(v, known) !== null || (saysDeath(v) && !deathIsOwn(c.loc[l]?.title ?? "", own))) return "";
      return v;
    };
    const en = pick("en");
    const ko = pick("ko");
    if (!en || !ko || !c.loc.ko) continue;
    c.loc.en!.tagline = en;
    c.loc.ko.tagline = ko;
    for (const l of LOCALES) if (l !== "en" && l !== "ko" && c.loc[l]) c.loc[l]!.tagline = ""; // 새 문구로 다시 번역
    if (accuses(en) || accuses(ko)) claims.push({ c, name: c.loc.ko.title, phrase: ko, facts: known }, { c, name: c.loc.en!.title, phrase: en, facts: known });
  }
  const ok = await checkClaims(claims, until);
  claims.forEach(({ c }, i) => {
    if (ok[i] !== true) for (const l of LOCALES) if (c.loc[l]) c.loc[l]!.tagline = "";
  });
}

// 후보를 묶고 추려 화면에 낼 목록으로. 이슈는 이유가 있어야 하고, 스포츠 경기는 설명만 있어도 된다
export function choose(cands: Cand[]): { issues: WeekItem[]; sports: WeekItem[] } {
  const frozen = (c: Cand): WeekTopic => ({
    id: c.id,
    slug: c.slug,
    loc: Object.fromEntries(LOCALES.flatMap((l) => (c.loc[l] ? [[l, { title: c.loc[l]!.title, tagline: c.loc[l]!.tagline } satisfies WeekLoc]] : []))),
  });
  const item = (c: Cand): WeekItem => ({ ...frozen(c), category: c.category, countries: c.countries, hours: c.hours, under: [] });
  const issues: WeekItem[] = [];
  const kept: Cand[] = [];
  for (const c of cands.filter((x) => x.category !== "sports")) {
    const p = parentOf(c, kept);
    if (p) {
      const to = issues.find((i) => i.id === p.id)!;
      if (to.under.length < 4) to.under.push(frozen(c));
    } else if (c.loc.en!.tagline && issues.length < ISSUES) {
      issues.push(item(c));
      kept.push(c);
    }
  }
  const sports = cands.filter((c) => c.category === "sports" && (c.loc.en!.tagline || c.loc.en!.summary)).slice(0, SPORTS).map(item);
  return { issues, sports };
}

const LANG: Record<Locale, string> = { en: "English", ko: "Korean", ja: "Japanese", zh: "Simplified Chinese", es: "Spanish", pt: "Brazilian Portuguese", id: "Indonesian", de: "German", fr: "French" };
export const missing = (t: WeekTopic): Locale[] => LOCALES.filter((l) => !t.loc[l]?.title || (!!t.loc.en?.tagline && !t.loc[l]!.tagline));

// 빠진 언어의 이름·문구를 채운다. 모두 채워졌으면 true
export async function translate(w: Pick<Week, "issues" | "sports">, until: number): Promise<boolean> {
  const all: WeekTopic[] = [...w.issues, ...w.sports].flatMap((i) => [i, ...i.under]);
  const todo = all.filter((t) => missing(t).length);
  for (let i = 0; i < todo.length && Date.now() < until - 20_000; i += 8) {
    const batch = todo.slice(i, i + 8);
    const langs = [...new Set(batch.flatMap(missing))];
    const system = `Translate topic names and very short headline phrases for a trending-topics website into: ${langs.map((l) => `"${l}" (${LANG[l]})`).join(", ")}.
"title": the name as that language's media write it (official local title, usual local spelling). If unsure keep the English name. Keep "vs". "tagline": translate the phrase faithfully, headline style, at most 36 characters (Japanese, Chinese: 16; Korean: 18). Never repeat the name in it. Every topic whose input tagline is not empty must have a translated tagline in every language.
Return JSON {"items":[{"topic_id":1, ${langs.map((l) => `"${l}":{"title":"...","tagline":"..."}`).join(", ")}}]} with every topic_id.`; // "id"는 인도네시아어 칸과 겹쳐서 쓸 수 없다
    try {
      const res = JSON.parse((await callJson(system, JSON.stringify({ topics: batch.map((t) => ({ topic_id: t.id, ...t.loc.en })) }), until)).text) as { items?: Record<string, unknown>[] };
      for (const o of res.items ?? []) {
        const t = batch.find((x) => x.id === Number(o.topic_id));
        if (!t) continue;
        for (const l of missing(t)) {
          const v = (o[l] ?? {}) as Partial<WeekLoc>;
          const title = t.loc[l]?.title || String(v.title ?? "").trim(); // 이미 있는 이름은 바꾸지 않는다
          const tagline = String(v.tagline ?? "").trim().replace(/[.。]$/, "");
          if (!title || title.length > 120 || tagline.length > 48 || (l !== "ko" && /\p{Script=Hangul}/u.test(title + tagline))) continue;
          t.loc[l] = { title, tagline: t.loc.en?.tagline ? tagline : "" };
        }
      }
    } catch (e) {
      console.log(`  주간 번역 중단: ${e instanceof Error ? e.message.slice(0, 160) : e}`);
      break;
    }
  }
  return !all.some((t) => missing(t).length);
}

async function candidates(db: SupabaseClient, week: string): Promise<Cand[]> {
  const rows: RankRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("global_rankings")
      .select("computed_at, topic_id, score, country_count")
      .gte("computed_at", new Date(weekStart(week)).toISOString())
      .lt("computed_at", new Date(weekEnd(week)).toISOString())
      .order("computed_at")
      .order("rank")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`주간 순위 기록 조회 실패: ${error.message}`);
    rows.push(...((data ?? []) as RankRow[]));
    if (!data || data.length < PAGE) break;
  }
  if (new Set(rows.map((r) => r.computed_at.slice(0, 10))).size < 6) return []; // 기록이 6일 치도 없으면 한 주라고 할 수 없다
  const top = sumWeek(rows, week).slice(0, 100);
  const ids = top.map((t) => t.id);
  const meta = await db.from("topics").select("id, slug, category").in("id", ids);
  const locs = await db.from("topic_localizations").select("topic_id, locale, title, summary, tagline").in("topic_id", ids);
  if (meta.error || locs.error) throw new Error(`주간 이슈 조회 실패: ${(meta.error ?? locs.error)!.message}`);
  const topics = new Map(meta.data.map((t) => [t.id as number, t]));
  const out: Cand[] = [];
  for (const t of top) {
    const m = topics.get(t.id);
    if (!m) continue; // 민감한 검색어는 종합 순위에 이미 없다 (topics.is_sensitive 는 옛 검색어 때문에 켜진 채 남아 있기도 해서 보지 않는다)
    const loc: Cand["loc"] = {};
    for (const l of locs.data) if (l.topic_id === t.id) loc[l.locale as Locale] = { title: l.title, summary: l.summary ?? "", tagline: l.tagline ?? "" };
    if (!loc.en || isList(loc.en.title) || isBroad(loc.en.title)) continue;
    if ([loc.en.tagline, loc.ko?.tagline ?? ""].some((x) => stale(x) || oldDeath(x, week))) for (const l of LOCALES) if (loc[l]) loc[l]!.tagline = "";
    out.push({ ...t, slug: m.slug, category: m.category, loc });
  }
  const sport = (c: Cand) => c.category === "sports";
  const pool = new Set([...out.filter((c) => !sport(c)).slice(0, POOL.issues), ...out.filter(sport).slice(0, POOL.sports)]);
  const cands = out.filter((c) => pool.has(c));
  const span = { since: new Date(weekStart(week)).toISOString(), until: new Date(weekEnd(week)).toISOString(), max: 14 };
  await mapLimit(cands, 5, async (c) => {
    c.texts = (await evidenceFor(db, [c.id], span)).get(c.id) ?? [];
  });
  return cands;
}

// 매시간 부른다. 할 일이 없으면 바로 끝난다
export async function updateWeekly(db: SupabaseClient, now = Date.now()): Promise<string | null> {
  const week = lastWeek(now);
  const { data: row, error } = await db.from("weekly").select("data, closed").eq("week", week).maybeSingle();
  if (error) throw new Error(`주간 정리 조회 실패: ${error.message}`);
  if (row?.closed) return null;
  const until = Date.now() + 2 * 60_000;
  let w = row?.data as (Pick<Week, "issues" | "sports"> & { tries?: number }) | undefined;
  if (!w) {
    const cands = await candidates(db, week);
    if (!cands.length) return null;
    try {
      const kept: Cand[] = [];
      const ask = cands.filter((c) => {
        const alone = !parentOf(c, kept);
        if (alone && c.loc.en!.tagline) kept.push(c);
        return alone && !c.loc.en!.tagline;
      });
      // 앞쪽 후보만: 10위 안에 들 가능성이 없는 것까지 묻지 않는다
      await explain(ask.slice(0, 16), week, until);
    } catch (e) {
      console.log(`  주간 이유 찾기 실패: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
      if (now < weekEnd(week) + WAIT_AI_MS) return `${week}: AI가 쉬는 중이라 다음 수집에서 다시`;
    }
    w = choose(cands);
    if (w.issues.length < 3) return `${week}: 이유가 분명한 이슈가 ${w.issues.length}개뿐이라 만들지 않음`;
  }
  const full = await translate(w, until);
  w.tries = (w.tries ?? 0) + 1;
  const closed = full || w.tries >= MAX_TRIES || now > weekEnd(week) + CLOSE_MS;
  const saved = await db.from("weekly").upsert({ week, data: w, closed }, { onConflict: "week" });
  if (saved.error) throw new Error(`주간 정리 저장 실패: ${saved.error.message}`);
  return `${week}: 이슈 ${w.issues.length}개, 스포츠 ${w.sports.length}개${full ? "" : ", 번역은 이어서"}`;
}

// 데이터 파일에 넣을 모든 주 (최신 주부터). 그 사이 합쳐져 없어진 이슈는 링크를 뗀다
export async function readWeeks(db: SupabaseClient): Promise<Week[]> {
  const { data, error } = await db.from("weekly").select("week, data").order("week", { ascending: false });
  if (error) throw new Error(`주간 정리 읽기 실패: ${error.message}`);
  const weeks = (data ?? []).map((r): Week => ({ week: r.week, issues: r.data.issues, sports: r.data.sports }));
  const topics = weeks.flatMap((w) => [...w.issues, ...w.sports].flatMap((i): WeekTopic[] => [i, ...i.under]));
  const ids = [...new Set(topics.map((t) => t.id))];
  const slugs = new Map<number, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const r = await db.from("topics").select("id, slug").in("id", ids.slice(i, i + 200));
    if (r.error) throw new Error(`주간 이슈 주소 조회 실패: ${r.error.message}`);
    for (const t of r.data) slugs.set(t.id, t.slug);
  }
  for (const t of topics) t.slug = slugs.get(t.id) ?? null;
  return weeks;
}

// 순위에서 내려간 이슈의 페이지가 보관함(R2 past/, 30일)에 정말 있는지 본다. 없으면 화면에서 링크를 달지 않는다
export async function markPages(weeks: Week[], inBundle: Set<number>, now = Date.now()): Promise<void> {
  const [account, accessKeyId, secretAccessKey] = ["CLOUDFLARE_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"].map((k) => process.env[k]?.trim());
  if (!account || !accessKeyId || !secretAccessKey) return;
  const r2 = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" });
  const topics = weeks
    .filter((w) => now < weekEnd(w.week) + 40 * 86400e3)
    .flatMap((w) => [...w.issues, ...w.sports].flatMap((i): WeekTopic[] => [i, ...i.under]))
    .filter((t) => t.slug && !inBundle.has(t.id));
  await mapLimit(topics, 8, async (t) => {
    const url = `https://${account}.r2.cloudflarestorage.com/${BUCKET}/past/ko/keyword/${encodeURIComponent(t.slug!)}`;
    const res = await r2.fetch(url, { method: "HEAD", signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (res?.ok) t.page = true;
  });
}
