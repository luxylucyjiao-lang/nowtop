// 나라별 목록에서 제목에 검색어가 들어 있는 뉴스가 없는 검색어 (예: "국민연금공단" ← "국민연금 수급연령 되면 자동지급").
// 왜 떴는지 AI가 새로 쓰지 않고, 이미 받아 둔 뉴스 가운데 이유가 되는 것을 "고르기만" 하게 한다. 확실한 것이 없으면 비워 둔다.
//   1) 후보: 그 검색어와 함께 온 뉴스 + 같은 나라 목록의 다른 뉴스 (뉴스 없이 온 검색어도 옆 검색어와 같은 일 때문인 경우가 많다)
//   2) 고른 것을 다른 요청으로 한 번 더 확인한다 (순서를 바꾸고 하나씩만 보여 준다)
// 결과는 데이터 파일(lib/bundle.ts picks)에만 둔다. 한 검색어는 뉴스가 새로 오지 않으면 하루 동안 다시 묻지 않는다.
import type { Bundle, Pick } from "../../lib/bundle";
import { freshNews, ownHeadline } from "../../lib/headline";
import { getRegion } from "../../config/countries";
import { SOURCES } from "../../config/sources";
import { callJson } from "./providers";

const BATCH = 15;
const CONCURRENCY = 3;
const MAX_PER_RUN = 200;
const TIME_BUDGET_MS = 2 * 60_000;
const KEEP_MS = 24 * 3600e3;
const OTHER_NEWS = 10; // 같은 나라의 다른 뉴스는 검색어마다 하나씩, 이만큼만

const PICK = `You match trending search terms with news headlines. Each group is one country: "headlines" (numbered) and "terms". A term's "own" lists the headline numbers that came with it.
For each term choose the ONE headline that explains why people in that country search the term now: the headline's story is directly about the term's subject, or the term is a person, organization, place, product or key word at the centre of that very story.
Headlines in "own" are more likely, but they are often about something else. A headline from another term counts only when it is clearly the same story.
When the term is an everyday word (weather, rain, housing, protest, theft, a kind of product or job), the story must happen in or directly concern the searching country; news from another country never explains it.
Never choose advertisements, price deals, cartoons, horoscopes or shopping tips.
Do not choose a headline just because it shares a topic area, a country or a common word. If you are not sure, answer 0. Most terms without a clear headline must get 0.
Return JSON {"items":[{"id":1,"n":12},{"id":2,"n":0}]} with every term id.`;

const VERIFY = `Each item is a search term trending in a country and one news headline shown under it on a website as the reason it trends.
"ok": true only if a reader would see at once that the headline is about the term or about the story the term belongs to (another name, abbreviation or translation of the same thing counts; so does a company's own product or an office held by the person in the headline).
"ok": false if the headline is about something else, or the link must be guessed.
"ok": false if the term is an everyday word or a local service (weather, housing, theft, a shop's opening hours) and the headline is about another country than the one searching.
"ok": false if the term is a newspaper, broadcaster, news site, streaming site, shop or app and the headline is just a story it published, or only uses the name as an ordinary word. It must be news about that company or service itself.
"ok": false for advertisements, price deals, cartoons, horoscopes and shopping tips.
Return JSON {"items":[{"id":1,"ok":true}]} with every id.`;

const AD = /\b(monthly deal|best deals?|cheaper way to buy|\d+% off|promo codes?|coupons?)\b/i;
const flat = (x: string) => x.normalize("NFKD").toLowerCase().replace(/\.(com|net|org|[a-z]{2})$/, "").replace(/[^\p{L}\p{N}]+/gu, "");
// 신문사·방송사 이름을 검색한 것에 그 회사가 낸 아무 기사나 붙는 것을 막는다
export const byOutlet = (names: string[], publisher: string | null) => {
  const p = flat(publisher ?? "");
  return p.length > 2 && names.some((x) => { const n = flat(x); return n.length > 2 && (p.includes(n) || n.includes(p)); });
};

