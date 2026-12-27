import { expect, it } from 'vitest';
import { loadAll } from '../../src/lib/genrank/load';
import { buildClues } from '../../src/lib/gift/clues';
import { overlaps, trioOverlap } from '../../src/lib/gift/overlap';
const T = { a: 4, b: 4, c: 4, d: 4 };
it('모든 답에 든 이름은 언제나 겹치고, AI 둘만 말한 이름은 셋이 겹칠 수 없다', () => {
  expect(trioOverlap({ trials: T, brands: [{ name: '가', slug: 'x', by: T }] }).p).toBe(1);
  expect(trioOverlap({ trials: T, brands: [{ name: '가', slug: 'x', by: { a: 4, b: 4 } }] }).p).toBe(0);
});
it('AI 셋을 고르는 경우마다 확률을 평균 낸다', () => {
  // 네 AI의 비율 1, 1, 1/2, 0 → 셋을 고르는 네 경우 가운데 하나만 1/2
  expect(trioOverlap({ trials: T, brands: [{ name: '가', slug: 'x', by: { a: 4, b: 4, c: 2 } }] }).p).toBeCloseTo(0.125);
});
it('실제 기록에서 온수매트는 겹치기 쉬운 쪽, 미니 크로스백은 안 겹치는 쪽에 있다', () => {
  const list = overlaps(buildClues(loadAll())),
    at = (k: string) => list.findIndex((x) => x.c.key === k);
  expect(list.every((x) => x.p >= 0 && x.p <= 1)).toBe(true);
  expect(at('c-warm')).toBeLessThan(10);
  expect(at('c-bag')).toBeGreaterThan(40);
});
