import type { Metadata } from "next";
import Link from "@/components/Link";
import { Suspense } from "react";
import { TRENDING, getRegion, portalsFor } from "@/config/countries";
import { MUSIC_CHARTS, isSearch, isTrend, type SourceId } from "@/config/sources";
import { TREND } from "@/lib/trendText";
import { SITE, languages } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";

// "○○ 위키백과 1위"를 누르면 그 나라의 위키백과 순위 탭으로 바로 간다 (종합 탭은 순위가 달라 헷갈림).
// 출처가 하나뿐인 나라는 플랫폼 탭이 없으므로 나라 페이지로
function sourceHref(locale: string, scope: string, source: string) {
  const base = `/${locale}/country/${scope.toLowerCase()}`;
  const list = portalsFor(scope) as string[];
  // 유튜브·애플 뮤직에서 뜬 것은 그 나라 "트렌드 콘텐츠" 탭으로 (곡 차트는 그 안의 음악)
  if (isTrend(source as SourceId) && list.includes(TRENDING))
    return MUSIC_CHARTS.includes(source as SourceId) ? `${base}/${TRENDING}/music` : `${base}/${TRENDING}`;
  return list.length > 1 && list.includes(source) ? `${base}/${source}` : base;
}
import { SOURCES } from "@/config/sources";
import { categoryName } from "@/components/RankList";
import { BackLink } from "@/components/BackNav";
import { DetailNav } from "@/components/DetailNav";
import { RegionTabs } from "@/components/RegionTabs";
import { ShareBar } from "@/components/ShareBar";
import { OriginalSearch, SearchLinks } from "@/components/SearchLinks";
import { QUICK_COUNTRIES } from "@/components/RegionNav";
import { getAllSlugs, getPastSlugs, getTopCountries, getTopicDetail } from "@/lib/data";
import { wikiViews } from "@/lib/wikiText";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";

type Props = PageProps<"/[locale]/keyword/[slug]">;

// 시리즈 문구: 시리즈 페이지의 하위 항목 제목, 한 편 페이지의 "시리즈:" 앞말
const SERIES: Record<Locale, { entries: string; partOf: string }> = {
  ko: { entries: "이 시리즈의 항목", partOf: "시리즈" },
  en: { entries: "In this series", partOf: "Series" },
  ja: { entries: "このシリーズの作品", partOf: "シリーズ" },
  zh: { entries: "本系列作品", partOf: "系列" },
  es: { entries: "En esta saga", partOf: "Saga" },
  pt: { entries: "Nesta série", partOf: "Série" },
  id: { entries: "Dalam seri ini", partOf: "Seri" },
  de: { entries: "In dieser Reihe", partOf: "Reihe" },
  fr: { entries: "Dans cette saga", partOf: "Saga" },
};

// 지금 어느 목록에도 없는 지난 이슈 (페이지는 계속 열린다)
const PAST: Record<Locale, (date: string) => string> = {
  ko: (d) => `지금은 순위에 없습니다 · 마지막으로 뜬 때 ${d}`,
  en: (d) => `Not trending right now · last seen ${d}`,
  ja: (d) => `現在はランキング外 · 最後に話題になった日 ${d}`,
  zh: (d) => `目前不在榜单上 · 最后上榜 ${d}`,
  es: (d) => `Ahora no está en tendencia · visto por última vez el ${d}`,
  pt: (d) => `Fora das tendências agora · visto pela última vez em ${d}`,
  id: (d) => `Sedang tidak tren · terakhir terlihat ${d}`,
  de: (d) => `Derzeit nicht im Trend · zuletzt gesehen am ${d}`,
  fr: (d) => `Pas en tendance actuellement · vu pour la dernière fois le ${d}`,
};

function decode(s: string) {
  try {
    return s.includes("%") ? decodeURIComponent(s) : s;
  } catch {
    return s;
  }
}

