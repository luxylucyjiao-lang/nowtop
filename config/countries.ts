// 수집 대상 국가 목록. 웹사이트와 수집기가 함께 사용한다.
// newsLang: Google News RSS의 언어 파라미터 (hl), 예: https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko

import type { Locale } from "./limits";

export type Country = {
  code: string; // ISO 3166-1 alpha-2 (대문자)
  name: Record<Locale, string>;
  newsLang: string;
  // 위키백과에서 이 나라 순위로 인정할 언어판 (없으면 newsLang 기본 언어만)
  // 영어 위키 문서가 여러 나라 목록에 동시에 잡혀 종합 순위를 독차지하는 것을 막기 위함
  wikiLangs?: string[];
};

export const COUNTRIES: Country[] = [
  { code: "US", name: { en: "United States", ko: "미국", ja: "アメリカ", zh: "美国", es: "Estados Unidos", pt: "Estados Unidos", id: "Amerika Serikat", de: "USA", fr: "États-Unis" }, newsLang: "en" },
  { code: "GB", name: { en: "United Kingdom", ko: "영국", ja: "イギリス", zh: "英国", es: "Reino Unido", pt: "Reino Unido", id: "Inggris", de: "Großbritannien", fr: "Royaume-Uni" }, newsLang: "en" },
  { code: "CA", name: { en: "Canada", ko: "캐나다", ja: "カナダ", zh: "加拿大", es: "Canadá", pt: "Canadá", id: "Kanada", de: "Kanada", fr: "Canada" }, newsLang: "en", wikiLangs: ["en", "fr"] },
  { code: "AU", name: { en: "Australia", ko: "호주", ja: "オーストラリア", zh: "澳大利亚", es: "Australia", pt: "Austrália", id: "Australia", de: "Australien", fr: "Australie" }, newsLang: "en" },
  { code: "IN", name: { en: "India", ko: "인도", ja: "インド", zh: "印度", es: "India", pt: "Índia", id: "India", de: "Indien", fr: "Inde" }, newsLang: "en", wikiLangs: ["en", "hi"] },
  { code: "JP", name: { en: "Japan", ko: "일본", ja: "日本", zh: "日本", es: "Japón", pt: "Japão", id: "Jepang", de: "Japan", fr: "Japon" }, newsLang: "ja" },
  { code: "KR", name: { en: "South Korea", ko: "한국", ja: "韓国", zh: "韩国", es: "Corea del Sur", pt: "Coreia do Sul", id: "Korea Selatan", de: "Südkorea", fr: "Corée du Sud" }, newsLang: "ko" },
  { code: "TW", name: { en: "Taiwan", ko: "대만", ja: "台湾", zh: "台湾", es: "Taiwán", pt: "Taiwan", id: "Taiwan", de: "Taiwan", fr: "Taïwan" }, newsLang: "zh-TW", wikiLangs: ["zh"] },
  { code: "HK", name: { en: "Hong Kong", ko: "홍콩", ja: "香港", zh: "香港", es: "Hong Kong", pt: "Hong Kong", id: "Hong Kong", de: "Hongkong", fr: "Hong Kong" }, newsLang: "zh-HK", wikiLangs: ["zh"] },
  { code: "SG", name: { en: "Singapore", ko: "싱가포르", ja: "シンガポール", zh: "新加坡", es: "Singapur", pt: "Singapura", id: "Singapura", de: "Singapur", fr: "Singapour" }, newsLang: "en", wikiLangs: ["en", "zh"] },
  { code: "ID", name: { en: "Indonesia", ko: "인도네시아", ja: "インドネシア", zh: "印度尼西亚", es: "Indonesia", pt: "Indonésia", id: "Indonesia", de: "Indonesien", fr: "Indonésie" }, newsLang: "id" },
  { code: "PH", name: { en: "Philippines", ko: "필리핀", ja: "フィリピン", zh: "菲律宾", es: "Filipinas", pt: "Filipinas", id: "Filipina", de: "Philippinen", fr: "Philippines" }, newsLang: "en", wikiLangs: ["en", "tl"] },
  { code: "VN", name: { en: "Vietnam", ko: "베트남", ja: "ベトナム", zh: "越南", es: "Vietnam", pt: "Vietnã", id: "Vietnam", de: "Vietnam", fr: "Vietnam" }, newsLang: "vi" },
  { code: "TH", name: { en: "Thailand", ko: "태국", ja: "タイ", zh: "泰国", es: "Tailandia", pt: "Tailândia", id: "Thailand", de: "Thailand", fr: "Thaïlande" }, newsLang: "th" },
  { code: "DE", name: { en: "Germany", ko: "독일", ja: "ドイツ", zh: "德国", es: "Alemania", pt: "Alemanha", id: "Jerman", de: "Deutschland", fr: "Allemagne" }, newsLang: "de" },
  { code: "FR", name: { en: "France", ko: "프랑스", ja: "フランス", zh: "法国", es: "Francia", pt: "França", id: "Prancis", de: "Frankreich", fr: "France" }, newsLang: "fr" },
  { code: "IT", name: { en: "Italy", ko: "이탈리아", ja: "イタリア", zh: "意大利", es: "Italia", pt: "Itália", id: "Italia", de: "Italien", fr: "Italie" }, newsLang: "it" },
  { code: "ES", name: { en: "Spain", ko: "스페인", ja: "スペイン", zh: "西班牙", es: "España", pt: "Espanha", id: "Spanyol", de: "Spanien", fr: "Espagne" }, newsLang: "es" },
  { code: "NL", name: { en: "Netherlands", ko: "네덜란드", ja: "オランダ", zh: "荷兰", es: "Países Bajos", pt: "Países Baixos", id: "Belanda", de: "Niederlande", fr: "Pays-Bas" }, newsLang: "nl" },
  { code: "PL", name: { en: "Poland", ko: "폴란드", ja: "ポーランド", zh: "波兰", es: "Polonia", pt: "Polônia", id: "Polandia", de: "Polen", fr: "Pologne" }, newsLang: "pl" },
  { code: "RU", name: { en: "Russia", ko: "러시아", ja: "ロシア", zh: "俄罗斯", es: "Rusia", pt: "Rússia", id: "Rusia", de: "Russland", fr: "Russie" }, newsLang: "ru" }, // 얀덱스는 공개 인기 목록이 없어 구글·위키백과·유튜브로 대신
  { code: "TR", name: { en: "Türkiye", ko: "튀르키예", ja: "トルコ", zh: "土耳其", es: "Turquía", pt: "Turquia", id: "Turki", de: "Türkei", fr: "Turquie" }, newsLang: "tr" },
  { code: "BR", name: { en: "Brazil", ko: "브라질", ja: "ブラジル", zh: "巴西", es: "Brasil", pt: "Brasil", id: "Brasil", de: "Brasilien", fr: "Brésil" }, newsLang: "pt-BR" },
  { code: "MX", name: { en: "Mexico", ko: "멕시코", ja: "メキシコ", zh: "墨西哥", es: "México", pt: "México", id: "Meksiko", de: "Mexiko", fr: "Mexique" }, newsLang: "es-419" },
  { code: "AR", name: { en: "Argentina", ko: "아르헨티나", ja: "アルゼンチン", zh: "阿根廷", es: "Argentina", pt: "Argentina", id: "Argentina", de: "Argentinien", fr: "Argentine" }, newsLang: "es-419" },
  { code: "ZA", name: { en: "South Africa", ko: "남아프리카공화국", ja: "南アフリカ", zh: "南非", es: "Sudáfrica", pt: "África do Sul", id: "Afrika Selatan", de: "Südafrika", fr: "Afrique du Sud" }, newsLang: "en", wikiLangs: ["en", "af"] },
  { code: "NG", name: { en: "Nigeria", ko: "나이지리아", ja: "ナイジェリア", zh: "尼日利亚", es: "Nigeria", pt: "Nigéria", id: "Nigeria", de: "Nigeria", fr: "Nigeria" }, newsLang: "en" },
];

