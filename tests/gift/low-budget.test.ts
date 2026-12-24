import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DEAR, HIGH, LUXE, buildClues, lowPick } from '../../src/lib/gift/clues';
import { loadAll } from '../../src/lib/genrank/load';

const room = readFileSync('src/scripts/room.js', 'utf8');
const fitLow = (g: unknown, hi: number | null) => new Function('g', 'me', `${room.match(/const lowOf = .*;/)![0]} ${room.match(/const fitLow = .*;/)![0]} return fitLow(g);`)(g, { hi });

it('예산이 낮으면 선물방 결과에서도 값이 높은 편인 이름을 빼고, 넉넉하면 그대로 둔다', () => {
  const views = buildClues(loadAll()), low = views.filter((c) => lowPick(c));
  expect(low.map((c) => c.key)).toContain('f-candle');
  for (const c of low) {
    const tiers = lowPick(c)!, g = { picks: ['원래'], duel: '원래', low: tiers }, top = tiers.at(-1)!.under;
    for (const hi of [30000, 50000, 100000, 200000]) {
      const f = fitLow(g, hi);
      if (hi > top) { expect(f).toBe(g); continue; }
      expect(f.picks).not.toContain('원래');
      for (const n of f.picks) for (const [set, under] of [[LUXE, 200000], [HIGH, 100000], [DEAR, 50000]] as const) if (hi <= under) expect(set.has(n), `${c.key} ${hi} ${n}`).toBe(false);
    }
    expect(fitLow(g, null)).toBe(g);
  }
  const at = (key: string, hi: number) => fitLow({ picks: [], low: lowPick(views.find((c) => c.key === key)!) }, hi).picks.join();
  expect(at('f-candle', 50000)).not.toContain('딥티크');
  expect(at('f-whisky', 200000)).not.toMatch(/블루 라벨|로얄 살루트|21년/);
  expect(at('f-music', 100000)).toMatch(/앤커|QCY/);
  expect(at('f-music', 100000)).not.toMatch(/에어팟 프로|버즈4 프로|1000XM|보스/);
  expect(at('f-pot', 100000)).not.toMatch(/스타우브|르크루제/);
  // 살 것 상자를 그리는 곳이 이 규칙을 지나야 한다
  expect(room).toContain('const g = fitLow(byKey[me.pick]);\n  const rank');
});
