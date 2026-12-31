// 전 세계 종합 순위 계산: 소스·지역별 "가장 최근 목록"을 모아 점수를 합산한다.
// AI가 같은 이슈(topic)로 묶은 키워드는 하나로 합쳐 계산한다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { LIMITS } from "../config/limits";
import { SOURCES, isSearch, isTrend, type SourceId } from "../config/sources";
import { COUNTRY_CAP, WORLD_POWER, worldScore } from "../lib/scoring";
import { countryWeight } from "../config/internetUsers";
import { continentOf, getCountry, wikiLangsOf } from "../config/countries";

export type Snap = { id: number; source_id: SourceId; scope: string; collected_at: string };
export type LatestItem = {
  snapshot_id: number;
  rank: number;
  keyword_id: number;
  raw_title: string;
  traffic: string | null;
  extra: Record<string, unknown>;
  keywords: { text: string; is_sensitive: boolean; topic_id: number | null; ai_status: string; ai_attempts: number } | null;
};

const PAGE = 1000;

// 소스·지역별 가장 최근 목록. 그 소스가 수집에 실패해도 잠시 동안은 마지막 목록을 그대로 쓴다
// (1시간 소스는 6시간, 하루 소스인 위키백과는 3일 이내)
export async function latestSnapshots(db: SupabaseClient): Promise<Map<number, Snap>> {
  return (await snapshotPairs(db)).latest;
}

// 순위 등락 비교용 직전 목록 두 가지
// - previous: 직전 수집 때 화면에 있던 목록들 (가장 최근 수집 시각보다 45분 이상 앞선 시점 기준).
//   여러 출처를 합친 목록용. 그동안 안 바뀐 출처(하루 단위 위키백과 등)는 지금 목록 그대로라 등락에 섞이지 않는다
// - previousOwn: 출처마다 바로 앞의 목록 (위키백과는 전날). 한 출처만 보는 목록용
// 너무 오래전 것은 비교하지 않는다: 1시간 소스 4시간, 하루 소스 2일
const PREV_MIN_GAP_MS = 45 * 60e3;
type SnapMap = Map<number, Snap>;
// 수집기 안에서는 수집이 끝난 뒤 목록이 더 생기지 않으므로 한 번만 읽는다 (enableItemMemo 와 함께 켜짐)
type Pairs = { latest: SnapMap; previous: SnapMap; previousOwn: SnapMap };
let pairsMemo: Promise<Pairs> | null = null;
export async function snapshotPairs(db: SupabaseClient): Promise<Pairs> {
  if (!itemMemo) return readSnapshotPairs(db);
  pairsMemo ??= readSnapshotPairs(db).catch((e) => {
    pairsMemo = null;
    throw e;
  });
  return pairsMemo;
}
async function readSnapshotPairs(db: SupabaseClient): Promise<Pairs> {
  const lists = new Map<string, Snap[]>(); // 출처·지역별, 최신순
  const maxGap = new Map<SourceId, number>();
  const maxAge = new Map<SourceId, number>();
  // 소스마다 따로, 페이지를 나눠 읽는다 (한 번에 1000행까지만 오므로)
  for (const [id, src] of Object.entries(SOURCES) as [SourceId, (typeof SOURCES)[SourceId]][]) {
    if (!src.enabled) continue;
    const maxAgeH = src.intervalHours >= 24 ? 72 : Math.max(6, src.intervalHours * 5);
    // 하루 소스는 전날 목록(위키백과 탭의 등락 비교용)도 읽는다. 지금 목록으로 쓰는 것은 maxAgeH 이내뿐이다
    maxAge.set(id, maxAgeH * 3600e3);
    const since = new Date(Date.now() - (maxAgeH + (src.intervalHours >= 24 ? 48 : 0)) * 3600e3).toISOString();
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("snapshots")
        .select("id, source_id, scope, collected_at")
        .eq("source_id", id)
        .gte("collected_at", since)
        .order("collected_at", { ascending: false })
        .range(from, from + PAGE - 1);
      if (error) throw new Error(`최근 목록 조회 실패: ${error.message}`);
      maxGap.set(id, Math.max(4, src.intervalHours * 2) * 3600e3);
      for (const s of (data ?? []) as Snap[]) {
        const key = `${s.source_id}|${s.scope}`;
        (lists.get(key) ?? lists.set(key, []).get(key)!).push(s);
      }
      if (!data || data.length < PAGE) break;
    }
  }
  const t = (s: Snap) => Date.parse(s.collected_at);
  const newest = Math.max(...[...lists.values()].map((l) => t(l[0])));
  const latest: Snap[] = [];
  const previous: Snap[] = [];
  const previousOwn: Snap[] = [];
  for (const l of lists.values()) {
    const first = l[0];
    const limit = maxGap.get(first.source_id)!;
    if (Date.now() - t(first) > maxAge.get(first.source_id)!) continue;
    latest.push(first);
    const asOf = l.find((s) => t(s) <= newest - PREV_MIN_GAP_MS);
    // 그때도 지금과 같은 목록이었으면 오래됐어도 함께 넣는다. 빼면 그 목록의 모든 것이 NEW로 보인다
    // (위키백과는 날짜 기준 시각이라 새 목록이 늦으면 48시간을 넘긴다)
    if (asOf && (asOf === first || newest - t(asOf) <= limit + PREV_MIN_GAP_MS)) previous.push(asOf);
    const own = l.find((s) => t(first) - t(s) >= PREV_MIN_GAP_MS);
    if (own && t(first) - t(own) <= limit) previousOwn.push(own);
  }
  const byId = (list: Snap[]) => new Map(list.map((s) => [s.id, s]));
  return { latest: byId(latest), previous: byId(previous), previousOwn: byId(previousOwn) };
}

