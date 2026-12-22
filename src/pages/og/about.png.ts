import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['어떻게', '나누고 고를까'], 'AI 답을 세는 법과 선물을 나누는 기준을 모두 적어 뒀어요', ['내가 먼저 누른 단서', '여러 명이 눈치챈 단서', 'AI 답이 모인 단서']), { headers: { 'Content-Type': 'image/png' } });
