import { afterEach, expect, it, vi } from 'vitest';
import { drawResult, toneOf } from '../../src/scripts/room-image.js';
import { AUDS, OCCASIONS, buildClues, pickHtml, rareGlyph } from '../../src/lib/gift/clues';
import { loadAll } from '../../src/lib/genrank/load';

afterEach(() => vi.unstubAllGlobals());

it('몇 명이 나누든 그림이 만들어진다', async () => {
  const wrote: string[] = [];
  const x = { measureText: (t: string) => ({ width: t.length * 20 }), fillText: (t: string) => wrote.push(t), fillRect() {}, strokeRect() {}, setLineDash() {}, drawImage() {} };
  const cv = { width: 0, height: 0, getContext: () => x, toBlob: (f: (b: string) => void) => f('png') };
  vi.stubGlobal('document', { fonts: { load: async () => [] }, createElement: () => cv }); vi.stubGlobal('Image', class { decode = async () => {}; });
  let before = 0;
  for (const n of [1, 5, 12]) {
    const rows = Array.from({ length: n }, (_, i) => ({ name: `사람${i}`, state: '준비 중' }));
    expect(await drawResult({ head: 'ㄱ', sub: 'ㄴ', note: '', site: 's', img: 'x', rows })).toBe('png');
    expect(cv.height).toBeGreaterThan(before); before = cv.height;
    for (const r of rows) expect(wrote).toContain(r.name);
  }
  for (let i = 0; i < 20; i++) { expect(toneOf(i)).toHaveLength(2); if (i) expect(toneOf(i)).not.toEqual(toneOf(i - 1)); }
});

it('사람에게 안 맞는 날은 보이지 않는다', () => {
  const people = AUDS.find((a) => a.key === 'friend')!.who, days = (w: string) => OCCASIONS.filter((o) => o.aud.includes('friend') && (!o.who || o.who.includes(w))).map((o) => o.key);
  for (const o of OCCASIONS) for (const w of o.who ?? []) expect(people, `${o.key} ${w}`).toContain(w);
  for (const k of ['love', 'anniv', 'couple', 'valentine', 'teacher']) expect(days('직장 동료')).not.toContain(k);
  expect(days('연인')).toContain('love'); expect(days('선생님')).toContain('teacher');
});

it('1위가 3분의 1 이하이거나 공동 1위면 하나로 정하지 않고 후보를 나란히 둔다', () => {
  for (const c of buildClues(loadAll())) {
    const split = c.brands[0].hits <= c.tries / 3, tied = c.brands[1]?.hits === c.brands[0].hits;
    expect(pickHtml(c).includes('이 중에서 골라'), c.key).toBe(split && c.brands.length > 1);
    expect(pickHtml(c).includes('공동 1위가'), c.key).toBe(!split && tied);
  }
});

it('제목 글꼴에 없는 글자를 알아본다', () => { expect(rareGlyph('프릳츠')).not.toBe(''); expect(rareGlyph('정관장 LG 틔운')).toBe(''); });
