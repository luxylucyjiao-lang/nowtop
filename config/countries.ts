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
  continent: Continent;
  // 가벼운 나라: 순위 점수와 이슈 묶기에는 똑같이 들어가지만, 그 나라에서만 뜬 검색어에는 AI 설명·번역을 만들지 않는다
  // (전 세계 순위 등 화면에 나오는 목록에 오르면 그때 만든다). 나라 페이지는 원래 검색어를 그대로 보여 준다
  lite?: true;
};

// 대륙 묶음: 전 세계 순위는 2개 대륙 이상에서 뜬 이슈만 (한 대륙 안의 나라들끼리만 뜬 이슈가 차지하지 않게)
export type Continent = "americas" | "europe" | "asia-oceania" | "mea";
export const CONTINENTS: { id: Continent; name: Record<Locale, string> }[] = [
  { id: "asia-oceania", name: { en: "Asia & Oceania", ko: "아시아·오세아니아", ja: "アジア・オセアニア", zh: "亚洲和大洋洲", es: "Asia y Oceanía", pt: "Ásia e Oceania", id: "Asia & Oseania", de: "Asien & Ozeanien", fr: "Asie et Océanie" } },
  { id: "americas", name: { en: "Americas", ko: "아메리카", ja: "南北アメリカ", zh: "美洲", es: "América", pt: "Américas", id: "Amerika", de: "Amerika", fr: "Amériques" } },
  { id: "europe", name: { en: "Europe", ko: "유럽", ja: "ヨーロッパ", zh: "欧洲", es: "Europa", pt: "Europa", id: "Eropa", de: "Europa", fr: "Europe" } },
  { id: "mea", name: { en: "Middle East & Africa", ko: "중동·아프리카", ja: "中東・アフリカ", zh: "中东和非洲", es: "Oriente Medio y África", pt: "Oriente Médio e África", id: "Timur Tengah & Afrika", de: "Nahost & Afrika", fr: "Moyen-Orient et Afrique" } },
];

