import { ALIAS } from './gifts';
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

/** 한 질문에서 AI 두 곳 이상이 함께 답한 브랜드(많은 순). 이름만 다른 같은 브랜드는 합치고, 한 AI는 한 번만 센다. */
export function commonBrands(q: QuestionView): { name: string; slug: string; n: number }[] {
  const count = new Map<string, { name: string; slug: string; by: Set<string> }>();
  for (const a of q.answers) for (const b of a.brands) {
    const name = ALIAS[b.name] ?? b.name, k = ALIAS[b.name] || Object.values(ALIAS).includes(b.name) ? name : b.slug;
    const x = count.get(k) ?? { name, slug: b.slug, by: new Set<string>() };
    if (b.name === name) x.slug = b.slug;
    x.by.add(a.modelId); count.set(k, x);
  }
  return [...count.values()].map(({ name, slug, by }) => ({ name, slug, n: by.size })).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n);
}
