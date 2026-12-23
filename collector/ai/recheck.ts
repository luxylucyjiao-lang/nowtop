// 옛 제목 다시 확인: 검색어는 처음 뜬 날 한 번만 AI가 정리하므로, 뜻이 넓은 단어(sms, airline 등)가 며칠 뒤
// 다른 나라에서 다른 이유로 떠도 옛 이슈에 그대로 묶여 있었다 (예: 폴란드의 "SMS verification in Poland" → 스웨덴 목록).
// 구글 트렌드 목록의 검색어 중 아래 둘을 골라 최근 뉴스로 다시 정리한다. AI를 쓰지 않고 고르며, 한 검색어는 하루 한 번만 확인한다.
//   1) 나라가 어긋남: 이슈 이름에 나라가 있는데 지금 그 나라 목록에는 없고 검색어에도 그 나라가 없다
//      → 먼저 이슈에서 떼어 낸다 (다시 정리될 때까지 원래 검색어만 보인다). 다시 물어도 어긋나면 하루 동안 원래 검색어만 보여 준다
//   2) 돌아온 검색어: 어제·그제 없다가 다시 떴고 설명이 이틀 넘은 것 → 설명까지 새로 쓴다
import type { SupabaseClient } from "@supabase/supabase-js";
import { SOURCES } from "../../config/sources";
import { alwaysOnHistoryOnce, latestShownItems, latestSnapshots } from "../ranking";
import { processPendingKeywords } from "./process";

const MAX_PER_RUN = 40;
const FRESH_HOURS = 24; // 방금 정리한 것은 믿는다 (다른 나라의 큰 사건이 뜬 경우도 있다)
const RETURN_HOURS = 48;

// 나라 이름 (이슈 이름은 영어, 검색어는 어느 말이든)
const LANGS = ["en", "ko", "ja", "zh", "zh-Hant", "es", "pt", "id", "de", "fr", "pl", "it", "nl", "tr", "ru", "uk", "ar", "he", "sv", "nb", "da", "fi", "cs", "ro", "hu", "el", "vi", "th", "hi", "bn", "ur", "ms", "fil"];
const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const COUNTRIES = (() => {
  const names = LANGS.map((l) => new Intl.DisplayNames([l], { type: "region", fallback: "none" }));
  const out: { code: string; name: RegExp; words: string[] }[] = [];
  for (let a = 65; a < 91; a++)
    for (let b = 65; b < 91; b++) {
      const code = String.fromCharCode(a, b);
      const en = names[0].of(code);
      if (!en || ["EU", "EZ", "UN", "XA", "XB", "ZZ", "QO"].includes(code)) continue;
      const words = [...new Set(names.map((n) => n.of(code)).filter((x): x is string => !!x).map(plain))].filter((w) => w.length > 1);
      const alias = { GB: "|\\buk\\b|\\bbritain\\b", US: "|\\busa\\b|\\bu\\.s\\.", AE: "|\\buae\\b", CZ: "|\\bczech republic\\b", TR: "|\\bturkey\\b" }[code] ?? "";
      out.push({ code, name: new RegExp(`\\b${plain(en).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b${alias}`), words });
    }
  return out;
})();

// 이슈 이름의 나라가 지금 목록의 나라들과도, 검색어와도 맞지 않는지. 나라 자체가 주제인 이슈("Iran")와 경기는 제외
export function placeMismatch(topicName: string, term: string, scopes: Set<string>): boolean {
  const name = plain(topicName);
  if (/ vs /.test(name)) return false;
  const found = COUNTRIES.filter((c) => c.name.test(name));
  if (!found.length || found.some((c) => scopes.has(c.code) || c.words.includes(name))) return false;
  const t = plain(term);
  return !found.some((c) => c.name.test(t) || c.words.some((w) => t.includes(w)));
}

