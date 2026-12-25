// 제목 확인: 구글 검색어에 붙은 이슈 이름이 검색어의 뜻과 같은지 다른 요청으로 한 번 더 묻는다.
// 뜻이 넓은 단어가 뜨면 첫 AI가 함께 온 뉴스의 주인공을 이름으로 붙이는 일이 잦다
// (2026-12-23 실측 12%. 예: 그리스의 "θάνατος"(죽음) → "Diego Maradona", 이탈리아의 "natale"(크리스마스) → 12월 보름달).
//   1) 검색어·이름·뉴스를 보여 주고 맞음/너무 좁음/다름을 묻고, 틀리면 올바른 이름을 받는다
//   2) 제안이 지금 이름과 사실상 같으면 코드가 뺀다 (AI가 맞는 것도 자주 틀렸다고 한다)
//   3) 어느 이름이 맞는지 순서를 바꿔 두 번 묻는다. 둘 다 새 이름이면 바꾸고, 갈리면 하루 동안 원래 검색어만 보여 준다
// 순위 계산 전에 하므로 순위도 함께 바로잡힌다. 한 검색어는 같은 이슈에 대해 한 번만 확인한다 (keywords.label_checked).
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORY_SLUGS, type CategorySlug } from "../../config/categories";
import { AI_LOCALES, TRANSLATED_LOCALES } from "../../config/limits";
import { toSlug } from "../normalize";
import { latestShownItems, latestSnapshots } from "../ranking";
import { callJson } from "./providers";
import { withoutPlace, type Recheck } from "./recheck";

const BATCH = 30;
const CONCURRENCY = 4;
const MAX_PER_RUN = 600;
const TIME_BUDGET_MS = 3 * 60_000;
const NEWS_DAYS = 3;

const FIRST = `You check labels on a trending-search website. Each item is a search term, the countries where it trends, the topic label it was given, and news headlines.
A visitor sees the label INSTEAD of the search term, so the label must say what the term itself means.
Verdict for each item:
- "ok": the label is the same subject as the term: a translation, transliteration, full name, abbreviation, official name, the match between the teams in the term, or the same subject with the country or year where it trends added. Also ok when the term itself names a specific event, person or product that belongs to the label (a quote or headline about it).
- "narrow": the term is a broad everyday word (death, Christmas, arrest, prosecutor, smartphone, a country name) and the label is one particular person, product, company or news story picked from a headline.
- "wrong": the label is a different person, team, place, thing or country than the term.
When the term is broad but the label is an event of that very kind in that country (earthquake -> the earthquake there today), it is "ok".
When the term is a team and the label is a match of that very team, it is "ok".
For "narrow" and "wrong", also give:
- "name": the correct plain English name of what the term itself means, always translated into English (a person's own name, "Christmas", "Death", "Smartphones"). Never add anything taken from a headline. For everyday searches that every country makes separately (weather, fuel prices, lottery results, exchange rates, taxes, pensions, horoscopes), add the country where it trends: "Weather (Ireland)". Never add a country to other words or holidays ("Christmas").
- "ko": the same name in Korean, as Korean media write it, with the country too if "name" has one: "날씨 (아일랜드)".
- "broad": true if the term is a general word, false if it names one particular person, organization, product, place or event.
- "category": one of ${CATEGORY_SLUGS.join(", ")}.
Judge every item on its own. Return JSON {"items":[{"id":1,"verdict":"ok"},{"id":2,"verdict":"narrow","name":"...","ko":"...","broad":true,"category":"..."}]} with every input id.`;

const SECOND = `Each item is a search term, the countries where it trends, and two possible labels "a" and "b" that a trending-search website could show INSTEAD of the term.
Pick the label that tells a visitor what the search term itself means.
- A label about one particular person, company, product or news story is right only if the term itself names it or clearly refers to it.
- If both labels are about the same subject and one only adds the country where the term trends, or is the usual full name, pick that fuller one.
- If the term is a team and one label is a match of that very team, pick the match.
- If the term is a kind of event (earthquake, supermoon) and one label is an event of that very kind in a country where the term trends, pick that event. This does not apply to other broad words: for "arrest", "lawsuit" or "Christmas" pick the general word.
- "same": both are equally right, or you do not know the term.
Return JSON {"items":[{"id":1,"pick":"a"|"b"|"same"}]} with every input id.`;

