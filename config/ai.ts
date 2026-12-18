// AI 설정. 위에서부터 차례로 시도하고, 실패하면 다음 모델로 넘어간다 (모두 무료 등급, 요금 없음).
// 서비스가 모델을 바꾸거나 없애면 여기만 고치면 된다.
// 모델마다 무료 한도가 따로라 여러 개를 줄 세워 둔다. 품질이 좋은 순서 + 같은 서비스끼리 묶음.
// 2026-12-15 실제 응답 확인. 한도에 걸리면(429) 기다리지 않고 바로 다음 모델로 넘어간다.
export const AI_MODELS = [
  { provider: "gemini", model: "gemini-3.5-flash-lite" },
  { provider: "gemini", model: "gemini-flash-lite-latest" },
  { provider: "gemini", model: "gemini-3.1-flash-lite" },
  { provider: "gemini", model: "gemini-3.5-flash" },
  { provider: "gemini", model: "gemini-3-flash-preview" },
  { provider: "groq", model: "openai/gpt-oss-120b" },
  { provider: "groq", model: "qwen/qwen3.8-27b" },
  { provider: "groq", model: "openai/gpt-oss-20b" },
  // Mistral 무료(Experiment): 모델마다 월 약 10억 토큰, 초당 1회. 무료 사용분은 Mistral이 학습에 쓸 수 있다 (보내는 것은 공개 검색어·뉴스 제목뿐)
  { provider: "mistral", model: "mistral-medium-latest" },
  { provider: "mistral", model: "mistral-small-latest" },
  // SambaNova 무료: 모델마다 하루 20번
  { provider: "sambanova", model: "gpt-oss-120b" },
  { provider: "sambanova", model: "DeepSeek-V3.1" },
  { provider: "sambanova", model: "Meta-Llama-3.3-70B-Instruct" },
  // 아래는 예비: OpenRouter 무료(모든 무료 모델 합쳐 하루 50번), Cloudflare Workers AI 무료(하루 1만 뉴런). 키가 없으면 건너뜀
  { provider: "openrouter", model: "openrouter/free" }, // 그때 쓸 수 있는 무료 모델을 OpenRouter가 골라 줌
  { provider: "openrouter", model: "nvidia/nemotron-3-ultra-550b-a55b:free" },
  { provider: "openrouter", model: "nvidia/nemotron-3.5-super-vl:free" },
  { provider: "cloudflare", model: "@cf/openai/gpt-oss-120b" },
  { provider: "cloudflare", model: "@cf/mistralai/mistral-small-3.1-24b-instruct" },
  { provider: "cloudflare", model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast" },
  { provider: "cloudflare", model: "@cf/google/gemma-4-26b-a4b-it" }, // 느림 (30초 이상), 맨 마지막
] as const;

export const AI = {
  batchSize: 20, // 한 번 요청에 보내는 키워드 수
  concurrency: 3, // 동시에 보내는 요청 수 (새 키워드 정리)
  maxPerRun: 1000, // 수집 1회당 처리할 최대 키워드 수 (남은 것은 다음 수집 때)
  timeBudgetMin: 10, // AI 정리에 쓰는 최대 시간(분). 넘으면 멈추고 다음 수집 때 이어서
  maxNewsPerKeyword: 3,
  summaryMaxChars: 280,
  // GDELT 뉴스 검색: PC와 GitHub 모두에서 계속 거절(429)당해 꺼 둠. 0이면 사용 안 함
  gdeltMaxPerRun: 0,
} as const;
