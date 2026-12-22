// 전 세계 화면 제목 아래 줄: "대륙별  아시아·오세아니아  아메리카  유럽  중동·아프리카"
// 상세 페이지의 "직접 검색하기" 줄과 같은 모양 (components/SearchLinks.tsx)
import Link from "@/components/Link";
import { CONTINENTS } from "@/config/countries";
import { CONTINENT_TEXT, continentHref } from "@/lib/continentText";
import type { Locale } from "@/lib/i18n";

export function ContinentLinks({ locale, trend = false }: { locale: Locale; trend?: boolean }) {
  return (
    <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2">
      <span className="mr-1 text-[13px] font-semibold">{CONTINENT_TEXT[locale].by}</span>
      {CONTINENTS.map((c) => (
        <Link
          key={c.id}
          href={continentHref(locale, c.id, trend)}
          className="whitespace-nowrap text-[13px] text-muted underline-offset-4 hover:text-fg hover:underline"
        >
          {c.name[locale]}
        </Link>
      ))}
    </div>
  );
}
