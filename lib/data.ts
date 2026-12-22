// 화면용 데이터 읽기 (공개 읽기 전용 키 사용). 결과는 캐시해 두고, 수집 후 "rankings" 태그로 새로 고친다.
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { ALWAYS_DAYS, alwaysOnFrom, foreignOf, foreignRows, rowId, rowsOfKind, sortWorld, worldAggregate, rollUpSeries, type LatestItem, type SeriesInfo, type Snap, type WorldAgg } from "@/collector/ranking";
import { loadBundle, rowsFor, seriesFrom, type BundleIndex } from "@/lib/bundle";
import { TRENDING, continentOf, type Continent, type Portal } from "@/config/countries";
import { SOURCE_IDS, SOURCES, isSearch, isTrend, isYoutube, type SourceId } from "@/config/sources";
import { CATEGORY_POWER, WORLD_POWER, itemScore } from "@/lib/scoring";
import type { Locale } from "@/lib/i18n";

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) throw new Error("Supabase 주소/공개 키가 설정되지 않음");
  return createClient(url, key, { auth: { persistSession: false } });
}

// 새로 고침 주기 (Vercel 무료 사용량을 아끼려고 나눈다, app/api/revalidate):
// hot = 메인·세계·분야·대륙 (매시간) / country = 나라 페이지 (3시간마다) / detail = 이슈 페이지·위쪽 나라 바로가기 (6시간마다)
// 같은 데이터라도 주기마다 따로 저장해야 한다 (안쪽 캐시의 표시가 바깥 페이지에도 붙어, 하나를 새로 고치면 그것을 쓰는 페이지가 모두 새로 만들어진다)
export type Tier = "hot" | "country" | "detail";
const TIER_HOURS: Record<Tier, number> = { hot: 3, country: 4, detail: 7 };
function cacheRankings(tier: Tier = "hot") {
  // 아래 시간은 새로 고침 신호가 빠졌을 때를 위한 안전장치 (주기보다 조금 길게).
  // expire 30일: 데이터베이스가 막혀 새로 만들 수 없을 때도 마지막 화면을 계속 보여 준다 (2026-12 Supabase 전송량 초과 때 도입)
  cacheLife({ stale: 300, revalidate: TIER_HOURS[tier] * 3600, expire: 30 * 86400 });
  cacheTag("rankings", `rankings-${tier}`);
}

// 출처·나라별 최신 목록. 모든 페이지가 같은 것을 쓰므로 한 번만 읽어 함께 쓴다 (배포 때 수천 페이지가 같은 조회를 반복하지 않게)
// previous: 순위 등락(▲▼ NEW)을 계산할 직전 목록
// (previous: 여러 출처를 합친 목록용, previousOwn: 한 출처만 보는 목록용. collector/ranking.ts 설명 참고)
async function snapshotEntries(tier: Tier): Promise<Record<"latest" | "previous" | "previousOwn", [number, Snap][]>> {
  "use cache";
  cacheRankings(tier);
  const { snaps } = (await loadBundle()).b;
  const pairs = (list: Snap[]) => list.map((x) => [x.id, x] as [number, Snap]);
  return { latest: pairs(snaps.latest), previous: pairs(snaps.previous), previousOwn: pairs(snaps.previousOwn) };
}
const sharedSnapshots = async (tier: Tier = "hot") => new Map((await snapshotEntries(tier)).latest);
// 같은 캐시 함수를 한 번만 불러 최신·직전 목록을 함께 받는다 (두 번 부르면 Next가 캐시 안에서 막는다)
const sharedSnapshotSets = async (own = false, tier: Tier = "hot") => {
  const e = await snapshotEntries(tier);
  return { snaps: new Map(e.latest), prev: new Map(own ? e.previousOwn : e.previous) };
};

// 국내 거주 외국인 검색으로 보이는 항목 (collector/ranking.ts foreignRows). 지금 목록과 직전 목록 모두
async function foreignEntries(tier: Tier): Promise<string[]> {
  "use cache";
  cacheRankings(tier);
  const ix = await loadBundle();
  const e = await snapshotEntries(tier);
  const out: string[] = [];
  for (const list of [e.latest, e.previous]) {
    const snaps = new Map(list);
    if (snaps.size) out.push(...foreignRows(rowsFor(ix, snaps), snaps));
  }
  return out;
}

// 늘 있는 항목의 감점 비율 (세계 순위와 같은 규칙, collector/ranking.ts alwaysOnFactors). 검색 순위·트렌드 콘텐츠 화면이 종류별로 함께 쓴다
async function alwaysOnEntries(kind: "search" | "trend"): Promise<[string, number][]> {
  "use cache";
  cacheRankings();
  const ix = await loadBundle();
  const snaps = new Map((await snapshotEntries("hot")).latest);
  const rows = rowsOfKind(rowsFor(ix, snaps), snaps, kind);
  const stats = ix.b.alwaysOn?.[kind];
  return stats ? [...alwaysOnFrom(stats, rows, snaps)] : [];
}

// 시리즈로 묶인 이슈의 "지금 뜬 것" 하위 항목 이름 (사용자 언어, 없으면 영어 이름)
function partTitles(ix: BundleIndex, info: SeriesInfo, parents: (number | null)[], locale: Locale) {
  const out = new Map<number, string[]>();
  const want = parents.filter((p): p is number => !!p && info.members.has(p));
  const kids = [...new Set(want.flatMap((p) => info.members.get(p)!))];
  if (!kids.length) return out;
  const data = kids.map((id) => ix.topic.get(id)).filter((t) => !!t);
  const name = new Map(
    data.map((t) => {
      const locs = (t.topic_localizations ?? []) as { locale: string; title: string }[];
      return [t.id, locs.find((l) => l.locale === locale)?.title ?? locs.find((l) => l.locale === "en")?.title ?? t.name];
    }),
  );
  for (const p of want) out.set(p, info.members.get(p)!.map((id) => name.get(id)).filter((x): x is string => !!x).slice(0, 4));
  return out;
}

