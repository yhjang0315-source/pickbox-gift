import { rareGlyph } from '../gift/clues';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { hasGift, picKey } from '../gift/icons';
import type { BrandVerdict } from '../genrank/consensus';
import { shortModelName } from '../genrank/models';
import { SITE_NAME } from '../../site.config';

const fonts = [
  { name: 'Pretendard', data: readFileSync('assets/fonts/Pretendard-Regular.otf'), weight: 400 as const, style: 'normal' as const },
  { name: 'Pretendard', data: readFileSync('assets/fonts/Pretendard-Bold.otf'), weight: 700 as const, style: 'normal' as const },
  { name: 'Do Hyeon', data: readFileSync('node_modules/@fontsource/do-hyeon/files/do-hyeon-korean-400-normal.woff'), weight: 400 as const, style: 'normal' as const },
];
const DO = 'Do Hyeon, Pretendard';
const INK = '#1b2048', SLATE = '#535a7b', COBALT = '#2f4da0', HOLLOW = '#aeb8cc';
type El = { type: string; props: Record<string, unknown> };
/** 제목 글꼴에 없는 글자가 섞인 이름은 통째로 본문 글꼴로 */
const face = (t: string) => (rareGlyph(t) ? { fontFamily: 'Pretendard', fontWeight: 700 } : { fontFamily: DO });
const h = (type: string, style: Record<string, unknown>, children?: unknown): El => ({ type, props: { style, children } });

const art = new Map<string, Promise<string>>();
const gift = async (key: string, size: number, style: Record<string, unknown> = {}): Promise<El> => {
  if (!hasGift(key)) throw new Error(`선물 그림이 없어요: ${key}`);
  if (!art.has(key)) art.set(key, sharp(`public/gifts/${picKey(key)}.webp`).png().toBuffer().then((b) => `data:image/png;base64,${b.toString('base64')}`));
  return { type: 'img', props: { src: await art.get(key), width: size, height: size, style } };
};
const TILE = ['#2f4da0', '#f2b632', '#26796a', '#c93a66', '#fcefc9', '#dde7f7', '#fbe0e7', '#d8ede7'];
/** 천 조각마다 선물 하나씩 꿰맨 조각보. 공유 그림 오른쪽을 채운다 */
const quilt = async (keys: string[], colors: number[], cols: number, size: number): Promise<El> => h('div', { display: 'flex', flexWrap: 'wrap', width: cols * size, position: 'absolute', right: 0, top: 0 },
  await Promise.all(keys.map(async (k, i) => h('div', { display: 'flex', position: 'relative', width: size, height: size, background: TILE[colors[i]], alignItems: 'center', justifyContent: 'center' }, [
    h('div', { display: 'flex', position: 'absolute', left: 9, top: 9, width: size - 18, height: size - 18, border: `2px dashed ${colors[i] === 0 || colors[i] === 2 || colors[i] === 3 ? 'rgba(255,255,255,.75)' : 'rgba(27,32,72,.45)'}` }), await gift(k, Math.round(size * .84))]))));

export async function renderVerdictPng(v: BrandVerdict, categoryName: string, key = 'gift'): Promise<Uint8Array> {
  const tone = [[COBALT, '#ffffff'], ['#f2b632', INK], ['#26796a', '#ffffff']];
  let n = 0; // 꼽은 AI는 색 천, 꼽지 않은 AI는 빈 천
  const cells = v.picks.map((p) => { const [bg, fg] = p.picked ? tone[n++ % 3] : ['#ffffff', SLATE];
    return h('div', { display: 'flex', position: 'relative', flexDirection: 'column', justifyContent: 'space-between', width: 176, height: 160, boxSizing: 'border-box', padding: '20px 18px', background: bg, color: fg }, [
      h('div', { display: 'flex', position: 'absolute', left: 7, top: 7, width: 162, height: 146, border: `2px dashed ${p.picked ? fg : '#b9bfd0'}` }),
      h('div', { display: 'flex', fontSize: 23, fontWeight: 700, lineHeight: 1.25 }, shortModelName(p.modelId, p.name)), h('div', { display: 'flex', fontSize: 21 }, p.picked ? '꼽음' : '안 꼽음')]); });
  const tree = h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', flexDirection: 'column', background: '#cfe5e4', fontFamily: 'Pretendard', color: INK, padding: '56px 72px 44px', boxSizing: 'border-box', wordBreak: 'keep-all' }, [
    await gift(key, 290, { position: 'absolute', right: 50, top: 26 }),
    h('div', { display: 'flex', fontSize: 30, color: SLATE }, categoryName),
    h('div', { display: 'flex', ...face(v.name), fontSize: v.name.length > 26 ? 46 : v.name.length > 14 ? 60 : 84, lineHeight: 1.2, marginTop: 10, width: 740 }, v.name),
    h('div', { display: 'flex', fontSize: 34, marginTop: 12 }, `AI ${v.activeModels}곳 중 ${v.pickedCount}곳이 꼽았어요`),
    h('div', { display: 'flex', marginTop: 'auto', marginBottom: 32 }, cells),
    h('div', { display: 'flex', justifyContent: 'space-between', fontSize: 24, color: SLATE }, [h('div', { display: 'flex', fontWeight: 700, color: COBALT }, SITE_NAME), h('div', { display: 'flex' }, '데이터 출처: GenRank.com, 판정은 pickbox')]),
  ]);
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
    await quilt(['c-warm', 'k-block', 'c-neck', 'f-plant', 'gift', 'c-hike', 'k-cuddle', 'c-scent', 'f-light'], [1, 0, 6, 7, 5, 1, 3, 4, 2], 3, 210),
    h('div', { display: 'flex', flexDirection: 'column', padding: '56px 0 46px 56px', width: 570 }, [
      h('div', { display: 'flex', flexDirection: 'column', fontFamily: DO, fontSize: 88, lineHeight: 1.12 }, [h('div', { display: 'flex' }, '엄마, 친구,'), h('div', { display: 'flex' }, '아이 선물,'), h('div', { display: 'flex' }, '안 겹치게')]),
      h('div', { display: 'flex', fontSize: 30, lineHeight: 1.45, marginTop: 24, width: 470 }, '각자 눈치챈 걸 몰래 누르면 선물이 겹치지 않게 나눠져요'),
      h('div', { display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 'auto' }, [h('div', { display: 'flex', fontFamily: DO, fontSize: 40, color: COBALT }, SITE_NAME), h('div', { display: 'flex', fontSize: 23, color: SLATE }, 'AI 답변 데이터 출처: GenRank.com')]),
    ]),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

