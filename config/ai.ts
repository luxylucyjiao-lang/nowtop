// AI 설정. 위에서부터 차례로 시도하고, 실패하면 다음 모델로 넘어간다 (모두 무료 등급).
// 모델 이름은 2026-12-14 기준으로 실제 응답을 확인한 것. 서비스가 모델을 바꾸면 여기만 고치면 된다.

export const AI_MODELS = [
  { provider: "gemini", model: "gemini-3.5-flash-lite" },
  { provider: "gemini", model: "gemini-flash-lite-latest" },
  { provider: "groq", model: "openai/gpt-oss-120b" },
  { provider: "groq", model: "qwen/qwen3.8-27b" },
] as const;

export const AI = {
  batchSize: 20, // 한 번 요청에 보내는 키워드 수
  maxPerRun: 400, // 수집 1회당 처리할 최대 키워드 수 (남은 것은 다음 수집 때)
  maxNewsPerKeyword: 3,
  summaryMaxChars: 280,
  gdeltMaxPerRun: 25, // 뉴스 근거가 없는 상위 키워드 중 GDELT에서 뉴스를 찾아볼 최대 개수 (6초 간격)
} as const;