// 지금 어느 목록에든 있는 이슈를 모두 만든다. 상위 이슈는 파일로, 나머지는 R2 묶음으로 올린다 (scripts/site.mts)
export async function generateStaticParams() {
  const now = (await getAllSlugs()).slice(0, Number(process.env.KEYWORD_MAX) || undefined);
  return [...new Set([...now, ...(await getPastSlugs())])].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale: Locale = hasLocale(l) ? l : "en";
  const d = await getTopicDetail(decode(slug), locale);
  if (!d) return { robots: { index: false } };
  const path = (x: string) => `/${x}/keyword/${encodeURIComponent(d.slug)}`;
  return {
    title: d.title,
    description: d.summary ?? (d.countryCount ? DICT[locale].searchedIn(d.countryCount) : d.title),
    alternates: { canonical: path(locale), languages: languages((x) => path(x)) },
    // 설명 없는 페이지, 한 곳에서만 잠깐 뜬 이슈는 검색엔진 색인에서 제외 (얇은 페이지 방지). 사람은 그대로 볼 수 있다
    robots: d.indexable ? undefined : { index: false },
  };
}

async function Detail({ params }: { params: Props["params"] }) {
  const { locale: l, slug } = await params;
  const locale: Locale = hasLocale(l) ? l : "en";
  const t = DICT[locale];
  const d = await getTopicDetail(decode(slug), locale);
  if (!d) return <p className="px-5 py-10 text-muted">{t.notFound}</p>;

  // 검색된 곳(구글 트렌드·바이두 먼저, 그다음 위키백과)과 트렌드 콘텐츠(유튜브·애플 뮤직)를 나눠 보여 준다
  const search = d.appearances
    .filter((a) => isSearch(a.source))
    .sort((a, b) => SOURCES[b.source].weight - SOURCES[a.source].weight || a.rank - b.rank);
  const trend = d.appearances.filter((a) => !isSearch(a.source));
  const groups = [
    { label: t.whereTrending, list: search },
    { label: TREND[locale].trendTab, list: trend },
  ].filter((g) => g.list.length);
  const searchCountries = new Set(search.filter((a) => !a.foreign).map((a) => a.scope)).size; // 외국인 검색은 나라 수에 세지 않는다
  const cat = categoryName(d.category, locale);
  return (
    <article>
      {/* 홈 › (시리즈 ›) 이 이슈 경로 */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { name: t.backToWorld, url: `${SITE}/${locale}` },
            ...(d.series ? [{ name: d.series.title, url: `${SITE}/${locale}/keyword/${encodeURIComponent(d.series.slug)}` }] : []),
            { name: d.title, url: `${SITE}/${locale}/keyword/${encodeURIComponent(d.slug)}` },
          ].map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, item: x.url })),
        }}
      />
      <div className="px-5 pt-4">
        {(cat || d.series) && (
        <div className="mb-2 text-xs text-faint">
          {cat}
          {d.series && (
            <>
              {cat ? " · " : ""}
              {SERIES[locale].partOf}:{" "}
              <Link href={`/${locale}/keyword/${encodeURIComponent(d.series.slug)}`} className="underline underline-offset-2 hover:text-fg">
                {d.series.title}
              </Link>
            </>
          )}
        </div>
        )}
        <h1 className="font-serif text-[30px] leading-[1.3] font-bold">{d.title}</h1>
        <p className="mt-2 text-[13px] text-faint">
          {[d.englishName && d.englishName !== d.title ? d.englishName : null, searchCountries ? t.searchedIn(searchCountries) : null].filter(Boolean).join(" · ")}
          <OriginalSearch locale={locale} title={d.title} hits={d.hits} prefix=" · " />
        </p>
      </div>

      {d.appearances.length === 0 && d.lastSeen && (
        <p className="px-5 pt-4 text-[13px] text-muted">
          {PAST[locale](new Date(d.lastSeen).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }))}
        </p>
      )}
      {d.summary && (
        <>
          <p className="px-5 pt-6 font-serif text-[17px] leading-[1.9]">{d.summary}</p>
          <p className="px-5 pt-3 text-xs text-faint">{d.news.length ? t.aiNote : t.aiNoteNoNews}</p>
        </>
      )}
      <SearchLinks locale={locale} title={d.title} hits={d.hits} />

      {d.children.length > 0 && (
        <section className="mx-5 mt-6 border-t border-line pt-5">
          <h2 className="text-[13px] font-semibold">{SERIES[locale].entries}</h2>
          <ul className="mt-2">
            {d.children.map((k) => (
              <li key={k.slug} className="py-2">
                <Link href={`/${locale}/keyword/${encodeURIComponent(k.slug)}`} className="text-[15px] font-semibold hover:underline">
                  {k.title}
                </Link>
                {k.summary && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{k.summary}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {d.news.length > 0 && (
        <section className="mx-5 mt-6 border-t border-line pt-5">
          <h2 className="text-[13px] font-semibold">{t.relatedNews}</h2>
          <ul className="mt-2">
            {d.news.map((n) => (
              <li key={n.url} className="py-2.5">
                <a href={n.url} target="_blank" rel="noopener noreferrer nofollow" className="text-[15px] leading-snug hover:underline">
                  {n.title}
                </a>
                {n.publisher && <div className="mt-0.5 text-xs text-faint">{n.publisher}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {groups.map((g) => (
        <section key={g.label} className="mx-5 mt-6 border-t border-line pt-5">
          <h2 className="text-[13px] font-semibold">{g.label}</h2>
          <ul className="mt-2 text-[15px] leading-[2] text-muted">
            {g.list.slice(0, 8).map((a) => (
              <li key={`${a.source}-${a.scope}`}>
                <Link href={sourceHref(locale, a.scope, a.source)} className="hover:text-fg hover:underline">
                  {/* 구글 트렌드는 순위가 아니라 대략적인 검색 수만 주므로 그것을 보여 준다 (구글 화면과 대조할 수 있게) */}
                  {a.traffic
                    ? t.searchesIn(getRegion(a.scope)?.name[locale] ?? a.scope, SOURCES[a.source].name[locale], a.traffic)
                    : t.rankIn(getRegion(a.scope)?.name[locale] ?? a.scope, SOURCES[a.source].name[locale], a.rank)}
                </Link>
                {a.wiki && <span className="text-faint"> · {wikiViews(a.wiki, locale)}</span>}
                {a.foreign && <span className="text-faint"> · {t.foreignNote}</span>}
              </li>
            ))}
          </ul>
          {g.list.length > 8 && <p className="text-sm text-faint">{t.othersN(g.list.length - 8)}</p>}
        </section>
      ))}

      {d.terms.length > 0 && (
        <p className="mx-5 mt-6 border-t border-line pt-5 text-xs leading-relaxed text-faint">
          {t.originalTerm}: {d.terms.join(", ")}
        </p>
      )}
      <ShareBar locale={locale} title={d.title} labels={{ share: t.share, copyLink: t.copyLink, copied: t.copied }} />
    </article>
  );
}

// 위쪽 메뉴: 바로가기 나라는 서버가 최신 순위로 고르고, 어느 목록에서 왔는지는 브라우저가 채운다
async function TopNav({ locale }: { locale: Locale }) {
  return <DetailNav locale={locale} quick={await getTopCountries(QUICK_COUNTRIES)} />;
}

export default async function KeywordPage({ params }: Props) {
  const { locale: l } = await params;
  const locale: Locale = hasLocale(l) ? l : "en";
  return (
    <>
      <Suspense fallback={<RegionTabs locale={locale} active="world" />}>
        <TopNav locale={locale} />
      </Suspense>
      <div className="px-5 pt-3 text-[13px] text-faint">
        <BackLink locale={locale} fallbackLabel={DICT[locale].backToWorld} />
      </div>
      <Suspense fallback={<div className="h-64" />}>
        <Detail params={params} />
      </Suspense>
    </>
  );
}
