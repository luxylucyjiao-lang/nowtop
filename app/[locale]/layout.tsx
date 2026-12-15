import type { Metadata } from "next";
// 글꼴은 모두 우리 사이트에서 직접 제공하고, 글자 범위별로 나뉜 파일 중 화면에 쓰인 글자 묶음만 내려받는다
// 본문·메뉴용 고딕체 (Pretendard, SIL 오픈 폰트 라이선스). 통째 파일(2MB) 대신 나눈 파일 사용
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
// 이슈 이름·제목용 명조체 (Noto Serif KR, SIL 오픈 폰트 라이선스)
import "@fontsource/noto-serif-kr/700.css";
import "@fontsource/noto-serif-kr/900.css";
import Link from "next/link";
import Script from "next/script";
import { notFound } from "next/navigation";
import { LOCALES } from "@/config/limits";
import { Header } from "@/components/Header";
import { NavTracker } from "@/components/BackNav";
import { THEME_INIT } from "@/components/ThemeToggle";
import { DICT, hasLocale, SITE_NAME } from "@/lib/i18n";
import "../globals.css";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = DICT[hasLocale(locale) ? locale : "en"];
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: { default: `${SITE_NAME} — ${t.tagline}`, template: `%s — ${SITE_NAME}` },
    description: t.tagline,
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  return (
    // data-theme은 아래 스크립트가 화면을 그리기 전에 바꾸므로 서버 화면과 달라도 경고하지 않게 한다
    <html lang={locale} className="antialiased" suppressHydrationWarning>
      <body className="min-h-dvh">
        {/* 화면을 그리기 전에 밝은/어두운 화면을 정한다 (Next가 <head>에 넣어 준다) */}
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT}
        </Script>
        <div className="mx-auto max-w-[680px]">
          <NavTracker />
          <Header locale={locale} />
          <main>{children}</main>
          <footer className="px-5 py-10 text-xs leading-relaxed text-faint">
            {DICT[locale].footer}{" "}
            <Link href={`/${locale}/about`} className="underline underline-offset-2 hover:text-fg">
              {DICT[locale].rankingGuide}
            </Link>
          </footer>
        </div>
      </body>
    </html>
  );
}
