// 곡 차트 정리 (AI 없음)
// 1) organizeSongs: 애플 뮤직 곡은 곡 고유 번호(키워드 주소 apple-music-<번호>)로 이미 한 곡이다.
//    곡마다 이슈(topic)를 만들고, 같은 곡의 유튜브 음악 영상(제목에 곡명과 아티스트가 모두 있는 것)을 그 이슈에 붙인다.
// 2) finalizeSongs: 곡 이슈의 이름을 나라별 공식 표기로 맞춘다 (번역하지 않는다).
//    화면 언어에 맞는 나라 차트의 표기 → 없으면 미국 → 없으면 가장 많은 나라의 표기.
//    애플 뮤직에 없는 유튜브 음악 곡은 AI가 영상 제목에서 뽑은 "아티스트 - 곡명"을 모든 언어에 그대로 쓴다.
//    설명은 차트에서 확인되는 사실(하루 만에 새로 진입·급상승, 여러 나라 차트)이 있을 때만 정해진 문장으로 붙인다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { getRegion } from "../config/countries";
import { LOCALES, type Locale } from "../config/limits";
import { MUSIC_CHARTS, isSearch } from "../config/sources";
import { mapLimit } from "./ai/evidence";
import { toSlug } from "./normalize";
import { latestShownItems, snapshotPairs, type LatestItem, type Snap } from "./ranking";

type Name = { song: string; artist: string };

// 화면 언어 → 공식 표기를 가져올 나라 차트 (앞쪽 우선)
const LOCALE_STORES: Record<Locale, string[]> = {
  en: ["US", "GB", "CA", "AU"],
  ko: ["KR"],
  ja: ["JP"],
  zh: ["CN", "TW", "HK", "SG"],
  es: ["MX", "ES", "AR"],
  pt: ["BR"],
  id: ["ID"],
  de: ["DE"],
  fr: ["FR"],
};
// 설명에 쓸 나라: 이용자가 많은 곳 먼저 (lib/data.ts MARKET_ORDER와 같은 순서)
const MARKET_ORDER = ["US", "IN", "CN", "JP", "BR", "ID", "DE", "GB", "MX", "FR", "RU", "KR", "TR", "IT", "ES", "PH", "VN", "TH", "CA", "PL", "AR", "AU", "NG", "ZA", "NL", "TW", "HK", "SG"];
const market = (c: string) => (MARKET_ORDER.indexOf(c) + 1 || 99);

const label = (n: Name) => `${n.song} — ${n.artist}`;
const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
// 아티스트 여러 명("A & B", "A, B", "A feat. B")이면 각각도 후보로
const artistParts = (a: string) => [a, ...a.split(/\s*(?:&|,|、|feat\.?|ft\.?|with|x|×)\s*/i)].map(norm).filter((s) => s.length >= 2);

function chartNames(rows: LatestItem[], snaps: Map<number, Snap>) {
  const songs = new Map<number, { names: Map<string, Name>; ranks: Map<string, number>; topic: number | null }>();
  for (const r of rows) {
    const s = snaps.get(r.snapshot_id);
    if (s?.source_id !== "apple-music") continue;
    const ex = r.extra as { song?: unknown; artist?: unknown };
    if (typeof ex.song !== "string" || typeof ex.artist !== "string") continue;
    const e = songs.get(r.keyword_id) ?? { names: new Map(), ranks: new Map(), topic: r.keywords?.topic_id ?? null };
    e.names.set(s.scope, { song: ex.song, artist: ex.artist });
    e.ranks.set(s.scope, r.rank);
    songs.set(r.keyword_id, e);
  }
  return songs;
}

// 미국 표기, 없으면 가장 많은 나라에서 쓰는 표기
function mainName(names: Map<string, Name>): Name {
  const us = names.get("US");
  if (us) return us;
  const count = new Map<string, { n: Name; c: number }>();
  for (const n of names.values()) {
    const k = label(n);
    count.set(k, { n, c: (count.get(k)?.c ?? 0) + 1 });
  }
  return [...count.values()].sort((a, b) => b.c - a.c)[0].n;
}

