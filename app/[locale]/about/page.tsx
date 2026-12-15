import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { REGIONS, sourcesFor } from "@/config/countries";
import { LOCALES } from "@/config/limits";
import { SOURCES, SOURCE_IDS } from "@/config/sources";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";

// 순위 안내: 어디서 모으는지, 점수를 어떻게 매기는지 (숫자는 설정 파일에서 그대로 가져와 실제 계산과 항상 같다)
const TEXT = {
  ko: {
    intro:
      "Nowtop은 여러 나라의 공개된 인기 검색어·인기 영상 목록을 모아, 같은 이슈끼리 묶은 뒤 하나의 순위로 합칩니다. 각 출처가 공개한 원래 숫자(검색량, 조회수)는 쓰지 않고, 목록 안의 순위만 씁니다.",
    sourcesTitle: "모으는 곳",
    sourceCols: ["출처", "가중치", "반영하는 순위"],
    upTo: (n: number) => `${n}위까지`,
    howTitle: "점수 매기는 방법",
    how: [
      "나라별 목록 하나(예: 일본 유튜브)에서 1위는 1점이고, 아래로 갈수록 빠르게 줄어듭니다. 10위까지 보는 목록이면 2위 0.81점, 3위 0.64점, 5위 0.36점입니다. 각 나라의 1~2위 대형 이슈가 여러 나라 중간쯤에 늘 있는 키워드에 밀리지 않게 하려는 것입니다.",
      "여기에 출처 가중치를 곱합니다. 실제 검색을 가장 잘 보여주는 구글 트렌드가 가장 높습니다.",
      "나라마다 받을 수 있는 점수는 최대 1점으로 맞춥니다. 출처가 하나뿐인 중국과 셋인 나라가 똑같이 한 표씩입니다.",
      "모든 나라의 점수를 더한 값이 높은 순서대로 줄을 세웁니다. 그래서 여러 나라에서 함께 뜬 이슈가 위로 올라옵니다.",
      "이름이 달라도 같은 대상(예: 영화 제목과 그 예고편 영상)은 AI가 하나의 이슈로 묶습니다.",
    ],
    markTitle: "목록의 표시",
    marks: [
      ["▲2 · ▼1 · NEW", "직전 수집(약 1시간 30분 전)과 비교한 순위 변화"],
      ["미국 구글 트렌드 1위", "이 이슈가 가장 높이 오른 나라와 출처 (비슷하면 이용자가 많은 나라를 먼저)"],
      ["한때 2위", "이번에 순위에 머무는 동안 가장 높았던 종합 순위"],
      ["3시간 연속", "끊기지 않고 순위에 머문 시간"],
    ],
    timeTitle: "갱신 주기",
    time: "1시간 30분마다 새로 모읍니다. 위키백과는 하루 단위로 공개되어 하루 한 번 바뀝니다.",
    regionsTitle: (n: number) => `대상 지역 ${n}곳`,
    aiTitle: "AI 설명에 대해",
    ai: "이슈 이름, 설명, 짧은 문구는 AI가 검색어와 관련 뉴스 제목을 근거로 작성합니다. 틀린 내용이 있을 수 있으니 중요한 내용은 원문 뉴스로 확인해 주세요.",
  },
  en: {
    intro:
      "Nowtop collects public trending-search and trending-video lists from many countries, groups entries about the same subject into one topic, and merges them into a single ranking. It never uses the raw numbers (search volume, views), only the position in each list.",
    sourcesTitle: "Sources",
    sourceCols: ["Source", "Weight", "Positions counted"],
    upTo: (n: number) => `Top ${n}`,
    howTitle: "How the score works",
    how: [
      "In each list (for example YouTube in Japan), #1 gets 1 point and the score drops quickly below it: in a top-10 list, #2 gets 0.81, #3 0.64 and #5 0.36. This keeps a country's top story from being buried by keywords that sit mid-list everywhere.",
      "That is multiplied by the source weight. Google Trends, the closest signal to real searches, weighs the most.",
      "Each country can give at most 1 point, so China (one source) and countries with three sources count equally.",
      "Scores from every country are added up, so topics trending in many countries at once rise to the top.",
      "Entries with different names about the same subject (a film and its trailer video) are grouped into one topic by AI.",
    ],
    markTitle: "What the labels mean",
    marks: [
      ["▲2 · ▼1 · NEW", "Change since the previous collection (about 90 minutes earlier)"],
      ["#1 on Google Trends United States", "Where this topic ranks highest (larger markets first when close)"],
      ["Peaked at #2", "Its highest overall rank during this stay on the list"],
      ["3h on list", "How long it has stayed on the list without a break"],
    ],
    timeTitle: "Update cycle",
    time: "Lists are collected every 90 minutes. Wikipedia publishes daily, so it changes once a day.",
    regionsTitle: (n: number) => `${n} regions`,
    aiTitle: "About AI text",
    ai: "Topic names, summaries and short phrases are written by AI from the search terms and related news headlines. They may contain mistakes, so check the original news for anything important.",
  },
} as const;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  return {
    title: DICT[locale].rankingGuide,
    description: TEXT[locale].intro,
    alternates: { canonical: `/${locale}/about`, languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/about`])) },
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
        <tbody>
          {sources.map((id) => (
            <tr key={id} className="border-b border-line">
              <td className="py-2">{SOURCES[id].name[locale]}</td>
              <td className="py-2 tabular-nums">{SOURCES[id].weight}</td>
              <td className="py-2">{x.upTo(SOURCES[id].worldTop)}</td>
            </tr>
          ))}
        </tbody>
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
    </article>
  );
}
