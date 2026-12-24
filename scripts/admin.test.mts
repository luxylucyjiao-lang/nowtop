import assert from "node:assert/strict";
import mod, { goodTicket, makeTicket, pageName } from "../cloudflare/admin/worker";
import * as st from "../cloudflare/admin/stats";
const worker = (mod as unknown as { default?: typeof mod }).default ?? mod; // tsx가 .ts를 읽는 방식 때문
const { plan, readStats, sourceKind, sourceName, sumDay } = (st as unknown as { default?: typeof st }).default ?? st;
const env = { ADMIN_PASSWORD: "correct horse battery" };
const u = "https://nowtop.day/admin";
const post = (p: string) => new Request(u, { method: "POST", body: new URLSearchParams({ password: p }) });
assert.equal((await worker.fetch(new Request(u), {})).status, 503); // 비밀번호가 없으면 열리지 않는다
assert.equal((await worker.fetch(new Request(u), { ADMIN_PASSWORD: "short" })).status, 503);
const login = await worker.fetch(new Request(u), env);
assert.match(await login.text(), /type="password"/);
assert.match(login.headers.get("x-robots-tag")!, /noindex/);
assert.equal((await worker.fetch(post("wrong"), env)).status, 401);
assert.equal((await worker.fetch(post(""), env)).status, 401);
const ok = await worker.fetch(post(env.ADMIN_PASSWORD), env);
assert.equal(ok.status, 303);
const c = ok.headers.get("set-cookie")!;
assert.match(c, /HttpOnly; Secure; SameSite=Strict/);
const inside = await worker.fetch(new Request(u, { headers: { cookie: c.split(";")[0] } }), env);
assert.match(await inside.text(), /STATS_TOKEN/); // 들어왔고, 열쇠만 없다
assert.equal((await worker.fetch(post("wrong"), { ...env, LOGIN: { limit: async () => ({ success: false }) } })).status, 429);
const t = await makeTicket(env.ADMIN_PASSWORD);
assert.ok(await goodTicket(env.ADMIN_PASSWORD, t));
assert.ok(!(await goodTicket("another password", t))); // 비밀번호를 바꾸면 모두 로그아웃
assert.ok(!(await goodTicket(env.ADMIN_PASSWORD, t, Date.now() + 91 * 86400e3)));
assert.ok(!(await goodTicket(env.ADMIN_PASSWORD, `${Date.now() + 9e9}.${t.split(".")[1]}`)));
assert.ok(!(await goodTicket(env.ADMIN_PASSWORD, undefined)));
assert.equal((await worker.fetch(new Request("https://nowtop.day/administrator"), env)).status, 404);
assert.equal(sourceName("www.google.co.kr"), "구글");
assert.equal(sourceName("search.naver.com"), "네이버");
assert.equal(sourceName("notgoogle.com"), "notgoogle.com");
assert.equal(pageName("/ko/country/kr/google-trends"), "한국 나라 페이지 · 구글 트렌드 (한국어)");
assert.equal(pageName("/en"), "첫 화면 (English)");
assert.equal(sourceKind("gemini.google.com"), "AI");
assert.equal(sourceKind("www.youtube.com"), "SNS·영상");
assert.equal(sourceKind("example.com"), "다른 사이트");

// 하루 합계: 사이트 안 이동(방문 0)은 유입에서 빠지고 조회에는 들어간다
const g = (v: number, c: number, s: string, p = "/ko") => ({ count: c, sum: { visits: v }, dimensions: { sources: s, pages: p, countries: "KR", devices: "desktop" } });
const day = sumDay([g(1, 1, ""), g(0, 3, "nowtop.day"), g(1, 1, "", "/en")]);
assert.deepEqual([day.total, day.sources, day.pages["/ko"]], [[2, 5], { "": [2, 2] }, [1, 4]]);
assert.equal(Object.keys(sumDay(Array.from({ length: 300 }, (_, i) => g(1, 1, "", `/p${i}`))).pages).length, 201);

// 끝난 지 3시간이 지난 날만 저장하고, 저장한 날은 다시 묻지 않는다
const now = Date.parse("2026-12-18T16:00:00Z"); // 한국 19일 새벽 1시
const p0 = plan({ "2026-12-16": 1 }, now);
assert.deepEqual(p0.ask, ["2026-12-17", "2026-12-18", "2026-12-19"]);
assert.deepEqual(p0.ask.map(p0.settled), [true, false, false]);
const real = globalThis.fetch;
let saved: Record<string, unknown> = {};
const store = { all: async () => ({}), put: async (d: Record<string, unknown>) => void (saved = d) };
globalThis.fetch = async () => Response.json({ data: { viewer: { accounts: [{ d0_0: [g(1, 2, "")] }] } } });
assert.equal(Object.keys(await readStats("t", "a", store, now)).length, 4);
assert.deepEqual(Object.keys(saved), ["2026-12-16", "2026-12-17"]);
saved = {};
globalThis.fetch = async () => Response.json({ data: null, errors: [{ message: "no" }] });
await assert.rejects(readStats("t", "a", store, now)); // 실패한 답은 저장하지 않는다
assert.deepEqual(saved, {});
globalThis.fetch = real;
console.log("관리자 페이지 통과");
