import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FIRST_WEEK, WeeklyView, weeklyMeta } from "@/components/WeeklyView";
import { getWeeks } from "@/lib/data";
import { hasLocale } from "@/lib/i18n";

export async function generateStaticParams() {
  const weeks = await getWeeks("en");
  return (weeks.length ? weeks.map((w) => w.week) : [FIRST_WEEK]).map((week) => ({ week }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/weekly/[week]">): Promise<Metadata> {
  const { locale, week } = await params;
  return hasLocale(locale) ? weeklyMeta(locale, week) : {};
}

export default async function WeekPage({ params }: PageProps<"/[locale]/weekly/[week]">) {
  const { locale, week } = await params;
  if (!hasLocale(locale)) notFound();
  return <WeeklyView locale={locale} week={week} />;
}
