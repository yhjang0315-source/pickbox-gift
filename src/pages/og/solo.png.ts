import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['본 모습 두 개를','겹쳐 보세요'], '하나씩은 안 나오던 부모님 선물이 열려요. 혼자 준비할 때 쓰세요', ['손님이 오면 차부터 내신다','기분 좋은 날엔 와인을 따신다'], '수제 초콜릿'), { headers: { 'Content-Type': 'image/png' } });
