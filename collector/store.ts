// DB 저장: 비밀 키(service_role)는 수집기에서만 사용한다.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SourceId } from "../config/sources";

export type RankedItem = {
  rank: number;
  slug: string;
  text: string;
  lang: string | null;
  rawTitle: string;
  traffic: string | null;
  url: string | null;
  extra: Record<string, unknown>;
  news: { title: string; publisher: string | null; url: string; publishedAt: string | null }[];
};

// 데이터베이스 사용량 재기 (무료 한도: 전송량 월 5GB). 압축을 푼 크기라 실제 청구되는 양보다 크게 나온다
const usage = { requests: 0, bytes: 0, by: new Map<string, { n: number; bytes: number }>() };
// 이 컴퓨터에서 켠 데이터베이스(collector/dbfile.ts)는 주소 앞부분이 없고 열쇠도 받지 않는다
export const dbFetch: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.startsWith("http://127.0.0.1:")) return fetch(input, init);
  const headers = new Headers(init?.headers);
  headers.delete("authorization");
  headers.delete("apikey");
  return fetch(url.replace("/rest/v1/", "/"), { ...init, headers });
};
const metered: typeof fetch = async (input, init) => {
  const res = await dbFetch(input, init);
  const size = (await res.clone().arrayBuffer()).byteLength;
  const table = new URL(input instanceof Request ? input.url : String(input)).pathname.split("/").pop() ?? "";
  const t = usage.by.get(table) ?? { n: 0, bytes: 0 };
  usage.by.set(table, { n: t.n + 1, bytes: t.bytes + size });
  usage.requests++;
  usage.bytes += size;
  return res;
};
export function usageReport(): string {
  const mb = (n: number) => `${(n / 1e6).toFixed(2)}MB`;
  const top = [...usage.by].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 6);
  return `데이터베이스 사용: 요청 ${usage.requests}번, 받은 양 ${mb(usage.bytes)} (${top.map(([k, v]) => `${k} ${v.n}번 ${mb(v.bytes)}`).join(", ")})`;
}

export function adminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않음");
  return createClient(url, key, { auth: { persistSession: false }, global: { fetch: metered } });
}

export async function startRun(db: SupabaseClient, sourceId: SourceId, scope: string | null): Promise<number> {
  const { data, error } = await db
    .from("collection_runs")
    .insert({ source_id: sourceId, scope })
    .select("id")
    .single();
  if (error) throw new Error(`수집 기록 생성 실패: ${error.message}`);
  return data.id;
}

export async function finishRun(
  db: SupabaseClient,
  runId: number,
  status: "ok" | "failed" | "skipped",
  itemCount: number,
  error?: string,
): Promise<void> {
  await db
    .from("collection_runs")
    .update({ status, item_count: itemCount, error: error?.slice(0, 2000) ?? null, finished_at: new Date().toISOString() })
    .eq("id", runId);
}

// 목록 1개를 DB 함수 하나로 저장 → 중간에 실패하면 전부 취소된다
export async function saveList(
  db: SupabaseClient,
  sourceId: SourceId,
  scope: string,
  collectedAt: Date,
  runId: number,
  items: RankedItem[],
): Promise<number> {
  const { data, error } = await db.rpc("ingest_snapshot", {
    p_source_id: sourceId,
    p_scope: scope,
    p_collected_at: collectedAt.toISOString(),
    p_run_id: runId,
    p_items: items,
  });
  if (error) throw new Error(`저장 실패: ${error.message}`);
  return data as number;
}

// 이 소스·지역의 가장 최근 성공 수집 시각
export async function lastOkRunAt(db: SupabaseClient, sourceId: SourceId, scope: string): Promise<Date | null> {
  const { data } = await db
    .from("collection_runs")
    .select("started_at")
    .eq("source_id", sourceId)
    .eq("scope", scope)
    .eq("status", "ok")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? new Date(data.started_at) : null;
}
