// AI 호출: Gemini / Groq / Mistral / SambaNova / OpenRouter / Cloudflare / 중국 본토(Zhipu·텐센트 Hunyuan·바이두 Qianfan). 응답은 JSON 문자열. 키는 헤더로만 보낸다.
// 일시적 오류(혼잡 503, 서버 5xx, 시간 초과)는 같은 모델로 잠시 후 다시 시도한다.
// 한도 초과(429)는 다시 하지 않고, 그 모델을 잠시 쉬게 한 뒤 바로 다음 모델로 넘어간다.
import { AI_MODELS, BEST_MODEL } from "../../config/ai";
import { sleep } from "../lib/http";

type ModelSpec = (typeof AI_MODELS)[number] | typeof BEST_MODEL;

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

const COOLDOWN_MS = 90_000; // 한도(429)에 걸린 모델은 이 시간 동안 건너뜀 (매번 다시 두드리며 시간 낭비하지 않게)
const DAILY_COOLDOWN_MS = 6 * 3600_000; // 하루 한도를 다 쓴 모델은 이번 실행 동안 건너뜀

// 모델별 "이 시각까지 쉬기"
const resting = new Map<string, number>();
function rest(model: string, message: string) {
  // "quota"라는 말만으로는 알 수 없다: Gemini는 분당 제한에 걸려도 "exceeded your current quota"라고 답한다
  const daily = /per day|daily|PerDay|\bTPD\b|\bRPD\b/i.test(message);
  resting.set(model, Date.now() + (daily ? DAILY_COOLDOWN_MS : COOLDOWN_MS));
}

// 동시에 여러 요청이 돌 수 있어서 마감 시각은 요청마다 따로 들고 다닌다
type Ctx = { deadline: number };
const remainingOf = (ctx: Ctx) => ctx.deadline - Date.now();

// 응답에 설명 문장이 섞여 와도 JSON 부분만 꺼낸다
function extractJson(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return start >= 0 && end > start ? text.slice(start, end + 1) : text;
}

// 답이 JSON 하나로 끝나지 않고 뒤에 괄호나 글이 더 붙은 경우: 맨 앞의 온전한 묶음만 쓴다
function firstObject(text: string): string {
  const start = text.indexOf("{");
  let depth = 0;
  let quoted = false;
  for (let i = Math.max(start, 0); i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === "\\") i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "{" || c === "[") depth++;
    else if ((c === "}" || c === "]") && --depth === 0) return text.slice(start, i + 1);
  }
  return text;
}
// 왜 깨졌는지 (내용은 남기지 않는다): 끝이 잘렸는지, 중간이 깨졌는지
const brokenWhy = (text: string, e: SyntaxError) =>
  /end of JSON|Unterminated/i.test(e.message) ? "끝이 잘림" : `중간이 깨짐 ${Math.round((100 * Number(e.message.match(/position (\d+)/)?.[1] ?? 0)) / Math.max(text.length, 1) / 10) * 10}%`;

async function post(ctx: Ctx, url: string, headers: Record<string, string>, body: unknown, label: string, maxMs = REQUEST_TIMEOUT_MS) {
  let res: Response;
  const timeout = Math.min(maxMs, remainingOf(ctx));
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
    // 어떤 한도인지(분당/하루)는 Gemini의 경우 details 안의 quotaId에만 있다 (메시지는 300자에서 잘리므로 앞에 둔다)
    const details = json.error?.details as { violations?: { quotaId?: string }[] }[] | undefined;
    const quota = Array.isArray(details) ? details.flatMap((d) => d?.violations ?? []).map((v) => v.quotaId).filter(Boolean).join(", ") : "";
    const msg = `${label} HTTP ${res.status}: ${quota ? `[${quota}] ` : ""}${json.error?.message ?? ""}`;
    // 429: 다음 모델로는 넘어가되 같은 모델로 다시 하지는 않는다
    if (res.status === 429) throw new AiError(msg, true, false);
    throw new AiError(msg, res.status >= 500);
  }
  return json;
}

