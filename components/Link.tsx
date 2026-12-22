import type { ComponentProps } from "react";

// 사이트 안 링크. 페이지가 모두 완성된 파일이라 보통의 링크로 바로 연다
// (next/link는 페이지마다 이동용 파일을 여러 개 더 올려야 해서 Cloudflare 무료 파일 수 한도를 넘긴다)
export default function Link(props: ComponentProps<"a">) {
  return <a {...props} />;
}
