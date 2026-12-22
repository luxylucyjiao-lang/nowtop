// 사이트를 Cloudflare에 올릴 모양으로 정리한다. next build(out/) 다음에 실행:
//   npx tsx scripts/site.mts
// - 페이지마다 딸린 이동용 파일을 지운다 (보통의 링크를 쓰므로 필요 없다)
// - 상위 이슈(TOP_TOPICS)만 파일로 남기고, 나머지 이슈는 묶음 파일 하나(dist/pack.bin)로 모은다
// - 방금 순위에서 내려간 이슈는 dist/past/ 로 따로 모은다 (scripts/packs.mts past 가 R2에 올려 30일 보관)
// - 무료 한도(파일 20,000개)를 넘으면 멈춘다
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { LOCALES } from "../config/limits";
import { INDEXNOW_KEY } from "../lib/seo";
import { getAllSlugs, getPastSlugs, getTopSlugs } from "../lib/data";
import { buildPack } from "../lib/pack";

const OUT = "out";
const TOP_TOPICS = 200;
const MAX_FILES = 18_000; // 무료 한도 20,000개보다 조금 적게

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const slashed = (p: string) => p.replaceAll("\\", "/").slice(OUT.length);

const keep = new Set(["/robots.txt", `/${INDEXNOW_KEY}.txt`]);
const top = new Set(await getTopSlugs(TOP_TOPICS));
const now = new Set(await getAllSlugs());
const past = new Set((await getPastSlugs()).filter((s) => !now.has(s)));
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/past", { recursive: true });
const pastList: { key: string; file: string }[] = [];
const rest: { path: string; body: Uint8Array }[] = [];
for (const file of walk(OUT)) {
  const p = slashed(file);
  if (p.endsWith(".txt") && !keep.has(p)) rmSync(file);
  else if (p.endsWith(".html")) {
    const m = p.match(/^\/([a-z]{2})\/keyword\/(.+)\.html$/);
    if (!m) continue;
    const slug = decodeURIComponent(m[2]);
    if (top.has(slug)) continue;
    const path = `/${m[1]}/keyword/${slug}`;
    const body = gzipSync(readFileSync(file));
    if (past.has(slug)) {
      const name = createHash("sha1").update(path).digest("hex"); // 주소가 길면 파일 이름으로 못 쓴다
      writeFileSync(`dist/past/${name}`, body);
      pastList.push({ key: `past${path}`, file: `dist/past/${name}` });
    } else rest.push({ path, body });
    rmSync(file);
  }
}
for (const l of LOCALES) for (const p of [`${l}.html`, `${l}/country/us.html`, `${l}/404.html`]) if (statSync(join(OUT, p)).size < 2000) throw new Error(`페이지가 비어 있음: ${p}`);
const files = walk(OUT);
if (files.length > MAX_FILES) throw new Error(`파일이 너무 많음: ${files.length}개`);
const pack = buildPack(rest);
writeFileSync("dist/pack.bin", pack);
writeFileSync("dist/past.json", JSON.stringify(pastList));
console.log(`파일 ${files.length}개 (${(files.reduce((n, f) => n + statSync(f).size, 0) / 1e6).toFixed(0)}MB), 묶음 속 이슈 페이지 ${rest.length}개 (${(pack.length / 1e6).toFixed(1)}MB), 내려간 이슈 페이지 ${pastList.length}개`);
