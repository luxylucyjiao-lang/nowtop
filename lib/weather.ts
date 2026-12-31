// 날씨 검색어: 나라마다 따로 하는 검색이라 같은 단어("weather")가 여러 나라에서 뜬다.
// 지명이 없는 날씨 검색어에 AI가 한 나라의 이름·설명("날씨 (프랑스)")을 붙이면 다른 나라 화면에서는 틀린 말이 된다.
import type { Locale } from "../config/limits";

export const WEATHER_NAME: Record<Locale, string> = {
  en: "Weather", ko: "날씨", ja: "天気", zh: "天气", es: "El tiempo", pt: "Previsão do tempo", id: "Cuaca", de: "Wetter", fr: "Météo",
};

const WHEN = "today|tomorrow|now|this week|tonight|update|forecast|report";
const PLAIN = [
  `(the |today'?s |tomorrow'?s )?weather( (${WHEN}))*|(tomorrow|today) weather`,
  "(오늘|내일|모레|주간|이번 ?주|주말|전국)? ?(의 )?날씨( ?예보)?|일기 ?예보|기상 ?예보",
  "((今日|明日|今天|明天|后天|後天)の?的?)?(天気|天气|天氣)(予報|预报|預報)?",
  "(prakiraan|perkiraan|prediksi|ramalan)? ?cuaca( (hari ini|besok|besok pagi))?",
  "(dự báo )?thời tiết( (hôm nay|ngày mai))?",
  "wetter( (heute|morgen))?|wettervorhersage|weer( (vandaag|morgen))?",
  "(la )?m[ée]t[ée]o( (de |pour )?(demain|aujourd'hui))?|meteo( (di )?(domani|oggi))?|previsioni meteo",
  "(el )?(clima|tiempo)( (de )?(hoy|mañana))?|clima (para )?(hoje|amanhã)|(previsão do )?tempo( (hoje|amanhã))?|pronóstico del tiempo",
  "pogoda( (jutro|dziś|dzisiaj))?|počasí( zítra)?|vremea( (de )?mâine)?|(holnapi )?időjárás|väder|vejret?|været?|sää",
  "(прогноз )?погод[аы]( (на )?(завтра|сегодня|сьогодні))?",
  "(yarın )?hava durumu( yarın)?|ob[- ]?havo( ertaga)?|panahon",
  "(حالة )?الطقس( (غدا|غدًا|اليوم))?|طقس|(ο )?καιρ[όο][ςσ]( (σ[ήη]μερα|α[ύυ]ριο))?|(תחזית )?מזג (ה)?אוויר( למחר)?",
  "(การ)?พยากรณ์อากาศ(วันนี้|พรุ่งนี้)?|สภาพอากาศ(วันนี้|พรุ่งนี้)?",
].map((p) => new RegExp(`^(${p})$`, "iu"));

// 지명 없이 날씨만 찾은 검색어인지
export const isPlainWeather = (text: string) => {
  const t = text.normalize("NFC").replace(/_/g, " ").trim();
  return PLAIN.some((p) => p.test(t));
};

type T = { id: number; name: string; topic_localizations: { locale: string; title: string; summary: string | null; tagline?: string | null }[] };
// 묶인 검색어가 모두 지명 없는 날씨 검색어면, 어느 나라 화면에서도 맞는 "날씨"로만 보여 준다 (나라 이름·설명 없이)
export function plainWeather<X extends T>(topics: X[], keywords: { text: string; topic_id: number | null }[]): X[] {
  const texts = new Map<number, string[]>();
  for (const k of keywords) if (k.topic_id) texts.set(k.topic_id, [...(texts.get(k.topic_id) ?? []), k.text]);
  return topics.map((t) => {
    if (!/\bweather\b/i.test(t.name)) return t;
    const own = texts.get(t.id);
    if (!own?.length || !own.every(isPlainWeather)) return t;
    return { ...t, topic_localizations: Object.entries(WEATHER_NAME).map(([locale, title]) => ({ locale, title, summary: null, tagline: "" })) };
  });
}
