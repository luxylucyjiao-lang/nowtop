import Link from "next/link";
import { getRegion, sourcesFor } from "@/config/countries";
import { LIMITS } from "@/config/limits";
import { SOURCES, type SourceId } from "@/config/sources";
import { RankList } from "@/components/RankList";
import { RegionTabs } from "@/components/RegionTabs";
import { getCountryRanking } from "@/lib/data";
import { DICT, formatTime, type Locale } from "@/lib/i18n";

// 나라별 페이지 본문: 종합(모든 플랫폼 합산) 또는 플랫폼 하나
export async function CountryView({ code, locale, source }: { code: string; locale: Locale; source?: SourceId }) {
  const t = DICT[locale];
  const c = getRegion(code);
  if (!c) return <p className="px-5 py-10 text-muted">{t.noData}</p>;
  const data = await getCountryRanking(c.code, locale, LIMITS.country, source);
  const platforms = sourcesFor(c.code);
  const heading = source ? t.countrySourceHeading(c.name[locale], SOURCES[source].name[locale]) : t.countryHeading(c.name[locale]);
  const base = `/${locale}/country/${c.code.toLowerCase()}`;
  const tabs = [
    { key: "all", label: t.allSources, href: base },
    ...platforms.map((s) => ({ key: s, label: SOURCES[s].name[locale], href: `${base}/${s}` })),
  ];
  const active = source ?? "all";
  return (
    <>
      <RegionTabs locale={locale} active={c.code} />
      <section className="px-5 pt-7 pb-2">
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{heading}</h1>
        {data.collectedAt && <p className="mt-2 text-xs text-faint">{formatTime(data.collectedAt, locale)}</p>}
      </section>
      {platforms.length > 1 && (
        <nav className="flex gap-2 overflow-x-auto px-5 pt-2 pb-3 text-[13px] whitespace-nowrap">
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={tab.key === active ? "page" : undefined}
              className={
                tab.key === active
                  ? "rounded-full border border-fg px-3 py-1 text-fg"
                  : "rounded-full border border-line px-3 py-1 text-muted hover:border-fg hover:text-fg"
              }
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      )}
      <RankList items={data.items} locale={locale} firstScreen={LIMITS.country} summaries={3} mode="country" />
    </>
  );
}

// 페이지 설명(meta description)용 상위 키워드
export async function countryTopTitles(code: string, locale: Locale, source?: SourceId) {
  const data = await getCountryRanking(code.toUpperCase(), locale, LIMITS.country, source);
  return data.items.slice(0, 5).map((it) => it.title);
}
