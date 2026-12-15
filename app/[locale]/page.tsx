import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LIMITS, LOCALES } from "@/config/limits";
import { CategoryChips } from "@/components/Chips";
import { Highlights } from "@/components/Highlights";
import { RankList } from "@/components/RankList";
import { RegionTabs } from "@/components/RegionTabs";
import { getGlobalRanking } from "@/lib/data";
import { ListMark } from "@/components/BackNav";
import { DICT, formatTime, hasLocale } from "@/lib/i18n";

// 종합 순위는 100위까지 계산해 두고, 목록은 50위까지 보여준다 ("새로 떠오른 것"은 100위 안에서 찾음)
const FETCH = LIMITS.globalMax * 2;

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const data = await getGlobalRanking(locale, FETCH);
  const top = data.items.slice(0, 5).map((it) => it.title);
  return {
    description: top.length ? DICT[locale].metaHome(top) : undefined,
    alternates: {
      canonical: `/${locale}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])),
    },
  };
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const t = DICT[locale];
  const data = await getGlobalRanking(locale, FETCH);

  return (
    <>
      <RegionTabs locale={locale} active="world" />
      <section className="px-5 pt-5 pb-1">
        <ListMark label={t.backToWorld} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">
          {t.heading[0]}
          <br />
          {t.heading[1]}
        </h1>
        {data.computedAt && (
          <p className="mt-2 text-xs text-faint">
            {t.basis(formatTime(data.computedAt, locale), data.countries, data.sources)}
            {" · "}
            <Link href={`/${locale}/about`} className="underline underline-offset-2 hover:text-fg">
              {t.rankingGuide}
            </Link>
          </p>
        )}
      </section>
      <CategoryChips locale={locale} active="all" />
      <RankList
        items={data.items.slice(0, LIMITS.globalMax)}
        locale={locale}
        firstScreen={LIMITS.globalFirstScreen}
        summaries={3}
        mode="world"
        asOf={data.computedAt}
      />
      <Highlights items={data.items} locale={locale} asOf={data.computedAt} firstScreen={LIMITS.globalFirstScreen} />
    </>
  );
}
