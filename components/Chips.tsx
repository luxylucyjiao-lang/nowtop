import Link from "@/components/Link";
import { CATEGORIES } from "@/config/categories";
import { DICT, type Locale } from "@/lib/i18n";

export type Chip = { key: string; label: string; href: string };

// 고르는 줄 두 가지. 휴대폰에서는 옆으로 밀어서 봄
// - tabs: 밑줄 탭 (위쪽 큰 구분: 플랫폼, 또는 한 줄만 있을 때)
// - text: 글자만, 고른 것만 진하게 (아래쪽 작은 구분: 카테고리)
export function Chips({
  chips,
  active,
  label,
  variant = "tabs",
}: {
  chips: Chip[];
  active: string;
  label: string;
  variant?: "tabs" | "text";
}) {
  if (variant === "text") {
    return (
      <nav aria-label={label} className="px-5 pb-2">
        <div className="scroll-strip flex gap-4 py-1 text-[13px] whitespace-nowrap">
          {chips.map((c) => (
            <Link
              key={c.key}
              href={c.href}
              aria-current={c.key === active ? "page" : undefined}
              className={c.key === active ? "font-semibold text-fg" : "text-muted hover:text-fg"}
            >
              {c.label}
            </Link>
          ))}
        </div>
      </nav>
    );
  }
  return (
    <nav aria-label={label} className="px-5 pt-2 pb-3">
      <div className="scroll-strip flex gap-5 text-[14px] whitespace-nowrap shadow-[inset_0_-1px_0_var(--color-line)]">
        {chips.map((c) => (
          <Link
            key={c.key}
            href={c.href}
            aria-current={c.key === active ? "page" : undefined}
            className={
              c.key === active
                ? "border-b-2 border-fg pt-1 pb-2 font-semibold text-fg"
                : "border-b-2 border-transparent pt-1 pb-2 text-muted hover:text-fg"
            }
          >
            {c.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

// 카테고리 페이지로 쓰는 카테고리 ("기타"는 페이지를 만들지 않음)
export const CATEGORY_PAGES = CATEGORIES.filter((c) => c.slug !== "other");
export const findCategory = (slug: string) => CATEGORY_PAGES.find((c) => c.slug === slug);

// 카테고리 줄. 주소 규칙은 쓰는 곳에서 정한다 (기본은 전 세계 카테고리 페이지)
export function CategoryChips({
  locale,
  active,
  allHref = `/${locale}`,
  hrefFor = (slug) => `/${locale}/category/${slug}`,
  variant = "tabs",
  only,
}: {
  locale: Locale;
  active: string;
  allHref?: string;
  hrefFor?: (slug: string) => string;
  variant?: "tabs" | "text";
  // 주면 이 카테고리만 보여 준다 (지금 목록에 이슈가 있는 것만). 지금 고른 카테고리는 비어 있어도 남긴다
  only?: string[];
}) {
  const t = DICT[locale];
  const shown = only ? CATEGORY_PAGES.filter((c) => only.includes(c.slug) || c.slug === active) : CATEGORY_PAGES;
  const chips: Chip[] = [
    { key: "all", label: t.allCategories, href: allHref },
    ...shown.map((c) => ({ key: c.slug, label: c.name[locale], href: hrefFor(c.slug) })),
  ];
  return <Chips chips={chips} active={active} label={t.categoryNav} variant={variant} />;
}
