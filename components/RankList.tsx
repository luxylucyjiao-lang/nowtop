import Link from "@/components/Link";
import { CATEGORIES } from "@/config/categories";
import { getRegion } from "@/config/countries";
import { SOURCES } from "@/config/sources";
import type { RankItem } from "@/lib/data";
import { DICT, type Locale } from "@/lib/i18n";
import { OVERLAP } from "@/lib/overlapText";
import { wikiDay, wikiViews } from "@/lib/wikiText";
import { SITE } from "@/lib/seo";
import { JsonLd } from "./JsonLd";

// 시리즈로 묶인 이슈: 지금 뜬 하위 항목 줄의 앞말
const PARTS: Record<Locale, string> = { ko: "지금 뜬 것", en: "Trending now", ja: "いま話題", zh: "正在热门", es: "En tendencia", pt: "Em alta", id: "Sedang tren", de: "Gerade gefragt", fr: "En vogue" };

export function categoryName(slug: string | null, locale: Locale) {
  return CATEGORIES.find((c) => c.slug === slug)?.name[locale] ?? null;
}

export function hoursOnList(item: RankItem, asOf?: string | null) {
  if (!item.since || !asOf) return null;
  return Math.max(0, Math.floor((new Date(asOf).getTime() - new Date(item.since).getTime()) / 3600e3));
}

// 순위 변화 표시: ▲ 상승(빨강) ▼ 하락(파랑) NEW 새로 진입. 변화 없으면 표시하지 않음
export function RankChange({ item, locale }: { item: RankItem; locale: Locale }) {
  const t = DICT[locale];
  if (item.change === undefined || item.change === 0) return null;
  if (item.change === "new")
    return (
      <span className="text-[11px] font-semibold tracking-wide text-red-600 dark:text-red-400" title={t.newEntry}>
        NEW
      </span>
    );
  const up = item.change > 0;
  return (
    <span
      className={up ? "text-red-600 dark:text-red-400" : "text-blue-600 dark:text-sky-300"}
      title={up ? t.rankUp(item.change) : t.rankDown(-item.change)}
    >
      {up ? "▲" : "▼"}
      {Math.abs(item.change)}
    </span>
  );
}

