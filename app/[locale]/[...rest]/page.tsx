// 어느 페이지에도 해당하지 않는 주소 (예: /ko/없는주소) → 그 언어의 404 화면
import { notFound } from "next/navigation";

// 항상 404를 던지는 페이지라 '즉시 이동' 검사 대상에서 뺀다 (개발 화면 경고 방지)
export const instant = false;

export default function CatchAll() {
  notFound();
}
