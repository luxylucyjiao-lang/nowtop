// 링크 공유 미리보기 그림 (1200×630): 크림 종이 + 먹색 글씨, 사이트와 같은 분위기
// 글꼴은 그림에 들어가는 글자만 Google Fonts에서 받아 쓴다 (한·중·일 글자가 기본 글꼴에 없어서)
import { ImageResponse } from "next/og";
import type { Locale } from "@/lib/i18n";

export const OG_SIZE = { width: 1200, height: 630 };

const FAMILY: Record<Locale, string> = {
  en: "Noto Serif", ko: "Noto Serif KR", ja: "Noto Serif JP", zh: "Noto Serif SC",
  es: "Noto Serif", pt: "Noto Serif", id: "Noto Serif", de: "Noto Serif", fr: "Noto Serif",
};

async function loadFont(family: string, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@700&text=${encodeURIComponent(text)}`)
    ).text();
    const url = css.match(/src: url\((.+?)\) format/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null; // 글꼴을 못 받아도 그림은 만든다 (기본 글꼴)
  }
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export async function ogImage(locale: Locale, title: string, sub: string | null, foot: string) {
  const t = cut(title, 60);
  const s = sub ? cut(sub, 120) : null;
  const font = await loadFont(FAMILY[locale], `Nowtop${t}${s ?? ""}${foot}…·`);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          background: "#f6f1e6", color: "#1f1b16", padding: "64px 72px", fontFamily: font ? "OG" : "serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 40, borderBottom: "2px solid #1f1b16", paddingBottom: 18 }}>Nowtop</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: t.length > 28 ? 60 : 76, lineHeight: 1.25 }}>{t}</div>
          {s && <div style={{ fontSize: 30, lineHeight: 1.5, color: "#6b6258", marginTop: 22 }}>{s}</div>}
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#958b7e", borderTop: "1px solid #e4dccb", paddingTop: 18 }}>{foot}</div>
      </div>
    ),
    { ...OG_SIZE, fonts: font ? [{ name: "OG", data: font, weight: 700, style: "normal" }] : undefined },
  );
}
