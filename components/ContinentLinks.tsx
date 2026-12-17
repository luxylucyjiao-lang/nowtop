// 전 세계 화면 제목 아래 작은 글자 줄: "대륙별: 아시아·오세아니아 · 아메리카 · 유럽 · 중동·아프리카"
import Link from "next/link";
import { CONTINENTS } from "@/config/countries";
import { CONTINENT_TEXT, continentHref } from "@/lib/continentText";
import type { Locale } from "@/lib/i18n";

export function ContinentLinks({ locale, trend = false }: { locale: Locale; trend?: boolean }) {
  return (
    <p className="mt-1.5 text-xs text-faint">
      {CONTINENT_TEXT[locale].by}:{" "}
      {CONTINENTS.map((c, i) => (
        <span key={c.id}>
          {i > 0 && " · "}
          <Link href={continentHref(locale, c.id, trend)} className="underline underline-offset-2 hover:text-fg">
            {c.name[locale]}
          </Link>
        </span>
      ))}
    </p>
  );
}
