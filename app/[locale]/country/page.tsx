import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COUNTRIES } from "@/config/countries";
import { RegionTabs } from "@/components/RegionTabs";
import { DICT, hasLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[locale]/country">): Promise<Metadata> {
  const { locale } = await params;
  return { title: DICT[hasLocale(locale) ? locale : "en"].allCountries };
}

export default async function CountriesPage({ params }: PageProps<"/[locale]/country">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const list = [...COUNTRIES].sort((a, b) => a.name[locale].localeCompare(b.name[locale], locale));
  return (
    <>
      <RegionTabs locale={locale} active="all" />
      <h1 className="px-5 pt-7 font-serif text-[28px] font-bold">{DICT[locale].allCountries}</h1>
      <ul className="grid grid-cols-2 gap-x-6 px-5 py-4 sm:grid-cols-3">
        {list.map((c) => (
          <li key={c.code}>
            <Link href={`/${locale}/country/${c.code.toLowerCase()}`} className="block border-b border-line py-3 text-[15px] hover:underline">
              {c.name[locale]}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
