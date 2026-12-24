// AI가 문구·번역을 만들 이슈 고르기. 무료 하루 한도(Gemini 가벼운 모델마다 500번)를 넘지 않게,
// 여러 곳에서 보이는 이슈에만 쓴다 (2026-12-24: 매일 오전에 한도가 바닥나 새 검색어가 이름 없이 남았다).
// - wide: 종합 순위에 있거나 두 목록 이상에 뜬 이슈 (검색엔진에 내는 기준과 같다, lib/data.ts indexable)
// - rest: 한 나라의 위키백과·유튜브에만 뜬 이슈 (뉴스가 함께 오지 않아 짧은 문구가 필요하다). 번역은 하지 않는다
// 한 나라의 구글 트렌드에만 뜬 이슈는 어디에도 넣지 않는다: 실제 뉴스 제목을 보여 준다 (lib/headline.ts)
import type { SupabaseClient } from "@supabase/supabase-js";
import { latestShownItems, latestSnapshots } from "../ranking";

export async function topicReach(db: SupabaseClient): Promise<{ wide: number[]; rest: number[] }> {
  const wide = new Set<number>();
  const { data: last, error } = await db.from("global_rankings").select("computed_at").order("computed_at", { ascending: false }).limit(1);
  if (error) throw new Error(`종합 순위 조회 실패: ${error.message}`);
  if (last?.[0]) {
    const { data: gr } = await db.from("global_rankings").select("topic_id").eq("computed_at", last[0].computed_at).not("topic_id", "is", null).order("rank");
    for (const r of gr ?? []) wide.add(r.topic_id);
  }
  const snaps = await latestSnapshots(db);
  const lists = new Map<number, Set<number>>();
  for (const r of await latestShownItems(db, snaps)) {
    const t = r.keywords?.topic_id;
    if (t && !r.keywords!.is_sensitive) (lists.get(t) ?? lists.set(t, new Set()).get(t)!).add(r.snapshot_id);
  }
  // 많은 목록에 뜬 것부터
  for (const [t, l] of [...lists].sort((a, b) => b[1].size - a[1].size)) if (l.size >= 2) wide.add(t);
  const rest = [...lists].filter(([t, l]) => !wide.has(t) && snaps.get([...l][0])?.source_id !== "google-trends").map(([t]) => t);
  return { wide: [...wide], rest };
}