// 직전 순위와 비교한 등락. 직전 목록이 없으면 표시하지 않는다
function rankChange(key: string, rank: number, prev: Map<string, number> | null): RankItem["change"] {
  if (!prev) return undefined;
  const p = prev.get(key);
  return p === undefined ? "new" : p - rank;
}

type Loc = { locale: string; title: string; summary: string | null; tagline: string | null };
type TopicRow = { id: number; slug: string; name: string; category: string | null; topic_localizations: Loc[] };
type KeywordRow = { id: number; slug: string; text: string; category: string | null; topic_id: number | null };

export type RankItem = {
  rank: number;
  slug: string;
  title: string;
  summary: string | null;
  tagline?: string | null; // "왜 떴는지" 짧은 문구
  parts?: string[]; // 시리즈로 묶였을 때 지금 뜬 하위 항목 이름
  category: string | null;
  countryCount: number;
  sourceCount: number;
  sources?: SourceId[];
  original?: string; // 원래 검색어 (제목과 다를 때만)
  // 종합 순위 기록에서 계산 (기록이 2회 이상 있을 때만)
  change?: number | "new"; // 직전 계산 대비 오른 칸 수 (+ 상승, − 하락), 직전에 없었으면 "new"
  bestRank?: number; // 이번에 순위에 머문 동안의 최고 순위
  since?: string; // 이번에 순위에 들어온 시각 (계속 머문 시작점)
  top?: TopAppearance; // 가장 점수를 많이 준 목록 (예: 미국 구글 트렌드 1위)
  foreign?: boolean; // 나라 구글 트렌드 탭: 국내 거주 외국인 검색으로 보임
  together?: SourceId[]; // 나라 페이지: 그 나라에서 함께 뜬 출처 (두 곳 이상일 때만. 트렌드 출처는 표시만 하고 점수에는 넣지 않는다)
  elsewhere?: { top: string[]; n: number }; // 나라 페이지: 검색 목록에 같은 이슈가 있는 다른 나라 (대표 2곳, 전체 수)
};
export type OnlyItem = { slug: string; title: string; tagline: string | null };

