// /robots.txt: 모든 검색엔진 허용 + 사이트 지도 위치
import type { MetadataRoute } from "next";

const SITE = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
