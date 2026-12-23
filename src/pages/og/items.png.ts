import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['품목부터', '정하고 싶다면'], '부모님 선물 품목마다 AI 여섯 곳이 함께 꼽은 브랜드를 모았어요', ['c-coffee', 'c-neck', 'c-skin', 'c-wine', 'c-bag', 'c-quilt', 'c-fry', 'c-vitamin', 'c-hike']) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
