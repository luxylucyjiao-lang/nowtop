// 공용 HTTP 요청: 시간 제한 + 일시적 오류(429, 5xx)만 재시도

export const GENERIC_UA = "Mozilla/5.0 (compatible; nowtop/0.1)";

export class HttpError extends Error {
  constructor(public status: number, url: string) {
    super(`HTTP ${status} — ${url}`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchText(
  url: string,
  { headers = {}, timeoutMs = 20_000, retries = 1 }: { headers?: Record<string, string>; timeoutMs?: number; retries?: number } = {},
): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": GENERIC_UA, ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new HttpError(res.status, url);
      return await res.text();
    } catch (e) {
      const retryable = !(e instanceof HttpError) || e.status === 429 || e.status >= 500;
      if (!retryable || attempt >= retries) throw e;
      await sleep(3000 * (attempt + 1));
    }
  }
}

export async function fetchJson<T>(url: string, opts?: Parameters<typeof fetchText>[1]): Promise<T> {
  return JSON.parse(await fetchText(url, opts)) as T;
}

export { sleep };
