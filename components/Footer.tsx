// 페이지 맨 아래: 안내 링크 · 저작권 (데이터 출처와 라이선스는 '순위는 이렇게 매깁니다' 페이지에)
import Link from "@/components/Link";
import { DICT, SITE_NAME, type Locale } from "@/lib/i18n";

// 문의 주소는 .env.local 의 CONTACT_EMAIL (비어 있으면 문의 링크를 숨긴다)
const CONTACT = process.env.CONTACT_EMAIL?.trim();

export function Footer({ locale }: { locale: Locale }) {
  const t = DICT[locale];
  const links = [
    { label: t.rankingGuide, href: `/${locale}/about` },
    { label: t.privacy, href: `/${locale}/privacy` },
    { label: t.terms, href: `/${locale}/terms` },
  ];
  const sep = (
    <span aria-hidden className="text-line">
      |
    </span>
  );
  return (
    <footer className="mt-10 border-t border-line px-5 pt-6 pb-10 text-xs leading-relaxed text-faint">
      <nav className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {links.map((l, i) => (
          <span key={l.href} className="flex items-center gap-2">
            {i > 0 && sep}
            <Link href={l.href} className="hover:text-fg">
              {l.label}
            </Link>
          </span>
        ))}
        {CONTACT && (
          <span className="flex items-center gap-2">
            {sep}
            <a href={`mailto:${CONTACT}`} className="hover:text-fg">
              {t.contact}
            </a>
          </span>
        )}
      </nav>
      <p className="mt-3">{t.footer}</p>
      <p className="mt-3">
        © 2026 {SITE_NAME} · {t.trademark}
      </p>
    </footer>
  );
}
