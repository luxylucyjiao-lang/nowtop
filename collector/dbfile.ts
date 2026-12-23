// 데이터베이스를 파일 하나로 R2에 두고, 수집할 때만 GitHub Actions 안에서 켜서 쓴다 (2026-12 Supabase 무료 전송량 초과로 도입).
//   npx tsx collector/dbfile.ts start   → R2에서 파일을 받아 이 컴퓨터의 Postgres에 풀고 PostgREST를 켠다 (.github/workflows/collect.yml)
//   저장은 수집기가 끝날 때 saveDatabase()로 한다 (collector/run.ts)
// 지키는 것:
//   - 파일을 못 받거나 못 풀면 멈춘다. 빈 데이터베이스로 새로 시작하지 않는다
//   - 저장하기 전에 줄 수를 지난번과 비교해서, 크게 줄었으면 저장하지 않는다
//   - 새 파일을 다 올린 뒤에만 latest.json(어느 파일이 최신인지)을 바꾼다. 중간에 끊겨도 앞 파일이 그대로 남는다
//   - R2 버킷이 공개라서 파일은 암호화한다. 열쇠(DB_FILE_SECRET)를 잃어버리면 파일을 열 수 없다
import { spawnSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { AwsClient } from "aws4fetch";

const KEEP_HOURLY = 6;
const KEEP_DAILY = 7;
const DB = "nowtop";
const POSTGREST = "postgrest/postgrest:v12.2.12";
const MAGIC = Buffer.from("NTDB1");
// 표마다 지난 저장 때보다 이 비율 밑으로 줄면 이상한 것으로 본다 (목록·순위는 오래된 것을 지우므로 넉넉하게. 뉴스는 한 번에 많이 지워서 제외)
const MIN_RATIO: Record<string, number> = { topics: 0.95, topic_localizations: 0.9, keywords: 0.95, snapshots: 0.7, snapshot_items: 0.7, global_rankings: 0.7 };

type Pointer = { key: string; sha256: string; at: string; bytes: number; counts: Record<string, number> };

const env = (k: string) => {
  const v = process.env[k]?.trim();
  if (!v) throw new Error(`${k} 없음`);
  return v;
};
export const usesDbFile = () => !!process.env.DB_PREFIX?.trim();
function prefix() {
  const p = env("DB_PREFIX");
  if (!/^db[a-z]*$/.test(p)) throw new Error("DB_PREFIX 형식이 다름");
  return p;
}

// --- R2 ---
async function r2(method: string, path: string, body?: Buffer, type = "application/octet-stream"): Promise<Response> {
  const c = new AwsClient({ accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY"), service: "s3", region: "auto" });
  const url = `https://${env("CLOUDFLARE_ACCOUNT_ID")}.r2.cloudflarestorage.com/nowtop-data${path}`;
  for (let i = 0; ; i++) {
    try {
      const res = await c.fetch(url, { method, body: body as BodyInit | undefined, headers: body ? { "content-type": type } : undefined, signal: AbortSignal.timeout(300_000) });
      if (res.status < 500 || i >= 2) return res;
    } catch (e) {
      if (i >= 2) throw e;
    }
    await new Promise((r) => setTimeout(r, 5000 * (i + 1)));
  }
}
async function put(key: string, body: Buffer, type?: string) {
  const res = await r2("PUT", `/${key}`, body, type);
  if (!res.ok) throw new Error(`${key} 올리기 실패: HTTP ${res.status}`);
}
async function list(folder: string): Promise<string[]> {
  const res = await r2("GET", `?list-type=2&prefix=${encodeURIComponent(folder)}`);
  if (!res.ok) throw new Error(`백업 목록 읽기 실패: HTTP ${res.status}`);
  return [...(await res.text()).matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]).filter((k) => k.startsWith(folder) && k.endsWith(".bin")).sort();
}
async function pointer(): Promise<Pointer | null> {
  const res = await r2("GET", `/${prefix()}/latest.json`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`latest.json 읽기 실패: HTTP ${res.status}`);
  return (await res.json()) as Pointer;
}

// --- 암호화 (AES-256-GCM: 내용이 조금이라도 바뀌면 풀리지 않는다) ---
export function seal(data: Buffer, secret: string): Buffer {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", scryptSync(secret, salt, 32), iv);
  const body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}
export function open(file: Buffer, secret: string): Buffer {
  if (!file.subarray(0, 5).equals(MAGIC)) throw new Error("데이터베이스 파일 형식이 아님");
  const d = createDecipheriv("aes-256-gcm", scryptSync(secret, file.subarray(5, 21), 32), file.subarray(21, 33));
  d.setAuthTag(file.subarray(33, 49));
  return Buffer.concat([d.update(file.subarray(49)), d.final()]);
}

// --- Postgres (GitHub 컴퓨터에 들어 있는 것. 이 실행이 끝나면 사라지므로 비밀번호는 의미가 없다) ---
function run(cmd: string, args: string[], input?: string | Buffer): Buffer {
  const r = spawnSync(cmd, args, { input, maxBuffer: 2 ** 31 - 1, env: { ...process.env, PGPASSWORD: "local", PGOPTIONS: "-c client_min_messages=warning" } });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} 실패: ${r.stderr.toString().slice(0, 1500)}`);
  return r.stdout;
}
const conn = (db: string) => ["-h", "127.0.0.1", "-U", "postgres", "-d", db];
export const sql = (text: string, db = DB) => run("psql", [...conn(db), "-v", "ON_ERROR_STOP=1", "-qAt"], text).toString().trim();

// 아직 적용하지 않은 supabase/migrations 파일을 순서대로 적용한다 (파일 하나 = 한 번에 되거나 아예 안 되거나)
function migrate() {
  sql("create schema if not exists nowtop; create table if not exists nowtop.migrations (name text primary key, applied_at timestamptz not null default now());");
  const done = new Set(sql("select name from nowtop.migrations").split("\n"));
  for (const f of readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(f)) continue;
    if (!/^[\w.]+$/.test(f)) throw new Error(`파일 이름이 이상함: ${f}`);
    sql(`begin;\n${readFileSync(`supabase/migrations/${f}`, "utf8")}\ninsert into nowtop.migrations (name) values ('${f}');\ncommit;`);
    console.log(`적용: ${f}`);
  }
}

export function startPostgres() {
  run("sudo", ["systemctl", "start", "postgresql"]);
  run("sudo", ["-u", "postgres", "psql", "-v", "ON_ERROR_STOP=1", "-q"], `
    alter user postgres password 'local';
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create role authenticator login noinherit password 'local'; grant service_role to authenticator;
    alter system set timezone = 'UTC'; alter system set synchronous_commit = off; select pg_reload_conf();
    create database ${DB} encoding 'UTF8' template template0;`);
}

// PostgREST: Supabase와 같은 주소 방식으로 데이터베이스를 읽고 쓰게 해 준다 (한 번에 최대 1000줄도 Supabase와 같게)
export async function startApi() {
  sql("grant usage on schema public to anon, authenticated, service_role; analyze;");
  run("docker", ["run", "-d", "--name", "postgrest", "--network", "host",
    "-e", `PGRST_DB_URI=postgres://authenticator:local@127.0.0.1:5432/${DB}`, "-e", "PGRST_DB_SCHEMAS=public", "-e", "PGRST_DB_ANON_ROLE=service_role",
    "-e", "PGRST_DB_MAX_ROWS=1000", "-e", "PGRST_SERVER_HOST=127.0.0.1", "-e", "PGRST_SERVER_PORT=3000", POSTGREST]);
  for (let i = 0; i < 30; i++) {
    const ok = await fetch("http://127.0.0.1:3000/sources?select=id").then((r) => r.ok, () => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`PostgREST가 켜지지 않음: ${run("docker", ["logs", "postgrest"]).toString().slice(-800)}`);
}

