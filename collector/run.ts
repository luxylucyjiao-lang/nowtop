// 수집기 실행 진입점.
//   npx tsx collector/run.ts                       전체 수집 + 종합 순위 계산
//   npx tsx collector/run.ts --dry                 DB 저장 없이 결과만 출력
//   npx tsx collector/run.ts --only=baidu --scopes=KR,US --force
//   npx tsx collector/run.ts --ai-only             수집 없이 AI 정리 + 종합 순위 계산
//   npx tsx collector/run.ts --no-ai               AI 정리 건너뜀
// 소스끼리는 동시에, 한 소스 안의 지역은 순서대로(간격 두고) 수집한다.
// 소스·지역 하나가 실패해도 나머지는 계속 저장된다.
import { appendFileSync } from "node:fs";
import { config } from "dotenv";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SOURCES, type SourceId } from "../config/sources";
import { sleep } from "./lib/http";
import { joinCjkSpaces, toSlug } from "./normalize";
import { mergeSameNameTopics, mergeSimilarTopics } from "./ai/merge";
import { detachStrayKeywords } from "./ai/verify";
import { cleanupNews, cleanupOldData } from "./cleanup";
import { fillTaglines } from "./ai/tagline";
import { translateTopics } from "./ai/translate";
import { processPendingKeywords } from "./ai/process";
import { aiReport } from "./ai/providers";
import { recheckOldTopics, type Recheck } from "./ai/recheck";
import { checkLabels } from "./ai/label";
import { fillPicks } from "./ai/newsPick";
import { promoteLiteTopics } from "./ai/promote";
import { assignSeries } from "./ai/series";
import type { Bundle } from "../lib/bundle";
import { markPages, readWeeks, updateWeekly } from "./weekly";
import { computeGlobalRanking, enableItemMemo } from "./ranking";
import { buildBundle, previousBundle, seedFromBundle, uploadBundle } from "./bundle";
import { saveDatabase, usesDbFile } from "./dbfile";
import { adminClient, dbFetch, finishRun, lastOkRunAt, saveList, startRun, usageReport, type RankedItem } from "./store";
import { baidu } from "./sources/baidu";
import { googleTrends } from "./sources/googleTrends";
import type { CollectedItem, SourceModule } from "./sources/types";
import { wikipedia } from "./sources/wikipedia";
import { youtube, youtubeMusic } from "./sources/youtube";
import { appleMusic } from "./sources/appleMusic";
import { finalizeSongs, organizeSongs } from "./songs";

config({ path: ".env.local", quiet: true });

const MODULES: SourceModule[] = [googleTrends, wikipedia, baidu, youtube, youtubeMusic, appleMusic];

const args = new Map(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"] as const;
  }),
);
const DRY = args.has("dry");
const FORCE = args.has("force");
const ONLY = args.get("only")?.split(",");
const SCOPES = args.get("scopes")?.split(",").map((s) => s.toUpperCase());
const NO_AI = args.has("no-ai");
const AI_ONLY = args.has("ai-only"); // 수집 없이 AI 정리 + 순위 계산만

// 정규화 → 중복 제거 → 순위 매기기 → 저장 개수 제한
function rank(sourceId: SourceId, items: CollectedItem[]): RankedItem[] {
  const seen = new Set<string>();
  const out: RankedItem[] = [];
  for (const it of items) {
    const text = joinCjkSpaces((it.text ?? it.rawTitle).trim());
    const slug = it.slug ?? toSlug(text);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push({
      rank: out.length + 1,
      slug,
      text,
      lang: it.lang ?? null,
      rawTitle: it.rawTitle,
      traffic: it.traffic ?? null,
      url: it.url ?? null,
      extra: it.extra ?? {},
      news: (it.news ?? []).slice(0, 5).map((n) => ({
        title: n.title,
        publisher: n.publisher ?? null,
        url: n.url,
        publishedAt: n.publishedAt ?? null,
      })),
    });
    if (out.length >= SOURCES[sourceId].keep) break;
  }
  return out;
}

type Result = { source: SourceId; scope: string; status: "ok" | "failed" | "skipped"; count: number; error?: string };

