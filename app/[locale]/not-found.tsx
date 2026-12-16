// 없는 주소(404) 화면: 그 언어로 안내하고 전 세계 순위로 돌려보낸다
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";

const TEXT: Record<Locale, { title: string; body: string }> = {
  en: { title: "Page not found", body: "The address may be wrong, or the topic may have dropped out of the rankings." },
  ko: { title: "페이지를 찾을 수 없습니다", body: "주소가 잘못되었거나, 이슈가 순위에서 빠졌을 수 있습니다." },
  ja: { title: "ページが見つかりません", body: "アドレスが間違っているか、話題がランキングから外れた可能性があります。" },
  zh: { title: "找不到页面", body: "地址可能有误，或者这个话题已经跌出排行。" },
  es: { title: "Página no encontrada", body: "Puede que la dirección sea incorrecta o que el tema haya salido del ranking." },
  pt: { title: "Página não encontrada", body: "O endereço pode estar errado ou o tema pode ter saído do ranking." },
  id: { title: "Halaman tidak ditemukan", body: "Alamatnya mungkin salah, atau topik ini sudah keluar dari peringkat." },
  de: { title: "Seite nicht gefunden", body: "Die Adresse ist vielleicht falsch, oder das Thema ist aus dem Ranking gefallen." },
  fr: { title: "Page introuvable", body: "L'adresse est peut-être erronée, ou le sujet est sorti du classement." },
};

export default async function NotFound() {
  const l = await rootLocale();
  const locale: Locale = hasLocale(l) ? l : "en";
  const t = TEXT[locale];
  return (
    <div className="px-5 py-16">
      <h1 className="font-serif text-[26px] font-bold">{t.title}</h1>
      <p className="mt-3 text-[15px] text-muted">{t.body}</p>
      <Link href={`/${locale}`} className="mt-6 inline-block text-[15px] underline underline-offset-4 hover:text-muted">
        ← {DICT[locale].backToWorld}
      </Link>
    </div>
  );
}
