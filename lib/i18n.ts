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
  allSources: "All",
  noData: "No data yet. Check back after the next update.",
  notFound: "We couldn't find this topic. It may have dropped out of the rankings.",
  footer: "Rankings are built from public trending lists. Summaries are written by AI and may contain errors.",
  originalTerm: "Searched as",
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
  allSources: "종합",
  noData: "아직 데이터가 없습니다. 다음 갱신 후 다시 확인해 주세요.",
  notFound: "이 이슈를 찾을 수 없습니다. 순위에서 빠졌을 수 있습니다.",
  footer: "공개된 인기 검색어 목록을 모아 순위를 만듭니다. 설명은 AI가 작성하며 오류가 있을 수 있습니다.",
  originalTerm: "검색어",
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
