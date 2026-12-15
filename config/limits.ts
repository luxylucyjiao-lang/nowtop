// 화면에 보여줄 개수. 숫자만 바꾸면 사이트 전체에 반영된다.
// 소스별 표시 개수는 config/sources.ts의 show 값을 사용한다.

export const LIMITS = {
  globalFirstScreen: 10, // 첫 화면 기본 표시
  globalMax: 50, // "더 보기" 최대
  country: 20,
  sourceGlobal: 30,
  sourceCountryCard: 5, // 소스 페이지의 국가별 요약 카드
  category: 30,
  archive: 20,
  sitemapMinAppearances: 2, // 이 횟수 이상 등장한 키워드만 sitemap·색인 대상
} as const;

export const LOCALES = ["en", "ko"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
