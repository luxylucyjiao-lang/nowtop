// 페이지 주소 만들기 (서버·브라우저 공용)

// 나라 페이지 주소: /ko/country/kr (종합), /ko/country/kr/youtube (플랫폼),
// /ko/country/kr/all/sports (종합+카테고리), /ko/country/kr/youtube/sports (플랫폼+카테고리)
export function countryPath(locale: string, code: string, source?: string, category?: string) {
  const base = `/${locale}/country/${code.toLowerCase()}`;
  if (category) return `${base}/${source ?? "all"}/${category}`;
  return source ? `${base}/${source}` : base;
}

// 목록 주소를 거꾸로 읽기: 어느 나라·플랫폼·카테고리 목록인지
export type ListContext = { code?: string; source?: string; category?: string };
export function parseListPath(path: string): ListContext | null {
  const m = path.match(/^\/[a-z]{2}(?:\/(country|category)\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?)?\/?$/);
  if (!m) return null;
  if (!m[1]) return {}; // 전 세계
  if (m[1] === "category") return { category: m[2] };
  return { code: m[2].toUpperCase(), source: m[3] && m[3] !== "all" ? m[3] : undefined, category: m[4] };
}
