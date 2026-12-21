import type { APIRoute } from 'astro';
import { loadAll } from '../../lib/load';
import { buildBingo } from '../../lib/bingo';
import { renderBingoPng } from '../../lib/og';

export const GET: APIRoute = async () => {
  const png = await renderBingoPng(buildBingo(loadAll().map((x) => x.consensus)));
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
