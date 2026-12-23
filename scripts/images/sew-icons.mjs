// 친구·아이 단서 그림을 천 조각처럼 그린다(직접 그린 도형, 외부 그림 없음).
// 실행: node scripts/images/sew-icons.mjs [보기.png]  → public/gifts/*.webp
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const K = { r: '#b8324f', b: '#7aa7d6', n: '#34508f', c: '#f4e8cf', y: '#eeb83f', g: '#4f9079', G: '#8dbb8f', w: '#6f4a35', W: '#c69a68', p: '#eba7b8', s: '#c3c8d1', S: '#878e9c', o: '#dc7f48', k: '#3a3f52', v: '#9b86bd' };
const R = (x, y, w, h, r, c, t = '') => ({ c, t, el: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>` });
const C = (x, y, rx, c, ry = rx, t = '') => ({ c, t, el: `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>` });
const P = (d, c, t = '') => ({ c, t, el: `<path d="${d}"/>` });
const L = (d, c, w = 10) => ({ c, line: w, el: `<path d="${d}"/>` });
const eyes = (x, y, g, c = 'k') => [C(x - g, y, 6, c), C(x + g, y, 6, c)];
const star = (x, y, r) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .5 : r; return `${(x + q * Math.cos(a)).toFixed(1)},${(y + q * Math.sin(a)).toFixed(1)}`; }).join('L') + 'Z';
const I = {
  'f-paper': [P('M190 118h70v128q-8 14-16 0t-16 0-16 0-22 0z', 'c'), R(60, 84, 170, 160, 40, 'c'), C(145, 92, 85, 'c', 38), C(145, 92, 30, 'W', 14), L('M70 170h150', 'b', 7), L('M70 200h150', 'b', 7)],
  'f-light': [C(160, 268, 78, 'W', 18), R(148, 190, 24, 78, 8, 'w'), P('M160 48q92 0 92 112 0 36-92 36t-92-36q0-112 92-112z', 'y'), P('M108 122q8-40 40-48', 'c', 'n'), L('M108 122q8-40 40-48', 'c', 10)],
  'f-decor': [L('M150 150q-8-56-40-88', 'g', 9), L('M162 150q4-60 0-104', 'g', 9), L('M174 150q12-50 44-76', 'g', 9), C(104, 60, 25, 'r'), C(162, 46, 27, 'y'), C(222, 72, 24, 'p'), P('M130 138h64q-4 28 26 56 26 34 4 70-10 14-62 14t-62-14q-22-36 4-70 30-28 26-56z', 'b'), L('M100 214h124', 'c', 9)],
  'f-plant': [R(58, 58, 24, 190, 10, 's'), R(58, 46, 204, 34, 14, 'c'), R(92, 80, 140, 10, 4, 'y'), ...[110, 162, 214].flatMap((x) => [L(`M${x} 222v-62`, 'g', 8), P(`M${x} 180q-34 0-32-32 32-2 32 32z`, 'G'), P(`M${x} 166q30-2 28-34-30 0-28 34z`, 'g')]), R(48, 212, 224, 58, 16, 'c'), L('M66 244h188', 'b', 7)],
  'f-robot': [C(160, 186, 118, 'k', 88), C(160, 168, 118, 's', 88), C(160, 158, 88, 'c', 62), C(160, 146, 34, 'n', 22), C(160, 146, 11, 'y', 8), L('M108 192q52 26 104 0', 'S', 7)],
  'f-bowl': [C(160, 232, 122, 'b', 32), C(160, 226, 86, 'c', 20), P('M66 132h188q-4 92-94 92t-94-92z', 'n'), C(160, 132, 94, 'c', 28), C(160, 134, 74, 'b', 17), L('M88 176q72 34 144 0', 'c', 7)],
  'f-spoon': [R(92, 126, 22, 150, 11, 'W'), C(103, 90, 34, 'y', 46), P('M164 42h16l-3 234h-10z', 'w'), P('M200 42h16l-3 234h-10z', 'w'), R(150, 178, 82, 26, 10, 'r')],
  'f-pot': [R(32, 156, 46, 28, 12, 'r'), R(242, 156, 46, 28, 12, 'r'), P('M56 142h208v82q0 38-38 38h-132q-38 0-38-38z', 'r'), P('M50 140q8-56 110-56t110 56z', 'r'), R(46, 128, 228, 22, 11, 'p'), R(140, 58, 40, 32, 12, 'y')],
  'f-pan': [R(214, 128, 88, 30, 14, 'w'), C(134, 172, 108, 'k', 84), C(134, 162, 90, 'S', 66), P('M92 158q-6-38 36-40 46-8 56 26 14 36-28 48-52 14-64-34z', 'c'), C(134, 156, 22, 'y', 19)],
  'f-capsule': [R(70, 252, 186, 26, 12, 'k'), R(70, 74, 84, 190, 20, 'r'), P('M70 92q0-42 42-42h96q40 0 40 42v24h-178z', 'r'), R(178, 110, 40, 22, 6, 'S'), L('M198 134v32', 'w', 8), P('M168 172h62l-6 60q-2 18-25 18t-25-18z', 'c'), L('M230 188q26 4 18 26-8 16-22 10', 'c', 11), R(88, 146, 46, 64, 12, 'b')],
  'f-glass': [C(160, 272, 56, 's', 14), R(153, 184, 14, 86, 6, 's'), P('M104 46h112q18 142-56 146-74-4-56-146z', 'c'), P('M103 102h114q2 80-57 84-59-4-57-84z', 'r')],
  'f-whisky': [R(182, 184, 90, 86, 14, 'c'), P('M190 218h74v36q0 10-10 10h-54q-10 0-10-10z', 'o'), R(94, 40, 44, 36, 8, 'w'), R(98, 70, 36, 50, 8, 'o'), R(56, 108, 120, 164, 24, 'o'), R(70, 154, 92, 74, 8, 'c'), L('M86 180h60', 'r', 8), L('M94 202h44', 'n', 7)],
  'f-hand': [P('M96 60h128l-16 178h-96z', 'G'), R(84, 44, 152, 28, 8, 'g'), R(110, 234, 100, 44, 14, 'c'), R(118, 112, 84, 78, 14, 'c'), P('M160 176q-32-20-30-38 4-16 20-10l10 8 10-8q16-6 20 10 2 18-30 38z', 'p')],
  'f-candle': [P('M160 36q36 40 0 72-36-32 0-72z', 'y'), L('M160 98v32', 'w', 7), R(80, 122, 160, 150, 26, 'v'), C(160, 130, 80, 'c', 22), R(104, 178, 112, 58, 8, 'c'), L('M124 200h72', 'n', 7), L('M136 218h48', 'r', 6)],
  'f-music': [L('M112 116q-2 74 0 98', 'c', 26), L('M208 116q2 74 0 98', 'c', 26), C(102, 106, 40, 'b', 44), C(218, 106, 40, 'b', 44), C(90, 106, 17, 'n', 21), C(230, 106, 17, 'n', 21), R(74, 206, 172, 68, 30, 'n'), L('M88 234h144', 'c', 7), C(160, 252, 7, 'y')],
  'f-pen': [P('M212 40l42 38-126 142-44 14 8-46z', 'n'), P('M92 188l36 32-44 16z', 'y'), P('M212 40l42 38-26 30-42-38z', 'r'), L('M60 268q30-22 58 0t58 0 62 0', 'k', 8)],
  'f-read': [R(68, 38, 184, 244, 24, 'k'), R(88, 60, 144, 178, 8, 'c'), L('M108 92h104', 'S', 8), L('M108 120h104', 'S', 8), L('M108 148h104', 'S', 8), L('M108 176h66', 'S', 8), C(160, 260, 11, 'b'), P('M196 38h30v66l-15-14-15 14z', 'r')],
  'f-ring': [L('M66 50q14 134 94 150 80-16 94-150', 'y', 10), C(160, 202, 15, 'y'), P('M118 226h84l-42 54z', 'b'), P('M134 200h52l16 26h-84z', 'b')],
  'f-scarf': [...[96, 112, 128, 144].map((x) => L(`M${x} 262v26`, 'c', 7)), ...[192, 208, 224, 240].map((x) => L(`M${x} 246v26`, 'c', 7)), P('M176 140h66l8 112h-66z', 'r'), P('M92 140h62l-2 128h-64z', 'r'), P('M52 104q4-62 108-62t108 62q-2 70-108 70t-108-70z', 'r'), C(160, 86, 66, 'c', 24), L('M94 214h54', 'c', 10), L('M93 238h54', 'y', 10), L('M188 200h54', 'c', 10), L('M190 224h54', 'y', 10), L('M84 132q76 34 152 0', 'c', 9)],
  'f-tumbler': [L('M184 74l22-46', 'r', 12), P('M92 92h136l-18 178q-2 12-14 12h-72q-12 0-14-12z', 'g'), R(80, 66, 160, 36, 14, 'c'), P('M98 146h124l-6 58h-112z', 'y')],
  'k-cuddle': [P('M112 116q-46-94-12-96 32 2 42 88z', 'p'), P('M208 116q46-94 12-96-32 2-42 88z', 'p'), C(160, 238, 64, 'p', 50), C(100, 240, 24, 'p', 18), C(220, 240, 24, 'p', 18), C(160, 150, 76, 'p', 64), C(160, 170, 28, 'c', 21), ...eyes(160, 140, 34), C(160, 162, 8, 'r', 6), P('M160 206l-32-16v32zM160 206l32-16v32z', 'b')],
  'k-clothes': [P('M112 56q48 34 96 0l72 48-28 52-28-14v66q-6 46-46 58h-36q-40-12-46-58v-66l-28 14-28-52z', 'y'), P('M116 58q44 34 88 0-10 48-44 48t-44-48z', 'c'), P(star(160, 164, 32), 'r'), ...[138, 160, 182].map((x) => C(x, 250, 6, 'n'))],
  'k-wear': [P('M92 40h136l44 34-26 42-26-12v50h-120v-50l-26 12-26-42z', 'b'), P('M100 172h120l12 108h-54l-18-62-18 62h-54z', 'b'), L('M126 42q34 28 68 0', 'c', 10), ...[[130, 86], [186, 100], [152, 130], [126, 208], [196, 222]].map(([x, y]) => C(x, y, 9, 'c'))],
  'k-lotion': [R(134, 54, 88, 22, 10, 's'), R(150, 66, 24, 44, 6, 's'), R(118, 100, 88, 28, 8, 'c'), R(84, 122, 152, 156, 38, 'G'), C(160, 202, 50, 'c'), ...eyes(160, 194, 18), L('M144 214q16 14 32 0', 'r', 6)],
  'k-block': [R(52, 184, 100, 92, 12, 'r'), R(168, 184, 100, 92, 12, 'b'), R(110, 90, 100, 92, 12, 'y'), P('M160 24l48 62h-96z', 'g'), C(102, 230, 24, 'c'), P(star(218, 232, 28), 'c'), P('M160 164q-34-22-30-40 6-16 20-8l10 8 10-8q14-8 20 8 4 18-30 40z', 'c')],
  'k-sound': [R(48, 62, 224, 204, 22, 'g'), R(62, 74, 98, 180, 10, 'c'), R(160, 74, 98, 180, 10, 'c'), L('M160 80v168', 'W', 7), C(96, 188, 20, 'r', 15), C(134, 178, 20, 'r', 15), L('M112 186v-72l36-10v72', 'r', 9), ...[['y', 184, 112], ['b', 232, 112], ['p', 184, 164], ['G', 232, 164], ['o', 184, 216], ['v', 232, 216]].map(([c, x, y]) => C(x, y, 18, c))],
  'k-ride': [L('M206 76h42', 'k', 14), L('M224 80l10 58', 'S', 12), P('M36 206q0-62 56-62h44l20 22h84q44 4 44 48v18h-248z', 'r'), R(66, 116, 26, 48, 10, 'n'), R(66, 146, 84, 22, 10, 'n'), C(262, 194, 12, 'y'), C(92, 236, 38, 'k'), C(92, 236, 16, 'y'), C(228, 236, 38, 'k'), C(228, 236, 16, 'y')],
  'k-all': [R(76, 170, 26, 106, 8, 'W'), R(218, 170, 26, 106, 8, 'W'), R(44, 144, 232, 46, 18, 'b'), L('M88 140q0-86 72-86t72 86', 'r', 11), C(114, 82, 17, 'y'), C(160, 54, 17, 'g'), C(206, 82, 17, 'v'), R(66, 116, 44, 40, 8, 'o'), C(160, 134, 25, 'p'), P('M214 158l24-46 24 46z', 'g')],
  'k-doll': [C(98, 74, 30, 'W'), C(222, 74, 30, 'W'), C(98, 74, 14, 'c'), C(222, 74, 14, 'c'), C(116, 272, 32, 'W', 22), C(204, 272, 32, 'W', 22), C(160, 220, 72, 'W', 60), C(160, 224, 42, 'c', 38), C(160, 118, 82, 'W', 68), C(160, 142, 34, 'c', 25), ...eyes(160, 108, 36), C(160, 132, 11, 'w', 8), P('M160 186l-38-18v36zM160 186l38-18v36z', 'r')],
  'k-magnet': [P('M62 178h96v96h-96z', 'b'), P('M166 178h96v96h-96z', 'y'), P('M62 170h96l-48-84z', 'r'), P('M166 170h96l-48-84z', 'g'), P('M116 80h92l-46 82z', 'v'), P('M116 72h92l-46-44z', 'o')],
  'k-first': [R(44, 170, 232, 106, 16, 'g'), ...[76, 118, 160, 202, 244].map((x, i) => R(x - 17, 218, 34, 34, 6, ['c', 'y', 'c', 'r', 'c'][i])), P('M76 198l14-60q-16-10-10-28 8-18 24-18t24 18q6 18-10 28l14 60z', 'r'), P('M172 116l44-20 40 26-4 48-44 20-38-28z', 'c'), C(212, 124, 8, 'k', 6), C(190, 146, 7, 'r'), C(232, 158, 7, 'k'), C(216, 172, 7, 'k')],
  'k-figure': [P('M96 138l-44 116 62-18zM224 138l44 116-62-18z', 'r'), R(112, 154, 96, 84, 24, 'b'), R(116, 226, 36, 50, 12, 'n'), R(168, 226, 36, 50, 12, 'n'), C(92, 176, 20, 'b'), C(228, 176, 20, 'b'), C(160, 98, 66, 'c', 58), P('M94 96q2-60 66-60t66 60q-32-22-66-22t-66 22z', 'k'), ...eyes(160, 106, 25), L('M148 126q12 10 24 0', 'r', 6), P(star(160, 190, 24), 'y')],
  'k-board': [P('M54 116h212v152q0 10-10 10h-192q-10 0-10-10z', 'r'), R(44, 88, 232, 44, 12, 'r'), R(80, 156, 160, 94, 10, 'c'), C(116, 202, 24, 'y'), P('M148 226l24-46 24 46z', 'g'), R(200, 180, 30, 44, 5, 'b'), P('M124 88l10-38 38 10-8 28z', 'c'), P('M178 88l-4-44h38v44z', 'v')],
  'k-game': [P('M84 96h152q58 0 62 94 2 64-34 64-26 0-44-38h-120q-18 38-44 38-36 0-34-64 4-94 62-94z', 'n'), P('M86 128h22v20h20v22h-20v20h-22v-20h-20v-22h20z', 'c'), C(224, 134, 12, 'y'), C(224, 184, 12, 'r'), C(198, 159, 12, 'g'), C(250, 159, 12, 'b'), R(140, 128, 40, 12, 6, 's')],
  'k-style': [P('M112 58h96l56 38 18 124-42 8-14-60v102h-132v-102l-14 60-42-8 18-124z', 'g'), P('M112 58q48 74 96 0l-8 60q-40 26-80 0z', 'y'), L('M160 132v134', 'c', 8), L('M138 120v38', 'c', 7), L('M182 120v38', 'c', 7), R(108, 206, 40, 42, 8, 'G'), R(172, 206, 40, 42, 8, 'G')],
  'k-lamp': [C(116, 268, 74, 'n', 17), L('M116 258l-26-104 88-72', 'y', 15), C(90, 154, 14, 'r'), P('M152 58l48-34 72 78q-34 48-88 40z', 'r'), P('M184 142q54 8 88-40l16 24q-26 56-88 54z', 'c')],
};
const patch = (o) => o.t === 'n' ? '' : o.line
  ? `<g fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#felt)"><g stroke="${K[o.c]}" stroke-width="${o.line}">${o.el}</g></g>${o.line > 9 ? `<g fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="7 6">${o.el}</g>` : ''}`
  : `<g class="p" fill="${K[o.c]}" filter="url(#felt)">${o.el}</g><g class="st" data-c="${o.c}">${o.el}</g>`;
const svg = (k) => `<svg id="${k}" viewBox="0 0 320 320" width="320" height="320"><g filter="url(#edge)">${I[k].map(patch).join('')}</g></svg>`;
const keys = Object.keys(I);
const html = `<style>body{margin:0;width:1920px;display:flex;flex-wrap:wrap}svg{display:block}</style>
<svg width="0" height="0" style="position:absolute"><defs>
<filter id="felt" filterUnits="userSpaceOnUse" x="0" y="0" width="320" height="320" color-interpolation-filters="sRGB">
 <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="5" result="s"/>
 <feTurbulence type="fractalNoise" baseFrequency=".28 .34" numOctaves="3" seed="8" result="n"/>
 <feDiffuseLighting in="n" surfaceScale="2.1" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting>
 <feComposite in="s" in2="l" operator="arithmetic" k1="1.12" k2=".06" result="t"/><feComposite in="t" in2="s" operator="in" result="f"/>
 <feMorphology in="s" operator="erode" radius="3" result="e"/><feGaussianBlur in="e" stdDeviation="4" result="eb"/><feComposite in="s" in2="eb" operator="out" result="rim"/>
 <feColorMatrix in="rim" values="0 0 0 0 .12 0 0 0 0 .08 0 0 0 0 .1 0 0 0 .42 0" result="rd"/>
 <feMerge result="m"><feMergeNode in="f"/><feMergeNode in="rd"/></feMerge>
 <feDropShadow in="m" dx="1.5" dy="3" stdDeviation="2" flood-color="#2a1a20" flood-opacity=".42"/>
</filter>
<filter id="edge" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
 <feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 6 -2.4" result="a"/><feMorphology in="a" operator="dilate" radius="7"/><feGaussianBlur stdDeviation="2.5"/><feComponentTransfer result="d"><feFuncA type="linear" slope="5" intercept="-2"/></feComponentTransfer>
 <feFlood flood-color="#fbf4e4"/><feComposite in2="d" operator="in" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter></defs></svg>${keys.map(svg).join('')}
<script>for (const g of document.querySelectorAll('.st')) { const e = g.firstChild, b = e.getBBox(), m = Math.min(b.width, b.height); if (m < 26) { g.remove(); continue; }
 const i = Math.min(8, m * .13), x = (b.width - 2 * i) / b.width, y = (b.height - 2 * i) / b.height;
 e.setAttribute('transform', 'translate(' + (b.x + i - b.x * x) + ' ' + (b.y + i - b.y * y) + ') scale(' + x + ' ' + y + ')');
 g.setAttribute('fill', 'none'); g.setAttribute('stroke', 'cys'.includes(g.dataset.c) ? '#a9824f' : '#fff6e2'); g.setAttribute('stroke-opacity', '.85'); g.setAttribute('stroke-width', '2.4'); g.setAttribute('stroke-dasharray', '8 6'); g.setAttribute('stroke-linecap', 'round'); }</script>`;
const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 1920, height: 1920 } });
await pg.setContent(html);
const sheet = process.argv[2] ?? `${process.env.TMPDIR ?? '/tmp'}/sew.png`;
await pg.screenshot({ path: sheet, omitBackground: true });
await br.close();
execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\ns=Image.open(sys.argv[1]).convert('RGBA')\nfor i,k in enumerate(sys.argv[2:]): s.crop((i%6*320,i//6*320,i%6*320+320,i//6*320+320)).save(f'public/gifts/{k}.webp', quality=86, method=6)`, sheet, ...keys]);
console.log(keys.length, '개');
