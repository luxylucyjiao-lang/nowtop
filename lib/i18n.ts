// 화면 문구 (영어 / 한국어). 새 언어를 추가하면 config/limits.ts 의 LOCALES 와 여기에 함께 추가한다.
import { LOCALES } from "@/config/limits";

export type Locale = (typeof LOCALES)[number];

export const hasLocale = (v: string): v is Locale => (LOCALES as readonly string[]).includes(v);

export const SITE_NAME = "Nowtop";

const en = {
  tagline: "What the world is searching right now",
  heading: ["What the world", "is searching now"],
  world: "World",
  more: "More",
  basis: (time: string, countries: number, sources: number) => `As of ${time} · ${countries} countries, ${sources} sources`,
  countriesN: (n: number) => (n === 1 ? "1 country" : `${n} countries`),
  showMore: (n: number) => `Show top ${n}`,
  backToWorld: "World ranking",
  searchedIn: (n: number) => `Searched in ${n === 1 ? "1 country" : `${n} countries`}`,
  aiNote: "This summary was written by AI from the public news headlines below.",
  aiNoteNoNews: "This summary was written by AI from public information about where this is trending.",
  relatedNews: "Related news",
  whereTrending: "Where it's trending",
  rankIn: (country: string, source: string, rank: number) => `${country} · ${source} #${rank}`,
  othersN: (n: number) => `and ${n} more`,
  countryHeading: (name: string) => `Trending in ${name}`,
  allCountries: "All countries",
  close: "Close",
  darkMode: "Dark mode",
  lightMode: "Light mode",
  allSources: "All",
  noData: "No data yet. Check back after the next update.",
  notFound: "We couldn't find this topic. It may have dropped out of the rankings.",
  footer: "Rankings are built from public trending lists. Summaries are written by AI and may contain errors.",
  originalTerm: "Searched as",
  bestRank: (n: number) => `Peaked at #${n}`,
  onListFor: (hours: number) => (hours < 1 ? "Under 1h on list" : hours < 48 ? `${hours}h on list` : `${Math.floor(hours / 24)}d on list`),
  topSource: (country: string, source: string, rank: number) => `#${rank} on ${source} ${country}`,
  rankingGuide: "How the ranking works",
  risingHeading: "Just in",
  risingNote: (n: number) => `New since the last update, below the top ${n}`,
  longestHeading: "Staying longest",
  longestNote: "Longest time in the ranking without dropping out",
  rankUp: (n: number) => `up ${n}`,
  rankDown: (n: number) => `down ${n}`,
  newEntry: "new",
  countrySourceHeading: (name: string, source: string) => `${source} trends in ${name}`,
  categoryHeading: (name: string) => `Trending in ${name}`,
  countryCategoryHeading: (name: string, cat: string, source?: string) =>
    `${cat} trends in ${name}${source ? ` on ${source}` : ""}`,
  noCategoryItems: "Nothing in this category on the list right now.",
  categorySub: "Worldwide, across all countries and platforms",
  allCategories: "All",
  categoryNav: "Categories",
  platformNav: "Platforms",
  metaCategory: (name: string, top: string[]) =>
    `${name} topics the world is searching now: ${top.map((x, i) => `#${i + 1} ${x}`).join(", ")}. From 27 countries, updated every 90 minutes.`,
  metaHome: (top: string[]) =>
    `What the world is searching now: ${top.map((x, i) => `#${i + 1} ${x}`).join(", ")}. Google Trends, YouTube, Wikipedia and Baidu from 27 countries, updated every 90 minutes.`,
  metaCountry: (name: string, top: string[]) =>
    `Trending in ${name} now: ${top.map((x, i) => `#${i + 1} ${x}`).join(", ")}. With why each topic is trending.`,
};