async function callGemini(ctx: Ctx, model: string, system: string, user: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new AiError("GEMINI_API_KEY 가 설정되지 않음", false);
  const body = await post(
    ctx,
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
  mistral: { name: "Mistral", key: "MISTRAL_API_KEY", url: () => "https://api.mistral.ai/v1/chat/completions" },
  sambanova: { name: "SambaNova", key: "SAMBANOVA_API_KEY", url: () => "https://api.sambanova.ai/v1/chat/completions" },
  openrouter: { name: "OpenRouter", key: "OPENROUTER_API_KEY", url: () => "https://openrouter.ai/api/v1/chat/completions" },
  zhipu: { name: "Zhipu", key: "ZHIPU_API_KEY", url: () => "https://open.bigmodel.cn/api/paas/v4/chat/completions" },
  hunyuan: { name: "Hunyuan", key: "HUNYUAN_API_KEY", url: () => "https://api.hunyuan.cloud.tencent.com/v1/chat/completions" },
  qianfan: { name: "Qianfan", key: "QIANFAN_API_KEY", url: () => "https://qianfan.baidubce.com/v2/chat/completions" },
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

async function callCompat(ctx: Ctx, provider: CompatProvider, model: string, system: string, user: string): Promise<string> {
  const p = OPENAI_COMPAT[provider];
  const key = process.env[p.key]!.trim();
  const label = `${p.name} ${model}`;
  const messages = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  const headers = { Authorization: `Bearer ${key}` };
  // Cloudflare는 답변 길이 기본값이 256토큰이라 길게 잡아 준다 (안 그러면 빈 응답)
  // Zhipu 무료 모델은 붐벼서 느리다 (한 번에 40초 넘게). 생각하기(thinking)를 끄고 더 오래 기다린다
  const extra = provider === "cloudflare" ? { max_tokens: 8192 } : provider === "zhipu" ? { thinking: { type: "disabled" } } : {};
  const maxMs = provider === "zhipu" ? 90_000 : undefined;
  let body;
  try {
    body = await post(ctx, p.url(), headers, { model, temperature: 0.2, response_format: { type: "json_object" }, messages, ...extra }, label, maxMs);
  } catch (e) {
    // JSON 모드를 못 쓰는 모델(400)이면 JSON 모드 없이 한 번 더 받아서 JSON 부분만 꺼낸다
    if (!(e instanceof AiError) || !/HTTP 400/.test(e.message)) throw e;
    body = await post(ctx, p.url(), headers, { model, temperature: 0.2, messages, ...extra }, label, maxMs);
  }
  const text = body.choices?.[0]?.message?.content ?? body.result?.response;
  if (!text) throw new AiError(`${label}: 빈 응답`, true);
  return extractJson(typeof text === "string" ? text : JSON.stringify(text));
}

async function callModel(ctx: Ctx, spec: ModelSpec, system: string, user: string, again = true): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return spec.provider === "gemini"
        ? await callGemini(ctx, spec.model, system, user)
        : await callCompat(ctx, spec.provider, spec.model, system, user);
    } catch (e) {
      if (e instanceof AiError && /HTTP 429/.test(e.message)) rest(spec.model, e.message);
      if (!(e instanceof AiError) || !e.retry || !again || attempt >= RETRY_WAITS_MS.length) throw e;
      if (remainingOf(ctx) < RETRY_WAITS_MS[attempt] + 10_000) throw e; // 기다릴 시간이 없으면 다음 모델로
      await sleep(RETRY_WAITS_MS[attempt]);
    }
  }
}
// 중국 본토 모델: 법에 따라 정치 주제(대만·홍콩·톈안먼·지도자 등)에서 답을 거부하거나 한쪽 시각으로 쓸 수 있다.
// 그래서 중국어 번역에만 쓴다 (cnOk: translate.ts 가 다른 모델이 모두 막혔을 때 정치·사회가 아닌 이슈의 중국어만 맡긴다)
const CN_PROVIDERS = new Set<string>(["zhipu", "hunyuan", "qianfan"]);
export const POLITICS = "politics-society";

// 모델마다 성공한 횟수와 실패 이유 (실행이 끝날 때 한 줄로 남긴다)
const outcomes = new Map<string, { ok: number; bad: Map<string, number> }>();
// 기록은 공개 저장소에 남으므로 계정 번호처럼 보이는 것은 가린다
const masked = (text: string) => text.replace(/\b(org|user|acct|proj|key|sk|gsk)[-_][\w-]+/gi, "$1_…").replace(/\b[0-9a-f]{16,}\b|\b\d{9,}\b/gi, "…").replace(/\S+@\S+/g, "…");
function note(model: string, error?: string) {
  const o = outcomes.get(model) ?? { ok: 0, bad: new Map<string, number>() };
  outcomes.set(model, o);
  if (error === undefined) return void o.ok++;
  const why = masked(error).replace(/\s+/g, " ").slice(0, 160);
  o.bad.set(why, (o.bad.get(why) ?? 0) + 1);
}
export function aiReport(): string {
  return [...outcomes].map(([m, o]) => `${m}: 성공 ${o.ok}${[...o.bad].slice(0, 3).map(([w, n]) => `, 실패 ${n} (${w})`).join("")}`).join(" | ") || "호출 없음";
}

// 설정된 순서대로 시도. 성공한 모델 이름과 응답, 그 앞에서 실패한 모델들의 오류를 돌려준다.
// untilMs: 이 시각(밀리초)이 지나면 더 시도하지 않는다 (기본: 지금부터 3분)
export async function callJson(
  system: string,
  user: string,
  untilMs?: number,
  opts: { cnOk?: boolean; best?: boolean; strict?: boolean } = {}, // best: 가장 정확한 모델(하루 20번)부터. strict: 예비 모델로 넘어가지 않는다 (Gemini만)
): Promise<{ model: string; text: string; skipped: string[] }> {
  const ctx: Ctx = { deadline: Math.min(untilMs ?? Infinity, Date.now() + CALL_BUDGET_MS) };
  const errors: string[] = [];
  for (const spec of [...(opts.best ? [BEST_MODEL] : []), ...AI_MODELS].filter((s) => hasKey(s.provider) && (!opts.strict || s.provider === "gemini") && (opts.cnOk || !CN_PROVIDERS.has(s.provider)))) {
    if ((resting.get(spec.model) ?? 0) > Date.now()) continue; // 한도에 걸려 쉬는 중
    if (remainingOf(ctx) < 10_000) {
      errors.push("시간 초과");
      break;
    }
    try {
      let text = await callModel(ctx, spec, system, user, spec !== BEST_MODEL);
      try {
        JSON.parse(text);
      } catch (e) {
        const cut = firstObject(text);
        try {
          JSON.parse(cut);
          text = cut;
        } catch {
          throw new AiError(`JSON 형식 오류 (${brokenWhy(text, e as SyntaxError)})`, true); // 형식이 깨진 응답이면 다음 모델로
        }
      }
      note(spec.model);
      return { model: spec.model, text, skipped: errors };
    } catch (e) {
      note(spec.model, e instanceof Error ? e.message : String(e));
      errors.push(masked(`${spec.model}: ${e instanceof Error ? e.message : String(e)}`));
    }
  }
  throw new Error(`모든 AI 모델 실패 — ${errors.join(" / ")}`);
}