export async function organizeSongs(db: SupabaseClient): Promise<{ songs: number; linked: number }> {
  const { latest: snaps } = await snapshotPairs(db);
  const rows = await latestShownItems(db, snaps);
  const songs = chartNames(rows, snaps);

  // 1) 이슈가 없는 애플 뮤직 곡: 같은 이름("아티스트 곡명")의 이슈가 있으면 그것을, 없으면 새로 만든다
  const fresh = [...songs].filter(([, e]) => !e.topic);
  await mapLimit(fresh, 8, async ([keywordId, e]) => {
    const n = mainName(e.names);
    const slug = toSlug(`${n.artist} ${n.song}`);
    if (!slug) return;
    let { data: t } = await db.from("topics").select("id").eq("slug", slug).maybeSingle();
    if (!t) {
      const ins = await db.from("topics").insert({ slug, name: `${n.artist} - ${n.song}`, category: "music" }).select("id").single();
      if (ins.error) {
        // 동시에 같은 곡을 만든 경우: 다시 읽는다
        ({ data: t } = await db.from("topics").select("id").eq("slug", slug).maybeSingle());
      } else t = ins.data;
    }
    if (!t) return;
    e.topic = t.id;
    const { error } = await db.from("keywords").update({ topic_id: t.id, category: "music", ai_status: "done" }).eq("id", keywordId);
    if (error) throw new Error(`곡 저장 실패: ${error.message}`);
  });

  // 2) 유튜브 음악 영상 → 같은 곡의 애플 뮤직 이슈 (제목+채널에 곡명과 아티스트가 모두 들어 있을 때만)
  const candidates = [...songs.values()]
    .filter((e) => e.topic)
    .map((e) => ({
      topic: e.topic!,
      songs: [...new Set([...e.names.values()].map((n) => norm(n.song)))].filter((s) => s.length >= 3 || /[^\x00-\x7f]/.test(s) && s.length >= 2),
      artists: [...new Set([...e.names.values()].flatMap((n) => artistParts(n.artist)))],
    }));
  const videos = new Map<number, { text: string; topic: number | null }>();
  for (const r of rows) {
    if (snaps.get(r.snapshot_id)?.source_id !== "youtube-music") continue;
    const ch = typeof r.extra?.channel === "string" ? r.extra.channel : "";
    videos.set(r.keyword_id, { text: norm(`${r.raw_title} ${ch}`), topic: r.keywords?.topic_id ?? null });
  }
  const links: { id: number; topic: number; from: number | null }[] = [];
  for (const [id, v] of videos) {
    let best: { topic: number; len: number } | null = null;
    let tie = false;
    for (const c of candidates) {
      const song = c.songs.filter((s) => v.text.includes(s)).sort((a, b) => b.length - a.length)[0];
      if (!song || !c.artists.some((a) => v.text.includes(a))) continue;
      if (!best || song.length > best.len) {
        best = { topic: c.topic, len: song.length };
        tie = false;
      } else if (song.length === best.len && c.topic !== best.topic) tie = true;
    }
    if (best && !tie && v.topic !== best.topic) links.push({ id, topic: best.topic, from: v.topic });
  }
  // 이미 다른 이슈에 묶인 영상은 그 이슈가 음악일 때만 옮긴다 (영화 예고편 등 다른 이슈를 건드리지 않게)
  const fromIds = [...new Set(links.map((l) => l.from).filter((x): x is number => !!x))];
  const musicTopics = new Set<number>();
  for (let i = 0; i < fromIds.length; i += 200) {
    const { data } = await db.from("topics").select("id, category").in("id", fromIds.slice(i, i + 200));
    for (const t of data ?? []) if (t.category === "music") musicTopics.add(t.id);
  }
  const moves = links.filter((l) => !l.from || musicTopics.has(l.from));
  await mapLimit(moves, 8, async (l) => {
    const { error } = await db.from("keywords").update({ topic_id: l.topic, category: "music", ai_status: "done" }).eq("id", l.id);
    if (error) throw new Error(`영상 연결 실패: ${error.message}`);
  });
  return { songs: fresh.length, linked: moves.length };
}

