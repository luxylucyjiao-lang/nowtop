// 최근 전 세계 종합 순위 확인 (공개 키 사용)
// 실행: npx tsx scripts/show-ranking.ts [개수] [언어: ko|en]
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });

type Row = {
  rank: number;
  score: number;
  country_count: number;
  source_count: number;
  keywords: { text: string };
  topics: { name: string; category: string | null; topic_localizations: { locale: string; title: string; summary: string | null }[] } | null;
};

async function main() {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim());
  const n = Number(process.argv[2] ?? 20);
  const locale = process.argv[3] ?? "ko";
  const { data: latest } = await db.from("global_rankings").select("computed_at").order("computed_at", { ascending: false }).limit(1);
  if (!latest?.length) return console.log("종합 순위 없음");
  const { data, error } = await db
    .from("global_rankings")
    .select("rank, score, country_count, source_count, keywords(text), topics(name, category, topic_localizations(locale, title, summary))")
    .eq("computed_at", latest[0].computed_at)
    .order("rank")
    .limit(n);
  if (error) return console.log(error.message);
  console.log(`계산 시각: ${latest[0].computed_at}\n`);
  for (const r of data as unknown as Row[]) {
    const loc = r.topics?.topic_localizations.find((l) => l.locale === locale);
    const title = loc?.title ?? r.topics?.name ?? r.keywords.text;
    console.log(`${String(r.rank).padStart(3)}. ${title}  [${r.topics?.category ?? "미분류"}]  나라 ${r.country_count} · 소스 ${r.source_count} · 점수 ${r.score}`);
    if (loc?.summary) console.log(`     ${loc.summary}`);
  }
}

main();
