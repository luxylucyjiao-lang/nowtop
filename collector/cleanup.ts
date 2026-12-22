// 오래된 기록 정리 (무료 저장 공간 500MB 안에서 운영하기 위해)
//  - 최근 8일: 1시간 단위 기록을 모두 보관 (순위 변화·유지 시간 계산, D안의 "오늘 vs 지난 7일 평균" 비교용)
//  - 8일 이후: 소스·지역마다 6시간 칸(0~5시, 6~11시 …)당 가장 이른 목록 1개만 남김 (날짜별 기록용)
//  - 종합 순위도 같은 규칙. 수집 기록(collection_runs)은 30일 지나면 삭제
//  - 뉴스 링크: 7일 지나면 삭제. 지금 목록에 있는 검색어의 것은 남긴다 (하루 약 2만 개씩 늘어 저장 공간의 큰 몫을 차지했다)
//  - 유튜브: YouTube API 정책상 받은 데이터(영상 제목·조회수·링크 등)는 30일까지만 보관할 수 있다.
//    30일 지난 유튜브 목록은 순위 숫자만 남기고 그 내용을 지운다 (이슈 이름·설명은 우리가 쓴 글이라 남는다)
import type { SupabaseClient } from "@supabase/supabase-js";
import { YOUTUBE_SOURCES } from "../config/sources";

const KEEP_ALL_DAYS = 8;
const RUN_LOG_DAYS = 30;
const YOUTUBE_DAYS = 30;
const NEWS_DAYS = 7;
const PAGE = 1000;

const bucket = (iso: string) => Math.floor(new Date(iso).getTime() / (6 * 3600e3));

async function deleteIds(db: SupabaseClient, table: string, column: string, values: (number | string)[]) {
  for (let i = 0; i < values.length; i += 200) {
    const { error } = await db.from(table).delete().in(column, values.slice(i, i + 200));
    if (error) throw new Error(`${table} 정리 실패: ${error.message}`);
  }
}

export async function cleanupOldData(
  db: SupabaseClient,
): Promise<{ snapshots: number; rankings: number; runs: number; youtubeItems: number; youtubeKeywords: number }> {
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

  const yt = await expireYoutubeData(db);
  return { snapshots: dropSnaps.length, rankings: dropTimes.length, runs: count ?? 0, youtubeItems: yt.items, youtubeKeywords: yt.keywords };
}

// 오래된 뉴스 링크 지우기. keep: 지금 목록에 있는 검색어 (화면과 AI 설명이 이 뉴스를 쓴다)
export async function cleanupNews(db: SupabaseClient, keep: Set<number>): Promise<number> {
  if (keep.size < 500) return 0; // 목록을 제대로 읽지 못한 것이면 아무것도 지우지 않는다
  const cutoff = new Date(Date.now() - NEWS_DAYS * 86400e3).toISOString();
  const drop: number[] = [];
  for (let last = 0; ; ) {
    const { data, error } = await db.from("news_links").select("id, keyword_id").lt("first_seen_at", cutoff).gt("id", last).order("id").limit(PAGE);
    if (error) throw new Error(`뉴스 조회 실패: ${error.message}`);
    for (const n of data ?? []) if (!keep.has(n.keyword_id)) drop.push(n.id);
    if (!data || data.length < PAGE) break;
    last = data[data.length - 1].id;
  }
  await deleteIds(db, "news_links", "id", drop);
  return drop.length;
}

// 30일 지난 유튜브 데이터 지우기
//  1) 목록 항목: 순위와 이슈 연결(keyword_id)만 남기고 영상 제목·조회수·링크·기타 정보를 비운다
//  2) 검색어: 유튜브에서만, 그리고 30일 전에만 나온 것은 영상 제목인 검색어 글자를 지운다
//     (주소용 slug도 영상 제목에서 만든 것이라 함께 바꾼다. 같은 영상이 다시 뜨면 새 검색어로 다시 정리된다)
export async function expireYoutubeData(db: SupabaseClient): Promise<{ items: number; keywords: number }> {
  const cutoff = new Date(Date.now() - YOUTUBE_DAYS * 86400e3).toISOString();
  const snapIds: number[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("snapshots")
      .select("id")
      .in("source_id", YOUTUBE_SOURCES)
      .lt("collected_at", cutoff)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`유튜브 목록 조회 실패: ${error.message}`);
    snapIds.push(...(data ?? []).map((s) => s.id));
    if (!data || data.length < PAGE) break;
  }

  let items = 0;
  const kwIds = new Set<number>();
  for (let i = 0; i < snapIds.length; i += 50) {
    const chunk = snapIds.slice(i, i + 50);
    // 아직 내용이 남아 있는 항목만 (한 번 비운 것은 다시 건드리지 않음)
    const { data, error } = await db
      .from("snapshot_items")
      .update({ raw_title: "", traffic: null, url: null, extra: {} })
      .in("snapshot_id", chunk)
      .neq("raw_title", "")
      .select("keyword_id");
    if (error) throw new Error(`유튜브 항목 정리 실패: ${error.message}`);
    items += data?.length ?? 0;
    for (const r of data ?? []) kwIds.add(r.keyword_id);
  }

  // 이번에 비운 항목의 검색어 중, 다른 곳(최근 30일 유튜브 또는 다른 출처)에 나온 적이 없는 것
  const expired: number[] = [];
  const ids = [...kwIds];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const alive = new Set<number>();
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("snapshot_items")
        .select("keyword_id, snapshots!inner(source_id, collected_at)")
        .in("keyword_id", chunk)
        .or(`source_id.not.in.(${YOUTUBE_SOURCES.join(",")}),collected_at.gte.${cutoff}`, { referencedTable: "snapshots" })
        .range(from, from + PAGE - 1);
      if (error) throw new Error(`유튜브 검색어 확인 실패: ${error.message}`);
      for (const r of data ?? []) alive.add(r.keyword_id);
      if (!data || data.length < PAGE) break;
    }
    expired.push(...chunk.filter((id) => !alive.has(id)));
  }
  let keywords = 0;
  for (const id of expired) {
    const { error } = await db.from("keywords").update({ text: "", slug: `expired-yt-${id}` }).eq("id", id);
    if (error) throw new Error(`유튜브 검색어 정리 실패: ${error.message}`);
    keywords++;
  }
  // 영상 제목을 옮긴 검색어 번역도 지운다 (이슈 이름·설명은 topic_localizations에 따로 있음)
  for (let i = 0; i < expired.length; i += 200) {
    const { error } = await db.from("keyword_localizations").delete().in("keyword_id", expired.slice(i, i + 200));
    if (error) throw new Error(`유튜브 검색어 번역 정리 실패: ${error.message}`);
  }
  return { items, keywords };
}