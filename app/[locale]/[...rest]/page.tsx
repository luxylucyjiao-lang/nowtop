// 어느 페이지에도 해당하지 않는 주소 (예: /ko/없는주소) → 그 언어의 404 화면
import { notFound } from "next/navigation";

export default function CatchAll() {
  notFound();
}
