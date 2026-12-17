// 데이터 소스 설정. enabled=false로 바꾸면 해당 소스 수집을 끈다.
// weight: 종합 점수 계산 시 가중치. keep: DB에 저장할 최대 개수. show: 화면 표시 개수.
// worldTop: 전 세계·카테고리 순위 점수에 반영하는 순위 (나라 페이지는 show까지 다 씀)
// kind: "search" = 사람들이 찾아본 것 (검색 순위), "trend" = 많이 보고 들은 것 (트렌드 콘텐츠, 검색 순위와 따로 계산)
//   가중치는 같은 kind 안에서만 서로 비교된다

export const SOURCES = {
  "google-trends": {
    name: { en: "Google Trends", ko: "구글 트렌드", ja: "Google トレンド", zh: "Google 趋势", es: "Google Trends", pt: "Google Trends", id: "Google Trends", de: "Google Trends", fr: "Google Trends" },
    kind: "search",
    enabled: true,
    weight: 1.0,
    keep: 50,
    show: 10,
    worldTop: 10,
    intervalHours: 1,
  },
  wikipedia: {
    name: { en: "Wikipedia", ko: "위키백과", ja: "ウィキペディア", zh: "维基百科", es: "Wikipedia", pt: "Wikipédia", id: "Wikipedia", de: "Wikipedia", fr: "Wikipédia" },
    kind: "search",
    enabled: true,
    weight: 0.6,
    keep: 100,
    show: 20,
    worldTop: 20,
    intervalHours: 24,
  },
  baidu: {
    name: { en: "Baidu", ko: "바이두", ja: "百度", zh: "百度", es: "Baidu", pt: "Baidu", id: "Baidu", de: "Baidu", fr: "Baidu" },
    kind: "search",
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
    kind: "trend",
    enabled: true,
    // 인기 영상은 검색이 아니라 '많이 본 영상'이라 검색 순위에서 빼고 트렌드 콘텐츠로 따로 계산한다 (2026-12-17)
    weight: 1.0,
    keep: 20, // 26개국 × 50개 × 하루 4번이면 무료 DB 용량(500MB)을 1년 안에 넘길 수 있어 표시 개수만 저장
    show: 20,
    worldTop: 20,
    intervalHours: 1,
  },
  // 유튜브 음악 카테고리(10) 인기 영상: 같은 공식 API·키. 음악 차트는 몇 주씩 상위에 머물러
  // 트렌드 콘텐츠를 음악이 덮지 않도록 일반 인기 영상의 절반으로 둔다 (중국은 유튜브가 없어 제외)
  "youtube-music": {
    name: { en: "YouTube music", ko: "유튜브 음악", ja: "YouTube 音楽", zh: "YouTube 音乐", es: "YouTube música", pt: "YouTube música", id: "Musik YouTube", de: "YouTube Musik", fr: "YouTube musique" },
    kind: "trend",
    enabled: true,
    weight: 0.5,
    keep: 20,
    show: 20,
    worldTop: 10,
    intervalHours: 3,
  },
  // 애플 뮤직 "가장 많이 재생된 곡" 차트 (Apple 공식 공개 피드 rss.marketingtools.apple.com, 하루 단위로 바뀜)
  // 곡 고유 번호(id)가 나라마다 같아서, 나라별로 다른 공식 표기(예: 아일릿 / ILLIT)를 한 곡으로 묶는다 (collector/songs.ts)
  "apple-music": {
    name: { en: "Apple Music", ko: "애플 뮤직", ja: "Apple Music", zh: "Apple Music", es: "Apple Music", pt: "Apple Music", id: "Apple Music", de: "Apple Music", fr: "Apple Music" },
    kind: "trend",
    enabled: true,
    weight: 0.5,
    keep: 20,
    show: 20,
    worldTop: 20,
    intervalHours: 24,
  },
  // 꺼둠: Google News RSS 약관이 "개인적·비상업적 피드 리더 용도 외 사용 금지"로 명시 (2026-12-04 확인)
  "google-news": {
    name: { en: "Google News", ko: "구글 뉴스", ja: "Google ニュース", zh: "Google 新闻", es: "Google Noticias", pt: "Google Notícias", id: "Google Berita", de: "Google News", fr: "Google Actualités" },
    kind: "search",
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

// 유튜브 계열 출처 (영상 데이터 30일 보관 규칙, '영상만 있는 검색어' 판단 등에 함께 쓴다)
export const YOUTUBE_SOURCES: SourceId[] = ["youtube", "youtube-music"];
export const isYoutube = (id: string) => (YOUTUBE_SOURCES as string[]).includes(id);

// 검색 순위(사람들이 찾아본 것)와 트렌드 콘텐츠(많이 보고 들은 것)
export const isSearch = (id: SourceId) => SOURCES[id].kind === "search";
export const isTrend = (id: SourceId) => SOURCES[id].kind === "trend";
// 곡 차트: 곡 하나가 이슈 하나 (AI가 이름을 번역하지 않는다)
export const MUSIC_CHARTS: SourceId[] = ["youtube-music", "apple-music"];
