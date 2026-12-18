// 화면용 데이터 파일 (Cloudflare R2). 수집기가 매시간 데이터베이스를 한 번 읽어 이 파일을 만들고 (collector/bundle.ts),
// 사이트는 데이터베이스 대신 이 파일만 읽는다. 2026-12 Supabase 무료 전송량(월 5GB) 초과로 도입:
// 페이지마다 같은 목록을 데이터베이스에서 다시 읽던 것이 원인이었다. R2는 밖으로 나가는 전송량이 무료다.
import type { AlwaysStats, LatestItem, SeriesInfo, Snap } from "../collector/ranking";
import { SOURCES } from "../config/sources";

export const BUNDLE_VERSION = 1;
export const BUNDLE_KEY = "bundle-v1.json";
// 공개 주소 (R2 nowtop-data 버킷의 공개 개발 URL). 담긴 것은 모두 사이트에 공개되는 정보뿐이다
export const BUNDLE_BASE = process.env.BUNDLE_BASE_URL?.trim() || "https://pub-bf6767060515407d9d7ce445bb01b6a3.r2.dev";

export type Loc = { locale: string; title: string; summary: string | null; tagline: string | null };
// extra: 화면에 쓰는 것만 (위키백과 문서 언어, 애플 뮤직 곡·가수, 유튜브 채널·영상)
export type BItem = {
  snapshot_id: number;
  rank: number;
  keyword_id: number;
  raw_title: string;
  traffic: string | null;
  url: string | null;
  extra: { project?: string; song?: string; artist?: string; channel?: string; videoId?: string };
};
export type BKeyword = { id: number; slug: string; text: string; category: string | null; topic_id: number | null; is_sensitive: boolean };
export type BTopic = {
  id: number;
  slug: string;
  name: string;
  category: string | null;
  parent_id: number | null;
  last_seen_at: string | null;
  topic_localizations: Loc[];
};
export type GRow = { rank: number; topic_id: number | null; keyword_id: number; country_count: number; source_count: number };
export type HRow = { computed_at: string; rank: number; topic_id: number | null; keyword_id: number };
export type BNews = { keyword_id: number; title: string; publisher: string | null; url: string; published_at: string | null; first_seen_at: string };

export type Bundle = {
  v: number;
  generatedAt: string;
  snaps: { latest: Snap[]; previous: Snap[]; previousOwn: Snap[] };
  items: BItem[]; // 위 세 목록의 항목 (출처별 화면 표시 범위 안)
  keywords: BKeyword[];
  topics: BTopic[]; // 항목의 이슈 + 시리즈 상위 이슈 + 시리즈 하위 이슈
  global: { computedAt: string; rows: GRow[] } | null; // 최신 종합 순위
  history: HRow[]; // 최근 72시간 종합 순위 (등락·머문 시간)
  alwaysOn: { search: AlwaysStats; trend: AlwaysStats } | null; // 지난 7일 표본 (하루 한 번 새로 읽음)
  news: BNews[]; // 항목 키워드의 최근 뉴스 (키워드마다 최대 NEWS_PER_KEYWORD개)
  everRanked: number[]; // 종합 순위에 오른 적이 있는 이슈 (검색엔진 색인 판단)
  locsSince: string; // 이슈 설명을 이 시각 이후 바뀐 것만 다시 읽었다 (다음 파일 만들 때 기준)
};
export const NEWS_PER_KEYWORD = 5;

// 빠르게 찾기 위한 색인 (파일마다 한 번 만든다)
export type BundleIndex = {
  b: Bundle;
  latest: Map<number, Snap>;
  previous: Map<number, Snap>;
  previousOwn: Map<number, Snap>;
  itemsBySnap: Map<number, BItem[]>;
  keyword: Map<number, BKeyword>;
  keywordBySlug: Map<string, BKeyword>;
  topic: Map<number, BTopic>;
  topicBySlug: Map<string, BTopic>;
  childrenOf: Map<number, BTopic[]>;
  newsByKeyword: Map<number, BNews[]>;
  everRanked: Set<number>;
};

