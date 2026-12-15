// 화면용 데이터 읽기 (공개 읽기 전용 키 사용). 결과는 캐시해 두고, 수집 후 "rankings" 태그로 새로 고친다.
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { latestSnapshots, type Snap } from "@/collector/ranking";
import { SOURCE_IDS, SOURCES, type SourceId } from "@/config/sources";
import { itemScore } from "@/lib/scoring";
import type { Locale } from "@/lib/i18n";

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) throw new Error("Supabase 주소/공개 키가 설정되지 않음");
  return createClient(url, key, { auth: { persistSession: false } });
}

function cacheRankings() {
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });
  cacheTag("rankings");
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
  category: string | null;
  countryCount: number;
  sourceCount: number;
  sources?: SourceId[];
  original?: string;
  // 종합 순위 기록에서 계산 (기록이 2회 이상 있을 때만)
  change?: number | "new"; // 직전 계산 대비 오른 칸 수 (+ 상승, − 하락), 직전에 없었으면 "new"
  bestRank?: number; // 이번에 순위에 머문 동안의 최고 순위
  since?: string; // 이번에 순위에 들어온 시각 (계속 머문 시작점)
};

const HISTORY_HOURS = 72;

// 최근 종합 순위 기록: 계산 시각(최신순)과 시각별 {이슈 키 → 순위}
async function rankHistory(client: ReturnType<typeof db>) {
  const since = new Date(Date.now() - HISTORY_HOURS * 3600e3).toISOString();
  const byTime = new Map<string, Map<string, number>>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client
      .from("global_rankings")
      .select("computed_at, rank, topic_id, keyword_id")
      .gte("computed_at", since)
      .order("computed_at", { ascending: false })
      .order("rank")
      .range(from, from + 999);
    if (error) throw new Error(`순위 기록 조회 실패: ${error.message}`);
    for (const r of data ?? []) {
      const m = byTime.get(r.computed_at) ?? new Map<string, number>();
      m.set(r.topic_id ? `t${r.topic_id}` : `k${r.keyword_id}`, r.rank);
      byTime.set(r.computed_at, m);
    }
    if (!data || data.length < 1000) break;
  }
  const times = [...byTime.keys()].sort().reverse();
  return { times, byTime };
}

// 두 계산 사이가 이보다 벌어지면(수집이 멈췄던 구간) 그 사이에 순위에 있었다고 보지 않는다
const MAX_GAP_MS = 4 * 3600e3;
const gap = (a: string, b: string) => new Date(a).getTime() - new Date(b).getTime();

