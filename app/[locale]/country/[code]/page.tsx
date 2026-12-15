import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { Suspense } from "react";
import { COUNTRY_CODES, getCountry } from "@/config/countries";
import { LIMITS, LOCALES } from "@/config/limits";
import { RankList } from "@/components/RankList";
import { RegionTabs } from "@/components/RegionTabs";
import { getCountryRanking } from "@/lib/data";
import { DICT, formatTime, hasLocale, type Locale } from "@/lib/i18n";

type Props = PageProps<"/[locale]/country/[code]">;

export function generateStaticParams() {
  return COUNTRY_CODES.map((c) => ({ code: c.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, code } = await params;
  const c = getCountry(code.toUpperCase());
  if (!c || !hasLocale(locale)) return { robots: { index: false } };
  const path = (l: string) => `/${l}/country/${code}`;
  return {
    title: DICT[locale].countryHeading(c.name[locale]),
    alternates: { canonical: path(locale), languages: Object.fromEntries(LOCALES.map((l) => [l, path(l)])) },
  };
}

async function Content({ params, locale }: { params: Props["params"]; locale: Locale }) {
  const { code } = await params;
  const t = DICT[locale];
  const c = getCountry(code.toUpperCase());
  if (!c) return <p className="px-5 py-10 text-muted">{t.noData}</p>;
  const data = await getCountryRanking(c.code, locale, LIMITS.country);
  return (
    <>
      <RegionTabs locale={locale} active={c.code} />
      <section className="px-5 pt-7 pb-2">
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{t.countryHeading(c.name[locale])}</h1>
        {data.collectedAt && <p className="mt-2 text-xs text-faint">{formatTime(data.collectedAt, locale)}</p>}
      </section>
      <RankList items={data.items} locale={locale} firstScreen={LIMITS.country} summaries={3} mode="country" />
    </>
  );
}

export default async function CountryPage({ params }: Props) {
  const l = await rootLocale();
  const locale: Locale = hasLocale(l) ? l : "en";
  return (
    <Suspense fallback={<RegionTabs locale={locale} active="" />}>
      <Content params={params} locale={locale} />
    </Suspense>
  );
}
