// 나라별 인터넷 사용자 수 (백만 명) = 인구 × 인터넷 사용률
//  - 인구: UN World Population Prospects 2024, 2025년 추정치 (https://population.un.org/wpp/)
//  - 인터넷 사용률: DataReportal 집계 (Wikipedia "List of countries by number of Internet users",
//    2025년 12월 기준 표, https://en.wikipedia.org/wiki/List_of_countries_by_number_of_internet_users)
//  1년에 한 번 정도 갱신하면 충분하다 (순위에는 로그로 완만하게만 반영되므로 몇 %의 오차는 영향이 작다)
const DATA: Record<string, { population: number; rate: number }> = {
  US: { population: 347.3, rate: 94.7 },
  IN: { population: 1463.9, rate: 70.0 },
  CN: { population: 1416.1, rate: 91.8 },
  JP: { population: 123.1, rate: 85.5 },
  BR: { population: 212.8, rate: 86.5 },
  ID: { population: 285.7, rate: 80.2 },
  DE: { population: 84.1, rate: 95.5 },
  GB: { population: 69.6, rate: 97.8 },
  MX: { population: 131.9, rate: 83.6 },
  FR: { population: 66.7, rate: 95.7 },
  RU: { population: 143.9, rate: 95.6 },
  KR: { population: 51.7, rate: 96.9 },
  TR: { population: 87.7, rate: 90.4 },
  IT: { population: 59.1, rate: 91.1 },
  ES: { population: 47.9, rate: 96.8 },
  PH: { population: 116.8, rate: 81.3 },
  VN: { population: 101.6, rate: 87.1 },
  TH: { population: 71.6, rate: 94.6 },
  CA: { population: 40.1, rate: 95.2 },
  PL: { population: 38.1, rate: 90.5 },
  AR: { population: 45.9, rate: 91.1 },
  AU: { population: 26.97, rate: 96.1 },
  NG: { population: 237.5, rate: 47.5 },
  ZA: { population: 64.7, rate: 79.5 },
  NL: { population: 18.3, rate: 99.0 },
  TW: { population: 23.1, rate: 97.3 },
  HK: { population: 7.4, rate: 95.9 },
  SG: { population: 5.9, rate: 97.4 },
  // 2026-12-17 추가한 나라: 인구는 UN WPP 2024의 2025년 추정, 사용률은 위 목록의 2026년 값
  EG: { population: 118.4, rate: 82.2 },
  SA: { population: 34.6, rate: 99.0 },
  AE: { population: 11.3, rate: 99.0 },
  IL: { population: 9.5, rate: 91.6 },
  KE: { population: 57.5, rate: 40.6 },
  PK: { population: 255.2, rate: 57.3 },
  BD: { population: 175.7, rate: 53.4 },
  MY: { population: 36.0, rate: 98.3 },
  NZ: { population: 5.25, rate: 95.2 },
  IE: { population: 5.31, rate: 99.0 },
  BE: { population: 11.76, rate: 96.9 },
  AT: { population: 9.11, rate: 95.6 },
  CH: { population: 8.97, rate: 99.0 },
  PT: { population: 10.41, rate: 90.0 },
  GR: { population: 9.94, rate: 89.9 },
  SE: { population: 10.66, rate: 98.5 },
  NO: { population: 5.62, rate: 99.0 },
  DK: { population: 6.0, rate: 99.0 },
  FI: { population: 5.62, rate: 98.4 },
  CZ: { population: 10.61, rate: 95.1 },
  RO: { population: 18.91, rate: 94.8 },
  HU: { population: 9.63, rate: 93.5 },
  UA: { population: 38.98, rate: 90.1 },
  CO: { population: 53.43, rate: 80.9 },
  CL: { population: 19.86, rate: 95.6 },
  PE: { population: 34.58, rate: 84.2 },};

export const internetUsers = (code: string) => {
  const d = DATA[code];
  return d ? (d.population * d.rate) / 100 : undefined;
};

// 세계 순위의 나라 가중치 = 1 + 0.5 × log10(인터넷 사용자 ÷ 1억 명), 0.5 ~ 1.5 사이로 자른다 (2026-12-17 제곱근 → 로그)
// 사용자가 10배 많아야 0.5배 더 받는다. 그래서 두 나라의 1위가 큰 나라 한 곳의 1위를 항상 이긴다
// (예: 인도·중국 1.5, 미국 1.26, 일본 1.01, 나이지리아 1.03, 한국 0.85, 싱가포르 0.5)
const REF_USERS = 100;
export const COUNTRY_WEIGHT_MIN = 0.5;
export const COUNTRY_WEIGHT_MAX = 1.5;
export function countryWeight(code: string): number {
  const u = internetUsers(code);
  if (!u) return 1;
  return Math.min(COUNTRY_WEIGHT_MAX, Math.max(COUNTRY_WEIGHT_MIN, 1 + 0.5 * Math.log10(u / REF_USERS)));
}