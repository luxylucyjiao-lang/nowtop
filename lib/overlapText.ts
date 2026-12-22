// 나라 페이지의 "겹쳐 보기" 문구: 함께 뜬 출처, 다른 나라 목록에도 있는지, 이 나라 목록에만 있는 것
// 나라마다 목록이 10~30개뿐이므로 "이 나라에서만 검색됨"이라고 쓰지 않는다 (목록에 없다는 것까지만 사실)
// also: names 는 대표 나라 최대 2곳, n 은 다른 나라 전체 수. 전치사가 나라마다 다른 언어는 "또한: 나라" 꼴로 쓴다
import type { Locale } from "./i18n";

type T = { together: (sources: string) => string; also: (names: string[], n: number) => string; onlyTitle: (country: string) => string; onlyNote: string };
const more = (names: string[], n: number, rest: (k: number) => string) => names.join(", ") + (n > names.length ? ` ${rest(n - names.length)}` : "");

export const OVERLAP: Record<Locale, T> = {
  ko: {
    together: (s) => `${s}에서 함께`,
    also: (names, n) => (n > names.length ? `${names.join(", ")} 등 ${n}개국에서도` : `${names.join(", ")}에서도`),
    onlyTitle: (c) => `${c} 목록에만 있는 것`,
    onlyNote: "지금 다른 나라의 검색 목록에는 없는 이슈입니다.",
  },
  en: {
    together: (s) => `Together on ${s}`,
    also: (names, n) => `Also: ${more(names, n, (k) => `and ${k} more`)}`,
    onlyTitle: (c) => `Only on the ${c} list`,
    onlyNote: "Topics not on any other country's search list right now.",
  },
  ja: {
    together: (s) => `${s}で同時に話題`,
    also: (names, n) => (n > names.length ? `${names.join("、")}など${n}か国でも` : `${names.join("、")}でも`),
    onlyTitle: (c) => `${c}のリストだけにある話題`,
    onlyNote: "いま他の国の検索リストにはない話題です。",
  },
  zh: {
    together: (s) => `同时出现在 ${s}`,
    also: (names, n) => (n > names.length ? `${names.join("、")}等 ${n} 个国家和地区也有` : `${names.join("、")}也有`),
    onlyTitle: (c) => `只在${c}榜单上的话题`,
    onlyNote: "目前未出现在其他国家和地区的搜索榜单上。",
  },
  es: {
    together: (s) => `A la vez en ${s}`,
    also: (names, n) => `También: ${more(names, n, (k) => `y ${k} más`)}`,
    onlyTitle: (c) => `Solo en esta lista: ${c}`,
    onlyNote: "Temas que ahora no están en la lista de búsquedas de ningún otro país.",
  },
  pt: {
    together: (s) => `Ao mesmo tempo em ${s}`,
    also: (names, n) => `Também: ${more(names, n, (k) => `e mais ${k}`)}`,
    onlyTitle: (c) => `Só nesta lista: ${c}`,
    onlyNote: "Assuntos que agora não estão na lista de buscas de nenhum outro país.",
  },
  id: {
    together: (s) => `Bersamaan di ${s}`,
    also: (names, n) => `Juga: ${more(names, n, (k) => `dan ${k} lainnya`)}`,
    onlyTitle: (c) => `Hanya di daftar ${c}`,
    onlyNote: "Topik yang saat ini tidak ada di daftar pencarian negara lain.",
  },
  de: {
    together: (s) => `Gleichzeitig bei ${s}`,
    also: (names, n) => `Auch: ${more(names, n, (k) => `und ${k} weitere${k > 1 ? "" : "s"}`)}`,
    onlyTitle: (c) => `Nur auf dieser Liste: ${c}`,
    onlyNote: "Themen, die gerade auf keiner Suchliste eines anderen Landes stehen.",
  },
  fr: {
    together: (s) => `En même temps sur ${s}`,
    also: (names, n) => `Aussi : ${more(names, n, (k) => `et ${k} autre${k > 1 ? "s" : ""}`)}`,
    onlyTitle: (c) => `Seulement dans cette liste : ${c}`,
    onlyNote: "Sujets absents pour l’instant des listes de recherche des autres pays.",
  },
};
