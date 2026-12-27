import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { GIFTS } from '../../src/lib/gift/gifts';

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

import { readdirSync } from 'node:fs';
it('README가 마지막 마이그레이션 번호까지 안내한다', () => {
  const last = readdirSync('supabase/migrations').sort().at(-1)!.slice(0, 4);
  expect(readFileSync('README.md', 'utf8')).toContain(`→ ${last}`);
});
it('가족 결과가 개인별 1순위를 내려보내지 않는다', () => {
  const sql = readFileSync('supabase/migrations/0009_overlap_only.sql', 'utf8');
  expect(sql.split('function public.pb_overlap')[0]).not.toContain("'first'");
});

it('setup.sql은 migrations를 순서대로 모두 담는다', () => {
  const dir = 'supabase/migrations', want = readdirSync(dir).sort().map((f) => `\n-- ${f}\n${readFileSync(`${dir}/${f}`, 'utf8')}`).join('') + `\n-- scores.sql\n${readFileSync('supabase/scores.sql', 'utf8')}`;
  expect(readFileSync('supabase/setup.sql', 'utf8').split('\n').slice(1).join('\n')).toBe(want);
});

import { scoresSql } from '../../scripts/db/scores';
it('나누는 식의 AI 점수(scores.sql)는 지금 데이터로 계산한 값이다', () => {
  expect(readFileSync('supabase/scores.sql', 'utf8')).toBe(scoresSql());
});
