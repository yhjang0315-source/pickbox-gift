import { describe, it, expect } from 'vitest';
import { GIFTS, buildGifts, fitsBudget, priceLabel } from '../src/lib/gifts';
import { loadAll } from '../src/lib/load';

describe('gifts', () => {
  const views = buildGifts(loadAll().map((x) => x.consensus));
  it('every gift category has data and at least one AI-majority brand', () => {
    expect(views).toHaveLength(GIFTS.length);
    for (const v of views) expect(v.top.length).toBeGreaterThan(0);
  });
  it('top brands are picked by at least half the AIs, hidden by 1-2', () => {
    for (const v of views) {
      for (const b of v.top) expect(b.picked).toBeGreaterThanOrEqual(Math.ceil(v.models / 2));
      for (const b of v.hidden) expect(b.picked).toBeLessThanOrEqual(2);
    }
  });
  it('drops noise rows', () => {
    expect(views.flatMap((v) => [...v.top, ...v.hidden]).some((b) => b.name === 'USP Verified Mark')).toBe(false);
  });
  it('budget overlap', () => {
    const g = { key: 'x', label: 'x', min: 50000, max: 100000 };
    expect(fitsBudget(g, 0, 30000)).toBe(false);
    expect(fitsBudget(g, 0, 50000)).toBe(true);
    expect(fitsBudget(g, 100000, null)).toBe(true);
    expect(fitsBudget(g, 150000, null)).toBe(false);
    expect(priceLabel(g)).toBe('대략 5만~10만원');
  });
});

import { loadAll as la } from '../src/lib/load';
import { buildGifts as bg, NOT_BRANDS } from '../src/lib/gifts';
it('budget questions: each gift has at least one, with 2+ real brands', () => {
  const all = la();
  for (const g of bg(all.map((x) => x.consensus), Object.fromEntries(all.map((x) => [x.consensus.key, x.questions])))) {
    expect(g.asks.length).toBeGreaterThan(0);
    for (const a of g.asks) { expect(a.brands.length).toBeGreaterThanOrEqual(2); for (const b of a.brands) expect(NOT_BRANDS.has(b.name)).toBe(false); }
  }
});
