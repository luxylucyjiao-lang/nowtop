// 외국인 검색 거르기(collector/ranking.ts)와 날씨 이름(lib/weather.ts) 시험: npx tsx scripts/foreign.test.mts
import assert from "node:assert/strict";
import * as R from "../collector/ranking";
import * as W from "../lib/weather";
const { latinForeign, foreignOf } = ((R as unknown as { default?: typeof R }).default ?? R) as typeof R;
const { isPlainWeather, plainWeather } = ((W as unknown as { default?: typeof W }).default ?? W) as typeof W;

for (const t of ["weather", "ob-havo", "cuaca besok", "weather tomorrow", "thời tiết ngày mai", "chuyển khoản", "aston villa vs liverpool", "aston villa vs liverpool f.c. standings",
  "klasemen crystal palace vs arsenal", "man utd đấu với sunderland", "india vs sri lanka", "warriors vs nuggets"])
  assert.equal(latinForeign(t, "KR"), true, t);
for (const t of ["lck", "sbs", "nvda", "netflix", "s&p 500", "roblox", "exo", "clint eastwood", "2028", "5930", "epl", "t1 vs gen.g", "kt vs lg", "south korea vs japan", "pokémon", "beyoncé",
  "weather news", "weathernews", "kbo 리그", "토트넘 vs 첼시", "날씨"])
  assert.equal(latinForeign(t, "KR"), false, t);
for (const c of ["US", "TH", "VN", "ID", "HK", "PK"]) assert.equal(latinForeign("weather", c), false, c);
const ids = foreignOf([
  { id: "a", key: "", scope: "KR", source: "google-trends", text: "weather" },
  { id: "b", key: "", scope: "KR", source: "wikipedia", text: "weather" },
  { id: "c", key: "", scope: "KR", source: "google-trends", text: "ตรวจหวย" },
  { id: "d", key: "", scope: "KR", source: "google-trends", text: "날씨" },
]);
assert.deepEqual([...ids], ["a", "c"]);

for (const t of ["weather", "Weather tomorrow", "날씨", "내일 날씨", "天気", "明天的天氣", "wetter morgen", "météo demain", "meteo di domani", "погода завтра", "ob-havo", "clima", "hava durumu", "الطقس غدًا", "สภาพอากาศ", "holnapi időjárás"])
  assert.equal(isPlainWeather(t), true, t);
for (const t of ["서울 날씨", "weather new york", "погода омск", "clima lima", "wetter leipzig", "meteor shower", "space weather", "weather tornado warning"]) assert.equal(isPlainWeather(t), false, t);
const loc = [{ locale: "ko", title: "날씨 (프랑스)", summary: "강풍" }];
const [fr, sydney, film] = plainWeather(
  [{ id: 1, name: "Weather (France)", topic_localizations: loc }, { id: 2, name: "Weather in Sydney", topic_localizations: loc }, { id: 3, name: "Tempo (film)", topic_localizations: loc }],
  [{ text: "weather", topic_id: 1 }, { text: "weather", topic_id: 2 }, { text: "sydney weather", topic_id: 2 }, { text: "tempo", topic_id: 3 }],
);
assert.equal(fr.topic_localizations.find((l) => l.locale === "ko")!.title, "날씨");
assert.equal(fr.topic_localizations.some((l) => l.summary), false);
assert.equal(sydney.topic_localizations, loc);
assert.equal(film.topic_localizations, loc);
console.log("ok");
