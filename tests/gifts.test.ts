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

import { buildClues, buildVariants, clueStrength, CLUES, CLUE_GROUPS, OCCASIONS, SEASON } from '../src/lib/clues';
import { readFileSync } from 'node:fs';
describe('clues', () => {
  const clues = buildClues(loadAll());
  it('단서마다 AI 두 곳 이상이 함께 답한 것이 2개 이상', () => {
    for (const c of clues) { expect(c.brands.length, c.key).toBeGreaterThanOrEqual(2); for (const b of c.brands) expect(b.n).toBeGreaterThanOrEqual(2); }
    expect(new Set(CLUES.map((c) => c.key)).size).toBe(CLUES.length);
    for (const c of CLUES) expect(CLUE_GROUPS).toContain(c.group);
  });
  it('모든 예산에서 맞는 단서가 3개 이상', () => {
    for (const [lo, hi] of [[0, 30000], [30000, 50000], [50000, 100000], [100000, 200000], [200000, 500000], [500000, null]] as [number, number | null][])
      expect(CLUES.filter((c) => c.max >= lo && (hi === null || c.min <= hi)).length).toBeGreaterThanOrEqual(3);
  });
  it('DB 단서표(0012)가 clues.ts와 같다', () => {
    const sql = readFileSync('supabase/migrations/0012_clue_handover.sql', 'utf8');
    const db = [...sql.matchAll(/\('(c-[a-z]+)',(\d+),(\d+),(\d+),(\d+),true\)/g)].map((m) => [m[1], ...m.slice(2).map(Number)]);
    expect(db).toEqual(clues.map((c, i) => [c.key, c.min, c.max, i + 1, clueStrength(c)]));
  });
  it('철과 때(0016)가 clues.ts와 같다', () => {
    const sql = readFileSync('supabase/migrations/0016_occasion.sql', 'utf8'), nums = (t: string) => (t ? t.split(',').map(Number) : []);
    expect(Object.fromEntries([...sql.matchAll(/\('(c-[a-z]+)','\{([\d,]*)\}'::int\[\],'\{([\d,]*)\}'::int\[\]\)/g)].map((m) => [m[1], { on: nums(m[2]), off: nums(m[3]) }]))).toEqual(SEASON);
    expect([...sql.matchAll(/\('(c-[a-z]+)','(holiday|party)',(\d+),(\d+),(\d+)\)/g)].map((m) => [m[1], m[2], ...m.slice(3).map(Number)]))
      .toEqual(buildVariants(loadAll()).map((v) => [v.key, v.tag, v.min, v.max, clueStrength(v)]));
    for (const v of buildVariants(loadAll())) expect(v.brands.length).toBeGreaterThanOrEqual(2);
    for (const o of OCCASIONS) expect(sql).toContain(`'${o.key}'`);
    for (const s of Object.values(SEASON)) expect(s.on.filter((m) => s.off.includes(m))).toEqual([]);
  });
  it('어느 달이든 철에 맞거나 안 타는 단서가 열 개 이상', () => {
    for (let m = 1; m <= 12; m++) expect(CLUES.filter((c) => !SEASON[c.key]?.off.includes(m)).length).toBeGreaterThanOrEqual(10);
  });
});
