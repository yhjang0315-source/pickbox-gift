import type { APIRoute } from 'astro';
import { loadAll, loadGiftCats } from '../../../../lib/load';
import { renderCategoryPng } from '../../../../lib/og';
import { commonBrands } from '../../../../lib/questions';
import { buildClues } from '../../../../lib/clues';

export function getStaticPaths() {
  const clues = buildClues(loadAll());
  return loadGiftCats().flatMap(({ consensus: c, questions }) => questions.map((q) => ({ params: { key: c.key, q: q.slug }, props: { c, q, view: clues.find((x) => x.cat === c.key && x.q === q.slug) } })));
}
export const GET: APIRoute = async ({ props }) => {
  const { c, q, view } = props as any; // 단서와 이어진 질문은 페이지처럼 4주 기준으로
  const top = (view ? view.brands : commonBrands(q)).slice(0, 3).map((x: { name: string; n: number }) => ({ name: x.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim(), picked: x.n }));
  const png = await renderCategoryPng(`“${q.text}”`, top, c.models.length, `${c.name} · AI 여섯 곳에 물었더니`, '답에 넣은 AI');
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