function Row({
  item,
  locale,
  withSummary,
  mode,
  asOf,
}: {
  item: RankItem;
  locale: Locale;
  withSummary: boolean;
  mode: "world" | "country";
  asOf?: string | null;
}) {
  const t = DICT[locale];
  const hours = hoursOnList(item, asOf);
  const topRegion = item.top ? getRegion(item.top.scope) : undefined;
  const meta = [
    mode === "world"
      ? t.countriesN(item.countryCount)
      : item.together
        ? OVERLAP[locale].together(item.together.map((s) => SOURCES[s].name[locale]).join(", "))
        : item.sources?.map((s) => SOURCES[s].name[locale]).join(", "),
    item.wiki ? wikiViews(item.wiki, locale) : null,
    // 나라 페이지: 다른 나라 검색 목록에도 있는지
    item.elsewhere ? OVERLAP[locale].also(item.elsewhere.top.map((c) => getRegion(c)?.name[locale] ?? c), item.elsewhere.n) : null,
    // 여러 나라 순위에서는 가장 크게 뜬 곳 하나를 보여준다 (예: 미국 구글 트렌드 1위)
    mode === "world" && item.top && topRegion
      ? item.top.traffic
        ? t.topSearches(topRegion.name[locale], SOURCES[item.top.source].name[locale], item.top.traffic)
        : t.topSource(topRegion.name[locale], SOURCES[item.top.source].name[locale], item.top.rank) + (item.top.wiki ? ` (${wikiDay(item.top.wiki.day, locale)})` : "")
      : null,
    item.foreign ? t.foreignNote : null, // 나라 구글 트렌드 탭: 국내 거주 외국인 검색
    categoryName(item.category, locale),
    item.bestRank && item.bestRank < item.rank ? t.bestRank(item.bestRank) : null,
    hours !== null && hours >= 1 && item.change !== "new" ? t.onListFor(hours) : null,
  ].filter(Boolean);
  return (
    <li data-cat={item.category ?? "other"} className="border-b border-line last:border-0">
      <Link
        href={`/${locale}/keyword/${encodeURIComponent(item.slug)}`}
        className="group relative block py-3.5 pr-11 pl-5 hover:bg-fg/[0.025]"
      >
        {/* 누르면 상세 페이지로 간다는 표시 */}
        <span
          aria-hidden
          className="absolute top-1/2 right-5 -translate-y-1/2 text-[20px] leading-none text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg"
        >
          ›
        </span>
        <div className="mb-0.5 flex items-baseline gap-2 text-[13px] tabular-nums text-faint">
          <span>{item.rank}</span>
          <RankChange item={item} locale={locale} />
        </div>
        <h3 className="font-serif text-[19px] font-bold leading-snug">
          <span className="group-hover:underline group-hover:underline-offset-4">{item.title}</span>
          {/* 왜 떴는지 짧은 문구 (설명이 함께 보이는 상위 줄에도 표시: 설명이 배경 설명일 때 이유가 빠지지 않게) */}
          {item.tagline && !item.headline && (
            <span className="ml-2 align-[1px] font-sans text-[14px] font-normal text-muted">{item.tagline}</span>
          )}
        </h3>
        {item.original && <div className="mt-0.5 text-[13px] text-faint">{item.original}</div>}
        {item.parts?.length ? (
          <div className="mt-0.5 text-[13px] text-faint">
            {PARTS[locale]}: {item.parts.join(" · ")}
          </div>
        ) : null}
        {/* 나라 목록: AI 설명 대신 실제 뉴스 제목과 언론사 */}
        {item.headline && (
          <p className="mt-1 line-clamp-2 text-[15px] leading-relaxed text-muted">
            {item.headline.title}
            {item.headline.publisher && <span className="text-xs text-faint"> · {item.headline.publisher}</span>}
          </p>
        )}
        {withSummary && !item.headline && item.summary && (
          <p className="mt-1 line-clamp-2 text-[15px] leading-relaxed text-muted">{item.summary}</p>
        )}
        <div className="mt-1.5 text-xs text-faint">{meta.join(" · ")}</div>
      </Link>
    </li>
  );
}

export function RankList({
  items,
  locale,
  firstScreen,
  summaries,
  mode,
  asOf,
}: {
  items: RankItem[];
  locale: Locale;
  firstScreen: number; // 처음에 보이는 개수 (나머지는 "더 보기"로 펼침)
  summaries: number; // 설명을 붙일 상위 개수
  mode: "world" | "country";
  asOf?: string | null; // 순위 계산 시각 (머문 시간 계산용)
}) {
  const t = DICT[locale];
  if (!items.length) return <p className="px-5 py-10 text-muted">{t.noData}</p>;
  const head = items.slice(0, firstScreen);
  const tail = items.slice(firstScreen);
  return (
    <>
      {/* 순위 목록임을 검색엔진에 알린다 (상위 20개) */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListOrder: "https://schema.org/ItemListOrderAscending",
          itemListElement: items.slice(0, 20).map((it) => ({
            "@type": "ListItem",
            position: it.rank,
            name: it.title,
            url: `${SITE}/${locale}/keyword/${encodeURIComponent(it.slug)}`,
          })),
        }}
      />
      <ol>
        {head.map((it) => (
          <Row key={it.slug} item={it} locale={locale} withSummary={it.rank <= summaries} mode={mode} asOf={asOf} />
        ))}
      </ol>
      {tail.length > 0 && (
        <details className="group border-t border-line">
          <summary className="cursor-pointer list-none px-5 py-4 text-center text-sm text-muted hover:text-fg group-open:hidden">
            {t.showMore(items.length)}
          </summary>
          <ol>
            {tail.map((it) => (
              <Row key={it.slug} item={it} locale={locale} withSummary={false} mode={mode} asOf={asOf} />
            ))}
          </ol>
        </details>
      )}
    </>
  );
}