async function runScope(db: SupabaseClient | null, mod: SourceModule, scope: string): Promise<Result> {
  const base = { source: mod.id, scope };
  if (db && !FORCE) {
    const last = await lastOkRunAt(db, mod.id, scope);
    // 하루 단위 소스(위키백과)는 새 날짜 목록이 언제 나올지 몰라 3시간마다 확인한다
    // (이미 저장된 날짜면 '건너뜀'으로 끝나서 부담이 없음)
    const h = SOURCES[mod.id].intervalHours;
    const minGapMs = (h >= 24 ? 3 : h - 0.5) * 3600e3;
    if (last && Date.now() - last.getTime() < minGapMs) return { ...base, status: "skipped", count: 0 };
  }

  const runId = db ? await startRun(db, mod.id, scope) : 0;
  try {
    const list = await mod.collect(scope);
    const items = rank(mod.id, list.items);
    if (!items.length) throw new Error("수집 결과 0건");
    if (db) {
      await saveList(db, mod.id, scope, list.collectedAt ?? new Date(), runId, items);
      await finishRun(db, runId, "ok", items.length);
    } else {
      console.log(`\n[${mod.id} ${scope}] ${items.length}건`);
      for (const i of items.slice(0, 5)) console.log(`  ${i.rank}. ${i.text}  (${i.slug}, ${i.lang ?? "-"}, 뉴스 ${i.news.length})`);
    }
    return { ...base, status: "ok", count: items.length };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // 같은 날짜 목록이 이미 저장된 경우(위키백과)는 실패가 아니라 건너뜀
    const status = /duplicate key/i.test(msg) ? "skipped" : "failed";
    if (db) await finishRun(db, runId, status, 0, msg);
    return { ...base, status, count: 0, error: status === "failed" ? msg : undefined };
  }
}

async function runSource(db: SupabaseClient | null, mod: SourceModule): Promise<Result[]> {
  const results: Result[] = [];
  const scopes = mod.scopes().filter((s) => !SCOPES || SCOPES.includes(s));
  for (const [i, scope] of scopes.entries()) {
    if (i > 0 && mod.delayMs) await sleep(mod.delayMs);
    results.push(await runScope(db, mod, scope));
  }
  return results;
}

