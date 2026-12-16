import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

// 수집기가 한 번 돌고 나면 부르는 주소. 모든 순위 화면의 저장본을 한꺼번에 버려서
// 페이지마다 다른 시점의 정보가 섞여 보이지 않게 한다.
// 다음 방문 때 바로 새 정보로 다시 만든다 (expire: 0 → 오래된 화면을 보여 주지 않음)
export async function POST(req: Request) {
  // 붙여 넣을 때 앞뒤 공백·줄바꿈이 섞여 들어가도 맞게 비교
  const secret = process.env.REVALIDATE_SECRET?.trim() ?? "";
  const got = req.headers.get("authorization")?.replace(/^Bearer /, "").trim() ?? "";
  const ok = secret.length >= 16 && got.length === secret.length && timingSafeEqual(Buffer.from(got), Buffer.from(secret));
  if (!ok) return new Response("unauthorized", { status: 401 });
  revalidateTag("rankings", { expire: 0 });
  return Response.json({ revalidated: true, at: new Date().toISOString() });
}
