import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { CONTINENTS, REGIONS } from "@/config/countries";
import { RegionNav } from "@/components/RegionNav";
import { continentHref } from "@/lib/continentText";
import { DICT, hasLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[locale]/country">): Promise<Metadata> {
  const { locale } = await params;
  return { title: DICT[hasLocale(locale) ? locale : "en"].allCountries };
}

export default async function CountriesPage({ params }: PageProps<"/[locale]/country">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  // 대륙별로 묶고, 대륙 안에서는 이름순
  const groups = CONTINENTS.map((g) => ({
    ...g,
    list: REGIONS.filter((r) => r.continent === g.id).sort((a, b) => a.name[locale].localeCompare(b.name[locale], locale)),
  }));
  return (
    <>
      <RegionNav locale={locale} active="all" />
      <h1 className="px-5 pt-7 font-serif text-[28px] font-bold">{DICT[locale].allCountries}</h1>
      {groups.map((g) => (
        <section key={g.id} className="px-5 pt-6">
          <h2 className="text-[13px] font-semibold">
            <Link href={continentHref(locale, g.id)} className="hover:underline">
              {g.name[locale]} ↗
            </Link>
          </h2>
          <ul className="grid grid-cols-2 gap-x-6 pb-2 sm:grid-cols-3">
            {g.list.map((c) => (
              <li key={c.code}>
                <Link href={`/${locale}/country/${c.code.toLowerCase()}`} className="block border-b border-line py-3 text-[15px] hover:underline">
                  {c.name[locale]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
