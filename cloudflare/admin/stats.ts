// Cloudflare Web Analytics 기록 읽기 (GraphQL). 쿠키 없이 센 합계라서 개인 정보는 없다.
// 긴 기간을 한 번에 물으면 어림수(10 단위)로 답하고 드문 유입은 빠지므로, 12시간씩 나눠 묻고 더한다 (2026-12-24 실측).
// Cloudflare는 약 6개월치만 보여 주므로, 끝난 날의 합계는 따로 저장해 둔다(Days). 하루의 기준은 한국 시간이다.
const HOST = "nowtop.day";
export const FIRST_DAY = "2026-12-16"; // 방문 기록이 시작된 날
const DAY = 86400e3;
const KST = 9 * 3600e3;
const SETTLE = 3 * 3600e3; // 늦게 들어오는 기록을 기다렸다가 저장한다
const DAYS_PER_REQUEST = 4;
const MAX_DAYS = 80; // 한 번에 채우는 날 수 (무료 요금제의 요청 수 한도 안)
const MAX_PAGES = 200;

export type Pair = [visits: number, views: number];
export type Table = Record<string, Pair>;
export type DayStats = { total: Pair; sources: Table; pages: Table; countries: Table; devices: Table };
export type Store = { all(): Promise<Record<string, DayStats>>; put(days: Record<string, DayStats>): Promise<void> };
type Group = { count: number; sum: { visits: number }; dimensions: { sources: string; pages: string; countries: string; devices: string } };

export const dayOf = (t: number) => new Date(t + KST).toISOString().slice(0, 10);
const startOf = (day: string) => Date.parse(`${day}T00:00:00Z`) - KST;
export function daysBetween(first: string, last: string): string[] {
  const out: string[] = [];
  for (let t = startOf(first); t <= startOf(last); t += DAY) out.push(dayOf(t));
  return out;
}

// 끝난 날과 아직 진행 중인 날을 가르고, 저장된 것이 없는 날을 고른다
export function plan(have: Record<string, unknown>, now: number) {
  const missing = daysBetween(FIRST_DAY, dayOf(now)).filter((d) => !have[d]);
  return { ask: missing.slice(-MAX_DAYS), settled: (d: string) => startOf(d) + DAY + SETTLE <= now };
}

export function sumDay(groups: Group[]): DayStats {
  const maps = { sources: new Map<string, Pair>(), pages: new Map<string, Pair>(), countries: new Map<string, Pair>(), devices: new Map<string, Pair>() };
  const total: Pair = [0, 0];
  for (const g of groups) {
    total[0] += g.sum.visits;
    total[1] += g.count;
    for (const k of ["sources", "pages", "countries", "devices"] as const) {
      if (k === "sources" && !g.sum.visits) continue; // 사이트 안에서 옮겨 다닌 것은 유입이 아니다
      const p = maps[k].get(g.dimensions[k]) ?? [0, 0];
      maps[k].set(g.dimensions[k], [p[0] + g.sum.visits, p[1] + g.count]);
    }
  }
  const pages = [...maps.pages].sort((a, b) => b[1][1] - a[1][1]);
  const rest = pages.splice(MAX_PAGES);
  if (rest.length) pages.push(["", rest.reduce<Pair>((a, [, p]) => [a[0] + p[0], a[1] + p[1]], [0, 0])]);
  return { total, sources: Object.fromEntries(maps.sources), pages: Object.fromEntries(pages), countries: Object.fromEntries(maps.countries), devices: Object.fromEntries(maps.devices) };
}

