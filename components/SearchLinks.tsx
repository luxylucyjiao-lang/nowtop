// 상세 페이지 '직접 검색하기': 이슈를 바깥 포털에서 바로 찾아볼 수 있는 글자 링크 (로고·알약 버튼 없이 사이트의 다른 탭처럼 글자만, 새 탭)
// 순서: ① 이 이슈가 실제로 뜬 플랫폼 (순위 높은 순) ② 사용자 언어의 지역 포털 ③ 나머지 공통 버튼
// 가능하면 검색 대신 원본으로 바로 보낸다: 유튜브는 그 영상, 위키백과는 사용자 언어판에서 뜬 그 문서
import { getCountry } from "@/config/countries";
import { SOURCES, isYoutube, type SourceId } from "@/config/sources";
import type { Locale } from "@/lib/i18n";

export type Hit = { scope: string; source: SourceId; rank: number; url: string | null; project: string | null; term: string };

const REL = "noopener noreferrer nofollow";

const TEXT: Record<Locale, { heading: string; googleNews: string; naverNews: string; original: string }> = {
  en: { heading: "Search it yourself", googleNews: "Google News", naverNews: "Naver News", original: "Search the original term" },
  ko: { heading: "직접 검색하기", googleNews: "Google 뉴스", naverNews: "Naver 뉴스", original: "원어로 검색" },
  ja: { heading: "自分で検索", googleNews: "Google ニュース", naverNews: "Naver ニュース", original: "原語で検索" },
  zh: { heading: "自己搜索", googleNews: "Google 新闻", naverNews: "Naver 新闻", original: "用原文搜索" },
  es: { heading: "Búscalo tú mismo", googleNews: "Google Noticias", naverNews: "Naver Noticias", original: "Buscar el término original" },
  pt: { heading: "Pesquise você mesmo", googleNews: "Google Notícias", naverNews: "Naver Notícias", original: "Pesquisar o termo original" },
  id: { heading: "Cari sendiri", googleNews: "Google Berita", naverNews: "Naver Berita", original: "Cari istilah aslinya" },
  de: { heading: "Selbst suchen", googleNews: "Google News", naverNews: "Naver News", original: "Originalbegriff suchen" },
  fr: { heading: "Chercher soi-même", googleNews: "Google Actualités", naverNews: "Naver Actualités", original: "Chercher le terme d'origine" },
};

// Google 뉴스 화면 언어 (hl)
const NEWS_HL: Record<Locale, string> = { en: "en-US", ko: "ko", ja: "ja", zh: "zh-CN", es: "es-419", pt: "pt-BR", id: "id", de: "de", fr: "fr" };

const q = encodeURIComponent;
const googleNews = (term: string, l: Locale) => `https://news.google.com/search?q=${q(term)}&hl=${NEWS_HL[l]}`;
const google = (term: string) => `https://www.google.com/search?q=${q(term)}`;
// sp=CAI%3D: 업로드 날짜순 (최근 영상부터)
const youtubeSearch = (term: string) => `https://www.youtube.com/results?search_query=${q(term)}&sp=CAI%3D`;
const wikiSearch = (term: string, l: Locale) => `https://${l}.wikipedia.org/w/index.php?search=${q(term)}`;
const naverNews = (term: string) => `https://search.naver.com/search.naver?where=news&sort=1&query=${q(term)}`;
const yahooNews = (term: string) => `https://news.yahoo.co.jp/search?p=${q(term)}`;
const baidu = (term: string) => `https://www.baidu.com/s?wd=${q(term)}`;

const base = (lang: string) => lang.split("-")[0].toLowerCase();

type Btn = { key: string; label: string; href: string };

