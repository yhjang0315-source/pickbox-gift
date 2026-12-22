import type { APIRoute } from 'astro';
import { loadGiftCats } from '../../../../lib/load';
import { renderCategoryPng } from '../../../../lib/og';
import { commonBrands } from '../../../../lib/questions';

export function getStaticPaths() {
  return loadGiftCats().flatMap(({ consensus: c, questions }) => questions.map((q) => ({ params: { key: c.key, q: q.slug }, props: { c, q } })));
}
export const GET: APIRoute = async ({ props }) => {
  const { c, q } = props as any;
  const top = commonBrands(q).slice(0, 3).map((x) => ({ name: x.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim(), picked: x.n }));
  const png = await renderCategoryPng(`“${q.text}”`, top, c.models.length, `${c.name} · AI 여섯 곳에 물었더니`, '답에 넣은 AI');
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
