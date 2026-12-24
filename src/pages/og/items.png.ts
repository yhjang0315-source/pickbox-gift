import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['선물 품목별', 'AI 추천'], '여러 AI가 함께 꼽은 브랜드를 품목마다 모았어요', ['c-coffee', 'c-neck', 'c-skin', 'c-wine', 'c-bag', 'c-quilt', 'c-fry', 'c-vitamin', 'c-hike']) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
