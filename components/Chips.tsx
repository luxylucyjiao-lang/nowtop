import Link from "next/link";
import { CATEGORIES } from "@/config/categories";
import { DICT, type Locale } from "@/lib/i18n";

export type Chip = { key: string; label: string; href: string };

// 동그란 버튼 줄 (나라별 플랫폼 탭, 카테고리 버튼). 휴대폰에서는 옆으로 밀어서 봄
export function Chips({ chips, active, label }: { chips: Chip[]; active: string; label: string }) {
  return (
    <nav aria-label={label} className="flex gap-2 overflow-x-auto px-5 pt-2 pb-3 text-[13px] whitespace-nowrap">
      {chips.map((c) => (
        <Link
          key={c.key}
          href={c.href}
          aria-current={c.key === active ? "page" : undefined}
          className={
            c.key === active
              ? "rounded-full border border-fg px-3 py-1 text-fg"
              : "rounded-full border border-line px-3 py-1 text-muted hover:border-fg hover:text-fg"
          }
        >
          {c.label}
        </Link>
      ))}
    </nav>
  );
}

// 카테고리 페이지로 쓰는 카테고리 ("기타"는 페이지를 만들지 않음)
export const CATEGORY_PAGES = CATEGORIES.filter((c) => c.slug !== "other");

export function CategoryChips({ locale, active }: { locale: Locale; active: string }) {
  const t = DICT[locale];
  const chips: Chip[] = [
    { key: "all", label: t.allCategories, href: `/${locale}` },
    ...CATEGORY_PAGES.map((c) => ({ key: c.slug, label: c.name[locale], href: `/${locale}/category/${c.slug}` })),
  ];
  return <Chips chips={chips} active={active} label={t.categoryNav} />;
}
