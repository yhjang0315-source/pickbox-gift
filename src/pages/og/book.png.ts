import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['선물','수첩'], '드린 선물을 적어 두면, 다음에는 그 선물을 빼고 골라 줘요', ['c-warm', 'c-tea'], 'f-pen') as BodyInit, { headers: { 'Content-Type': 'image/png' } });
