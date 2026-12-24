// 설명 속 숫자가 근거(뉴스 제목·백과사전 등)에 있는 숫자인지 확인한다. 하나라도 없으면 그 설명은 쓰지 않는다.
// (2026-12-24: "9440억 원"을 AI가 "9조 4400억 원"으로 옮긴 일이 있었다)
// 단위가 있는 수는 값으로 바꿔 비교한다: 9440억 = 944 billion = 9,440億
const UNITS: [RegExp, number][] = [
  [/^(?:조|兆|万亿|萬億|trillion|billones|bilhões de milhões|triliun|трлн|bn de billions)/iu, 1e12],
  [/^(?:billion|bn\b|milliarden?|mrd|milliards?|miliar|миллиард\p{L}*|млрд|miliard\p{L}*|bilh(?:ão|ões)|tỷ|mil millones)/iu, 1e9],
  [/^(?:억|億|亿)/u, 1e8],
  [/^(?:crores?\b|करोड़)/iu, 1e7],
  [/^(?:천만|千万)/u, 1e7],
  [/^(?:백만|百万|million\p{L}*|millones|milh(?:ão|ões)|juta|миллион\p{L}*|млн|milion\p{L}*|triệu|mln\b|mio\b|m\b)/iu, 1e6],
  [/^(?:lakhs?\b|लाख)/iu, 1e5],
  [/^(?:만|万|萬)/u, 1e4],
  [/^(?:천|千|thousand|тыс\p{L}*|ribu|mil\b|tausend|mille\b|nghìn|k\b)/iu, 1e3],
];
type Num = { v: number; unit: boolean };

// 글에 나온 수. 단위가 이어진 것("9조 4400억")은 더해서 하나로
export function numbersIn(text: string): Num[] {
  const out: Num[] = [];
  const s = text.normalize("NFKC");
  const re = /\d+(?:[.,]\d+)*/g;
  let prev: { end: number; unit: number } | null = null;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    const raw = m[0];
    // 1,234,567 / 1.234.567 은 자릿점, 1.5 / 1,5 는 소수
    const v = /^\d{1,3}(?:([.,])\d{3})(?:\1\d{3})*$/.test(raw) ? Number(raw.replace(/[.,]/g, "")) : Number(raw.replace(",", "."));
    if (!Number.isFinite(v)) {
      for (const p of raw.split(/[.,]/)) out.push({ v: Number(p), unit: false }); // 날짜 2026.12.24 등
      prev = null;
      continue;
    }
    const after = s.slice(m.index + raw.length);
    const gap = after.match(/^[\s-]?/)![0].length;
    let unit = 1;
    let end = m.index + raw.length;
    for (const [r, x] of UNITS) {
      const u = after.slice(gap).match(r);
      if (!u) continue;
      unit = x;
      end += gap + u[0].length;
      break;
    }
    if (prev && unit < prev.unit && unit > 1 && /^\s?$/.test(s.slice(prev.end, m.index))) out[out.length - 1].v += v * unit;
    else out.push({ v: v * unit, unit: unit > 1 });
    prev = unit > 1 ? { end, unit } : null;
  }
  return out;
}

const SMALL = 12; // "2회 우승"처럼 작은 수는 근거에 글자로 적혀 있는 일이 많다 (two-time, twice)

export function unsupportedNumber(text: string, evidence: string[], today = new Date().toISOString().slice(0, 10)): number | null {
  // 작품·행사 이름 속 숫자("6백만 달러의 사나이")는 따옴표 안에 있다
  const claims = numbersIn(text.replace(/["“”'‘’«»「」『』《》].{1,60}?["“”'‘’«»「」『』《》]/gu, " "));
  if (!claims.length) return null;
  const known = numbersIn(`${evidence.join("\n")}\n${today.replace(/-/g, " ")}`);
  const years = known.filter((k) => !k.unit && k.v >= 1850 && k.v <= 2100).map((k) => k.v);
  for (const c of claims) {
    if (!c.unit && Number.isInteger(c.v) && c.v <= SMALL) continue;
    const same = known.some((k) => (c.unit || k.unit ? Math.abs(k.v - c.v) <= 0.01 * k.v : k.v === c.v));
    // 나이는 태어난 해와 죽은 해(올해)의 차이로 쓸 수 있다
    const age = !c.unit && c.v <= 120 && years.some((a) => years.some((b) => b - a === c.v || b - a - 1 === c.v));
    if (!same && !age) return c.v;
  }
  return null;
}
