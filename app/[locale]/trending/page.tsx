import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { CategoryChips, Chips } from "@/components/Chips";
import { ListMark } from "@/components/BackNav";
import { ContinentLinks } from "@/components/ContinentLinks";
import { RankList } from "@/components/RankList";
import { RegionNav } from "@/components/RegionNav";
import { LIMITS } from "@/config/limits";
import { getTrendRanking } from "@/lib/data";
import { DICT, formatTime, hasLocale } from "@/lib/i18n";
import { TREND, worldKindTabs } from "@/lib/trendText";
import { languages } from "@/lib/seo";

// 전 세계 트렌드 콘텐츠: 유튜브 인기 영상·유튜브 음악·애플 뮤직 차트 (검색 순위와 따로 계산)
export async function generateMetadata({ params }: PageProps<"/[locale]/trending">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const data = await getTrendRanking(locale, LIMITS.category);
  const top = data.items.slice(0, 5).map((it) => it.title);
  const x = TREND[locale];
  return {
    title: `${x.heading[0]} ${x.heading[1]}`,
    description: top.length ? x.meta(top) : undefined,
    alternates: { canonical: `/${locale}/trending`, languages: languages((l) => `/${l}/trending`) },
  };
}

export default async function TrendingPage({ params }: PageProps<"/[locale]/trending">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const t = DICT[locale];
  const x = TREND[locale];
  const data = await getTrendRanking(locale, LIMITS.globalMax);
  return (
    <>
      <RegionNav locale={locale} active="world" />
      <Chips chips={worldKindTabs(locale)} active="trend" label={x.nav} />
      <section className="px-5 pt-3 pb-1">
        <ListMark label={x.trendTab} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">
          {x.heading[0]}
          <br />
          {x.heading[1]}
        </h1>
        <p className="mt-2 text-xs text-faint">
          {x.sub}
          {data.collectedAt && ` · ${formatTime(data.collectedAt, locale)}`}
          {" · "}
          <Link href={`/${locale}/about`} className="underline underline-offset-2 hover:text-fg">
            {t.rankingGuide}
          </Link>
        </p>
        <ContinentLinks locale={locale} trend />
      </section>
      <CategoryChips
        locale={locale}
        active="all"
        allHref={`/${locale}/trending`}
        hrefFor={(slug) => `/${locale}/trending/${slug}`}
        variant="text"
        only={data.categories}
      />
      <RankList items={data.items} locale={locale} firstScreen={LIMITS.globalFirstScreen} summaries={3} mode="world" />
    </>
  );
}
