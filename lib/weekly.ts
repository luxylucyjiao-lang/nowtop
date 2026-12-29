// 주간 정리의 모양과 날짜 계산 (수집기와 화면이 함께 쓴다)
import type { Locale } from "../config/limits";

export type WeekLoc = { title: string; tagline: string };
export type WeekTopic = { id: number; slug: string | null; loc: Partial<Record<Locale, WeekLoc>> }; // slug null: 이슈가 다른 것에 합쳐져 페이지가 없다
export type WeekItem = WeekTopic & {
  category: string | null;
  countries: number; // 가장 많을 때 뜬 나라 수
  hours: number; // 세계 순위에 머문 시간
  under: WeekTopic[]; // 이 이슈 때문에 함께 뜬 것
};
export type Week = { week: string; issues: WeekItem[]; sports: WeekItem[] };

const DAY = 86400e3;
export const weekStart = (week: string) => Date.parse(`${week}T00:00:00Z`);
export const weekEnd = (week: string) => weekStart(week) + 7 * DAY;
// 지금 막 끝난 주의 월요일 (UTC)
export function lastWeek(now: number): string {
  const today = Math.floor(now / DAY) * DAY;
  const sinceMonday = (new Date(today).getUTCDay() + 6) % 7;
  return new Date(today - (sinceMonday + 7) * DAY).toISOString().slice(0, 10);
}
// 순위에서 내려간 이슈의 페이지는 30일 뒤 사라진다. 그 전에 링크를 뗀다
export const LINK_DAYS = 24;
