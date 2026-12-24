import assert from "node:assert/strict";
import mod, { goodTicket, makeTicket, pageName } from "../cloudflare/admin/worker";
import { sourceName } from "../cloudflare/admin/stats";
const worker = (mod as unknown as { default?: typeof mod }).default ?? mod; // tsx가 .ts를 읽는 방식 때문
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
console.log("관리자 페이지 통과");
