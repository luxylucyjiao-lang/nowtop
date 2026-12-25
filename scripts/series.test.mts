// 시리즈 규칙과 이름 구분 검사: npx tsx scripts/series.test.mts
import assert from "node:assert/strict";
import * as n0 from "../collector/normalize";
import * as s0 from "../collector/ai/series";
import * as m0 from "../collector/ai/merge";
const un = <T,>(m: T) => (m as { default?: T }).default ?? m;
const { toSlug } = un(n0), { inSeries } = un(s0), { normName } = un(m0);
assert.equal(toSlug(".xxx"), "dot-xxx");
assert.equal(toSlug("XXX"), "xxx");
assert.equal(toSlug("...Baby One More Time"), "baby-one-more-time");
assert.equal(toSlug("GPT-2.2"), "gpt-2.2");
assert.notEqual(normName(".xxx"), normName("XXX"));
const t = (name: string, ko?: string) => ({ name, topic_localizations: ko ? [{ locale: "ko", title: ko }] : [] });
for (const [a, b] of [["Avengers: Endgame", "Avengers"], ["Lord of the Rings: The Hunt for Gollum", "The Lord of the Rings"], ["XXX: State of the Union", "XXX (film series)"], ["PlayStation 5 Pro", "PlayStation"]]) assert.ok(inSeries(t(a), t(b)), a);
assert.ok(inSeries(t("Dune: Part Two", "듄: 파트 2"), t("Dune", "듄")));
for (const [a, b] of [["James Marsden", "Avengers"], ["BBC Radio 4", "Dune"], ["HBO", "Harry Potter"], ["XXX: State of the Union", ".xxx"], ["Signalling", "Signal"]]) assert.ok(!inSeries(t(a), t(b)), a);
console.log("시리즈 규칙 통과");
