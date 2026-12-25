import { expect, it } from 'vitest';
import { loadAll } from '../../src/lib/genrank/load';
import { buildClues } from '../../src/lib/gift/clues';
import { DAILY_USE, MEMO } from '../../src/lib/gift/ways';

it('기준에 넣은 단서가 모두 있고, 순위는 많이 나온 순으로 다섯까지다', () => {
  const clues = buildClues(loadAll()), keys = new Set(clues.map((c) => c.key));
  for (const k of [...MEMO, ...DAILY_USE]) expect(keys.has(k), k).toBe(true);
  for (const c of clues) {
    expect(c.five.length).toBeLessThanOrEqual(5);
    expect(c.five[0].name).toBe(c.brands[0].name);
    c.five.slice(1).forEach((b, i) => expect(b.hits).toBeLessThanOrEqual(c.five[i].hits));
  }
});
