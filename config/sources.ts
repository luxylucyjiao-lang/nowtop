// 데이터 소스 설정. enabled=false로 바꾸면 해당 소스 수집을 끈다.
// weight: 종합 점수 계산 시 가중치. keep: DB에 저장할 최대 개수. show: 화면 표시 개수.

export const SOURCES = {
  "google-trends": {
    name: { en: "Google Trends", ko: "구글 트렌드" },
    enabled: true,
    weight: 1.0,
    keep: 50,
    show: 10,
    intervalHours: 1,
  },
  wikipedia: {
    name: { en: "Wikipedia", ko: "위키백과" },
    enabled: true,
    weight: 0.6,
    keep: 100,
    show: 20,
    intervalHours: 24,
  },
  baidu: {
    name: { en: "Baidu", ko: "바이두" },
    enabled: true,
    weight: 1.0,
    keep: 50,
    show: 30,
    intervalHours: 1,
  },
  youtube: {
    name: { en: "YouTube", ko: "유튜브" },
    enabled: true,
    weight: 0.7,
    keep: 20, // 26개국 × 50개 × 하루 4번이면 무료 DB 용량(500MB)을 1년 안에 넘길 수 있어 표시 개수만 저장
    show: 20,
    intervalHours: 1,
  },
  // 꺼둠: Google News RSS 약관이 "개인적·비상업적 피드 리더 용도 외 사용 금지"로 명시 (2026-12-04 확인)
  "google-news": {
    name: { en: "Google News", ko: "구글 뉴스" },
    enabled: false,
    weight: 0.8,
    keep: 50,
    show: 10,
    intervalHours: 1,
  },
} as const;

export type SourceId = keyof typeof SOURCES;

export const SOURCE_IDS = Object.keys(SOURCES) as SourceId[];