const TABLES = ["topics", "topic_localizations", "keywords", "snapshots", "snapshot_items", "global_rankings", "news_links", "collection_runs"];
export function counts(): Record<string, number> {
  const rows = sql(TABLES.map((t) => `select '${t}', count(*) from public.${t}`).join(" union all ")).split("\n").map((l) => l.split("|"));
  return Object.fromEntries(rows.map(([t, n]) => [t, Number(n)]));
}

async function start() {
  const p = await pointer();
  if (!p) throw new Error("R2에 데이터베이스 파일이 없음 (빈 데이터베이스로 시작하지 않는다)");
  const res = await r2("GET", `/${p.key}`);
  if (!res.ok) throw new Error(`데이터베이스 파일 받기 실패: HTTP ${res.status}`);
  const file = Buffer.from(await res.arrayBuffer());
  if (createHash("sha256").update(file).digest("hex") !== p.sha256) throw new Error("데이터베이스 파일이 손상됨 (sha256이 다름)");
  startPostgres();
  writeFileSync("/tmp/nowtop.dump", open(file, env("DB_FILE_SECRET")));
  run("pg_restore", [...conn(DB), "--no-owner", "--exit-on-error", "-j", "4", "/tmp/nowtop.dump"]);
  const now = counts();
  for (const t of TABLES) if (now[t] !== p.counts[t]) throw new Error(`푼 데이터베이스의 줄 수가 다름: ${t} ${now[t]} (저장할 때 ${p.counts[t]})`);
  migrate();
  await startApi();
  console.log(`데이터베이스 켬: ${p.key} (${(p.bytes / 1e6).toFixed(1)}MB, ${p.at}) ${JSON.stringify(now)}`);
}