const ko: typeof en = {
  tagline: "지금 세계가 검색하는 것",
  heading: ["지금 세계가", "검색하는 것"],
  world: "전 세계",
  more: "더보기",
  basis: (time, countries, sources) => `${time} 기준 · ${countries}개국, ${sources}개 출처`,
  countriesN: (n) => `${n}개국`,
  showMore: (n) => `${n}위까지 보기`,
  backToWorld: "전 세계 순위",
  searchedIn: (n) => `${n}개국에서 검색`,
  aiNote: "이 설명은 아래 공개 뉴스 제목을 바탕으로 AI가 작성했습니다.",
  aiNoteNoNews: "이 설명은 검색된 곳 등 공개 정보를 바탕으로 AI가 작성했습니다.",
  relatedNews: "관련 뉴스",
  whereTrending: "검색된 곳",
  rankIn: (country, source, rank) => `${country} ${source} ${rank}위`,
  othersN: (n) => `외 ${n}곳`,
  countryHeading: (name) => `${name} 인기 검색어`,
  allCountries: "모든 나라",
  close: "닫기",
  darkMode: "어두운 화면",
  lightMode: "밝은 화면",
  allSources: "종합",
  noData: "아직 데이터가 없습니다. 다음 갱신 후 다시 확인해 주세요.",
  notFound: "이 이슈를 찾을 수 없습니다. 순위에서 빠졌을 수 있습니다.",
  footer: "공개된 인기 검색어 목록을 모아 순위를 만듭니다. 설명은 AI가 작성하며 오류가 있을 수 있습니다.",
  originalTerm: "검색어",
  bestRank: (n) => `한때 ${n}위`,
  onListFor: (hours) => (hours < 1 ? "1시간 미만" : hours < 48 ? `${hours}시간 연속` : `${Math.floor(hours / 24)}일 연속`),
  topSource: (country, source, rank) => `${country} ${source} ${rank}위`,
  rankingGuide: "순위는 이렇게 매깁니다",
  risingHeading: "새로 떠오른 것",
  risingNote: (n) => `직전 갱신 이후 새로 들어온 이슈 (${n}위 아래)`,
  longestHeading: "가장 오래 머문 것",
  longestNote: "순위에서 빠지지 않고 가장 오래 머문 이슈",
  rankUp: (n) => `${n}계단 상승`,
  rankDown: (n) => `${n}계단 하락`,
  newEntry: "새로 진입",
  countrySourceHeading: (name, source) => `${name} ${source} 인기`,
  categoryHeading: (name) => `${name} 인기 검색어`,
  countryCategoryHeading: (name, cat, source) => `${name}${source ? ` ${source}` : ""} ${cat} 인기`,
  noCategoryItems: "지금 목록에는 이 카테고리 이슈가 없습니다.",
  categorySub: "전 세계 모든 나라·플랫폼 기준",
  allCategories: "전체",
  categoryNav: "카테고리",
  platformNav: "플랫폼",
  metaCategory: (name, top) =>
    `지금 전 세계가 검색하는 ${name} 이슈: ${top.map((x, i) => `${i + 1}위 ${x}`).join(", ")}. 27개국 기준, 1시간 30분마다 갱신합니다.`,
  metaHome: (top) =>
    `지금 전 세계가 검색하는 것: ${top.map((x, i) => `${i + 1}위 ${x}`).join(", ")}. 27개국 구글 트렌드·유튜브·위키백과·바이두를 모아 1시간 30분마다 갱신합니다.`,
  metaCountry: (name, top) =>
    `지금 ${name}에서 많이 검색하는 것: ${top.map((x, i) => `${i + 1}위 ${x}`).join(", ")}. 왜 떴는지 함께 알려 드립니다.`,
};

export const DICT: Record<Locale, typeof en> = { en, ko };

// 기준 시각 표시: 한국어는 한국 시간, 영어는 UTC
export function formatTime(iso: string, locale: Locale): string {
  const d = new Date(iso);
  return locale === "ko"
    ? new Intl.DateTimeFormat("ko-KR", {
        month: "long",
        day: "numeric",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: "Asia/Seoul",
      }).format(d)
    : new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: "UTC",
        timeZoneName: "short",
      }).format(d);
}
