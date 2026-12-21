export interface QuestionView {
  slug: string; text: string; intent: string;
  answers: { modelId: string; name: string; status: 'ok' | 'empty' | 'failed'; brands: { slug: string; name: string; rank: number }[] }[];
}
interface QItem { slug: string; text: string; intent: string; status: string; rank?: { score?: number } }
interface RItem {
  question: { slug: string };
  models: { model_id: string; name: string }[];
  responses: { model_id: string; status: 'ok' | 'empty' | 'failed'; entities: { slug: string; name: string; rank: number }[] }[];
}

export function buildQuestionViews(questions: { questions: QItem[] }, results: { results: RItem[] }): QuestionView[] {
  const bySlug = new Map(results.results.map((r) => [r.question.slug, r]));
  return questions.questions
    .filter((q) => q.status === 'active')
    .sort((a, b) => (b.rank?.score ?? 0) - (a.rank?.score ?? 0))
    .map((q) => {
      const r = bySlug.get(q.slug);
      const names = new Map(r?.models.map((m) => [m.model_id, m.name]) ?? []);
      const answers = (r?.responses ?? []).map((resp) => ({
        modelId: resp.model_id,
        name: names.get(resp.model_id) ?? resp.model_id,
        status: resp.status,
        brands: resp.status === 'ok'
          ? [...resp.entities].sort((a, b) => a.rank - b.rank).map(({ slug, name, rank }) => ({ slug, name, rank }))
          : [],
      }));
      return { slug: q.slug, text: q.text, intent: q.intent, answers };
    });
}