export type LabelItem = { id: number; term: string; scopes: string[]; topic: string; news: string[] };
type Fix = { name: string; ko: string; broad: boolean; category: CategorySlug };
export type Verdict = { id: number; result: "ok" } | { id: number; result: "plain" } | ({ id: number; result: "fix" } & Fix);

const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const key = (s: string) => plain(s).replace(/\b(in|of|the)\b/g, " ").replace(/[^\p{L}\p{N}]+/gu, "").replace(/s$/, "");
const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 120) : "");

// 제안한 이름이 지금 이름과 사실상 같은지 (뜬 나라를 덧붙인 것만 다른 경우 포함)
function sameLabel(it: LabelItem, name: string): boolean {
  // 팀 이름을 검색한 것은 그 팀의 경기에 묶는 것이 맞다 ("lazio vs" → "Inter vs Lazio")
  if (/ vs /i.test(it.topic) && key(name).length > 2 && key(it.topic).includes(key(name))) return true;
  const scopes = new Set(it.scopes);
  const now = [key(it.topic), key(withoutPlace(it.topic, scopes))];
  return [key(name), key(withoutPlace(name, scopes))].some((n) => n && now.includes(n));
}

async function inBatches<T>(list: T[], until: number, work: (part: T[]) => Promise<void>): Promise<void> {
  const parts = Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) => list.slice(i * BATCH, (i + 1) * BATCH));
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, parts.length) }, async () => {
      while (next < parts.length && Date.now() < until - 15_000) {
        const part = parts[next++];
        try {
          await work(part);
        } catch (e) {
          console.log(`  제목 확인 실패: ${e instanceof Error ? e.message.slice(0, 160) : e}`);
        }
      }
    }),
  );
}

// 데이터베이스를 쓰지 않는 판단 부분. 답을 다 받지 못한 것은 결과에 없다 (다음 수집 때 다시 묻는다)
export async function judgeLabels(items: LabelItem[], until: number): Promise<Verdict[]> {
  const out: Verdict[] = [];
  const doubt = new Map<number, LabelItem & Fix>();
  await inBatches(items, until, async (part) => {
    const input = part.map((it) => ({ id: it.id, term: it.term, trendsIn: it.scopes.slice(0, 6), topic: it.topic, news: it.news }));
    const res = JSON.parse((await callJson(FIRST, JSON.stringify({ items: input }), until, { best: part[0] === items[0] })).text) as { items?: Record<string, unknown>[] };
    const byId = new Map((res.items ?? []).map((o) => [Number(o.id), o]));
    for (const it of part) {
      const o = byId.get(it.id);
      if (!o) continue;
      const name = clean(o.name);
      if (o.verdict === "ok" || key(it.topic) === key(it.term)) out.push({ id: it.id, result: "ok" });
      else if ((o.verdict === "narrow" || o.verdict === "wrong") && toSlug(name)) {
        if (sameLabel(it, name)) out.push({ id: it.id, result: "ok" });
        else
          doubt.set(it.id, {
            ...it,
            name,
            ko: clean(o.ko) || name,
            broad: o.broad !== false,
            category: CATEGORY_SLUGS.includes(o.category as CategorySlug) ? (o.category as CategorySlug) : "other",
          });
      }
    }
  });

  const votes = new Map<number, string[]>();
  const ask = (flip: boolean) =>
    inBatches([...doubt.values()], until, async (part) => {
      // 새 이름이 a에 오는지: 항목마다 다르고, 두 번째에는 반대로
      const newIsA = (id: number) => (id % 2 === 1) !== flip;
      const input = part.map((d) => ({ id: d.id, term: d.term, trendsIn: d.scopes.slice(0, 6), a: newIsA(d.id) ? d.name : d.topic, b: newIsA(d.id) ? d.topic : d.name }));
      const res = JSON.parse((await callJson(SECOND, JSON.stringify({ items: input }), until)).text) as { items?: { id: unknown; pick: unknown }[] };
      for (const o of res.items ?? []) {
        const id = Number(o.id);
        if (!part.some((d) => d.id === id) || !["a", "b", "same"].includes(o.pick as string)) continue;
        const vote = o.pick === "same" ? "same" : (o.pick === "a") === newIsA(id) ? "new" : "now";
        votes.set(id, [...(votes.get(id) ?? []), vote]);
      }
    });
  await Promise.all([ask(false), ask(true)]);
  for (const d of doubt.values()) {
    const v = votes.get(d.id) ?? [];
    if (v.length !== 2) continue;
    // 영어로 옮기지 못한 이름은 뜻을 모르는 것이다 → 원래 검색어만
    const known = /[a-z]/i.test(d.name.normalize("NFKD"));
    if (known && v.every((x) => x === "new")) out.push({ id: d.id, result: "fix", name: d.name, ko: d.ko, broad: d.broad, category: d.category });
    else out.push({ id: d.id, result: v.includes("now") && !v.includes("new") ? "ok" : "plain" });
  }
  return out;
}

