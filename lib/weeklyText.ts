// 주간 정리 화면의 문구 (언어별)
import type { Locale } from "@/lib/i18n";
import { weekEnd, weekStart } from "@/lib/weekly";

type WeeklyText = {
  tab: string;
  heading: [string, string];
  title: (range: string) => string;
  meta: (range: string, top: string[]) => string;
  sports: string;
  peak: (countries: string) => string;
  hours: (h: number) => string;
  under: string;
  weeks: string;
  empty: string;
  note: string;
};

export const WEEKLY: Record<Locale, WeeklyText> = {
  ko: {
    tab: "주간 정리",
    heading: ["한 주 동안", "세계가 찾은 것"],
    title: (r) => `세계 인기 검색어 주간 정리 (${r})`,
    meta: (r, top) => `${r} 한 주 동안 세계가 가장 많이 찾은 이슈: ${top.join(", ")}`,
    sports: "스포츠",
    peak: (c) => `가장 많을 때 ${c}`,
    hours: (h) => `세계 순위에 ${h}시간`,
    under: "함께 뜬 것",
    weeks: "지난 주간 정리",
    empty: "첫 주간 정리를 준비하고 있습니다.",
    note: "매시간 매긴 세계 순위의 점수를 한 주(월요일~일요일, UTC 기준) 동안 더해 줄을 세웁니다. 왜 떴는지 분명하지 않은 이슈는 넣지 않습니다.",
  },
  en: {
    tab: "Weekly recap",
    heading: ["What the world", "searched for in a week"],
    title: (r) => `Top searches worldwide, weekly recap (${r})`,
    meta: (r, top) => `What the world searched for most, ${r}: ${top.join(", ")}`,
    sports: "Sports",
    peak: (c) => `${c} at its peak`,
    hours: (h) => `${h}h in the world ranking`,
    under: "Also searched",
    weeks: "Past weeks",
    empty: "The first weekly recap is on its way.",
    note: "We add up each topic's hourly world ranking scores over the week (Monday to Sunday, UTC). Topics with no clear reason for trending are left out.",
  },
  ja: {
    tab: "週間まとめ",
    heading: ["この1週間", "世界が検索したこと"],
    title: (r) => `世界の人気検索ワード 週間まとめ（${r}）`,
    meta: (r, top) => `${r}の1週間に世界で最も検索された話題: ${top.join("、")}`,
    sports: "スポーツ",
    peak: (c) => `最多時 ${c}`,
    hours: (h) => `世界ランキングに${h}時間`,
    under: "一緒に話題",
    weeks: "これまでの週間まとめ",
    empty: "最初の週間まとめを準備しています。",
    note: "毎時の世界ランキングの点数を1週間分（月曜〜日曜、UTC）合計して並べています。話題になった理由がはっきりしないものは載せません。",
  },
  zh: {
    tab: "每周回顾",
    heading: ["一周之内", "全世界在搜什么"],
    title: (r) => `全球热搜每周回顾（${r}）`,
    meta: (r, top) => `${r} 这一周全世界搜索最多的话题：${top.join("、")}`,
    sports: "体育",
    peak: (c) => `最多时 ${c}`,
    hours: (h) => `在世界排行 ${h} 小时`,
    under: "一同上榜",
    weeks: "往期回顾",
    empty: "首期每周回顾正在准备中。",
    note: "把每小时世界排行的分数按一周（周一至周日，UTC）相加后排序。上榜原因不明确的话题不收录。",
  },
  es: {
    tab: "Resumen semanal",
    heading: ["Lo que el mundo", "buscó en una semana"],
    title: (r) => `Lo más buscado en el mundo, resumen semanal (${r})`,
    meta: (r, top) => `Lo que más buscó el mundo, ${r}: ${top.join(", ")}`,
    sports: "Deportes",
    peak: (c) => `${c} en su punto máximo`,
    hours: (h) => `${h} h en la clasificación mundial`,
    under: "También se buscó",
    weeks: "Semanas anteriores",
    empty: "El primer resumen semanal está en camino.",
    note: "Sumamos la puntuación de cada hora en la clasificación mundial durante la semana (de lunes a domingo, UTC). No incluimos temas sin un motivo claro.",
  },
  pt: {
    tab: "Resumo da semana",
    heading: ["O que o mundo", "pesquisou em uma semana"],
    title: (r) => `Mais pesquisados no mundo, resumo da semana (${r})`,
    meta: (r, top) => `O que o mundo mais pesquisou, ${r}: ${top.join(", ")}`,
    sports: "Esportes",
    peak: (c) => `${c} no auge`,
    hours: (h) => `${h} h no ranking mundial`,
    under: "Também em alta",
    weeks: "Semanas anteriores",
    empty: "O primeiro resumo da semana está a caminho.",
    note: "Somamos a pontuação de cada hora no ranking mundial ao longo da semana (segunda a domingo, UTC). Temas sem um motivo claro ficam de fora.",
  },
  id: {
    tab: "Rangkuman mingguan",
    heading: ["Yang dicari dunia", "selama sepekan"],
    title: (r) => `Pencarian teratas dunia, rangkuman mingguan (${r})`,
    meta: (r, top) => `Yang paling banyak dicari dunia, ${r}: ${top.join(", ")}`,
    sports: "Olahraga",
    peak: (c) => `${c} saat puncaknya`,
    hours: (h) => `${h} jam di peringkat dunia`,
    under: "Ikut dicari",
    weeks: "Pekan sebelumnya",
    empty: "Rangkuman mingguan pertama sedang disiapkan.",
    note: "Kami menjumlahkan skor peringkat dunia tiap jam selama sepekan (Senin sampai Minggu, UTC). Topik tanpa alasan yang jelas tidak dimasukkan.",
  },
  de: {
    tab: "Wochenrückblick",
    heading: ["Was die Welt", "in einer Woche suchte"],
    title: (r) => `Meistgesucht weltweit, Wochenrückblick (${r})`,
    meta: (r, top) => `Was die Welt am meisten suchte, ${r}: ${top.join(", ")}`,
    sports: "Sport",
    peak: (c) => `${c} in der Spitze`,
    hours: (h) => `${h} Std. im Weltranking`,
    under: "Ebenfalls gesucht",
    weeks: "Frühere Wochen",
    empty: "Der erste Wochenrückblick ist in Arbeit.",
    note: "Wir addieren die stündlichen Punkte im Weltranking über die Woche (Montag bis Sonntag, UTC). Themen ohne klaren Anlass lassen wir weg.",
  },
  fr: {
    tab: "Bilan de la semaine",
    heading: ["Ce que le monde", "a cherché en une semaine"],
    title: (r) => `Les plus recherchés dans le monde, bilan de la semaine (${r})`,
    meta: (r, top) => `Ce que le monde a le plus cherché, ${r} : ${top.join(", ")}`,
    sports: "Sport",
    peak: (c) => `${c} au plus fort`,
    hours: (h) => `${h} h dans le classement mondial`,
    under: "Aussi recherché",
    weeks: "Semaines précédentes",
    empty: "Le premier bilan de la semaine arrive bientôt.",
    note: "Nous additionnons les scores horaires du classement mondial sur la semaine (du lundi au dimanche, UTC). Les sujets sans raison claire ne sont pas repris.",
  },
};

const TAG: Record<Locale, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP", zh: "zh-CN", es: "es", pt: "pt-BR", id: "id-ID", de: "de-DE", fr: "fr-FR" };
export function weekRange(week: string, locale: Locale): string {
  const f = new Intl.DateTimeFormat(TAG[locale], { year: "numeric", month: ["ko", "ja", "zh"].includes(locale) ? "long" : "short", day: "numeric", timeZone: "UTC" });
  return f.formatRange(weekStart(week), weekEnd(week) - 1);
}
