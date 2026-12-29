import type { Metadata } from "next";
import Link from "@/components/Link";
import { ListMark } from "@/components/BackNav";
import { Chips } from "@/components/Chips";
import { RegionNav } from "@/components/RegionNav";
import { categoryName } from "@/components/RankList";
import { getWeeks, type WeekView, type WeekViewItem, type WeekViewTopic } from "@/lib/data";
import { DICT, type Locale } from "@/lib/i18n";
import { languages } from "@/lib/seo";
import { TREND, worldKindTabs } from "@/lib/trendText";
import { WEEKLY, weekRange } from "@/lib/weeklyText";

// 아직 만든 주가 없을 때도 페이지가 하나는 있어야 사이트가 만들어진다 (output: export)
export const FIRST_WEEK = "2026-12-21";

export async function weeklyMeta(locale: Locale, week?: string): Promise<Metadata> {
  const weeks = await getWeeks(locale);
  const w = week ? weeks.find((x) => x.week === week) : weeks[0];
  const path = (l: string) => `/${l}/weekly${week ? `/${week}` : ""}`;
  const x = WEEKLY[locale];
  if (!w) return { title: x.tab, robots: { index: false } };
  const range = weekRange(w.week, locale);
  return {
    title: x.title(range),
    description: x.meta(range, w.issues.slice(0, 5).map((i) => i.title)),
    alternates: { canonical: path(locale), languages: languages(path) },
  };
}

function Name({ t, locale, className }: { t: WeekViewTopic; locale: Locale; className?: string }) {
  if (!t.slug) return <span className={className}>{t.title}</span>;
  return (
    <Link href={`/${locale}/keyword/${encodeURIComponent(t.slug)}`} className={`${className ?? ""} hover:underline hover:underline-offset-4`}>
      {t.title}
    </Link>
  );
}

function Rows({ items, locale, withCategory }: { items: WeekViewItem[]; locale: Locale; withCategory: boolean }) {
  const x = WEEKLY[locale];
  return (
    <ol>
      {items.map((it, i) => (
        <li key={it.id} className="border-b border-line px-5 py-3.5 last:border-0">
          <div className="mb-0.5 text-[13px] tabular-nums text-faint">{i + 1}</div>
          <h3 className="font-serif text-[19px] font-bold leading-snug">
            <Name t={it} locale={locale} />
            {it.tagline && <span className="ml-2 align-[1px] font-sans text-[14px] font-normal text-muted">{it.tagline}</span>}
          </h3>
          {it.under.length > 0 && (
            <p className="mt-0.5 text-[13px] text-faint">
              {x.under}:{" "}
              {it.under.map((u, k) => (
                <span key={u.id}>
                  {k > 0 && " · "}
                  <Name t={u} locale={locale} />
                </span>
              ))}
            </p>
          )}
          <p className="mt-1 text-xs text-faint">
            {[x.peak(DICT[locale].countriesN(it.countries)), x.hours(it.hours), withCategory ? categoryName(it.category, locale) : null].filter(Boolean).join(" · ")}
          </p>
        </li>
      ))}
    </ol>
  );
}

export async function WeeklyView({ locale, week }: { locale: Locale; week?: string }) {
  const x = WEEKLY[locale];
  const weeks = await getWeeks(locale);
  const w: WeekView | undefined = week ? weeks.find((v) => v.week === week) : weeks[0];
  const others = weeks.filter((v) => v !== w);
  return (
    <>
      <RegionNav locale={locale} active="world" />
      <Chips chips={worldKindTabs(locale)} active="weekly" label={TREND[locale].nav} />
      <section className="px-5 pt-3 pb-1">
        <ListMark label={x.tab} />
        <h1 className="font-serif text-[28px] leading-[1.3] font-bold">
          {x.heading[0]}
          <br />
          {x.heading[1]}
        </h1>
        <p className="mt-2 text-xs text-faint">{w ? weekRange(w.week, locale) : x.empty}</p>
      </section>
      {w && (
        <>
          <Rows items={w.issues} locale={locale} withCategory />
          {w.sports.length > 0 && (
            <section className="mt-8">
              <h2 className="px-5 font-serif text-[20px] font-bold">{x.sports}</h2>
              <Rows items={w.sports} locale={locale} withCategory={false} />
            </section>
          )}
          <p className="mt-6 px-5 text-xs leading-relaxed text-faint">{x.note}</p>
        </>
      )}
      {others.length > 0 && (
        <section className="mt-8 px-5">
          <h2 className="mb-2 font-serif text-[20px] font-bold">{x.weeks}</h2>
          <ul>
            {others.map((v) => (
              <li key={v.week} className="border-b border-line last:border-0">
                <Link href={`/${locale}/weekly/${v.week}`} className="block py-2.5 text-[14px] hover:underline hover:underline-offset-4">
                  {weekRange(v.week, locale)}
                  <span className="ml-2 text-[13px] text-faint">{v.issues[0]?.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
