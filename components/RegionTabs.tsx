"use client";
import Link from "@/components/Link";
import { useRef, useSyncExternalStore, type RefObject } from "react";
import { CONTINENTS, COUNTRIES, getRegion, REGIONS } from "@/config/countries";
import { DICT, type Locale } from "@/lib/i18n";
import { continentHref } from "@/lib/continentText";

// 상단 지역 메뉴: 전 세계 / 지금 세계 화제에 많이 참여하는 나라 3곳 / 접속한 기기 언어의 나라 / 더보기
// quick은 서버가 최신 순위로 고른 나라 (없으면 언어별 기본값)
// 서버에서 아직 많이 검색된 나라를 못 받았을 때 보이는 기본 나라 (그 언어 사용자가 많은 곳 먼저)
const DEFAULT_QUICK: Record<Locale, string[]> = {
  en: ["US", "GB", "IN"], ko: ["KR", "US", "JP"], ja: ["JP", "US", "KR"], zh: ["CN", "TW", "HK"], es: ["ES", "MX", "AR"],
  pt: ["BR", "US", "ES"], id: ["ID", "US", "SG"], de: ["DE", "US", "GB"], fr: ["FR", "CA", "US"],
};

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
  const dialog = useRef<HTMLDialogElement>(null);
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
    <>
      <nav className="scroll-strip sticky top-16 z-20 flex gap-5 border-b border-line bg-bg px-5 text-[15px] whitespace-nowrap">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={tab.key === active ? "page" : undefined}
            aria-haspopup={tab.key === "all" ? "dialog" : undefined}
            // 더보기: 페이지로 넘어가지 않고 나라 목록 팝업을 연다 (자바스크립트가 없으면 나라 목록 페이지로)
            onClick={
              tab.key === "all"
                ? (e) => {
                    e.preventDefault();
                    dialog.current?.showModal();
                  }
                : undefined
            }
            className={tab.key === active ? "-mb-px border-b border-fg py-3 text-fg" : "py-3 text-faint hover:text-fg"}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <CountryDialog ref={dialog} locale={locale} active={active} />
    </>
  );
}

// 모든 나라 팝업: 바깥(어두운 부분)을 누르거나 Esc, 닫기 버튼, 나라를 고르면 닫힌다
function CountryDialog({ ref, locale, active }: { ref: RefObject<HTMLDialogElement | null>; locale: Locale; active: string }) {
  const t = DICT[locale];
  const groups = CONTINENTS.map((g) => ({
    ...g,
    list: REGIONS.filter((r) => r.continent === g.id).sort((a, b) => a.name[locale].localeCompare(b.name[locale], locale)),
  }));
  const close = () => ref.current?.close();
  return (
    <dialog
      ref={ref}
      aria-label={t.allCountries}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="m-auto w-[min(560px,calc(100vw-32px))] rounded-xl bg-bg p-0 text-fg shadow-xl backdrop:bg-black/40"
    >
      <div className="flex items-center justify-between px-5 pt-5 pb-2">
        <h2 className="font-serif text-[22px] font-bold">{t.allCountries}</h2>
        <button type="button" onClick={close} aria-label={t.close} className="-mr-2 px-2 text-[22px] leading-none text-faint hover:text-fg">
          ×
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto px-5 pb-5">
        {groups.map((g) => (
          <section key={g.id} className="pt-4">
            <h3 className="text-[13px] font-semibold">
              <Link href={continentHref(locale, g.id)} onClick={close} className="hover:underline">
                {g.name[locale]} ↗
              </Link>
            </h3>
            <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
              {g.list.map((c) => (
                <li key={c.code}>
                  <Link
                    href={`/${locale}/country/${c.code.toLowerCase()}`}
                    onClick={close}
                    aria-current={c.code === active ? "page" : undefined}
                    className={`block border-b border-line py-3 text-[15px] hover:underline ${c.code === active ? "font-semibold" : ""}`}
                  >
                    {c.name[locale]}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>    </dialog>
  );
}
