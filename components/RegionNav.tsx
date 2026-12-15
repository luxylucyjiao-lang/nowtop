import { RegionTabs } from "@/components/RegionTabs";
import { getTopCountries } from "@/lib/data";
import type { Locale } from "@/lib/i18n";

// 상단 지역 메뉴 (서버): 지금 세계 화제에 많이 참여하는 나라 3곳을 골라 넘긴다
export const QUICK_COUNTRIES = 3;
export async function RegionNav({ locale, active }: { locale: Locale; active: string }) {
  const quick = await getTopCountries(QUICK_COUNTRIES);
  return <RegionTabs locale={locale} active={active} quick={quick} />;
}
