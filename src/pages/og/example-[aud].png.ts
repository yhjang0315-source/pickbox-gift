import type { APIRoute } from 'astro';
import DEMOS from '../../lib/gift/demo.json';
import { CLUES } from '../../lib/gift/clues';
import { renderPatchPng } from '../../lib/share/og';

export const getStaticPaths = () => DEMOS.map((d) => ({ params: { aud: d.aud }, props: { d } }));
export const GET: APIRoute = async ({ props }) => {
  const d = props.d as (typeof DEMOS)[number],
    me = d.people[0].me,
    label = CLUES.find((c) => c.key === me.pick)!.label;
  const png = await renderPatchPng([d.title, '나눈 결과'], `${me.nickname} 담당은 ${label}, 다른 두 사람의 선물은 비밀이에요`, ['gift', 'gift'], me.pick);
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
