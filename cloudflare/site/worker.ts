// nowtop.day 를 보여 주는 Cloudflare Worker.
// 완성된 파일(메인·나라·분야·상위 이슈)은 Cloudflare가 이 코드를 거치지 않고 바로 보여 준다 (무제한 무료).
// 이 코드는 파일이 없는 주소만 받는다 (무료 하루 10만 번):
//   1) 언어가 없는 주소(/) → 언어를 골라 보낸다   2) 상위가 아닌 이슈 → R2 묶음에서 꺼낸다   3) 나머지 → 404 화면
import { DEFAULT_LOCALE, LOCALES } from "../../config/limits";
import { BUCKET_BYTES, bucketOf, findInBucket, keyHash } from "../../lib/pack";

type Range = { offset: number; length: number };
type Env = {
  ASSETS: { fetch(req: Request | URL | string): Promise<Response> };
  DATA: { get(key: string, opts?: { range: Range }): Promise<{ body: ReadableStream; arrayBuffer(): Promise<ArrayBuffer> } | null> };
  PACK: string; // 지금 묶음 파일 이름 (배포할 때 scripts/site.mts 가 정한다)
};

// 검색엔진 소유 확인 파일. 파일로 올리면 Cloudflare가 주소의 .html을 떼고 다른 곳으로 보내므로 여기서 그대로 답한다
const VERIFY_FILES = ["googleb2082191c2afe686.html", "naverb968ea5ae6b7a7606962e3dac0b65377.html"];

const isLocale = (l?: string) => !!l && (LOCALES as readonly string[]).includes(l);

// 전에 메뉴에서 고른 언어(쿠키) → 브라우저 언어 (예: pt-BR → pt, zh-TW → zh) → 영어
export function pickLocale(req: Request): string {
  const saved = (req.headers.get("cookie") ?? "").match(/(?:^|;\s*)nowtop-locale=(\w+)/)?.[1];
  if (isLocale(saved)) return saved!;
  for (const part of (req.headers.get("accept-language") ?? "").split(",")) {
    const base = part.split(";")[0].trim().toLowerCase().split("-")[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

const page = (body: ReadableStream) =>
  new Response(body, {
    headers: { "content-type": "text/html; charset=utf-8", "content-encoding": "gzip", "cache-control": "public, max-age=0, must-revalidate" },
    encodeBody: "manual", // 이미 압축되어 있다
  } as ResponseInit);

async function topicPage(env: Env, path: string): Promise<Response | null> {
  if (env.PACK) {
    const h = keyHash(path);
    const bucket = await env.DATA.get(env.PACK, { range: { offset: bucketOf(h) * BUCKET_BYTES, length: BUCKET_BYTES } });
    const hit = bucket && findInBucket(await bucket.arrayBuffer(), h);
    const found = hit && (await env.DATA.get(env.PACK, { range: hit }));
    if (found) return page(found.body);
  }
  // 전 세계 순위에 올랐다가 내려간 이슈 (30일 보관)
  const old = await env.DATA.get(`past${path}`);
  return old ? page(old.body) : null;
}

const worker = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const res = await answer(req, env);
    // 시험 주소는 검색에 나오지 않게 (파일로 된 페이지는 public/_headers 가 같은 일을 한다)
    if (new URL(req.url).hostname.endsWith(".workers.dev")) res.headers.set("x-robots-tag", "noindex");
    return res;
  },
};

async function answer(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  let path = url.pathname;
  try {
    path = decodeURIComponent(path);
  } catch {}
  const verify = VERIFY_FILES.find((f) => path === `/${f}`);
  if (verify) return new Response(`${verify.startsWith("google") ? "google" : "naver"}-site-verification: ${verify}`, { headers: { "content-type": "text/html; charset=utf-8" } });
  const [, locale, kind, slug, extra] = path.split("/");
  if (!isLocale(locale) && !path.includes(".")) {
    const to = `/${pickLocale(req)}${url.pathname === "/" ? "" : url.pathname}${url.search}`;
    return new Response(null, { status: 307, headers: { location: to, vary: "accept-language, cookie", "cache-control": "private, no-store" } });
  }
  if (kind === "keyword" && slug && !extra) {
    const hit = await topicPage(env, `/${locale}/keyword/${slug}`);
    if (hit) return hit;
  }
  const nf = await env.ASSETS.fetch(new URL(`/${isLocale(locale) ? locale : DEFAULT_LOCALE}/404`, url));
  return new Response(nf.body, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
export default worker;
