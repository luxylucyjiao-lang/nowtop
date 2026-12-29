import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WeeklyView, weeklyMeta } from "@/components/WeeklyView";
import { hasLocale } from "@/lib/i18n";

// 가장 최근 주의 정리 + 지난 주 목록
export async function generateMetadata({ params }: PageProps<"/[locale]/weekly">): Promise<Metadata> {
  const { locale } = await params;
  return hasLocale(locale) ? weeklyMeta(locale) : {};
}

export default async function WeeklyPage({ params }: PageProps<"/[locale]/weekly">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  return <WeeklyView locale={locale} />;
}