export const COUNTRIES: Country[] = [
  { code: "US", name: { en: "United States", ko: "미국", ja: "アメリカ", zh: "美国", es: "Estados Unidos", pt: "Estados Unidos", id: "Amerika Serikat", de: "USA", fr: "États-Unis" }, newsLang: "en", continent: "americas" },
  { code: "GB", name: { en: "United Kingdom", ko: "영국", ja: "イギリス", zh: "英国", es: "Reino Unido", pt: "Reino Unido", id: "Inggris", de: "Großbritannien", fr: "Royaume-Uni" }, newsLang: "en", continent: "europe" },
  { code: "CA", name: { en: "Canada", ko: "캐나다", ja: "カナダ", zh: "加拿大", es: "Canadá", pt: "Canadá", id: "Kanada", de: "Kanada", fr: "Canada" }, newsLang: "en", continent: "americas", wikiLangs: ["en", "fr"] },
  { code: "AU", name: { en: "Australia", ko: "호주", ja: "オーストラリア", zh: "澳大利亚", es: "Australia", pt: "Austrália", id: "Australia", de: "Australien", fr: "Australie" }, newsLang: "en", continent: "asia-oceania" },
  { code: "IN", name: { en: "India", ko: "인도", ja: "インド", zh: "印度", es: "India", pt: "Índia", id: "India", de: "Indien", fr: "Inde" }, newsLang: "en", continent: "asia-oceania", wikiLangs: ["en", "hi"] },
  { code: "JP", name: { en: "Japan", ko: "일본", ja: "日本", zh: "日本", es: "Japón", pt: "Japão", id: "Jepang", de: "Japan", fr: "Japon" }, newsLang: "ja", continent: "asia-oceania" },
  { code: "KR", name: { en: "South Korea", ko: "한국", ja: "韓国", zh: "韩国", es: "Corea del Sur", pt: "Coreia do Sul", id: "Korea Selatan", de: "Südkorea", fr: "Corée du Sud" }, newsLang: "ko", continent: "asia-oceania" },
  { code: "TW", name: { en: "Taiwan", ko: "대만", ja: "台湾", zh: "台湾", es: "Taiwán", pt: "Taiwan", id: "Taiwan", de: "Taiwan", fr: "Taïwan" }, newsLang: "zh-TW", continent: "asia-oceania", wikiLangs: ["zh"] },
  { code: "HK", name: { en: "Hong Kong", ko: "홍콩", ja: "香港", zh: "香港", es: "Hong Kong", pt: "Hong Kong", id: "Hong Kong", de: "Hongkong", fr: "Hong Kong" }, newsLang: "zh-HK", continent: "asia-oceania", wikiLangs: ["zh"] },
  { code: "SG", name: { en: "Singapore", ko: "싱가포르", ja: "シンガポール", zh: "新加坡", es: "Singapur", pt: "Singapura", id: "Singapura", de: "Singapur", fr: "Singapour" }, newsLang: "en", continent: "asia-oceania", wikiLangs: ["en", "zh"] },
  { code: "ID", name: { en: "Indonesia", ko: "인도네시아", ja: "インドネシア", zh: "印度尼西亚", es: "Indonesia", pt: "Indonésia", id: "Indonesia", de: "Indonesien", fr: "Indonésie" }, newsLang: "id", continent: "asia-oceania" },
  { code: "PH", name: { en: "Philippines", ko: "필리핀", ja: "フィリピン", zh: "菲律宾", es: "Filipinas", pt: "Filipinas", id: "Filipina", de: "Philippinen", fr: "Philippines" }, newsLang: "en", continent: "asia-oceania", wikiLangs: ["en", "tl"] },
  { code: "VN", name: { en: "Vietnam", ko: "베트남", ja: "ベトナム", zh: "越南", es: "Vietnam", pt: "Vietnã", id: "Vietnam", de: "Vietnam", fr: "Vietnam" }, newsLang: "vi", continent: "asia-oceania" },
  { code: "TH", name: { en: "Thailand", ko: "태국", ja: "タイ", zh: "泰国", es: "Tailandia", pt: "Tailândia", id: "Thailand", de: "Thailand", fr: "Thaïlande" }, newsLang: "th", continent: "asia-oceania" },
  { code: "DE", name: { en: "Germany", ko: "독일", ja: "ドイツ", zh: "德国", es: "Alemania", pt: "Alemanha", id: "Jerman", de: "Deutschland", fr: "Allemagne" }, newsLang: "de", continent: "europe" },
  { code: "FR", name: { en: "France", ko: "프랑스", ja: "フランス", zh: "法国", es: "Francia", pt: "França", id: "Prancis", de: "Frankreich", fr: "France" }, newsLang: "fr", continent: "europe" },
  { code: "IT", name: { en: "Italy", ko: "이탈리아", ja: "イタリア", zh: "意大利", es: "Italia", pt: "Itália", id: "Italia", de: "Italien", fr: "Italie" }, newsLang: "it", continent: "europe" },
  { code: "ES", name: { en: "Spain", ko: "스페인", ja: "スペイン", zh: "西班牙", es: "España", pt: "Espanha", id: "Spanyol", de: "Spanien", fr: "Espagne" }, newsLang: "es", continent: "europe" },
  { code: "NL", name: { en: "Netherlands", ko: "네덜란드", ja: "オランダ", zh: "荷兰", es: "Países Bajos", pt: "Países Baixos", id: "Belanda", de: "Niederlande", fr: "Pays-Bas" }, newsLang: "nl", continent: "europe" },
  { code: "PL", name: { en: "Poland", ko: "폴란드", ja: "ポーランド", zh: "波兰", es: "Polonia", pt: "Polônia", id: "Polandia", de: "Polen", fr: "Pologne" }, newsLang: "pl", continent: "europe" },
  { code: "RU", name: { en: "Russia", ko: "러시아", ja: "ロシア", zh: "俄罗斯", es: "Rusia", pt: "Rússia", id: "Rusia", de: "Russland", fr: "Russie" }, newsLang: "ru", continent: "europe" }, // 얀덱스는 공개 인기 목록이 없어 구글·위키백과·유튜브로 대신
  { code: "TR", name: { en: "Türkiye", ko: "튀르키예", ja: "トルコ", zh: "土耳其", es: "Turquía", pt: "Turquia", id: "Turki", de: "Türkei", fr: "Turquie" }, newsLang: "tr", continent: "europe" },
  { code: "BR", name: { en: "Brazil", ko: "브라질", ja: "ブラジル", zh: "巴西", es: "Brasil", pt: "Brasil", id: "Brasil", de: "Brasilien", fr: "Brésil" }, newsLang: "pt-BR", continent: "americas" },
  { code: "MX", name: { en: "Mexico", ko: "멕시코", ja: "メキシコ", zh: "墨西哥", es: "México", pt: "México", id: "Meksiko", de: "Mexiko", fr: "Mexique" }, newsLang: "es-419", continent: "americas" },
  { code: "AR", name: { en: "Argentina", ko: "아르헨티나", ja: "アルゼンチン", zh: "阿根廷", es: "Argentina", pt: "Argentina", id: "Argentina", de: "Argentinien", fr: "Argentine" }, newsLang: "es-419", continent: "americas" },
  { code: "ZA", name: { en: "South Africa", ko: "남아프리카공화국", ja: "南アフリカ", zh: "南非", es: "Sudáfrica", pt: "África do Sul", id: "Afrika Selatan", de: "Südafrika", fr: "Afrique du Sud" }, newsLang: "en", continent: "mea", wikiLangs: ["en", "af"] },
  { code: "NG", name: { en: "Nigeria", ko: "나이지리아", ja: "ナイジェリア", zh: "尼日利亚", es: "Nigeria", pt: "Nigéria", id: "Nigeria", de: "Nigeria", fr: "Nigeria" }, newsLang: "en", continent: "mea" },
  // 2026-12-17 추가: 가벼운 나라 (lite). 위키백과는 그 나라 언어판 문서가 충분히 잡히는 곳만 (나머지는 WIKI_UNAVAILABLE)
  { code: "EG", name: { en: "Egypt", ko: "이집트", ja: "エジプト", zh: "埃及", es: "Egipto", pt: "Egito", id: "Mesir", de: "Ägypten", fr: "Égypte" }, newsLang: "ar", continent: "mea", lite: true },
  { code: "SA", name: { en: "Saudi Arabia", ko: "사우디아라비아", ja: "サウジアラビア", zh: "沙特阿拉伯", es: "Arabia Saudita", pt: "Arábia Saudita", id: "Arab Saudi", de: "Saudi-Arabien", fr: "Arabie saoudite" }, newsLang: "ar", continent: "mea", lite: true },
  { code: "AE", name: { en: "United Arab Emirates", ko: "아랍에미리트", ja: "アラブ首長国連邦", zh: "阿联酋", es: "Emiratos Árabes Unidos", pt: "Emirados Árabes Unidos", id: "Uni Emirat Arab", de: "Vereinigte Arabische Emirate", fr: "Émirats arabes unis" }, newsLang: "ar", continent: "mea", lite: true },
  { code: "IL", name: { en: "Israel", ko: "이스라엘", ja: "イスラエル", zh: "以色列", es: "Israel", pt: "Israel", id: "Israel", de: "Israel", fr: "Israël" }, newsLang: "he", continent: "mea", lite: true },
  { code: "KE", name: { en: "Kenya", ko: "케냐", ja: "ケニア", zh: "肯尼亚", es: "Kenia", pt: "Quênia", id: "Kenya", de: "Kenia", fr: "Kenya" }, newsLang: "en", continent: "mea", lite: true },
  { code: "PK", name: { en: "Pakistan", ko: "파키스탄", ja: "パキスタン", zh: "巴基斯坦", es: "Pakistán", pt: "Paquistão", id: "Pakistan", de: "Pakistan", fr: "Pakistan" }, newsLang: "en", continent: "asia-oceania", lite: true },
  { code: "BD", name: { en: "Bangladesh", ko: "방글라데시", ja: "バングラデシュ", zh: "孟加拉国", es: "Bangladés", pt: "Bangladesh", id: "Bangladesh", de: "Bangladesch", fr: "Bangladesh" }, newsLang: "bn", continent: "asia-oceania", lite: true },
  { code: "MY", name: { en: "Malaysia", ko: "말레이시아", ja: "マレーシア", zh: "马来西亚", es: "Malasia", pt: "Malásia", id: "Malaysia", de: "Malaysia", fr: "Malaisie" }, newsLang: "ms", continent: "asia-oceania", lite: true },
  { code: "NZ", name: { en: "New Zealand", ko: "뉴질랜드", ja: "ニュージーランド", zh: "新西兰", es: "Nueva Zelanda", pt: "Nova Zelândia", id: "Selandia Baru", de: "Neuseeland", fr: "Nouvelle-Zélande" }, newsLang: "en", continent: "asia-oceania", lite: true },
  { code: "IE", name: { en: "Ireland", ko: "아일랜드", ja: "アイルランド", zh: "爱尔兰", es: "Irlanda", pt: "Irlanda", id: "Irlandia", de: "Irland", fr: "Irlande" }, newsLang: "en", continent: "europe", lite: true },
  { code: "BE", name: { en: "Belgium", ko: "벨기에", ja: "ベルギー", zh: "比利时", es: "Bélgica", pt: "Bélgica", id: "Belgia", de: "Belgien", fr: "Belgique" }, newsLang: "nl", wikiLangs: ["nl", "fr"], continent: "europe", lite: true },
  { code: "AT", name: { en: "Austria", ko: "오스트리아", ja: "オーストリア", zh: "奥地利", es: "Austria", pt: "Áustria", id: "Austria", de: "Österreich", fr: "Autriche" }, newsLang: "de", continent: "europe", lite: true },
  { code: "CH", name: { en: "Switzerland", ko: "스위스", ja: "スイス", zh: "瑞士", es: "Suiza", pt: "Suíça", id: "Swiss", de: "Schweiz", fr: "Suisse" }, newsLang: "de", continent: "europe", lite: true },
  { code: "PT", name: { en: "Portugal", ko: "포르투갈", ja: "ポルトガル", zh: "葡萄牙", es: "Portugal", pt: "Portugal", id: "Portugal", de: "Portugal", fr: "Portugal" }, newsLang: "pt-PT", continent: "europe", lite: true },
  { code: "GR", name: { en: "Greece", ko: "그리스", ja: "ギリシャ", zh: "希腊", es: "Grecia", pt: "Grécia", id: "Yunani", de: "Griechenland", fr: "Grèce" }, newsLang: "el", continent: "europe", lite: true },
  { code: "SE", name: { en: "Sweden", ko: "스웨덴", ja: "スウェーデン", zh: "瑞典", es: "Suecia", pt: "Suécia", id: "Swedia", de: "Schweden", fr: "Suède" }, newsLang: "sv", continent: "europe", lite: true },
  { code: "NO", name: { en: "Norway", ko: "노르웨이", ja: "ノルウェー", zh: "挪威", es: "Noruega", pt: "Noruega", id: "Norwegia", de: "Norwegen", fr: "Norvège" }, newsLang: "no", continent: "europe", lite: true },
  { code: "DK", name: { en: "Denmark", ko: "덴마크", ja: "デンマーク", zh: "丹麦", es: "Dinamarca", pt: "Dinamarca", id: "Denmark", de: "Dänemark", fr: "Danemark" }, newsLang: "da", continent: "europe", lite: true },
  { code: "FI", name: { en: "Finland", ko: "핀란드", ja: "フィンランド", zh: "芬兰", es: "Finlandia", pt: "Finlândia", id: "Finlandia", de: "Finnland", fr: "Finlande" }, newsLang: "fi", continent: "europe", lite: true },
  { code: "CZ", name: { en: "Czechia", ko: "체코", ja: "チェコ", zh: "捷克", es: "Chequia", pt: "Tchéquia", id: "Ceko", de: "Tschechien", fr: "Tchéquie" }, newsLang: "cs", continent: "europe", lite: true },
  { code: "RO", name: { en: "Romania", ko: "루마니아", ja: "ルーマニア", zh: "罗马尼亚", es: "Rumania", pt: "Romênia", id: "Rumania", de: "Rumänien", fr: "Roumanie" }, newsLang: "ro", continent: "europe", lite: true },
  { code: "HU", name: { en: "Hungary", ko: "헝가리", ja: "ハンガリー", zh: "匈牙利", es: "Hungría", pt: "Hungria", id: "Hongaria", de: "Ungarn", fr: "Hongrie" }, newsLang: "hu", continent: "europe", lite: true },
  { code: "UA", name: { en: "Ukraine", ko: "우크라이나", ja: "ウクライナ", zh: "乌克兰", es: "Ucrania", pt: "Ucrânia", id: "Ukraina", de: "Ukraine", fr: "Ukraine" }, newsLang: "uk", continent: "europe", lite: true },
  { code: "CO", name: { en: "Colombia", ko: "콜롬비아", ja: "コロンビア", zh: "哥伦比亚", es: "Colombia", pt: "Colômbia", id: "Kolombia", de: "Kolumbien", fr: "Colombie" }, newsLang: "es-419", continent: "americas", lite: true },
  { code: "CL", name: { en: "Chile", ko: "칠레", ja: "チリ", zh: "智利", es: "Chile", pt: "Chile", id: "Chili", de: "Chile", fr: "Chili" }, newsLang: "es-419", continent: "americas", lite: true },
  { code: "PE", name: { en: "Peru", ko: "페루", ja: "ペルー", zh: "秘鲁", es: "Perú", pt: "Peru", id: "Peru", de: "Peru", fr: "Pérou" }, newsLang: "es-419", continent: "americas", lite: true },
];

