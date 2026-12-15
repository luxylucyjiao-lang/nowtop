// 개인정보처리방침·이용약관 공통 화면
import type { Metadata } from "next";
import { LOCALES } from "@/config/limits";
import { LEGAL, LEGAL_UPDATED, YOUTUBE } from "@/lib/legalText";
import type { Locale } from "@/lib/i18n";

type Kind = "privacy" | "terms";

export function legalMetadata(locale: Locale, kind: Kind): Metadata {
  return {
    title: LEGAL[locale][kind].title,
    alternates: { canonical: `/${locale}/${kind}`, languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/${kind}`])) },
  };
}

// 문장 속 주소(https://...)를 누를 수 있는 링크로
function Linkify({ text }: { text: string }) {
  return text.split(/(https:\/\/[^\s)）]+)/).map((part, i) =>
    part.startsWith("https://") ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-fg">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export function LegalPage({ locale, kind }: { locale: Locale; kind: Kind }) {
  const doc = LEGAL[locale][kind];
  // 유튜브 문구는 마지막 항목(문의/변경) 바로 앞에
  const sections = [...doc.sections.slice(0, -1), YOUTUBE[locale][kind], ...doc.sections.slice(-1)];
  return (
    <article className="px-5 pt-7 pb-6 text-[15px] leading-relaxed">
      <h1 className="font-serif text-[28px] leading-[1.3] font-bold">{doc.title}</h1>
      <p className="mt-2 text-xs text-faint">
        {doc.updated}: {LEGAL_UPDATED}
      </p>
      {sections.map(([h, p]) => (
        <section key={h}>
          <h2 className="mt-8 mb-2 font-serif text-[18px] font-bold">{h}</h2>
          <p className="text-muted">
            <Linkify text={p} />
          </p>
        </section>
      ))}
    </article>
  );
}
