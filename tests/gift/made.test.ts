import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MADE, madePic, madeFor, madeHtml } from '../../src/lib/gift/made.js';
import { buildMade } from '../../src/lib/gift/made-ai';
import { CLUES, OCCASIONS } from '../../src/lib/gift/clues';

describe('만들거나 맞춤 주문하기', () => {
  it('없는 단서나 날을 가리키지 않는다', () => {
    const clues = new Set(CLUES.map((c) => c.key)), occ = new Set(OCCASIONS.map((o) => o.key));
    for (const m of MADE) {
      for (const k of m.clues ?? []) expect(clues.has(k), `${m.key} ${k}`).toBe(true);
      for (const o of m.occ ?? []) expect(occ.has(o), `${m.key} ${o}`).toBe(true);
    }
  });
  it('카드마다 그림이 있다', () => {
    for (const m of MADE) expect(existsSync(`public/gifts/${madePic(m.key)}.webp`), m.key).toBe(true);
  });
  it('남은 날보다 오래 걸리는 것은 빼고, 고른 단서에 맞는 것을 먼저 준다', () => {
    const at = (left: number | null) => madeFor({ aud: 'parents', clues: ['c-tea'], occ: 'jubilee', left }).map((m) => m.key);
    expect(at(null)[0]).toBe('cup');
    expect(at(10)).not.toContain('cup');
    expect(at(10)).toContain('cake');
    expect(at(0)).toEqual([]);
  });
  it('아이 선물에 술이나 어른 것을 권하지 않고, 방에서는 맡은 선물과 이어지는 것만 준다', () => {
    for (const o of OCCASIONS) for (const m of madeFor({ aud: 'kid', clues: ['k-doll', 'k-board'], occ: o.key, left: null })) expect(m.aud).toContain('kid');
    expect(madeFor({ aud: 'parents', clues: ['c-neck'], occ: 'jubilee', left: null, only: true })).toEqual([]);
  });
  it('업체 이름은 AI 답에서만 오고, 여섯 번에 한 번은 나온 것이다', () => {
    const ai = buildMade();
    for (const a of Object.values(ai)) { expect(a.names.length).toBeGreaterThan(0); for (const n of a.names) expect(n.hits * 6).toBeGreaterThanOrEqual(a.tries); }
    expect(madeHtml(madeFor({ aud: 'parents', clues: [], occ: 'jubilee', left: null }), ai, null)).toContain('genrank.com/ko-kr/e/');
  });
});
