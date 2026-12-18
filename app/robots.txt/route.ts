// /robots.txt: 모든 검색엔진 허용 + 사이트 지도 위치.
// 나라 › 출처 › 분야 페이지(/언어/country/나라/출처/분야)는 나라·출처·분야·언어 조합이 수만 개라 로봇이 긁지 않게 한다
// (사이트 지도에도 없다. 매번 새로 만들어져 Vercel 무료 사용량을 크게 쓴다). 사람은 그대로 볼 수 있다
// 다음 웹마스터도구는 소유 확인 PIN을 robots.txt 주석으로 받는다 (그래서 글자로 직접 만든다)
import { SITE, VERIFY } from "@/lib/seo";

export function GET() {
  const lines = [
    "User-Agent: *",
    "Allow: /",
    "Disallow: /*/country/*/*/",
    "",
    `Sitemap: ${SITE}/sitemap.xml`,
    ...(VERIFY.daum ? ["", `#DaumWebMasterTool:${VERIFY.daum}`] : []),
  ];
  return new Response(lines.join("\n") + "\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
}
