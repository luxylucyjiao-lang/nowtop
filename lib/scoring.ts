// 공통 점수: 원래 수치는 비교하지 않고 "목록 안의 순위"만 사용한다.
// 소스마다 목록 길이가 달라도 공평하도록, 소스의 표시 개수(show)를 기준 길이로 쓴다.
import { SOURCES, type SourceId } from "../config/sources";

export function itemScore(sourceId: SourceId, rank: number): number {
  const { show, weight } = SOURCES[sourceId];
  if (rank > show) return 0;
  return (1 - (rank - 1) / show) * weight;
}
