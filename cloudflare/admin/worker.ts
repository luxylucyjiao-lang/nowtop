// 관리자 페이지: 비밀번호로 들어가 방문자 수와 유입 경로를 본다.
// 비밀번호·열쇠는 Cloudflare의 비밀값에만 있고, 이 저장소(공개)에는 없다.
import { CATEGORIES } from "../../config/categories";
import { TRENDING, getRegion } from "../../config/countries";
import { LOCALE_NAMES, type Locale } from "../../config/limits";
import { SOURCES, type SourceId } from "../../config/sources";
import { dayIn, readStats, type Row, type Stats } from "./stats";

type Env = {
  ADMIN_PASSWORD?: string;
  STATS_TOKEN?: string;
  ACCOUNT_ID?: string;
  LOGIN?: { limit(o: { key: string }): Promise<{ success: boolean }> };
};
const COOKIE = "__Secure-nowtop-admin";
const KEEP_DAYS = 90;
const MIN_PASSWORD = 12;
const PERIODS = [1, 7, 30];

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function sign(key: string, text: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(text)));
}
// 길이가 같은 두 서명을 끝까지 비교한다 (걸린 시간으로 답을 짐작하지 못하게)
const same = (a: string, b: string) => {
  let d = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return d === 0;
};
export async function makeTicket(password: string, now = Date.now()): Promise<string> {
  const until = String(now + KEEP_DAYS * 86400e3);
  return `${until}.${await sign(password, `admin:${until}`)}`;
}
export async function goodTicket(password: string, ticket: string | undefined, now = Date.now()): Promise<boolean> {
  const [until, sig] = (ticket ?? "").split(".");
  if (!/^\d{13}$/.test(until) || !sig || Number(until) < now) return false;
  return same(sig, await sign(password, `admin:${until}`));
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number) => v.toLocaleString("ko-KR");

// 주소를 알아보기 쉬운 이름으로: /ko/country/kr → 한국 (한국어)
export function pageName(path: string): string {
  let p = path;
  try {
    p = decodeURIComponent(path);
  } catch {}
  const [, locale, kind, a, b] = p.split("/");
  const lang = LOCALE_NAMES[locale as Locale];
  if (!lang) return p;
  const src = (s?: string) => (s === TRENDING ? "트렌드 콘텐츠" : (SOURCES[s as SourceId]?.name.ko ?? s));
  const what = !kind
    ? "첫 화면"
    : kind === "keyword"
      ? `이슈: ${(a ?? "").replace(/-/g, " ")}`
      : kind === "country"
        ? a
          ? `${getRegion(a.toUpperCase())?.name.ko ?? a} 나라 페이지${b ? ` · ${src(b)}` : ""}`
          : "나라 전체 보기"
        : kind === "category"
          ? `분야: ${CATEGORIES.find((c) => c.slug === a)?.name.ko ?? a}`
          : ({ trending: "트렌드 콘텐츠", region: `대륙: ${a}`, about: "순위 설명", privacy: "개인정보처리방침", terms: "이용약관" }[kind] ?? p);
  return `${what} (${lang})`;
}

const CSS = `:root{color-scheme:light;--bg:#f6f1e6;--fg:#1f1b16;--muted:#6b6258;--faint:#857b6e;--line:#e4dccb;--bar:#1a5fb4}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#1c1a16;--fg:#ece5d8;--muted:#aba292;--faint:#938a7a;--line:#36312a;--bar:#8ab4f8}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:680px;margin:auto;padding:24px 20px 60px}h1{font:700 26px/1.3 Georgia,"Noto Serif KR",serif;margin:0}h2{font-size:15px;margin:34px 0 4px}p{margin:6px 0}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}.note{font-size:13px;color:var(--faint)}
nav{display:flex;gap:20px;border-bottom:1px solid var(--line);margin-top:30px}nav a{padding:8px 0;color:var(--muted)}nav a[aria-current]{color:var(--fg);font-weight:700;border-bottom:2px solid var(--fg);margin-bottom:-1px}
.sum{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:22px}.sum div{border-top:1px solid var(--line);padding-top:8px}.sum b{display:block;font-size:28px;line-height:1.2;font-variant-numeric:tabular-nums}.sum span{font-size:13px;color:var(--muted);display:block}
@media(max-width:480px){.sum{grid-template-columns:repeat(2,1fr)}}
.chart{display:flex;align-items:flex-end;gap:2px;height:120px;border-bottom:1px solid var(--line);margin-top:12px}.chart i{flex:1;background:var(--bar);border-radius:2px 2px 0 0;min-height:0}.axis{display:flex;justify-content:space-between;font-size:12px;color:var(--faint)}
table{width:100%;border-collapse:collapse}th{font-weight:400;font-size:12px;color:var(--faint);text-align:right;padding:4px 0}th:first-child{text-align:left}td{border-top:1px solid var(--line);padding:8px 0;vertical-align:top}td+td,th+th{text-align:right;width:64px;font-variant-numeric:tabular-nums}
input{font:inherit;width:100%;padding:10px;border:1px solid var(--faint);background:transparent;color:inherit;margin:6px 0 14px}button{font:inherit;background:none;border:0;color:inherit;text-decoration:underline;text-underline-offset:4px;padding:6px 0;cursor:pointer}form.in button{background:var(--fg);color:var(--bg);padding:10px 20px;text-decoration:none}
:focus-visible{outline:2px solid var(--bar);outline-offset:2px}.bad{color:#b3261e}@media(prefers-color-scheme:dark){.bad{color:#f2b8b5}}footer{margin-top:44px;border-top:1px solid var(--line);padding-top:14px}`;