// traffic: 구글 트렌드의 대략적인 검색 수 ("1000+"). 구글은 순위를 매기지 않아서 순위 대신 이것을 보여 준다
// "20K+" → 20000, "2000+" → 2000 (가장 많이 검색된 곳을 고를 때)
const countOf = (t?: string | null) => {
  const m = t?.replace(/,/g, "").match(/^([\d.]+)\s*([KMB])?/i);
  return m ? parseFloat(m[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[(m[2] ?? "").toUpperCase() as "K" | "M" | "B"] ?? 1) : 0;
};
// 검색 수 표시는 구글 트렌드만 (위키백과·유튜브의 traffic 칸은 조회수라 뜻이 다르다)
const trendsTraffic = (source: SourceId, traffic: string | null) => (source === "google-trends" && traffic ? traffic : null);
export type TopAppearance = { scope: string; source: SourceId; rank: number; traffic?: string | null };

// 대표 출처를 고를 때, 목록 점수가 비슷하면(가장 높은 점수의 75% 이상) 큰 시장을 먼저 보여준다
// (검색 이용자 수가 많은 순으로 대략 정함. 목록에 없는 곳은 맨 뒤)
const MARKET_ORDER = ["US", "IN", "CN", "JP", "BR", "ID", "DE", "GB", "MX", "FR", "RU", "KR", "TR", "IT", "ES", "PH", "VN", "TH", "CA", "PL", "AR", "AU", "NG", "ZA", "NL", "TW", "HK", "SG"];
const SIMILAR = 0.75;
const marketRank = (scope: string) => {
  const i = MARKET_ORDER.indexOf(scope);
  return i < 0 ? MARKET_ORDER.length : i;
};

// 이슈별 대표 출처: 순위 점수가 가장 높은 나라·플랫폼 목록과 그 순위
function topAppearances(snaps: Map<number, Snap>, rows: LatestItem[]) {
  const all = new Map<string, (TopAppearance & { s: number })[]>();
  for (const r of rows) {
    const snap = snaps.get(r.snapshot_id);
    if (!snap) continue;
    const s = itemScore(snap.source_id, r.rank);
    if (s <= 0) continue;
    const key = r.keywords?.topic_id ? `t${r.keywords.topic_id}` : `k${r.keyword_id}`;
    const list = all.get(key) ?? [];
    list.push({ scope: snap.scope, source: snap.source_id, rank: r.rank, traffic: trendsTraffic(snap.source_id, r.traffic), s });
    all.set(key, list);
  }
  const best = new Map<string, TopAppearance & { s: number }>();
  for (const [key, list] of all) {
    // 구글 트렌드 검색 수가 있으면 가장 많이 검색된 곳 (같으면 큰 시장 먼저). "○○ 구글 트렌드 2000+회 검색"
    const counted = list.filter((a) => a.traffic);
    if (counted.length) {
      best.set(key, counted.sort((a, b) => countOf(b.traffic) - countOf(a.traffic) || marketRank(a.scope) - marketRank(b.scope))[0]);
      continue;
    }
    const top = Math.max(...list.map((a) => a.s));
    const pick = list
      .filter((a) => a.s >= top * SIMILAR)
      .sort((a, b) => marketRank(a.scope) - marketRank(b.scope) || b.s - a.s || a.rank - b.rank)[0];
    best.set(key, pick);
  }
  return best;
}
const plainTop = (a?: TopAppearance & { s: number }) => (a ? { scope: a.scope, source: a.source, rank: a.rank, traffic: a.traffic } : undefined);

// 이슈별 대표 원래 검색어: 실제 검색어 중 가장 많은 나라에서 쓰인 것 (같으면 점수가 높은 것).
// 유튜브 영상 제목은 검색어가 아니라서 목록에는 쓰지 않는다 (나라 페이지·상세 페이지에는 그대로 보임)
// 한 나라의 문장형 검색어(예: 바이두 "G20领导人晚宴…")가 여러 나라 이슈의 대표처럼 보이지 않게 한다
function commonTerms(snaps: Map<number, Snap>, rows: LatestItem[]) {
  const stats = new Map<string, Map<string, { scopes: Set<string>; s: number; search: boolean }>>();
  for (const r of rows) {
    const snap = snaps.get(r.snapshot_id);
    const text = r.keywords?.text;
    if (!snap || !text) continue;
    const key = r.keywords?.topic_id ? `t${r.keywords.topic_id}` : `k${r.keyword_id}`;
    const byText = stats.get(key) ?? new Map<string, { scopes: Set<string>; s: number; search: boolean }>();
    const st = byText.get(text) ?? { scopes: new Set<string>(), s: 0, search: false };
    st.scopes.add(snap.scope);
    if (!isYoutube(snap.source_id)) st.search = true;
    st.s = Math.max(st.s, itemScore(snap.source_id, r.rank));
    byText.set(text, st);
    stats.set(key, byText);
  }
  const pick = new Map<string, string>();
  for (const [key, byText] of stats) {
    const best = [...byText.entries()]
      .filter(([, st]) => st.search)
      .sort((a, b) => b[1].scopes.size - a[1].scopes.size || b[1].s - a[1].s)[0];
    pick.set(key, best?.[0] ?? "");
  }
  return pick;
}

const HISTORY_HOURS = 72;
// 순위 계산 규칙을 바꾼 시각: 그 전 기록과는 등락(▲▼ NEW)·머문 시간을 비교하지 않는다 (기준이 달라서)
// 2026-12-17: 검색 출처만, 3개국 이상, 나라 크기 로그
const RULES_SINCE = "2026-12-17T02:35:00Z";

// 최근 종합 순위 기록: 계산 시각(최신순)과 시각별 {이슈 키 → 순위}
function rankHistory(ix: BundleIndex) {
  const back = new Date(Date.now() - HISTORY_HOURS * 3600e3).toISOString();
  const since = back > RULES_SINCE ? back : RULES_SINCE;
  const byTime = new Map<string, Map<string, number>>();
  for (const r of ix.b.history) {
    if (r.computed_at < since) continue;
    const m = byTime.get(r.computed_at) ?? new Map<string, number>();
    m.set(r.topic_id ? `t${r.topic_id}` : `k${r.keyword_id}`, r.rank);
    byTime.set(r.computed_at, m);
  }
  const times = [...byTime.keys()].sort().reverse();
  return { times, byTime };
}

// 두 계산 사이가 이보다 벌어지면(수집이 멈췄던 구간) 그 사이에 순위에 있었다고 보지 않는다
const MAX_GAP_MS = 4 * 3600e3;
const gap = (a: string, b: string) => new Date(a).getTime() - new Date(b).getTime();

// 등락은 "직전 수집" 기준: 몇 분 사이에 다시 계산한 기록은 건너뛰고 이만큼 이전 기록과 비교
const PREV_MIN_GAP_MS = 45 * 60e3;

function withHistory(key: string, rank: number, h: Awaited<ReturnType<typeof rankHistory>>) {
  const prevAt = h.times.find((t) => gap(h.times[0], t) >= PREV_MIN_GAP_MS);
  if (!prevAt || gap(h.times[0], prevAt) > MAX_GAP_MS) return {};
  const prev = h.byTime.get(prevAt)!.get(key);
  let i = 0;
  let best = rank;
  while (i + 1 < h.times.length && gap(h.times[i], h.times[i + 1]) <= MAX_GAP_MS) {
    const r = h.byTime.get(h.times[i + 1])!.get(key);
    if (r === undefined) break;
    best = Math.min(best, r);
    i++;
  }
  return { change: prev === undefined ? ("new" as const) : prev - rank, bestRank: best, since: h.times[i] };
}

// 세계·카테고리 목록의 원래 검색어: 제목과 다르고, 긴 영상 제목이 아닐 때만 (짧은 검색어·곡명 등)
const ORIGINAL_MAX = 40;
// 대소문자·띄어쓰기·문장부호만 다르면 같은 말로 본다 ("Avengers Doomsday" = "Avengers: Doomsday")
const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
const sameWords = (a: string, b: string) => plain(a) === plain(b);
function originalTerm(text: string | undefined, title: string) {
  if (!text) return undefined;
  const t = text.replace(/_/g, " ").trim();
  if (t.length > ORIGINAL_MAX || sameWords(t, title)) return undefined;
  return t;
}

function localize(t: TopicRow | null, locale: Locale) {
  const l = t?.topic_localizations?.find((x) => x.locale === locale) ?? t?.topic_localizations?.find((x) => x.locale === "en");
  return { title: l?.title ?? t?.name ?? "", summary: l?.summary ?? null, tagline: l?.tagline || null };
}

// 검색 순위의 기준 (검색 출처만 센다)
function coverage(snaps: Map<number, Snap>) {
  const list = [...snaps.values()].filter((s) => isSearch(s.source_id));
  const scopes = new Set(list.map((s) => s.scope));
  const sources = new Set(list.map((s) => s.source_id));
  return { countries: scopes.size, sources: sources.size };
}

// 전 세계 종합 순위
export async function getGlobalRanking(locale: Locale, limit: number) {
  "use cache";
  cacheRankings();
  const ix = await loadBundle();
  const computedAt = ix.b.global?.computedAt;
  if (!computedAt) return { computedAt: null, items: [] as RankItem[], countries: 0, sources: 0 };

  const data = ix.b.global!.rows.slice(0, limit);
  const history = rankHistory(ix);
  const snaps = await sharedSnapshots();
  // 대표 출처·원래 검색어도 검색 출처에서만 (트렌드 콘텐츠의 영상 순위가 "○○ 유튜브 2위"로 보이지 않게)
  const raw = rowsFor(ix, snaps);
  const series = seriesFrom(ix, raw);
  const shown = rowsOfKind(rollUpSeries(raw, series), snaps, "search");
  const tops = topAppearances(snaps, shown);
  const terms = commonTerms(snaps, shown);
  const parts = partTitles(ix, series, data.map((r) => r.topic_id), locale);

  const items: RankItem[] = data.map((r) => {
    const t = (r.topic_id ? ix.topic.get(r.topic_id) : undefined) ?? null;
    const k = ix.keyword.get(r.keyword_id) ?? null;
    const loc = localize(t, locale);
    const title = loc.title || k?.text || "";
    const key = r.topic_id ? `t${r.topic_id}` : `k${r.keyword_id}`;
    return {
      top: plainTop(tops.get(key)),
      rank: r.rank,
      slug: t?.slug ?? k?.slug ?? "",
      title,
      original: r.topic_id && parts.has(r.topic_id) ? undefined : originalTerm(terms.has(key) ? terms.get(key) : k?.text, title),
      parts: r.topic_id ? parts.get(r.topic_id) : undefined,
      summary: loc.summary,
      tagline: loc.tagline,
      category: t?.category ?? k?.category ?? null,
      countryCount: r.country_count,
      sourceCount: r.source_count,
      ...withHistory(r.topic_id ? `t${r.topic_id}` : `k${r.keyword_id}`, r.rank, history),
    };
  });
  const cov = coverage(snaps);
  return { computedAt, items, ...cov };
}

// 전 세계 목록을 최근 목록에서 바로 계산 (세계 검색 순위와 같은 계산: collector/ranking.ts worldAggregate)
// - kind "search" + category: 카테고리별 검색 순위 (종합 100위 안에는 카테고리에 따라 몇 개뿐이라 다시 계산한다)
// - kind "trend": 트렌드 콘텐츠 (유튜브·유튜브 음악·애플 뮤직). category를 주면 그 카테고리만
// 둘 다 3개 나라 이상에서 뜬 것만 (WORLD_MIN_COUNTRIES)
// - continent: 그 대륙 나라들의 목록만으로, 대륙 안 2개 나라 이상에서 뜬 것 (대륙별 순위)
async function worldList(kind: "search" | "trend", locale: Locale, limit: number, category?: string, continent?: Continent) {
  const ix = await loadBundle();
  const { snaps, prev: prevSnaps } = await sharedSnapshotSets();
  const pick = (list: LatestItem[], from: Map<number, Snap>, info?: SeriesInfo) => {
    const rs = rowsOfKind(rollUpSeries(list, info ?? seriesFrom(ix, list)), from, kind);
    return continent ? rs.filter((r) => continentOf(from.get(r.snapshot_id)!.scope) === continent) : rs;
  };
  const sortList = (gs: Iterable<WorldAgg>) => (continent ? sortWorld(gs, 2, 1) : sortWorld(gs));
  const raw = rowsFor(ix, snaps);
  const series = seriesFrom(ix, raw);
  const rows = pick(raw, snaps, series);

  type G = WorldAgg & { keywordId: number };
  const damp = new Map(await alwaysOnEntries(kind));
  // 카테고리 화면은 후보가 적어 곡선을 조금 완만하게 (scoring.ts)
  const power = category ? CATEGORY_POWER : WORLD_POWER;
  const group = (list: typeof rows, from: Map<number, Snap>) =>
    new Map([...worldAggregate(list, from, power, damp)].map(([k, a]) => [k, { ...a, keywordId: a.best.kw } as G]));
  const groups = group(rows, snaps);
  // 직전 수집의 같은 목록 (등락 표시용)
  const prevGroups = prevSnaps.size ? group(pick(rowsFor(ix, prevSnaps), prevSnaps), prevSnaps) : null;
  const everyGroup = [...groups.values(), ...(prevGroups?.values() ?? [])];

  // 이슈 단위 카테고리는 topics, 묶이지 않은 키워드는 keywords에서
  const topicIds = [...new Set(everyGroup.map((g) => g.topicId).filter((x): x is number => !!x))];
  const topics = new Map<number, TopicRow>();
  for (const id of topicIds) {
    const t = ix.topic.get(id);
    if (t) topics.set(id, t);
  }
  const keywords = ix.keyword as Map<number, KeywordRow>;

  const catOf = (g: G) => (g.topicId ? topics.get(g.topicId)?.category : keywords.get(g.keywordId)?.category) ?? null;
  const ranked = (gs: Iterable<G>) => sortList([...gs].filter((g) => !category || catOf(g) === category)) as G[];
  const all = ranked(groups.values());
  const top = all.slice(0, limit);
  // 이 목록에 실제로 있는 카테고리 (빈 카테고리 탭을 숨기기 위해)
  const categories = [...new Set(sortList(groups.values()).map((g) => catOf(g as G)).filter((x): x is string => !!x))];
  const prevRank = prevGroups ? new Map(ranked(prevGroups.values()).map((g, i) => [g.key, i + 1])) : null;
  const tops = topAppearances(snaps, rows);
  const terms = commonTerms(snaps, rows);

  const parts = partTitles(ix, series, top.map((g) => g.topicId), locale);
  const items: RankItem[] = top.map((g, i) => {
    const t = g.topicId ? (topics.get(g.topicId) ?? null) : null;
    const k = keywords.get(g.keywordId);
    const loc = localize(t, locale);
    const title = loc.title || k?.text || "";
    const part = g.topicId ? parts.get(g.topicId) : undefined;
    return {
      top: plainTop(tops.get(g.key)),
      rank: i + 1,
      slug: t?.slug ?? k?.slug ?? "",
      title,
      // 트렌드 콘텐츠는 영상 제목·곡 차트라 "원래 검색어"가 없다
      original: kind === "search" && !part ? originalTerm(terms.get(g.key) ?? k?.text, title) : undefined,
      parts: part,
      summary: loc.summary,
      tagline: loc.tagline,
      category: catOf(g),
      countryCount: g.scopes.size,
      sourceCount: g.sources.size,
      change: rankChange(g.key, i + 1, prevRank),
    };
  });
  const collectedAt = [...snaps.values()].map((s) => s.collected_at).sort().at(-1) ?? null;
  return { collectedAt, items, categories };
}

// 카테고리별 전 세계 검색 순위
export async function getCategoryRanking(category: string, locale: Locale, limit: number) {
  "use cache";
  cacheRankings();
  return worldList("search", locale, limit, category);
}

// 전 세계 트렌드 콘텐츠 (category를 주면 그 카테고리만)
export async function getTrendRanking(locale: Locale, limit: number, category?: string) {
  "use cache";
  cacheRankings();
  return worldList("trend", locale, limit, category);
}
// 대륙별 순위 (검색 순위 또는 트렌드 콘텐츠)
export async function getContinentRanking(continent: Continent, kind: "search" | "trend", locale: Locale, limit: number) {
  "use cache";
  cacheRankings();
  return worldList(kind, locale, limit, undefined, continent);
}

// 지금 세계 화제에 가장 많이 참여하는 나라: 세계 순위 상위 이슈 중 그 나라에서도 뜬 이슈 수가 많은 순
// (상단 지역 메뉴의 바로가기 나라. 수집할 때마다 바뀔 수 있다)
const TOP_COUNTRY_POOL = 50;
// 위쪽 나라 바로가기: 거의 안 바뀌므로 가장 느린 주기 (모든 페이지 위쪽에 있어, 빠른 주기면 나라·이슈 페이지까지 매번 새로 만들어진다)
export async function getTopCountries(limit: number): Promise<string[]> {
  "use cache";
  cacheRankings("detail");
  const ix = await loadBundle();
  if (!ix.b.global) return [];
  const top = ix.b.global.rows.slice(0, TOP_COUNTRY_POOL);
  const keys = new Set(top.map((r) => (r.topic_id ? `t${r.topic_id}` : `k${r.keyword_id}`)));
  const snaps = await sharedSnapshots("detail");
  const rows = rowsOfKind(rowsFor(ix, snaps), snaps, "search");
  const scopesByKey = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = r.keywords?.topic_id ? `t${r.keywords.topic_id}` : `k${r.keyword_id}`;
    const snap = snaps.get(r.snapshot_id);
    if (!snap || !keys.has(key)) continue;
    (scopesByKey.get(key) ?? scopesByKey.set(key, new Set()).get(key)!).add(snap.scope);
  }
  const count = new Map<string, number>();
  for (const set of scopesByKey.values()) for (const s of set) count.set(s, (count.get(s) ?? 0) + 1);
  // 같으면 큰 시장 먼저
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || marketRank(a[0]) - marketRank(b[0]))
    .slice(0, limit)
    .map(([code]) => code);
}

