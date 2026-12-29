// 주간 정리 규칙: npx tsx scripts/weekly.test.mts
import assert from "node:assert/strict";
import * as a0 from "../collector/weekly";
import * as b0 from "../lib/weekly";
const { sumWeek, choose, isList, stale, missing } = ((a0 as { default?: typeof a0 }).default ?? a0) as typeof a0;
const { lastWeek } = ((b0 as { default?: typeof b0 }).default ?? b0) as typeof b0;
assert.equal(lastWeek(Date.parse("2026-12-28T00:20:00Z")), "2026-12-21");
assert.equal(lastWeek(Date.parse("2026-12-27T23:59:00Z")), "2026-12-14");
assert.equal(lastWeek(Date.parse("2027-01-03T12:00:00Z")), "2026-12-21");
// 6시간에 하나로 줄어든 기록도 매시간 기록과 같은 합계가 나온다
const row = (h: number, topic_id: number, score = 2) => ({ computed_at: new Date(Date.parse("2026-12-21T00:00:00Z") + h * 3600e3).toISOString(), topic_id, score, country_count: 5 });
const full = sumWeek(Array.from({ length: 168 }, (_, h) => row(h, 1)), "2026-12-21")[0];
const thin = sumWeek([...Array.from({ length: 4 }, (_, i) => row(i * 6, 1)), ...Array.from({ length: 144 }, (_, i) => row(24 + i, 1))], "2026-12-21")[0];
assert.deepEqual([full.hours, full.score], [168, 336]);
assert.deepEqual([thin.hours, thin.score], [168, 336]);
assert.equal(sumWeek([row(166, 1), row(167, 1), row(167, 1, 9)], "2026-12-21")[0].score, 11, "같은 시각의 두 줄은 큰 것 하나");
const c = (id: number, category: string, en: string, tagline: string, summary = "") => ({ id, score: 100 - id, hours: 5, countries: 9, slug: `s${id}`, category, loc: { en: { title: en, tagline, summary }, ko: { title: en, tagline, summary } } });
const r = choose([
  c(1, "entertainment", "Clint Eastwood", "Dies at 96"),
  c(2, "entertainment", "TV series", ""),
  c(3, "entertainment", "Unforgiven", "1992 western", "A film directed by Clint Eastwood."),
  c(4, "politics-society", "Donald Trump", "Orders strikes"),
  c(5, "politics-society", "Cuba", "Hit by strikes", "Donald Trump ordered strikes on Cuba."),
  c(6, "sports", "A vs B", "", "A match."),
  c(7, "sports", "C vs D", ""),
]);
assert.deepEqual(r.issues.map((i) => i.id), [1, 4, 5]);
assert.deepEqual(r.issues[0].under.map((u) => u.id), [3]);
assert.deepEqual(r.sports.map((i) => i.id), [6]);
assert.ok(isList("Deaths in 2026") && !isList("Death Stranding"));
assert.ok(stale("경기 예정") && stale("Upcoming final") && !stale("48시간 휴전 종료"));
assert.equal(missing(r.issues[0]).length, 7);
console.log("주간 정리 규칙 통과");