export function buildSearchButtons(locale: Locale, title: string, hits: Hit[]): Btn[] {
  const t = TEXT[locale];
  const best = (src: SourceId) => hits.filter((h) => h.source === src);

  // 유튜브: ① 사용자 언어를 쓰는 나라에서 가장 높았던 영상 ② 전체에서 가장 높았던 영상 ③ 없으면 최신순 검색
  // (30일 지난 영상은 주소가 지워져 있으므로 자동으로 검색으로 바뀐다)
  const videos = hits.filter((h) => isYoutube(h.source) && h.url);
  const video = videos.find((h) => base(getCountry(h.scope)?.newsLang ?? "") === locale) ?? videos[0];
  // 위키백과: 사용자 언어판에서 뜬 문서가 있으면 그 문서로, 아니면 사용자 언어판에서 검색
  const article = best("wikipedia").find((h) => h.url && h.project === `${locale}.wikipedia`);
  // 바이두: 바이두에서 뜬 중국어 검색어. 없으면 중국어 페이지에서만 중국어 제목으로
  const baiduTerm = best("baidu")[0]?.term || (locale === "zh" ? title : "");

  const make: Record<string, () => Btn | null> = {
    google: () => ({ key: "google", label: t.googleNews, href: googleNews(title, locale) }),
    youtube: () => ({ key: "youtube", label: "YouTube", href: video?.url ?? youtubeSearch(title) }),
    wikipedia: () => ({ key: "wikipedia", label: SOURCES.wikipedia.name[locale], href: article?.url ?? wikiSearch(title, locale) }),
    baidu: () => (baiduTerm ? { key: "baidu", label: "Baidu", href: baidu(baiduTerm) } : null),
    naver: () => ({ key: "naver", label: t.naverNews, href: naverNews(title) }),
    yahoo: () => ({ key: "yahoo", label: "Yahoo!ニュース", href: yahooNews(title) }),
    // 애플 뮤직: 차트에 나온 그 곡의 페이지 (사용자 언어의 나라 차트에 있으면 그 나라 주소)
    apple: () => (song ? { key: "apple", label: "Apple Music", href: song.url! } : null),
  };
  const songs = best("apple-music").filter((h) => h.url);
  const song = songs.find((h) => base(getCountry(h.scope)?.newsLang ?? "") === locale) ?? songs[0];
  const SOURCE_BTN: Record<SourceId, string> = { "google-trends": "google", "google-news": "google", youtube: "youtube", "youtube-music": "youtube", "apple-music": "apple", wikipedia: "wikipedia", baidu: "baidu" };

  const order: string[] = [];
  for (const h of hits) order.push(SOURCE_BTN[h.source]); // ① 순위 높은 플랫폼부터
  // ② 그 언어 사용자에게 익숙한 자국 대표 포털 (진원지와 무관하게 항상). 영어 등은 Google 뉴스가 그 역할
  if (locale === "ko") order.push("naver");
  if (locale === "ja") order.push("yahoo");
  if (locale === "zh") order.push("baidu");
  order.push("google", "youtube", "wikipedia"); // ③ 공통
  const out: Btn[] = [];
  for (const k of new Set(order)) {
    const b = make[k]?.();
    if (b) out.push(b);
  }
  return out;
}

export function SearchLinks({ locale, title, hits }: { locale: Locale; title: string; hits: Hit[] }) {
  const buttons = buildSearchButtons(locale, title, hits);
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 px-5 pt-4">
      <span className="mr-1 text-[13px] font-semibold">{TEXT[locale].heading}</span>
      {buttons.map((b) => (
        <a
          key={b.key}
          href={b.href}
          target="_blank"
          rel={REL}
          className="whitespace-nowrap text-[13px] text-muted underline-offset-4 hover:text-fg hover:underline"
        >
          {b.label} <span aria-hidden="true" className="text-faint">↗</span>
        </a>
      ))}
    </div>
  );
}

// 제목 아래 줄에 붙는 '원어로 검색' 작은 링크: 가장 순위가 높았던 원래 검색어를 그대로 Google에서
export function OriginalSearch({ locale, title, hits, prefix = "" }: { locale: Locale; title: string; hits: Hit[]; prefix?: string }) {
  const term = hits.find((h) => h.term)?.term;
  if (!term || term.trim().toLowerCase() === title.trim().toLowerCase()) return null;
  return (
    <>
      {prefix}
      <a href={google(term)} target="_blank" rel={REL} title={term} className="whitespace-nowrap underline underline-offset-[3px] hover:text-fg">
        {TEXT[locale].original} ↗
      </a>
    </>
  );
}
