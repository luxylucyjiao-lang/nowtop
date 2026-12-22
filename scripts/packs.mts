// 이슈 묶음(dist/pack.bin)을 R2에 올리고, 오래된 묶음을 지운다.
//   npx tsx scripts/packs.mts upload <폴더>   → 올린 이름을 마지막 줄에 출력 (배포할 때 PACK 으로 준다)
//   npx tsx scripts/packs.mts prune <폴더>    → 최근 KEEP개만 남기고 삭제. 반드시 배포가 성공한 뒤에만 실행한다
//     (배포가 실패했는데 지우면, 지금 사이트가 쓰는 묶음이 사라질 수 있다)
import { readFileSync } from "node:fs";
import { AwsClient } from "aws4fetch";

const KEEP = 3;
const [cmd, folder] = process.argv.slice(2);
// 이 두 폴더 밖은 절대 건드리지 않는다 (같은 버킷에 사이트 데이터 파일도 있다)
if (!["packs", "packs-test"].includes(folder)) throw new Error("폴더는 packs 또는 packs-test");
const env = (k: string) => {
  const v = process.env[k]?.trim();
  if (!v) throw new Error(`${k} 없음`);
  return v;
};
const r2 = new AwsClient({ accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY"), service: "s3", region: "auto" });
const base = `https://${env("CLOUDFLARE_ACCOUNT_ID")}.r2.cloudflarestorage.com/nowtop-data`;

if (cmd === "upload") {
  const key = `${folder}/${new Date().toISOString().replace(/[:.]/g, "-")}.bin`;
  const res = await r2.fetch(`${base}/${key}`, { method: "PUT", body: readFileSync("dist/pack.bin"), headers: { "content-type": "application/octet-stream" }, signal: AbortSignal.timeout(300_000) });
  if (!res.ok) throw new Error(`묶음 올리기 실패: HTTP ${res.status}`);
  console.log(key);
} else if (cmd === "prune") {
  const res = await r2.fetch(`${base}?list-type=2&prefix=${encodeURIComponent(`${folder}/`)}`);
  if (!res.ok) throw new Error(`묶음 목록 읽기 실패: HTTP ${res.status}`);
  // 이름이 올린 시각이라 이름 순서 = 시간 순서
  const keys = [...(await res.text()).matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]).filter((k) => k.startsWith(`${folder}/`) && k.endsWith(".bin")).sort();
  const old = keys.slice(0, -KEEP);
  for (const k of old) {
    const d = await r2.fetch(`${base}/${k}`, { method: "DELETE" });
    if (!d.ok) throw new Error(`묶음 지우기 실패: HTTP ${d.status}`);
  }
  console.log(`묶음 ${keys.length}개 중 ${old.length}개 삭제`);
} else throw new Error("upload 또는 prune");
