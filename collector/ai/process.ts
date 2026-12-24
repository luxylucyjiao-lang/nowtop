// AI 정리: 아직 처리되지 않은 키워드를 이슈(topic)로 묶고, 카테고리·민감 여부·언어별 이름·설명을 만든다.
// 화면에 보이는 키워드(최근 목록의 표시 범위)부터, 점수가 높은 순서로 처리한다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { AI } from "../../config/ai";
import { CATEGORY_SLUGS, type CategorySlug } from "../../config/categories";
import { AI_LOCALES as LOCALES, TRANSLATED_LOCALES } from "../../config/limits";
import { MUSIC_CHARTS, isYoutube } from "../../config/sources";
import { isLite } from "../../config/countries";
import { itemScore } from "../../lib/scoring";
import { sleep } from "../lib/http";
import { toSlug } from "../normalize";
import { latestShownItems, latestSnapshots } from "../ranking";
import { gdeltNews, mapLimit, wikiIntro, youtubeDescriptions } from "./evidence";
import { unsupportedNumber } from "./numbers";
import { callJson } from "./providers";

type Input = {
  id: number;
  text: string;
  lang: string | null;
  seenIn: string[]; // 예: ["youtube KR", "google-trends US"]
  channel?: string;
  videoDescription?: string; // 유튜브 영상 설명 앞부분
  encyclopedia?: string; // 위키백과 문서 첫 문단
  news: string[]; // 관련 뉴스 제목 (근거)
  notTopic?: string; // 이 이슈에는 속하지 않는다고 확인된 이슈 이름 (잘못 묶여서 떼어 낸 경우)
  currentTopic?: string; // 지금 묶여 있는 이슈 이름 (다시 정리할 때, 아직 맞으면 그대로 쓰게)
  musicChart?: boolean; // 곡 차트(유튜브 음악)에서만 뜬 곡 → 이슈는 곡 자체, 카테고리는 항상 음악, 이름은 번역하지 않음
  lite?: boolean; // 가벼운 나라에서만 뜬 키워드 → 이슈 묶기·카테고리·민감 여부만 (이름·설명은 화면 순위에 오를 때 promote.ts가 만든다)
};

type Output = {
  id: number;
  topic: string;
  category: string;
  sensitive: boolean;
  [locale: string]: unknown;
};

