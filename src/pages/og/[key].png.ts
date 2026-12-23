import type { APIRoute } from 'astro';
import { loadQuestionCats } from '../../lib/genrank/load';
import { renderCategoryPng } from '../../lib/share/og';
import { catGift } from '../../lib/gift/icons';
import { GIFTS, KO_NAME } from '../../lib/gift/gifts';

export function getStaticPaths() {
  return loadQuestionCats().map(({ consensus: c }) => ({ params: { key: c.key }, props: { c } }));
}
export const GET: APIRoute = async ({ props }) => {
  const c = props.c;
  const label = GIFTS.find((g) => g.key === c.key)?.label ?? c.name;
  const top = [...c.brands].filter((b: any) => b.pickedCount > 0).sort((a: any, b: any) => b.pickedCount - a.pickedCount || a.categoryRank - b.categoryRank)
    .slice(0, 3).map((b: any) => ({ name: KO_NAME[b.name] ?? b.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim(), picked: b.pickedCount }));
  return new Response(await renderCategoryPng(catGift(c.key), label, top, c.models.length) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
