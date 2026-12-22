import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { GIFTS } from '../src/lib/gifts';

describe('pickbox sql', () => {
  const sql = readFileSync('supabase/migrations/0002_pickbox_batch.sql', 'utf8');
  it('gift price ranges in the database match gifts.ts', () => {
    const rows = [...sql.matchAll(/\('(products-[a-z-]+)',(\d+),(\d+),\d+\)/g)].map((m) => ({ key: m[1], min: Number(m[2]), max: Number(m[3]) }));
    expect(rows).toEqual(GIFTS.map(({ key, min, max }) => ({ key, min, max })));
  });
  it('no function returns other members picks before assignment', () => {
    expect(sql).toMatch(/'pick', case when r\.status = 'done' then m\.pick end/);
    expect(sql).not.toMatch(/'nicknames'/);
  });
});

import { loadAll } from '../src/lib/load';
import { buildGifts } from '../src/lib/gifts';
describe('pickbox ai strength', () => {
  it('gifts.ai in 0005 matches top-3 AI votes from the data', () => {
    const sql = readFileSync('supabase/migrations/0005_fair_assign.sql', 'utf8');
    const db: Record<string, number> = Object.fromEntries([...sql.matchAll(/\('(products-[a-z-]+)',(\d+)\)/g)].map((m) => [m[1], Number(m[2])]));
    for (const m of readFileSync('supabase/migrations/0007_monitors.sql', 'utf8').matchAll(/set ai = (\d+) where key = '([a-z-]+)'/g)) db[m[2]] = Number(m[1]);
    for (const g of buildGifts(loadAll().map((x) => x.consensus))) expect(db[g.key]).toBe(g.top.reduce((s, b) => s + b.picked, 0));
  });
});
