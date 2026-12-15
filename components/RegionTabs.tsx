import Link from "next/link";
import { getCountry } from "@/config/countries";
import { DICT, type Locale } from "@/lib/i18n";

// 상단 지역 메뉴: 전 세계 / 자주 보는 나라 몇 개 / 더보기
const QUICK: Record<Locale, string[]> = { ko: ["KR", "US", "JP"], en: ["US", "GB", "IN"] };

export function RegionTabs({ locale, active }: { locale: Locale; active: string }) {
  const t = DICT[locale];
  const tabs = [
    { key: "world", label: t.world, href: `/${locale}` },
    ...QUICK[locale].map((c) => ({ key: c, label: getCountry(c)?.name[locale] ?? c, href: `/${locale}/country/${c.toLowerCase()}` })),
    { key: "all", label: t.more, href: `/${locale}/country` },
  ];
  // 지금 보고 있는 나라가 바로가기에 없으면 그 나라를 더보기 앞에 보여준다
  if (active !== "world" && active !== "all" && !QUICK[locale].includes(active)) {
    tabs.splice(tabs.length - 1, 0, { key: active, label: getCountry(active)?.name[locale] ?? active, href: `/${locale}/country/${active.toLowerCase()}` });
  }
  return (
    <nav className="flex gap-5 overflow-x-auto border-b border-line px-5 text-[15px] whitespace-nowrap">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={
            tab.key === active ? "-mb-px border-b border-fg py-3 text-fg" : "py-3 text-faint hover:text-fg"
          }
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