type Term = { id: number; scope: string; text: string; name: string; own: string[] };

export type PickInput = { terms: Term[]; headlines: Map<string, { title: string; publisher: string | null; first: boolean }[]> };

export async function pickHeadlines(input: PickInput, until: number): Promise<{ picks: Map<number, { title: string; publisher: string | null } | null>; asked: number }> {
  const picks = new Map<number, { title: string; publisher: string | null } | null>();
  const chosen: { t: Term; h: { title: string; publisher: string | null } }[] = [];
  const terms = [...input.terms].sort((a, b) => a.scope.localeCompare(b.scope));
  let asked = 0;
  // 한 묶음이 실패해도 나머지는 계속한다 (실패한 것은 다음 수집 때 다시)
  const each = async <T>(all: T[], size: number, stopAt: number, work: (part: T[]) => Promise<void>) => {
    let next = 0;
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        while (next < all.length && Date.now() < stopAt) {
          const part = all.slice(next, (next += size));
          asked++;
          try {
            await work(part);
          } catch (e) {
            console.log(`  뉴스 고르기 실패: ${e instanceof Error ? e.message.slice(0, 160) : e}`);
          }
        }
      }),
    );
  };
  await each(terms, BATCH, until - 40_000, async (part) => {
    const list = new Map<number, { scope: string; title: string; publisher: string | null }>();
    let n = 0;
    const groups = [...new Set(part.map((t) => t.scope))].map((scope) => {
      const mine = part.filter((t) => t.scope === scope);
      const own = new Set(mine.flatMap((t) => t.own));
      const all = input.headlines.get(scope) ?? [];
      const use = [...all.filter((h) => own.has(h.title)), ...all.filter((h) => h.first && !own.has(h.title)).slice(0, OTHER_NEWS)];
      const no = new Map<string, number>();
      for (const h of use) {
        list.set(++n, { scope, ...h });
        no.set(h.title, n);
      }
      return {
        country: getRegion(scope)?.name.en ?? scope,
        headlines: Object.fromEntries(use.map((h) => [no.get(h.title)!, h.title.slice(0, 160)])),
        terms: mine.map((t) => ({ id: t.id, term: t.text, ...(t.name !== t.text ? { meaning: t.name } : {}), own: t.own.map((x) => no.get(x)).filter(Boolean) })),
      };
    });
    const res = JSON.parse((await callJson(PICK, JSON.stringify({ groups }), until - 20_000)).text) as { items?: { id: unknown; n: unknown }[] };
    const got = new Map((res.items ?? []).map((o) => [Number(o.id), Number(o.n)]));
    for (const t of part) {
      if (!got.has(t.id)) continue; // 답이 빠진 것은 다음 수집 때 다시
      const h = list.get(got.get(t.id)!);
      if (h && h.scope === t.scope && !AD.test(h.title) && !byOutlet([t.text, t.name], h.publisher)) chosen.push({ t, h: { title: h.title, publisher: h.publisher } });
      else picks.set(t.id, null);
    }
  });
  await each(chosen, BATCH * 2, until - 15_000, async (some) => {
    const part = [...some].reverse();
    const items = part.map(({ t, h }) => ({ id: t.id, term: t.text, ...(t.name !== t.text ? { meaning: t.name } : {}), country: getRegion(t.scope)?.name.en ?? t.scope, headline: h.title.slice(0, 160) }));
    const res = JSON.parse((await callJson(VERIFY, JSON.stringify({ items }), until)).text) as { items?: { id: unknown; ok: unknown }[] };
    const ok = new Map((res.items ?? []).map((o) => [Number(o.id), o.ok]));
    for (const { t, h } of part) if (ok.has(t.id)) picks.set(t.id, ok.get(t.id) === true ? h : null);
  });
  return { picks, asked };
}

