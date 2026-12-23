// 가벼운 나라(config/countries.ts 의 lite)에서만 뜬 이슈는 처음에 이름·설명 없이 묶기만 한다.
// 그런 이슈가 전 세계 목록(검색 순위·트렌드 콘텐츠·카테고리)에 오르면, 그때 대표 키워드 하나로 이름·설명을 만든다.
// 이후 짧은 문구·번역은 다른 이슈처럼 tagline.ts·translate.ts가 붙인다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { latestShownItems, latestSnapshots, rowsOfKind, sortWorld, withSeries, worldAggregate } from "../ranking";
import { processPendingKeywords } from "./process";

const MAX_PER_RUN = 40;

export async function promoteLiteTopics(db: SupabaseClient): Promise<{ promoted: number; done: number; models?: string }> {
  const snaps = await latestSnapshots(db);
  const rows = await withSeries(db, await latestShownItems(db, snaps));
  const best = new Map<number, number>(); // 이슈 → 대표 키워드
  for (const kind of ["search", "trend"] as const)
    for (const a of sortWorld(worldAggregate(rowsOfKind(rows, snaps, kind), snaps).values()))
      if (a.topicId && !best.has(a.topicId)) best.set(a.topicId, a.best.kw);
  if (!best.size) return { promoted: 0, done: 0 };

  const ids = [...best.keys()];
  const named = new Set<number>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("topic_localizations").select("topic_id").eq("locale", "en").in("topic_id", ids.slice(i, i + 200));
    if (error) throw new Error(`이름 확인 실패: ${error.message}`);
    for (const r of data ?? []) named.add(r.topic_id);
  }
  const kws = ids.filter((id) => !named.has(id)).slice(0, MAX_PER_RUN).map((id) => best.get(id)!);
  if (!kws.length) return { promoted: 0, done: 0 };

  const { error } = await db.from("keywords").update({ ai_status: "pending", ai_attempts: 0 }).in("id", kws);
  if (error) throw new Error(`다시 처리 표시 실패: ${error.message}`);
  // 이미 확인한 이름(label.ts)이 설명을 만들면서 바뀌지 않게 지금 이름을 알려 준다
  const { data: ts, error: e2 } = await db.from("topics").select("id, name").in("id", ids.filter((id) => kws.includes(best.get(id)!)));
  if (e2) throw new Error(`이름 조회 실패: ${e2.message}`);
  const current = new Map((ts ?? []).map((t) => [best.get(t.id)!, t.name as string]));
  const r = await processPendingKeywords(db, { only: kws, full: true, current });
  return { promoted: kws.length, done: r.done, models: r.models };
}
