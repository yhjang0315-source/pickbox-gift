import type { APIRoute } from 'astro';
import { loadGiftCats } from '../../../lib/genrank/load';
import { catGift } from '../../../lib/gift/icons';
import { renderVerdictPng } from '../../../lib/share/og';

export function getStaticPaths() {
  return loadGiftCats().flatMap(({ consensus: c }) =>
    c.brands.filter((b) => b.bucket !== 'none').map((b) => ({ params: { key: c.key, slug: b.slug }, props: { b, name: c.name, key: catGift(c.key) } })),
  );
}
export const GET: APIRoute = async ({ props }) => {
  const png = await renderVerdictPng(props.b, props.name, props.key);
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
