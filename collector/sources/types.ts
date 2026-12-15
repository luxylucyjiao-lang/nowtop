import type { SourceId } from "../../config/sources";

// 관련 뉴스: 제목·출처·링크만 (본문·이미지 저장 금지)
export type NewsLink = {
  title: string;
  publisher?: string | null;
  url: string;
  publishedAt?: string | null; // ISO 문자열
};

// 소스 모듈이 돌려주는 한 줄. 순위는 배열 순서로 정해진다.
export type CollectedItem = {
  rawTitle: string; // 소스에 표시된 원래 제목
  text?: string; // 화면 표시용으로 다듬은 제목 (없으면 rawTitle)
  lang?: string | null;
  traffic?: string | null;
  url?: string | null;
  extra?: Record<string, unknown>;
  news?: NewsLink[];
};

export type CollectedList = {
  items: CollectedItem[];
  collectedAt?: Date; // 소스 기준 시각이 따로 있을 때 (예: 위키백과 날짜)
};

export type SourceModule = {
  id: SourceId;
  scopes(): string[]; // 수집할 지역 코드 목록
  collect(scope: string): Promise<CollectedList>;
  delayMs?: number; // 같은 소스 안에서 지역 사이 대기 시간
};