const SYSTEM = `You organize trending search terms and trending video titles for a multilingual "what the world is searching now" website.
For EACH input item return one object with:
- "id": the input id.
- "topic": short canonical ENGLISH name of the main subject (a person, event, film, game, product, team, match...). For video titles, name the subject, not the video (e.g. "Avengers: Doomsday", not "Doom Vs Magneto - Fight Scene | ... 4K"). For sports matches use "Team A vs Team B". A search for just a team's name (e.g. "lakers", "LA Lakers") belongs to that team's match when EXISTING TOPICS contain exactly one match of that team: reuse the match name. If there is no such match (a trade, a coach change...), keep the team as its own topic. If the item is the same subject as a name in EXISTING TOPICS, reuse that name EXACTLY.
- "category": one of ${CATEGORY_SLUGS.join(", ")}.
- "sensitive": true only for sexual/adult content, graphic gore, hate or extremist content, or self-harm. Ordinary news about crimes, wars or deaths is NOT sensitive: a murder case, shooting, killer, true-crime documentary or its Wikipedia article (e.g. "Killing of JonBenét Ramsey", "Bondi Beach shooting") is false.
${LOCALES.map((l) => `- "${l}": {"title": the topic name as written naturally in ${l === "ko" ? "Korean" : "English"} media, "summary": 1-2 sentences in ${l === "ko" ? "Korean" : "English"}}`).join("\n")}
Rules for "ko.title": write it in Hangul. Transliterate foreign names the way Korean media do (e.g. "Deen Castronovo" → "딘 카스트로노보", "Lee Majors" → "리 메이저스"). Keep Latin letters only for names Korean media normally write in Latin (e.g. "UFC", "G20", "BTS", "iPhone"). For sports matches write "팀A vs 팀B" with "vs" (never "대" or "-"). For songs, albums, films and shows use the official Korean title if Korean media use one; if there is none and the original is in Latin letters, keep the original (e.g. "Just the Way You Are").
For Japanese or Chinese titles, never guess how the characters are read: if the evidence gives an official romanization (e.g. a video title "春が灯り Kenshi Yonezu - Harugatomori"), transliterate from that reading ("하루가토모리"); if there is none, use the Korean media title or keep the original.
Rules for all names ("topic", "ko.title", "en.title"): write full names, never codes or abbreviations from the search term. Expand them using the evidence (e.g. "sl-w vs au-w" → "Sri Lanka Women vs Australia Women", "스리랑카 여자 vs 호주 여자"). If the evidence cannot tell what a code means, keep the term as it is.
Rules for "ko.summary": always end every sentence in the polite "~습니다/~입니다" style (never "~이다/~했다"). Spell the subject's name exactly as in "ko.title".
Rules for "topic": one real-world subject per topic. An outage of several apps of one company is ONE topic (e.g. "Meta outage" covers Instagram, Facebook and WhatsApp being down); a plain app name searched during that outage belongs to that topic too.
Everyday searches that people make in every country regardless of news (weather, lottery results, exchange rates, fuel prices, the time, translation, TV schedules, a site's login page) are NOT one shared world topic. Make such a topic specific to the place it is about, using seenIn and the term itself: e.g. "погода челябинск" → "Chelyabinsk weather", "loterías y apuestas" seen in ES → "Lottery results (Spain)". Reuse an existing topic for these ONLY if it is about the very same place. A named storm, heatwave or disaster IS a real event and may be shared across countries.
Broad words (e.g. "sms", "airline", "corruption", "road safety", "child") have no single subject. Name a specific event or place for them ONLY if the given news clearly reports it AND that is plausibly why people in the "seenIn" countries search it. Otherwise use the plain general subject as the topic (e.g. "SMS", "Airlines", "Corruption"), never add a country that is not in "seenIn", and never reuse an EXISTING TOPICS name that is about another country.
If an item has "musicChart": true, it is a song from a music chart: the topic is the song itself ("Artist - Song title", written exactly as the artist and song appear in the video title or channel, in their original script; never translate or transliterate them), never the film, game or show it comes from, and "category" is music.
If an item has "lite": true, return ONLY "id", "topic", "category" and "sensitive" for it (no locale objects); still reuse an EXISTING TOPICS name exactly when it is the same subject.
If an item has "notTopic", it was checked and is NOT about that topic: never use that name for it.
If an item has "currentTopic", that is the name it already has: return it EXACTLY unless the evidence shows the search is now about a different subject.
Very short terms (e.g. "pl") are ambiguous: judge from the "seenIn" countries what people there mean, and ignore news about another country. If it stays unclear, use the term itself as the topic and "" as the summary.
Input also has "today" (date). Evidence per item: "news" (recent headlines), "seenIn" (where it trends), "channel" and "videoDescription" (for videos), "encyclopedia" (Wikipedia intro: tells WHAT the subject is, not why it trends now).
Rules for "summary": say what the subject is and why it is trending, using ONLY the given evidence. When a news headline tells why it is in the news now (a poll, a release, a match result, a statement...), that reason MUST be the main point; background facts like a birthplace come second or are left out. If the evidence does not explain why, describe only what the subject is, in neutral terms. Never invent events, dates or numbers. Mention a crime, accusation, injury or arrest ONLY if a given headline states it explicitly. A death may also be stated when the encyclopedia gives a death date in the current year or describes the person with a lifespan ending this year (e.g. "(1939–2026)"); then the death MUST be the first point. Do not copy headlines word for word. Max ${AI.summaryMaxChars} characters.
Return JSON: {"items":[...]} with exactly one object per input id.`;

