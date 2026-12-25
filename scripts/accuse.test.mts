// 수사·의혹 문구 검사: npx tsx scripts/accuse.test.mts
import assert from "node:assert/strict";
import * as m0 from "../collector/ai/accuse";
const { accuses, claimOk } = ((m0 as { default?: typeof m0 }).default ?? m0) as typeof m0;
for (const x of ["경찰 수사 진행", "Police investigation", "DUI arrest", "운전기사 실형 선고 의혹"]) assert.ok(accuses(x), x);
for (const x of ["96세로 별세", "Cold weather warning issued", "티저 예고편 공개", "Industrial strike"]) assert.ok(!accuses(x), x);
assert.ok(!claimOk("경찰 수사 진행", { word: "" }));
assert.ok(!claimOk("경찰 수사 진행", { word: "경찰" }));
assert.ok(!claimOk("스토킹 혐의 재판", { word: "스토킹 혐의" }));
assert.ok(!claimOk("경찰 수사 진행", { word: "의료진" }), "문구에 없는 말");
assert.ok(claimOk("사망 관련 의료진 수사", { word: "의료진" }));
assert.ok(claimOk("음주운전 체포", { nameIsTarget: true }));
assert.ok(!claimOk("사기 범행", { nameIsTarget: true, overstated: true }));
console.log("수사·의혹 문구 검사 통과");