// 데이터 파일에서 고를 검색어를 모은다. prev: 지난 파일에서 이미 고른 것
export function pickInput(b: Bundle, prev: Pick[]): PickInput & { kept: Pick[] } {
  const now = Date.parse(b.generatedAt);
  const snaps = new Map(b.snaps.latest.filter((s) => s.source_id === "google-trends").map((s) => [s.id, s.scope]));
  const kw = new Map(b.keywords.map((k) => [k.id, k]));
  const topic = new Map(b.topics.map((t) => [t.id, t]));
  const news = new Map<number, Bundle["news"]>();
  for (const n of b.news) (news.get(n.keyword_id) ?? news.set(n.keyword_id, []).get(n.keyword_id)!).push(n);
  const before = new Map(prev.filter((p) => now - Date.parse(p.at) < KEEP_MS).map((p) => [`${p.id}|${p.scope}`, p]));
  const headlines: PickInput["headlines"] = new Map();
  const terms: Term[] = [];
  const kept: Pick[] = [];
  for (const i of [...b.items].sort((x, y) => x.rank - y.rank)) {
    const scope = snaps.get(i.snapshot_id);
    const k = kw.get(i.keyword_id);
    if (!scope || !k || k.is_sensitive || i.rank > SOURCES["google-trends"].show) continue;
    const fresh = freshNews(news.get(k.id) ?? [], b.generatedAt);
    const list = headlines.get(scope) ?? headlines.set(scope, []).get(scope)!;
    fresh.slice(0, 3).forEach((n, j) => {
      if (!list.some((x) => x.title === n.title)) list.push({ title: n.title, publisher: n.publisher, first: j === 0 });
    });
    const t = k.topic_id ? topic.get(k.topic_id) : undefined;
    const names = [k.text, ...(t ? [t.name, ...t.topic_localizations.map((l) => l.title)] : [])];
    if (ownHeadline(fresh, names, b.generatedAt)) continue;
    const old = before.get(`${k.id}|${scope}`);
    // 새 뉴스가 오지 않았으면 지난 결과를 그대로 쓴다
    if (old && !fresh.some((n) => n.first_seen_at > old.at)) kept.push(old);
    else terms.push({ id: k.id, scope, text: k.text, name: t?.name ?? k.text, own: fresh.slice(0, 3).map((n) => n.title) });
  }
  return { headlines, terms: terms.slice(0, MAX_PER_RUN), kept };
}

// 데이터 파일에 고른 결과를 붙인다. 같은 검색어가 여러 나라에 있으면 나라마다 따로 고른다
export async function fillPicks(b: Bundle, prev: Pick[]): Promise<{ picks: Pick[]; asked: number; found: number; terms: number }> {
  const { headlines, terms, kept } = pickInput(b, prev);
  // 한두 글자 검색어("f", "a")는 뜻을 알 수 없어 고르지 않는다 (한자·한글은 한 글자도 뜻이 있어 두 글자부터 묻는다)
  const ask = terms.filter((t) => [...t.text.trim()].length > (/[\p{Script=Han}\p{Script=Hangul}]/u.test(t.text) ? 1 : 2));
  const done: Pick[] = terms.filter((t) => !ask.includes(t)).map((t) => ({ id: t.id, scope: t.scope, at: b.generatedAt, title: "", publisher: null }));
  // 요청 안에서는 (검색어, 나라)마다 다른 번호를 쓴다
  const numbered = ask.map((t, i) => ({ ...t, id: i + 1 }));
  const r = await pickHeadlines({ terms: numbered, headlines }, Date.now() + TIME_BUDGET_MS);
  for (const [n, h] of r.picks) done.push({ id: ask[n - 1].id, scope: ask[n - 1].scope, at: b.generatedAt, title: h?.title ?? "", publisher: h?.publisher ?? null });
  return { picks: [...kept, ...done], asked: r.asked, found: done.filter((p) => p.title).length, terms: terms.length };
}
