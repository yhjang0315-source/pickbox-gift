import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['본 모습 두 개를','겹쳐 보세요'], '하나씩은 안 나오던 부모님 선물이 열려요. 혼자 준비할 때 쓰세요', ['c-tea', 'c-wine'], 'm-choco') as BodyInit, { headers: { 'Content-Type': 'image/png' } });