// 마지막 종합 순위 계산 시각 (사이트 지도의 바뀐 시각)
export async function getLatestComputedAt(): Promise<string | null> {
  "use cache";
  cacheRankings();
  return (await loadBundle()).b.global?.computedAt ?? null;
}

// 최신 종합 순위 상위 이슈의 주소 (페이지 미리 만들기용)
export async function getTopSlugs(limit: number): Promise<string[]> {
  "use cache";
  cacheRankings();
  const ix = await loadBundle();
  const slugs = (ix.b.global?.rows ?? []).slice(0, limit).map((r) => {
    const t = r.topic_id ? ix.topic.get(r.topic_id) : undefined;
    return t?.slug ?? ix.keyword.get(r.keyword_id)?.slug ?? "";
  });
  return [...new Set(slugs.filter(Boolean))];
}

// 겹쳐 보기: 지금 목록에서 이슈마다 뜬 나라(검색 출처만)와, 그 나라 안에서 뜬 출처(모두)
// AI가 아직 묶지 않은 검색어도 글자가 같으면 같은 이슈로 본다 (다른 나라에 있는 것을 "없다"고 하지 않게)
function overlapOf(ix: BundleIndex, snaps: Map<number, Snap>, code: string, foreign: Set<string>) {
  const scopes = new Map<string, Set<string>>(); // 이슈 키 또는 글자(x…) → 나라들
  const texts = new Map<string, Set<string>>(); // 이슈 키 → 글자들
  const here = new Map<string, Set<SourceId>>(); // 이슈 키 → 이 나라의 출처들
  const put = <V,>(m: Map<string, Set<V>>, k: string, v: V) => (m.get(k) ?? m.set(k, new Set()).get(k)!).add(v);
  for (const r of rowsFor(ix, snaps)) {
    if (!r.keywords || r.keywords.is_sensitive || foreign.has(rowId(r))) continue;
    const s = snaps.get(r.snapshot_id)!;
    const key = r.keywords.topic_id ? `t${r.keywords.topic_id}` : `k${r.keyword_id}`;
    if (s.scope === code) put(here, key, s.source_id);
    if (!isSearch(s.source_id)) continue;
    const text = plain(r.keywords.text);
    put(scopes, key, s.scope);
    if (!text) continue;
    put(scopes, `x${text}`, s.scope);
    put(texts, key, text);
  }
  return {
    sources: (key: string) => SOURCE_IDS.filter((id) => here.get(key)?.has(id)),
    others: (key: string) => {
      const all = new Set(scopes.get(key));
      for (const t of texts.get(key) ?? []) for (const s of scopes.get(`x${t}`) ?? []) all.add(s);
      all.delete(code);
      return [...all].sort((a, b) => marketRank(a) - marketRank(b) || a.localeCompare(b));
    },
  };
}
// 지난 7일 중 5일 이상 있던 이슈 (운세·방송사 이름처럼 늘 있는 것). 기록이 5일 치가 안 되면 가려낼 수 없으므로 null
function usualKeys(ix: BundleIndex): Set<string> | null {
  const days = ix.b.alwaysOn?.search.days ?? [];
  if (new Set(days.flatMap(([, d]) => d)).size < ALWAYS_DAYS) return null;
  return new Set(days.filter(([, d]) => d.length >= ALWAYS_DAYS).map(([k]) => k));
}
const ONLY_MAX = 5;

