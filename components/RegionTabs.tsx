"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { COUNTRIES, getRegion } from "@/config/countries";
import { DICT, type Locale } from "@/lib/i18n";

// 상단 지역 메뉴: 전 세계 / 지금 세계 화제에 많이 참여하는 나라 3곳 / 접속한 기기 언어의 나라 / 더보기
// quick은 서버가 최신 순위로 고른 나라 (없으면 언어별 기본값)
const DEFAULT_QUICK: Record<Locale, string[]> = { ko: ["KR", "US", "JP"], en: ["US", "GB", "IN"] };

// 언어만 있고 나라가 없을 때(예: "vi") 쓰는 나라. 영어는 나라를 알 수 없어 넣지 않는다
const LANG_COUNTRY: Record<string, string> = {
  ...Object.fromEntries(
    COUNTRIES.filter((c) => !c.newsLang.startsWith("en"))
      .map((c) => [c.newsLang.split("-")[0], c.code] as const)
      .reverse(), // 같은 언어를 쓰는 나라가 여럿이면 목록의 앞쪽 나라
  ),
  zh: "CN", // 나라 표시 없는 중국어는 중국 (대만·홍콩 기기는 zh-TW·zh-HK로 나라가 붙어 온다)
};

// 기기 언어 설정(예: "vi-VN", "ko")에서 우리가 수집하는 나라 하나를 고른다
function deviceCountry(): string {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const [lang, region] = tag.split("-");
    const code = region && /^[A-Za-z]{2}$/.test(region) ? region.toUpperCase() : LANG_COUNTRY[lang?.toLowerCase()];
    if (code && getRegion(code)) return code;
  }
  return "";
}
const subscribe = () => () => {};

export function RegionTabs({ locale, active, quick }: { locale: Locale; active: string; quick?: string[] }) {
  const t = DICT[locale];
  const mine = useSyncExternalStore(subscribe, deviceCountry, () => "");
  const codes = [...(quick?.length ? quick : DEFAULT_QUICK[locale])];
  if (mine && !codes.includes(mine)) codes.push(mine);
  // 지금 보고 있는 나라가 바로가기에 없으면 그 나라도 더보기 앞에 보여준다
  if (active && active !== "world" && active !== "all" && !codes.includes(active)) codes.push(active);

  const tabs = [
    { key: "world", label: t.world, href: `/${locale}` },
    ...codes.map((c) => ({ key: c, label: getRegion(c)?.name[locale] ?? c, href: `/${locale}/country/${c.toLowerCase()}` })),
    { key: "all", label: t.more, href: `/${locale}/country` },
  ];
  return (
    <nav className="flex gap-5 overflow-x-auto border-b border-line px-5 text-[15px] whitespace-nowrap">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={tab.key === active ? "-mb-px border-b border-fg py-3 text-fg" : "py-3 text-faint hover:text-fg"}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
