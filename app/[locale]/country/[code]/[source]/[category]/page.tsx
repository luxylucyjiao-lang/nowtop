import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CATEGORY_PAGES, findCategory } from "@/components/Chips";
import { CountryView, countryHeading, countryPath, countryTopTitles } from "@/components/CountryView";
import { RegionTabs } from "@/components/RegionTabs";
import { getRegion, sourcesFor } from "@/config/countries";
import { LOCALES } from "@/config/limits";
import type { SourceId } from "@/config/sources";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";

// 나라별 카테고리 순위: /ko/country/kr/all/sports (종합), /ko/country/kr/youtube/sports (플랫폼 하나)
type Props = PageProps<"/[locale]/country/[code]/[source]/[category]">;

// "all"은 모든 플랫폼 합산. 플랫폼이 하나뿐인 곳(중국)은 "all"만 허용
function parse(code: string, source: string, category: string) {
  const c = getRegion(code);
  const cat = findCategory(category);
  if (!c || !cat) return null;
  if (source === "all") return { code: c.code, source: undefined, category: cat.slug };
  const list = sourcesFor(c.code) as string[];
  if (list.length > 1 && list.includes(source)) return { code: c.code, source: source as SourceId, category: cat.slug };
  return null;
}

// 배포할 때는 주요 나라의 종합 카테고리 페이지만 미리 만든다 (나머지는 처음 열 때 만들고 저장)
export function generateStaticParams() {
  return ["kr", "us", "jp"].flatMap((code) => CATEGORY_PAGES.map((c) => ({ code, source: "all", category: c.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, code, source, category } = await params;
  const p = parse(code, source, category);
  if (!p || !hasLocale(locale)) return { robots: { index: false } };
  const t = DICT[locale];
  const heading = countryHeading(locale, p.code, p.source, p.category);
  const top = await countryTopTitles(p.code, locale, p.source, p.category);
  const path = (l: string) => countryPath(l, p.code, p.source, p.category);
  return {
    title: heading,
    description: top.length ? t.metaCountry(heading.replace(/ 인기$| trends.*$/, ""), top) : undefined,
    alternates: { canonical: path(locale), languages: Object.fromEntries(LOCALES.map((l) => [l, path(l)])) },
  };
}

async function Content({ params, locale }: { params: Props["params"]; locale: Locale }) {
  const { code, source, category } = await params;
  const p = parse(code, source, category);
  if (!p) notFound();
  return <CountryView code={p.code} locale={locale} source={p.source} category={p.category} />;
}

export default async function CountryCategoryPage({ params }: Props) {
  const l = await rootLocale();
  const locale: Locale = hasLocale(l) ? l : "en";
  return (
    <Suspense fallback={<RegionTabs locale={locale} active="" />}>
      <Content params={params} locale={locale} />
    </Suspense>
  );
}
