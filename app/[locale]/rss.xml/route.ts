// /{언어}/rss.xml: 지금 세계 검색 순위 상위 30개 (네이버 서치어드바이저 등 RSS 제출용)
import { LOCALES } from "@/config/limits";
import { getGlobalRanking } from "@/lib/data";
import { DICT, SITE_NAME, hasLocale } from "@/lib/i18n";
import { SITE } from "@/lib/seo";

export const dynamic = "force-static";
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET(_req: Request, ctx: RouteContext<"/[locale]/rss.xml">) {
  const { locale } = await ctx.params;
  if (!hasLocale(locale)) return new Response("Not found", { status: 404 });
  const t = DICT[locale];
  const data = await getGlobalRanking(locale, 30);
  const date = new Date(data.computedAt ?? 0).toUTCString();
  const items = data.items.map((it) => {
    const url = `${SITE}/${locale}/keyword/${encodeURIComponent(it.slug)}`;
    const desc = [it.tagline, it.summary].filter(Boolean).join(" — ");
    return `<item><title>${esc(`${it.rank}. ${it.title}`)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${date}</pubDate>${desc ? `<description>${esc(desc)}</description>` : ""}</item>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${esc(`${SITE_NAME} — ${t.tagline}`)}</title><link>${SITE}/${locale}</link><description>${esc(t.tagline)}</description><language>${locale}</language><lastBuildDate>${date}</lastBuildDate>
${items.join("\n")}
</channel></rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}
