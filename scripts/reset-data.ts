// 개발용 데이터 초기화 (sources, categories 설정은 유지).
//   npx tsx scripts/reset-data.ts --yes        수집 데이터 전부 삭제
//   npx tsx scripts/reset-data.ts --ai --yes   AI 결과만 삭제 (이슈·번역·설명) → 키워드를 다시 '처리 전'으로
//   npx tsx scripts/reset-data.ts --topics=12,34 --yes   잘못 묶인 이슈만 삭제 → 그 키워드들만 다시 '처리 전'으로
import { config } from "dotenv";
import { adminClient } from "../collector/store";

config({ path: ".env.local", quiet: true });

async function main() {
  if (!process.argv.includes("--yes")) return console.log("정말 지우려면 --yes 를 붙여 실행");
  const db = adminClient();

  const topicsArg = process.argv.find((a) => a.startsWith("--topics="));
  if (topicsArg) {
    const ids = topicsArg.slice("--topics=".length).split(",").map(Number).filter(Number.isFinite);
    const k = await db
      .from("keywords")
      .update({ ai_status: "pending", ai_attempts: 0, category: null, is_sensitive: false }, { count: "exact" })
      .in("topic_id", ids);
    console.log(`keywords: ${k.error ? "실패 " + k.error.message : `${k.count}행 초기화`}`);
    if (k.error) return;
    const t = await db.from("topics").delete({ count: "exact" }).in("id", ids);
    console.log(`topics: ${t.error ? "실패 " + t.error.message : `${t.count}행 삭제`}`);
    return;
  }

  if (process.argv.includes("--ai")) {
    const t = await db.from("topics").delete({ count: "exact" }).gte("id", 0); // keywords.topic_id 는 자동으로 null
    console.log(`topics: ${t.error ? "실패 " + t.error.message : `${t.count}행 삭제`}`);
    const k = await db
      .from("keywords")
      .update({ ai_status: "pending", ai_attempts: 0, category: null, is_sensitive: false }, { count: "exact" })
      .gte("id", 0);
    console.log(`keywords: ${k.error ? "실패 " + k.error.message : `${k.count}행 초기화`}`);
    return;
  }

  // 순서: 참조하는 쪽부터 (snapshot_items·news_links·topic_localizations는 cascade로 함께 삭제)
  for (const [table, col] of [
    ["global_rankings", "rank"],
    ["snapshots", "id"],
    ["collection_runs", "id"],
    ["keywords", "id"],
    ["topics", "id"],
  ] as const) {
    const { error, count } = await db.from(table).delete({ count: "exact" }).gte(col, 0);
    console.log(`${table}: ${error ? "실패 " + error.message : `${count}행 삭제`}`);
  }
}

main();