// 나라별 순위: 그 나라의 최근 목록들을 이슈 단위로 합산
// source를 주면 그 포털 목록만 (TRENDING은 유튜브·유튜브 음악·애플 뮤직을 합친 트렌드 콘텐츠), 없으면 검색 출처만 합친 종합.
// category를 주면 그 카테고리 이슈만 사용한다
export async function getCountryRanking(
  code: string,
  locale: Locale,
  limit: number,
  source?: Portal,
  category?: string,
) {
  "use cache";
  cacheRankings("country");
  const ix = await loadBundle();
  // 출처 하나만 볼 때는 그 출처의 바로 앞 목록과 (위키백과 탭은 전날과) 비교해 등락을 낸다
  const sets = await sharedSnapshotSets(!!source, "country");
  const all = [...sets.snaps].filter(([, s]) => s.scope === code);
  const available = [...new Set(all.map(([, s]) => s.source_id))].sort(
    (a, b) => SOURCE_IDS.indexOf(a) - SOURCE_IDS.indexOf(b),
  );
  // 종합 = 검색 출처만, 트렌드 콘텐츠 = 유튜브·애플 뮤직
  const inSource = (id: SourceId) => (!source ? isSearch(id) : source === TRENDING ? isTrend(id) : id === source);
  const pick = (m: Map<number, Snap>) =>
    new Map([...m].filter(([, s]) => s.scope === code && inSource(s.source_id)));
  const snaps = new Map(all.filter(([, s]) => inSource(s.source_id)));
  if (!snaps.size) return { collectedAt: null, items: [] as RankItem[], available, categories: [] as string[], only: [] as OnlyItem[] };

  // chart: 애플 뮤직 차트에 나온 그 나라 공식 표기 (곡명 — 아티스트)
  type G = { key: string; score: number; best: number; keyword: KeywordRow; topicId: number | null; sources: Set<SourceId>; chart?: string; foreign: boolean };
  // 국내 거주 외국인 검색: 종합에서는 빼고, 구글 트렌드 탭에서는 표시를 붙여 그대로 보여 준다
  const foreign = new Set(await foreignEntries("country"));
  const scoreOf = async (from: Map<number, Snap>) => {
    const data = [...from.keys()].flatMap((id) => ix.itemsBySnap.get(id) ?? []);
    const groups = new Map<string, G>();
    for (const r of data) {
      const k = ix.keyword.get(r.keyword_id) ?? null;
      if (!k || k.is_sensitive) continue;
      const src = from.get(r.snapshot_id)!.source_id;
      const s = itemScore(src, r.rank);
      if (!s) continue;
      const isForeign = foreign.has(rowId(r));
      if (isForeign && !source) continue;
      const key = k.topic_id ? `t${k.topic_id}` : `k${k.id}`;
      const g = groups.get(key) ?? { key, score: 0, best: 0, keyword: k, topicId: k.topic_id, sources: new Set<SourceId>(), foreign: isForeign };
      g.score += s;
      if (s > g.best) {
        g.best = s;
        g.keyword = k;
      }
      g.sources.add(src);
      const ex = (r.extra ?? {}) as { song?: unknown; artist?: unknown };
      if (src === "apple-music" && !g.chart && typeof ex.song === "string" && typeof ex.artist === "string") g.chart = `${ex.song} — ${ex.artist}`;
      groups.set(key, g);
    }
    return [...groups.values()].sort((a, b) => b.score - a.score);
  };
  // 카테고리로 거를 때는 자르기 전에 모든 이슈의 카테고리를 알아야 한다
  const sorted = await scoreOf(snaps);
  // 직전 수집의 같은 목록 (등락 표시용)
  const prevSnaps = pick(sets.prev);
  const prevSorted = prevSnaps.size ? await scoreOf(prevSnaps) : null;
  const pool = category ? sorted : sorted.slice(0, limit);
  const topicIds = pool.map((g) => g.topicId).filter((x): x is number => !!x);
  const topics = new Map<number, TopicRow>();
  for (const id of topicIds) {
    const t = ix.topic.get(id);
    if (t) topics.set(id, t);
  }
  // 이 목록에 실제로 이슈가 있는 카테고리 (빈 카테고리 탭을 숨기기 위해). 아직 안 읽은 이슈는 카테고리만 읽는다
  const topicCat = new Map<number, string | null>([...topics].map(([id, t]) => [id, t.category]));
  const rest = [
    ...new Set([...sorted, ...(prevSorted ?? [])].map((g) => g.topicId).filter((x): x is number => !!x && !topicCat.has(x))),
  ];
  for (const id of rest) {
    const t = ix.topic.get(id);
    if (t) topicCat.set(id, t.category);
  }
  const catOf = (g: (typeof sorted)[number]) => (g.topicId && topicCat.get(g.topicId)) || g.keyword.category;
  const categories = [...new Set(sorted.map(catOf).filter((x): x is string => !!x))];

  const top = (category ? pool.filter((g) => catOf(g) === category) : pool).slice(0, limit);
  const prevRank = prevSorted
    ? new Map((category ? prevSorted.filter((g) => catOf(g) === category) : prevSorted).map((g, i) => [g.key, i + 1]))
    : null;

  const overlap = overlapOf(ix, sets.snaps, code, foreign);
  const items: RankItem[] = top.map((g, i) => {
    const t = g.topicId ? (topics.get(g.topicId) ?? null) : null;
    const loc = localize(t, locale);
    const together = g.foreign ? [] : overlap.sources(g.key);
    const others = g.foreign || source === TRENDING ? [] : overlap.others(g.key);
    // 곡은 그 나라 차트의 공식 표기 그대로 (번역하지 않는다)
    const title = g.chart || loc.title || g.keyword.text;
    return {
      rank: i + 1,
      slug: t?.slug ?? g.keyword.slug,
      title,
      summary: loc.summary,
      tagline: loc.tagline,
      category: t?.category ?? g.keyword.category,
      countryCount: 1,
      sourceCount: g.sources.size,
      sources: [...g.sources],
      // 나라 페이지는 긴 영상 제목도 보여준다. 대소문자·문장부호만 다르면 같은 것으로 본다
      original: g.chart || sameWords(g.keyword.text, title) ? undefined : g.keyword.text,
      change: rankChange(g.key, i + 1, prevRank),
      foreign: g.foreign || undefined,
      together: together.length >= 2 ? together : undefined,
      elsewhere: others.length ? { top: others.slice(0, 2), n: others.length } : undefined,
    };
  });
  // 이 나라 목록에만 있는 것 (종합 화면만): AI가 이슈로 정리한 것 중 다른 나라 검색 목록에 없고, 늘 있는 것이 아닌 것
  const usual = !source && !category ? usualKeys(ix) : null;
  const only: OnlyItem[] = [];
  if (usual)
    for (const g of sorted) {
      if (only.length >= ONLY_MAX) break;
      const t = g.topicId ? ix.topic.get(g.topicId) : undefined;
      if (!t || usual.has(g.key) || overlap.others(g.key).length) continue;
      const loc = localize(t, locale);
      only.push({ slug: t.slug, title: loc.title || g.keyword.text, tagline: loc.tagline });
    }
  const collectedAt = [...snaps.values()].map((s) => s.collected_at).sort().at(-1) ?? null;
  return { collectedAt, items, available, categories, only };
}

