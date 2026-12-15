// 데이터 소스 설정. enabled=false로 바꾸면 해당 소스 수집을 끈다.
// weight: 종합 점수 계산 시 가중치. keep: DB에 저장할 최대 개수. show: 화면 표시 개수.
// worldTop: 전 세계·카테고리 순위 점수에 반영하는 순위 (나라 페이지는 show까지 다 씀)

export const SOURCES = {
  "google-trends": {
    name: { en: "Google Trends", ko: "구글 트렌드", ja: "Google トレンド", zh: "Google 趋势", es: "Google Trends", pt: "Google Trends", id: "Google Trends", de: "Google Trends", fr: "Google Trends" },
    enabled: true,
    weight: 1.0,
    keep: 50,
    show: 10,
    worldTop: 10,
    intervalHours: 1,
  },
  wikipedia: {
    name: { en: "Wikipedia", ko: "위키백과", ja: "ウィキペディア", zh: "维基百科", es: "Wikipedia", pt: "Wikipédia", id: "Wikipedia", de: "Wikipedia", fr: "Wikipédia" },
    enabled: true,
    weight: 0.6,
    keep: 100,
    show: 20,
    worldTop: 20,
    intervalHours: 24,
  },
  baidu: {
    name: { en: "Baidu", ko: "바이두", ja: "百度", zh: "百度", es: "Baidu", pt: "Baidu", id: "Baidu", de: "Baidu", fr: "Baidu" },
    enabled: true,
    weight: 1.0,
    keep: 50,
    show: 30,
    // 중국 화면에는 30위까지 보여주되, 세계 순위에는 15위까지만 (그 아래는 중국 안의 소소한 화제가 많음)
    worldTop: 15,
    intervalHours: 1,
  },
  youtube: {
    name: { en: "YouTube", ko: "유튜브", ja: "YouTube", zh: "YouTube", es: "YouTube", pt: "YouTube", id: "YouTube", de: "YouTube", fr: "YouTube" },
    enabled: true,
    weight: 0.7,
    keep: 20, // 26개국 × 50개 × 하루 4번이면 무료 DB 용량(500MB)을 1년 안에 넘길 수 있어 표시 개수만 저장
    show: 20,
    worldTop: 20,
    intervalHours: 1,
  },
  // 꺼둠: Google News RSS 약관이 "개인적·비상업적 피드 리더 용도 외 사용 금지"로 명시 (2026-12-04 확인)
  "google-news": {
    name: { en: "Google News", ko: "구글 뉴스", ja: "Google ニュース", zh: "Google 新闻", es: "Google Noticias", pt: "Google Notícias", id: "Google Berita", de: "Google News", fr: "Google Actualités" },
    enabled: false,
    weight: 0.8,
    keep: 50,
    show: 10,
    worldTop: 10,
    intervalHours: 1,
  },
} as const;

export type SourceId = keyof typeof SOURCES;

export const SOURCE_IDS = Object.keys(SOURCES) as SourceId[];
