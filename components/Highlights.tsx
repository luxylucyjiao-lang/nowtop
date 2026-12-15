import Link from "next/link";
import type { RankItem } from "@/lib/data";
import { DICT, type Locale } from "@/lib/i18n";
import { RankChange, hoursOnList } from "./RankList";

const MAX = 5;
const RISING_TOP_RANK = 5;
const LONGEST_MIN_HOURS = 3; // 이보다 짧으면 "가장 오래 머문 것"을 보여주지 않음 (기록이 쌓이기 전)

function Box({
  heading,
  note,
  items,
  locale,
  right,
}: {
  heading: string;
  note: string;
  items: RankItem[];
  locale: Locale;
  right: (it: RankItem) => React.ReactNode;
}) {
  return (
    <section className="px-5 pt-10">
      <h2 className="font-serif text-[20px] font-bold">{heading}</h2>
      <p className="mt-1 text-xs text-faint">{note}</p>
      <ol className="mt-3">
        {items.map((it) => (
          <li key={it.slug} className="border-b border-line last:border-0">
            <Link
              href={`/${locale}/keyword/${encodeURIComponent(it.slug)}`}
              className="flex items-baseline justify-between gap-4 py-3 hover:underline hover:underline-offset-4"
            >
              <span className="font-serif text-[16px] font-bold leading-snug">{it.title}</span>
              <span className="shrink-0 text-xs tabular-nums text-faint">{right(it)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

// 첫 화면 아래: "새로 떠오른 것"(직전 갱신 이후 새로 진입), "가장 오래 머문 것"
export function Highlights({
  items,
  locale,
  asOf,
  firstScreen,
}: {
  items: RankItem[];
  locale: Locale;
  asOf: string | null;
  firstScreen: number;
}) {
  const t = DICT[locale];
  // 첫 화면에 이미 NEW로 보이는 것은 빼고, 그 아래에서 새로 들어온 것만.
  // 한 나라 목록 아래쪽의 소소한 화제는 빼고, 2개국 이상이거나 어느 목록에서든 5위 안에 든 것만
  const rising = items
    .filter((it) => it.change === "new" && it.rank > firstScreen)
    .filter((it) => it.countryCount >= 2 || (it.top?.rank ?? 99) <= RISING_TOP_RANK)
    .slice(0, MAX);
  const longest = items
    .filter((it) => it.change !== "new" && (hoursOnList(it, asOf) ?? 0) >= LONGEST_MIN_HOURS)
    .sort((a, b) => a.since!.localeCompare(b.since!) || a.rank - b.rank)
    .slice(0, MAX);
  if (!rising.length && !longest.length) return null;
  return (
    <div className="border-t border-line pb-4">
      {rising.length > 0 && (
        <Box
          heading={t.risingHeading}
          note={t.risingNote(firstScreen)}
          items={rising}
          locale={locale}
          right={(it) => (
            <span className="flex items-baseline gap-2">
              <RankChange item={it} locale={locale} />
              {locale === "ko" ? `${it.rank}위` : `#${it.rank}`}
            </span>
          )}
        />
      )}
      {longest.length > 0 && (
        <Box
          heading={t.longestHeading}
          note={t.longestNote}
          items={longest}
          locale={locale}
          right={(it) => `${t.onListFor(hoursOnList(it, asOf) ?? 0)} · ${locale === "ko" ? `${it.rank}위` : `#${it.rank}`}`}
        />
      )}
    </div>
  );
}