// traffic: 구글 트렌드의 대략적인 검색 수, foreign: 국내 거주 외국인 검색으로 보임 (그 나라 수에는 세지 않는다)
export type Appearance = { scope: string; source: SourceId; rank: number; traffic?: string | null; foreign?: boolean };
export type NewsItem = { title: string; publisher: string | null; url: string };

// 이슈 상세의 바탕: 이슈·검색어·시리즈·뉴스. 데이터 파일에 있으면 그것으로, 없으면(오래된 이슈) 데이터베이스에서
type DetailBase = {
  topic: TopicRow | null;
  keywords: (KeywordRow & { is_sensitive?: boolean })[];
  children: { slug: string; title: string; summary: string | null }[];
  series: { slug: string; title: string } | null;
  lastSeen: string | null;
  everRanked: boolean; // 전 세계 순위에 오른 적이 있는지 (검색엔진에 낼 만한 이슈인지)
  news: { title: string; publisher: string | null; url: string; published_at: string | null }[]; // 최신순
};

function detailFromBundle(ix: BundleIndex, slug: string, locale: Locale): DetailBase | null {
  const kw = ix.keywordBySlug.get(slug);
  const t = ix.topicBySlug.get(slug) ?? (kw?.topic_id ? ix.topic.get(kw.topic_id) : undefined);
  if (!t && !kw) return null;
  if (!t) return { topic: null, keywords: [kw!], children: [], series: null, lastSeen: null, everRanked: false, news: newsOf(ix, [kw!.id]) };
  const kids = [...(ix.childrenOf.get(t.id) ?? [])].sort((a, b) => (b.last_seen_at ?? "").localeCompare(a.last_seen_at ?? "")).slice(0, 10);
  const children = kids.map((k) => {
    const l = localize(k, locale);
    return { slug: k.slug, title: l.title || k.name, summary: l.summary };
  });
  const p = t.parent_id ? ix.topic.get(t.parent_id) : undefined;
  const ids = new Set([t.id, ...kids.map((k) => k.id)]);
  const keywords = ix.b.keywords.filter((k) => k.topic_id && ids.has(k.topic_id));
  return {
    topic: t,
    keywords,
    children,
    series: p ? { slug: p.slug, title: localize(p, locale).title || p.name } : null,
    lastSeen: t.last_seen_at,
    everRanked: ix.everRanked.has(t.id),
    news: newsOf(ix, keywords.map((k) => k.id)),
  };
}
function newsOf(ix: BundleIndex, ids: number[]) {
  return ids.flatMap((id) => ix.newsByKeyword.get(id) ?? []).sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
}

