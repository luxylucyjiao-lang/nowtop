import Link from "next/link";
import { CategoryChips, Chips, findCategory } from "@/components/Chips";
import { TRENDING, getRegion, portalsFor, type Portal } from "@/config/countries";
import { LIMITS } from "@/config/limits";
import { SOURCES } from "@/config/sources";
import { RankList } from "@/components/RankList";
import { RegionNav } from "@/components/RegionNav";
import { getCountryRanking } from "@/lib/data";
import { ListMark } from "@/components/BackNav";
import { DICT, formatDay, formatTime, type Locale } from "@/lib/i18n";
import { OVERLAP } from "@/lib/overlapText";
import { countryPath } from "@/lib/paths";
import { TREND, portalName } from "@/lib/trendText";

export { countryPath };


export function countryHeading(locale: Locale, code: string, source?: Portal, category?: string) {
  const t = DICT[locale];
  const c = getRegion(code);
  if (!c) return "";
  const cat = category ? findCategory(category)?.name[locale] : undefined;
  const src = source ? portalName(source, locale) : undefined;
  if (cat) return t.countryCategoryHeading(c.name[locale], cat, src);
  if (source === TRENDING) return TREND[locale].countryHeading(c.name[locale]);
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
  source?: Portal;
  category?: string;
}) {
  const t = DICT[locale];
  const c = getRegion(code);
  if (!c) return <p className="px-5 py-10 text-muted">{t.noData}</p>;
  const data = await getCountryRanking(c.code, locale, LIMITS.country, source, category);
  const platforms = portalsFor(c.code);
  const tabs = [
    { key: "all", label: t.allSources, href: countryPath(locale, c.code, undefined, category) },
    ...platforms.map((s) => ({ key: s, label: portalName(s, locale), href: countryPath(locale, c.code, s, category) })),
  ];
  const twoRows = platforms.length > 1;
  return (
    <>
      <RegionNav locale={locale} active={c.code} />
      <section className="px-5 pt-7 pb-2">
        <ListMark label={countryHeading(locale, c.code, source, category)} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{countryHeading(locale, c.code, source, category)}</h1>
        {data.collectedAt && (
          <p className="mt-2 text-xs text-faint">
            {source && source !== TRENDING && SOURCES[source].intervalHours >= 24 ? formatDay(data.collectedAt, locale) : formatTime(data.collectedAt, locale)}
          </p>
        )}
      </section>
      {twoRows && <Chips chips={tabs} active={source ?? "all"} label={t.platformNav} />}
      <CategoryChips
        locale={locale}
        active={category ?? "all"}
        allHref={countryPath(locale, c.code, source)}
        hrefFor={(slug) => countryPath(locale, c.code, source, slug)}
        variant={twoRows ? "text" : "tabs"}
        only={data.categories}
      />
      {data.only.length > 0 && (
        <section className="border-b border-line px-5 pt-5 pb-4">
          <h2 className="text-[13px] font-semibold">{OVERLAP[locale].onlyTitle(c.name[locale])}</h2>
          <p className="mt-0.5 text-xs text-faint">{OVERLAP[locale].onlyNote}</p>
          <ul className="mt-2">
            {data.only.map((it) => (
              <li key={it.slug} className="py-1 text-[15px] leading-snug">
                <Link href={`/${locale}/keyword/${encodeURIComponent(it.slug)}`} className="font-medium hover:underline hover:underline-offset-4">
                  {it.title}
                </Link>
                {it.tagline && <span className="ml-2 text-[13px] text-muted">{it.tagline}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {data.items.length ? (
        <RankList items={data.items} locale={locale} firstScreen={LIMITS.country} summaries={3} mode="country" />
      ) : (
        <p className="px-5 py-10 text-[15px] text-muted">{t.noCategoryItems}</p>
      )}
    </>
  );
}

// 페이지 설명(meta description)용 상위 키워드
export async function countryTopTitles(code: string, locale: Locale, source?: Portal, category?: string) {
  const data = await getCountryRanking(code.toUpperCase(), locale, LIMITS.country, source, category);
  return data.items.slice(0, 5).map((it) => it.title);
}
