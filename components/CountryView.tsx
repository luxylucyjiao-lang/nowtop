import Link from "@/components/Link";
import { CategoryFilter } from "@/components/CategoryFilter";
import { CATEGORY_PAGES, Chips } from "@/components/Chips";
import { TRENDING, getRegion, portalsFor, sourcesFor, type Portal } from "@/config/countries";
import { LIMITS } from "@/config/limits";
import { SOURCES } from "@/config/sources";
import { RankList } from "@/components/RankList";
import { RegionNav } from "@/components/RegionNav";
import { getCountryRanking } from "@/lib/data";
import { ListMark } from "@/components/BackNav";
import { DICT, formatDay, formatTime, type Locale } from "@/lib/i18n";
import { OVERLAP } from "@/lib/overlapText";
import { countryPath } from "@/lib/paths";
import { TITLE } from "@/lib/titleText";
import { TREND, portalName } from "@/lib/trendText";

export { countryPath };


export function countryHeading(locale: Locale, code: string, source?: Portal) {
  const t = DICT[locale];
  const c = getRegion(code);
  if (!c) return "";
  if (source === TRENDING) return TREND[locale].countryHeading(c.name[locale]);
  if (source === "google-trends") return TITLE[locale].googleH1(c.name[locale]);
  return source ? t.countrySourceHeading(c.name[locale], portalName(source, locale)) : TITLE[locale].countryH1(c.name[locale]);
}

// 검색 결과에 나오는 제목과 소개 글
export async function countryMeta(locale: Locale, code: string, source?: Portal): Promise<{ title: string; description?: string }> {
  const name = getRegion(code)!.name[locale];
  const heading = countryHeading(locale, code, source);
  const top = await countryTopTitles(code, locale, source);
  const used = sourcesFor(code).filter((s) =>
    source === TRENDING ? SOURCES[s].kind === "trend" : source ? s === source : SOURCES[s].kind === "search",
  );
  return {
    title: source === "google-trends" ? TITLE[locale].google(name) : source ? heading : TITLE[locale].country(name),
    description: top.length ? TITLE[locale].meta(heading, top, used.map((s) => SOURCES[s].name[locale])) : undefined,
  };
}

// 나라별 페이지 본문: 플랫폼(종합 또는 하나). 카테고리는 같은 페이지에서 걸러 본다
export async function CountryView({
  code,
  locale,
  source,
}: {
  code: string;
  locale: Locale;
  source?: Portal;
}) {
  const t = DICT[locale];
  const c = getRegion(code);
  if (!c) return <p className="px-5 py-10 text-muted">{t.noData}</p>;
  const data = await getCountryRanking(c.code, locale, LIMITS.country, source);
  const platforms = portalsFor(c.code);
  const tabs = [
    { key: "all", label: t.allSources, href: countryPath(locale, c.code) },
    ...platforms.map((s) => ({ key: s, label: portalName(s, locale), href: countryPath(locale, c.code, s) })),
  ];
  const twoRows = platforms.length > 1;
  // 이 목록에 실제로 있는 카테고리만
  const here = new Set(data.items.map((it) => it.category));
  const cats = [
    { key: "all", label: t.allCategories, href: "#all" },
    ...CATEGORY_PAGES.filter((x) => here.has(x.slug)).map((x) => ({ key: x.slug, label: x.name[locale], href: `#${x.slug}` })),
  ];
  return (
    <>
      <RegionNav locale={locale} active={c.code} />
      <section className="px-5 pt-7 pb-2">
        <ListMark label={countryHeading(locale, c.code, source)} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{countryHeading(locale, c.code, source)}</h1>
        {data.collectedAt && (
          <p className="mt-2 text-xs text-faint">
            {source && source !== TRENDING && SOURCES[source].intervalHours >= 24 ? formatDay(data.collectedAt, locale) : formatTime(data.collectedAt, locale)}
          </p>
        )}
      </section>
      {twoRows && <Chips chips={tabs} active={source ?? "all"} label={t.platformNav} />}
      <CategoryFilter chips={cats} label={t.categoryNav} variant={twoRows ? "text" : "tabs"} />
      {/* 고른 카테고리가 아닌 줄을 숨긴다 (components/CategoryFilter.tsx가 고른 것을 표시) */}
      <style>{cats.slice(1).map((x) => `#rank-filter[data-cat="${x.key}"] li[data-cat]:not([data-cat="${x.key}"])`).join(",") + "{display:none}"}</style>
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
        <div id="rank-filter">
          <RankList items={data.items} locale={locale} firstScreen={LIMITS.country} summaries={3} mode="country" />
        </div>
      ) : (
        <p className="px-5 py-10 text-[15px] text-muted">{t.noData}</p>
      )}
    </>
  );
}

// 소개 글용 상위 키워드
async function countryTopTitles(code: string, locale: Locale, source?: Portal) {
  const data = await getCountryRanking(code.toUpperCase(), locale, LIMITS.country, source);
  return data.items.slice(0, 5).map((it) => it.title);
}
