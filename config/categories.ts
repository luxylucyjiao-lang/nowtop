// 키워드 카테고리 (키워드당 1개). slug는 URL과 DB에 그대로 쓰이므로 바꾸지 말 것.

export const CATEGORIES = [
  { slug: "politics-society", name: { en: "Politics & Society", ko: "정치·사회" } },
  { slug: "business", name: { en: "Business & Economy", ko: "경제·비즈니스" } },
  { slug: "sports", name: { en: "Sports", ko: "스포츠" } },
  { slug: "entertainment", name: { en: "Entertainment", ko: "연예·방송" } },
  { slug: "music", name: { en: "Music", ko: "음악" } },
  { slug: "games", name: { en: "Games", ko: "게임" } },
  { slug: "tech-science", name: { en: "Tech & Science", ko: "IT·과학" } },
  { slug: "shopping", name: { en: "Shopping", ko: "쇼핑" } },
  { slug: "lifestyle", name: { en: "Lifestyle", ko: "라이프" } },
  { slug: "weather-disaster", name: { en: "Weather & Disasters", ko: "날씨·재난" } },
  { slug: "other", name: { en: "Other", ko: "기타" } },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug) as CategorySlug[];
