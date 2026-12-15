import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LIMITS, LOCALES } from "@/config/limits";
import { RankList } from "@/components/RankList";
import { RegionTabs } from "@/components/RegionTabs";
import { getGlobalRanking } from "@/lib/data";
import { DICT, formatTime, hasLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  return {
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
  const data = await getGlobalRanking(locale, LIMITS.globalMax);

  return (
    <>
      <RegionTabs locale={locale} active="world" />
      <section className="px-5 pt-7 pb-2">
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">
          {t.heading[0]}
          <br />
          {t.heading[1]}
        </h1>
        {data.computedAt && (
          <p className="mt-2 text-xs text-faint">{t.basis(formatTime(data.computedAt, locale), data.countries, data.sources)}</p>
        )}
      </section>
      <RankList items={data.items} locale={locale} firstScreen={LIMITS.globalFirstScreen} summaries={3} mode="world" />
    </>
  );
}
