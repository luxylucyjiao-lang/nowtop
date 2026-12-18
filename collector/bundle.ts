// 화면용 데이터 파일 만들기·올리기 (형식은 lib/bundle.ts). 매 수집 끝에 한 번.
// Supabase 전송량을 줄이려고 지난 파일(R2 공개 주소에서 무료로 받음)에 있는 것은 다시 읽지 않는다:
// - 목록 항목: 저장된 뒤 바뀌지 않으므로 새 목록의 항목만 (seedFromBundle → collector/ranking.ts)
// - 이슈 설명: 바뀐 이슈만 (topics.loc_updated_at, 칸이 없으면 모두 다시 읽는다)
// - 종합 순위 기록·뉴스·순위에 오른 적 있는 이슈: 지난 파일 이후 생긴 것만
import { gzipSync } from "node:zlib";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AwsClient } from "aws4fetch";
import { LIMITS } from "../config/limits";
import {
  BUNDLE_BASE,
  BUNDLE_KEY,
  BUNDLE_VERSION,
  NEWS_PER_KEYWORD,
  type BItem,
  type BKeyword,
  type BNews,
  type BTopic,
  type Bundle,
  type HRow,
  type Loc,
} from "../lib/bundle";
import { alwaysOnHistoryOnce, latestShownItems, seedAlwaysOn, seedItemMemo, snapshotPairs, type ShownItem, type Snap } from "./ranking";

const BUCKET = "nowtop-data";
const HISTORY_HOURS = 72;
const CHUNK = 200;
const PAGE = 1000;

// 지난 파일 받기 (없거나 형식이 다르면 처음부터 만든다)
export async function previousBundle(): Promise<Bundle | null> {
  try {
    const res = await fetch(`${BUNDLE_BASE}/${BUNDLE_KEY}`, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) return null;
    const b = (await res.json()) as Bundle;
    return b.v === BUNDLE_VERSION ? b : null;
  } catch {
    return null;
  }
}

// 이번 수집에서 지난 파일의 목록 항목·7일 기록을 다시 쓰게 한다
export function seedFromBundle(b: Bundle) {
  const snapIds = [...b.snaps.latest, ...b.snaps.previous, ...b.snaps.previousOwn].map((s) => s.id);
  seedItemMemo(b.items, snapIds);
  if (b.alwaysOn) {
    seedAlwaysOn("search", b.alwaysOn.search);
    seedAlwaysOn("trend", b.alwaysOn.trend);
  }
}