// 수집기 안에서는 목록 항목을 한 번만 읽어 같이 쓴다 (Supabase 전송량 절약). 키워드 정보(이슈 묶음·AI 상태)는
// AI 정리 중에 바뀌므로 부를 때마다 새로 읽는다. 사이트(Next 서버)에서는 켜지 않는다 (시간이 지나도 안 바뀌므로)
export type BareItem = Omit<LatestItem, "keywords"> & { url: string | null };
// 수집기에서 읽은 항목에는 주소(url)도 있다 (데이터 파일용)
export type ShownItem = LatestItem & { url?: string | null };
let itemMemo: Map<number, BareItem[]> | null = null;
export function enableItemMemo() {
  itemMemo ??= new Map();
}
// 지난 데이터 파일에 이미 있는 목록의 항목은 다시 읽지 않는다 (목록은 저장된 뒤 바뀌지 않는다)
export function seedItemMemo(items: BareItem[], snapIds: Iterable<number>) {
  enableItemMemo();
  for (const id of snapIds) if (!itemMemo!.has(id)) itemMemo!.set(id, []);
  for (const it of items) itemMemo!.get(it.snapshot_id)?.push(it);
}
type KwJoin = NonNullable<LatestItem["keywords"]>;
async function keywordJoin(db: SupabaseClient, ids: number[]): Promise<Map<number, KwJoin>> {
  const out = new Map<number, KwJoin>();
  const uniq = [...new Set(ids)];
  for (let i = 0; i < uniq.length; i += 200) {
    const { data, error } = await db
      .from("keywords")
      .select("id, text, is_sensitive, topic_id, ai_status, ai_attempts")
      .in("id", uniq.slice(i, i + 200));
    if (error) throw new Error(`키워드 조회 실패: ${error.message}`);
    for (const k of data ?? []) out.set(k.id, { text: k.text, is_sensitive: k.is_sensitive, topic_id: k.topic_id, ai_status: k.ai_status, ai_attempts: k.ai_attempts });
  }
  return out;
}
async function latestShownItemsMemo(db: SupabaseClient, snaps: Map<number, Snap>, memo: Map<number, BareItem[]>): Promise<LatestItem[]> {
  const need = [...snaps.keys()].filter((id) => !memo.has(id));
  const maxShow = Math.max(...Object.values(SOURCES).map((s) => s.show));
  for (let i = 0; i < need.length; i += 100) {
    const part = need.slice(i, i + 100);
    for (const id of part) memo.set(id, []);
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("snapshot_items")
        .select("snapshot_id, rank, keyword_id, raw_title, traffic, url, extra")
        .in("snapshot_id", part)
        .lte("rank", maxShow)
        .order("snapshot_id")
        .order("rank")
        .range(from, from + PAGE - 1);
      if (error) {
        for (const id of part) memo.delete(id);
        throw new Error(`순위 항목 조회 실패: ${error.message}`);
      }
      for (const r of (data ?? []) as BareItem[]) memo.get(r.snapshot_id)!.push(r);
      if (!data || data.length < PAGE) break;
    }
  }
  const bare = [...snaps.keys()]
    .sort((a, b) => a - b)
    .flatMap((id) => memo.get(id) ?? [])
    .filter((r) => r.rank <= SOURCES[snaps.get(r.snapshot_id)!.source_id].show);
  const kw = await keywordJoin(db, bare.map((r) => r.keyword_id));
  return bare.map((r) => ({ ...r, keywords: kw.get(r.keyword_id) ?? null }));
}

