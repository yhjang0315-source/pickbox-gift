import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import type { BrandVerdict } from './consensus';
import { shortModelName } from './models';
import { SITE_NAME } from '../site.config';

const fonts = [
  { name: 'Pretendard', data: readFileSync('assets/fonts/Pretendard-Regular.otf'), weight: 400 as const, style: 'normal' as const },
  { name: 'Pretendard', data: readFileSync('assets/fonts/Pretendard-Bold.otf'), weight: 700 as const, style: 'normal' as const },
  { name: 'Do Hyeon', data: readFileSync('node_modules/@fontsource/do-hyeon/files/do-hyeon-korean-400-normal.woff'), weight: 400 as const, style: 'normal' as const },
];
const DO = 'Do Hyeon, Pretendard';
const BUNDLE = `data:image/png;base64,${readFileSync('public/bojagi.png').toString('base64')}`;
const INK = '#1b2048', SLATE = '#535a7b', COBALT = '#2f4da0', HOLLOW = '#aeb8cc';
type El = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): El => ({ type, props: { style, children } });

export async function renderVerdictPng(v: BrandVerdict, categoryName: string): Promise<Uint8Array> {
  const cols = v.picks.map((p) =>
    h('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, width: 160 }, [
      h('div', { display: 'flex', width: 64, height: 64, borderRadius: '50%', border: `6px solid ${p.picked ? COBALT : HOLLOW}`, background: p.picked ? COBALT : '#fff' }),
      h('div', { display: 'flex', fontSize: 22, textAlign: 'center', color: p.picked ? INK : SLATE, fontWeight: p.picked ? 700 : 400 }, shortModelName(p.modelId, p.name)),
    ]),
  );
  const tree = h('div', { width: 1200, height: 630, display: 'flex', background: '#cfe5e4', fontFamily: 'Pretendard', color: INK, wordBreak: 'keep-all' }, [h('div', { width: 1072, height: 534, margin: '52px 64px 44px', display: 'flex', flexDirection: 'column' }, [
    h('div', { display: 'flex', fontSize: 28, color: SLATE }, `${categoryName}, AI ${v.activeModels}곳에 물었더니`),
    h('div', { display: 'flex', fontSize: 58, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.2, marginTop: 10, wordBreak: 'keep-all' }, `${v.name}: AI ${v.activeModels}곳 중 ${v.pickedCount}곳이 꼽았어요`),
    h('div', { display: 'flex', justifyContent: 'space-between', marginTop: 'auto', marginBottom: 40 }, cols),
    h('div', { display: 'flex', justifyContent: 'space-between', fontSize: 22, color: SLATE, borderTop: `2px solid ${INK}`, paddingTop: 16 }, [
      h('div', { display: 'flex' }, SITE_NAME),
      h('div', { display: 'flex' }, '출처: GenRank.com, 이 서비스의 분석'),
    ]),
  ])]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

export async function renderBingoPng(cells: { cat: string; brand: string }[]): Promise<Uint8Array> {
  const grid = [...cells.slice(0, 12), null, ...cells.slice(12)];
  const marked = new Set([0, 6, 12, 18, 24, 2, 9]); // 예시로 몇 칸만 칠한다(대각선 한 줄)
  const box = (c: { cat: string; brand: string } | null, i: number) => {
    const on = marked.has(i);
    return h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 92, height: 92, padding: 7, borderRadius: 8,
      border: `2px solid ${c ? (on ? COBALT : '#d5dae1') : INK}`, background: c ? (on ? COBALT : '#fff') : INK, color: on || !c ? '#fff' : INK }, c
      ? [h('div', { display: 'flex', fontSize: 12, color: on ? '#dfe5ff' : SLATE }, c.cat), h('div', { display: 'flex', fontSize: 14, fontWeight: 700, lineHeight: 1.2 }, c.brand)]
      : [h('div', { display: 'flex', margin: 'auto', fontSize: 26, fontWeight: 700 }, 'AI')]);
  };
  const rows = [0, 1, 2, 3, 4].map((r) => h('div', { display: 'flex', gap: 6 }, grid.slice(r * 5, r * 5 + 5).map((c, k) => box(c, r * 5 + k))));
  const tree = h('div', { width: 1200, height: 630, display: 'flex', background: '#cfe5e4', fontFamily: 'Pretendard', color: INK, wordBreak: 'keep-all' }, [
    h('div', { width: 460, display: 'flex', flexDirection: 'column', margin: '72px 0 64px 72px' }, [
      h('div', { display: 'flex', fontSize: 28, color: SLATE }, 'AI 여섯 곳이 가장 많이 추천한 브랜드'),
      h('div', { display: 'flex', fontSize: 66, fontWeight: 700, letterSpacing: -2, lineHeight: 1.15, marginTop: 16, flexDirection: 'column' }, [h('div', { display: 'flex' }, '나는 몇 개나'), h('div', { display: 'flex' }, '써 봤을까?')]),
      h('div', { display: 'flex', marginTop: 'auto', fontSize: 22, color: SLATE, borderTop: `2px solid ${INK}`, paddingTop: 16, justifyContent: 'space-between' }, [
        h('div', { display: 'flex' }, SITE_NAME), h('div', { display: 'flex' }, '출처: GenRank.com'),
      ]),
    ]),
    h('div', { display: 'flex', flexDirection: 'column', gap: 6, margin: 'auto 72px auto auto' }, rows),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

export async function renderPickboxPng(): Promise<Uint8Array> {
  const tree = h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', background: '#cfe5e4', fontFamily: 'Pretendard', color: INK, wordBreak: 'keep-all' }, [
    { type: 'img', props: { src: BUNDLE, width: 640, height: 585, style: { position: 'absolute', right: 0, top: 30 } } } as El,
    h('div', { display: 'flex', flexDirection: 'column', padding: '64px 0 52px 68px', width: 760 }, [
      h('div', { display: 'flex', flexDirection: 'column', fontFamily: DO, fontSize: 92, lineHeight: 1.12 }, [h('div', { display: 'flex' }, '요즘 엄마,'), h('div', { display: 'flex' }, '어떤 모습'), h('div', { display: 'flex' }, '보셨어요?')]),
      h('div', { display: 'flex', fontSize: 32, lineHeight: 1.45, marginTop: 26, width: 520 }, '각자 눈치챈 걸 몰래 누르면 부모님 선물이 겹치지 않게 나눠져요'),
      h('div', { display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 'auto' }, [h('div', { display: 'flex', fontFamily: DO, fontSize: 40, color: COBALT }, SITE_NAME), h('div', { display: 'flex', fontSize: 23, color: SLATE }, 'AI 답변 데이터 출처: GenRank.com')]),
    ]),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

/** 단서 조각 두세 개와 큰 글자로 만드는 공유 그림(혼자 고르기, 품목 모음, 판정 방법) */
export async function renderPatchPng(title: string[], sub: string, patches: string[], result = ''): Promise<Uint8Array> {
  const tones = [['#f2b632', INK], ['#c93a66', '#ffffff'], ['#26796a', '#ffffff']];
  const tree = h('div', { width: 1200, height: 630, display: 'flex', background: '#cfe5e4', fontFamily: 'Pretendard', color: INK, wordBreak: 'keep-all', padding: '64px 0 52px 68px', boxSizing: 'border-box' }, [
    h('div', { display: 'flex', flexDirection: 'column', width: 620 }, [
      h('div', { display: 'flex', flexDirection: 'column', fontFamily: DO, fontSize: 84, lineHeight: 1.14 }, title.map((t) => h('div', { display: 'flex' }, t))),
      h('div', { display: 'flex', fontSize: 31, lineHeight: 1.45, marginTop: 24, width: 540 }, sub),
      h('div', { display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 'auto' }, [h('div', { display: 'flex', fontFamily: DO, fontSize: 40, color: COBALT }, SITE_NAME), h('div', { display: 'flex', fontSize: 23, color: SLATE }, 'AI 답변 데이터 출처: GenRank.com')]),
    ]),
    h('div', { display: 'flex', flexDirection: 'column', width: 440, margin: 'auto 0' }, [
      ...patches.map((t, i) => h('div', { display: 'flex', background: tones[i][0], padding: 9 }, [h('div', { display: 'flex', flexGrow: 1, alignItems: 'center', height: 104, padding: '0 22px', border: `2px dashed ${tones[i][1]}`, color: tones[i][1], fontSize: 29, fontWeight: 700 }, t)])),
      ...(result ? [h('div', { display: 'flex', fontFamily: DO, fontSize: 60, marginTop: 24 }, result)] : []),
    ]),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

/** 품목 페이지 공유 그림: 품목 이름과 AI 여러 곳이 꼽은 브랜드 3개를 선물 태그로. */
export async function renderCategoryPng(name: string, brands: { name: string; picked: number }[], n: number, kicker = 'AI 여섯 곳이 함께 꼽은 브랜드', unit = `AI ${n}곳 중`): Promise<Uint8Array> {
  const BG = '#cfe5e4', RED = '#2f4da0', DARK = '#1b2048', WARM = '#535a7b';
  const tones = [['#2f4da0', '#ffffff'], ['#f2b632', INK], ['#26796a', '#ffffff']];
  const tag = (b: { name: string; picked: number }, i: number) => h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: [400, 352, 304][i], height: 200, flexShrink: 0, boxSizing: 'border-box', padding: '22px 24px', background: tones[i][0], color: tones[i][1] }, [
    h('div', { display: 'flex', fontSize: b.name.length > 8 ? 28 : 38, fontWeight: 700, lineHeight: 1.25, wordBreak: 'keep-all' }, b.name.length > 22 ? b.name.slice(0, 21) + '…' : b.name),
    h('div', { display: 'flex', fontSize: 25 }, `${unit} ${b.picked}곳`),
  ]);
  const tree = h('div', { width: 1200, height: 630, display: 'flex', flexDirection: 'column', background: BG, fontFamily: 'Pretendard', color: DARK, padding: '64px 72px 48px', boxSizing: 'border-box' }, [
    h('div', { display: 'flex', fontSize: 30, color: WARM }, kicker),
    h('div', { display: 'flex', fontFamily: DO, fontSize: name.length > 16 ? 64 : 92, marginTop: 10, lineHeight: 1.2, wordBreak: 'keep-all' }, name),
    h('div', { display: 'flex', gap: 0, marginTop: 'auto', marginBottom: 36 }, brands.slice(0, 3).map(tag)),
    h('div', { display: 'flex', justifyContent: 'space-between', fontSize: 24, color: WARM,  }, [
      h('div', { display: 'flex', fontWeight: 700, color: RED }, SITE_NAME), h('div', { display: 'flex' }, '데이터 출처: GenRank.com'),
    ]),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
