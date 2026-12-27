import { expect, it } from 'vitest';
import { loadAll } from '../../src/lib/genrank/load';
import { buildClues } from '../../src/lib/gift/clues';
import { AIS, family, together, verdict } from '../../src/lib/gift/family';
import { familyGifts, overlaps } from '../../src/lib/gift/overlap';
const clues = buildClues(loadAll()),
  gifts = familyGifts(clues),
  at = (...ids: string[]) => ids.map((id) => AIS.findIndex((a) => a.id === id));
it('사람마다 쓰는 AI에서 그 이름이 나온 비율을 곱한다', () => {
  expect(together([['가', 'x', '420000']], [0, 1]).p).toBe(0.5);
  expect(together([['가', 'x', '420000']], [1, 1]).p).toBe(0.25);
  expect(together([['가', 'x', '420000']], [0, 2]).p).toBe(0);
});
it('줄인 기록으로 계산해도 AI 셋의 평균이 겹침 순위와 같다', () => {
  const trios: number[][] = [];
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) for (let k = j + 1; k < 6; k++) trios.push([i, j, k]);
  for (const x of overlaps(clues)) {
    const names = gifts.find((g) => g.key === x.c.key)!.names,
      best = Math.max(0, ...names.map((n) => trios.reduce((s, t) => s + together([n], t).p, 0) / trios.length));
    expect(best).toBeCloseTo(x.p);
  }
});
it('부모님 선물은 셋이 같은 AI를 쓸 때 더 잘 겹친다', () => {
  const same = family(gifts, 'parents', at('gem', 'gem', 'gem')).avg;
  expect(same).toBeGreaterThan(family(gifts, 'parents', at('gpt', 'gem', 'nav')).avg);
});
it('첫 화면 문장은 겹친 만큼만 말한다', () => {
  expect(verdict('온수매트', ['가', '가', '가'])).toBe('셋 다 가 온수매트예요');
  expect(verdict('커피', ['가', '나', '가'])).toContain('둘은 이름까지 가');
  expect(verdict('커피', ['', '나', ''])).toContain('이름은 달라도');
});
