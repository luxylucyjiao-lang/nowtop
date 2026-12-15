// Wikimedia Pageviews: 국가별 인기 문서 (하루 1번, 하루~이틀 늦게 공개됨)
// 이용 조건: 연락처가 들어간 User-Agent 필수 → COLLECTOR_CONTACT_EMAIL 환경변수 사용
import { COUNTRIES, wikiLangsOf } from "../../config/countries";
import { fetchJson, HttpError } from "../lib/http";
import type { SourceModule } from "./types";

type WikiArticle = { article: string; project: string; views_ceil: number; rank: number };
type WikiResponse = { items?: { articles?: WikiArticle[] }[] };

// 대문·검색 등 시스템 문서 (네임스페이스 "xxx:" 로 시작하는 문서는 별도 규칙으로 제외)
const MAIN_PAGES = new Set([
  "Main_Page", "メインページ", "Hauptseite", "Accueil_principal", "Pagina_principale",
  "Wikipedia:Portada", "Página_principal", "Hoofdpagina", "Strona_główna", "Ana_Sayfa",
  "Trang_Chính", "หน้าหลัก", "Halaman_Utama", "-", "Undefined",
]);

// Wikimedia가 개인정보 보호를 위해 국가별 데이터를 공개하지 않는 지역 (2026-12-04 확인: 404)
const NO_DATA = new Set(["HK", "VN", "TR"]);

function isContentArticle(a: WikiArticle): boolean {
  if (!a.project.endsWith(".wikipedia")) return false; // commons 등 제외
  if (MAIN_PAGES.has(a.article)) return false;
  if (/^[^_:]+:[^_]/.test(a.article)) return false; // "Special:Search", "위키백과:대문" 등
  return true;
}

function userAgent(): string {
  const contact = process.env.COLLECTOR_CONTACT_EMAIL?.trim();
  if (!contact) throw new Error("COLLECTOR_CONTACT_EMAIL 이 설정되지 않음 (Wikimedia 이용 조건)");
  return `nowtop-collector/0.1 (${contact})`;
}

function utcDay(daysAgo: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d;
}

export const wikipedia: SourceModule = {
  id: "wikipedia",
  delayMs: 300,
  scopes: () => COUNTRIES.map((c) => c.code).filter((c) => !NO_DATA.has(c)),

  async collect(scope) {
    const headers = { "User-Agent": userAgent() };
    // 어제 데이터가 아직 없으면 그저께 데이터 사용
    for (const daysAgo of [1, 2]) {
      const day = utcDay(daysAgo);
      const ymd = day.toISOString().slice(0, 10).split("-").join("/");
      try {
        const res = await fetchJson<WikiResponse>(
          `https://wikimedia.org/api/rest_v1/metrics/pageviews/top-per-country/${scope}/all-access/${ymd}`,
          { headers },
        );
        // 그 나라 언어판 문서만 인정 (영어 위키 문서가 여러 나라에 중복 집계되는 것 방지)
        const langs = wikiLangsOf(scope);
        const articles = (res.items?.[0]?.articles ?? []).filter(
          (a) => isContentArticle(a) && langs.includes(a.project.split(".")[0]),
        );
        return {
          collectedAt: day, // 날짜 기준으로 저장 → 같은 날짜를 두 번 저장하지 않음
          items: articles.map((a) => {
            const lang = a.project.split(".")[0];
            return {
              rawTitle: a.article,
              text: a.article.replace(/_/g, " "),
              lang,
              traffic: String(a.views_ceil),
              url: `https://${a.project}.org/wiki/${encodeURIComponent(a.article)}`,
              extra: { project: a.project },
            };
          }),
        };
      } catch (e) {
        if (e instanceof HttpError && e.status === 404 && daysAgo === 1) continue;
        throw e;
      }
    }
    throw new Error("위키백과 데이터 없음");
  },
};