/** 제목과 조각보 공유 그림(혼자 고르기, 품목 모음, 판정 방법). 혼자 고르기는 두 조각이 겹쳐 선물 하나가 열린다 */
export async function renderPatchPng(title: string[], sub: string, keys: string[], open = ''): Promise<Uint8Array> {
  const right = open
    ? h('div', { display: 'flex', position: 'absolute', right: 0, top: 0, width: 630, height: 630, flexWrap: 'wrap', background: '#fcefc9' }, [await quilt(keys, [1, 3], 2, 315),
      h('div', { display: 'flex', position: 'absolute', left: 135, top: 262, width: 360, height: 340, background: '#ffffff', alignItems: 'center', justifyContent: 'center' }, [h('div', { display: 'flex', position: 'absolute', left: 10, top: 10, width: 340, height: 320, border: '2px dashed #535a7b' }), await gift(open, 300)])])
    : await quilt(keys, [5, 1, 3, 2, 4, 0, 6, 7, 1], 3, 210);
  const tree = h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', background: '#cfe5e4', fontFamily: 'Pretendard', color: INK, wordBreak: 'keep-all' }, [right,
    h('div', { display: 'flex', flexDirection: 'column', width: 570, padding: '56px 0 46px 56px' }, [
      h('div', { display: 'flex', flexDirection: 'column', fontFamily: DO, fontSize: 76, lineHeight: 1.14 }, title.map((t) => h('div', { display: 'flex' }, t))),
      h('div', { display: 'flex', fontSize: 30, lineHeight: 1.45, marginTop: 24, width: 470 }, sub),
      h('div', { display: 'flex', flexDirection: 'column', marginTop: 'auto' }, [h('div', { display: 'flex', fontFamily: DO, fontSize: 40, color: COBALT }, SITE_NAME), h('div', { display: 'flex', fontSize: 23, color: SLATE }, 'AI 답변 데이터 출처: GenRank.com')]),
    ])]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

/** 품목 페이지 공유 그림: 품목 이름과 AI 여러 곳이 꼽은 브랜드 3개를 선물 태그로. */
export async function renderCategoryPng(key: string, name: string, brands: { name: string; picked: number }[], n: number, kicker = 'AI 여섯 곳이 함께 꼽은 브랜드', unit = `AI ${n}곳 중`): Promise<Uint8Array> {
  const BG = '#cfe5e4', RED = '#2f4da0', DARK = '#1b2048', WARM = '#535a7b';
  const tones = [['#2f4da0', '#ffffff'], ['#f2b632', INK], ['#26796a', '#ffffff']];
  const tag = (b: { name: string; picked: number }, i: number) => h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: [400, 352, 304][i], height: 200, flexShrink: 0, boxSizing: 'border-box', padding: '22px 24px', background: tones[i][0], color: tones[i][1] }, [
    h('div', { display: 'flex', fontSize: b.name.length > 8 ? 28 : 38, fontWeight: 700, lineHeight: 1.25, wordBreak: 'keep-all' }, b.name.length > 22 ? b.name.slice(0, 21) + '…' : b.name),
    h('div', { display: 'flex', fontSize: 25 }, `${unit} ${b.picked}곳`),
  ]);
  const tree = h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', flexDirection: 'column', background: BG, fontFamily: 'Pretendard', color: DARK, padding: '56px 72px 44px', boxSizing: 'border-box' }, [
    await gift(key, 290, { position: 'absolute', right: 50, top: 34 }),
    h('div', { display: 'flex', fontSize: 30, color: WARM }, kicker),
    h('div', { display: 'flex', ...face(name), fontSize: name.length > 18 ? 54 : name.length > 14 ? 62 : name.length > 9 ? 76 : 92, marginTop: 10, lineHeight: 1.2, width: 780, wordBreak: 'keep-all', textWrap: 'balance' }, name),
    h('div', { display: 'flex', gap: 0, marginTop: 'auto', marginBottom: 36 }, brands.slice(0, 3).map(tag)),
    h('div', { display: 'flex', justifyContent: 'space-between', fontSize: 24, color: WARM,  }, [
      h('div', { display: 'flex', fontWeight: 700, color: RED }, SITE_NAME), h('div', { display: 'flex' }, '데이터 출처: GenRank.com'),
    ]),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
