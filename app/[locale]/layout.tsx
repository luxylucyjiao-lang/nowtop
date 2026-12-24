import type { Metadata } from "next";
// 본문·메뉴는 휴대폰/PC에 이미 있는 글꼴을 쓴다 (내려받을 것이 없어 빠르고, 글자가 바뀌며 흔들리지 않는다)
// 이슈 이름·제목용 명조체만 내려받는다 (Noto Serif KR, SIL 오픈 폰트 라이선스).
// next/font: 빌드 때 받아 우리 사이트에서 제공하고, 글꼴이 오기 전 임시 글꼴의 크기·줄 높이를 맞춰 글자가 밀리지 않게 한다
import { Noto_Serif_KR } from "next/font/google";
import Script from "next/script";
import { notFound } from "next/navigation";
import { LOCALES } from "@/config/limits";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { NavTracker } from "@/components/BackNav";
import { THEME_INIT } from "@/components/ThemeToggle";
import { DICT, hasLocale, SITE_NAME } from "@/lib/i18n";
import { VERIFY } from "@/lib/seo";
import "../globals.css";

const serif = Noto_Serif_KR({ weight: ["700", "900"], subsets: ["latin"], display: "swap", variable: "--font-serif-kr" });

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
    // 포털 소유 확인 코드 (lib/seo.ts VERIFY, 비어 있는 것은 넣지 않는다)
    verification: {
      ...(VERIFY.google ? { google: VERIFY.google } : {}),
      ...(VERIFY.yandex ? { yandex: VERIFY.yandex } : {}),
      other: {
        ...(VERIFY.bing ? { "msvalidate.01": VERIFY.bing } : {}),
        ...(VERIFY.naver ? { "naver-site-verification": VERIFY.naver } : {}),
      },
    },
  };
}

const VISIT_COUNT = `(function(){try{if(localStorage.getItem("nowtop-owner")==="1")return}catch(e){}
var s=document.createElement("script");s.defer=true;s.src="https://static.cloudflareinsights.com/beacon.min.js";s.setAttribute("data-cf-beacon",'{"token":"a932bf4158e2419e8d9e9411bf173e8f"}');document.body.appendChild(s)})()`;

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  return (
    // data-theme은 아래 스크립트가 화면을 그리기 전에 바꾸므로 서버 화면과 달라도 경고하지 않게 한다
    <html lang={locale} className={`antialiased ${serif.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh">
        {/* 화면을 그리기 전에 밝은/어두운 화면을 정한다 (Next가 <head>에 넣어 준다) */}
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT}
        </Script>
        <div className="mx-auto max-w-[680px]">
          <NavTracker />
          <Header locale={locale} />
          <main>{children}</main>
          <Footer locale={locale} />
        </div>
        {/* 방문자 통계 (Cloudflare Web Analytics, 무료·상업 사용 가능): 쿠키 없이 페이지 조회 수만 센다.
            토큰은 페이지에 공개되는 값이라 비밀이 아니다. 실제 사이트에서만 보내고,
            관리자 페이지(cloudflare/admin)를 연 브라우저는 세지 않는다 */}
        {process.env.NODE_ENV === "production" && (
          <Script id="visit-count" strategy="afterInteractive">
            {VISIT_COUNT}
          </Script>
        )}
      </body>
    </html>
  );
}
