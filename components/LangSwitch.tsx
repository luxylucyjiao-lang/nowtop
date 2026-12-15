"use client";

// 같은 페이지의 다른 언어 버전으로 이동
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n";

const LABEL: Record<Locale, string> = { ko: "한국어", en: "EN" };

export function LangSwitch({ locale }: { locale: Locale }) {
  const path = usePathname() ?? `/${locale}`;
  const rest = path.replace(/^\/(en|ko)(?=\/|$)/, "");
  return (
    <nav className="flex gap-2 text-xs text-faint">
      {(["ko", "en"] as Locale[]).map((l, i) => (
        <span key={l} className="flex gap-2">
          {i > 0 && <span aria-hidden>·</span>}
          {l === locale ? (
            <span className="text-fg">{LABEL[l]}</span>
          ) : (
            <Link href={`/${l}${rest}`} hrefLang={l} className="hover:text-fg">
              {LABEL[l]}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