function withHistory(key: string, rank: number, h: Awaited<ReturnType<typeof rankHistory>>) {
  if (h.times.length < 2 || gap(h.times[0], h.times[1]) > MAX_GAP_MS) return {};
  const prev = h.byTime.get(h.times[1])!.get(key);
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

function localize(t: TopicRow | null, locale: Locale) {
  const l = t?.topic_localizations?.find((x) => x.locale === locale) ?? t?.topic_localizations?.find((x) => x.locale === "en");
  return { title: l?.title ?? t?.name ?? "", summary: l?.summary ?? null, tagline: l?.tagline || null };
}

function coverage(snaps: Map<number, Snap>) {
  const scopes = new Set([...snaps.values()].map((s) => s.scope));
  const sources = new Set([...snaps.values()].map((s) => s.source_id));
  return { countries: scopes.size, sources: sources.size };
}

// 전 세계 종합 순위
export async function getGlobalRanking(locale: Locale, limit: number) {
  "use cache";
  cacheRankings();
  const client = db();
  const { data: last } = await client
    .from("global_rankings")
    .select("computed_at")
    .order("computed_at", { ascending: false })
    .limit(1);
  const computedAt = last?.[0]?.computed_at as string | undefined;
  if (!computedAt) return { computedAt: null, items: [] as RankItem[], countries: 0, sources: 0 };

  const { data, error } = await client
    .from("global_rankings")
    .select(
      "rank, topic_id, keyword_id, country_count, source_count, topics(id, slug, name, category, topic_localizations(locale, title, summary, tagline)), keywords(id, slug, text, category, topic_id)",
    )
    .eq("computed_at", computedAt)
    .order("rank")
    .limit(limit);
  if (error) throw new Error(`순위 조회 실패: ${error.message}`);
  const history = await rankHistory(client);

  const items: RankItem[] = (data ?? []).map((r) => {
    const t = r.topics as unknown as TopicRow | null;
    const k = r.keywords as unknown as KeywordRow | null;
    const loc = localize(t, locale);
    return {
      rank: r.rank,
      slug: t?.slug ?? k?.slug ?? "",
      title: loc.title || k?.text || "",
      summary: loc.summary,
      tagline: loc.tagline,
      category: t?.category ?? k?.category ?? null,
      countryCount: r.country_count,
      sourceCount: r.source_count,
      ...withHistory(r.topic_id ? `t${r.topic_id}` : `k${r.keyword_id}`, r.rank, history),
    };
  });
  const cov = coverage(await latestSnapshots(client));
  return { computedAt, items, ...cov };
}

// 최신 종합 순위 상위 이슈의 주소 (페이지 미리 만들기용)
export async function getTopSlugs(limit: number): Promise<string[]> {
  "use cache";
  cacheRankings();
  const client = db();
  const { data: last } = await client.from("global_rankings").select("computed_at").order("computed_at", { ascending: false }).limit(1);
  if (!last?.[0]) return [];
  const { data } = await client
    .from("global_rankings")
    .select("topics(slug), keywords(slug)")
    .eq("computed_at", last[0].computed_at)
    .order("rank")
    .limit(limit);
  const slugs = (data ?? []).map((r) => {
    const t = r.topics as unknown as { slug: string } | null;
    const k = r.keywords as unknown as { slug: string } | null;
    return t?.slug ?? k?.slug ?? "";
  });
  return [...new Set(slugs.filter(Boolean))];
}

// 나라별 순위: 그 나라의 최근 목록들을 이슈 단위로 합산
// source를 주면 그 플랫폼 목록만 사용한다
export async function getCountryRanking(code: string, locale: Locale, limit: number, source?: SourceId) {
  "use cache";
  cacheRankings();
  const client = db();
  const all = [...(await latestSnapshots(client))].filter(([, s]) => s.scope === code);
  const available = [...new Set(all.map(([, s]) => s.source_id))].sort(
    (a, b) => SOURCE_IDS.indexOf(a) - SOURCE_IDS.indexOf(b),
  );
  const snaps = new Map(source ? all.filter(([, s]) => s.source_id === source) : all);
  if (!snaps.size) return { collectedAt: null, items: [] as RankItem[], available };

  const { data, error } = await client
    .from("snapshot_items")
    .select("snapshot_id, rank, keywords(id, slug, text, category, topic_id, is_sensitive)")
    .in("snapshot_id", [...snaps.keys()])
    .lte("rank", Math.max(...Object.values(SOURCES).map((s) => s.show)));
  if (error) throw new Error(`나라별 순위 조회 실패: ${error.message}`);

  const groups = new Map<string, { score: number; best: number; keyword: KeywordRow; topicId: number | null; sources: Set<SourceId> }>();
  for (const r of data ?? []) {
    const k = r.keywords as unknown as (KeywordRow & { is_sensitive: boolean }) | null;
    if (!k || k.is_sensitive) continue;
    const src = snaps.get(r.snapshot_id)!.source_id;
    const s = itemScore(src, r.rank);
    if (!s) continue;
    const key = k.topic_id ? `t${k.topic_id}` : `k${k.id}`;
    const g = groups.get(key) ?? { score: 0, best: 0, keyword: k, topicId: k.topic_id, sources: new Set<SourceId>() };
    g.score += s;
    if (s > g.best) {
      g.best = s;
      g.keyword = k;
    }
    g.sources.add(src);
    groups.set(key, g);
  }
  const top = [...groups.values()].sort((a, b) => b.score - a.score).slice(0, limit);

  const topicIds = top.map((g) => g.topicId).filter((x): x is number => !!x);
  const topics = new Map<number, TopicRow>();
  if (topicIds.length) {
    const { data: tp } = await client
      .from("topics")
      .select("id, slug, name, category, topic_localizations(locale, title, summary, tagline)")
      .in("id", topicIds);
    for (const t of (tp ?? []) as TopicRow[]) topics.set(t.id, t);
  }

  const items: RankItem[] = top.map((g, i) => {
    const t = g.topicId ? (topics.get(g.topicId) ?? null) : null;
    const loc = localize(t, locale);
    const title = loc.title || g.keyword.text;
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
      original: g.keyword.text !== title ? g.keyword.text : undefined,
    };
  });
  const collectedAt = [...snaps.values()].map((s) => s.collected_at).sort().at(-1) ?? null;
  return { collectedAt, items, available };
}