// 최근 목록의 화면 표시 범위(소스별 show) 안에 있는 항목들
export async function latestShownItems(db: SupabaseClient, snaps: Map<number, Snap>): Promise<LatestItem[]> {
  if (!snaps.size) return [];
  if (itemMemo) return latestShownItemsMemo(db, snaps, itemMemo);
  const maxShow = Math.max(...Object.values(SOURCES).map((s) => s.show));
  const rows: LatestItem[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("snapshot_items")
      .select("snapshot_id, rank, keyword_id, raw_title, traffic, extra, keywords(text, is_sensitive, topic_id, ai_status, ai_attempts)")
      .in("snapshot_id", [...snaps.keys()])
      .lte("rank", maxShow)
      .order("snapshot_id")
      .order("rank")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`순위 항목 조회 실패: ${error.message}`);
    rows.push(...((data ?? []) as unknown as LatestItem[]));
    if (!data || data.length < PAGE) break;
  }
  return rows.filter((r) => r.rank <= SOURCES[snaps.get(r.snapshot_id)!.source_id].show);
}

export type WorldAgg = { key: string; score: number; scopes: Set<string>; sources: Set<SourceId>; topicId: number | null; best: { kw: number; s: number } };

// 이슈별 세계 점수 (/about 의 설명과 같은 순서):
// 1) 목록마다 순위 점수 × 출처 가중치  2) 한 나라 안에서 출처별 점수를 더하되 최대 1점
// 3) 나라 크기(인터넷 사용자 수의 로그, config/internetUsers.ts)를 곱해 모든 나라를 더한다
// damp: 늘 있는 항목의 감점 비율 (alwaysOnFactors)
export function worldAggregate(
  rows: LatestItem[],
  snaps: Map<number, Snap>,
  power = WORLD_POWER,
  damp?: Map<string, number>,
): Map<string, WorldAgg> {
  const agg = new Map<string, WorldAgg>();
  const perCountry = new Map<string, Map<string, number>>(); // 이슈 → 나라 → 점수
  const keyOf = (r: LatestItem) => (r.keywords?.topic_id ? `t${r.keywords.topic_id}` : `k${r.keyword_id}`);
  // 위키백과는 언어판마다 한 번만 센다: 영어판 1위가 미국·영국·호주… 에 똑같이 뜨는 것은 같은 독자층이므로
  // 그 언어판에서 점수가 가장 큰 나라 한 곳의 것만 점수에 넣는다 (다른 나라는 "뜬 나라" 수에만 들어간다)
  const wikiBest = new Map<string, { r: LatestItem; v: number }>(); // 이슈|언어판 → 대표 항목
  for (const r of rows) {
    const snap = snaps.get(r.snapshot_id);
    if (!snap || snap.source_id !== "wikipedia" || r.keywords?.is_sensitive) continue;
    const project = (r.extra as { project?: string } | null)?.project ?? snap.scope;
    const v = worldScore(snap.source_id, r.rank, power) * countryWeight(snap.scope);
    const k = `${keyOf(r)}|${project}`;
    if (v > (wikiBest.get(k)?.v ?? 0)) wikiBest.set(k, { r, v });
  }
  const wikiCounted = new Set([...wikiBest.values()].map((b) => b.r));
  for (const r of rows) {
    if (r.keywords?.is_sensitive) continue;
    const snap = snaps.get(r.snapshot_id);
    if (!snap) continue;
    let s = worldScore(snap.source_id, r.rank, power);
    if (s <= 0) continue;
    const topicId = r.keywords?.topic_id ?? null;
    const key = keyOf(r);
    if (snap.source_id === "wikipedia" && !wikiCounted.has(r)) s = 0;
    const a = agg.get(key) ?? { key, score: 0, scopes: new Set(), sources: new Set(), topicId, best: { kw: r.keyword_id, s: 0 } };
    a.scopes.add(snap.scope);
    a.sources.add(snap.source_id);
    if (s > a.best.s) a.best = { kw: r.keyword_id, s };
    agg.set(key, a);
    const pc = perCountry.get(key) ?? perCountry.set(key, new Map()).get(key)!;
    pc.set(snap.scope, (pc.get(snap.scope) ?? 0) + s);
  }
  for (const [key, pc] of perCountry) {
    let total = 0;
    for (const [scope, v] of pc) total += Math.min(COUNTRY_CAP, v) * countryWeight(scope);
    agg.get(key)!.score = total * (damp?.get(key) ?? 1);
  }
  return agg;
}

