import Link from "next/link";
import { Suspense } from "react";
import { LangSwitch } from "@/components/LangSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DICT, SITE_NAME, type Locale } from "@/lib/i18n";

export function Header({ locale }: { locale: Locale }) {
  return (
    <header className="flex items-baseline justify-between px-5 pt-6 pb-2">
      <Link href={`/${locale}`} className="font-serif text-[26px] font-black tracking-[-0.02em]">
        {SITE_NAME}
      </Link>
      {/* 현재 주소를 읽는 부분만 나중에 채워지도록 Suspense로 감싼다 (나머지는 미리 만들어 둔 화면으로 즉시 표시) */}
      <div className="flex items-baseline gap-4">
        <Suspense fallback={<span className="text-xs text-faint">{locale === "ko" ? "한국어" : "EN"}</span>}>
          <LangSwitch locale={locale} />
        </Suspense>
        <ThemeToggle labels={{ dark: DICT[locale].darkMode, light: DICT[locale].lightMode }} />
      </div>
    </header>
  );
}
