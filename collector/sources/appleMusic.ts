// 애플 뮤직 "가장 많이 재생된 곡" 차트: Apple 공식 공개 피드 (rss.marketingtools.apple.com, 키 없음)
// 웹사이트에 붙여 쓰라고 공개한 마케팅 도구라 곡 순위·곡 링크(Apple Music)·© Apple 표기로만 쓴다
// 곡 고유 번호(id)는 나라마다 같다 → 키워드 주소를 번호로 만들어, 나라마다 표기가 달라도 한 곡으로 모은다
import { REGION_CODES, sourcesFor } from "../../config/countries";
import { fetchJson } from "../lib/http";
import type { SourceModule } from "./types";

type Feed = {
  feed?: {
    updated?: string;
    results?: { id: string; name: string; artistName: string; url?: string; genres?: { name?: string }[] }[];
  };
};

export const appleMusic: SourceModule = {
  id: "apple-music",
  delayMs: 300,
  scopes: () => REGION_CODES.filter((c) => sourcesFor(c).includes("apple-music")),

  async collect(scope) {
    const res = await fetchJson<Feed>(`https://rss.marketingtools.apple.com/api/v2/${scope.toLowerCase()}/music/most-played/50/songs.json`);
    const results = res.feed?.results ?? [];
    const updated = res.feed?.updated ? new Date(res.feed.updated) : new Date();
    return {
      // 피드가 바뀐 시각을 목록 시각으로 → 같은 차트를 다시 받으면 '건너뜀'
      collectedAt: Number.isNaN(updated.getTime()) ? new Date() : updated,
      items: results
        .filter((r) => r.id && r.name && r.artistName)
        .map((r) => ({
          rawTitle: `${r.name} — ${r.artistName}`,
          text: `${r.artistName} - ${r.name}`,
          slug: `apple-music-${r.id}`,
          lang: null,
          url: r.url ?? null,
          extra: { appleId: r.id, song: r.name, artist: r.artistName, genre: r.genres?.[0]?.name ?? null },
        })),
    };
  },
};