// 늘 있는 항목 낮추기: 지난 7일 중 ALWAYS_DAYS일 이상 어느 목록에든 있던 이슈는 점수 × ALWAYS_FACTOR
// (Minecraft, 크리스마스 노래 모음, 'Deaths in 2026' 같은 상시 항목). 단, 지금 뜬 목록 수가
// 평소(있던 날들의 평균)의 RISING_RATIO배 이상이면 새로 급상승한 것으로 보고 낮추지 않는다.
// 날마다 0~6시(UTC)의 첫 목록 하나씩을 표본으로 본다 (위키백과는 날짜 기준이라 그날 목록).
// 기록이 5일 이상 쌓여야 작동한다 (그 전에는 아무것도 낮추지 않음)
const ALWAYS_LOOKBACK_DAYS = 7;
export const ALWAYS_DAYS = 5;
export const ALWAYS_FACTOR = 0.3;
const RISING_RATIO = 2;
// 지난 7일 표본 기록 (이슈 → 있던 날들, 있던 목록 수). 하루 동안 바뀌지 않으므로
// 수집기는 하루에 한 번만 읽어 데이터 파일(lib/bundle.ts)에 넣어 두고 다시 쓴다 (Supabase 전송량 절약)
export type AlwaysStats = { day: string; days: [string, number[]][]; lists: [string, number][]; sampled?: number[] }; // sampled: 표본이 있던 날 (며칠 전)
const keyOf = (keyword: number, topic: number | null | undefined) => (topic ? `t${topic}` : `k${keyword}`);
export async function alwaysOnHistory(db: SupabaseClient, kind: "search" | "trend"): Promise<AlwaysStats> {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const snapDay = new Map<number, number>(); // 목록 id → 며칠 전
  for (let d = 1; d <= ALWAYS_LOOKBACK_DAYS; d++) {
    const from = new Date(today.getTime() - d * 86400e3);
    const to = new Date(from.getTime() + 6 * 3600e3);
    const { data, error } = await db
      .from("snapshots")
      .select("id, source_id, scope, collected_at")
      .gte("collected_at", from.toISOString())
      .lt("collected_at", to.toISOString())
      .order("collected_at");
    if (error) throw new Error(`지난 목록 조회 실패: ${error.message}`);
    const seen = new Set<string>();
    for (const s of (data ?? []) as Snap[]) {
      const k = `${s.source_id}|${s.scope}`;
      if (seen.has(k) || SOURCES[s.source_id]?.kind !== kind) continue; // 그날 출처·나라마다 하나만
      seen.add(k);
      snapDay.set(s.id, d);
    }
  }
  const ids = [...snapDay.keys()];
  const days = new Map<string, Set<number>>(); // 이슈 → 있던 날
  const lists = new Map<string, number>(); // 이슈 → 있던 목록 수 (전체 날 합계)
  const maxShow = Math.max(...Object.values(SOURCES).map((s) => s.show));
  for (let i = 0; i < ids.length; i += 200) {
    const part = ids.slice(i, i + 200);
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("snapshot_items")
        .select("snapshot_id, keyword_id, keywords(topic_id)")
        .in("snapshot_id", part)
        .lte("rank", maxShow)
        .order("snapshot_id")
        .order("rank")
        .range(from, from + PAGE - 1);
      if (error) throw new Error(`지난 목록 항목 조회 실패: ${error.message}`);
      for (const r of (data ?? []) as unknown as { snapshot_id: number; keyword_id: number; keywords: { topic_id: number | null } | null }[]) {
        const k = keyOf(r.keyword_id, r.keywords?.topic_id);
        (days.get(k) ?? days.set(k, new Set()).get(k)!).add(snapDay.get(r.snapshot_id)!);
        lists.set(k, (lists.get(k) ?? 0) + 1);
      }
      if (!data || data.length < PAGE) break;
    }
  }
  return { day: today.toISOString().slice(0, 10), days: [...days].map(([k, ds]) => [k, [...ds]]), lists: [...lists], sampled: [...new Set(snapDay.values())] };
}

