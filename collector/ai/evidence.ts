// AI 근거 모으기
//  - 위키백과 문서 첫 문단 (Wikimedia REST API, 연락처 User-Agent 필요)
//  - GDELT 뉴스 검색 (무료 공개 데이터, 5초에 1번 이하로 요청)
import { fetchJson, HttpError, sleep } from "../lib/http";

function wikiUserAgent(): string {
  const contact = process.env.COLLECTOR_CONTACT_EMAIL?.trim();
  if (!contact) throw new Error("COLLECTOR_CONTACT_EMAIL 이 설정되지 않음 (Wikimedia 이용 조건)");
  return `nowtop-collector/0.1 (${contact})`;
}

// 예: project "ko.wikipedia", article "박진영_(1994년)" → 첫 문단 300자
export async function wikiIntro(project: string, article: string): Promise<string | null> {
  try {
    const res = await fetchJson<{ extract?: string; description?: string }>(
      `https://${project}.org/api/rest_v1/page/summary/${encodeURIComponent(article)}`,
      { headers: { "User-Agent": wikiUserAgent() }, timeoutMs: 10_000, retries: 0 },
    );
    // 짧은 설명(예: "American actor (1939–2026)")에는 생몰년이 들어 있어 "왜 지금"의 단서가 된다
    const desc = res.description?.trim();
    const text = res.extract?.replace(/\s+/g, " ").trim().slice(0, 300);
    return [desc && `[${desc}]`, text].filter(Boolean).join(" ") || null;
  } catch {
    return null;
  }
}

// 유튜브 영상 설명 앞부분 (videos.list, 50개당 할당량 1단위). DB에는 저장하지 않고 AI 근거로만 쓴다
export async function youtubeDescriptions(videoIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) return out;
  for (let i = 0; i < videoIds.length; i += 50) {
    const ids = videoIds.slice(i, i + 50);
    try {
      const res = await fetchJson<{ items?: { id: string; snippet?: { description?: string } }[] }>(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${ids.join(",")}`,
        { headers: { "X-Goog-Api-Key": key } },
      );
      for (const v of res.items ?? []) {
        // 링크·해시태그만 있는 줄은 빼고 앞부분만
        const d = (v.snippet?.description ?? "")
          .split("\n")
          .filter((l) => l.trim() && !/^\s*(https?:\/\/\S+|#\S+(\s+#\S+)*)\s*$/.test(l))
          .join(" ")
          .replace(/https?:\/\/\S+/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 300);
        if (d) out.set(v.id, d);
      }
    } catch {
      // 설명을 못 가져와도 AI 정리는 계속
    }
  }
  return out;
}

// 동시에 n개씩 처리
export async function mapLimit<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

export type FoundNews = { title: string; publisher: string; url: string; publishedAt: string | null };

export class GdeltBusy extends Error {}

// GDELT: 최근 3일 뉴스 제목 검색. 혼잡(429)이면 15초 쉬고 한 번 더, 그래도 안 되면 GdeltBusy
export async function gdeltNews(query: string, max = 5): Promise<FoundNews[]> {
  const url =
    "https://api.gdeltproject.org/api/v2/doc/doc?mode=artlist&format=json&timespan=3d&sort=hybridrel" +
    `&maxrecords=${max}&query=${encodeURIComponent(`"${query.replace(/"/g, "")}"`)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchJson<{ articles?: { url: string; title: string; domain: string; seendate?: string }[] }>(url, {
        timeoutMs: 20_000,
        retries: 0,
      });
      return (res.articles ?? [])
        .filter((a) => a.title && a.url)
        .map((a) => ({
          title: a.title.trim(),
          publisher: a.domain,
          url: a.url,
          // "20261214T073000Z" → ISO
          publishedAt: a.seendate?.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z") ?? null,
        }));
    } catch (e) {
      // 검색어 문법 오류 등으로 JSON이 아닌 응답이 오면 결과 없음으로 처리
      if (e instanceof SyntaxError) return [];
      if (e instanceof HttpError && e.status === 429) {
        if (attempt === 0) {
          await sleep(15_000);
          continue;
        }
        throw new GdeltBusy("GDELT 혼잡 (429)");
      }
      throw e;
    }
  }
  return [];
}
