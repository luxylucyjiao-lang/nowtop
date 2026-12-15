import { CategoryChips, Chips, findCategory } from "@/components/Chips";
import { getRegion, sourcesFor } from "@/config/countries";
import { LIMITS } from "@/config/limits";
import { SOURCES, type SourceId } from "@/config/sources";
import { RankList } from "@/components/RankList";
import { RegionTabs } from "@/components/RegionTabs";
import { getCountryRanking } from "@/lib/data";
import { ListMark } from "@/components/BackNav";
import { DICT, formatTime, type Locale } from "@/lib/i18n";

// 나라 페이지 주소: /ko/country/kr (종합), /ko/country/kr/youtube (플랫폼),
// /ko/country/kr/all/sports (종합+카테고리), /ko/country/kr/youtube/sports (플랫폼+카테고리)
export function countryPath(locale: string, code: string, source?: string, category?: string) {
  const base = `/${locale}/country/${code.toLowerCase()}`;
  if (category) return `${base}/${source ?? "all"}/${category}`;
  return source ? `${base}/${source}` : base;
}

export function countryHeading(locale: Locale, code: string, source?: SourceId, category?: string) {
  const t = DICT[locale];
  const c = getRegion(code);
  if (!c) return "";
  const cat = category ? findCategory(category)?.name[locale] : undefined;
  const src = source ? SOURCES[source].name[locale] : undefined;
  if (cat) return t.countryCategoryHeading(c.name[locale], cat, src);
  return src ? t.countrySourceHeading(c.name[locale], src) : t.countryHeading(c.name[locale]);
}

// 나라별 페이지 본문: 플랫폼(종합 또는 하나) × 카테고리(전체 또는 하나)
export async function CountryView({
  code,
  locale,
  source,
  category,
}: {
  code: string;
  locale: Locale;
  source?: SourceId;
  category?: string;
}) {
  const t = DICT[locale];
  const c = getRegion(code);
  if (!c) return <p className="px-5 py-10 text-muted">{t.noData}</p>;
  const data = await getCountryRanking(c.code, locale, LIMITS.country, source, category);
  const platforms = sourcesFor(c.code);
  const tabs = [
    { key: "all", label: t.allSources, href: countryPath(locale, c.code, undefined, category) },
    ...platforms.map((s) => ({ key: s, label: SOURCES[s].name[locale], href: countryPath(locale, c.code, s, category) })),
  ];
  const twoRows = platforms.length > 1;
  return (
    <>
      <RegionTabs locale={locale} active={c.code} />
      <section className="px-5 pt-7 pb-2">
        <ListMark label={countryHeading(locale, c.code, source, category)} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{countryHeading(locale, c.code, source, category)}</h1>
        {data.collectedAt && <p className="mt-2 text-xs text-faint">{formatTime(data.collectedAt, locale)}</p>}
      </section>
      {twoRows && <Chips chips={tabs} active={source ?? "all"} label={t.platformNav} />}
      <CategoryChips
        locale={locale}
        active={category ?? "all"}
        allHref={countryPath(locale, c.code, source)}
        hrefFor={(slug) => countryPath(locale, c.code, source, slug)}
        variant={twoRows ? "text" : "tabs"}
      />
      {data.items.length ? (
        <RankList items={data.items} locale={locale} firstScreen={LIMITS.country} summaries={3} mode="country" />
      ) : (
        <p className="px-5 py-10 text-[15px] text-muted">{t.noCategoryItems}</p>
      )}
    </>
  );
}

// 페이지 설명(meta description)용 상위 키워드
export async function countryTopTitles(code: string, locale: Locale, source?: SourceId, category?: string) {
  const data = await getCountryRanking(code.toUpperCase(), locale, LIMITS.country, source, category);
  return data.items.slice(0, 5).map((it) => it.title);
}
