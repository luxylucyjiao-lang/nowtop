// 전 세계 종합 순위 계산: 소스·지역별 "가장 최근 목록"을 모아 점수를 합산한다.
// AI가 같은 이슈(topic)로 묶은 키워드는 하나로 합쳐 계산한다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { LIMITS } from "../config/limits";
import { SOURCES, type SourceId } from "../config/sources";
import { scopeMaxScores, worldScore } from "../lib/scoring";

export type Snap = { id: number; source_id: SourceId; scope: string; collected_at: string };
export type LatestItem = {
  snapshot_id: number;
  rank: number;
  keyword_id: number;
  raw_title: string;
  extra: Record<string, unknown>;
  keywords: { text: string; is_sensitive: boolean; topic_id: number | null; ai_status: string; ai_attempts: number } | null;
};

const PAGE = 1000;

// 소스·지역별 가장 최근 목록. 그 소스가 수집에 실패해도 잠시 동안은 마지막 목록을 그대로 쓴다
// (1시간 소스는 6시간, 하루 소스인 위키백과는 3일 이내)
export async function latestSnapshots(db: SupabaseClient): Promise<Map<number, Snap>> {
  const latest = new Map<string, Snap>();
  // 소스마다 따로, 페이지를 나눠 읽는다 (한 번에 1000행까지만 오므로)
  for (const [id, src] of Object.entries(SOURCES) as [SourceId, (typeof SOURCES)[SourceId]][]) {
    if (!src.enabled) continue;
    const maxAgeH = src.intervalHours >= 24 ? 72 : Math.max(6, src.intervalHours * 5);
    const since = new Date(Date.now() - maxAgeH * 3600e3).toISOString();
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("snapshots")
        .select("id, source_id, scope, collected_at")
        .eq("source_id", id)
        .gte("collected_at", since)
        .order("collected_at", { ascending: false })
        .range(from, from + PAGE - 1);
      if (error) throw new Error(`최근 목록 조회 실패: ${error.message}`);
      for (const s of (data ?? []) as Snap[]) {
        const key = `${s.source_id}|${s.scope}`;
        if (!latest.has(key)) latest.set(key, s);
      }
      if (!data || data.length < PAGE) break;
    }
  }
  return new Map([...latest.values()].map((s) => [s.id, s]));
}

// 최근 목록의 화면 표시 범위(소스별 show) 안에 있는 항목들
export async function latestShownItems(db: SupabaseClient, snaps: Map<number, Snap>): Promise<LatestItem[]> {
  if (!snaps.size) return [];
  const maxShow = Math.max(...Object.values(SOURCES).map((s) => s.show));
  const rows: LatestItem[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("snapshot_items")
      .select("snapshot_id, rank, keyword_id, raw_title, extra, keywords(text, is_sensitive, topic_id, ai_status, ai_attempts)")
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

export async function computeGlobalRanking(db: SupabaseClient): Promise<number> {
  const snaps = await latestSnapshots(db);
  const rows = await latestShownItems(db, snaps);
  if (!rows.length) return 0;

  type Agg = { score: number; scopes: Set<string>; sources: Set<string>; topicId: number | null; best: { kw: number; s: number } };
  const agg = new Map<string, Agg>();
  const max = scopeMaxScores(snaps.values());
  for (const r of rows) {
    if (r.keywords?.is_sensitive) continue;
    const snap = snaps.get(r.snapshot_id)!;
    const s = worldScore(snap.source_id, r.rank, snap.scope, max);
    if (s <= 0) continue;
    const topicId = r.keywords?.topic_id ?? null;
    const key = topicId ? `t${topicId}` : `k${r.keyword_id}`;
    const a = agg.get(key) ?? { score: 0, scopes: new Set(), sources: new Set(), topicId, best: { kw: r.keyword_id, s: 0 } };
    a.score += s;
    a.scopes.add(snap.scope);
    a.sources.add(snap.source_id);
    if (s > a.best.s) a.best = { kw: r.keyword_id, s };
    agg.set(key, a);
  }

  const computedAt = new Date().toISOString();
  const ranked = [...agg.values()]
    .sort((x, y) => y.score - x.score || y.scopes.size - x.scopes.size)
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
