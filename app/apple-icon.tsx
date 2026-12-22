// 아이폰 홈 화면 아이콘 (180×180): 먹색 바탕에 크림색 N
import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
          background: "#1f1b16", color: "#f6f1e6", fontSize: 128, fontFamily: "serif", fontWeight: 700,
        }}
      >
        N
      </div>
    ),
    size,
  );
}
