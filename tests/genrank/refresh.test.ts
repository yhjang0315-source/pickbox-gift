import { describe, expect, it } from 'vitest';
import { planRefresh } from '../../src/lib/genrank/refresh';

const cats = [{ key: 'tea', slugs: ['q1', 'q2'] }, { key: 'wine', slugs: ['q3'] }];
describe('새 주 자료 이어 받기', () => {
  it('새 주가 나오면 처음부터, 나누기에 쓰는 질문을 먼저 받는다', () => {
    expect(planRefresh('2026-12-27', { week: '2026-12-20', done: ['q1', '/tea'] }, ['q3'], cats)).toEqual({ done: [], slugs: ['q3', 'q1', 'q2'], cats: ['tea', 'wine'] });
  });
  it('같은 주면 받은 것은 건너뛴다', () => {
    expect(planRefresh('2026-12-27', { week: '2026-12-27', done: ['q3', 'q1', '/tea'] }, ['q3'], cats)).toEqual({ done: ['q3', 'q1', '/tea'], slugs: ['q2'], cats: ['wine'] });
    expect(planRefresh('2026-12-27', { week: '2026-12-27', done: ['q1', 'q2', 'q3', '/tea', '/wine'] }, [], cats)).toMatchObject({ slugs: [], cats: [] });
  });
});