// 데이터베이스에 표본이 없는 날(데이터베이스를 새로 옮긴 직후)은 지난 데이터 파일의 기록을 날짜만 밀어서 채운다
export function fillAlways(now: AlwaysStats, old: AlwaysStats): AlwaysStats {
  const shift = Math.round((Date.parse(now.day) - Date.parse(old.day)) / 86400e3);
  const have = new Set(now.sampled ?? []);
  const usable = (d: number) => d + shift <= ALWAYS_LOOKBACK_DAYS && !have.has(d + shift);
  if (shift < 1 || shift >= ALWAYS_LOOKBACK_DAYS) return now;
  const days = new Map(now.days.map(([k, d]) => [k, [...d]]));
  const lists = new Map(now.lists);
  const oldLists = new Map(old.lists);
  const sampled = new Set(have);
  for (const [k, ds] of old.days) {
    const add = ds.filter(usable).map((d) => d + shift);
    if (!add.length) continue;
    days.set(k, [...(days.get(k) ?? []), ...add]);
    lists.set(k, (lists.get(k) ?? 0) + ((oldLists.get(k) ?? ds.length) * add.length) / ds.length);
    for (const d of add) sampled.add(d);
  }
  return { day: now.day, days: [...days], lists: [...lists], sampled: [...sampled] };
}

// 지난 7일 기록 + 지금 목록 → 늘 있는 항목의 감점 비율 (계산만, 데이터베이스를 읽지 않는다)
export function alwaysOnFrom(stats: AlwaysStats, rows: LatestItem[], snaps: Map<number, Snap>, minDays = ALWAYS_DAYS): Map<string, number> {
  const nowLists = new Map<string, Set<number>>();
  for (const r of rows) {
    if (!snaps.has(r.snapshot_id)) continue;
    const k = keyOf(r.keyword_id, r.keywords?.topic_id);
    (nowLists.get(k) ?? nowLists.set(k, new Set()).get(k)!).add(r.snapshot_id);
  }
  const lists = new Map(stats.lists);
  const factors = new Map<string, number>();
  for (const [k, ds] of stats.days) {
    if (ds.length < minDays || !nowLists.has(k)) continue;
    const usual = lists.get(k)! / ds.length;
    if (nowLists.get(k)!.size >= usual * RISING_RATIO) continue; // 새로 급상승
    factors.set(k, ALWAYS_FACTOR);
  }
  return factors;
}

// 같은 수집 안에서는 7일 기록을 한 번만 읽는다 (종류별). 오늘 만든 지난 데이터 파일의 기록이 있으면 그것을 쓴다
const historyMemo = new Map<string, Promise<AlwaysStats>>();
const olderStats = new Map<string, AlwaysStats>();
export function seedAlwaysOn(kind: "search" | "trend", stats: AlwaysStats) {
  olderStats.set(kind, stats);
  if (stats.day === new Date().toISOString().slice(0, 10) && !historyMemo.has(kind)) historyMemo.set(kind, Promise.resolve(stats));
}
export function alwaysOnHistoryOnce(db: SupabaseClient, kind: "search" | "trend"): Promise<AlwaysStats> {
  const hit = historyMemo.get(kind);
  if (hit) return hit;
  const old = olderStats.get(kind);
  const p = alwaysOnHistory(db, kind).then((s) => (old ? fillAlways(s, old) : s));
  historyMemo.set(kind, p);
  p.catch(() => historyMemo.delete(kind));
  return p;
}

export async function alwaysOnFactors(
  db: SupabaseClient,
  rows: LatestItem[],
  snaps: Map<number, Snap>,
  minDays = ALWAYS_DAYS, // 시험용으로만 바꾼다
): Promise<Map<string, number>> {
  // 지금 목록의 종류 (검색 순위면 검색 출처만). 두 종류가 섞여 있으면 둘 다
  const kinds = [...new Set([...rows].map((r) => snaps.get(r.snapshot_id)).filter(Boolean).map((s) => SOURCES[s!.source_id].kind))] as ("search" | "trend")[];
  const out = new Map<string, number>();
  for (const kind of kinds) {
    const stats = await alwaysOnHistoryOnce(db, kind);
    for (const [k, v] of alwaysOnFrom(stats, rows, snaps, minDays)) out.set(k, v);
  }
  return out;
}

