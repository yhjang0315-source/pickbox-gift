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
const INK = '#211b16', SLATE = '#5c5148', COBALT = '#a8321c', HOLLOW = '#c9bba6';
type El = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): El => ({ type, props: { style, children } });

export async function renderVerdictPng(v: BrandVerdict, categoryName: string): Promise<Uint8Array> {
  const cols = v.picks.map((p) =>
    h('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, width: 160 }, [
      h('div', { display: 'flex', width: 64, height: 64, borderRadius: '50%', border: `6px solid ${p.picked ? COBALT : HOLLOW}`, background: p.picked ? COBALT : '#fff' }),
      h('div', { display: 'flex', fontSize: 22, textAlign: 'center', color: p.picked ? INK : SLATE, fontWeight: p.picked ? 700 : 400 }, shortModelName(p.modelId, p.name)),
    ]),
  );
  const tree = h('div', { width: 1200, height: 630, display: 'flex', background: '#f8f4ec', fontFamily: 'Pretendard', color: INK, wordBreak: 'keep-all' }, [h('div', { width: 1072, height: 534, margin: '52px 64px 44px', display: 'flex', flexDirection: 'column' }, [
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
  const tree = h('div', { width: 1200, height: 630, display: 'flex', background: '#f8f4ec', fontFamily: 'Pretendard', color: INK, wordBreak: 'keep-all' }, [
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
  const BG = '#f8f4ec', RED = '#a8321c', DARK = '#211b16', WARM = '#5c5148';
  const note = (t: string, n: string, ml: number) => h('div', { display: 'flex', flexDirection: 'column', marginLeft: ml, padding: '14px 22px', background: '#fffdf9', border: `2px dashed ${WARM}`, borderRadius: 10 }, [
    h('div', { display: 'flex', fontSize: 32, fontWeight: 700 }, `“${t}”`), h('div', { display: 'flex', fontSize: 22, color: '#1f5c4a', fontWeight: 700, marginTop: 4 }, n)]);
  const tree = h('div', { width: 1200, height: 630, display: 'flex', flexDirection: 'column', background: BG, fontFamily: 'Pretendard', color: DARK, padding: '56px 72px 44px', boxSizing: 'border-box' }, [
    h('div', { display: 'flex', fontSize: 30, color: WARM }, '부모님 선물, 가족끼리 안 겹치게'),
    h('div', { display: 'flex', fontSize: 74, fontWeight: 700, letterSpacing: -2, marginTop: 8 }, '요즘 엄마, 어떤 모습 보셨어요?'),
    h('div', { display: 'flex', alignItems: 'center', marginTop: 'auto', marginBottom: 32 }, [
      h('div', { display: 'flex', flexDirection: 'column', gap: 16 }, [note('목·어깨를 자주 주무르신다', '두 명이 눈치챘어요', 0), note('아침마다 잘 못 잤다고 하신다', '한 명', 28)]),
      h('div', { display: 'flex', fontSize: 56, fontWeight: 700, color: RED, margin: '0 28px' }, '→'),
      h('div', { display: 'flex', flexDirection: 'column', position: 'relative', width: 440, flexShrink: 0, boxSizing: 'border-box', padding: '26px 60px 30px 28px', borderRadius: '10px 48px 48px 10px', background: RED, color: '#fff', transform: 'rotate(-2deg)' }, [
        h('div', { display: 'flex', fontSize: 26, fontWeight: 700, color: '#f6d9d2' }, '큰딸 담당'), h('div', { display: 'flex', fontSize: 42, fontWeight: 700, marginTop: 4 }, '목·어깨 마사지기'),
        h('div', { display: 'flex', position: 'absolute', right: 20, top: 62, width: 22, height: 22, borderRadius: '50%', background: BG }, '')]),
    ]),
    h('div', { display: 'flex', justifyContent: 'space-between', fontSize: 24, color: WARM, borderTop: `2px solid ${DARK}`, paddingTop: 16 }, [
      h('div', { display: 'flex', fontWeight: 700, color: RED }, SITE_NAME), h('div', { display: 'flex' }, 'AI 답변 데이터 출처: GenRank.com'),
    ]),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

/** 품목 페이지 공유 그림: 품목 이름과 AI 여러 곳이 꼽은 브랜드 3개를 선물 태그로. */
export async function renderCategoryPng(name: string, brands: { name: string; picked: number }[], n: number, kicker = 'AI 여섯 곳이 함께 꼽은 브랜드', unit = `AI ${n}곳 중`): Promise<Uint8Array> {
  const BG = '#f8f4ec', RED = '#a8321c', DARK = '#211b16', WARM = '#5c5148';
  const tag = (b: { name: string; picked: number }) => h('div', { display: 'flex', flexDirection: 'column', position: 'relative', width: 330, flexShrink: 0, boxSizing: 'border-box', padding: '18px 56px 20px 24px',
    borderRadius: '10px 36px 36px 10px', background: '#fffdf9', border: `3px solid ${DARK}` }, [
    h('div', { display: 'flex', fontSize: b.name.length > 8 ? 26 : 34, fontWeight: 700, color: DARK, lineHeight: 1.25, wordBreak: 'keep-all' }, b.name.length > 22 ? b.name.slice(0, 21) + '…' : b.name),
    h('div', { display: 'flex', fontSize: 22, color: RED, marginTop: 6, fontWeight: 700 }, `${unit} ${b.picked}곳`),
    h('div', { display: 'flex', position: 'absolute', right: 20, top: 40, width: 18, height: 18, borderRadius: '50%', border: `3px solid ${DARK}`, background: BG }, ''),
  ]);
  const tree = h('div', { width: 1200, height: 630, display: 'flex', flexDirection: 'column', background: BG, fontFamily: 'Pretendard', color: DARK, padding: '64px 72px 48px', boxSizing: 'border-box' }, [
    h('div', { display: 'flex', fontSize: 30, color: WARM }, kicker),
    h('div', { display: 'flex', fontSize: name.length > 16 ? 56 : 76, fontWeight: 700, letterSpacing: -2, marginTop: 10, lineHeight: 1.2, wordBreak: 'keep-all' }, name),
    h('div', { display: 'flex', gap: 24, marginTop: 'auto', marginBottom: 36 }, brands.slice(0, 3).map(tag)),
    h('div', { display: 'flex', justifyContent: 'space-between', fontSize: 24, color: WARM, borderTop: `2px solid ${DARK}`, paddingTop: 16 }, [
      h('div', { display: 'flex', fontWeight: 700, color: RED }, SITE_NAME), h('div', { display: 'flex' }, '데이터 출처: GenRank.com'),
    ]),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
