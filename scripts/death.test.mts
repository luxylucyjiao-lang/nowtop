import assert from "node:assert/strict";
import { deathIsOwn as own, saysDeath as says } from "../collector/ai/death";
assert.ok(says("별세") && says("96세로 별세") && says("Dies") && says("Dies at 87"));
assert.ok(!says("폭발로 2명 사망") && !says("주치의 징역형 선고") && !says("List of deaths in December 2026"));
assert.ok(!own("스콧 이스트우드", "미국 배우이자 감독 클린트 이스트우드가 96세로 별세했습니다."));
assert.ok(own("클린트 이스트우드", "전설적인 배우이자 감독인 클린트 이스트우드가 96세로 별세했습니다."));
assert.ok(!own("장지아쉬안", "배우 장지아쉬안의 50세 영화 제작자 남편이 세상을 떠났습니다."));
assert.ok(own("Geneviève Bujold", "Genevieve Bujold, the Canadian actress, has died at 84."));
console.log("별세 문구 확인 통과");
