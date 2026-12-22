// 사이트 공통 공유 그림 (이슈 페이지는 keyword/[slug]/opengraph-image.tsx가 따로 만든다)
import { LOCALES } from "@/config/limits";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";
import { OG_SIZE, ogImage } from "@/lib/og";

export const dynamic = "force-static";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Nowtop";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = hasLocale(l) ? l : "en";
  const t = DICT[locale];
  // 아래 줄: 푸터 안내문의 첫 문장 ("공개된 인기 검색어 목록을 모아 순위를 만듭니다")
  return ogImage(locale, t.tagline, null, t.footer.split(/[.。]/)[0]);
}
