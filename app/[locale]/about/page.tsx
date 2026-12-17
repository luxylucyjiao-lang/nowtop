import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { REGIONS, sourcesFor } from "@/config/countries";
import { LOCALES } from "@/config/limits";
import { SOURCES, SOURCE_IDS, isSearch } from "@/config/sources";
import { TREND } from "@/lib/trendText";
import { ABOUT } from "@/lib/aboutText";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";
import { languages } from "@/lib/seo";

// 순위 안내: 어디서 모으는지, 점수를 어떻게 매기는지 (숫자는 설정 파일에서 그대로 가져와 실제 계산과 항상 같다)
const TEXT = ABOUT;

// 데이터·글꼴 출처와 라이선스 (이름은 고유명사라 번역하지 않음)
const LICENSES: { item: string; note: string; href?: string }[] = [
  { item: "Google Trends", note: "Google Trends (trends.google.com)", href: "https://trends.google.com/trending" },
  { item: "YouTube", note: "YouTube API Services · YouTube Terms of Service", href: "https://www.youtube.com/t/terms" },
  { item: "Wikipedia", note: "Wikimedia pageviews API · CC0", href: "https://wikitech.wikimedia.org/wiki/Data_Platform/Data_Lake/Traffic/Pageviews" },
  { item: "Baidu", note: "百度热搜 (top.baidu.com)", href: "https://top.baidu.com/" },
  { item: "Apple Music", note: "Apple Marketing Tools RSS · © Apple Inc.", href: "https://rss.marketingtools.apple.com/" },
  { item: "Noto Serif KR", note: "SIL Open Font License 1.1", href: "https://fonts.google.com/noto/specimen/Noto+Serif+KR" },
];

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  return {
    title: DICT[locale].rankingGuide,
    description: TEXT[locale].intro,
    alternates: { canonical: `/${locale}/about`, languages: languages((l) => `/${l}/about`) },
  };
}

const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mt-10 mb-3 font-serif text-[20px] font-bold">{children}</h2>
);

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale: l } = await params;
  if (!hasLocale(l)) notFound();
  const locale: Locale = l;
  const x = TEXT[locale];
  const sources = SOURCE_IDS.filter((id) => SOURCES[id].enabled);
  // 검색 순위 출처와 트렌드 콘텐츠 출처를 나눠 보여 준다 (가중치는 같은 묶음 안에서만 비교된다)
  const groups = [
    { label: TREND[locale].searchTab, ids: sources.filter((id) => isSearch(id)) },
    { label: TREND[locale].trendTab, ids: sources.filter((id) => !isSearch(id)) },
  ];
  return (
    <article className="px-5 pt-7 pb-6 text-[15px] leading-relaxed">
      <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{DICT[locale].rankingGuide}</h1>
      <p className="mt-4 text-muted">{x.intro}</p>

      <H2>{x.sourcesTitle}</H2>
      <table className="w-full text-[14px]">
        <thead>
          <tr className="border-b border-line text-left text-xs text-faint">
            {x.sourceCols.map((c) => (
              <th key={c} className="py-2 font-normal">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.label}>
            <tr>
              <th colSpan={3} className="pt-4 pb-1 text-left text-[13px] font-semibold">
                {g.label}
              </th>
            </tr>
            {g.ids.map((id) => (
              <tr key={id} className="border-b border-line">
                <td className="py-2">{SOURCES[id].name[locale]}</td>
                <td className="py-2 tabular-nums">{SOURCES[id].weight}</td>
                <td className="py-2">{x.upTo(SOURCES[id].worldTop)}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>

      <H2>{x.howTitle}</H2>
      <ol className="list-decimal space-y-2 pl-5 text-muted">
        {x.how.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>

      <H2>{x.markTitle}</H2>
      <dl className="space-y-3">
        {x.marks.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[14px] font-semibold">{k}</dt>
            <dd className="text-muted">{v}</dd>
          </div>
        ))}
      </dl>

      <H2>{x.timeTitle}</H2>
      <p className="text-muted">{x.time}</p>

      <H2>{x.regionsTitle(REGIONS.length)}</H2>
      <ul className="space-y-1 text-[14px]">
        {REGIONS.map((r) => (
          <li key={r.code} className="flex justify-between gap-4 border-b border-line py-1.5">
            <span>{r.name[locale]}</span>
            <span className="text-right text-faint">
              {sourcesFor(r.code)
                .map((s) => SOURCES[s].name[locale])
                .join(", ")}
            </span>
          </li>
        ))}
      </ul>

      <H2>{x.aiTitle}</H2>
      <p className="text-muted">{x.ai}</p>
      <H2>{x.licenseTitle}</H2>
      <table className="w-full text-[14px]">
        <thead>
          <tr className="border-b border-line text-left text-xs text-faint">
            {x.licenseCols.map((c) => (
              <th key={c} className="py-2 font-normal">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...LICENSES, { item: x.newsItem, note: x.newsRights }].map((r) => (
            <tr key={r.item} className="border-b border-line align-top">
              <td className="py-2 pr-4">{r.item}</td>
              <td className="py-2 text-muted">
                {"href" in r && r.href ? (
                  <a href={r.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-fg">
                    {r.note}
                  </a>
                ) : (
                  r.note
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
