import type { Locale } from "@/lib/i18n";

// 검색 결과에 나오는 제목. 사람들이 실제로 찾는 말("top searches malaysia", "top searches today")에 맞춘다 (2026-12-25 서치콘솔).
// title 은 검색 결과용, h1 은 화면의 큰 제목. 둘이 많이 다르면 구글이 제목을 바꿔 쓰므로 같은 말로 시작한다
type TitleText = {
  home: string;
  country: (name: string) => string;
  countryH1: (name: string) => string;
  google: (name: string) => string; // 구글 트렌드 탭
  googleH1: (name: string) => string;
  // 소개 글: 제목 + 상위 검색어 + 그 목록이 실제로 쓰는 출처
  meta: (heading: string, top: string[], sources: string[]) => string;
};

const the = (c: string) => (/^(United|Netherlands|Philippines|Czech Republic|Dominican)/.test(c) ? `the ${c}` : c);

export const TITLE: Record<Locale, TitleText> = {
  en: {
    home: "Top Searches Today Around the World",
    country: (c) => `Top Searches in ${the(c)} Today`,
    countryH1: (c) => `Top searches in ${the(c)}`,
    google: (c) => `Trending Google Searches in ${the(c)} Today`,
    googleH1: (c) => `Trending Google searches in ${the(c)}`,
    meta: (h, top, s) => `${h}: ${top.map((x, i) => `#${i + 1} ${x}`).join(", ")}. Sources: ${s.join(", ")}.`,
  },
  ko: {
    home: "오늘 전 세계 인기 검색어 순위",
    country: (c) => `오늘 ${c} 인기 검색어 순위`,
    countryH1: (c) => `${c} 인기 검색어`,
    google: (c) => `오늘 ${c} 구글 인기 검색어`,
    googleH1: (c) => `${c} 구글 인기 검색어`,
    meta: (h, top, s) => `${h}: ${top.map((x, i) => `${i + 1}위 ${x}`).join(", ")}. 출처: ${s.join(", ")}.`,
  },
  ja: {
    home: "世界の検索ランキング・急上昇ワード",
    country: (c) => `${c}の検索ランキング・急上昇ワード`,
    countryH1: (c) => `${c}の検索ランキング`,
    google: (c) => `${c}のGoogle急上昇ワード`,
    googleH1: (c) => `${c}のGoogle急上昇ワード`,
    meta: (h, top, s) => `${h}：${top.map((x, i) => `${i + 1}位 ${x}`).join("、")}。出典：${s.join("、")}。`,
  },
  zh: {
    home: "全球今日热搜榜",
    country: (c) => `${c}今日热搜榜`,
    countryH1: (c) => `${c}热搜榜`,
    google: (c) => `${c}今日 Google 热搜`,
    googleH1: (c) => `${c} Google 热搜`,
    meta: (h, top, s) => `${h}：${top.map((x, i) => `第${i + 1}名 ${x}`).join("，")}。来源：${s.join("、")}。`,
  },
  es: {
    home: "Lo más buscado hoy en el mundo",
    country: (c) => `Lo más buscado hoy en ${c}`,
    countryH1: (c) => `Lo más buscado en ${c}`,
    google: (c) => `Búsquedas de Google en tendencia hoy en ${c}`,
    googleH1: (c) => `Búsquedas de Google en tendencia en ${c}`,
    meta: (h, top, s) => `${h}: ${top.map((x, i) => `n.º ${i + 1} ${x}`).join(", ")}. Fuentes: ${s.join(", ")}.`,
  },
  pt: {
    home: "Mais pesquisados hoje no mundo",
    country: (c) => `Mais pesquisados hoje: ${c}`,
    countryH1: (c) => `Mais pesquisados: ${c}`,
    google: (c) => `Pesquisas do Google em alta hoje: ${c}`,
    googleH1: (c) => `Pesquisas do Google em alta: ${c}`,
    meta: (h, top, s) => `${h}. ${top.map((x, i) => `Nº ${i + 1} ${x}`).join(", ")}. Fontes: ${s.join(", ")}.`,
  },
  id: {
    home: "Pencarian teratas di dunia hari ini",
    country: (c) => `Pencarian teratas di ${c} hari ini`,
    countryH1: (c) => `Pencarian teratas di ${c}`,
    google: (c) => `Pencarian Google yang sedang tren di ${c} hari ini`,
    googleH1: (c) => `Pencarian Google yang sedang tren di ${c}`,
    meta: (h, top, s) => `${h}: ${top.map((x, i) => `#${i + 1} ${x}`).join(", ")}. Sumber: ${s.join(", ")}.`,
  },
  de: {
    home: "Top-Suchanfragen heute weltweit",
    country: (c) => `Top-Suchanfragen heute: ${c}`,
    countryH1: (c) => `Top-Suchanfragen: ${c}`,
    google: (c) => `Google-Suchanfragen im Trend heute: ${c}`,
    googleH1: (c) => `Google-Suchanfragen im Trend: ${c}`,
    meta: (h, top, s) => `${h}. ${top.map((x, i) => `Platz ${i + 1} ${x}`).join(", ")}. Quellen: ${s.join(", ")}.`,
  },
  fr: {
    home: "Recherches populaires aujourd'hui dans le monde",
    country: (c) => `Recherches populaires aujourd'hui : ${c}`,
    countryH1: (c) => `Recherches populaires : ${c}`,
    google: (c) => `Recherches Google en tendance aujourd'hui : ${c}`,
    googleH1: (c) => `Recherches Google en tendance : ${c}`,
    meta: (h, top, s) => `${h}. ${top.map((x, i) => `N° ${i + 1} ${x}`).join(", ")}. Sources : ${s.join(", ")}.`,
  },
};
