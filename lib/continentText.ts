// 대륙별 순위 화면 문구 (언어별). 대륙 이름은 config/countries.ts 의 CONTINENTS
import { CONTINENTS, type Continent } from "@/config/countries";
import type { Locale } from "@/lib/i18n";

// 한국어 조사: 받침이 있으면 "이", 없으면 "가" (유럽이, 아메리카가)
function ga(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 ? "이" : "가";
}

type ContinentText = {
  by: string; // 전 세계 화면의 "대륙별:" 줄
  search: (c: string) => [string, string]; // 검색 순위 제목 두 줄
  trend: (c: string) => [string, string]; // 트렌드 콘텐츠 제목 두 줄
  sub: (c: string) => string; // 제목 아래 설명
  empty: string;
};

export const CONTINENT_TEXT: Record<Locale, ContinentText> = {
  ko: {
    by: "대륙별",
    search: (c) => [`지금 ${c}${ga(c)}`, "검색하는 것"],
    trend: (c) => [`지금 ${c}${ga(c)}`, "보고 듣는 것"],
    sub: (c) => `${c} 나라 2곳 이상에서 뜬 것만`,
    empty: "아직 이 대륙의 2개 나라 이상에서 함께 뜬 것이 없습니다.",
  },
  en: {
    by: "By continent",
    search: (c) => ["What " + c + " is", "searching now"],
    trend: (c) => ["What " + c + " is", "watching and playing"],
    sub: (c) => `Only what trends in 2+ countries in ${c}`,
    empty: "Nothing is trending in 2 or more countries on this continent yet.",
  },
  ja: {
    by: "大陸別",
    search: (c) => [`いま${c}で`, "検索されていること"],
    trend: (c) => [`いま${c}で`, "見て聴かれているもの"],
    sub: (c) => `${c}の2か国以上で話題のものだけ`,
    empty: "この大陸の2か国以上で同時に話題のものはまだありません。",
  },
  zh: {
    by: "按大洲",
    search: (c) => [`此刻${c}`, "在搜索什么"],
    trend: (c) => [`此刻${c}`, "在看在听什么"],
    sub: (c) => `只收录在${c} 2 个以上国家走红的内容`,
    empty: "这个大洲还没有在 2 个以上国家同时走红的内容。",
  },
  es: {
    by: "Por continente",
    search: (c) => ["Lo que busca", `${c} ahora`],
    trend: (c) => ["Lo que ve y escucha", `${c} ahora`],
    sub: (c) => `Solo lo que es tendencia en 2 o más países de ${c}`,
    empty: "Todavía no hay nada en tendencia en 2 o más países de este continente.",
  },
  pt: {
    by: "Por continente",
    search: (c) => ["O que se pesquisa", `agora em ${c}`],
    trend: (c) => ["O que se assiste e ouve", `agora em ${c}`],
    sub: (c) => `Só o que está em alta em 2 ou mais países de ${c}`,
    empty: "Ainda não há nada em alta em 2 ou mais países deste continente.",
  },
  id: {
    by: "Per benua",
    search: (c) => ["Yang sedang dicari", `di ${c}`],
    trend: (c) => ["Yang sedang ditonton dan didengar", `di ${c}`],
    sub: (c) => `Hanya yang tren di 2 negara atau lebih di ${c}`,
    empty: "Belum ada yang tren di 2 negara atau lebih di benua ini.",
  },
  de: {
    by: "Nach Kontinent",
    search: (c) => ["Was gerade gesucht wird:", c],
    trend: (c) => ["Was gerade geschaut und gehört wird:", c],
    sub: (c) => `Nur was in 2 oder mehr Ländern in ${c} gefragt ist`,
    empty: "Noch ist nichts in 2 oder mehr Ländern dieses Kontinents gleichzeitig gefragt.",
  },
  fr: {
    by: "Par continent",
    search: (c) => ["Ce qu'on recherche", `en ce moment : ${c}`],
    trend: (c) => ["Ce qu'on regarde et écoute", `en ce moment : ${c}`],
    sub: (c) => `Seulement ce qui est en vogue dans 2 pays ou plus (${c})`,
    empty: "Rien n'est encore en vogue dans 2 pays ou plus de ce continent.",
  },
};

// 주소에 쓰는 대륙 이름
export const continentName = (id: Continent, locale: Locale) => CONTINENTS.find((c) => c.id === id)!.name[locale];
export const isContinent = (s: string): s is Continent => CONTINENTS.some((c) => c.id === s);
export const continentHref = (locale: Locale, id: Continent, trend = false) => `/${locale}/region/${id}${trend ? "/trending" : ""}`;
