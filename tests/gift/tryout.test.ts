import { expect, it } from 'vitest';
import { OTHERS, share } from '../../src/lib/gift/tryout';
const T = ['c-warm', 'c-neck', 'c-coffee', 'c-damp', 'c-hike', 'c-tea'],
  others = OTHERS.map((o) => o.picks);
it('무엇을 하나나 둘 골라도 셋이 서로 다른 선물을, 각자 고른 것 안에서 맡는다', () => {
  for (const a of T)
    for (const b of T) {
      const mine = a === b ? [a] : [a, b],
        { got } = share([mine, ...others], { 'c-warm': 24 }, 24);
      expect(new Set(got).size).toBe(3);
      [mine, ...others].forEach((p, i) => expect(p).toContain(got[i]));
    }
});
it('먼저 고른 것끼리 같을 때만 겹쳤다고 한다', () => {
  expect(share([['c-warm'], ...others], {}, 24).clash).toBe(true);
  expect(share([['c-hike', 'c-warm'], ...others], {}, 24).clash).toBe(false);
});
