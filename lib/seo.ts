// 검색엔진용 공통 값
import { LOCALES } from "@/config/limits";

export const SITE = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

// 9개 언어 주소 + x-default(맞는 언어가 없는 방문자에게 보여 줄 주소 = 영어)
export function languages(path: (locale: string) => string): Record<string, string> {
  return { ...Object.fromEntries(LOCALES.map((l) => [l, path(l)])), "x-default": path("en") };
}

// 포털 사이트 소유 확인 코드 (각 포털이 주는 공개 값. 비밀이 아니다). 비어 있으면 넣지 않는다
//  google: Google Search Console "HTML 태그"의 content 값
//  bing: Bing Webmaster Tools "msvalidate.01"의 content 값
//  naver: 네이버 서치어드바이저 "naver-site-verification"의 content 값
//  yandex: Yandex Webmaster "yandex-verification"의 content 값
//  daum: 다음 웹마스터도구 PIN (robots.txt 에 들어간다)
export const VERIFY = {
  google: "",
  bing: "",
  naver: "9d5c52f6ee35a27f5cebdede7941bd10d03ea791",
  yandex: "06c68b0ddbeb0957",
  daum: "75483d71c8b6b67422cd432c68637a607a40124cd9455825a3f4fa6b482c09f7:NL+/hHI9BCi+CkEzk7qTug==",
};

// IndexNow 키 (Bing·네이버·Yandex에 바뀐 주소를 알릴 때 쓰는 공개 값. public/<키>.txt 와 같아야 한다)
export const INDEXNOW_KEY = "6f3c2a9e8b1d4f7a9c0e5b2d8a4f1c6e";
