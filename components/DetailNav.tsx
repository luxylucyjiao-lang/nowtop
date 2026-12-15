"use client";
// 상세 페이지 위쪽 메뉴: 들어온 목록(전 세계·나라·플랫폼·카테고리)의 메뉴를 그대로 보여 줘서
// 상세 페이지에서도 바로 다른 나라·플랫폼·카테고리로 옮겨 갈 수 있게 한다.
// 들어온 목록을 모르면(검색으로 바로 들어온 경우) 전 세계 메뉴를 보여 준다.
import { useSyncExternalStore } from "react";
import { CategoryChips, Chips } from "@/components/Chips";
import { RegionTabs } from "@/components/RegionTabs";
import { getRegion, sourcesFor } from "@/config/countries";
import { SOURCES, type SourceId } from "@/config/sources";
import { DICT, type Locale } from "@/lib/i18n";
import { countryPath, parseListPath } from "@/lib/paths";

const subscribe = () => () => {};
const readList = () => sessionStorage.getItem("nowtop:list");

export function DetailNav({ locale, quick }: { locale: Locale; quick: string[] }) {
  const t = DICT[locale];
  const raw = useSyncExternalStore(subscribe, readList, () => null);
  let path = "";
  try {
    path = raw ? ((JSON.parse(raw) as { path?: string }).path ?? "") : "";
  } catch {}
  const ctx = (path.startsWith(`/${locale}`) && parseListPath(path)) || {};
  const country = ctx.code && getRegion(ctx.code) ? ctx.code : undefined;

  if (!country) {
    return (
      <>
        <RegionTabs locale={locale} active="world" quick={quick} />
        <CategoryChips locale={locale} active={ctx.category ?? "all"} variant="text" />
      </>
    );
  }
  const platforms = sourcesFor(country);
  const source = platforms.find((s) => s === ctx.source) as SourceId | undefined;
  const tabs = [
    { key: "all", label: t.allSources, href: countryPath(locale, country, undefined, ctx.category) },
    ...platforms.map((s) => ({ key: s, label: SOURCES[s].name[locale], href: countryPath(locale, country, s, ctx.category) })),
  ];
  return (
    <>
      <RegionTabs locale={locale} active={country} quick={quick} />
      {platforms.length > 1 && <Chips chips={tabs} active={source ?? "all"} label={t.platformNav} />}
      <CategoryChips
        locale={locale}
        active={ctx.category ?? "all"}
        allHref={countryPath(locale, country, source)}
        hrefFor={(slug) => countryPath(locale, country, source, slug)}
        variant="text"
      />
    </>
  );
}
