import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['혼자 고르는','선물'], '단서 두 개를 함께 고르면 덜 흔한 선물을 찾아 줘요', ['c-tea', 'c-wine'], 'm-choco') as BodyInit, { headers: { 'Content-Type': 'image/png' } });
