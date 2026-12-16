// YouTube Data API v3: 국가별 인기 동영상 (공식 API, 요청 1번 = 할당량 1단위)
// 키는 URL이 아니라 헤더로 보낸다 → 오류 메시지·기록에 키가 남지 않음
import { COUNTRIES, getCountry } from "../../config/countries";
import { fetchJson } from "../lib/http";
import { baseLang, detectLang } from "../normalize";
import type { SourceModule } from "./types";

type Video = {
  id: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    categoryId?: string;
    publishedAt?: string;
    defaultAudioLanguage?: string;
  };
  statistics?: { viewCount?: string };
};

// YouTube 카테고리 → 우리 카테고리 (AI 분류 전 참고값)
const CATEGORY_HINT: Record<string, string> = {
  "10": "music",
  "17": "sports",
  "20": "games",
  "24": "entertainment",
  "1": "entertainment",
  "23": "entertainment",
  "25": "politics-society",
  "28": "tech-science",
  "26": "lifestyle",
  "19": "lifestyle",
};

// category: 유튜브 카테고리 번호 ("10" = 음악). 없으면 전체 인기 영상
function youtubeModule(id: "youtube" | "youtube-music", category?: string): SourceModule {
  return {
  id,
  delayMs: 300,
  scopes: () => COUNTRIES.map((c) => c.code),

  async collect(scope) {
    const key = process.env.YOUTUBE_API_KEY?.trim();
    if (!key) throw new Error("YOUTUBE_API_KEY 가 설정되지 않음");

    const res = await fetchJson<{ items?: Video[] }>(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&regionCode=${scope}&maxResults=50${category ? `&videoCategoryId=${category}` : ""}`,
      { headers: { "X-Goog-Api-Key": key } },
    );
    const fallbackLang = baseLang(getCountry(scope)?.newsLang ?? "en");

    return {
      items: (res.items ?? [])
        .filter((v) => v.snippet?.title)
        .map((v) => {
          const title = v.snippet!.title!.trim();
          return {
            rawTitle: title,
            lang: v.snippet!.defaultAudioLanguage ? baseLang(v.snippet!.defaultAudioLanguage) : detectLang(title, fallbackLang),
            traffic: v.statistics?.viewCount ?? null,
            url: `https://www.youtube.com/watch?v=${v.id}`,
            extra: {
              videoId: v.id,
              channel: v.snippet!.channelTitle ?? null,
              publishedAt: v.snippet!.publishedAt ?? null,
              categoryHint: CATEGORY_HINT[v.snippet!.categoryId ?? ""] ?? null,
            },
          };
        }),
    };
  },
};
}

export const youtube = youtubeModule("youtube");
export const youtubeMusic = youtubeModule("youtube-music", "10");
