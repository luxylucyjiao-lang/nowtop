import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CATEGORY_PAGES, CategoryChips, Chips } from "@/components/Chips";
import { RankList } from "@/components/RankList";
import { RegionNav } from "@/components/RegionNav";
import { LIMITS } from "@/config/limits";
import { getCategoryRanking } from "@/lib/data";
import { ListMark } from "@/components/BackNav";
import { DICT, formatTime, hasLocale, type Locale } from "@/lib/i18n";
import { TREND, worldKindTabs } from "@/lib/trendText";
import { languages } from "@/lib/seo";

// 카테고리별 전 세계 순위: /ko/category/sports
type Props = PageProps<"/[locale]/category/[slug]">;

const find = (slug: string) => CATEGORY_PAGES.find((c) => c.slug === slug);

export function generateStaticParams() {
  return CATEGORY_PAGES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const c = find(slug);
  if (!c || !hasLocale(locale)) return { robots: { index: false } };
  const t = DICT[locale];
  const data = await getCategoryRanking(c.slug, locale, LIMITS.category);
  const top = data.items.slice(0, 5).map((it) => it.title);
  const path = (l: string) => `/${l}/category/${c.slug}`;
  return {
    title: t.categoryHeading(c.name[locale]),
    description: top.length ? t.metaCategory(c.name[locale], top) : undefined,
    alternates: { canonical: path(locale), languages: languages((l) => path(l)) },
  };
}

async function Content({ params, locale }: { params: Props["params"]; locale: Locale }) {
  const { slug } = await params;
  const c = find(slug);
  if (!c) notFound();
  const t = DICT[locale];
  const data = await getCategoryRanking(c.slug, locale, LIMITS.category);
  return (
    <>
      <section className="px-5 pt-3 pb-2">
        <ListMark label={t.categoryHeading(c.name[locale])} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{t.categoryHeading(c.name[locale])}</h1>
        <p className="mt-2 text-xs text-faint">
          {t.categorySub}
          {data.collectedAt && ` · ${formatTime(data.collectedAt, locale)}`}
        </p>
      </section>
      <CategoryChips locale={locale} active={c.slug} variant="text" />
      <RankList items={data.items} locale={locale} firstScreen={LIMITS.globalFirstScreen} summaries={3} mode="world" />
    </>
  );
}

export default async function CategoryPage({ params }: Props) {
  const l = await rootLocale();
  const locale: Locale = hasLocale(l) ? l : "en";
  return (
    <>
      <RegionNav locale={locale} active="world" />
      <Chips chips={worldKindTabs(locale)} active="search" label={TREND[locale].nav} />
      <Suspense fallback={<CategoryChips locale={locale} active="" variant="text" />}>
        <Content params={params} locale={locale} />
      </Suspense>
    </>
  );
}
