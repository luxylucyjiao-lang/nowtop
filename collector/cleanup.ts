// 오래된 기록 정리 (무료 저장 공간 500MB 안에서 운영하기 위해)
//  - 최근 8일: 1시간 단위 기록을 모두 보관 (순위 변화·유지 시간 계산, D안의 "오늘 vs 지난 7일 평균" 비교용)
//  - 8일 이후: 소스·지역마다 6시간 칸(0~5시, 6~11시 …)당 가장 이른 목록 1개만 남김 (날짜별 기록용)
//  - 종합 순위도 같은 규칙. 수집 기록(collection_runs)은 30일 지나면 삭제
import type { SupabaseClient } from "@supabase/supabase-js";

const KEEP_ALL_DAYS = 8;
const RUN_LOG_DAYS = 30;
const PAGE = 1000;

const bucket = (iso: string) => Math.floor(new Date(iso).getTime() / (6 * 3600e3));

async function deleteIds(db: SupabaseClient, table: string, column: string, values: (number | string)[]) {
  for (let i = 0; i < values.length; i += 200) {
    const { error } = await db.from(table).delete().in(column, values.slice(i, i + 200));
    if (error) throw new Error(`${table} 정리 실패: ${error.message}`);
  }
}

export async function cleanupOldData(db: SupabaseClient): Promise<{ snapshots: number; rankings: number; runs: number }> {
  const cutoff = new Date(Date.now() - KEEP_ALL_DAYS * 86400e3).toISOString();

  // 1) 목록: 8일 넘은 것 중 6시간 칸마다 첫 목록만 남김 (항목은 연결 삭제로 함께 지워짐)
  const old: { id: number; source_id: string; scope: string; collected_at: string }[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("snapshots")
      .select("id, source_id, scope, collected_at")
      .lt("collected_at", cutoff)
      .order("collected_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`목록 조회 실패: ${error.message}`);
    old.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  const kept = new Set<string>();
  const dropSnaps: number[] = [];
  for (const s of old) {
    const key = `${s.source_id}|${s.scope}|${bucket(s.collected_at)}`;
    if (kept.has(key)) dropSnaps.push(s.id);
    else kept.add(key);
  }
  await deleteIds(db, "snapshots", "id", dropSnaps);

  // 2) 종합 순위: 같은 규칙 (계산 시각 단위)
  const times = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("global_rankings")
      .select("computed_at")
      .lt("computed_at", cutoff)
      .eq("rank", 1)
      .order("computed_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`종합 순위 조회 실패: ${error.message}`);
    for (const r of data ?? []) times.add(r.computed_at);
    if (!data || data.length < PAGE) break;
  }
  const keptB = new Set<number>();
  const dropTimes: string[] = [];
  for (const t of [...times].sort()) {
    const b = bucket(t);
    if (keptB.has(b)) dropTimes.push(t);
    else keptB.add(b);
  }
  await deleteIds(db, "global_rankings", "computed_at", dropTimes);

  // 3) 수집 기록
  const runCutoff = new Date(Date.now() - RUN_LOG_DAYS * 86400e3).toISOString();
  const { count, error } = await db.from("collection_runs").delete({ count: "exact" }).lt("started_at", runCutoff);
  if (error) throw new Error(`수집 기록 정리 실패: ${error.message}`);

  return { snapshots: dropSnaps.length, rankings: dropTimes.length, runs: count ?? 0 };
}
