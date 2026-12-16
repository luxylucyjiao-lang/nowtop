"use client";
// 404 안내 팝업: 화면 가운데 작은 창으로 알리고 3초 뒤 전 세계 순위로 자동으로 돌아간다.
// (주소는 404 상태로 응답되므로 검색엔진에는 '없는 페이지'로 정상 처리됨)
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const SECONDS = 3;

export function NotFoundModal({ home, title, body, after, goNow }: {
  home: string;
  title: string;
  body: string;
  after: string; // "{n}초 뒤 …" ({n} 자리에 남은 초)
  goNow: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [left, setLeft] = useState(SECONDS);

  useEffect(() => {
    ref.current?.showModal();
    const tick = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    const go = setTimeout(() => router.replace(home), SECONDS * 1000);
    return () => {
      clearInterval(tick);
      clearTimeout(go);
    };
  }, [home, router]);

  return (
    <dialog
      ref={ref}
      // Esc로 닫으면 바로 돌아간다
      onCancel={(e) => {
        e.preventDefault();
        router.replace(home);
      }}
      className="m-auto w-[min(400px,calc(100vw-32px))] rounded-xl bg-bg p-6 text-fg shadow-xl backdrop:bg-black/40"
      aria-labelledby="nf-title"
    >
      <h1 id="nf-title" className="font-serif text-[22px] font-bold">{title}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
      <p className="mt-4 text-[13px] text-faint" aria-live="polite">{after.replace("{n}", String(left))}</p>
      <Link href={home} replace className="mt-4 inline-block rounded-full border border-line px-4 py-1.5 text-[14px] hover:border-faint">
        {goNow}
      </Link>
    </dialog>
  );
}
