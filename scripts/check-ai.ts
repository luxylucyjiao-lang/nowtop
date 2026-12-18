// AI 키 점검: 키 값은 출력하지 않고, 응답 여부와 사용 가능한 모델 이름만 확인한다.
// 실행: npx tsx scripts/check-ai.ts
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const gemini = process.env.GEMINI_API_KEY?.trim();
  const groq = process.env.GROQ_API_KEY?.trim();

  if (!gemini) console.log("FAIL GEMINI_API_KEY 비어 있음");
  else {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": gemini },
    });
    const body = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
    const names = (body.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name.replace("models/", ""));
    console.log(`${res.ok ? "OK  " : "FAIL"} Gemini (HTTP ${res.status}) 모델 ${names.length}개`);
    console.log("  " + names.join(", "));
  }

  if (!groq) console.log("FAIL GROQ_API_KEY 비어 있음");
  else {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${groq}` },
    });
    const body = (await res.json()) as { data?: { id: string; active?: boolean }[] };
    const ids = (body.data ?? []).filter((m) => m.active !== false).map((m) => m.id);
    console.log(`${res.ok ? "OK  " : "FAIL"} Groq (HTTP ${res.status}) 모델 ${ids.length}개`);
    console.log("  " + ids.join(", "));
  }

  // OpenAI 방식 서비스: 모델 목록만 받아 본다
  for (const [name, env, url] of [
    ["Mistral", "MISTRAL_API_KEY", "https://api.mistral.ai/v1/models"],
    ["SambaNova", "SAMBANOVA_API_KEY", "https://api.sambanova.ai/v1/models"],
    ["Zhipu", "ZHIPU_API_KEY", "https://open.bigmodel.cn/api/paas/v4/models"],
    ["Hunyuan", "HUNYUAN_API_KEY", "https://api.hunyuan.cloud.tencent.com/v1/models"],
    ["Qianfan", "QIANFAN_API_KEY", "https://qianfan.baidubce.com/v2/models"],
  ] as const) {
    const key = process.env[env]?.trim();
    if (!key) {
      console.log(`FAIL ${env} 비어 있음`);
      continue;
    }
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
    const body = (await res.json().catch(() => ({}))) as { data?: { id: string }[] };
    const ids = (body.data ?? []).map((m) => m.id);
    console.log(`${res.ok ? "OK  " : "FAIL"} ${name} (HTTP ${res.status}) 모델 ${ids.length}개`);
    console.log("  " + ids.join(", "));
  }
}

main().catch((e) => console.log("실행 오류 —", e instanceof Error ? e.message : e));