export async function checkLabels(db: SupabaseClient): Promise<{ checked: number; fixed: number; plain: Recheck[]; waiting: number }> {
  const snaps = await latestSnapshots(db);
  const seen = new Map<number, { term: string; topic: number; best: number; scopes: Set<string> }>();
  for (const r of await latestShownItems(db, snaps)) {
    const s = snaps.get(r.snapshot_id);
    const k = r.keywords;
    if (s?.source_id !== "google-trends" || !k?.topic_id || k.ai_status !== "done" || k.is_sensitive) continue;
    const o = seen.get(r.keyword_id) ?? { term: k.text, topic: k.topic_id, best: 99, scopes: new Set<string>() };
    o.best = Math.min(o.best, r.rank);
    o.scopes.add(s.scope);
    seen.set(r.keyword_id, o);
  }
  const ids = [...seen.keys()];
  const checkedAs = new Map<number, number>();
  const names = new Map<number, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("keywords").select("id, label_checked").in("id", ids.slice(i, i + 200)).not("label_checked", "is", null);
    if (error) throw new Error(`확인 기록 조회 실패: ${error.message}`);
    for (const k of data ?? []) checkedAs.set(k.id, k.label_checked);
  }
  const topicIds = [...new Set([...[...seen.values()].map((o) => o.topic), ...checkedAs.values()])];
  for (let i = 0; i < topicIds.length; i += 200) {
    const { data, error } = await db.from("topics").select("id, name").in("id", topicIds.slice(i, i + 200));
    if (error) throw new Error(`이슈 이름 조회 실패: ${error.message}`);
    for (const t of data ?? []) names.set(t.id, t.name);
  }

  const mark = async (list: number[]) => {
    const byTopic = new Map<number, number[]>();
    for (const id of list) byTopic.set(seen.get(id)!.topic, [...(byTopic.get(seen.get(id)!.topic) ?? []), id]);
    for (const [topic, kws] of byTopic) {
      const { error } = await db.from("keywords").update({ label_checked: topic }).in("id", kws);
      if (error) throw new Error(`확인 기록 저장 실패: ${error.message}`);
    }
  };
  // 확인한 이슈가 없어졌으면 다른 이슈와 합쳐진 것이다. 같은 대상으로 판단해 합쳤으니 다시 묻지 않는다 (합치고 나누기가 되풀이되지 않게)
  const merged = ids.filter((id) => checkedAs.has(id) && checkedAs.get(id) !== seen.get(id)!.topic && !names.has(checkedAs.get(id)!));
  await mark(merged);
  const skip = new Set(merged);
  const todo = ids
    .filter((id) => !skip.has(id) && checkedAs.get(id) !== seen.get(id)!.topic && names.has(seen.get(id)!.topic))
    .sort((a, b) => seen.get(a)!.best - seen.get(b)!.best)
    .slice(0, MAX_PER_RUN);
  if (!todo.length) return { checked: 0, fixed: 0, plain: [], waiting: 0 };

  const news = new Map<number, string[]>();
  for (let i = 0; i < todo.length; i += 100) {
    const { data, error } = await db
      .from("news_links")
      .select("keyword_id, title")
      .in("keyword_id", todo.slice(i, i + 100))
      .gte("first_seen_at", new Date(Date.now() - NEWS_DAYS * 86400e3).toISOString())
      .order("first_seen_at", { ascending: false });
    if (error) throw new Error(`뉴스 조회 실패: ${error.message}`);
    for (const n of data ?? []) {
      const l = news.get(n.keyword_id) ?? [];
      if (l.length < 3) l.push(n.title.slice(0, 140));
      news.set(n.keyword_id, l);
    }
  }
  const items = todo.map((id) => {
    const o = seen.get(id)!;
    return { id, term: o.term, scopes: [...o.scopes], topic: names.get(o.topic)!, news: news.get(id) ?? [] };
  });
  const verdicts = await judgeLabels(items, Date.now() + TIME_BUDGET_MS);
  const itemOf = new Map(items.map((it) => [it.id, it]));

  await mark(verdicts.filter((v) => v.result === "ok").map((v) => v.id));

  const fixes = verdicts.filter((v) => v.result === "fix");
  if (fixes.length) {
    const { error } = await db.rpc("apply_ai_results", {
      p_model: "label-check",
      p_items: fixes.map((f) => ({
        keywordId: f.id,
        topicSlug: toSlug(f.name),
        topicName: f.name,
        category: f.category,
        sensitive: false,
        // 설명은 비워 둔다. 특정 대상이면 뒤 단계(tagline.ts)가 근거를 보고 채운다
        locales: { en: { title: f.name, summary: "" }, ko: { title: f.ko, summary: "" } },
      })),
      p_failed: [],
    });
    if (error) throw new Error(`제목 고치기 실패: ${error.message}`);
    const topicOf = new Map<number, number>();
    for (let i = 0; i < fixes.length; i += 200) {
      const { data, error: e } = await db.from("keywords").select("id, topic_id").in("id", fixes.slice(i, i + 200).map((f) => f.id));
      if (e) throw new Error(`고친 이슈 조회 실패: ${e.message}`);
      for (const k of data ?? []) topicOf.set(k.id, k.topic_id);
    }
    for (const f of fixes) seen.get(f.id)!.topic = topicOf.get(f.id)!;
    await mark(fixes.map((f) => f.id));
    // 넓은 낱말은 왜 떴는지 지어내지 않게 설명과 문구를 비운다. 이미 있던 이슈로 옮긴 것도 비운다
    // (다른 나라 뉴스로 쓴 옛 설명이 붙어 있을 수 있다. 예: "Christmas"에 인도의 새 지침 이야기)
    const broad = [...new Set(fixes.filter((f) => f.broad).map((f) => topicOf.get(f.id)!))];
    for (let i = 0; i < broad.length; i += 200) {
      const part = broad.slice(i, i + 200);
      const { data, error: e } = await db.from("topic_localizations").select("topic_id").in("topic_id", part).eq("locale", "en").not("summary", "is", null);
      if (e) throw new Error(`옛 설명 확인 실패: ${e.message}`);
      const u = await db.from("topic_localizations").update({ summary: null, tagline: "" }).in("topic_id", part).in("locale", AI_LOCALES);
      if (u.error) throw new Error(`설명 비우기 실패: ${u.error.message}`);
      const old = (data ?? []).map((r) => r.topic_id);
      const d = old.length ? await db.from("topic_localizations").delete().in("topic_id", old).in("locale", TRANSLATED_LOCALES) : null;
      if (d?.error) throw new Error(`번역 초기화 실패: ${d.error.message}`);
    }
    for (const f of fixes) console.log(`  제목 고침: ${itemOf.get(f.id)!.term} : ${itemOf.get(f.id)!.topic} → ${f.name}${f.broad ? " (넓은 말)" : ""}`);
  }

  const unsure = verdicts.filter((v) => v.result === "plain").map((v) => v.id);
  if (unsure.length) {
    const { error } = await db.from("keywords").update({ topic_id: null, ai_status: "failed" }).in("id", unsure);
    if (error) throw new Error(`원래 검색어로 두기 실패: ${error.message}`);
    console.log(`  제목이 확실하지 않아 원래 검색어만 보여 줌: ${unsure.map((id) => itemOf.get(id)!.term).join(", ")}`);
  }
  const at = new Date().toISOString();
  return { checked: verdicts.length, fixed: fixes.length, plain: unsure.map((id) => ({ id, at, raw: true })), waiting: items.length - verdicts.length };
}