// 전 세계 목록에는 여러 나라가 함께 관심을 가진 것만 넣는다 (한 나라만의 이슈는 그 나라 페이지에서 보인다)
export const WORLD_MIN_COUNTRIES = 3;
// 그리고 2개 대륙 이상 (예: 북유럽 4개국에서만 뜬 이슈는 들어오지 않는다. config/countries.ts 의 CONTINENTS)
export const WORLD_MIN_CONTINENTS = 2;
export const continentCount = (scopes: Iterable<string>) => new Set([...scopes].map((s) => continentOf(s) ?? s)).size;

// 국내 거주 외국인 검색: 구글 트렌드의 나라 목록에는 그 나라에 사는 외국인의 검색도 들어간다
// (예: 한국 목록의 태국어 "ตรวจหวย" = 국내 태국인의 복권 결과 검색).
// 그 나라 종합 순위·세계 점수에는 넣지 않고, 구글 트렌드 탭·이슈 페이지에는 표시를 붙여 그대로 보여 준다.
// 기준 1) 그 나라 글자도 라틴 문자도 아닌 글자로 된 검색어 (한국의 태국 글자, 태국의 한글)
// 기준 2) 한국·일본·대만은 라틴 문자 검색어 중 latinForeign 에 맞는 것도 (아래 설명)
// 다른 나라의 영어(라틴 문자) 검색어는 가리지 않는다: 태국의 "fleetwood vs everton", 방글라데시의 "bangladesh vs new zealand" 처럼
// 그 나라 사람도 영어로 많이 검색해서 글자만으로는 구분할 수 없다
// 여러 글자를 함께 쓰는 나라(인도·UAE·싱가포르·말레이시아)는 가리지 않는다
const SCRIPTS: [string, RegExp][] = [
  ["hangul", /\p{Script=Hangul}/u],
  ["kana", /[\p{Script=Hiragana}\p{Script=Katakana}]/u],
  ["han", /\p{Script=Han}/u],
  ["thai", /\p{Script=Thai}/u],
  ["cyrillic", /\p{Script=Cyrillic}/u],
  ["arabic", /\p{Script=Arabic}/u],
  ["hebrew", /\p{Script=Hebrew}/u],
  ["greek", /\p{Script=Greek}/u],
  ["devanagari", /\p{Script=Devanagari}/u],
  ["bengali", /\p{Script=Bengali}/u],
];
const LANG_SCRIPTS: Record<string, string[]> = {
  ko: ["hangul"], ja: ["kana", "han"], zh: ["han"], th: ["thai"],
  ru: ["cyrillic"], uk: ["cyrillic"], bg: ["cyrillic"], sr: ["cyrillic"],
  ar: ["arabic"], fa: ["arabic"], ur: ["arabic"], he: ["hebrew"], el: ["greek"], hi: ["devanagari"], bn: ["bengali"],
};
const EXTRA_SCRIPTS: Record<string, string[]> = { IL: ["arabic"] };
const MIXED_SCRIPT_COUNTRIES = new Set(["IN", "AE", "SG", "MY"]);
function localScripts(code: string): Set<string> {
  const c = getCountry(code);
  const langs = new Set([...(c ? [c.newsLang.split("-")[0]] : []), ...wikiLangsOf(code)]);
  return new Set([...[...langs].flatMap((l) => LANG_SCRIPTS[l] ?? []), ...(EXTRA_SCRIPTS[code] ?? [])]);
}
// 글자 종류: 라틴 문자 여부와 라틴이 아닌 글자들 (목록에 없는 글자는 "other")
function scriptsOf(text: string): { other: Set<string> } {
  const other = new Set<string>();
  for (const ch of text) {
    if (!/\p{L}/u.test(ch) || /\p{Script=Latin}/u.test(ch)) continue;
    other.add(SCRIPTS.find(([, re]) => re.test(ch))?.[0] ?? "other");
  }
  return { other };
}
// 한국·일본·대만: 밤·오전에는 국내 검색이 줄어 외국인 검색이 10위 안에 자주 오른다 (2026-12 한국 밤·오전 목록의 44%).
// 라틴 문자로만 된 것 중 날씨(weather, ob-havo, cuaca besok), 베트남어·인도네시아어 문구, 경기(aston villa vs liverpool)만 가린다.
// 그 나라 사람은 날씨·경기를 자기 글자로 찾는다. lck, sbs, nvda, netflix 처럼 라틴 문자로도 찾는 말은 그대로 둔다
const LATIN_FOREIGN = new Set(["KR", "JP", "TW"]);
const WEATHER_WORD = /(^|\s)(weather(?! ?(news|channel))|cuaca|ob-?havo|wetter|météo|pogoda|panahon|hava durumu)(\s|$)/iu;
const VIETNAMESE = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/iu;
const INDONESIAN = /(^|\s)(klasemen|jadwal|besok|hari ini|prediksi|pertandingan)(\s|$)/iu;
const MATCH = /\s(vs?\.?|versus)\s|(^|\s)(standings|scorecard)(\s|$)/iu;
// 자기 나라 팀 경기는 라틴 문자로도 찾는다 (t1 vs gen.g, kt vs lg)
const HOME_TEAM: Record<string, RegExp> = {
  KR: /(^|\s)(korea|seoul|busan|t1|gen\.?g?|geng|hle|hanwha|kt|dk|dplus|drx|krx|bfx|fearx|ns|nongshim|bro|brion|lg|nc|ssg|kia|lotte|doosan|kiwoom|samsung|sk|jeonbuk|ulsan|pohang|kcc|lck|kbo)(\s|$)/iu,
  JP: /(^|\s)(japan|tokyo|osaka|yokohama|kobe|dfm|npb)(\s|$)/iu,
  TW: /(^|\s)(taiwan|taipei|cfo|psg|cpbl)(\s|$)/iu,
};
export function latinForeign(text: string, scope: string): boolean {
  if (!LATIN_FOREIGN.has(scope)) return false;
  const t = text.normalize("NFC");
  if (!/\p{L}/u.test(t) || /[^\p{Script=Latin}\P{L}]/u.test(t)) return false; // 다른 글자가 섞인 것은 기준 1이 본다
  if (WEATHER_WORD.test(t) || VIETNAMESE.test(t) || INDONESIAN.test(t)) return true;
  return MATCH.test(t) && !HOME_TEAM[scope].test(t);
}
export type ForeignItem = { id: string; key: string; scope: string; source: SourceId; text: string };
// 외국인 검색으로 보이는 항목의 id 모음
export function foreignOf(items: ForeignItem[]): Set<string> {
  const out = new Set<string>();
  const local = new Map<string, Set<string>>();
  const loc = (scope: string) => local.get(scope) ?? local.set(scope, localScripts(scope)).get(scope)!;
  for (const it of items) {
    if (it.source !== "google-trends" || MIXED_SCRIPT_COUNTRIES.has(it.scope)) continue;
    const { other } = scriptsOf(it.text);
    if ((other.size && ![...other].some((x) => loc(it.scope).has(x))) || latinForeign(it.text, it.scope)) out.add(it.id);
  }
  return out;
}
export const rowId = (r: { snapshot_id: number; rank: number }) => `${r.snapshot_id}|${r.rank}`;
const rowKey = (r: LatestItem) => (r.keywords?.topic_id ? `t${r.keywords.topic_id}` : `k${r.keyword_id}`);
export function foreignRows(rows: LatestItem[], snaps: Map<number, Snap>): Set<string> {
  const items: ForeignItem[] = [];
  for (const r of rows) {
    const s = snaps.get(r.snapshot_id);
    if (s) items.push({ id: rowId(r), key: rowKey(r), scope: s.scope, source: s.source_id, text: r.raw_title });
  }
  return foreignOf(items);
}

