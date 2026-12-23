import type { APIRoute } from 'astro';
import { loadAll } from '../../lib/genrank/load';
import { buildBingo } from '../../lib/bingo/bingo';
import { renderBingoPng } from '../../lib/share/og';

export const GET: APIRoute = async () => {
  const png = await renderBingoPng(buildBingo(loadAll().map((x) => x.consensus)));
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
