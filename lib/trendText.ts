// 검색 순위 / 트렌드 콘텐츠 구분 문구 (언어별)
// 트렌드 콘텐츠 = 유튜브 인기 영상·유튜브 음악·애플 뮤직 차트 (검색이 아니라 많이 보고 들은 것이라 검색 순위와 따로 계산)
import { TRENDING, type Portal } from "@/config/countries";
import { SOURCES } from "@/config/sources";
import type { Locale } from "@/lib/i18n";
import { WEEKLY } from "@/lib/weeklyText";

type TrendText = {
  searchTab: string; // 전 세계 위쪽 탭: 검색 순위
  trendTab: string; // 전 세계 위쪽 탭 / 나라 포털 탭: 트렌드 콘텐츠
  nav: string; // 탭 줄의 이름 (화면 읽기용)
  heading: [string, string];
  sub: string;
  categoryHeading: (name: string) => string;
  countryHeading: (country: string) => string;
  meta: (top: string[]) => string;
};

export const TREND: Record<Locale, TrendText> = {
  ko: {
    searchTab: "검색 순위",
    trendTab: "트렌드 콘텐츠",
    nav: "순위 종류",
    heading: ["지금 세계가", "보고 듣는 것"],
    sub: "유튜브·애플 뮤직 인기 차트 기준 · 3개 나라 이상에서 뜬 것만",
    categoryHeading: (name) => `${name} 트렌드 콘텐츠`,
    countryHeading: (c) => `${c} 트렌드 콘텐츠`,
    meta: (top) => `지금 세계에서 많이 보고 듣는 영상과 노래: ${top.join(", ")}`,
  },
  en: {
    searchTab: "Searches",
    trendTab: "Trending content",
    nav: "Ranking type",
    heading: ["What the world is", "watching and playing"],
    sub: "From YouTube and Apple Music charts · only what charts in 3+ countries",
    categoryHeading: (name) => `Trending content: ${name}`,
    countryHeading: (c) => `Trending content in ${c}`,
    meta: (top) => `Videos and songs the world is watching and playing now: ${top.join(", ")}`,
  },
  ja: {
    searchTab: "検索ランキング",
    trendTab: "トレンドコンテンツ",
    nav: "ランキングの種類",
    heading: ["いま世界が", "見て聴いているもの"],
    sub: "YouTube・Apple Musicの人気チャートから · 3か国以上で入ったものだけ",
    categoryHeading: (name) => `${name}のトレンドコンテンツ`,
    countryHeading: (c) => `${c}のトレンドコンテンツ`,
    meta: (top) => `いま世界でよく見られ、聴かれている動画と曲: ${top.join("、")}`,
  },
  zh: {
    searchTab: "搜索排行",
    trendTab: "热门内容",
    nav: "排行类型",
    heading: ["此刻全世界", "在看在听什么"],
    sub: "来自 YouTube 和 Apple Music 热门榜 · 只收录 3 个以上国家上榜的内容",
    categoryHeading: (name) => `${name}热门内容`,
    countryHeading: (c) => `${c}热门内容`,
    meta: (top) => `此刻全世界在看在听的视频和歌曲：${top.join("、")}`,
  },
  es: {
    searchTab: "Búsquedas",
    trendTab: "Contenido en tendencia",
    nav: "Tipo de clasificación",
    heading: ["Lo que el mundo", "ve y escucha ahora"],
    sub: "Listas de YouTube y Apple Music · solo lo que está en 3 países o más",
    categoryHeading: (name) => `Contenido en tendencia: ${name}`,
    countryHeading: (c) => `Contenido en tendencia en ${c}`,
    meta: (top) => `Videos y canciones que el mundo ve y escucha ahora: ${top.join(", ")}`,
  },
  pt: {
    searchTab: "Pesquisas",
    trendTab: "Conteúdo em alta",
    nav: "Tipo de ranking",
    heading: ["O que o mundo", "assiste e ouve agora"],
    sub: "Paradas do YouTube e do Apple Music · só o que está em 3 países ou mais",
    categoryHeading: (name) => `Conteúdo em alta: ${name}`,
    countryHeading: (c) => `Conteúdo em alta: ${c}`,
    meta: (top) => `Vídeos e músicas que o mundo assiste e ouve agora: ${top.join(", ")}`,
  },
  id: {
    searchTab: "Pencarian",
    trendTab: "Konten tren",
    nav: "Jenis peringkat",
    heading: ["Apa yang sedang", "ditonton dan didengar dunia"],
    sub: "Dari tangga YouTube dan Apple Music · hanya yang masuk di 3 negara atau lebih",
    categoryHeading: (name) => `Konten tren: ${name}`,
    countryHeading: (c) => `Konten tren di ${c}`,
    meta: (top) => `Video dan lagu yang sedang ditonton dan didengar dunia: ${top.join(", ")}`,
  },
  de: {
    searchTab: "Suchen",
    trendTab: "Trend-Inhalte",
    nav: "Art der Rangliste",
    heading: ["Was die Welt", "gerade schaut und hört"],
    sub: "Aus den Charts von YouTube und Apple Music · nur was in 3 oder mehr Ländern läuft",
    categoryHeading: (name) => `Trend-Inhalte: ${name}`,
    countryHeading: (c) => `Trend-Inhalte: ${c}`,
    meta: (top) => `Videos und Songs, die die Welt gerade schaut und hört: ${top.join(", ")}`,
  },
  fr: {
    searchTab: "Recherches",
    trendTab: "Contenus tendance",
    nav: "Type de classement",
    heading: ["Ce que le monde", "regarde et écoute"],
    sub: "Classements YouTube et Apple Music · seulement ce qui est classé dans 3 pays ou plus",
    categoryHeading: (name) => `Contenus tendance : ${name}`,
    countryHeading: (c) => `Contenus tendance : ${c}`,
    meta: (top) => `Vidéos et chansons que le monde regarde et écoute : ${top.join(", ")}`,
  },
};

export function portalName(p: Portal, locale: Locale) {
  return p === TRENDING ? TREND[locale].trendTab : SOURCES[p].name[locale];
}

// 전 세계 위쪽 탭: 검색 순위 · 트렌드 콘텐츠 · 주간 정리 (밑줄 탭)
export function worldKindTabs(locale: Locale) {
  const t = TREND[locale];
  return [
    { key: "search", label: t.searchTab, href: `/${locale}` },
    { key: "trend", label: t.trendTab, href: `/${locale}/trending` },
    { key: "weekly", label: WEEKLY[locale].tab, href: `/${locale}/weekly` },
  ];
}
