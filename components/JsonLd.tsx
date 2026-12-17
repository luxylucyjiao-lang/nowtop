// 검색엔진용 구조화 데이터 (schema.org JSON-LD). 화면에는 보이지 않는다
export function JsonLd({ data }: { data: object }) {
  // "<"를 바꿔 이슈 이름 안의 글자가 스크립트를 끝내지 못하게 한다
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
