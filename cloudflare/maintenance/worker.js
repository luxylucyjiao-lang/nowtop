// 점검 안내 화면 (Cloudflare Worker). 2026-12-22 Vercel이 무료 한도 초과로 사이트를 정지시켜(402) 대신 띄운다.
// 검색엔진에는 503 + Retry-After 로 "잠시 멈춤"이라고 알린다. 2026-12-24 새 사이트를 연결한 뒤로는 www 주소를 넘기는 일만 한다.
// 다시 점검 화면을 띄우려면 Cloudflare에서 nowtop.day/* 연결을 nowtop-site 에서 nowtop-maintenance 로 바꾼다.
// 배포: npx wrangler deploy -c cloudflare/maintenance/wrangler.jsonc
const LOCALES = ["en", "ko", "ja", "zh", "es", "pt", "id", "de", "fr"];
const TEXT = {
  ko: ["잠시 점검 중입니다", "더 안정적으로 보여 드리려고 사이트를 옮기고 있습니다.", "2027년 1월 초에 다시 열 예정입니다."],
  en: ["We’ll be back soon", "Nowtop is moving to a more reliable home.", "We plan to reopen in early January 2027."],
  ja: ["ただいまメンテナンス中です", "より安定してご覧いただけるよう、サイトを移転しています。", "2027年1月上旬に再開する予定です。"],
  zh: ["网站维护中", "为了提供更稳定的服务，我们正在迁移网站。", "预计于 2027 年 1 月初恢复访问。"],
  es: ["Volvemos pronto", "Estamos trasladando Nowtop a un lugar más estable.", "Prevemos reabrir a principios de enero de 2027."],
  pt: ["Voltamos em breve", "Estamos levando o Nowtop para um lugar mais estável.", "Prevemos reabrir no início de janeiro de 2027."],
  id: ["Kami segera kembali", "Nowtop sedang dipindahkan ke tempat yang lebih stabil.", "Kami berencana buka kembali pada awal Januari 2027."],
  de: ["Wir sind bald zurück", "Nowtop zieht gerade auf eine stabilere Plattform um.", "Wir wollen Anfang Januar 2027 wieder öffnen."],
  fr: ["Nous revenons bientôt", "Nowtop déménage vers un hébergement plus stable.", "Réouverture prévue début janvier 2027."],
};
// 검색엔진 소유 확인이 풀리지 않게 그대로 둔다 (원본: lib/seo.ts, public/)
const FILES = {
  "/googleb2082191c2afe686.html": ["text/html", "google-site-verification: googleb2082191c2afe686.html"],
  "/naverb968ea5ae6b7a7606962e3dac0b65377.html": ["text/html", "naver-site-verification: naverb968ea5ae6b7a7606962e3dac0b65377.html"],
  "/6f3c2a9e8b1d4f7a9c0e5b2d8a4f1c6e.txt": ["text/plain", "6f3c2a9e8b1d4f7a9c0e5b2d8a4f1c6e"],
  // robots.txt 가 오류면 검색엔진이 사이트 전체를 막힌 것으로 보므로 정상으로 답한다
  "/robots.txt": ["text/plain", "User-Agent: *\nAllow: /\nDisallow: /*/country/*/*/\n\nSitemap: https://nowtop.day/sitemap.xml\n\n#DaumWebMasterTool:75483d71c8b6b67422cd432c68637a607a40124cd9455825a3f4fa6b482c09f7:NL+/hHI9BCi+CkEzk7qTug==\n"],
  "/icon.svg": [
    "image/svg+xml",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#1f1b16"/><text x="32" y="46" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="42" font-weight="700" fill="#f6f1e6">N</text></svg>`,
  ],
};
const META = `<meta name="yandex-verification" content="06c68b0ddbeb0957"><meta name="naver-site-verification" content="9d5c52f6ee35a27f5cebdede7941bd10d03ea791">`;

// 주소의 언어 → 전에 고른 언어(쿠키) → 브라우저 언어 → 영어
function pickLocale(req, path) {
  const ok = (l) => LOCALES.includes(l);
  const first = path.split("/")[1];
  if (ok(first)) return first;
  const saved = (req.headers.get("cookie") ?? "").match(/(?:^|;\s*)nowtop-locale=(\w+)/)?.[1];
  if (ok(saved)) return saved;
  for (const part of (req.headers.get("accept-language") ?? "").split(",")) {
    const base = part.split(";")[0].trim().toLowerCase().split("-")[0];
    if (ok(base)) return base;
  }
  return "en";
}

function page(l) {
  const [title, why, when] = TEXT[l];
  return `<!doctype html>
<html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} — Nowtop</title><link rel="icon" href="/icon.svg" type="image/svg+xml">${META}
<style>:root{--bg:#f6f1e6;--fg:#1f1b16;--muted:#6b6258}@media(prefers-color-scheme:dark){:root{--bg:#1c1a16;--fg:#ece5d8;--muted:#aba292}}
body{margin:0;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;word-break:keep-all}
main{max-width:640px;margin:0 auto;padding:28px 20px}b{font:700 26px Georgia,serif}h1{font:700 30px/1.35 Georgia,"Noto Serif KR",serif;margin:88px 0 18px}p{margin:0 0 6px;font-size:17px;line-height:1.7;color:var(--muted)}</style></head>
<body><main><b>Nowtop</b><h1>${title}</h1><p>${why}</p><p>${when}</p></main></body></html>`;
}

export default {
  async fetch(req) {
    const url = new URL(req.url);
    const file = FILES[url.pathname];
    if (file) return new Response(file[1], { headers: { "content-type": `${file[0]}; charset=utf-8`, "cache-control": "public, max-age=300" } });
    // 새 사이트가 열려 있는 동안 www 주소는 nowtop.day 로 넘긴다 (같은 화면이 두 주소로 보이지 않게)
    if (url.hostname === "www.nowtop.day") return Response.redirect(`https://nowtop.day${url.pathname}${url.search}`, 301);
    return new Response(page(pickLocale(req, url.pathname)), {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8", "retry-after": "86400", "cache-control": "no-store" },
    });
  },
};
