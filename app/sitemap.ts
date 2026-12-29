// 검색엔진용 사이트 지도 (/sitemap.xml). 페이지마다 9개 언어 주소를 함께 알려 준다.
// 이슈 페이지는 지금 종합 순위 상위 이슈만 (한 곳에서 잠깐 뜬 얇은 페이지는 넣지 않음)
import type { MetadataRoute } from "next";
import { CATEGORY_PAGES } from "@/components/Chips";
import { REGION_CODES, portalsFor } from "@/config/countries";
import { LOCALES } from "@/config/limits";
import { getLatestComputedAt, getTopSlugs, getWeeks } from "@/lib/data";
import { SITE, languages } from "@/lib/seo";

export const dynamic = "force-static";

const TOP_TOPICS = 200;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const weeks = await getWeeks("en");
  const paths: { path: string; freq: "hourly" | "weekly" | "monthly"; priority: number }[] = [
    { path: "", freq: "hourly", priority: 1 },
    { path: "/trending", freq: "hourly", priority: 0.8 },
    ...(weeks.length ? [{ path: "/weekly", freq: "weekly" as const, priority: 0.7 }] : []),
    ...weeks.map((w) => ({ path: `/weekly/${w.week}`, freq: "monthly" as const, priority: 0.5 })),
    { path: "/trending/music", freq: "hourly", priority: 0.6 },
    ...["asia-oceania", "americas", "europe", "mea"].map((c) => ({ path: `/region/${c}`, freq: "hourly" as const, priority: 0.6 })),
    { path: "/country", freq: "monthly", priority: 0.3 },
    { path: "/about", freq: "monthly", priority: 0.3 },
    { path: "/privacy", freq: "monthly", priority: 0.1 },
    { path: "/terms", freq: "monthly", priority: 0.1 },
    ...CATEGORY_PAGES.map((c) => ({ path: `/category/${c.slug}`, freq: "hourly" as const, priority: 0.7 })),
    ...REGION_CODES.flatMap((code) => {
      const c = code.toLowerCase();
      const list = portalsFor(code);
      return [
        { path: `/country/${c}`, freq: "hourly" as const, priority: 0.8 },
        ...(list.length > 1 ? list.map((s) => ({ path: `/country/${c}/${s}`, freq: "hourly" as const, priority: 0.5 })) : []),
      ];
    }),
    ...(await getTopSlugs(TOP_TOPICS)).map((slug) => ({
      path: `/keyword/${encodeURIComponent(slug)}`,
      freq: "hourly" as const,
      priority: 0.6,
    })),
  ];

  // 매시간 바뀌는 화면은 마지막 순위 계산 시각을 바뀐 시각으로 알린다 (검색봇이 바뀐 곳만 다시 보게)
  const updated = await getLatestComputedAt();
  return paths.flatMap(({ path, freq, priority }) =>
    LOCALES.map((l) => ({
      url: `${SITE}/${l}${path}`,
      ...(freq === "hourly" && updated ? { lastModified: updated } : {}),
      changeFrequency: freq,
      priority,
      alternates: { languages: languages((x) => `${SITE}/${x}${path}`) },
    })),
  );
}
