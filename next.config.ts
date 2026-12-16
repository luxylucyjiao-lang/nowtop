import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // 유튜브 음악 탭은 없어지고 "유튜브 → 음악"으로 합쳐졌다 (예전 주소·검색 결과가 깨지지 않게)
  async redirects() {
    return [
      { source: "/:locale/country/:code/youtube-music", destination: "/:locale/country/:code/youtube/music", permanent: true },
      { source: "/:locale/country/:code/youtube-music/:category", destination: "/:locale/country/:code/youtube/:category", permanent: true },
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
