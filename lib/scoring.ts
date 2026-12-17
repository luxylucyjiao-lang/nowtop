// 공통 점수: 원래 수치는 비교하지 않고 "목록 안의 순위"만 사용한다.
// 소스마다 목록 길이가 달라도 공평하도록, 반영하는 길이를 기준으로 쓴다.
import { SOURCES, type SourceId } from "../config/sources";

// 목록 하나에서의 점수. 1위 쪽에 점수를 몰아준다 (기본은 제곱 곡선):
// 10위까지 보는 목록이면 1위 1.0, 2위 0.81, 3위 0.64, 5위 0.36, 10위 0.01 (× 출처 가중치)
// 그래서 한 나라의 1~2위 대형 이슈가 여러 나라 중간쯤에 늘 있는 키워드에 밀리지 않는다.
function listScore(sourceId: SourceId, rank: number, length: number, power: number): number {
  if (rank > length) return 0;
  return Math.pow(1 - (rank - 1) / length, power) * SOURCES[sourceId].weight;
}

// 나라 페이지용: 화면에 보이는 순위(show)까지 모두 반영
export function itemScore(sourceId: SourceId, rank: number): number {
  return listScore(sourceId, rank, SOURCES[sourceId].show, 2);
}

// 세계 순위 곡선. 카테고리 페이지는 후보가 적어 한 나라 1위가 너무 쉽게 오르므로 조금 완만하게 둔다
export const WORLD_POWER = 2;
export const CATEGORY_POWER = 1.5;

// 세계 순위용 목록 점수 = 순위 점수(worldTop까지만) × 출처 가중치.
// 한 이슈가 한 나라에서 받는 점수는 출처를 다 더해도 최대 COUNTRY_CAP(1점) (collector/ranking.ts worldAggregate)
export const COUNTRY_CAP = 1;
export function worldScore(sourceId: SourceId, rank: number, power = WORLD_POWER): number {
  return listScore(sourceId, rank, SOURCES[sourceId].worldTop, power);
}