// 검색 순위는 검색 출처(구글 트렌드·위키백과·바이두)만, 트렌드 콘텐츠는 유튜브·애플 뮤직만으로 따로 계산한다
// 검색 순위에서는 국내 거주 외국인 검색(foreignRows)을 뺀다
export function rowsOfKind(rows: LatestItem[], snaps: Map<number, Snap>, kind: "search" | "trend") {
  const ok = kind === "search" ? isSearch : isTrend;
  const foreign = kind === "search" ? foreignRows(rows, snaps) : new Set<string>();
  return rows.filter((r) => {
    const s = snaps.get(r.snapshot_id);
    return !!s && ok(s.source_id) && !foreign.has(rowId(r));
  });
}

// 점수순 정렬 + 최소 나라·대륙 수 (같은 점수면 나라가 많은 쪽 먼저)
// 대륙별 순위는 그 대륙 안의 2개 나라 이상 (minContinents 1)
export function sortWorld(aggs: Iterable<WorldAgg>, minCountries = WORLD_MIN_COUNTRIES, minContinents = WORLD_MIN_CONTINENTS): WorldAgg[] {
  return [...aggs]
    .filter((a) => a.scopes.size >= minCountries && continentCount(a.scopes) >= minContinents)
    .sort((x, y) => y.score - x.score || y.scopes.size - x.scopes.size);
}

