import type { APIRoute } from 'astro';
import { renderPickboxPng } from '../../lib/share/og';

export const GET: APIRoute = async () => new Response(await renderPickboxPng() as BodyInit, { headers: { 'Content-Type': 'image/png' } });
