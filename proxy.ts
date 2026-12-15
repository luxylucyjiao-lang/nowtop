// 언어 경로가 없는 주소(/, /keyword/...)로 들어오면 언어를 골라 보낸다:
// 전에 메뉴에서 고른 언어(쿠키) → 브라우저 언어 (예: pt-BR → pt, zh-TW → zh) → 영어
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALES } from "@/config/limits";

function pickLocale(req: NextRequest): string {
  const saved = req.cookies.get("nowtop-locale")?.value;
  if (saved && (LOCALES as readonly string[]).includes(saved)) return saved;
  const accept = req.headers.get("accept-language") ?? "";
  for (const part of accept.split(",")) {
    const base = part.split(";")[0].trim().toLowerCase().split("-")[0];
    if ((LOCALES as readonly string[]).includes(base)) return base;
  }
  return DEFAULT_LOCALE;
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const has = LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (has) return;
  const url = req.nextUrl.clone();
  url.pathname = `/${pickLocale(req)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // 내부 파일·정적 파일(점이 들어간 경로)은 건너뜀
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
