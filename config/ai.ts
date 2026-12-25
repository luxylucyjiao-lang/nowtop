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
  // Mistral: 2026-12-18 확인 결과 무료 플랜에서도 API는 종량제 결제(pay-as-you-go)를 켜야만 쓸 수 있어 뺐다 (연결 코드는 providers.ts 에 남아 있음)
  // SambaNova: 2026-12-18 확인 결과 카드 등록 없이는 호출이 막혀(402) 목록에서 뺐다 (연결 코드는 providers.ts 에 남아 있음)
  // 아래는 예비: OpenRouter 무료(모든 무료 모델 합쳐 하루 50번), Cloudflare Workers AI 무료(하루 1만 뉴런). 키가 없으면 건너뜀
  { provider: "openrouter", model: "openrouter/free" }, // 그때 쓸 수 있는 무료 모델을 OpenRouter가 골라 줌
  { provider: "openrouter", model: "nvidia/nemotron-3-ultra-550b-a55b:free" },
  { provider: "openrouter", model: "nvidia/nemotron-3.5-super-vl:free" },
  { provider: "cloudflare", model: "@cf/openai/gpt-oss-120b" },
  { provider: "cloudflare", model: "@cf/mistralai/mistral-small-3.1-24b-instruct" },
  { provider: "cloudflare", model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast" },
  { provider: "cloudflare", model: "@cf/google/gemma-4-26b-a4b-it" }, // 느림 (30초 이상)
  // 중국 본토 무료 (맨 뒤 예비용). 정치·사회 이슈의 설명에는 쓰지 않는다 (providers.ts CN_PROVIDERS)
  // 2026-12-18 시험: Zhipu glm-4.7-flash 무료·작동 (붐벼서 자주 429, 응답 40초 이상).
  // glm-4-flash 는 한국어가 엉터리라 뺐다. 바이두 ERNIE-Speed 는 접근 거부(401), 텐센트 국제판은 계속 무료가 없어 뺐다
  { provider: "zhipu", model: "glm-4.7-flash" },
] as const;

// 제목 확인의 첫 묶음(가장 높은 순위의 검색어)에만 먼저 쓰는 모델. 2026-12-24 시험에서 틀린 제목 22개를 모두 찾았다
// (가벼운 모델은 16~19개). 무료 한도가 하루 20번뿐이라 수집마다 한 번만 부르고, 막히면 위 순서대로 넘어간다
export const BEST_MODEL = { provider: "gemini", model: "gemini-3.6-flash" } as const;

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
