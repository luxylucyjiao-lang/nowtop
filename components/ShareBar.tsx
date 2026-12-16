"use client";
// 이슈 공유 버튼. 각 서비스의 공유 주소로 여는 링크라 외부 코드를 불러오지 않는다 (추적 없음).
// 휴대폰에서는 "공유" 버튼이 기기 공유 창(카카오톡 등 설치된 앱)을 연다.
import { useState, useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n";

type Net = "x" | "facebook" | "line" | "whatsapp" | "reddit" | "telegram" | "weibo";

// 언어별로 많이 쓰는 서비스를 앞에
const ORDER: Record<Locale, Net[]> = {
  en: ["x", "facebook", "reddit", "whatsapp"],
  ko: ["x", "facebook"],
  ja: ["line", "x", "facebook"],
  zh: ["weibo", "x", "telegram"],
  es: ["whatsapp", "x", "facebook"],
  pt: ["whatsapp", "x", "facebook"],
  id: ["whatsapp", "x", "facebook", "telegram"],
  de: ["whatsapp", "x", "facebook", "reddit"],
  fr: ["whatsapp", "x", "facebook", "reddit"],
};

const NAMES: Record<Net, string> = {
  x: "X",
  facebook: "Facebook",
  line: "LINE",
  whatsapp: "WhatsApp",
  reddit: "Reddit",
  telegram: "Telegram",
  weibo: "微博",
};

function shareUrl(net: Net, url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  switch (net) {
    case "x":
      return `https://x.com/intent/post?url=${u}&text=${t}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
    case "line":
      return `https://social-plugins.line.me/lineit/share?url=${u}`;
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
    case "reddit":
      return `https://www.reddit.com/submit?url=${u}&title=${t}`;
    case "telegram":
      return `https://t.me/share/url?url=${u}&text=${t}`;
    case "weibo":
      return `https://service.weibo.com/share/share.php?url=${u}&title=${t}`;
  }
}

const noop = () => () => {};
// 사이트의 다른 탭·링크처럼 글자만 (알약 버튼 없이)
const btn = "text-[14px] text-muted underline-offset-4 hover:text-fg hover:underline";

export function ShareBar({ locale, title, labels }: { locale: Locale; title: string; labels: { share: string; copyLink: string; copied: string } }) {
  // 주소와 기기 공유 기능은 브라우저에서만 알 수 있다
  const url = useSyncExternalStore(noop, () => location.href, () => "");
  const canNative = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const [copied, setCopied] = useState(false);
  const text = `${title} — Nowtop`;
  return (
    <section className="mx-5 mt-8 border-t border-line pt-5">
      <h2 className="mb-3 text-[13px] font-semibold">{labels.share}</h2>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {canNative && (
          <button type="button" className={btn} onClick={() => navigator.share({ title: text, url }).catch(() => {})}>
            {labels.share}
          </button>
        )}
        {ORDER[locale].map((n) => (
          <a key={n} href={url ? shareUrl(n, url, text) : undefined} target="_blank" rel="noopener noreferrer" className={btn}>
            {NAMES[n]}
          </a>
        ))}
        <button
          type="button"
          className={btn}
          onClick={() =>
            navigator.clipboard?.writeText(url).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            })
          }
        >
          {copied ? labels.copied : labels.copyLink}
        </button>
      </div>
    </section>
  );
}