// 데이터베이스에서 (데이터 파일에 없는 오래된 이슈). 읽지 못하면 오류를 내서, 이미 만든 화면을 빈 화면으로 바꾸지 않게 한다
async function detailFromDb(slug: string, locale: Locale): Promise<DetailBase | null> {
  const client = db();
  const ok = <T,>(r: { data: T; error: { message: string } | null }) => {
    if (r.error) throw new Error(`이슈 상세 조회 실패: ${r.error.message}`);
    return r.data;
  };
  let topic: TopicRow | null = null;
  let keywords: DetailBase["keywords"] = [];
  const cols = "id, slug, name, category, topic_localizations(locale, title, summary, tagline)";
  const t = ok(await client.from("topics").select(cols).eq("slug", slug).maybeSingle());
  if (t) topic = t as TopicRow;
  else {
    const k = ok(await client.from("keywords").select("id, slug, text, category, topic_id").eq("slug", slug).maybeSingle());
    if (!k) return null;
    if (k.topic_id) topic = (ok(await client.from("topics").select(cols).eq("id", k.topic_id).maybeSingle()) as TopicRow | null) ?? null;
    if (!topic) keywords = [k as KeywordRow];
  }
  const children: DetailBase["children"] = [];
  let series: DetailBase["series"] = null;
  let lastSeen: string | null = null;
  let everRanked = false;
  if (topic) {
    const { data: kids, error: kidsError } = await client.from("topics").select(cols).eq("parent_id", topic.id).order("last_seen_at", { ascending: false }).limit(10);
    if (!kidsError)
      for (const k of (kids ?? []) as TopicRow[]) {
        const l = localize(k, locale);
        children.push({ slug: k.slug, title: l.title || k.name, summary: l.summary });
      }
    const self = ok(await client.from("topics").select("parent_id, last_seen_at").eq("id", topic.id).maybeSingle());
    lastSeen = (self?.last_seen_at as string | null) ?? null;
    everRanked = !!ok(await client.from("global_rankings").select("rank").eq("topic_id", topic.id).limit(1))?.length;
    if (self?.parent_id) {
      const p = ok(await client.from("topics").select(cols).eq("id", self.parent_id).maybeSingle());
      if (p) series = { slug: p.slug, title: localize(p as TopicRow, locale).title || p.name };
    }
    const ids = [topic.id, ...((kids ?? []) as { id: number }[]).map((k) => k.id)];
    keywords = (ok(await client.from("keywords").select("id, slug, text, category, topic_id, is_sensitive").in("topic_id", ids).limit(400)) ?? []) as DetailBase["keywords"];
  }
  const ids = keywords.map((k) => k.id);
  const news = ids.length
    ? (ok(
        await client
          .from("news_links")
          .select("title, publisher, url, published_at")
          .in("keyword_id", ids)
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(20),
      ) ?? [])
    : [];
  return { topic, keywords, children, series, lastSeen, everRanked, news };
}

