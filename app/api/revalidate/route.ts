import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

// 수집기가 한 번 돌고 나면 부르는 주소. 순위 화면을 "새로 만들 것"으로 표시한다.
// "max": 다음 방문자에게는 기다리게 하지 않고 직전 화면을 바로 보여 주면서 뒤에서 새로 만든다
// (예전 expire: 0 은 첫 방문자가 화면이 다 만들어질 때까지 수 초~십수 초 기다려야 했다).
// 주요 화면은 수집기가 바로 한 번씩 열어 미리 새로 만들어 둔다 (collector/run.ts)
export async function POST(req: Request) {
  // 붙여 넣을 때 앞뒤 공백·줄바꿈이 섞여 들어가도 맞게 비교
  const secret = process.env.REVALIDATE_SECRET?.trim() ?? "";
  const got = req.headers.get("authorization")?.replace(/^Bearer /, "").trim() ?? "";
  const ok = secret.length >= 16 && got.length === secret.length && timingSafeEqual(Buffer.from(got), Buffer.from(secret));
  if (!ok) return new Response("unauthorized", { status: 401 });
  // 주기별로 나눠 새로 고친다 (Vercel 무료 사용량 절약, lib/data.ts Tier).
  // 메인·세계·분야·대륙은 매시간, 나라 페이지는 3시간마다, 이슈 페이지는 6시간마다 (UTC 시각 기준)
  // ?all=1 이면 전부 (수동으로 바로 반영하고 싶을 때)
  const hour = new Date().getUTCHours();
  const all = new URL(req.url).searchParams.get("all") === "1";
  const tiers = ["hot"];
  if (all || hour % 3 === 0) tiers.push("country");
  if (all || hour % 6 === 0) tiers.push("detail");
  for (const t of tiers) revalidateTag(`rankings-${t}`, "max");
  return Response.json({ revalidated: tiers, at: new Date().toISOString() });
}