async function inChunks<T>(ids: number[], read: (part: number[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) out.push(...(await read(ids.slice(i, i + CHUNK))));
  return out;
}
function must<T>(r: { data: T[] | null; error: { message: string } | null }, what: string): T[] {
  if (r.error) throw new Error(`${what} 조회 실패: ${r.error.message}`);
  return r.data ?? [];
}

export async function buildBundle(db: SupabaseClient, prev: Bundle | null): Promise<Bundle> {
  const generatedAt = new Date().toISOString();
  const pairs = await snapshotPairs(db);
  const union = new Map<number, Snap>([...pairs.previousOwn, ...pairs.previous, ...pairs.latest]);
  const rows = (await latestShownItems(db, union)) as ShownItem[];
  const items: BItem[] = rows.map((r) => {
    const ex = (r.extra ?? {}) as Record<string, unknown>;
    const extra: BItem["extra"] = {};
    for (const k of ["project", "song", "artist"] as const) if (typeof ex[k] === "string") extra[k] = ex[k] as string;
    return { snapshot_id: r.snapshot_id, rank: r.rank, keyword_id: r.keyword_id, raw_title: r.raw_title, traffic: r.traffic, url: r.url ?? null, extra };
  });

  // 키워드 (이슈 묶음이 AI 정리로 바뀌므로 매번 읽는다. 작다)
  const kwIds = [...new Set(items.map((i) => i.keyword_id))];
  const keywords = await inChunks(kwIds, async (part) =>
    must(await db.from("keywords").select("id, slug, text, category, topic_id, is_sensitive").in("id", part), "키워드") as BKeyword[],
  );

  // 이슈: 목록에 있는 것 + 상위 시리즈 + 시리즈의 하위 이슈 (상세 화면의 "이 시리즈" 목록)
  type Meta = Omit<BTopic, "topic_localizations"> & { loc_updated_at?: string };
  let hasLocStamp = true;
  const readMeta = async (col: "id" | "parent_id", ids: number[]): Promise<Meta[]> =>
    inChunks(ids, async (part) => {
      const cols = "id, slug, name, category, parent_id, last_seen_at";
      if (hasLocStamp) {
        const r = await db.from("topics").select(`${cols}, loc_updated_at`).in(col, part);
        if (!r.error) return (r.data ?? []) as Meta[];
        hasLocStamp = false; // 마이그레이션 전: 설명을 모두 다시 읽는다
      }
      return must(await db.from("topics").select(cols).in(col, part), "이슈") as Meta[];
    });
  const meta = new Map<number, Meta>();
  const direct = [...new Set(keywords.map((k) => k.topic_id).filter((x): x is number => !!x))];
  for (const t of await readMeta("id", direct)) meta.set(t.id, t);
  const parents = [...new Set([...meta.values()].map((t) => t.parent_id).filter((x): x is number => !!x && !meta.has(x)))];
  for (const t of await readMeta("id", parents)) meta.set(t.id, t);
  const seriesIds = [...new Set([...meta.values()].map((t) => t.parent_id ?? t.id))];
  for (const t of await readMeta("parent_id", seriesIds)) if (!meta.has(t.id)) meta.set(t.id, t);

  // 이슈 설명: 지난 파일 이후 바뀐 이슈만 다시 읽는다
  const prevTopics = new Map((prev?.topics ?? []).map((t) => [t.id, t]));
  const since = prev?.locsSince ?? "";
  const stale = [...meta.values()]
    .filter((t) => !hasLocStamp || !prevTopics.has(t.id) || !t.loc_updated_at || t.loc_updated_at >= since)
    .map((t) => t.id);
  const locsSince = new Date(Date.now() - 5 * 60e3).toISOString(); // 읽는 동안 바뀐 것도 다음에 다시 읽도록 조금 앞으로
  const fresh = new Map<number, Loc[]>();
  for (const l of await inChunks(stale, async (part) =>
    must(await db.from("topic_localizations").select("topic_id, locale, title, summary, tagline").in("topic_id", part), "이슈 설명") as (Loc & { topic_id: number })[],
  )) {
    const { topic_id, ...loc } = l;
    (fresh.get(topic_id) ?? fresh.set(topic_id, []).get(topic_id)!).push(loc);
  }
  const staleSet = new Set(stale);
  const topics: BTopic[] = [...meta.values()].map(({ loc_updated_at: _, ...t }) => ({
    ...t,
    topic_localizations: staleSet.has(t.id) ? (fresh.get(t.id) ?? []) : prevTopics.get(t.id)!.topic_localizations,
  }));

  // 종합 순위: 최신 회차 + 72시간 기록 (지난 파일 이후 회차만 새로 읽는다)
  const last = must(await db.from("global_rankings").select("computed_at").order("computed_at", { ascending: false }).limit(1), "종합 순위");
  let global: Bundle["global"] = null;
  if (last[0]) {
    const computedAt = last[0].computed_at as string;
    const g = must(
      await db
        .from("global_rankings")
        .select("rank, topic_id, keyword_id, country_count, source_count")
        .eq("computed_at", computedAt)
        .order("rank")
        .limit(LIMITS.globalMax * 2),
      "종합 순위",
    );
    global = { computedAt, rows: g };
  }
  const cut = new Date(Date.now() - HISTORY_HOURS * 3600e3).toISOString();
  const kept = (prev?.history ?? []).filter((h) => h.computed_at >= cut);
  const after = kept.reduce((m, h) => (h.computed_at > m ? h.computed_at : m), cut);
  const added: HRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const r = must(
      await db
        .from("global_rankings")
        .select("computed_at, rank, topic_id, keyword_id")
        .gt("computed_at", after)
        .order("computed_at")
        .order("rank")
        .range(from, from + PAGE - 1),
      "순위 기록",
    ) as HRow[];
    added.push(...r);
    if (r.length < PAGE) break;
  }
  const history = [...kept, ...added];

  // 종합 순위에 오른 적 있는 이슈 (처음 한 번만 전체를 읽는다)
  let everRanked = new Set(prev?.everRanked ?? []);
  if (!prev) {
    everRanked = new Set();
    for (let from = 0; ; from += PAGE) {
      const r = must(await db.from("global_rankings").select("topic_id").not("topic_id", "is", null).order("computed_at").order("rank").range(from, from + PAGE - 1), "순위 이슈");
      for (const x of r) everRanked.add(x.topic_id as number);
      if (r.length < PAGE) break;
    }
  }
  for (const h of added) if (h.topic_id) everRanked.add(h.topic_id);
  for (const g of global?.rows ?? []) if (g.topic_id) everRanked.add(g.topic_id);

  // 뉴스: 새 키워드는 모두, 이미 있던 키워드는 지난 파일 이후 들어온 것만
  const prevKw = new Set((prev?.keywords ?? []).map((k) => k.id));
  const newKw = kwIds.filter((id) => !prevKw.has(id));
  const oldKw = kwIds.filter((id) => prevKw.has(id));
  const cols = "keyword_id, title, publisher, url, published_at, first_seen_at";
  const got: BNews[] = [
    ...(await inChunks(newKw, async (part) => must(await db.from("news_links").select(cols).in("keyword_id", part), "뉴스") as BNews[])),
    ...(prev
      ? await inChunks(oldKw, async (part) =>
          must(await db.from("news_links").select(cols).in("keyword_id", part).gt("first_seen_at", prev.generatedAt), "뉴스") as BNews[],
        )
      : []),
  ];
  const kwSet = new Set(kwIds);
  const byKw = new Map<number, Map<string, BNews>>();
  for (const n of [...(prev?.news ?? []), ...got]) {
    if (!kwSet.has(n.keyword_id)) continue;
    (byKw.get(n.keyword_id) ?? byKw.set(n.keyword_id, new Map()).get(n.keyword_id)!).set(n.url, n);
  }
  const newsTime = (n: BNews) => n.published_at ?? "";
  const news = [...byKw.values()].flatMap((m) => [...m.values()].sort((a, b) => newsTime(b).localeCompare(newsTime(a))).slice(0, NEWS_PER_KEYWORD));

  const [search, trend] = await Promise.all([alwaysOnHistoryOnce(db, "search"), alwaysOnHistoryOnce(db, "trend")]);

  return {
    v: BUNDLE_VERSION,
    generatedAt,
    snaps: { latest: [...pairs.latest.values()], previous: [...pairs.previous.values()], previousOwn: [...pairs.previousOwn.values()] },
    items,
    keywords,
    topics,
    global,
    history,
    alwaysOn: { search, trend },
    news,
    everRanked: [...everRanked],
    locsSince,
  };
}

// R2에 올리기 (열쇠가 없으면 건너뛴다). 압축해서 올리고, 받는 쪽은 자동으로 푼다
export async function uploadBundle(b: Bundle): Promise<{ bytes: number } | null> {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!account || !accessKeyId || !secretAccessKey) return null;
  const body = gzipSync(JSON.stringify(b));
  const c = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" });
  const res = await c.fetch(`https://${account}.r2.cloudflarestorage.com/${BUCKET}/${BUNDLE_KEY}`, {
    method: "PUT",
    body,
    headers: { "content-type": "application/json", "content-encoding": "gzip", "cache-control": "public, max-age=60" },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`데이터 파일 올리기 실패: HTTP ${res.status}`);
  return { bytes: body.length };
}
