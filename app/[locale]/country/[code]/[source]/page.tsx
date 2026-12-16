import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { REGION_CODES, getRegion, portalsFor } from "@/config/countries";
import { LOCALES } from "@/config/limits";
import { SOURCES, type SourceId } from "@/config/sources";
import { CountryView, countryTopTitles } from "@/components/CountryView";
import { RegionTabs } from "@/components/RegionTabs";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";

// 나라별 플랫폼 순위: /ko/country/jp/youtube
type Props = PageProps<"/[locale]/country/[code]/[source]">;

function validSource(code: string, source: string): SourceId | null {
  return (portalsFor(code) as string[]).includes(source) && portalsFor(code).length > 1 ? (source as SourceId) : null;
}

export function generateStaticParams() {
  return REGION_CODES.flatMap((c) =>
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
  const heading = t.countrySourceHeading(c.name[locale], SOURCES[s].name[locale]);
  return {
    title: heading,
    description: top.length ? t.metaCountry(`${c.name[locale]} ${SOURCES[s].name[locale]}`, top) : undefined,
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