// 이름에서 지금 뜬 나라의 이름을 뺀 것 ("Pensions in Finland" → "pensions in "). 제목 확인(label.ts)이 같은 이름인지 볼 때 쓴다
export function withoutPlace(name: string, scopes: Set<string>): string {
  let s = plain(name);
  for (const c of COUNTRIES) if (scopes.has(c.code)) s = s.replace(c.name, " ");
  return s;
}

export type Recheck = { id: number; at: string; raw?: boolean; name?: string }; // raw: 하루 동안 AI 제목 없이 둔 것, name: 떼어 낸 이슈 이름

export async function recheckOldTopics(db: SupabaseClient, before: Recheck[]): Promise<{ log: Recheck[]; detached: number; returned: number; done: number }> {
  const now = Date.now();
  let log = before.filter((r) => now - +new Date(r.at) < FRESH_HOURS * 3600e3);
  const recent = new Set(log.map((r) => r.id));
  const pending = { ai_status: "pending", ai_attempts: 0 };
  // 하루가 지난 것은 다시 보통 검색어로 돌려놓는다 (다음에 뜨면 새로 정리된다)
  const release = before.filter((r) => r.raw && !recent.has(r.id)).map((r) => r.id);
  if (release.length) {
    const { error } = await db.from("keywords").update(pending).in("id", release).is("topic_id", null);
    if (error) throw new Error(`검색어 되돌리기 실패: ${error.message}`);
  }

  const snaps = await latestSnapshots(db);
  type Kw = { id: number; text: string; topic: number; google: boolean; best: number };
  // 지난번에 AI가 답을 못 준 것(아직 대기 중): 하루를 기다리지 않고 이번에 다시 묻는다
  const retry = new Map<number, Kw & { here: Set<string> }>();
  const kws = new Map<number, Kw>();
  const scopes = new Map<number, Set<string>>(); // 이슈 → 지금 뜬 나라 (모든 출처)
  for (const r of await latestShownItems(db, snaps)) {
    const topic = r.keywords?.topic_id;
    const s = snaps.get(r.snapshot_id);
    if (s && r.keywords?.ai_status === "pending" && recent.has(r.keyword_id) && !r.keywords.is_sensitive) {
      const k = retry.get(r.keyword_id) ?? { id: r.keyword_id, text: r.keywords.text, topic: topic ?? 0, google: true, best: 99, here: new Set<string>() };
      k.here.add(s.scope);
      retry.set(k.id, k);
    }
    if (!topic || !s || r.keywords!.is_sensitive || r.rank > SOURCES[s.source_id].show) continue;
    (scopes.get(topic) ?? scopes.set(topic, new Set()).get(topic)!).add(s.scope);
    const k = kws.get(r.keyword_id) ?? { id: r.keyword_id, text: r.keywords!.text, topic, google: true, best: 99 };
    if (s.source_id !== "google-trends") k.google = false; // 위키백과 문서는 대상이 정해져 있어 헷갈릴 일이 없다
    k.best = Math.min(k.best, r.rank);
    kws.set(k.id, k);
  }
  const list = [...kws.values()].filter((k) => k.google && !recent.has(k.id));
  const ids = [...new Set(list.map((k) => k.topic))];
  const topics = new Map<number, { name: string; made: number; described?: boolean }>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("topics").select("id, name, topic_localizations(locale, summary, generated_at)").eq("topic_localizations.locale", "en").in("id", ids.slice(i, i + 200));
    if (error) throw new Error(`이슈 조회 실패: ${error.message}`);
    for (const t of data ?? []) {
      const loc = (t.topic_localizations as { summary: string | null; generated_at: string }[])[0];
      if (loc) topics.set(t.id, { name: t.name, made: +new Date(loc.generated_at), described: !!loc.summary });
    }
  }
  const days = new Map((await alwaysOnHistoryOnce(db, "search")).days);
  const wrong: Kw[] = [];
  const back: Kw[] = [];
  for (const k of list.sort((a, b) => a.best - b.best)) {
    const t = topics.get(k.topic);
    if (!t || wrong.length + back.length >= MAX_PER_RUN) continue;
    const age = (now - t.made) / 3600e3;
    // 설명을 일부러 비운 넓은 낱말(label.ts)은 돌아와도 새로 쓰지 않는다
    const seen = days.get(`t${k.topic}`) ?? [];
    if (age > FRESH_HOURS && placeMismatch(t.name, k.text, scopes.get(k.topic)!)) wrong.push(k);
    else if (t.described && age > RETURN_HOURS && seen.length && !seen.includes(1) && !seen.includes(2)) back.push(k);
  }
  const nameOf = new Map<number, string>();
  for (const k of wrong) nameOf.set(k.id, topics.get(k.topic)!.name);
  const nowIn = new Map<number, Set<string>>(wrong.map((k) => [k.id, scopes.get(k.topic)!]));
  if (retry.size) {
    const oldName = new Map(log.map((r) => [r.id, r.name]));
    const ts = [...new Set([...retry.values()].map((k) => k.topic).filter((t) => t && !topics.has(t)))];
    const { data, error } = ts.length ? await db.from("topics").select("id, name").in("id", ts) : { data: [], error: null };
    if (error) throw new Error(`이슈 조회 실패: ${error.message}`);
    for (const t of data ?? []) topics.set(t.id, { name: t.name, made: 0 });
    for (const k of retry.values()) {
      if (k.topic) {
        if (topics.has(k.topic)) back.push(k);
        continue;
      }
      wrong.push(k);
      nowIn.set(k.id, k.here);
      if (oldName.get(k.id)) nameOf.set(k.id, oldName.get(k.id)!);
    }
    log = log.filter((r) => !retry.has(r.id));
  }
  if (!wrong.length && !back.length) return { log, detached: 0, returned: 0, done: 0 };

  for (const k of wrong) console.log(`  나라가 어긋난 제목: ${k.text} ← ${nameOf.get(k.id) ?? "?"} (지금 ${[...nowIn.get(k.id)!].slice(0, 5).join(", ")})`);
  for (const [part, patch] of [[wrong, { ...pending, topic_id: null }], [back, pending]] as const) {
    if (!part.length) continue;
    const { error } = await db.from("keywords").update(patch).in("id", part.map((k) => k.id));
    if (error) throw new Error(`다시 확인 표시 실패: ${error.message}`);
  }
  const all = [...wrong, ...back];
  const at = new Date().toISOString();
  const byId = new Map(wrong.map((k) => [k.id, k]));
  const raw = new Set<number>();
  const done = await processPendingKeywords(db, {
    only: all.map((k) => k.id),
    full: true,
    // 근거가 될 최근 뉴스가 없으면 원래 이슈로 다시 묶지 않는다
    avoidWithoutNews: nameOf,
    current: new Map(back.map((k) => [k.id, topics.get(k.topic)!.name])),
    reject: (id, topic, summary) => {
      const k = byId.get(id);
      const here = nowIn.get(id);
      // 이름에 나라가 없어도 설명이 다른 나라 이야기면 받지 않는다 (예: 나이지리아의 "pl" → 폴란드 배달 앱 "Pyszne.pl")
      const bad = !!k && (placeMismatch(topic, k.text, here!) || placeMismatch(summary, k.text, here!));
      if (bad) raw.add(id);
      return bad;
    },
    refresh: new Map(all.map((k) => [k.id, k.topic])),
  });
  if (raw.size) {
    const { error } = await db.from("keywords").update({ ai_status: "failed" }).in("id", [...raw]);
    if (error) throw new Error(`원래 검색어로 두기 실패: ${error.message}`);
    console.log(`  다시 물어도 나라가 어긋나 원래 검색어만 보여 줌: ${[...raw].map((id) => byId.get(id)!.text).join(", ")}`);
  }
  return { log: [...log, ...all.map((k) => ({ id: k.id, at, ...(raw.has(k.id) ? { raw: true } : {}), ...(nameOf.has(k.id) ? { name: nameOf.get(k.id) } : {}) }))], detached: wrong.length, returned: back.length, done: done.done };
}
