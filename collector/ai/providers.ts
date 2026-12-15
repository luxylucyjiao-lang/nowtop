// AI 호출: Gemini / Groq / OpenRouter / Cloudflare. 응답은 JSON 문자열. 키는 헤더로만 보낸다.
// 일시적 오류(혼잡 503, 한도 429, 서버 5xx, 시간 초과)는 같은 모델로 잠시 후 다시 시도한다.
import { AI_MODELS } from "../../config/ai";
import { sleep } from "../lib/http";

type ModelSpec = (typeof AI_MODELS)[number];

// transient: 잠깐의 문제라 다음 모델로 넘어가도 됨 / retry: 같은 모델로 잠시 후 다시 해 볼 만함
// (한도 초과 429는 기다려도 잘 안 풀려서 다시 하지 않고 바로 다음 모델로 넘어간다)
class AiError extends Error {
  constructor(message: string, public transient: boolean, public retry = transient) {
    super(message.slice(0, 300));
  }
}

const RETRY_WAITS_MS = [5_000, 15_000];
const REQUEST_TIMEOUT_MS = 45_000; // 요청 하나가 이보다 오래 걸리면 포기
const CALL_BUDGET_MS = 3 * 60_000; // callJson 한 번(모든 모델·재시도 포함)의 최대 시간

// 남은 시간 안에서만 기다린다
let deadline = Infinity;
const remaining = () => deadline - Date.now();

// 응답에 설명 문장이 섞여 와도 JSON 부분만 꺼낸다
function extractJson(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return start >= 0 && end > start ? text.slice(start, end + 1) : text;
}

async function post(url: string, headers: Record<string, string>, body: unknown, label: string) {
  let res: Response;
  const timeout = Math.min(REQUEST_TIMEOUT_MS, remaining());
  if (timeout < 5_000) throw new AiError(`${label}: 시간 초과로 건너뜀`, false);
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) {
    throw new AiError(`${label} 연결 실패: ${e instanceof Error ? e.message : e}`, true);
  }
  const json = (await res.json().catch(() => ({}))) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!res.ok) {
    const transient = res.status === 429 || res.status >= 500;
    throw new AiError(`${label} HTTP ${res.status}: ${json.error?.message ?? ""}`, transient);
  }
  return json;
}

async function callGemini(model: string, system: string, user: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new AiError("GEMINI_API_KEY 가 설정되지 않음", false);
  const body = await post(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { "x-goog-api-key": key },
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
    },
    `Gemini ${model}`,
  );
  const text = body.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new AiError(`Gemini ${model}: 빈 응답`, true);
  return text;
}

// OpenAI 방식 API를 쓰는 서비스 (주소와 키 이름만 다르다)
const OPENAI_COMPAT = {
  groq: { name: "Groq", key: "GROQ_API_KEY", url: () => "https://api.groq.com/openai/v1/chat/completions" },
  openrouter: { name: "OpenRouter", key: "OPENROUTER_API_KEY", url: () => "https://openrouter.ai/api/v1/chat/completions" },
  cloudflare: {
    name: "Cloudflare",
    key: "CLOUDFLARE_API_TOKEN",
    url: () => `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID?.trim()}/ai/v1/chat/completions`,
  },
} as const;
type CompatProvider = keyof typeof OPENAI_COMPAT;

// 키가 없는 서비스는 조용히 건너뛴다 (Cloudflare는 계정 ID도 필요)
function hasKey(provider: ModelSpec["provider"]) {
  if (provider === "gemini") return !!process.env.GEMINI_API_KEY?.trim();
  if (provider === "cloudflare" && !process.env.CLOUDFLARE_ACCOUNT_ID?.trim()) return false;
  return !!process.env[OPENAI_COMPAT[provider].key]?.trim();
}

async function callCompat(provider: CompatProvider, model: string, system: string, user: string): Promise<string> {
  const p = OPENAI_COMPAT[provider];
  const key = process.env[p.key]!.trim();
  const label = `${p.name} ${model}`;
  const messages = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  const headers = { Authorization: `Bearer ${key}` };
  // Cloudflare는 답변 길이 기본값이 256토큰이라 길게 잡아 준다 (안 그러면 빈 응답)
  const extra = provider === "cloudflare" ? { max_tokens: 8192 } : {};
  let body;
  try {
    body = await post(p.url(), headers, { model, temperature: 0.2, response_format: { type: "json_object" }, messages, ...extra }, label);
  } catch (e) {
    // JSON 모드를 못 쓰는 모델(400)이면 JSON 모드 없이 한 번 더 받아서 JSON 부분만 꺼낸다
    if (!(e instanceof AiError) || !/HTTP 400/.test(e.message)) throw e;
    body = await post(p.url(), headers, { model, temperature: 0.2, messages, ...extra }, label);
  }
  const text = body.choices?.[0]?.message?.content ?? body.result?.response;
  if (!text) throw new AiError(`${label}: 빈 응답`, true);
  return extractJson(typeof text === "string" ? text : JSON.stringify(text));
}

async function callModel(spec: ModelSpec, system: string, user: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return spec.provider === "gemini" ? await callGemini(spec.model, system, user) : await callCompat(spec.provider, spec.model, system, user);
    } catch (e) {
      if (!(e instanceof AiError) || !e.retry || attempt >= RETRY_WAITS_MS.length) throw e;
      if (remaining() < RETRY_WAITS_MS[attempt] + 10_000) throw e; // 기다릴 시간이 없으면 다음 모델로
      await sleep(RETRY_WAITS_MS[attempt]);
    }
  }
}
// 설정된 순서대로 시도. 성공한 모델 이름과 응답, 그 앞에서 실패한 모델들의 오류를 돌려준다.
// untilMs: 이 시각(밀리초)이 지나면 더 시도하지 않는다 (기본: 지금부터 3분)
export async function callJson(
  system: string,
  user: string,
  untilMs?: number,
): Promise<{ model: string; text: string; skipped: string[] }> {
  deadline = Math.min(untilMs ?? Infinity, Date.now() + CALL_BUDGET_MS);
  const errors: string[] = [];
  for (const spec of (AI_MODELS as readonly ModelSpec[]).filter((s) => hasKey(s.provider))) {
    if (remaining() < 10_000) {
      errors.push("시간 초과");
      break;
    }
    try {
      const text = await callModel(spec, system, user);
      JSON.parse(text); // 형식이 깨진 응답이면 다음 모델로
      return { model: spec.model, text, skipped: errors };
    } catch (e) {
      errors.push(e instanceof SyntaxError ? `${spec.model}: JSON 형식 오류` : e instanceof Error ? e.message : String(e));
    }
  }
  throw new Error(`모든 AI 모델 실패 — ${errors.join(" / ")}`);
}