// 시리즈 묶기 (collector/ai/series.ts 가 정한 topics.parent_id): 지금 목록에 같은 시리즈의 이슈가 2개 이상
// (하위 항목끼리, 또는 시리즈 이름 자체와 하위 항목) 함께 있으면 그 행들을 시리즈 이슈로 올려서 센다.
// 나라당 최대 1점은 그대로라 같은 나라에서 둘이 함께 떠도 점수가 부풀지 않는다.
// members: 시리즈 → 지금 뜬 하위 이슈들 (화면의 "지금 뜬 것" 줄)
export type SeriesInfo = { parentOf: Map<number, number>; members: Map<number, number[]> };
export async function seriesInfo(db: SupabaseClient, rows: LatestItem[]): Promise<SeriesInfo> {
  const ids = [...new Set(rows.map((r) => r.keywords?.topic_id).filter((x): x is number => !!x))];
  const parentOf = new Map<number, number>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("topics").select("id, parent_id").in("id", ids.slice(i, i + 200)).not("parent_id", "is", null);
    if (error) return { parentOf: new Map(), members: new Map() }; // 시리즈 칸이 아직 없을 때 (마이그레이션 전)
    for (const t of data ?? []) parentOf.set(t.id, t.parent_id);
  }
  const groups = new Map<number, Set<number>>();
  for (const [child, parent] of parentOf) (groups.get(parent) ?? groups.set(parent, new Set()).get(parent)!).add(child);
  for (const id of ids) groups.get(id)?.add(id); // 시리즈 이름 자체로 뜬 것
  const members = new Map<number, number[]>();
  for (const [parent, set] of groups) if (set.size >= 2) members.set(parent, [...set].filter((id) => id !== parent));
  return { parentOf, members };
}
export function rollUpSeries(rows: LatestItem[], info: SeriesInfo): LatestItem[] {
  if (!info.members.size) return rows;
  return rows.map((r) => {
    const p = r.keywords?.topic_id ? info.parentOf.get(r.keywords.topic_id) : undefined;
    return p && info.members.has(p) ? { ...r, keywords: { ...r.keywords!, topic_id: p } } : r;
  });
}
export async function withSeries(db: SupabaseClient, rows: LatestItem[]) {
  return rollUpSeries(rows, await seriesInfo(db, rows));
}

// 세계 검색 순위 계산 (저장하지 않음). 화면의 카테고리 순위도 같은 worldAggregate 를 쓴다
export async function rankWorld(db: SupabaseClient, snaps: Map<number, Snap>, allRows: LatestItem[]): Promise<WorldAgg[]> {
  const rows = rowsOfKind(allRows, snaps, "search");
  const damp = await alwaysOnFactors(db, rows, snaps);
  return sortWorld(worldAggregate(rows, snaps, WORLD_POWER, damp).values());
}
export async function computeGlobalRanking(db: SupabaseClient): Promise<number> {
  const snaps = await latestSnapshots(db);
  const rows = await withSeries(db, await latestShownItems(db, snaps));
  if (!rows.length) return 0;

  const computedAt = new Date().toISOString();
  const ranked = (await rankWorld(db, snaps, rows))
    .slice(0, LIMITS.globalMax * 2)
    .map((a, i) => ({
      computed_at: computedAt,
      rank: i + 1,
      keyword_id: a.best.kw, // 이슈 안에서 점수가 가장 높은 대표 키워드
      topic_id: a.topicId,
      score: Math.round(a.score * 10000) / 10000,
      country_count: a.scopes.size,
      source_count: a.sources.size,
    }));

  const { error } = await db.from("global_rankings").insert(ranked);
  if (error) throw new Error(`종합 순위 저장 실패: ${error.message}`);
  return ranked.length;
}
