// 키워드 카테고리 (키워드당 1개). slug는 URL과 DB에 그대로 쓰이므로 바꾸지 말 것.

export const CATEGORIES = [
  { slug: "politics-society", name: { en: "Politics & Society", ko: "정치·사회", ja: "政治・社会", zh: "政治·社会", es: "Política y sociedad", pt: "Política e sociedade", id: "Politik & Sosial", de: "Politik & Gesellschaft", fr: "Politique & société" } },
  { slug: "business", name: { en: "Business & Economy", ko: "경제·비즈니스", ja: "経済・ビジネス", zh: "财经", es: "Economía", pt: "Economia", id: "Bisnis & Ekonomi", de: "Wirtschaft", fr: "Économie" } },
  { slug: "sports", name: { en: "Sports", ko: "스포츠", ja: "スポーツ", zh: "体育", es: "Deportes", pt: "Esportes", id: "Olahraga", de: "Sport", fr: "Sport" } },
  { slug: "entertainment", name: { en: "Entertainment", ko: "연예·방송", ja: "エンタメ", zh: "娱乐", es: "Entretenimiento", pt: "Entretenimento", id: "Hiburan", de: "Unterhaltung", fr: "Divertissement" } },
  { slug: "music", name: { en: "Music", ko: "음악", ja: "音楽", zh: "音乐", es: "Música", pt: "Música", id: "Musik", de: "Musik", fr: "Musique" } },
  { slug: "games", name: { en: "Games", ko: "게임", ja: "ゲーム", zh: "游戏", es: "Videojuegos", pt: "Games", id: "Game", de: "Games", fr: "Jeux vidéo" } },
  { slug: "tech-science", name: { en: "Tech & Science", ko: "IT·과학", ja: "IT・科学", zh: "科技", es: "Tecnología y ciencia", pt: "Tecnologia e ciência", id: "Teknologi & Sains", de: "Technik & Wissenschaft", fr: "Tech & sciences" } },
  { slug: "shopping", name: { en: "Shopping", ko: "쇼핑", ja: "ショッピング", zh: "购物", es: "Compras", pt: "Compras", id: "Belanja", de: "Shopping", fr: "Shopping" } },
  { slug: "lifestyle", name: { en: "Lifestyle", ko: "라이프", ja: "ライフ", zh: "生活", es: "Estilo de vida", pt: "Estilo de vida", id: "Gaya Hidup", de: "Lifestyle", fr: "Vie quotidienne" } },
  { slug: "weather-disaster", name: { en: "Weather & Disasters", ko: "날씨·재난", ja: "天気・災害", zh: "天气·灾害", es: "Clima y desastres", pt: "Clima e desastres", id: "Cuaca & Bencana", de: "Wetter & Katastrophen", fr: "Météo & catastrophes" } },
  { slug: "other", name: { en: "Other", ko: "기타", ja: "その他", zh: "其他", es: "Otros", pt: "Outros", id: "Lainnya", de: "Sonstiges", fr: "Autres" } },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug) as CategorySlug[];