const NEWS_FRESH_DAYS = 3; // 이보다 오래된 뉴스는 "왜 지금 떴는지"의 근거로 쓰지 않는다 (예전에 다른 나라에서 뜬 이유와 섞인다)

function chunk<T>(arr: T[], n: number): T[][] {
  return Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
}

async function buildInputs(db: SupabaseClient, only?: Set<number>, full = false): Promise<Input[]> {
  const snaps = await latestSnapshots(db);
  const rows = await latestShownItems(db, snaps);

  // 처리 대상: 아직 'pending'인 키워드, 가장 높은 점수 기준 내림차순
  const best = new Map<number, number>();
  const seenIn = new Map<number, Set<string>>();
  const channel = new Map<number, string>();
  const videoId = new Map<number, string>();
  const wikiPage = new Map<number, { project: string; article: string }>();
  const onlyVideo = new Map<number, boolean>(); // 유튜브에서만 뜬 키워드(영상 제목)인지
  const onlyMusic = new Map<number, boolean>(); // 유튜브 음악 차트에서만 뜬 곡인지
  const onlyLite = new Map<number, boolean>(); // 가벼운 나라에서만 뜬 키워드인지
  for (const r of rows) {
    if (r.keywords?.ai_status !== "pending" || (only && !only.has(r.keyword_id))) continue;
    const snap = snaps.get(r.snapshot_id)!;
    best.set(r.keyword_id, Math.max(best.get(r.keyword_id) ?? 0, itemScore(snap.source_id, r.rank)));
    (seenIn.get(r.keyword_id) ?? seenIn.set(r.keyword_id, new Set()).get(r.keyword_id)!).add(`${snap.source_id} ${snap.scope}`);
    if (typeof r.extra?.channel === "string") channel.set(r.keyword_id, r.extra.channel);
    if (typeof r.extra?.videoId === "string" && !videoId.has(r.keyword_id)) videoId.set(r.keyword_id, r.extra.videoId);
    if (snap.source_id === "wikipedia" && typeof r.extra?.project === "string" && !wikiPage.has(r.keyword_id))
      wikiPage.set(r.keyword_id, { project: r.extra.project, article: r.raw_title });
    onlyVideo.set(r.keyword_id, (onlyVideo.get(r.keyword_id) ?? true) && isYoutube(snap.source_id));
    onlyMusic.set(r.keyword_id, (onlyMusic.get(r.keyword_id) ?? true) && MUSIC_CHARTS.includes(snap.source_id));
    onlyLite.set(r.keyword_id, !full && (onlyLite.get(r.keyword_id) ?? true) && isLite(snap.scope));
  }
  const ids = [...best.entries()].sort((a, b) => b[1] - a[1]).slice(0, AI.maxPerRun).map(([id]) => id);
  if (!ids.length) return [];

  const texts = new Map<number, { text: string; lang: string | null }>();
  const news = new Map<number, string[]>();
  for (const part of chunk(ids, 200)) {
    const { data: kws, error } = await db.from("keywords").select("id, text, lang").in("id", part);
    if (error) throw new Error(`키워드 조회 실패: ${error.message}`);
    for (const k of kws ?? []) texts.set(k.id, { text: k.text, lang: k.lang });

    const { data: nl } = await db
      .from("news_links")
      .select("keyword_id, title, publisher")
      .in("keyword_id", part)
      .gte("first_seen_at", new Date(Date.now() - NEWS_FRESH_DAYS * 86400e3).toISOString())
      .order("first_seen_at", { ascending: false });
    for (const n of nl ?? []) {
      const list = news.get(n.keyword_id) ?? [];
      if (list.length < AI.maxNewsPerKeyword) list.push(n.publisher ? `${n.title} (${n.publisher})` : n.title);
      news.set(n.keyword_id, list);
    }
  }

  // A. 유튜브 영상 설명 + 위키백과 첫 문단
  const vids = ids.filter((id) => videoId.has(id));
  const descs = await youtubeDescriptions(vids.map((id) => videoId.get(id)!));
  const wikiIds = ids.filter((id) => wikiPage.has(id));
  const intros = await mapLimit(wikiIds, 5, (id) => wikiIntro(wikiPage.get(id)!.project, wikiPage.get(id)!.article));
  const intro = new Map(wikiIds.map((id, i) => [id, intros[i]]));

  // B. 뉴스 근거가 없는 상위 키워드는 GDELT에서 최근 뉴스 검색 (영상 제목은 검색어로 부적합해서 제외)
  const searchIds = ids
    .filter((id) => !news.get(id)?.length && !onlyVideo.get(id) && !onlyLite.get(id) && texts.has(id) && texts.get(id)!.text.length <= 60)
    .slice(0, AI.gdeltMaxPerRun);
  let searched = 0;
  let found = 0;
  for (const id of searchIds) {
    if (searched) await sleep(6_000); // GDELT 요청 간격: 5초에 1번 이하
    searched++;
    let articles;
    try {
      articles = await gdeltNews(texts.get(id)!.text.replace(/_/g, " "));
    } catch (e) {
      console.log(`  GDELT 뉴스 검색 중단 (${searched - 1}개 검색 후): ${e instanceof Error ? e.message : e}`);
      break;
    }
    const top = articles.slice(0, AI.maxNewsPerKeyword);
    if (!top.length) continue;
    found++;
    news.set(id, top.map((a) => `${a.title} (${a.publisher})`));
    // 화면의 "관련 뉴스"에도 쓰이도록 저장 (제목·출처·링크만)
    await db
      .from("news_links")
      .upsert(
        top.map((a) => ({ keyword_id: id, title: a.title, publisher: a.publisher, url: a.url, published_at: a.publishedAt })),
        { onConflict: "keyword_id,url", ignoreDuplicates: true },
      );
  }
  if (searched) console.log(`  GDELT 뉴스 검색: ${searched}개 중 ${found}개에서 뉴스 찾음`);
  console.log(`  추가 근거: 영상 설명 ${descs.size}개, 위키백과 요약 ${[...intro.values()].filter(Boolean).length}개`);

  return ids
    .filter((id) => texts.has(id))
    .map((id) => {
      const desc = videoId.has(id) ? descs.get(videoId.get(id)!) : undefined;
      const enc = intro.get(id);
      return {
        id,
        text: texts.get(id)!.text,
        lang: texts.get(id)!.lang,
        seenIn: [...(seenIn.get(id) ?? [])].slice(0, 8),
        ...(channel.has(id) ? { channel: channel.get(id) } : {}),
        ...(desc ? { videoDescription: desc } : {}),
        ...(enc ? { encyclopedia: enc } : {}),
        ...(onlyMusic.get(id) ? { musicChart: true } : {}),
        ...(onlyLite.get(id) ? { lite: true } : {}),
        news: news.get(id) ?? [],
      };
    });
}

