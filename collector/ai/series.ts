// 시리즈 찾기: 지금 화면에 보이는 영화·드라마·게임 이슈가 어느 시리즈의 한 편인지 AI가 한 번씩 확인한다.
// 예) "Avengers: Doomsday", "Avengers: Secret Wars" → 시리즈 "Avengers"
// 바로 위 시리즈 하나까지만 (마블 전체 같은 큰 묶음은 쓰지 않는다). 사람·사건·경기·노래에는 시리즈를 두지 않는다.
// 시리즈 이슈는 이름(영어·한국어)만 만든다. 설명은 없고, 화면에는 "지금 뜬 것: 하위 항목들"이 나온다.
// 순위에서 실제로 묶이는 것은 하위 항목이 2개 이상 함께 떴을 때뿐이다 (collector/ranking.ts rollUpSeries)
import type { SupabaseClient } from "@supabase/supabase-js";
import { toSlug } from "../normalize";
import { latestShownItems, latestSnapshots } from "../ranking";
import { callJson } from "./providers";

const MAX_PER_RUN = 60;
const CATEGORIES = ["entertainment", "games"];

const SYSTEM = `You link entries of creative franchises on a trending-topics website. You get topics (id, English name, category, summary).
For each topic return {"id", "series": the English name of the film, TV, game or book SERIES that this topic is one entry of, or null, "ko": that series' name as Korean media write it}.
Rules:
- Only creative franchises: films, TV shows, video games, books, comics. The topic itself must be one WORK (a film, a season, a game, a book) of that series.
- People get null, including actors, characters (e.g. "Magneto"), contestants and pageant winners. Sports, matches, events, contests and pageants (e.g. "Miss Earth 2026"), songs, companies and products also get null.
- Use the DIRECT series only, the shortest common name: "Avengers: Doomsday" → "Avengers" (not "Marvel Cinematic Universe"); "The Lord of the Rings: The Hunt for Gollum" → "The Lord of the Rings"; "Dune: Part Three" → "Dune"; "Narnia: The Magician's Nephew" → "The Chronicles of Narnia"; "Grand Theft Auto VI" → "Grand Theft Auto".
- A standalone work with no other entries, or a topic that already IS the series name, gets null.
- A trailer, release, cast or review of an entry belongs to that entry's series.
- When unsure, return null.
Return JSON {"items":[...]} with one object per input id.`;

type T = { id: number; slug: string; name: string; category: string | null; topic_localizations: { locale: string; title: string; summary: string | null }[] | null };
type Named = { name: string; topic_localizations?: { locale: string; title: string }[] | null };

const flat = (s: string) => s.normalize("NFKC").toLowerCase().replace(/^\s*\.(?=\p{L})/u, "dot ").replace(/\([^)]*\)/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^the /, "");
const namesOf = (t: Named) => [t.name, ...(t.topic_localizations ?? []).filter((l) => l.locale === "en" || l.locale === "ko").map((l) => l.title)].map(flat).filter(Boolean);
// 이슈 제목(영어·한국어)에 시리즈 이름이 들어 있을 때만 그 시리즈의 한 편으로 본다.
// AI는 규칙을 줘도 출연 배우·작가·방송사를 시리즈에 넣는다 (2026-12-25: 연결 48개 중 15개). 검색어는 보지 않는다: 이슈와 다른 이름이 섞여 있다
export function inSeries(topic: Named, series: Named): boolean {
  const mine = namesOf(topic);
  return namesOf(series).some((s) => mine.some((m) => ` ${m} `.includes(` ${s} `) || (/\p{Script=Hangul}/u.test(s) && s.length > 1 && m.includes(s))));
}

// 규칙에 맞지 않는 기존 연결을 끊는다 (한 번 확인한 이슈라 AI에게 다시 묻지 않는다)
export async function dropWrongLinks(db: SupabaseClient): Promise<number> {
  type L = Named & { id: number; category: string | null; parent_id: number };
  const kids: L[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("topics").select("id, name, category, parent_id, topic_localizations(locale, title)").not("parent_id", "is", null).order("id").range(from, from + 999);
    if (error) throw new Error(`시리즈 연결 조회 실패: ${error.message}`);
    kids.push(...((data ?? []) as unknown as L[]));
    if (!data || data.length < 1000) break;
  }
  const parents = new Map<number, L>();
  const ids = [...new Set(kids.map((k) => k.parent_id))];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("topics").select("id, name, category, parent_id, topic_localizations(locale, title)").in("id", ids.slice(i, i + 200));
    if (error) throw new Error(`시리즈 조회 실패: ${error.message}`);
    for (const p of (data ?? []) as unknown as L[]) parents.set(p.id, p);
  }
  const wrong = kids.filter((k) => {
    const p = parents.get(k.parent_id);
    return p && !(CATEGORIES.includes(p.category ?? "") && inSeries(k, p));
  });
  for (let i = 0; i < wrong.length; i += 200) {
    const { error } = await db.from("topics").update({ parent_id: null, series_checked: true }).in("id", wrong.slice(i, i + 200).map((k) => k.id));
    if (error) throw new Error(`시리즈 연결 끊기 실패: ${error.message}`);
  }
  for (const k of wrong) console.log(`  시리즈 연결 끊음: ${k.name} ✕ ${parents.get(k.parent_id)!.name}`);
  return wrong.length;
}

