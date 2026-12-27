import { clean } from '../gift/clues';
export interface QuestionView {
  slug: string; text: string; intent: string; week?: string; // 답을 받은 주. 없으면 품목의 마지막 주
  answers: { modelId: string; name: string; status: 'ok' | 'empty' | 'failed'; brands: { slug: string; name: string; rank: number }[] }[];
}
interface QItem { slug: string; text: string; intent: string; status: string; rank?: { score?: number } }
interface RItem {
  week?: string;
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
      return { slug: q.slug, text: q.text, intent: q.intent, week: r?.week, answers };
    });
}

/** 살 수 있는 브랜드가 아닌 이름: 인증 기관, 마트와 쇼핑몰, 앱, 와인 산지 */
const NOT_BRANDS = new Set(['IFOS', 'GS25', '다이소', '이마트', '롯데마트', '홈플러스', 'Costco', '트레이더스', '와인25플러스', '알리익스프레스', '샤오미 미홈 앱', '나파 밸리', '보르도']);
export const isBrand = (name: string): boolean => !NOT_BRANDS.has(clean(name)) && !/^(USP|NSF|IFOS|ConsumerLab)\b/.test(name);
/** 한 질문에서 AI 두 곳 이상이 함께 답한 브랜드(많은 순). 이름만 다른 같은 브랜드는 합치고, 한 AI는 한 번만 센다. */
export function commonBrands(q: QuestionView): { name: string; slug: string; n: number }[] {
  const count = new Map<string, { name: string; slug: string; by: Set<string> }>();
  for (const a of q.answers) for (const b of a.brands) {
    const name = clean(b.name), k = name;
    const x = count.get(k) ?? { name, slug: b.slug, by: new Set<string>() };
    if (b.name === name) x.slug = b.slug;
    x.by.add(a.modelId); count.set(k, x);
  }
  return [...count.values()].map(({ name, slug, by }) => ({ name, slug, n: by.size })).filter((x) => x.n >= 2 && isBrand(x.name)).sort((a, b) => b.n - a.n);
}
