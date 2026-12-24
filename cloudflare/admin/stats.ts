// Cloudflare Web Analytics 기록 읽기 (GraphQL). 쿠키 없이 센 합계라서 개인 정보는 없다.
// 긴 기간을 한 번에 물으면 어림수(10 단위)로 답하고 드문 유입은 빠지므로, 12시간씩 나눠 묻고 더한다 (2026-12-24 실측).
// 모든 표를 같은 답에서 계산하므로 합계가 서로 어긋나지 않는다.
const HOST = "nowtop.day";
const DAY = 86400e3;
const STEP = 12 * 3600e3;
const PER_REQUEST = 6; // 요청 하나에 담는 구간 수 (30일이면 요청 10번)

export type Row = { views: number; visits: number };
export type Stats = {
  days: (Row & { day: string })[]; // 최근 30일, 오래된 날부터
  sources: (Row & { name: string })[];
  pages: (Row & { name: string })[];
  countries: (Row & { name: string })[];
  devices: (Row & { name: string })[];
};
type Group = { count: number; sum: { visits: number }; dimensions: { hour: string; sources: string; pages: string; countries: string; devices: string } };

export const dayIn = (tz: string, t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);

// 그 시간대에서 n일 전 0시
function startOfDay(tz: string, now: number, back: number): number {
  const want = dayIn(tz, now - back * DAY);
  let t = Math.floor((now - back * DAY) / 3600e3) * 3600e3;
  while (dayIn(tz, t - 3600e3) === want) t -= 3600e3;
  return t;
}

async function ask(token: string, account: string, body: string): Promise<Record<string, Group[]>> {
  const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `query($a:string!){viewer{accounts(filter:{accountTag:$a}){${body}}}}`, variables: { a: account } }),
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: { viewer: { accounts: Record<string, Group[]>[] } } | null; errors?: { message: string }[] | null };
  const got = json.data?.viewer.accounts[0];
  if (!got || json.errors?.length) throw new Error(json.errors?.[0]?.message ?? `HTTP ${res.status}`);
  return got;
}

export async function readStats(token: string, account: string, period: number, tz: string, now = Date.now()): Promise<Stats> {
  const from30 = startOfDay(tz, now, 29);
  const fromP = startOfDay(tz, now, period - 1);
  const nodes: string[] = [];
  for (let t = from30; t < now; t += STEP)
    nodes.push(
      `c${nodes.length}:rumPageloadEventsAdaptiveGroups(limit:10000,orderBy:[count_DESC],filter:{datetime_geq:"${new Date(t).toISOString()}",datetime_lt:"${new Date(Math.min(t + STEP, now)).toISOString()}",requestHost:"${HOST}",bot:0}){count sum{visits} dimensions{hour:datetimeHour sources:refererHost pages:requestPath countries:countryName devices:deviceType}}`,
    );
  const answers = await Promise.all(Array.from({ length: Math.ceil(nodes.length / PER_REQUEST) }, (_, i) => ask(token, account, nodes.slice(i * PER_REQUEST, (i + 1) * PER_REQUEST).join(" "))));
  const days = new Map<string, Row>();
  for (let t = from30 + DAY / 2; dayIn(tz, t) <= dayIn(tz, now); t += DAY) days.set(dayIn(tz, t), { views: 0, visits: 0 });
  const sum = { sources: new Map<string, Row>(), pages: new Map<string, Row>(), countries: new Map<string, Row>(), devices: new Map<string, Row>() };
  const add = (m: Map<string, Row>, k: string, g: Group) => {
    const r = m.get(k) ?? { views: 0, visits: 0 };
    m.set(k, { views: r.views + g.count, visits: r.visits + g.sum.visits });
  };
  for (const g of answers.flatMap((a) => Object.values(a).flat())) {
    const at = Date.parse(g.dimensions.hour);
    add(days, dayIn(tz, at), g);
    if (at >= fromP) for (const k of ["sources", "pages", "countries", "devices"] as const) add(sum[k], g.dimensions[k], g);
  }
  const list = (m: Map<string, Row>, by: keyof Row) => [...m].map(([name, r]) => ({ name, ...r })).sort((x, y) => y[by] - x[by]);
  return {
    days: [...days].map(([day, r]) => ({ day, ...r })).sort((x, y) => x.day.localeCompare(y.day)),
    sources: list(groupSources(sum.sources), "visits"),
    pages: list(sum.pages, "views"),
    countries: list(sum.countries, "visits"),
    devices: list(sum.devices, "views"),
  };
}

const KNOWN: [RegExp, string][] = [
  [/(^|\.)google\./, "구글"],
  [/(^|\.)naver\.com$/, "네이버"],
  [/(^|\.)daum\.net$/, "다음"],
  [/(^|\.)bing\.com$/, "빙"],
  [/(^|\.)yandex\./, "얀덱스"],
  [/(^|\.)baidu\.com$/, "바이두"],
  [/duckduckgo\.com$/, "덕덕고"],
  [/search\.yahoo\./, "야후"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "유튜브"],
  [/(^|\.)instagram\.com$/, "인스타그램"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "페이스북"],
  [/(^|\.)threads\.(net|com)$/, "스레드"],
  [/^(t\.co|x\.com|twitter\.com)$/, "X (트위터)"],
  [/(^|\.)reddit\.com$/, "레딧"],
  [/(^|\.)tiktok\.com$/, "틱톡"],
  [/(^|\.)(kakao\.com|kakaocorp\.com)$/, "카카오"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "챗GPT"],
  [/(^|\.)claude\.ai$/, "클로드"],
  [/(^|\.)perplexity\.ai$/, "퍼플렉시티"],
  [/(^|\.)deepseek\.com$/, "딥시크"],
];
export function sourceName(host: string): string {
  if (!host) return "직접 방문 또는 알 수 없음";
  if (/^gemini\.google\.com$/.test(host)) return "제미나이";
  return KNOWN.find(([r]) => r.test(host))?.[1] ?? host;
}
// 우리 사이트 안에서 옮겨 다닌 것(방문 0)은 유입이 아니다
function groupSources(m: Map<string, Row>) {
  const out = new Map<string, Row>();
  for (const [host, r] of m) {
    if (!r.visits) continue;
    const n = sourceName(host);
    const o = out.get(n) ?? { views: 0, visits: 0 };
    out.set(n, { views: o.views + r.views, visits: o.visits + r.visits });
  }
  return out;
}
