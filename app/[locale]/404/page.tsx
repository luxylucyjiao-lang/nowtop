// 없는 주소(404)일 때 Worker(cloudflare/site)가 404 상태로 내보내는 화면: 그 언어로 안내 팝업을 띄우고 3초 뒤 전 세계 순위로 자동으로 돌아간다
import type { Metadata } from "next";
import { NotFoundModal } from "@/components/NotFoundModal";
import { DICT, hasLocale, type Locale } from "@/lib/i18n";

const TEXT: Record<Locale, { title: string; body: string; after: string }> = {
  en: { title: "Page not found", body: "The address may be wrong, or the topic may have dropped out of the rankings.", after: "Returning to the world ranking in {n}s" },
  ko: { title: "페이지를 찾을 수 없습니다", body: "주소가 잘못되었거나, 이슈가 순위에서 빠졌을 수 있습니다.", after: "{n}초 뒤 전 세계 순위로 이동합니다" },
  ja: { title: "ページが見つかりません", body: "アドレスが間違っているか、話題がランキングから外れた可能性があります。", after: "{n}秒後に世界ランキングへ移動します" },
  zh: { title: "找不到页面", body: "地址可能有误，或者这个话题已经跌出排行。", after: "{n} 秒后返回全球排行" },
  es: { title: "Página no encontrada", body: "Puede que la dirección sea incorrecta o que el tema haya salido del ranking.", after: "Volviendo al ranking mundial en {n} s" },
  pt: { title: "Página não encontrada", body: "O endereço pode estar errado ou o tema pode ter saído do ranking.", after: "Voltando ao ranking mundial em {n} s" },
  id: { title: "Halaman tidak ditemukan", body: "Alamatnya mungkin salah, atau topik ini sudah keluar dari peringkat.", after: "Kembali ke peringkat dunia dalam {n} detik" },
  de: { title: "Seite nicht gefunden", body: "Die Adresse ist vielleicht falsch, oder das Thema ist aus dem Ranking gefallen.", after: "Weiter zum weltweiten Ranking in {n} s" },
  fr: { title: "Page introuvable", body: "L'adresse est peut-être erronée, ou le sujet est sorti du classement.", after: "Retour au classement mondial dans {n} s" },
};

export const metadata: Metadata = { robots: { index: false } };

export default async function NotFound({ params }: PageProps<"/[locale]/404">) {
  const { locale: l } = await params;
  const locale: Locale = hasLocale(l) ? l : "en";
  const t = TEXT[locale];
  return (
    <>
      {/* 팝업 뒤 빈 화면 대신 높이만 잡아 둔다 */}
      <div className="min-h-[50vh]" />
      <NotFoundModal
        home={`/${locale}`}
        title={t.title}
        body={t.body}
        after={t.after}
        goNow={DICT[locale].backToWorld}
      />
    </>
  );
}
