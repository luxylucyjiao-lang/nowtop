// 묶음 파일(lib/pack.ts) 확인: npx tsx scripts/pack.test.mts
import assert from "node:assert/strict";
import { gunzipSync, gzipSync } from "node:zlib";
import { BUCKET_BYTES, bucketOf, buildPack, findInBucket, keyHash } from "../lib/pack";

const paths = ["en", "ko", "ja", "zh", "es", "pt", "id", "de", "fr"].flatMap((l) => Array.from({ length: 3000 }, (_, i) => `/${l}/keyword/${i % 3 ? `topic-${i}` : `이슈-${i}`}`));
const pack = buildPack(paths.map((p) => ({ path: p, body: gzipSync(p) })));
const read = (p: string) => {
  const h = keyHash(p);
  const at = bucketOf(h) * BUCKET_BYTES;
  const hit = findInBucket(pack.slice(at, at + BUCKET_BYTES).buffer, h);
  return hit && gunzipSync(pack.slice(hit.offset, hit.offset + hit.length)).toString();
};
for (const p of paths) assert.equal(read(p), p);
for (const p of ["/ko/keyword/없는-이슈", "/ko/keyword/", "/en/keyword/topic-99999"]) assert.equal(read(p), null);
console.log(`확인: ${paths.length}개 모두 찾음, 없는 주소는 없음으로 답함`);
