import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CATEGORY_PAGES, CategoryChips, Chips, findCategory } from "@/components/Chips";
import { ListMark } from "@/components/BackNav";
import { RankList } from "@/components/RankList";
import { RegionNav } from "@/components/RegionNav";
import { LIMITS } from "@/config/limits";
import { getTrendRanking } from "@/lib/data";
import { formatTime, hasLocale, type Locale } from "@/lib/i18n";
import { TREND, worldKindTabs } from "@/lib/trendText";
import { languages } from "@/lib/seo";

// 카테고리별 전 세계 트렌드 콘텐츠: /ko/trending/music
type Props = PageProps<"/[locale]/trending/[category]">;

export function generateStaticParams() {
  return CATEGORY_PAGES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category } = await params;
  const c = findCategory(category);
  if (!c || !hasLocale(locale)) return { robots: { index: false } };
  const x = TREND[locale];
  const data = await getTrendRanking(locale, LIMITS.category, c.slug);
  const top = data.items.slice(0, 5).map((it) => it.title);
  const path = (l: string) => `/${l}/trending/${c.slug}`;
  return {
    title: x.categoryHeading(c.name[locale]),
    description: top.length ? x.meta(top) : undefined,
    // 비어 있는 카테고리는 검색엔진에 넣지 않는다
    robots: data.items.length ? undefined : { index: false },
    alternates: { canonical: path(locale), languages: languages((l) => path(l)) },
  };
}

async function Content({ params, locale }: { params: Props["params"]; locale: Locale }) {
  const { category } = await params;
  const c = findCategory(category);
  if (!c) notFound();
  const x = TREND[locale];
  const [data, all] = await Promise.all([
    getTrendRanking(locale, LIMITS.category, c.slug),
    getTrendRanking(locale, LIMITS.globalMax),
  ]);
  return (
    <>
      <section className="px-5 pt-3 pb-2">
        <ListMark label={x.categoryHeading(c.name[locale])} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{x.categoryHeading(c.name[locale])}</h1>
        <p className="mt-2 text-xs text-faint">
          {x.sub}
          {data.collectedAt && ` · ${formatTime(data.collectedAt, locale)}`}
        </p>
      </section>
      <CategoryChips
        locale={locale}
        active={c.slug}
        allHref={`/${locale}/trending`}
        hrefFor={(slug) => `/${locale}/trending/${slug}`}
        variant="text"
        only={all.categories}
      />
      <RankList items={data.items} locale={locale} firstScreen={LIMITS.globalFirstScreen} summaries={3} mode="world" />
    </>
  );
}

export default async function TrendingCategoryPage({ params }: Props) {
  const l = await rootLocale();
  const locale: Locale = hasLocale(l) ? l : "en";
  return (
    <>
      <RegionNav locale={locale} active="world" />
      <Chips chips={worldKindTabs(locale)} active="trend" label={TREND[locale].nav} />
      <Suspense fallback={<CategoryChips locale={locale} active="" variant="text" />}>
        <Content params={params} locale={locale} />
      </Suspense>
    </>
  );
}
