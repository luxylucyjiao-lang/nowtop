// 한 번만 쓰는 것: 남은 데이터 파일(R2 dbtest/seed.json)로 새 데이터베이스를 만들어 저장한다 (db-test.yml)
import { AwsClient } from "aws4fetch";
import { counts, migrate, saveDatabase, sql, startApi, startPostgres } from "../collector/dbfile";

if (process.env.DB_PREFIX !== "dbtest") throw new Error("시험 폴더에서만 쓴다");
const c = new AwsClient({
  accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
  service: "s3",
  region: "auto",
});
const base = `https://${process.env.CLOUDFLARE_ACCOUNT_ID!.trim()}.r2.cloudflarestorage.com/nowtop-data/dbtest`;
if ((await c.fetch(`${base}/latest.json`)).status !== 404) throw new Error("이미 데이터베이스 파일이 있음");
const res = await c.fetch(`${base}/seed.json`);
if (!res.ok) throw new Error(`seed.json 받기 실패: HTTP ${res.status}`);
const seed = (await res.json()) as Record<string, unknown[]>;

startPostgres();
migrate();
for (const t of ["topics", "topic_localizations", "keywords", "snapshots", "snapshot_items", "global_rankings", "news_links"]) {
  const json = JSON.stringify(seed[t]);
  if (json.includes("$seed$")) throw new Error("구분자 충돌");
  sql(`insert into public.${t} overriding system value select * from jsonb_populate_recordset(null::public.${t}, $seed$${json}$seed$::jsonb);`);
}
// 새 번호는 옛 번호와 멀리 띄운다 (나중에 Supabase의 옛 자료를 합칠 때 겹치지 않게)
for (const t of ["topics", "keywords", "snapshots", "news_links", "collection_runs"]) {
  sql(`alter table public.${t} alter column id restart with 10000000;`);
}
const n = counts();
for (const t of Object.keys(seed)) if (n[t] !== seed[t].length) throw new Error(`${t}: ${n[t]} / ${seed[t].length}`);
await startApi();
console.log(`::notice title=처음 채우기::${await saveDatabase()}`);
