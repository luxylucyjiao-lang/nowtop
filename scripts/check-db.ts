// DB 연결 점검: 키 값은 출력하지 않고, 연결·테이블·권한 상태만 확인한다.
// 실행: npx tsx scripts/check-db.ts
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

let failed = false;
function report(ok: boolean, label: string, detail = "") {
  if (!ok) failed = true;
  console.log(`${ok ? "OK  " : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  report(/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url.trim()), "SUPABASE_URL 형식");
  report(anonKey.length > 20, "공개 키(ANON/publishable) 입력됨");
  report(serviceKey.length > 20, "비밀 키(SERVICE_ROLE/secret) 입력됨");
  report(anonKey !== serviceKey, "공개 키와 비밀 키가 서로 다름");
  if (failed) return;

  const anon = createClient(url.trim(), anonKey.trim(), { auth: { persistSession: false } });
  const admin = createClient(url.trim(), serviceKey.trim(), { auth: { persistSession: false } });

  const cats = await anon.from("categories").select("slug");
  report(!cats.error && cats.data?.length === 11, "공개 키로 카테고리 읽기", cats.error?.message ?? `${cats.data?.length}개`);

  const srcs = await anon.from("sources").select("id");
  report(!srcs.error && srcs.data?.length === 5, "공개 키로 소스 읽기", srcs.error?.message ?? `${srcs.data?.length}개`);

  const runsAnon = await anon.from("collection_runs").select("id");
  // 권한 거부 오류 또는 빈 결과 모두 "안 보임"으로 본다
  report(!!runsAnon.error || runsAnon.data?.length === 0, "수집 기록은 공개 키로 안 보임");

  const write = await anon.from("sources").insert({ id: "should-fail" });
  report(!!write.error, "공개 키로 쓰기 차단됨");

  const rpcAnon = await anon.rpc("ingest_snapshot", {
    p_source_id: "google-trends", p_scope: "XX", p_collected_at: new Date().toISOString(), p_run_id: null, p_items: [],
  });
  report(!!rpcAnon.error, "공개 키로 저장 함수 호출 차단됨");

  const runsAdmin = await admin.from("collection_runs").select("id", { count: "exact", head: true });
  report(!runsAdmin.error, "비밀 키로 수집 기록 접근", runsAdmin.error?.message ?? "");

  console.log(failed ? "\n일부 점검 실패" : "\n모든 점검 통과");
}

main().catch((e) => {
  console.log("FAIL 실행 오류 —", e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
});
