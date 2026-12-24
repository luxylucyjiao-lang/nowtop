// 나라별 목록에서 검색어 아래에 보여 줄 실제 뉴스 제목 고르기 (AI 없음).
// 구글 트렌드가 검색어와 함께 준 뉴스 가운데, 제목에 검색어나 이슈 이름이 들어 있는 것만 쓴다.
// 들어 있는 뉴스가 없는 검색어는 수집기가 AI에게 고르게 한 것(collector/ai/newsPick.ts)을 쓰고, 그것도 없으면 비워 둔다.
export type Headline = { title: string; publisher: string | null };
type News = Headline & { published_at: string | null; first_seen_at: string };

export const HEADLINE_DAYS = 3; // 예전에 떴을 때의 뉴스는 지금의 이유가 아니다
const JUNK = /licensable picture|stock photo|写真特集|画像・写真/i;

const flat = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// 띄어쓰기로 낱말을 나누지 않거나 조사가 붙는 글자 (한국어·일본어·중국어·태국어)
const JOINED = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

export function mentions(title: string, name: string): boolean {
  const n = flat(name);
  if (!n) return false;
  const h = ` ${flat(title)} `;
  if (JOINED.test(name)) return h.replace(/ /g, "").includes(n.replace(/ /g, ""));
  const words = n.split(" ").filter((w) => w.length > 1);
  return words.length > 0 && words.every((w) => h.includes(` ${w} `));
}

// 최근 며칠 안의 쓸 만한 뉴스 (최신순)
export function freshNews<T extends News>(news: T[], now: string): T[] {
  const cut = Date.parse(now) - HEADLINE_DAYS * 86400e3;
  return news
    .filter((n) => Date.parse(n.published_at ?? n.first_seen_at) >= cut && !JUNK.test(n.title))
    .sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
}

export const ownHeadline = <T extends News>(news: T[], names: string[], now: string): T | undefined =>
  freshNews(news, now).find((n) => names.some((x) => mentions(n.title, x)));

// 뉴스 제목 끝에 언론사 이름이 한 번 더 붙은 것은 뗀다 ("… - 조선일보")
export function tidy(n: Headline): Headline {
  const p = n.publisher?.trim();
  const title = p && n.title.endsWith(p) ? n.title.slice(0, -p.length).replace(/[\s\-–—|·:]+$/u, "") : n.title;
  return { title: title || n.title, publisher: p || null };
}
