import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { Suspense } from "react";
import { REGION_CODES, isLite, getRegion } from "@/config/countries";
import { LOCALES } from "@/config/limits";
import { CountryView, countryTopTitles } from "@/components/CountryView";
import { RegionTabs } from "@/components/RegionTabs";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";

type Props = PageProps<"/[locale]/country/[code]">;

export function generateStaticParams() {
  // 가벼운 나라는 배포 때 미리 만들지 않고 처음 열 때 만든다 (배포 시간)
  return REGION_CODES.filter((c) => !isLite(c)).map((c) => ({ code: c.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, code } = await params;
  const c = getRegion(code);
  if (!c || !hasLocale(locale)) return { robots: { index: false } };
  const path = (l: string) => `/${l}/country/${code}`;
  const top = await countryTopTitles(c.code, locale);
  return {
    title: DICT[locale].countryHeading(c.name[locale]),
    description: top.length ? DICT[locale].metaCountry(c.name[locale], top) : undefined,
    alternates: { canonical: path(locale), languages: Object.fromEntries(LOCALES.map((l) => [l, path(l)])) },
  };
}

async function Content({ params, locale }: { params: Props["params"]; locale: Locale }) {
  const { code } = await params;
  return <CountryView code={code} locale={locale} />;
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