// 중국은 Baidu 전용 지역이라 위 목록과 별도로 둔다.
export const EXTRA_SCOPES: Record<string, Record<Locale, string>> = {
  CN: { en: "China", ko: "중국", ja: "中国", zh: "中国", es: "China", pt: "China", id: "Tiongkok", de: "China", fr: "Chine" },
};

export const COUNTRY_CODES = COUNTRIES.map((c) => c.code);

// 화면에 보여주는 지역 = 구글·유튜브 수집 나라 + 별도 지역(중국)
export type Region = { code: string; name: Record<Locale, string> };
export const REGIONS: Region[] = [
  ...COUNTRIES.map(({ code, name }) => ({ code, name })),
  ...Object.entries(EXTRA_SCOPES).map(([code, name]) => ({ code, name })),
];
export const REGION_CODES = REGIONS.map((r) => r.code);

export function getRegion(code: string): Region | undefined {
  return REGIONS.find((r) => r.code === code.toUpperCase());
}

// 위키백과 국가별 데이터가 없는 나라 (Wikimedia 비공개, 대체 언어판도 품질 문제로 사용 안 함)
export const WIKI_UNAVAILABLE = ["HK", "VN", "TR", "NG"]; // NG: 국가별 결과가 늘 0건 (2026-12-16 확인)

// 그 지역을 수집하는 플랫폼
export type CollectedSource = "google-trends" | "youtube" | "youtube-music" | "wikipedia" | "baidu" | "apple-music";
export function sourcesFor(code: string): CollectedSource[] {
  const c = code.toUpperCase();
  if (c in EXTRA_SCOPES) return ["baidu", "apple-music"]; // 중국: 유튜브가 없고 애플 뮤직은 있다
  return WIKI_UNAVAILABLE.includes(c)
    ? ["google-trends", "youtube", "youtube-music", "apple-music"]
    : ["google-trends", "youtube", "youtube-music", "apple-music", "wikipedia"];
}

// 나라 페이지의 포털 탭: 검색 출처 하나씩 + "트렌드 콘텐츠" 하나 (유튜브·유튜브 음악·애플 뮤직을 합친 목록)
// 검색 출처 순서는 구글 트렌드 → 위키백과 → 바이두
export const TRENDING = "trending";
export type Portal = "google-trends" | "wikipedia" | "baidu" | typeof TRENDING;
const SEARCH_ORDER = ["google-trends", "wikipedia", "baidu"] as const;
export function portalsFor(code: string): Portal[] {
  const list = sourcesFor(code);
  const search: Portal[] = SEARCH_ORDER.filter((s) => (list as string[]).includes(s));
  const trend = list.some((s) => s === "youtube" || s === "youtube-music" || s === "apple-music");
  return trend ? [...search, TRENDING] : search;
}
export function getCountry(code: string): Country | undefined {
  return COUNTRIES.find((c) => c.code === code.toUpperCase());
}

export function wikiLangsOf(code: string): string[] {
  const c = getCountry(code);
  if (!c) return [];
  return c.wikiLangs ?? [c.newsLang.split("-")[0]];
}
