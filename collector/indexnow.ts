// IndexNow: 매시간 수집이 끝나면 바뀐 주소를 Bing·네이버·Yandex·Seznam 등에 바로 알린다 (무료, 한 번에 받아 서로 나눠 쓴다).
// 구글은 IndexNow를 받지 않아 사이트 지도로 찾아온다.
// 알리는 주소: 9개 언어의 메인·트렌드 콘텐츠 화면 + 이번에 새로 상위 30위에 든 이슈 페이지
import type { SupabaseClient } from "@supabase/supabase-js";
import { LOCALES } from "../config/limits";
import { INDEXNOW_KEY } from "../lib/seo";

const TOP = 30;

async function topSlugs(db: SupabaseClient, at: string): Promise<string[]> {
  const { data } = await db
    .from("global_rankings")
    .select("topics(slug), keywords(slug)")
    .eq("computed_at", at)
    .order("rank")
    .limit(TOP);
  return (data ?? [])
    .map((r) => (r.topics as unknown as { slug: string } | null)?.slug ?? (r.keywords as unknown as { slug: string } | null)?.slug ?? "")
    .filter(Boolean);
}

export async function pingIndexNow(db: SupabaseClient, site: string): Promise<number> {
  const { data: times } = await db.from("global_rankings").select("computed_at").eq("rank", 1).order("computed_at", { ascending: false }).limit(2);
  if (!times?.length) return 0;
  const now = await topSlugs(db, times[0].computed_at);
  const before = new Set(times[1] ? await topSlugs(db, times[1].computed_at) : []);
  const fresh = now.filter((s) => !before.has(s));
  const urls = LOCALES.flatMap((l) => [
    `${site}/${l}`,
    `${site}/${l}/trending`,
    ...fresh.map((s) => `${site}/${l}/keyword/${encodeURIComponent(s)}`),
  ]);
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key: INDEXNOW_KEY, keyLocation: `${site}/${INDEXNOW_KEY}.txt`, urlList: urls }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok && res.status !== 202) throw new Error(`HTTP ${res.status}`);
  return urls.length;
}
