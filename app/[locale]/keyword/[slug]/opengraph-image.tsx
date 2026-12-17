// 이슈 페이지 공유 그림: 이슈 이름 + 왜 떴는지 짧은 문구(없으면 설명 앞부분) + 몇 개국에서 검색
import { getTopicDetail } from "@/lib/data";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";
import { OG_SIZE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Nowtop";

export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: l, slug } = await params;
  const locale: Locale = hasLocale(l) ? l : "en";
  const t = DICT[locale];
  let s = slug;
  try {
    s = decodeURIComponent(slug);
  } catch {}
  const d = await getTopicDetail(s, locale);
  if (!d) return ogImage(locale, t.tagline, null, t.footer.split(/[.。]/)[0]);
  return ogImage(locale, d.title, d.summary, d.countryCount ? `${t.searchedIn(d.countryCount)} · ${t.tagline}` : t.tagline);
}
