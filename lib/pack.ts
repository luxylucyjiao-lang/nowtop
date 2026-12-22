// 상위가 아닌 이슈 페이지를 담는 묶음 파일 (Cloudflare R2). 만드는 쪽(scripts/site.mts)과 읽는 쪽(cloudflare/site/worker.ts)이 함께 쓴다.
// 페이지마다 따로 올리면 무료 쓰기 횟수를 넘기므로 한 파일에 모으고, 읽을 때는 필요한 부분만 받는다.
// 모양: [찾아보기 칸 BUCKETS개 × BUCKET_BYTES] [압축한 페이지들…]
// 칸 하나 = 16바이트씩: 주소 번호 두 개(8) + 시작 위치(4) + 길이(4). 길이 0이면 빈 자리
export const BUCKETS = 4096;
export const ENTRY = 16;
export const BUCKET_BYTES = 32 * ENTRY;

export function keyHash(path: string): [number, number] {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (const c of new TextEncoder().encode(path)) {
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x85ebca6b) >>> 0;
    b = (b ^ (b >>> 13)) >>> 0;
  }
  return [a, b];
}
export const bucketOf = (h: [number, number]) => h[0] % BUCKETS;

export function buildPack(pages: { path: string; body: Uint8Array }[]): Uint8Array {
  const head = BUCKETS * BUCKET_BYTES;
  const out = new Uint8Array(head + pages.reduce((n, p) => n + p.body.length, 0));
  const view = new DataView(out.buffer);
  const used = new Array<number>(BUCKETS).fill(0);
  const seen = new Set<string>();
  let at = head;
  for (const p of pages) {
    const h = keyHash(p.path);
    if (seen.has(h.join())) throw new Error(`묶음 주소 번호가 겹침: ${p.path}`);
    seen.add(h.join());
    const b = bucketOf(h);
    if (used[b] * ENTRY >= BUCKET_BYTES) throw new Error("묶음 찾아보기 칸이 가득 참 (BUCKETS를 늘려야 함)");
    const e = b * BUCKET_BYTES + used[b]++ * ENTRY;
    view.setUint32(e, h[0]);
    view.setUint32(e + 4, h[1]);
    view.setUint32(e + 8, at);
    view.setUint32(e + 12, p.body.length);
    out.set(p.body, at);
    at += p.body.length;
  }
  return out;
}

export function findInBucket(bucket: ArrayBuffer, h: [number, number]): { offset: number; length: number } | null {
  const v = new DataView(bucket);
  for (let i = 0; i + ENTRY <= bucket.byteLength; i += ENTRY) {
    const length = v.getUint32(i + 12);
    if (!length) return null;
    if (v.getUint32(i) === h[0] && v.getUint32(i + 4) === h[1]) return { offset: v.getUint32(i + 8), length };
  }
  return null;
}