// 데이터베이스가 응답하는지 먼저 확인 (Supabase 무료 한도 초과로 막히면 접속이 멈추거나 402를 돌려준다).
// 막혀 있으면 수집·AI 호출 없이 조용히 끝낸다 → 실패 알림이 매시간 쌓이지 않고, 풀리면 저절로 다시 돈다
async function databaseReachable(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return true; // 설정 오류는 아래에서 원래대로 알린다
  for (let i = 0; i < 2; i++) {
    try {
      const res = await dbFetch(`${url}/rest/v1/collection_runs?select=id&limit=1`, {
        headers: { apikey: key, authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) return true;
      console.log(`데이터베이스 확인: HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
    } catch (e) {
      console.log(`데이터베이스 확인: ${e instanceof Error ? e.name : e}`);
    }
  }
  return false;
}

async function main() {
  if (!DRY && !(await databaseReachable())) {
    console.log("데이터베이스가 응답하지 않아 이번 수집을 건너뜁니다 (사이트는 마지막 화면을 계속 보여 줍니다)");
    return;
  }
  const db = DRY ? null : adminClient();
  // 지난 데이터 파일. 데이터베이스에 없는 목록이 들어 있으면(데이터베이스를 앞선 백업으로 되돌린 경우) 번호가 겹치므로 쓰지 않는다
  let prevBundle = db ? await previousBundle() : null;
  if (db && prevBundle) {
    const { data, error } = await db.from("snapshots").select("id").order("id", { ascending: false }).limit(1);
    if (error) throw new Error(`목록 번호 확인 실패: ${error.message}`);
    if (Math.max(...prevBundle.snaps.latest.map((s) => s.id)) > (data[0]?.id ?? 0)) {
      console.log("지난 데이터 파일이 데이터베이스보다 새것이라 쓰지 않음");
      prevBundle = null;
    }
  }
  const mods = AI_ONLY ? [] : MODULES.filter((m) => SOURCES[m.id].enabled && (!ONLY || ONLY.includes(m.id)));

  const settled = await Promise.allSettled(mods.map((m) => runSource(db, m)));
  const results = settled.flatMap((s, i) =>
    s.status === "fulfilled"
      ? s.value
      : [{ source: mods[i].id, scope: "*", status: "failed" as const, count: 0, error: String(s.reason) }],
  );

  // 수집이 끝났으니 이번 실행 동안 목록·항목은 한 번만 읽어 같이 쓴다 (Supabase 전송량 절약, collector/ranking.ts)
  enableItemMemo();
  // 지난 데이터 파일에 이미 있는 목록 항목·7일 기록은 다시 읽지 않는다 (collector/bundle.ts)
  if (prevBundle) seedFromBundle(prevBundle);

  console.log("\n=== 수집 결과 ===");
  for (const id of new Set(results.map((r) => r.source))) {
    const rs = results.filter((r) => r.source === id);
    const n = (st: string) => rs.filter((r) => r.status === st).length;
    console.log(`${id}: 성공 ${n("ok")} / 건너뜀 ${n("skipped")} / 실패 ${n("failed")} (항목 ${rs.reduce((a, r) => a + r.count, 0)}개)`);
    for (const r of rs.filter((r) => r.status === "failed")) console.log(`  ✗ ${r.scope}: ${r.error}`);
  }

  // 곡 차트 정리 (AI 없음): 애플 뮤직 곡은 곡 번호로 묶고 나라별 공식 표기를 저장, 같은 곡의 유튜브 음악 영상도 붙인다
  if (db) {
    try {
      const s = await organizeSongs(db);
      if (s.songs || s.linked) console.log(`\n곡 정리: 애플 뮤직 곡 ${s.songs}개, 유튜브 음악 영상 ${s.linked}개 연결`);
    } catch (e) {
      console.log(`\n곡 정리 실패: ${e instanceof Error ? e.message : e}`);
    }
  }

  // 옛 제목이 지금 상황과 안 맞는 검색어를 먼저 다시 정리한다 (잘못된 제목이 새 검색어보다 급하다)
  let rechecked: Recheck[] = prevBundle?.rechecked ?? [];
  if (db && !NO_AI && prevBundle) {
    try {
      const r = await recheckOldTopics(db, rechecked);
      rechecked = r.log;
      if (r.detached || r.returned) console.log(`::notice title=제목::옛 제목 다시 확인: 나라가 어긋난 것 ${r.detached}개, 돌아온 것 ${r.returned}개 → 다시 정리 ${r.done}개`);
    } catch (e) {
      console.log(`옛 제목 다시 확인 실패: ${e instanceof Error ? e.message : e}`);
    }
  }

  // AI 정리 (새 키워드 → 이슈 묶음·카테고리·번역·설명). 실패해도 순위 계산은 계속한다.
  if (db && !NO_AI) {
    try {
      const ai = await processPendingKeywords(db);
      console.log(`\nAI 정리: 완료 ${ai.done} / 실패 ${ai.failed}${ai.models ? ` (${ai.models})` : ""}`);
    } catch (e) {
      console.log(`\nAI 정리 실패: ${e instanceof Error ? e.message : e}`);
    }
    // 이름이 띄어쓰기·문장부호만 다른 이슈는 매번 확인 (후보가 있을 때만 AI 호출)
    try {
      const m = await mergeSameNameTopics(db);
      if (m.merged) console.log(`같은 이름 이슈 합치기: ${m.merged}개 합침${m.model ? ` (${m.model})` : ""}`);
    } catch (e) {
      console.log(`같은 이름 이슈 합치기 실패: ${e instanceof Error ? e.message : e}`);
    }
    // 비슷한 이슈 합치기는 AI 요청이 커서 3시간에 한 번만 (직접 AI만 돌릴 때는 항상)
    if (AI_ONLY || new Date().getUTCHours() % 3 === 0) {
      try {
        const m = await mergeSimilarTopics(db);
        console.log(`비슷한 이슈 합치기: ${m.merged}개 합침${m.model ? ` (${m.model})` : ""}`);
      } catch (e) {
        console.log(`비슷한 이슈 합치기 실패: ${e instanceof Error ? e.message : e}`);
      }
      // 순위에 보이는 이슈에 잘못 묶인 검색어 떼어 내기 (떼어 낸 것은 다음 수집 때 다시 분류)
      try {
        const v = await detachStrayKeywords(db);
        console.log(`잘못 묶인 검색어: ${v.detached}개 떼어 냄${v.model ? ` (${v.model})` : ""}`);
      } catch (e) {
        console.log(`잘못 묶인 검색어 확인 실패: ${e instanceof Error ? e.message : e}`);
      }
      // 영화·드라마·게임 이슈가 어느 시리즈의 한 편인지 (한 이슈에 한 번만 확인)
      try {
        const s = await assignSeries(db);
        if (s.checked) console.log(`시리즈 확인: ${s.checked}개 중 ${s.linked}개 연결${s.model ? ` (${s.model})` : ""}`);
      } catch (e) {
        console.log(`시리즈 확인 실패: ${e instanceof Error ? e.message : e}`);
      }
    }
  }

  // 구글 검색어에 붙은 제목이 검색어의 뜻과 같은지 한 번 더 확인 (순위를 계산하기 전에)
  if (db && !NO_AI) {
    try {
      const l = await checkLabels(db);
      const plain = new Set(l.plain.map((r) => r.id));
      rechecked = [...rechecked.filter((r) => !plain.has(r.id)), ...l.plain];
      if (l.checked || l.waiting) console.log(`::notice title=제목 확인::${l.checked}개 확인, ${l.fixed}개 고침, ${plain.size}개는 원래 검색어만 표시, ${l.waiting}개는 다음에`);
    } catch (e) {
      console.log(`::notice title=제목 확인::실패: ${e instanceof Error ? e.message : e}`);
    }
  }

  // 곡 이름을 원래 표기로 맞추고 (번역하지 않음), 갑자기 오른 곡에만 짧은 설명을 붙인다
  if (db) {
    try {
      const s = await finalizeSongs(db);
      if (s.names || s.notes) console.log(`곡 이름 맞춤 ${s.names}개, 곡 설명 ${s.notes}개`);
    } catch (e) {
      console.log(`곡 이름 맞추기 실패: ${e instanceof Error ? e.message : e}`);
    }
  }

  if (db && (AI_ONLY || results.some((r) => r.status === "ok"))) {
    try {
      console.log(`\n종합 순위 ${await computeGlobalRanking(db)}개 계산 완료`);
    } catch (e) {
      console.log(`\n종합 순위 계산 실패: ${e instanceof Error ? e.message : e}`);
    }
    // 가벼운 나라에서만 뜨다가 전 세계 목록에 오른 이슈에 이름·설명 만들기
    if (!NO_AI) {
      try {
        const p = await promoteLiteTopics(db);
        if (p.promoted) console.log(`가벼운 나라 이슈 설명: ${p.done}/${p.promoted}개${p.models ? ` (${p.models})` : ""}`);
      } catch (e) {
        console.log(`가벼운 나라 이슈 설명 실패: ${e instanceof Error ? e.message : e}`);
      }
    }
    // 순위에 보이는 이슈에 "왜 떴는지" 짧은 문구 붙이기 (최대 2분)
    if (!NO_AI) {
      try {
        const tg = await fillTaglines(db);
        if (tg.done) console.log(`짧은 문구: ${tg.done}개 이슈${tg.model ? ` (${tg.model})` : ""}`);
      } catch (e) {
        console.log(`짧은 문구 실패: ${e instanceof Error ? e.message : e}`);
      }
      // 순위에 보이는 이슈를 다른 화면 언어(일본어·중국어 등 7개)로 번역 (최대 4분)
      try {
        const tr = await translateTopics(db);
        if (tr.done) console.log(`번역: ${tr.done}개 이슈${tr.model ? ` (${tr.model})` : ""}`);
      } catch (e) {
        console.log(`번역 실패: ${e instanceof Error ? e.message : e}`);
      }
    }
  }

  // 지난주 정리 만들기 (월요일에 한 번, 며칠 동안 빠진 번역만 채운다). 기록을 줄이는 아래 정리보다 먼저
  if (db && !NO_AI) {
    try {
      const w = await updateWeekly(db);
      if (w) console.log(`::notice title=주간 정리::${w}`);
    } catch (e) {
      console.log(`::notice title=주간 정리::실패: ${e instanceof Error ? e.message : e}`);
    }
  }

  // 오래된 기록 정리 (실패해도 수집 결과에는 영향 없음)
  if (db && !AI_ONLY) {
    try {
      const c = await cleanupOldData(db);
      if (c.snapshots || c.rankings || c.runs)
        console.log(`오래된 기록 정리: 목록 ${c.snapshots}개, 종합 순위 ${c.rankings}회분, 수집 기록 ${c.runs}개`);
      if (c.youtubeItems || c.youtubeKeywords)
        console.log(`30일 지난 유튜브 정보 정리: 항목 ${c.youtubeItems}개, 검색어 ${c.youtubeKeywords}개`);
    } catch (e) {
      console.log(`오래된 기록 정리 실패: ${e instanceof Error ? e.message : e}`);
    }
  }

  // 화면용 데이터 파일을 R2에 올린다 (사이트는 데이터베이스 대신 이것을 읽는다, lib/bundle.ts). 이어서 GitHub Actions가 이 파일로 사이트를 만든다
  if (db && !DRY) {
    let bundle: Bundle | null = null;
    try {
      bundle = { ...(await buildBundle(db, prevBundle)), rechecked, picks: prevBundle?.picks };
    } catch (e) {
      console.log(`데이터 파일 만들기 실패: ${e instanceof Error ? e.message : e}`);
    }
    if (bundle) bundle.weekly = await readWeeks(db).catch((e) => {
      console.log(e instanceof Error ? e.message : e);
      return prevBundle?.weekly;
    });
    if (bundle?.weekly) await markPages(bundle.weekly, new Set(bundle.topics.map((t) => t.id)));
    // 제목에 검색어가 든 뉴스가 없는 검색어: 받아 둔 뉴스 중 이유가 되는 것을 고른다 (최대 2분)
    if (bundle && !NO_AI) {
      try {
        const p = await fillPicks(bundle, prevBundle?.picks ?? []);
        bundle.picks = p.picks;
        if (p.terms) console.log(`::notice title=뉴스 고르기::${p.terms}개 중 ${p.found}개에 뉴스를 붙임 (요청 ${p.asked}번)`);
      } catch (e) {
        console.log(`뉴스 고르기 실패: ${e instanceof Error ? e.message : e}`);
      }
    }
    // 7일 지난 뉴스 링크 지우기 (지금 목록에 있는 검색어의 것은 남긴다). 6시간마다 한 번이면 충분하다
    if (bundle && !AI_ONLY && new Date().getUTCHours() % 6 === 0) {
      try {
        console.log(`오래된 뉴스 링크 정리: ${await cleanupNews(db, new Set(bundle.keywords.map((k) => k.id)))}개`);
      } catch (e) {
        console.log(`뉴스 링크 정리 실패: ${e instanceof Error ? e.message : e}`);
      }
    }
    // 데이터베이스를 먼저 저장하고, 성공했을 때만 데이터 파일을 올린다
    // (반대로 하면 사이트에는 있는데 데이터베이스에는 없는 목록이 생기고, 다음 수집에서 번호가 겹친다)
    if (usesDbFile()) {
      if (results.length && results.every((r) => r.status === "failed")) throw new Error("모든 수집이 실패해 데이터베이스를 저장하지 않음");
      console.log(`::notice title=데이터베이스 저장::${await saveDatabase()}`);
    }
    if (bundle) {
      try {
        const t = Date.now();
        const up = await uploadBundle(bundle);
        // GitHub Actions의 다음 단계(사이트 만들기)에 새 데이터가 있다고 알린다 (.github/workflows/collect.yml)
        if (up && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "bundle=1\n");
        if (bundle.past?.length) console.log(`순위에서 내려간 이슈: ${bundle.past.length}개`);
        console.log(up ? `데이터 파일 올림: ${(up.bytes / 1024).toFixed(0)}KB (${((Date.now() - t) / 1000).toFixed(0)}초)` : "데이터 파일: R2 열쇠가 없어 건너뜀");
      } catch (e) {
        console.log(`데이터 파일 올리기 실패: ${e instanceof Error ? e.message : e}`);
      }
    }
  }

  // ::notice 는 GitHub Actions 실행 화면 위쪽에 요약으로 남는다 (비밀값은 들어 있지 않다)
  if (db) console.log(`::notice title=데이터베이스::${usageReport()}`);
  if (db && !NO_AI) console.log(`::notice title=AI::${aiReport()}`);

  // 전부 실패했을 때만 오류 종료 (GitHub Actions에서 알림)
  if (results.length && results.every((r) => r.status === "failed")) process.exitCode = 1;
}

main().catch((e) => {
  console.error("수집기 실행 오류:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
