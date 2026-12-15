"use client";

// 언어 선택 메뉴: 누르면 언어 목록이 펼쳐지고, 고르면 같은 페이지의 그 언어 버전으로 이동한다
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { LOCALES, LOCALE_NAMES } from "@/config/limits";
import type { Locale } from "@/lib/i18n";

const PREFIX = new RegExp(`^/(${LOCALES.join("|")})(?=/|$)`);

export function LangSwitch({ locale, label }: { locale: Locale; label: string }) {
  const path = usePathname() ?? `/${locale}`;
  const rest = path.replace(PREFIX, "");
  const menu = useRef<HTMLDetailsElement>(null);

  // 바깥을 누르거나 Esc를 누르면 닫는다
  useEffect(() => {
    const close = (e: Event) => {
      const el = menu.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={menu} className="relative text-xs">
      <summary
        aria-label={label}
        className="flex cursor-pointer list-none items-center gap-1 text-faint hover:text-fg [&::-webkit-details-marker]:hidden"
      >
        <span aria-hidden>🌐</span>
        <span className="text-fg">{LOCALE_NAMES[locale]}</span>
        <span aria-hidden className="text-[10px]">▾</span>
      </summary>
      <ul className="absolute right-0 z-20 mt-2 w-44 rounded-lg border border-line bg-bg py-1 shadow-lg">
        {LOCALES.map((l) => (
          <li key={l}>
            {l === locale ? (
              <span className="block px-3 py-1.5 font-semibold text-fg">{LOCALE_NAMES[l]}</span>
            ) : (
              <Link
                href={`/${l}${rest}`}
                hrefLang={l}
                lang={l}
                onClick={() => {
                  // 고른 언어를 기억해 두었다가 주소만 치고 들어와도 그 언어로 연다 (proxy.ts)
                  document.cookie = `nowtop-locale=${l}; path=/; max-age=31536000; samesite=lax`;
                  if (menu.current) menu.current.open = false;
                }}
                className="block px-3 py-1.5 text-muted hover:bg-line/50 hover:text-fg"
              >
                {LOCALE_NAMES[l]}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
