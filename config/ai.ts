// AI 설정. 위에서부터 차례로 시도하고, 실패하면 다음 모델로 넘어간다 (모두 무료 등급, 요금 없음).
// 모델 이름은 2026-12-14 기준으로 실제 응답을 확인한 것. 서비스가 모델을 바꾸면 여기만 고치면 된다.

export const AI_MODELS = [
  { provider: "gemini", model: "gemini-3.5-flash-lite" },
  { provider: "gemini", model: "gemini-flash-lite-latest" },
  { provider: "groq", model: "openai/gpt-oss-120b" },
  { provider: "groq", model: "qwen/qwen3.8-27b" },
  // 아래는 예비: OpenRouter 무료(하루 50번 공유), Cloudflare Workers AI 무료(하루 1만 뉴런). 키가 없으면 건너뜀
  { provider: "openrouter", model: "openrouter/free" }, // 그때 쓸 수 있는 무료 모델을 OpenRouter가 골라 줌
  { provider: "cloudflare", model: "@cf/openai/gpt-oss-120b" },
  { provider: "cloudflare", model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast" },
] as const;

export const AI = {
  batchSize: 20, // 한 번 요청에 보내는 키워드 수
  maxPerRun: 160, // 수집 1회당 처리할 최대 키워드 수 (남은 것은 다음 수집 때)
  timeBudgetMin: 6, // AI 정리에 쓰는 최대 시간(분). 넘으면 멈추고 다음 수집 때 이어서
  maxNewsPerKeyword: 3,
  summaryMaxChars: 280,
  // GDELT 뉴스 검색: PC와 GitHub 모두에서 계속 거절(429)당해 꺼 둠. 0이면 사용 안 함
  gdeltMaxPerRun: 0,
} as const;
