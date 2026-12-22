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
