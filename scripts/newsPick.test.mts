// 신문사 이름 검색에 그 신문사 기사가 붙지 않는지: npx tsx scripts/newsPick.test.mts
import assert from "node:assert/strict";
import * as m0 from "../collector/ai/newsPick";
const { byOutlet } = ((m0 as { default?: typeof m0 }).default ?? m0) as typeof m0;
for (const [t, p] of [["expressen", "Expressen"], ["il giornale di vicenza", "Il Giornale di Vicenza"]]) assert.ok(byOutlet([t], p), t);
assert.ok(byOutlet(["weszlo.com"], "weszlo.com"));
for (const [t, p] of [["두산 베어스", "조선일보"], ["apple", "BBC"], ["musetti", null]] as const) assert.ok(!byOutlet([t], p), t);
console.log("신문사 이름 검사 통과");
