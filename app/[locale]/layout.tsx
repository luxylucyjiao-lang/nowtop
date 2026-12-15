import type { Metadata } from "next";
import localFont from "next/font/local";
// 이슈 이름·제목용 명조체 (Noto Serif KR, SIL 오픈 폰트 라이선스). 우리 사이트에서 직접 제공
// 글자 범위별로 나뉘어 있어서 화면에 쓰인 글자 묶음만 내려받는다
import "@fontsource/noto-serif-kr/700.css";
import "@fontsource/noto-serif-kr/900.css";
import { notFound } from "next/navigation";
import { LOCALES } from "@/config/limits";
import { Header } from "@/components/Header";
import { DICT, hasLocale, SITE_NAME } from "@/lib/i18n";
import "../globals.css";

// 본문·메뉴용 고딕체 (Pretendard, SIL 오픈 폰트 라이선스)
const sans = localFont({
  src: "../fonts/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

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
    <html lang={locale} className={`${sans.variable} antialiased`}>
      <body className="min-h-dvh">
        <div className="mx-auto max-w-[680px]">
          <Header locale={locale} />
          <main>{children}</main>
          <footer className="px-5 py-10 text-xs leading-relaxed text-faint">{DICT[locale].footer}</footer>
        </div>
      </body>
    </html>
  );
}
