import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import type { BrandVerdict } from './consensus';
import { shortModelName } from './models';
import { SITE_NAME } from '../site.config';

const fonts = [
  { name: 'Pretendard', data: readFileSync('assets/fonts/Pretendard-Regular.otf'), weight: 400 as const, style: 'normal' as const },
  { name: 'Pretendard', data: readFileSync('assets/fonts/Pretendard-Bold.otf'), weight: 700 as const, style: 'normal' as const },
];
const INK = '#18202b', SLATE = '#586273', COBALT = '#2342b8', HOLLOW = '#b8c0cc';
type El = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): El => ({ type, props: { style, children } });

export async function renderVerdictPng(v: BrandVerdict, categoryName: string): Promise<Uint8Array> {
  const cols = v.picks.map((p) =>
    h('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, width: 160 }, [
      h('div', { display: 'flex', width: 64, height: 64, borderRadius: '50%', border: `6px solid ${p.picked ? COBALT : HOLLOW}`, background: p.picked ? COBALT : '#fff' }),
      h('div', { display: 'flex', fontSize: 22, textAlign: 'center', color: p.picked ? INK : SLATE, fontWeight: p.picked ? 700 : 400 }, shortModelName(p.modelId, p.name)),
    ]),
  );
  const tree = h('div', { width: 1200, height: 630, display: 'flex', background: '#fff', fontFamily: 'Pretendard', color: INK }, [h('div', { width: 1072, height: 534, margin: '52px 64px 44px', display: 'flex', flexDirection: 'column' }, [
    h('div', { display: 'flex', fontSize: 28, color: SLATE }, `${categoryName}, AI ${v.activeModels}곳에 물었더니`),
    h('div', { display: 'flex', fontSize: 62, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.15, marginTop: 10 }, `${v.name}: AI ${v.activeModels}개 중 ${v.pickedCount}개가 꼽았어요`),
    h('div', { display: 'flex', justifyContent: 'space-between', marginTop: 'auto', marginBottom: 40 }, cols),
    h('div', { display: 'flex', justifyContent: 'space-between', fontSize: 22, color: SLATE, borderTop: `2px solid ${INK}`, paddingTop: 16 }, [
      h('div', { display: 'flex' }, SITE_NAME),
      h('div', { display: 'flex' }, '출처: GenRank.com, 이 서비스의 분석'),
    ]),
  ])]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
