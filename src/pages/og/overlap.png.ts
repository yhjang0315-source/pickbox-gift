import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['AI에게 물으면','겹치는 선물'], '세 사람이 서로 다른 AI에게 물었을 때 같은 이름을 볼 가능성', ['c-warm', 'c-damp'], 'f-plant') as BodyInit, { headers: { 'Content-Type': 'image/png' } });