export async function saveDatabase(): Promise<string> {
  const before = await pointer();
  const now = counts();
  for (const [t, min] of Object.entries(MIN_RATIO)) {
    const was = before?.counts[t] ?? 0;
    if (now[t] < was * min) throw new Error(`${t}가 ${was}줄에서 ${now[t]}줄로 크게 줄어 저장하지 않음`);
  }
  run("pg_dump", [...conn(DB), "--no-owner", "-Fc", "-Z", "zstd:9", "-f", "/tmp/nowtop-new.dump"]);
  const file = seal(readFileSync("/tmp/nowtop-new.dump"), env("DB_FILE_SECRET"));
  const at = new Date().toISOString();
  const hourly = `${prefix()}/hourly/`;
  const daily = `${prefix()}/daily/`;
  const key = `${hourly}${at.replace(/[:.]/g, "-")}.bin`;
  await put(key, file);
  const next: Pointer = { key, sha256: createHash("sha256").update(file).digest("hex"), at, bytes: file.length, counts: now };
  await put(`${prefix()}/latest.json`, Buffer.from(JSON.stringify(next)), "application/json");

  // 여기부터는 백업 정리. 실패해도 저장은 끝난 것이다
  try {
    const days = await list(daily);
    const today = `${daily}${at.slice(0, 10)}.bin`;
    if (!days.includes(today)) {
      await put(today, file);
      days.push(today);
    }
    const old = [...(await list(hourly)).slice(0, -KEEP_HOURLY), ...days.sort().slice(0, -KEEP_DAILY)].filter((k) => k !== key);
    for (const k of old) await r2("DELETE", `/${k}`);
  } catch (e) {
    console.log(`백업 정리 실패: ${e instanceof Error ? e.message : e}`);
  }
  return `${(file.length / 1e6).toFixed(1)}MB, 데이터베이스 크기 ${sql(`select pg_size_pretty(pg_database_size('${DB}'))`)}, ${TABLES.map((t) => `${t} ${now[t]}`).join(", ")}`;
}

export { migrate };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] !== "start") throw new Error("start 만 쓸 수 있음");
  start().catch((e) => {
    console.error("데이터베이스 켜기 실패:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
