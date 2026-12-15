// Google Trends "Trending now" RSS (국가별). 뉴스는 제목·출처·링크만 사용, 이미지(ht:picture)는 사용하지 않는다.
import { XMLParser } from "fast-xml-parser";
import { COUNTRIES, getCountry } from "../../config/countries";
import { fetchText } from "../lib/http";
import { baseLang, detectLang } from "../normalize";
import type { CollectedItem, SourceModule } from "./types";

type RssNews = {
  "ht:news_item_title"?: string;
  "ht:news_item_url"?: string;
  "ht:news_item_source"?: string;
};
type RssItem = {
  title?: string | number;
  "ht:approx_traffic"?: string;
  pubDate?: string;
  "ht:news_item"?: RssNews[];
};

const parser = new XMLParser({
  ignoreAttributes: true,
  isArray: (name) => name === "item" || name === "ht:news_item",
});

// "20K+" → 20000 (정렬용)
function trafficValue(t?: string): number {
  const m = t?.replace(/,/g, "").match(/^([\d.]+)\s*([KMB])?/i);
  if (!m) return 0;
  const mult = { K: 1e3, M: 1e6, B: 1e9 }[(m[2] ?? "").toUpperCase() as "K" | "M" | "B"] ?? 1;
  return parseFloat(m[1]) * mult;
}

export const googleTrends: SourceModule = {
  id: "google-trends",
  delayMs: 1500,
  scopes: () => COUNTRIES.map((c) => c.code),

  async collect(scope) {
    const xml = await fetchText(`https://trends.google.com/trending/rss?geo=${scope}`);
    const items: RssItem[] = parser.parse(xml)?.rss?.channel?.item ?? [];
    const fallbackLang = baseLang(getCountry(scope)?.newsLang ?? "en");

    const collected: (CollectedItem & { _order: number; _traffic: number })[] = items
      .filter((it) => String(it.title ?? "").trim())
      .map((it, i) => {
        const title = String(it.title).trim();
        return {
          _order: i,
          _traffic: trafficValue(it["ht:approx_traffic"]),
          rawTitle: title,
          lang: detectLang(title, fallbackLang),
          traffic: it["ht:approx_traffic"] ?? null,
          url: `https://trends.google.com/trending?geo=${scope}`,
          extra: it.pubDate ? { startedAt: new Date(it.pubDate).toISOString() } : {},
          news: (it["ht:news_item"] ?? [])
            .filter((n) => n["ht:news_item_title"] && n["ht:news_item_url"])
            .map((n) => ({
              title: String(n["ht:news_item_title"]),
              publisher: n["ht:news_item_source"] ?? null,
              url: String(n["ht:news_item_url"]),
              publishedAt: null,
            })),
        };
      });

    // 트래픽이 큰 순서, 같으면 피드 순서 유지
    collected.sort((a, b) => b._traffic - a._traffic || a._order - b._order);
    return { items: collected.map(({ _order, _traffic, ...rest }) => rest) };
  },
};
