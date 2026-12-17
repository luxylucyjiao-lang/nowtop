import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { REGION_CODES, isLite, getRegion, portalsFor, type Portal } from "@/config/countries";
import { LOCALES } from "@/config/limits";

import { CountryView, countryHeading, countryTopTitles } from "@/components/CountryView";
import { portalName } from "@/lib/trendText";
import { RegionTabs } from "@/components/RegionTabs";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";

// 나라별 플랫폼 순위: /ko/country/jp/youtube
type Props = PageProps<"/[locale]/country/[code]/[source]">;

function validSource(code: string, source: string): Portal | null {
  return (portalsFor(code) as string[]).includes(source) && portalsFor(code).length > 1 ? (source as Portal) : null;
}

export function generateStaticParams() {
  // 가벼운 나라는 배포 때 미리 만들지 않고 처음 열 때 만든다 (배포 시간)
  return REGION_CODES.filter((c) => !isLite(c)).flatMap((c) =>
    portalsFor(c).length > 1 ? portalsFor(c).map((s) => ({ code: c.toLowerCase(), source: s })) : [],
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, code, source } = await params;
  const c = getRegion(code);
  const s = validSource(code, source);
  if (!c || !s || !hasLocale(locale)) return { robots: { index: false } };
  const t = DICT[locale];
  const path = (l: string) => `/${l}/country/${code}/${s}`;
  const top = await countryTopTitles(c.code, locale, s);
  const heading = countryHeading(locale, c.code, s);
  return {
    title: heading,
    description: top.length ? t.metaCountry(`${c.name[locale]} ${portalName(s, locale)}`, top) : undefined,
    alternates: { canonical: path(locale), languages: Object.fromEntries(LOCALES.map((l) => [l, path(l)])) },
  };
}

async function Content({ params, locale }: { params: Props["params"]; locale: Locale }) {
  const { code, source } = await params;
  const s = validSource(code, source);
  if (!s) notFound();
  return <CountryView code={code} locale={locale} source={s} />;
}

export default async function CountrySourcePage({ params }: Props) {
  const l = await rootLocale();
  const locale: Locale = hasLocale(l) ? l : "en";
  return (
    <Suspense fallback={<RegionTabs locale={locale} active="" />}>
      <Content params={params} locale={locale} />
    </Suspense>
  );
}
