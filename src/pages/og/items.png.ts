import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['품목부터', '정하고 싶다면'], '부모님 선물 품목마다 AI 여섯 곳이 함께 꼽은 브랜드를 모았어요', ['드립백 커피', '목·어깨 마사지기', '온수매트']), { headers: { 'Content-Type': 'image/png' } });
