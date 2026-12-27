// results.json에서 사이트가 쓰는 필드만 남긴다 (답변 원문·인용은 버려 저장소 크기를 줄임).
interface RawResult {
  question: { slug: string };
  models: { model_id: string; name: string }[];
  responses: { model_id: string; status: string; entities: { slug: string; name: string; rank: number }[] }[];
}
/** week: 이 답을 받은 주(시작하는 일요일) */
export function compactResults(r: { results: RawResult[] }, week?: string) {
  return {
    results: r.results.map((x) => ({
      question: { slug: x.question.slug },
      ...(week && { week }),
      models: x.models.map(({ model_id, name }) => ({ model_id, name })),
      responses: x.responses.map(({ model_id, status, entities }) => ({
        model_id, status, entities: (entities ?? []).map(({ slug, name, rank }) => ({ slug, name, rank })),
      })),
    })),
  };
}
