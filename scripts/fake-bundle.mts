// 시험용 가짜 데이터 파일 (실제와 비슷한 크기). npx tsx scripts/fake-bundle.mts <저장할 곳>
import { writeFileSync } from "node:fs";
import { CATEGORY_SLUGS } from "../config/categories";
import { REGION_CODES, sourcesFor } from "../config/countries";
import { LOCALES } from "../config/limits";
import { SOURCES, isSearch } from "../config/sources";
import { BUNDLE_VERSION, type BItem, type BKeyword, type BTopic, type Bundle } from "../lib/bundle";
import type { Snap } from "../collector/ranking";

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const now = Date.now();
const iso = (h: number) => new Date(now - h * 3600e3).toISOString();
const TOPICS = 2600;
const text = { ko: "시험용으로 만든 가짜 설명입니다. 실제 뉴스가 아니며 화면과 속도를 확인하려고 넣은 문장입니다. ", other: "Placeholder text made for testing only. It is not real news and only checks layout and speed. " };
const topics: BTopic[] = Array.from({ length: TOPICS }, (_, i) => ({
  id: i + 1,
  slug: i % 5 === 0 ? `시험-이슈-${i + 1}` : `test-topic-${i + 1}`,
  name: `Test topic ${i + 1}`,
  category: CATEGORY_SLUGS[i % CATEGORY_SLUGS.length],
  parent_id: i > 2590 ? 1 : null,
  last_seen_at: iso(1),
  topic_localizations: LOCALES.map((l) => ({ locale: l, title: l === "ko" ? `시험 이슈 ${i + 1}` : `Test topic ${i + 1} (${l})`, summary: (l === "ko" ? text.ko : text.other).repeat(2), tagline: l === "ko" ? "시험 문구" : "test tagline" })),
}));
const keywords: BKeyword[] = topics.map((t) => ({ id: t.id, slug: t.slug, text: t.topic_localizations[1].title, category: t.category, topic_id: t.id, is_sensitive: false }));
const items: BItem[] = [];
let id = 0;
const lists = (hours: number) =>
  REGION_CODES.flatMap((scope) =>
    sourcesFor(scope).map((source_id): Snap => {
      const s = { id: ++id, source_id, scope, collected_at: iso(hours) };
      const used = new Set<number>();
      for (let rank = 1; rank <= SOURCES[source_id].show; rank++) {
        let k = 0;
        // 앞쪽 이슈일수록 여러 나라에서 뜨게. 검색과 트렌드 콘텐츠는 다른 이슈
        do k = 1 + (isSearch(source_id) ? 0 : 1600) + Math.floor(rnd() ** 2.2 * (isSearch(source_id) ? 1600 : 1000));
        while (used.has(k));
        used.add(k);
        items.push({ snapshot_id: s.id, rank, keyword_id: k, raw_title: keywords[k - 1].text, traffic: source_id === "google-trends" ? `${rank * 1000}+` : null, url: null, extra: {} });
      }
      return s;
    }),
  );
const latest = lists(0.5);
const previous = lists(1.5);
const top = Array.from({ length: 100 }, (_, i) => ({ rank: i + 1, topic_id: i + 1, keyword_id: i + 1, country_count: 30 - Math.floor(i / 5), source_count: 2 }));
const b: Bundle = {
  v: BUNDLE_VERSION,
  generatedAt: iso(0),
  snaps: { latest, previous, previousOwn: previous },
  items,
  keywords,
  topics,
  global: { computedAt: iso(0.4), rows: top },
  history: [0.4, 1.4, 2.4].flatMap((h) => top.map((r) => ({ computed_at: iso(h), rank: r.rank, topic_id: r.topic_id, keyword_id: r.keyword_id }))),
  alwaysOn: { search: { day: iso(0).slice(0, 10), days: [["t3", [1, 2, 3, 4, 5, 6]]], lists: [] }, trend: { day: iso(0).slice(0, 10), days: [], lists: [] } },
  news: keywords.slice(0, 1200).flatMap((k) => [1, 2, 3].map((n) => ({ keyword_id: k.id, title: `Test headline ${n} for ${k.text}`, publisher: "Test", url: `https://example.com/${k.id}/${n}`, published_at: iso(n), first_seen_at: iso(n) }))),
  everRanked: top.map((r) => r.topic_id),
  locsSince: iso(0),
};
writeFileSync(process.argv[2], JSON.stringify(b));
console.log(`목록 ${latest.length}, 항목 ${items.length}, 이슈 ${topics.length}`);