export async function assignSeries(db: SupabaseClient): Promise<{ checked: number; linked: number; model?: string }> {
  await dropWrongLinks(db);
  const snaps = await latestSnapshots(db);
  const rows = await latestShownItems(db, snaps);
  const ids = [...new Set(rows.map((r) => r.keywords?.topic_id).filter((x): x is number => !!x))];
  const todo: T[] = [];
  const parents = new Set<number>(); // 이미 시리즈인 이슈 (다른 이슈의 상위)
  for (let i = 0; i < ids.length && todo.length < MAX_PER_RUN; i += 200) {
    const part = ids.slice(i, i + 200);
    const { data, error } = await db
      .from("topics")
      .select("id, slug, name, category, topic_localizations(locale, title, summary)")
      .in("id", part)
      .in("category", CATEGORIES)
      .eq("series_checked", false)
      .is("parent_id", null);
    if (error) throw new Error(`시리즈 대상 조회 실패: ${error.message}`);
    const { data: kids } = await db.from("topics").select("parent_id").in("parent_id", part);
    for (const k of kids ?? []) parents.add(k.parent_id);
    for (const t of (data ?? []) as T[]) if (!parents.has(t.id) && todo.length < MAX_PER_RUN) todo.push(t);
  }
  if (!todo.length) return { checked: 0, linked: 0 };

  const input = todo.map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    summary: (t.topic_localizations ?? []).find((l) => l.locale === "en")?.summary ?? "",
  }));
  const { model, text } = await callJson(SYSTEM, JSON.stringify({ topics: input }));
  let parsed: { items?: { id?: unknown; series?: unknown; ko?: unknown }[] } = {};
  try {
    parsed = JSON.parse(text);
  } catch {
    return { checked: 0, linked: 0, model };
  }
  const byId = new Map(todo.map((t) => [t.id, t]));
  let linked = 0;
  const answered: number[] = [];
  for (const it of parsed.items ?? []) {
    const t = byId.get(Number(it.id));
    if (!t) continue;
    answered.push(t.id);
    const series = typeof it.series === "string" ? it.series.replace(/\s+/g, " ").trim().slice(0, 120) : "";
    const slug = toSlug(series);
    if (!series || !slug || slug === t.slug) continue;
    // 같은 이름의 이슈가 있으면 그것을 시리즈로 (단, 그것이 다른 시리즈의 하위면 쓰지 않는다)
    const { data: found } = await db.from("topics").select("id, name, category, parent_id, topic_localizations(locale, title)").eq("slug", slug).maybeSingle();
    let parentId: number | null = null;
    // 제목에 시리즈 이름이 없거나, 이름만 같은 다른 것(영화·게임이 아닌 이슈)이면 잇지 않는다
    if (!inSeries(t, found ?? { name: series, topic_localizations: typeof it.ko === "string" ? [{ locale: "ko", title: it.ko }] : [] })) continue;
    if (found && !CATEGORIES.includes(found.category ?? "")) continue;
    if (found) parentId = found.parent_id ? null : found.id;
    else {
      const { data: made, error } = await db
        .from("topics")
        .insert({ slug, name: series, category: t.category, series_checked: true })
        .select("id")
        .single();
      if (error) continue;
      parentId = made.id;
    }
    if (!parentId || parentId === t.id) continue;
    const ko = typeof it.ko === "string" && it.ko.trim() ? it.ko.trim().slice(0, 120) : series;
    // 시리즈 이름 (설명 없음). 짧은 문구는 tagline null 로 두어 문구 단계(tagline.ts)가 하위 항목 이름을 근거로 만들고
    // (예: "마블 영화 시리즈"), 다른 언어 이름·문구는 그다음 번역 단계가 채운다
    await db.from("topic_localizations").upsert(
      [
        { topic_id: parentId, locale: "en", title: series, summary: null, tagline: null, model },
        { topic_id: parentId, locale: "ko", title: ko, summary: null, tagline: null, model },
      ],
      { onConflict: "topic_id,locale", ignoreDuplicates: true },
    );
    const { error } = await db.from("topics").update({ parent_id: parentId, series_checked: true }).eq("id", t.id);
    if (!error) {
      linked++;
      console.log(`  시리즈: ${t.name} → ${series}`);
    }
  }
  if (answered.length) await db.from("topics").update({ series_checked: true }).in("id", answered).is("parent_id", null);
  return { checked: answered.length, linked, model };
}
