import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContinentView } from "@/components/ContinentView";
import { CONTINENTS } from "@/config/countries";
import { LOCALES } from "@/config/limits";
import { CONTINENT_TEXT, continentName, isContinent } from "@/lib/continentText";
import { hasLocale } from "@/lib/i18n";

// 대륙별 검색 순위 (그 대륙 나라 2곳 이상에서 뜬 것)
type Props = PageProps<"/[locale]/region/[continent]">;

export function generateStaticParams() {
  return CONTINENTS.map((c) => ({ continent: c.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, continent } = await params;
  if (!hasLocale(locale) || !isContinent(continent)) return {};
  const h = CONTINENT_TEXT[locale].search(continentName(continent, locale));
  const path = (l: string) => `/${l}/region/${continent}`;
  return {
    title: `${h[0]} ${h[1]}`,
    description: CONTINENT_TEXT[locale].sub(continentName(continent, locale)),
    alternates: { canonical: path(locale), languages: Object.fromEntries(LOCALES.map((l) => [l, path(l)])) },
  };
}

export default async function Page({ params }: Props) {
  const { locale, continent } = await params;
  if (!hasLocale(locale) || !isContinent(continent)) notFound();
  return <ContinentView locale={locale} continent={continent} kind="search" />;
}