function clean(s: unknown, max: number): string {
  return typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

// AI 응답 검사: 형식이 맞는 항목만 받아들인다
function validate(out: Output, input: Input) {
  const topicName = clean(out.topic, 120);
  const topicSlug = toSlug(topicName);
  if (!topicSlug) return null;
  const category: CategorySlug = input.musicChart
    ? "music"
    : CATEGORY_SLUGS.includes(out.category as CategorySlug)
      ? (out.category as CategorySlug)
      : "other";
  const locales: Record<string, { title: string; summary: string }> = {};
  // 가벼운 나라에서만 뜬 키워드: 이름·설명 없이 묶기만 (이미 있는 이슈면 그 이슈의 이름·설명이 그대로 쓰인다)
  if (input.lite) return { keywordId: input.id, topicSlug, topicName, category, sensitive: out.sensitive === true, locales };
  for (const l of LOCALES) {
    const v = out[l] as { title?: unknown; summary?: unknown } | undefined;
    const title = clean(v?.title, 120) || (l === "en" ? topicName : "");
    if (!title) continue;
    locales[l] = { title, summary: clean(v?.summary, AI.summaryMaxChars + 40) };
  }
  if (!locales.en) return null;
  // 설명에 근거에 없는 숫자가 있으면 모든 언어의 설명을 비운다 (금액·나이 등을 잘못 옮긴 것, numbers.ts)
  const facts = [input.text, input.channel, input.videoDescription, input.encyclopedia, input.currentTopic, topicName, ...input.news].filter((x): x is string => !!x);
  const odd = Object.values(locales).map((l) => unsupportedNumber(l.summary, facts)).find((n) => n !== null);
  if (odd !== undefined) {
    console.log(`  근거에 없는 숫자(${odd})가 있어 설명을 뺌: ${topicName}`);
    for (const l of Object.values(locales)) l.summary = "";
  }
  // 곡: 이름은 모든 언어에서 같은 원래 표기, 설명은 비워 둔다 (차트에서 확인되는 일이 있을 때만 collector/songs.ts가 붙인다)
  if (input.musicChart) for (const l of Object.keys(locales)) locales[l] = { title: topicName, summary: "" };
  return { keywordId: input.id, topicSlug, topicName, category, sensitive: out.sensitive === true, locales };
}

// 다시 정리했는데 같은 이슈로 돌아온 것: 설명을 새로 쓰고, 짧은 문구와 번역은 비워서 뒤 단계가 다시 만들게 한다
async function refreshTexts(db: SupabaseClient, ok: NonNullable<ReturnType<typeof validate>>[], from: Map<number, number>, model: string) {
  const { data, error } = await db.from("keywords").select("id, topic_id").in("id", ok.map((o) => o.keywordId));
  if (error) throw new Error(`다시 정리한 이슈 확인 실패: ${error.message}`);
  const topicOf = new Map((data ?? []).map((k) => [k.id as number, k.topic_id as number | null]));
  const seen = new Set<number>();
  for (const o of ok) {
    const topic = topicOf.get(o.keywordId);
    // 새 설명이 비어 있으면 옛 설명을 그대로 둔다
    if (!topic || topic !== from.get(o.keywordId) || seen.has(topic) || !o.locales.en?.summary || !o.locales.ko?.summary) continue;
    seen.add(topic);
    for (const l of LOCALES) {
      const v = o.locales[l];
      const r = await db.from("topic_localizations").update({ title: v.title, summary: v.summary, tagline: null, model, generated_at: new Date().toISOString() }).eq("topic_id", topic).eq("locale", l);
      if (r.error) throw new Error(`설명 바꾸기 실패: ${r.error.message}`);
    }
    const d = await db.from("topic_localizations").delete().eq("topic_id", topic).in("locale", TRANSLATED_LOCALES);
    if (d.error) throw new Error(`번역 초기화 실패: ${d.error.message}`);
  }
}

// only: 이 키워드만 처리, avoid: 키워드별로 다시 묶으면 안 되는 이슈 이름 (avoidWithoutNews: 최근 뉴스가 없을 때만)
// current: 지금 이슈 이름, reject: 이 이름·설명이면 받아들이지 않는다
// refresh: 키워드 → 원래 이슈. 다시 정리한 결과가 같은 이슈면 옛 설명을 새 설명으로 바꾼다 (보통은 처음 만든 설명을 유지한다)
export async function processPendingKeywords(
  db: SupabaseClient,
  opts: { only?: number[]; avoid?: Map<number, string>; avoidWithoutNews?: Map<number, string>; refresh?: Map<number, number>; current?: Map<number, string>; reject?: (id: number, topic: string, summary: string) => boolean; full?: boolean } = {},
): Promise<{ done: number; failed: number; models?: string }> {
  const inputs = (await buildInputs(db, opts.only ? new Set(opts.only) : undefined, opts.full)).map((it) => {
    const not = opts.avoid?.get(it.id) ?? (it.news.length ? undefined : opts.avoidWithoutNews?.get(it.id));
    const cur = opts.current?.get(it.id);
    return { ...it, ...(not ? { notTopic: not } : {}), ...(cur ? { currentTopic: cur } : {}) };
  });
  if (!inputs.length) return { done: 0, failed: 0 };

  const { data: tp } = await db.from("topics").select("name").order("last_seen_at", { ascending: false }).limit(150);
  const existing = (tp ?? []).map((t) => t.name);

  let done = 0;
  let failed = 0;
  const modelUse = new Map<string, number>();
  const fallbackReasons = new Set<string>();
  // AI 정리 전체 시간 제한. 다 못 한 키워드는 다음 수집 때 이어서 처리한다
  const until = Date.now() + AI.timeBudgetMin * 60_000;
  // 묶음 여러 개를 동시에 보낸다 (모델마다 한도가 따로라 동시에 보내도 된다). 한 곳이 멈추면 모두 멈춤
  const batches = chunk(inputs, AI.batchSize);
  let next = 0;
  let stop = false;
  let timeNoted = false;
  let allFailed = 0; // 모든 모델이 실패한 묶음이 연달아 몇 번인지
  const worker = async () => {
  while (!stop && next < batches.length) {
    const batch = batches[next++];
    if (Date.now() > until - 30_000) {
      if (!timeNoted) console.log(`  AI 시간 제한(${AI.timeBudgetMin}분) 도달 — 남은 키워드는 다음 수집 때 처리`);
      timeNoted = true;
      break;
    }
    // today: 위키백과 생몰년(예: 1939–2026)으로 올해 별세를 알아볼 수 있게
    const user = JSON.stringify({ today: new Date().toISOString().slice(0, 10), existingTopics: existing, items: batch });
    let result;
    try {
      result = await callJson(SYSTEM, user, until);
    } catch (e) {
      // 모든 모델이 실패 → 이번 수집은 여기서 멈추고 다음 수집 때 이어서
      // 한 묶음만 실패하면 그 묶음은 다음 수집 때로 미루고 계속. 연달아 3번 실패하면 이번에는 멈춤
      allFailed++;
      if (allFailed < 3) continue;
      if (!stop) console.log(`  AI 중단: ${e instanceof Error ? e.message : e}`);
      stop = true;
      break;
    }
    allFailed = 0;
    modelUse.set(result.model, (modelUse.get(result.model) ?? 0) + 1);
    result.skipped.forEach((s) => fallbackReasons.add(s.replace(/:.*$/, "")));

    let parsed: { items?: Output[] } = {};
    try {
      parsed = JSON.parse(result.text);
    } catch {
      parsed = {};
    }
    const byId = new Map((parsed.items ?? []).map((o) => [Number(o.id), o]));
    const ok = [];
    const bad: number[] = [];
    for (const input of batch) {
      const v = byId.has(input.id) ? validate(byId.get(input.id)!, input) : null;
      if (v && !opts.reject?.(input.id, v.topicName, v.locales.en?.summary ?? "")) ok.push(v);
      else bad.push(input.id);
    }

    const { error } = await db.rpc("apply_ai_results", { p_model: result.model, p_items: ok, p_failed: bad });
    if (error) throw new Error(`AI 결과 저장 실패: ${error.message}`);
    if (opts.refresh) await refreshTexts(db, ok, opts.refresh, result.model);
    done += ok.length;
    failed += bad.length;
    for (const o of ok) if (!existing.includes(o.topicName)) existing.push(o.topicName);
  }
  };
  await Promise.all(Array.from({ length: Math.min(AI.concurrency, batches.length) }, worker));
  if (fallbackReasons.size) console.log(`  백업 모델로 넘어간 이유: ${[...fallbackReasons].join(" / ")}`);
  const models = [...modelUse.entries()].map(([m, n]) => `${m} ${n}회`).join(", ");
  return { done, failed, models: models || undefined };
}
