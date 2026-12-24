import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DEAR, HIGH, LUXE, buildClues, lowPick } from '../../src/lib/gift/clues';
import { loadAll } from '../../src/lib/genrank/load';

const room = readFileSync('src/scripts/room.js', 'utf8');
const fitLow = (g: unknown, hi: number | null) => new Function('g', 'me', `${room.match(/const fitLow = .*;/)![0]} return fitLow(g);`)(g, { hi });

it('예산이 낮으면 선물방 결과에서도 값이 높은 편인 이름을 빼고, 넉넉하면 그대로 둔다', () => {
  const views = buildClues(loadAll()), low = views.filter((c) => lowPick(c));
  expect(low.map((c) => c.key)).toContain('f-candle');
  for (const c of low) {
    const g = { picks: ['원래'], duel: '원래', low: lowPick(c)! };
    for (const n of fitLow(g, g.low.under).picks) expect((g.low.under === 200000 ? LUXE : g.low.under === 100000 ? HIGH : DEAR).has(n)).toBe(false);
    expect(fitLow(g, g.low.under).picks).not.toContain('원래');
    expect(fitLow(g, g.low.under + 10000)).toBe(g); expect(fitLow(g, null)).toBe(g);
  }
  expect(lowPick(views.find((c) => c.key === 'f-candle')!)!.picks).not.toContain('딥티크');
  expect(lowPick(views.find((c) => c.key === 'f-whisky')!)!.picks.join()).not.toMatch(/블루 라벨|로얄 살루트|21년/);
  // 살 것 상자를 그리는 곳이 이 규칙을 지나야 한다
  expect(room).toContain('const g = fitLow(byKey[me.pick]);\n  const rank');
});