// 중국은 Baidu 전용 지역이라 위 목록과 별도로 둔다.
export const EXTRA_SCOPES: Record<string, Record<Locale, string>> = {
  CN: { en: "China", ko: "중국", ja: "中国", zh: "中国", es: "China", pt: "China", id: "Tiongkok", de: "China", fr: "Chine" },
};

export const COUNTRY_CODES = COUNTRIES.map((c) => c.code);

// 화면에 보여주는 지역 = 구글·유튜브 수집 나라 + 별도 지역(중국)
export type Region = { code: string; name: Record<Locale, string>; continent: Continent; lite?: true };
export const REGIONS: Region[] = [
  ...COUNTRIES.map(({ code, name, continent, lite }) => ({ code, name, continent, ...(lite ? { lite } : {}) })),
  ...Object.entries(EXTRA_SCOPES).map(([code, name]) => ({ code, name, continent: "asia-oceania" as const })),
];
const CONTINENT_OF = new Map(REGIONS.map((r) => [r.code, r.continent]));
export const continentOf = (code: string): Continent | undefined => CONTINENT_OF.get(code.toUpperCase());
const LITE = new Set(REGIONS.filter((r) => r.lite).map((r) => r.code));
export const isLite = (code: string) => LITE.has(code.toUpperCase());
export const REGION_CODES = REGIONS.map((r) => r.code);

