import type { APIRoute } from 'astro';
import { brandPages } from '../../../lib/gift/brand-pages';
import { catGift } from '../../../lib/gift/icons';
import { renderVerdictPng } from '../../../lib/share/og';

export const getStaticPaths = () => brandPages().map(({ c, b }) => ({ params: { key: c.key, slug: b.slug }, props: { b, name: c.name, key: catGift(c.key) } }));
export const GET: APIRoute = async ({ props }) => {
  const png = await renderVerdictPng(props.b, props.name, props.key);
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
