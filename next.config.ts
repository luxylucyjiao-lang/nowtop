import type { NextConfig } from "next";

// 모든 페이지를 완성된 파일(out/)로 미리 만든다. Cloudflare는 이 파일을 보여 주기만 한다 (scripts/site.mts, cloudflare/site)
// 예전 주소를 새 주소로 보내는 규칙은 public/_redirects
const nextConfig: NextConfig = {
  output: "export",
  experimental: { cpus: 4 }, // GitHub 서버와 같은 수. 더 늘리면 메모리가 모자라 오히려 느려진다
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
