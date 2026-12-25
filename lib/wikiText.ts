import type { Locale } from "@/lib/i18n";

// 위키백과 기록은 검색 수가 아니라 문서 조회수이고 하루 이틀 늦게 공개되므로, 며칠 기록인지와 조회수를 함께 보여 준다.
// 조회수는 Wikimedia가 100 단위로 올려서 공개하는 어림수다
export type WikiViews = { day: string; views: number };

const VIEWS: Record<Locale, (n: string) => string> = {
  en: (n) => `about ${n} views`,
  ko: (n) => `약 ${n}회 조회`,
  ja: (n) => `約${n}回閲覧`,
  zh: (n) => `约${n}次浏览`,
  es: (n) => `unas ${n} visitas`,
  pt: (n) => `cerca de ${n} visualizações`,
  id: (n) => `sekitar ${n} tayangan`,
  de: (n) => `etwa ${n} Aufrufe`,
  fr: (n) => `environ ${n} vues`,
};
export const wikiDay = (day: string, locale: Locale) =>
  new Date(day).toLocaleDateString(locale, { month: ["ko", "ja", "zh"].includes(locale) ? "long" : "short", day: "numeric", timeZone: "UTC" });
export const wikiViews = (w: WikiViews, locale: Locale) => `${wikiDay(w.day, locale)} ${VIEWS[locale](w.views.toLocaleString(locale))}`;