// 이슈 상세: 설명, 검색된 곳, 관련 뉴스
export async function getTopicDetail(slug: string, locale: Locale) {
  "use cache";
  cacheRankings("detail");
  const ix = await loadBundle();
  const base = detailFromBundle(ix, slug, locale) ?? (await detailFromDb(slug, locale));
  if (!base) return null;
  const { topic, keywords, children, series, lastSeen, everRanked } = base;
  // "검색된 곳"에는 목록에서 실제로 보이는 검색어만 (민감 표시로 목록에서 숨긴 검색어의 순위는 빼야 눌렀을 때 순위가 맞는다)
  const ids = new Set(keywords.filter((k) => !k.is_sensitive).map((k) => k.id));

  // 지금 목록의 항목은 모두 데이터 파일에 있다
  const snaps = await sharedSnapshots("detail");
  const appearances: Appearance[] = [];
  // '직접 검색하기'용: 각 출처에서 실제로 뜬 것 (영상 주소, 위키백과 문서 주소, 검색어 원문)
  const hits: { scope: string; source: SourceId; rank: number; url: string | null; project: string | null; term: string }[] = [];
  if (ids.size && snaps.size) {
    const items = [...snaps.keys()].flatMap((id) => ix.itemsBySnap.get(id) ?? []).filter((r) => ids.has(r.keyword_id));
    const seen = new Set<string>();
    const foreign = foreignOf(
      items.map((r) => {
        const s = snaps.get(r.snapshot_id)!;
        return { id: rowId(r), key: "this", scope: s.scope, source: s.source_id, text: r.raw_title };
      }),
    );
    for (const r of items.sort((a, b) => a.rank - b.rank)) {
      const s = snaps.get(r.snapshot_id)!;
      if (r.rank > SOURCES[s.source_id].show) continue;
      const key = `${s.source_id}|${s.scope}`;
      if (seen.has(key)) continue;
      seen.add(key);
      appearances.push({ scope: s.scope, source: s.source_id, rank: r.rank, traffic: trendsTraffic(s.source_id, r.traffic), foreign: foreign.has(rowId(r)) || undefined });
      hits.push({ scope: s.scope, source: s.source_id, rank: r.rank, url: r.url, project: r.extra.project ?? null, term: ix.keyword.get(r.keyword_id)?.text ?? "" });
    }
    const order = (a: { rank: number; source: SourceId }, b: { rank: number; source: SourceId }) =>
      a.rank - b.rank || SOURCES[b.source].weight - SOURCES[a.source].weight;
    appearances.sort(order);
    hits.sort(order);
  }

  const news: NewsItem[] = [];
  const titles = new Set<string>();
  for (const n of base.news.slice(0, 20)) {
    if (titles.has(n.title) || news.length >= 5) continue;
    titles.add(n.title);
    news.push({ title: n.title, publisher: n.publisher, url: n.url });
  }

  const loc = localize(topic, locale);
  const title = loc.title || keywords[0]?.text || slug;
  const terms = [...new Set(keywords.map((k) => k.text))].filter((x) => x !== title).slice(0, 4);
  return {
    slug: topic?.slug ?? slug,
    title,
    englishName: topic && locale !== "en" ? topic.name : null,
    summary: loc.summary,
    category: topic?.category ?? keywords[0]?.category ?? null,
    countryCount: new Set(appearances.filter((a) => isSearch(a.source) && !a.foreign).map((a) => a.scope)).size, // 검색 출처에서 뜬 나라 수 (외국인 검색 제외)
    appearances,
    hits,
    news,
    terms,
    children,
    series,
    lastSeen,
    // 검색엔진에 내는 페이지: AI 설명이 있고 지금 2곳 이상에서 떴거나 전 세계 순위에 오른 적이 있는 것,
    // 또는 하위 항목이 2개 이상인 시리즈 (시리즈는 설명 대신 항목 목록이 내용이다)
    indexable: (!!loc.summary && (appearances.length >= 2 || everRanked)) || children.length >= 2,
  };
}
