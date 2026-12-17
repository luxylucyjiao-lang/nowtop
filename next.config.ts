import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // 유튜브·유튜브 음악 탭은 "트렌드 콘텐츠"(유튜브 + 애플 뮤직) 탭으로 합쳐졌다 (예전 주소·검색 결과가 깨지지 않게)
  async redirects() {
    return [
      { source: "/:locale/country/:code/youtube-music", destination: "/:locale/country/:code/trending/music", permanent: true },
      { source: "/:locale/country/:code/youtube-music/:category", destination: "/:locale/country/:code/trending/:category", permanent: true },
      { source: "/:locale/country/:code/youtube", destination: "/:locale/country/:code/trending", permanent: true },
      { source: "/:locale/country/:code/youtube/:category", destination: "/:locale/country/:code/trending/:category", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
