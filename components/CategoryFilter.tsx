"use client";
// 나라 페이지의 카테고리 줄: 새 페이지로 가지 않고 이 목록에서 그 카테고리만 남긴다 (순위 숫자는 전체 순위 그대로).
// 주소 끝의 #sports 로 바로 열 수 있어 공유·뒤로 가기도 된다
import { useEffect, useSyncExternalStore } from "react";
import { Chips, type Chip } from "@/components/Chips";

export const FILTER_ID = "rank-filter";
const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function CategoryFilter({ chips, label, variant }: { chips: Chip[]; label: string; variant: "tabs" | "text" }) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const active = chips.some((c) => c.key === hash) ? hash : "all";
  useEffect(() => {
    const el = document.getElementById(FILTER_ID);
    if (!el) return;
    if (active === "all") {
      delete el.dataset.cat;
      // 주소 끝에 남는 "#all"은 지운다
      if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    } else el.dataset.cat = active;
  }, [active]);
  return <Chips chips={chips} active={active} label={label} variant={variant} />;
}
