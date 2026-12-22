// 대륙별 순위 화면 (검색 순위 / 트렌드 콘텐츠). 전 세계 순위와 같은 계산을 그 대륙 나라들의 목록으로만 한다
import Link from "@/components/Link";
import { Chips } from "@/components/Chips";
import { ListMark } from "@/components/BackNav";
import { RankList } from "@/components/RankList";
import { RegionNav } from "@/components/RegionNav";
import { LIMITS } from "@/config/limits";
import type { Continent } from "@/config/countries";
import { CONTINENT_TEXT, continentHref, continentName } from "@/lib/continentText";
import { getContinentRanking } from "@/lib/data";
import { DICT, formatTime, type Locale } from "@/lib/i18n";
import { TREND } from "@/lib/trendText";

export async function ContinentView({ locale, continent, kind }: { locale: Locale; continent: Continent; kind: "search" | "trend" }) {
  const t = DICT[locale];
  const x = CONTINENT_TEXT[locale];
  const name = continentName(continent, locale);
  const data = await getContinentRanking(continent, kind, locale, LIMITS.globalMax);
  const heading = kind === "search" ? x.search(name) : x.trend(name);
  return (
    <>
      <RegionNav locale={locale} active="world" />
      <Chips
        chips={[
          { key: "search", label: TREND[locale].searchTab, href: continentHref(locale, continent) },
          { key: "trend", label: TREND[locale].trendTab, href: continentHref(locale, continent, true) },
        ]}
        active={kind}
        label={TREND[locale].nav}
      />
      <section className="px-5 pt-3 pb-1">
        <ListMark label={t.backToWorld} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">
          {heading[0]}
          <br />
          {heading[1]}
        </h1>
        <p className="mt-2 text-xs text-faint">
          {x.sub(name)}
          {data.collectedAt && ` · ${formatTime(data.collectedAt, locale)}`}
          {" · "}
          <Link href={`/${locale}/about`} className="underline underline-offset-2 hover:text-fg">
            {t.rankingGuide}
          </Link>
        </p>
      </section>
      {data.items.length ? (
        <RankList items={data.items} locale={locale} firstScreen={LIMITS.globalFirstScreen} summaries={3} mode="world" />
      ) : (
        <p className="px-5 py-10 text-muted">{x.empty}</p>
      )}
    </>
  );
}
