// "별세" 문구가 정말 그 사람의 이야기인지 확인한다. 가족의 소식으로 함께 뜬 사람에게 붙는 일이 있었다
// (2026-12-24: 아버지 클린트 이스트우드의 별세로 뜬 아들 스콧에게 "별세"). 확실하지 않으면 쓰지 않는다.
const DEATH = { ko: /별세|타계|향년|^사망$|(으로|로) 사망$/u, en: /^(dies|died|dead|passes away|death)\b/i };
const FAMILY = /남편|아내|부인|배우자|아들|딸|아버지|어머니|부친|모친|부모|형제|자매|남동생|여동생|손자|손녀|\b(husband|wife|spouse|son|daughter|father|mother|brother|sister|widow|widower|partner|grandson|granddaughter)\b/iu;
const flat = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export const saysDeath = (tagline: string) => DEATH.ko.test(tagline) || DEATH.en.test(tagline);

// 설명이 그 사람의 이름을 말하고, 가족 이야기가 섞여 있지 않을 때만 맞다고 본다
export const deathIsOwn = (title: string, summary: string) => !!flat(title) && flat(summary).includes(flat(title)) && !FAMILY.test(summary);
