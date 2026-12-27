import type { APIRoute } from 'astro';
import { renderPatchPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPatchPng(['선물방','초대장'], '각자 몰래 고르고, 서로 다른 선물을 하나씩 맡아요', ['c-coffee', 'c-neck'], 'gift') as BodyInit, { headers: { 'Content-Type': 'image/png' } });