function html(body: string, status = 200, script = "", headers: Record<string, string> = {}): Response {
  const nonce = crypto.randomUUID();
  return new Response(
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>관리자 — Nowtop</title><style>${CSS}</style></head><body><main>${body}</main>${script ? `<script nonce="${nonce}">${script}</script>` : ""}</body></html>`,
    {
      status,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex, nofollow",
        "x-content-type-options": "nosniff",
        "referrer-policy": "same-origin",
        "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
        ...headers,
      },
    },
  );
}

const loginPage = (msg = "", status = 200) =>
  html(
    `<h1>관리자</h1><form class="in" method="post" action="/admin" style="margin-top:20px"><label for="p">비밀번호</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus>${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ""}<button>들어가기</button></form>`,
    status,
  );

const table = (title: string, head: string, rows: (Row & { name: string })[], label: (s: string) => string, max = 15) =>
  `<h2>${title}</h2>${
    rows.length
      ? `<table><thead><tr><th scope="col">${head}</th><th scope="col">방문</th><th scope="col">조회</th></tr></thead><tbody>${rows
          .slice(0, max)
          .map((r) => `<tr><td>${label(r.name)}</td><td>${n(r.visits)}</td><td>${n(r.views)}</td></tr>`)
          .join("")}</tbody></table>`
      : `<p class="note">아직 기록이 없습니다.</p>`
  }`;

export function dashboard(s: Stats, period: number, tz: string, now = Date.now()): string {
  const total = (list: Row[]) => list.reduce((a, r) => ({ views: a.views + r.views, visits: a.visits + r.visits }), { views: 0, visits: 0 });
  const boxes: [string, Row][] = [
    ["오늘", total(s.days.slice(-1))],
    ["어제", total(s.days.slice(-2, -1))],
    ["최근 7일", total(s.days.slice(-7))],
    ["최근 30일", total(s.days)],
  ];
  const top = Math.max(1, ...s.days.map((d) => d.visits));
  const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
  const region = new Intl.DisplayNames("ko", { type: "region" });
  const country = (c: string) => {
    try {
      return esc(region.of(c) ?? c);
    } catch {
      return esc(c || "알 수 없음");
    }
  };
  const device = (d: string) => ({ desktop: "PC", mobile: "휴대폰", tablet: "태블릿" })[d] ?? esc(d || "알 수 없음");
  const clock = new Intl.DateTimeFormat("ko-KR", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  return `<h1>방문자</h1><p class="note">${md(dayIn(tz, now))} ${clock} 기준 (${esc(tz)} 시간) · 로봇 제외</p>
<div class="sum">${boxes.map(([k, r]) => `<div><span>${k}</span><b>${n(r.visits)}</b><span>조회 ${n(r.views)}</span></div>`).join("")}</div>
<h2>날짜별 방문</h2><div class="chart" role="img" aria-label="최근 30일 날짜별 방문. 가장 많은 날 ${n(top)}번">${s.days.map((d) => `<i style="height:${((100 * d.visits) / top).toFixed(1)}%" title="${md(d.day)}: 방문 ${n(d.visits)}, 조회 ${n(d.views)}"></i>`).join("")}</div>
<div class="axis"><span>${md(s.days[0].day)}</span><span>가장 많은 날 ${n(Math.max(0, ...s.days.map((d) => d.visits)))}번</span><span>오늘</span></div>
<nav aria-label="기간">${PERIODS.map((p) => `<a href="/admin?days=${p}"${p === period ? ' aria-current="page"' : ""}>${p === 1 ? "오늘" : `최근 ${p}일`}</a>`).join("")}</nav>
${table("유입 경로", "어디에서 왔는지", s.sources, esc)}
${table("많이 본 페이지", "페이지", s.pages, (p) => `<a href="${esc(p.startsWith("/") && !p.startsWith("//") ? p : "/")}">${esc(pageName(p))}</a>`, 20)}
${table("나라", "나라", s.countries, country)}
${table("기기", "기기", s.devices, device)}
<footer><p class="note">방문: 다른 곳에서 들어온 횟수(같은 사람이 두 번 오면 2번). 조회: 본 페이지 수.</p>
<p><span id="me"></span> <button id="flip" type="button" hidden></button></p>
<form method="post" action="/admin/logout"><button>로그아웃</button></form></footer>`;
}

// 관리자 페이지를 연 브라우저는 방문 기록에서 뺀다 (app/[locale]/layout.tsx 가 이 표시를 본다)
const OWNER = `(()=>{const k="nowtop-owner",m=document.getElementById("me"),b=document.getElementById("flip");
try{if(localStorage.getItem(k)===null)localStorage.setItem(k,"1")}catch{m.textContent="이 브라우저는 저장이 막혀 있어 내 방문을 뺄 수 없습니다.";return}
const show=()=>{const off=localStorage.getItem(k)==="1";m.textContent=off?"이 브라우저의 방문은 세지 않습니다.":"이 브라우저의 방문도 세고 있습니다.";b.textContent=off?"다시 세기":"세지 않기";b.hidden=false};
b.onclick=()=>{localStorage.setItem(k,localStorage.getItem(k)==="1"?"0":"1");show()};show()})()`;

const cookie = (v: string, age: number) => `${COOKIE}=${v}; Path=/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
const go = (c: string) => new Response(null, { status: 303, headers: { location: "/admin", "set-cookie": c, "cache-control": "no-store" } });

const worker = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.protocol === "http:" && url.hostname === "nowtop.day") return Response.redirect(`https://nowtop.day${url.pathname}`, 301);
    const password = env.ADMIN_PASSWORD?.trim() ?? "";
    if (url.pathname === "/admin/logout" && req.method === "POST") return go(cookie("", 0));
    if (url.pathname !== "/admin" && url.pathname !== "/admin/") return html("<h1>없는 페이지입니다</h1>", 404);
    if (password.length < MIN_PASSWORD) return html(`<h1>관리자</h1><p>아직 비밀번호가 설정되지 않았습니다. (${MIN_PASSWORD}자 이상)</p>`, 503);

    if (req.method === "POST") {
      const ok = await env.LOGIN?.limit({ key: req.headers.get("cf-connecting-ip") ?? "?" });
      if (ok && !ok.success) return loginPage("너무 많이 시도했습니다. 1분 뒤에 다시 해 주세요.", 429);
      const given = String((await req.formData().catch(() => new FormData())).get("password") ?? "").trim();
      if (!same(await sign("compare", given), await sign("compare", password))) return loginPage("비밀번호가 맞지 않습니다.", 401);
      return go(cookie(await makeTicket(password), KEEP_DAYS * 86400));
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    const ticket = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1];
    if (!(await goodTicket(password, ticket))) return loginPage();

    if (!env.STATS_TOKEN || !env.ACCOUNT_ID) return html("<h1>방문자</h1><p>통계를 읽는 열쇠(STATS_TOKEN)가 아직 없습니다.</p>", 503);
    const want = Number(url.searchParams.get("days"));
    const period = PERIODS.includes(want) ? want : 7;
    const tz = (req as { cf?: { timezone?: string } }).cf?.timezone ?? "Asia/Seoul";
    try {
      return html(dashboard(await readStats(env.STATS_TOKEN.trim(), env.ACCOUNT_ID, period, tz), period, tz), 200, OWNER);
    } catch (e) {
      console.log("통계 읽기 실패", e instanceof Error ? e.message : e);
      return html("<h1>방문자</h1><p>통계를 읽지 못했습니다. 잠시 뒤 다시 열어 보고, 계속되면 STATS_TOKEN 열쇠를 확인해 주세요.</p>", 502);
    }
  },
};
export default worker;
