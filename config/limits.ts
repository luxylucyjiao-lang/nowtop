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

// 화면 언어. en·ko는 AI가 이슈를 정리할 때 바로 쓰고, 나머지는 순위에 보이는 이슈만 따로 번역한다 (collector/ai/translate.ts)
export const LOCALES = ["en", "ko", "ja", "zh", "es", "pt", "id", "de", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const AI_LOCALES = ["en", "ko"] as const; // AI 정리 단계에서 바로 쓰는 언어
export const TRANSLATED_LOCALES = LOCALES.filter((l) => !(AI_LOCALES as readonly string[]).includes(l));
// 언어 선택 메뉴에 보이는 이름 (각 언어로)
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", ko: "한국어", ja: "日本語", zh: "简体中文", es: "Español", pt: "Português", id: "Bahasa Indonesia", de: "Deutsch", fr: "Français" };
