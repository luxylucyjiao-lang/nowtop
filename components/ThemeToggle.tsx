"use client";
// 밝은 화면 ↔ 어두운 화면 전환 버튼. 고른 것은 이 브라우저에 기억한다 (localStorage "nowtop:theme")
import { useSyncExternalStore } from "react";

const KEY = "nowtop:theme";

// 화면이 그려지기 전에 실행되는 스크립트 (layout의 <head>에 넣는다): 저장된 선택 → 없으면 기기 설정
export const THEME_INIT = `try{var t=localStorage.getItem("${KEY}");if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const current = () => document.documentElement.dataset.theme ?? "light";

export function ThemeToggle({ labels }: { labels: { dark: string; light: string } }) {
  const theme = useSyncExternalStore(subscribe, current, () => "");
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem(KEY, next);
        } catch {}
        listeners.forEach((fn) => fn());
      }}
      aria-label={next === "dark" ? labels.dark : labels.light}
      title={next === "dark" ? labels.dark : labels.light}
      // 서버에서는 아직 모르므로 자리만 잡아 둔다
      className="w-5 text-center text-[15px] leading-none text-faint hover:text-fg"
    >
      {theme === "" ? "" : theme === "dark" ? "☀" : "☾"}
    </button>
  );
}