async function readDays(token: string, account: string, days: string[], now: number): Promise<Record<string, DayStats>> {
  const node = (alias: string, from: number, to: number) =>
    `${alias}:rumPageloadEventsAdaptiveGroups(limit:10000,orderBy:[count_DESC],filter:{datetime_geq:"${new Date(from).toISOString()}",datetime_lt:"${new Date(Math.min(to, now)).toISOString()}",requestHost:"${HOST}",bot:0}){count sum{visits} dimensions{sources:refererHost pages:requestPath countries:countryName devices:deviceType}}`;
  const body = days.flatMap((d, i) => [0, 1].filter((h) => startOf(d) + (h * DAY) / 2 < now).map((h) => node(`d${i}_${h}`, startOf(d) + (h * DAY) / 2, startOf(d) + ((h + 1) * DAY) / 2)));
  const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `query($a:string!){viewer{accounts(filter:{accountTag:$a}){${body.join(" ")}}}}`, variables: { a: account } }),
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: { viewer: { accounts: Record<string, Group[]>[] } } | null; errors?: { message: string }[] | null };
  const got = json.data?.viewer.accounts[0];
  if (!got || json.errors?.length) throw new Error(json.errors?.[0]?.message ?? `HTTP ${res.status}`);
  return Object.fromEntries(days.map((d, i) => [d, sumDay([...(got[`d${i}_0`] ?? []), ...(got[`d${i}_1`] ?? [])])]));
}

// 저장된 날은 그대로 쓰고, 없는 날만 물어서 채운다
export async function readStats(token: string, account: string, store: Store, now = Date.now()): Promise<Record<string, DayStats>> {
  const have = await store.all();
  const { ask, settled } = plan(have, now);
  const parts = Array.from({ length: Math.ceil(ask.length / DAYS_PER_REQUEST) }, (_, i) => ask.slice(i * DAYS_PER_REQUEST, (i + 1) * DAYS_PER_REQUEST));
  const fresh = Object.assign({}, ...(await Promise.all(parts.map((p) => readDays(token, account, p, now))))) as Record<string, DayStats>;
  const done = Object.fromEntries(Object.entries(fresh).filter(([d]) => settled(d)));
  if (Object.keys(done).length) await store.put(done);
  return { ...have, ...fresh };
}

const KNOWN: [RegExp, string, string][] = [
  [/^gemini\.google\.com$/, "제미나이", "AI"],
  [/(^|\.)google\./, "구글", "검색"],
  [/(^|\.)naver\.com$/, "네이버", "검색"],
  [/(^|\.)daum\.net$/, "다음", "검색"],
  [/(^|\.)bing\.com$/, "빙", "검색"],
  [/(^|\.)yandex\./, "얀덱스", "검색"],
  [/(^|\.)baidu\.com$/, "바이두", "검색"],
  [/(^|\.)duckduckgo\.com$/, "덕덕고", "검색"],
  [/(^|\.)search\.yahoo\./, "야후", "검색"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "유튜브", "SNS·영상"],
  [/(^|\.)instagram\.com$/, "인스타그램", "SNS·영상"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "페이스북", "SNS·영상"],
  [/(^|\.)threads\.(net|com)$/, "스레드", "SNS·영상"],
  [/^(t\.co|(www\.)?x\.com|(www\.)?twitter\.com)$/, "X (트위터)", "SNS·영상"],
  [/(^|\.)reddit\.com$/, "레딧", "SNS·영상"],
  [/(^|\.)tiktok\.com$/, "틱톡", "SNS·영상"],
  [/(^|\.)(kakao\.com|kakaocorp\.com)$/, "카카오", "SNS·영상"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "챗GPT", "AI"],
  [/(^|\.)claude\.ai$/, "클로드", "AI"],
  [/(^|\.)perplexity\.ai$/, "퍼플렉시티", "AI"],
  [/(^|\.)deepseek\.com$/, "딥시크", "AI"],
];
const DIRECT = "직접 방문 또는 알 수 없음";
export const sourceName = (host: string) => (host ? (KNOWN.find(([r]) => r.test(host))?.[1] ?? host) : DIRECT);
export const sourceKind = (host: string) => (host ? (KNOWN.find(([r]) => r.test(host))?.[2] ?? "다른 사이트") : DIRECT);
