// 수집 대상 국가 목록. 웹사이트와 수집기가 함께 사용한다.
// newsLang: Google News RSS의 언어 파라미터 (hl), 예: https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko

export type Country = {
  code: string; // ISO 3166-1 alpha-2 (대문자)
  name: { en: string; ko: string };
  newsLang: string;
  // 위키백과에서 이 나라 순위로 인정할 언어판 (없으면 newsLang 기본 언어만)
  // 영어 위키 문서가 여러 나라 목록에 동시에 잡혀 종합 순위를 독차지하는 것을 막기 위함
  wikiLangs?: string[];
};

export const COUNTRIES: Country[] = [
  { code: "US", name: { en: "United States", ko: "미국" }, newsLang: "en" },
  { code: "GB", name: { en: "United Kingdom", ko: "영국" }, newsLang: "en" },
  { code: "CA", name: { en: "Canada", ko: "캐나다" }, newsLang: "en", wikiLangs: ["en", "fr"] },
  { code: "AU", name: { en: "Australia", ko: "호주" }, newsLang: "en" },
  { code: "IN", name: { en: "India", ko: "인도" }, newsLang: "en", wikiLangs: ["en", "hi"] },
  { code: "JP", name: { en: "Japan", ko: "일본" }, newsLang: "ja" },
  { code: "KR", name: { en: "South Korea", ko: "한국" }, newsLang: "ko" },
  { code: "TW", name: { en: "Taiwan", ko: "대만" }, newsLang: "zh-TW", wikiLangs: ["zh"] },
  { code: "HK", name: { en: "Hong Kong", ko: "홍콩" }, newsLang: "zh-HK", wikiLangs: ["zh"] },
  { code: "SG", name: { en: "Singapore", ko: "싱가포르" }, newsLang: "en", wikiLangs: ["en", "zh"] },
  { code: "ID", name: { en: "Indonesia", ko: "인도네시아" }, newsLang: "id" },
  { code: "PH", name: { en: "Philippines", ko: "필리핀" }, newsLang: "en", wikiLangs: ["en", "tl"] },
  { code: "VN", name: { en: "Vietnam", ko: "베트남" }, newsLang: "vi" },
  { code: "TH", name: { en: "Thailand", ko: "태국" }, newsLang: "th" },
  { code: "DE", name: { en: "Germany", ko: "독일" }, newsLang: "de" },
  { code: "FR", name: { en: "France", ko: "프랑스" }, newsLang: "fr" },
  { code: "IT", name: { en: "Italy", ko: "이탈리아" }, newsLang: "it" },
  { code: "ES", name: { en: "Spain", ko: "스페인" }, newsLang: "es" },
  { code: "NL", name: { en: "Netherlands", ko: "네덜란드" }, newsLang: "nl" },
  { code: "PL", name: { en: "Poland", ko: "폴란드" }, newsLang: "pl" },
  { code: "RU", name: { en: "Russia", ko: "러시아" }, newsLang: "ru" }, // 얀덱스는 공개 인기 목록이 없어 구글·위키백과·유튜브로 대신
  { code: "TR", name: { en: "Türkiye", ko: "튀르키예" }, newsLang: "tr" },
  { code: "BR", name: { en: "Brazil", ko: "브라질" }, newsLang: "pt-BR" },
  { code: "MX", name: { en: "Mexico", ko: "멕시코" }, newsLang: "es-419" },
  { code: "AR", name: { en: "Argentina", ko: "아르헨티나" }, newsLang: "es-419" },
  { code: "ZA", name: { en: "South Africa", ko: "남아프리카공화국" }, newsLang: "en", wikiLangs: ["en", "af"] },
  { code: "NG", name: { en: "Nigeria", ko: "나이지리아" }, newsLang: "en" },
];

// 중국은 Baidu 전용 지역이라 위 목록과 별도로 둔다.
export const EXTRA_SCOPES = {
  CN: { en: "China", ko: "중국" },
} as const;

export const COUNTRY_CODES = COUNTRIES.map((c) => c.code);

// 화면에 보여주는 지역 = 구글·유튜브 수집 나라 + 별도 지역(중국)
export type Region = { code: string; name: { en: string; ko: string } };
export const REGIONS: Region[] = [
  ...COUNTRIES.map(({ code, name }) => ({ code, name })),
  ...Object.entries(EXTRA_SCOPES).map(([code, name]) => ({ code, name })),
];
export const REGION_CODES = REGIONS.map((r) => r.code);

export function getRegion(code: string): Region | undefined {
  return REGIONS.find((r) => r.code === code.toUpperCase());
}

// 위키백과 국가별 데이터가 없는 나라 (Wikimedia 비공개, 대체 언어판도 품질 문제로 사용 안 함)
export const WIKI_UNAVAILABLE = ["HK", "VN", "TR"];

// 그 지역을 수집하는 플랫폼 (나라별 페이지의 플랫폼 탭)
export function sourcesFor(code: string): ("google-trends" | "youtube" | "wikipedia" | "baidu")[] {
  const c = code.toUpperCase();
  if (c in EXTRA_SCOPES) return ["baidu"];
  return WIKI_UNAVAILABLE.includes(c) ? ["google-trends", "youtube"] : ["google-trends", "youtube", "wikipedia"];
}

export function getCountry(code: string): Country | undefined {
  return COUNTRIES.find((c) => c.code === code.toUpperCase());
}

export function wikiLangsOf(code: string): string[] {
  const c = getCountry(code);
  if (!c) return [];
  return c.wikiLangs ?? [c.newsLang.split("-")[0]];
}
