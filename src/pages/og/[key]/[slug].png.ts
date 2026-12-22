import type { APIRoute } from 'astro';
import { loadGiftCats } from '../../../lib/load';
import { renderVerdictPng } from '../../../lib/og';

export function getStaticPaths() {
  return loadGiftCats().flatMap(({ consensus: c }) =>
    c.brands.filter((b) => b.bucket !== 'none').map((b) => ({ params: { key: c.key, slug: b.slug }, props: { b, name: c.name } })),
  );
}
export const GET: APIRoute = async ({ props }) => {
  const png = await renderVerdictPng(props.b, props.name);
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
