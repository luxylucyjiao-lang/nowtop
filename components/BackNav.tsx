"use client";
// 상세 페이지의 "← 돌아가기"가 들어온 목록(전 세계·나라·카테고리)으로 돌아가게 한다.
// 목록 페이지가 자기 주소와 이름을 이 탭의 sessionStorage에 남기고, 상세 페이지가 그것을 읽는다.
// 바로 앞 화면이 그 목록이면 브라우저 뒤로 가기를 써서 보던 스크롤 위치도 그대로 돌아간다.
import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

const LIST_KEY = "nowtop:list"; // 마지막으로 본 목록 {path, label}
const PREV_KEY = "nowtop:prev"; // 바로 앞 화면 주소
const HERE_KEY = "nowtop:here"; // 지금 화면 주소

// 목록 페이지에 넣는다: 이 목록을 "돌아갈 곳"으로 기억
export function ListMark({ label }: { label: string }) {
  const path = usePathname();
  useEffect(() => {
    sessionStorage.setItem(LIST_KEY, JSON.stringify({ path, label }));
  }, [path, label]);
  return null;
}

// 레이아웃에 넣는다: 화면이 바뀔 때마다 바로 앞 화면 주소를 기억
export function NavTracker() {
  const path = usePathname();
  useEffect(() => {
    const last = sessionStorage.getItem(HERE_KEY);
    if (last && last !== path) sessionStorage.setItem(PREV_KEY, last);
    sessionStorage.setItem(HERE_KEY, path);
  }, [path]);
  return null;
}

const subscribe = () => () => {};
const readList = () => sessionStorage.getItem(LIST_KEY);

export function BackLink({ locale, fallbackLabel }: { locale: string; fallbackLabel: string }) {
  const raw = useSyncExternalStore(subscribe, readList, () => null);
  let target = { path: `/${locale}`, label: fallbackLabel };
  try {
    const saved = raw ? (JSON.parse(raw) as { path?: string; label?: string }) : null;
    // 같은 언어의 목록일 때만 (언어를 바꿨으면 그 언어의 전 세계 순위로)
    if (saved?.path?.startsWith(`/${locale}`) && saved.label) target = { path: saved.path, label: saved.label };
  } catch {}

  return (
    <Link
      href={target.path}
      className="hover:text-fg"
      onClick={(e) => {
        if (sessionStorage.getItem(PREV_KEY) === target.path && window.history.length > 1) {
          e.preventDefault();
          window.history.back();
        }
      }}
    >
      ← {target.label}
    </Link>
  );
}
