import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['어떻게', '나누고 고를까'], 'AI 답을 세는 법과 선물을 나누는 기준을 모두 적어 뒀어요', ['c-herb', 'c-pillow', 'm-fan', 'c-ginseng', 'gift', 'c-chair', 'm-towel', 'c-makgeolli', 'c-dust']) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
