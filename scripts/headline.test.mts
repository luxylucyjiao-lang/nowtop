import assert from "node:assert/strict";
import { mentions, ownHeadline, tidy } from "../lib/headline";
assert.ok(mentions("스페이스X, 내년 엔비디아칩 구매", "스페이스x"));
assert.ok(mentions("대법, 최태원 재산분할 확정", "최태원"));
assert.ok(!mentions("국민연금 자동지급", "국민연금공단"));
assert.ok(mentions("Présidentielle: Édouard Philippe en tête", "edouard philippe"));
assert.ok(!mentions("The best cars of the year", "car")); // 낱말이 정확히 같을 때만
assert.ok(!mentions("Anything", "!!"));
const now = "2026-12-24T04:00:00Z";
const n = (title: string, at: string | null, publisher: string | null = "A") => ({ title, publisher, published_at: at, first_seen_at: "2026-12-24T00:00:00Z" });
assert.equal(ownHeadline([n("old Lakers win", "2026-12-01T00:00:00Z")], ["lakers"], now), undefined);
assert.equal(ownHeadline([n("Lakers lose", "2026-12-23T00:00:00Z"), n("Lakers win", "2026-12-24T00:00:00Z")], ["lakers"], now)?.title, "Lakers win");
assert.equal(ownHeadline([n("Licensable picture: Lakers", "2026-12-24T00:00:00Z")], ["lakers"], now), undefined);
assert.deepEqual(tidy({ title: "배현진 승소 - 조선일보", publisher: "조선일보" }), { title: "배현진 승소", publisher: "조선일보" });
console.log("뉴스 제목 고르기 통과");