export function getRegion(code: string): Region | undefined {
  return REGIONS.find((r) => r.code === code.toUpperCase());
}

// 위키백과 국가별 데이터가 없는 나라 (Wikimedia 비공개, 대체 언어판도 품질 문제로 사용 안 함)
export const WIKI_UNAVAILABLE = [
  "HK", "VN", "TR", "NG", // NG: 국가별 결과가 늘 0건 (2026-12-16 확인)
  // 2026-12-17 추가한 나라 중 국가별 데이터가 없거나(404) 그 나라 언어판 문서가 10개 미만으로만 잡히는 곳
  "EG", "SA", "AE", "PK", "BD", "KE", "MY", "NZ", "IE", "CH", "PT", "GR", "NO", "DK", "CZ", "RO", "HU", "UA", "CO", "CL", "PE",
];
// 애플 뮤직 스토어가 없는 나라
export const APPLE_UNAVAILABLE = ["BD"];

// 그 지역을 수집하는 플랫폼
export type CollectedSource = "google-trends" | "youtube" | "youtube-music" | "wikipedia" | "baidu" | "apple-music";
export function sourcesFor(code: string): CollectedSource[] {
  const c = code.toUpperCase();
  if (c in EXTRA_SCOPES) return ["baidu", "apple-music"]; // 중국: 유튜브가 없고 애플 뮤직은 있다
  const list: CollectedSource[] = ["google-trends", "youtube", "youtube-music"];
  if (!APPLE_UNAVAILABLE.includes(c)) list.push("apple-music");
  if (!WIKI_UNAVAILABLE.includes(c)) list.push("wikipedia");
  return list;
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