export type Appearance = { scope: string; source: SourceId; rank: number };
export type NewsItem = { title: string; publisher: string | null; url: string };

// 이슈 상세: 설명, 검색된 곳, 관련 뉴스
export async function getTopicDetail(slug: string, locale: Locale) {
  "use cache";
  cacheRankings();
  const client = db();

  let topic: TopicRow | null = null;
  let keywords: KeywordRow[] = [];
  const { data: t } = await client
    .from("topics")
    .select("id, slug, name, category, topic_localizations(locale, title, summary, tagline)")
    .eq("slug", slug)
    .maybeSingle();
  if (t) topic = t as TopicRow;
  else {
    const { data: k } = await client.from("keywords").select("id, slug, text, category, topic_id").eq("slug", slug).maybeSingle();
    if (!k) return null;
    if (k.topic_id) {
      const { data: t2 } = await client
        .from("topics")
        .select("id, slug, name, category, topic_localizations(locale, title, summary, tagline)")
        .eq("id", k.topic_id)
        .maybeSingle();
      topic = (t2 as TopicRow) ?? null;
    }
    if (!topic) keywords = [k as KeywordRow];
  }
  if (topic) {
    const { data: ks } = await client.from("keywords").select("id, slug, text, category, topic_id").eq("topic_id", topic.id).limit(200);
    keywords = (ks ?? []) as KeywordRow[];
  }
  const ids = keywords.map((k) => k.id);

  const snaps = await latestSnapshots(client);
  const appearances: Appearance[] = [];
  if (ids.length && snaps.size) {
    const { data: items } = await client
      .from("snapshot_items")
      .select("snapshot_id, rank")
      .in("keyword_id", ids)
      .in("snapshot_id", [...snaps.keys()]);
    const seen = new Set<string>();
    for (const r of (items ?? []).sort((a, b) => a.rank - b.rank)) {
      const s = snaps.get(r.snapshot_id)!;
      if (r.rank > SOURCES[s.source_id].show) continue;
      const key = `${s.source_id}|${s.scope}`;
      if (seen.has(key)) continue;
      seen.add(key);
      appearances.push({ scope: s.scope, source: s.source_id, rank: r.rank });
    }
    appearances.sort((a, b) => a.rank - b.rank || SOURCES[b.source].weight - SOURCES[a.source].weight);
  }

  const news: NewsItem[] = [];
  if (ids.length) {
    const { data: nl } = await client
      .from("news_links")
      .select("title, publisher, url, published_at")
      .in("keyword_id", ids)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(20);
    const titles = new Set<string>();
    for (const n of nl ?? []) {
      if (titles.has(n.title) || news.length >= 5) continue;
      titles.add(n.title);
      news.push({ title: n.title, publisher: n.publisher, url: n.url });
    }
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
    countryCount: new Set(appearances.map((a) => a.scope)).size,
    appearances,
    news,
    terms,
  };
}