// 설명 문장 (차트에서 확인되는 사실만)
type Note = { kind: "spread"; n: number } | { kind: "rose"; scope: string; d: number; r: number } | { kind: "new"; scope: string; r: number };
function noteText(note: Note, l: Locale): string {
  if (note.kind === "spread") {
    const n = note.n;
    return {
      ko: `${n}개 나라 애플 뮤직 차트에 올랐습니다.`,
      en: `On Apple Music charts in ${n} countries.`,
      ja: `${n}か国のApple Musicチャートに入っています。`,
      zh: `登上 ${n} 个国家的 Apple Music 排行榜。`,
      es: `En las listas de Apple Music de ${n} países.`,
      pt: `Nas paradas do Apple Music de ${n} países.`,
      id: `Masuk tangga lagu Apple Music di ${n} negara.`,
      de: `In den Apple-Music-Charts von ${n} Ländern.`,
      fr: `Dans les classements Apple Music de ${n} pays.`,
    }[l];
  }
  const c = getRegion(note.scope)?.name[l] ?? note.scope;
  if (note.kind === "rose") {
    const { d, r } = note;
    return {
      ko: `${c} 애플 뮤직 차트에서 하루 만에 ${d}계단 올라 ${r}위입니다.`,
      en: `Up ${d} places in a day to No. ${r} on Apple Music in ${c}.`,
      ja: `${c}のApple Musicチャートで1日で${d}位上がり、${r}位です。`,
      zh: `在${c} Apple Music 排行榜一天上升 ${d} 位，现居第 ${r} 位。`,
      es: `Sube ${d} puestos en un día hasta el n.º ${r} de Apple Music en ${c}.`,
      pt: `Sobe ${d} posições em um dia, para o ${r}º lugar no Apple Music em ${c}.`,
      id: `Naik ${d} peringkat dalam sehari ke posisi ${r} di Apple Music ${c}.`,
      de: `In einem Tag um ${d} Plätze auf Platz ${r} der Apple-Music-Charts in ${c}.`,
      fr: `Gagne ${d} places en un jour, n° ${r} sur Apple Music en ${c}.`,
    }[l];
  }
  const { r } = note;
  return {
    ko: `${c} 애플 뮤직 차트 ${r}위에 새로 올랐습니다.`,
    en: `New on Apple Music in ${c} at No. ${r}.`,
    ja: `${c}のApple Musicチャートに${r}位で新たに入りました。`,
    zh: `新进${c} Apple Music 排行榜第 ${r} 位。`,
    es: `Nueva en Apple Music en ${c}, en el n.º ${r}.`,
    pt: `Nova no Apple Music em ${c}, em ${r}º lugar.`,
    id: `Baru masuk Apple Music ${c} di posisi ${r}.`,
    de: `Neu in den Apple-Music-Charts in ${c} auf Platz ${r}.`,
    fr: `Nouvelle entrée sur Apple Music en ${c}, n° ${r}.`,
  }[l];
}

const SPREAD_MIN = 5; // 처음으로 이만큼 많은 나라 차트에 오르면
const RISE_MIN = 10; // 하루 만에 이만큼 오르면
const NEW_TOP = 10; // 하루 만에 이 순위 안에 새로 들어오면

function pickNote(now: Map<string, number>, before: Map<string, number> | undefined, prevScopes: Set<string>): Note | null {
  const prevCount = before?.size ?? 0;
  if (prevScopes.size && now.size >= SPREAD_MIN && prevCount < SPREAD_MIN) return { kind: "spread", n: now.size };
  const scopes = [...now.keys()].filter((s) => prevScopes.has(s)).sort((a, b) => market(a) - market(b));
  for (const s of scopes) {
    const r = now.get(s)!;
    const p = before?.get(s);
    if (p !== undefined && p - r >= RISE_MIN) return { kind: "rose", scope: s, d: p - r, r };
  }
  for (const s of scopes) {
    const r = now.get(s)!;
    const p = before?.get(s);
    if (r <= NEW_TOP && (p === undefined || p > NEW_TOP)) return { kind: "new", scope: s, r };
  }
  return null;
}

type LocRow = { topic_id: number; locale: string; title: string; summary: string | null; tagline: string | null };

