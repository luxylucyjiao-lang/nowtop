// 키워드 정규화: 같은 단어를 같은 slug로 묶는다 (대소문자·공백·기호 차이 무시)

const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}";
const CJK_GAP = new RegExp(`(?<=[${CJK}])\\s+(?=[${CJK}])`, "gu");

// 일본어·중국어 검색어의 "低 所得 者" 같은 띄어쓰기를 붙인다 (한국어는 띄어쓰기 유지)
export function joinCjkSpaces(text: string): string {
  return text.replace(CJK_GAP, "");
}

export function toSlug(text: string): string {
  // 점으로 시작하는 이름(".xxx" 같은 인터넷 주소)은 점이 없는 이름("XXX" 영화)과 다른 것이다
  return joinCjkSpaces(text.normalize("NFKC").trim().replace(/^\.(?=\p{L})/u, "dot-"))
    .toLowerCase()
    .replace(/(^|[\s_])(vs\.?|v\.)(?=[\s_]|$)/g, "$1") // "A vs B" = "A – B" = "A - B"
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}\p{M}.-]/gu, "") // 글자·숫자·결합문자·하이픈·점만 남김
    .replace(/(?<!\p{N})\.|\.(?!\p{N})/gu, "") // 점은 숫자 사이(2.2)만 유지
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

// 글자 모양으로 언어를 추정. 라틴 문자 등 구분이 안 되면 fallback 사용
export function detectLang(text: string, fallback: string | null = null): string | null {
  if (/\p{Script=Hangul}/u.test(text)) return "ko";
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return "ja";
  // 한자만 있는 단어는 나라 언어를 따른다 (일본 "低所得者"는 ja)
  if (/\p{Script=Han}/u.test(text)) return fallback === "ja" || fallback === "ko" ? fallback : "zh";
  if (/\p{Script=Thai}/u.test(text)) return "th";
  if (/\p{Script=Cyrillic}/u.test(text)) return "ru";
  if (/\p{Script=Arabic}/u.test(text)) return "ar";
  if (/\p{Script=Bengali}/u.test(text)) return "bn";
  if (/\p{Script=Devanagari}/u.test(text)) return "hi";
  if (/\p{Script=Greek}/u.test(text)) return "el";
  if (/\p{Script=Hebrew}/u.test(text)) return "he";
  return fallback;
}

// "pt-BR" → "pt", "es-419" → "es"
export function baseLang(lang: string): string {
  return lang.split("-")[0];
}
