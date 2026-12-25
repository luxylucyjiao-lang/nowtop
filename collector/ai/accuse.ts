// 수사·재판·의혹 같은 문구가 엉뚱한 사람을 가리키지 않는지 확인한다.
// (2026-12-25: 고인의 사망과 관련해 병원 의료진을 수사하는데, 고인 이름 옆에 "경찰 수사 진행"이라고 썼다)
// 이런 말이 든 문구만 따로 한 번 더 묻고, 이름과 함께 읽어서 오해할 수 있으면 쓰지 않는다.
import { callJson } from "./providers";

const KO = /수사|체포|기소|재판|혐의|의혹|구속|구형|선고|징역|유죄|피의|입건|압수수색|고소|고발|소송|사기|횡령|성폭|성추행|폭행|살인|살해|마약|음주운전|탄핵|징계|스캔들|논란|불륜/u;
const EN = /\b(investigat\w*|arrest\w*|charged|indict\w*|trial|alleg\w*|accus\w*|convict\w*|sentenc\w*|guilty|prison|jail\w*|lawsuits?|sued|sues|fraud|assault\w*|murder\w*|homicide|abuse\w*|probe\w*|scandals?|suspect\w*|detain\w*|impeach\w*|controvers\w*|raid(ed|s)?|cheating)\b/i;
export const accuses = (tagline: string) => KO.test(tagline) || EN.test(tagline);

const CHECK = `Each item has a "name", a short "phrase" shown right next to it on a website, and "facts". Answer these questions separately for every item; do not judge the phrase as a whole.
"target": who, according to the facts, is suspected, investigated, arrested, sued, tried, punished or criticized ("" if the facts do not say).
"nameIsTarget": true if name is that target itself, or one of the targets.
"nameIsEvent": true if name is a case, trial, law, film, show or event, not a person or organization.
"nameActs": true if name itself won, appealed, sued, punished or complained, and the phrase says that action.
"word": the exact word copied from the phrase that stands for the target when it is somebody other than name (staff, driver, clubs, companies, suspects, husband, a man...), or "" if the phrase has no such word.
"overstated": true only if the facts call it merely alleged or denied but the phrase says it was done, without a word like alleged, suspected, accused, sued, arrested, charged, 혐의, 의혹, 피소, 체포.
Example: name "Mr. A", phrase "Hospital staff probed over death", facts "police investigate hospital staff over the death of Mr. A" → {"target":"hospital staff","nameIsTarget":false,"nameIsEvent":false,"nameActs":false,"word":"Hospital staff","overstated":false}. With the phrase "Police investigation" → "word":"".
Return JSON {"items":[{"id":1,"target":"","nameIsTarget":false,"nameIsEvent":false,"nameActs":false,"word":"","overstated":false}]} with every id.`;

type Answer = { target?: unknown; nameIsTarget?: unknown; nameIsEvent?: unknown; nameActs?: unknown; word?: unknown; overstated?: unknown };
// 대상을 가리키는 말이 아닌 것: 수사하는 쪽, 죄명·사건 이름
const NOT_TARGET = /^(경찰|검찰|법원|당국|police|prosecutors?|court|authorities)$|(혐의|의혹|사건|재판|수사|소송|논란)$/i;
// 이름 자신이 대상이거나, 문구에 다른 대상이 실제로 적혀 있을 때만 쓴다
export function claimOk(phrase: string, a: Answer): boolean {
  const word = typeof a.word === "string" ? a.word.trim() : "";
  const named = word.length > 1 && !NOT_TARGET.test(word) && phrase.toLowerCase().includes(word.toLowerCase());
  return a.overstated !== true && (a.nameIsTarget === true || a.nameIsEvent === true || a.nameActs === true || named);
}

export type Claim = { name: string; phrase: string; facts: string[] };

// 답이 없거나 실패하면 null: 이번에는 저장하지 않고 다음 수집 때 다시 만든다
export async function checkClaims(claims: Claim[], until: number): Promise<(boolean | null)[]> {
  if (!claims.length) return [];
  try {
    const items = claims.map((c, i) => ({ id: i + 1, name: c.name, phrase: c.phrase, facts: c.facts.map((f) => f.slice(0, 300)) }));
    const res = JSON.parse((await callJson(CHECK, JSON.stringify({ items }), until)).text) as { items?: (Answer & { id: unknown })[] };
    const got = new Map((res.items ?? []).map((o) => [Number(o.id), o]));
    return claims.map((c, i) => (got.has(i + 1) ? claimOk(c.phrase, got.get(i + 1)!) : null));
  } catch (e) {
    console.log(`  수사·의혹 문구 확인 실패: ${e instanceof Error ? e.message.slice(0, 160) : e}`);
    return claims.map(() => null);
  }
}
