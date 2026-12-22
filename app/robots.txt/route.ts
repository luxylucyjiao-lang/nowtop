// /robots.txt: 모든 검색엔진 허용 + 사이트 지도 위치.
// 다음 웹마스터도구는 소유 확인 PIN을 robots.txt 주석으로 받는다 (그래서 글자로 직접 만든다)
import { SITE, VERIFY } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    "User-Agent: *",
    "Allow: /",
    "",
    `Sitemap: ${SITE}/sitemap.xml`,
    ...(VERIFY.daum ? ["", `#DaumWebMasterTool:${VERIFY.daum}`] : []),
  ];
  return new Response(lines.join("\n") + "\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
}
