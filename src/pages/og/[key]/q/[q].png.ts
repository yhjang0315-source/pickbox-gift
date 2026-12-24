import type { APIRoute } from 'astro';
import { loadAll, loadQuestionCats } from '../../../../lib/genrank/load';
import { renderCategoryPng } from '../../../../lib/share/og';
import { commonBrands } from '../../../../lib/genrank/questions';
import { buildClues, buildVariants, buildMixes } from '../../../../lib/gift/clues';

import { askGift, mixPic } from '../../../../lib/gift/icons';

const pick = (v: any): string => v.pairs ? mixPic(v) : v.tag === 'party' ? 'v-spark' : v.key;
export function getStaticPaths() {
  const L = loadAll(), clues = [...buildClues(L), ...buildVariants(L), ...buildMixes(L)]; // 페이지와 같은 순서로 찾는다
  return loadQuestionCats().flatMap(({ consensus: c, questions }) => questions.map((q) => ({ params: { key: c.key, q: q.slug }, props: { c, q, view: clues.find((x) => x.cat === c.key && x.q === q.slug) } })));
}
export const GET: APIRoute = async ({ props }) => {
  const { c, q, view } = props as any; // 단서와 이어진 질문은 페이지처럼 4주 기준으로
  const top = (view ? view.brands : commonBrands(q)).slice(0, 3).map((x: { name: string; n: number }) => ({ name: x.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim(), picked: x.n }));
  const png = await renderCategoryPng(view ? pick(view) : askGift(c.key, q.text), `“${q.text}”`, top, c.models.length, `${c.name} · AI 여섯 곳에 물었더니`, '답에 넣은 AI');
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
