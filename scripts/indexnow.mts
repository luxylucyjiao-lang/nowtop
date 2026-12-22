// IndexNow: 새 사이트를 올린 뒤 바뀐 주소를 Bing·네이버·Yandex·Seznam 등에 바로 알린다 (무료, 한 번에 받아 서로 나눠 쓴다).
// 구글은 IndexNow를 받지 않아 사이트 지도로 찾아온다.
// 알리는 주소: 9개 언어의 메인·트렌드 콘텐츠 화면 + 이번에 새로 상위 30위에 든 이슈 페이지
import { LOCALES } from "../config/limits";
import { loadBundle } from "../lib/bundle";
import { INDEXNOW_KEY } from "../lib/seo";

const TOP = 30;

async function pingIndexNow(site: string): Promise<number> {
  // 점검 화면이 떠 있는 동안에는 알리지 않는다
  const home = await fetch(`${site}/en`, { signal: AbortSignal.timeout(20_000) });
  if (!home.ok) return 0;
  const ix = await loadBundle();
  const times = [...new Set(ix.b.history.map((h) => h.computed_at))].sort().reverse();
  const slugs = (at?: string) =>
    ix.b.history
      .filter((h) => h.computed_at === at && h.rank <= TOP)
      .map((h) => (h.topic_id && ix.topic.get(h.topic_id)?.slug) || ix.keyword.get(h.keyword_id)?.slug || "")
      .filter(Boolean);
  if (!times.length) return 0;
  const before = new Set(slugs(times[1]));
  const fresh = slugs(times[0]).filter((s) => !before.has(s));
  const urls = LOCALES.flatMap((l) => [`${site}/${l}`, `${site}/${l}/trending`, ...fresh.map((s) => `${site}/${l}/keyword/${encodeURIComponent(s)}`)]);
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key: INDEXNOW_KEY, keyLocation: `${site}/${INDEXNOW_KEY}.txt`, urlList: urls }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok && res.status !== 202) throw new Error(`HTTP ${res.status}`);
  return urls.length;
}

// 실패해도 사이트에는 영향이 없으므로 오류로 끝내지 않는다
await pingIndexNow((process.env.SITE_URL ?? "https://nowtop.day").replace(/\/$/, ""))
  .then((n) => console.log(n ? `IndexNow: 주소 ${n}개 알림` : "IndexNow: 건너뜀 (사이트가 아직 열려 있지 않음)"))
  .catch((e) => console.log(`IndexNow 실패: ${e instanceof Error ? e.message : e}`));
