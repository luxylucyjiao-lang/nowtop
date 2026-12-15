// Baidu 热搜 (실시간). 비공식 소스: 실패해도 다른 소스에 영향이 없도록 run.ts에서 분리 실행된다.
import { fetchJson } from "../lib/http";
import type { SourceModule } from "./types";

type BaiduEntry = { word?: string; url?: string; isTop?: boolean; index?: number; hotTag?: string };
type BaiduResponse = {
  success?: boolean;
  data?: { cards?: { content?: { content?: BaiduEntry[] }[] | BaiduEntry[] }[] };
};

export const baidu: SourceModule = {
  id: "baidu",
  scopes: () => ["CN"],

  async collect() {
    const res = await fetchJson<BaiduResponse>("https://top.baidu.com/api/board?platform=wise&tab=realtime");
    if (!res.success) throw new Error("Baidu 응답 형식 변경 또는 차단");

    // 응답 구조가 cards[0].content[0].content 또는 cards[0].content 두 형태가 있어 모두 처리
    const first = res.data?.cards?.[0]?.content ?? [];
    const entries: BaiduEntry[] =
      first.length && "content" in (first[0] as object)
        ? ((first as { content?: BaiduEntry[] }[])[0].content ?? [])
        : (first as BaiduEntry[]);

    const items = entries
      .filter((e) => e.word && !e.isTop) // 상단 고정 항목(isTop)은 순위가 아니므로 제외
      .map((e) => ({
        rawTitle: e.word!.trim(),
        lang: "zh",
        url: e.url ?? null,
        extra: e.hotTag && e.hotTag !== "0" ? { hotTag: e.hotTag } : {},
      }));

    if (!items.length) throw new Error("Baidu 목록이 비어 있음 (구조 변경 가능성)");
    return { items };
  },
};