export async function finalizeSongs(db: SupabaseClient): Promise<{ names: number; notes: number }> {
  const { latest: snaps, previousOwn } = await snapshotPairs(db);
  const rows = await latestShownItems(db, snaps);

  // 곡 이슈: 애플 뮤직에 있거나, 유튜브 음악 차트에만 있는 이슈. 검색 출처에도 뜬 이슈는 AI 설명을 그대로 둔다
  const byTopic = new Map<number, { apple: Map<string, Name>; ranks: Map<string, number>; music: boolean; search: boolean; other: boolean }>();
  for (const r of rows) {
    const t = r.keywords?.topic_id;
    const s = snaps.get(r.snapshot_id);
    if (!t || !s) continue;
    const e = byTopic.get(t) ?? { apple: new Map(), ranks: new Map(), music: false, search: false, other: false };
    if (s.source_id === "apple-music") {
      const ex = r.extra as { song?: unknown; artist?: unknown };
      if (typeof ex.song === "string" && typeof ex.artist === "string") e.apple.set(s.scope, { song: ex.song, artist: ex.artist });
      e.ranks.set(s.scope, Math.min(e.ranks.get(s.scope) ?? 99, r.rank));
    }
    if ((MUSIC_CHARTS as string[]).includes(s.source_id)) e.music = true;
    else if (isSearch(s.source_id)) e.search = true;
    else e.other = true;
    byTopic.set(t, e);
  }
  const songTopics = [...byTopic].filter(([, e]) => !e.search && (e.apple.size > 0 || (e.music && !e.other)));
  if (!songTopics.length) return { names: 0, notes: 0 };

  // 전날 애플 뮤직 차트 (설명용)
  const prevApple = new Map([...previousOwn].filter(([, s]) => s.source_id === "apple-music"));
  const prevScopes = new Set([...prevApple.values()].map((s) => s.scope));
  const before = new Map<number, Map<string, number>>();
  if (prevApple.size) {
    for (const r of await latestShownItems(db, prevApple)) {
      const t = r.keywords?.topic_id;
      if (!t) continue;
      const m = before.get(t) ?? new Map<string, number>();
      m.set(prevApple.get(r.snapshot_id)!.scope, r.rank);
      before.set(t, m);
    }
  }

  const ids = songTopics.map(([id]) => id);
  const names = new Map<number, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("topics").select("id, name").in("id", ids.slice(i, i + 200));
    for (const t of data ?? []) names.set(t.id, t.name);
  }
  const existing = new Map<string, LocRow>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db
      .from("topic_localizations")
      .select("topic_id, locale, title, summary, tagline")
      .in("topic_id", ids.slice(i, i + 100));
    if (error) throw new Error(`곡 이름 조회 실패: ${error.message}`);
    for (const r of (data ?? []) as LocRow[]) existing.set(`${r.topic_id}|${r.locale}`, r);
  }

  const upserts: (LocRow & { model: string })[] = [];
  let notes = 0;
  for (const [id, e] of songTopics) {
    const fallback = e.apple.size ? label(mainName(e.apple)) : (names.get(id) ?? "");
    if (!fallback) continue;
    const note = e.apple.size ? pickNote(e.ranks, before.get(id), prevScopes) : null;
    if (note) notes++;
    for (const l of LOCALES) {
      const store = LOCALE_STORES[l].find((c) => e.apple.has(c));
      const title = store ? label(e.apple.get(store)!) : fallback;
      const summary = note ? noteText(note, l) : null;
      const old = existing.get(`${id}|${l}`);
      if (old && old.title === title && old.summary === summary && old.tagline === "") continue;
      upserts.push({ topic_id: id, locale: l, title, summary, tagline: "", model: "chart" });
    }
  }
  for (let i = 0; i < upserts.length; i += 500) {
    const { error } = await db.from("topic_localizations").upsert(upserts.slice(i, i + 500), { onConflict: "topic_id,locale" });
    if (error) throw new Error(`곡 이름 저장 실패: ${error.message}`);
  }
  return { names: new Set(upserts.map((u) => u.topic_id)).size, notes };
}