export function indexBundle(b: Bundle): BundleIndex {
  const byId = (list: Snap[]) => new Map(list.map((s) => [s.id, s]));
  const itemsBySnap = new Map<number, BItem[]>();
  for (const it of b.items) (itemsBySnap.get(it.snapshot_id) ?? itemsBySnap.set(it.snapshot_id, []).get(it.snapshot_id)!).push(it);
  for (const list of itemsBySnap.values()) list.sort((a, c) => a.rank - c.rank);
  const childrenOf = new Map<number, BTopic[]>();
  for (const t of b.topics) if (t.parent_id) (childrenOf.get(t.parent_id) ?? childrenOf.set(t.parent_id, []).get(t.parent_id)!).push(t);
  const newsByKeyword = new Map<number, BNews[]>();
  for (const n of b.news) (newsByKeyword.get(n.keyword_id) ?? newsByKeyword.set(n.keyword_id, []).get(n.keyword_id)!).push(n);
  return {
    b,
    latest: byId(b.snaps.latest),
    previous: byId(b.snaps.previous),
    previousOwn: byId(b.snaps.previousOwn),
    itemsBySnap,
    keyword: new Map(b.keywords.map((k) => [k.id, k])),
    keywordBySlug: new Map(b.keywords.map((k) => [k.slug, k])),
    topic: new Map(b.topics.map((t) => [t.id, t])),
    topicBySlug: new Map(b.topics.map((t) => [t.slug, t])),
    childrenOf,
    newsByKeyword,
    everRanked: new Set(b.everRanked),
  };
}

// collector/ranking.ts latestShownItems 와 같은 모양 (화면 표시 범위 안, 목록·순위 순서)
export function rowsFor(ix: BundleIndex, snaps: Map<number, Snap>): LatestItem[] {
  const out: LatestItem[] = [];
  for (const id of [...snaps.keys()].sort((a, b) => a - b)) {
    const show = SOURCES[snaps.get(id)!.source_id].show;
    for (const it of ix.itemsBySnap.get(id) ?? []) {
      if (it.rank > show) continue;
      const k = ix.keyword.get(it.keyword_id);
      out.push({
        snapshot_id: it.snapshot_id,
        rank: it.rank,
        keyword_id: it.keyword_id,
        raw_title: it.raw_title,
        traffic: it.traffic,
        extra: it.extra,
        keywords: k ? { text: k.text, is_sensitive: k.is_sensitive, topic_id: k.topic_id, ai_status: "", ai_attempts: 0 } : null,
      });
    }
  }
  return out;
}

// collector/ranking.ts seriesInfo 와 같은 계산 (이슈의 상위 시리즈는 파일에 있다)
export function seriesFrom(ix: BundleIndex, rows: LatestItem[]): SeriesInfo {
  const ids = [...new Set(rows.map((r) => r.keywords?.topic_id).filter((x): x is number => !!x))];
  const parentOf = new Map<number, number>();
  for (const id of ids) {
    const p = ix.topic.get(id)?.parent_id;
    if (p) parentOf.set(id, p);
  }
  const groups = new Map<number, Set<number>>();
  for (const [child, parent] of parentOf) (groups.get(parent) ?? groups.set(parent, new Set()).get(parent)!).add(child);
  for (const id of ids) groups.get(id)?.add(id);
  const members = new Map<number, number[]>();
  for (const [parent, set] of groups) if (set.size >= 2) members.set(parent, [...set].filter((id) => id !== parent));
  return { parentOf, members };
}

// 사이트: 파일을 읽어 둔다. 1분 안에 다시 부르면 그대로, 그 뒤에는 바뀌었는지만 묻는다 (안 바뀌면 304, 거의 0바이트)
let memo: { at: number; etag: string | null; ix: BundleIndex } | null = null;
let inflight: Promise<BundleIndex> | null = null;
const FRESH_MS = 60_000;

async function fetchIndex(): Promise<BundleIndex> {
  const headers: Record<string, string> = {};
  if (memo?.etag) headers["if-none-match"] = memo.etag;
  let res: Response;
  try {
    res = await fetch(`${BUNDLE_BASE}/${BUNDLE_KEY}`, { headers, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  } catch (e) {
    if (memo) return memo.ix; // 잠시 못 읽으면 직전 것을 쓴다
    throw e;
  }
  if (res.status === 304 && memo) {
    memo.at = Date.now();
    return memo.ix;
  }
  if (!res.ok) {
    if (memo) return memo.ix;
    throw new Error(`데이터 파일 읽기 실패: HTTP ${res.status}`);
  }
  const b = (await res.json()) as Bundle;
  if (b.v !== BUNDLE_VERSION) throw new Error(`데이터 파일 형식이 다름: ${b.v}`);
  memo = { at: Date.now(), etag: res.headers.get("etag"), ix: indexBundle(b) };
  return memo.ix;
}

export async function loadBundle(): Promise<BundleIndex> {
  if (memo && Date.now() - memo.at < FRESH_MS) return memo.ix;
  inflight ??= fetchIndex().finally(() => {
    inflight = null;
  });
  return inflight;
}
