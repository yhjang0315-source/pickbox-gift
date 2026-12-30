import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadAll } from '../../src/lib/genrank/load';
import { audOf, buildClues } from '../../src/lib/gift/clues';
import { DUO, shared } from '../../src/lib/gift/duo';

const all = buildClues(loadAll()),
  of = (k: string) => all.find((c) => c.key === k)!,
  cells = JSON.parse(readFileSync('data/clue_cells.json', 'utf8'));

it('첫 화면 예시의 같은 이름과 횟수는 GenRank 기록 그대로다', () => {
  const s = shared(of(DUO[0]).brands, of(DUO[1]).brands)!;
  expect(s).toBeTruthy();
  [DUO[0], DUO[1]].forEach((k, i) => {
    const raw = cells[of(k).q].brands.find((b: { slug: string }) => b.slug === s.slug);
    expect(Object.values<number>(raw.by).reduce((a, b) => a + b, 0)).toBe(s.hits[i]);
  });
  // 나눈 뒤에는 저마다 1위 이름이 다르다
  expect(of(DUO[0]).brands[0].slug).not.toBe(of(DUO[1]).brands[0].slug);
});
it('이름이 달라도 비슷하다고 합치지 않고, 한 AI만 답한 이름은 세지 않는다', () => {
  const b = (slug: string, hits: number, n: number) => ({ slug, name: slug, hits, n });
  expect(shared([b('오설록', 5, 3)], [b('오설록-티', 7, 3)])).toBeUndefined();
  expect(shared([b('a', 9, 1)], [b('a', 9, 4)])).toBeUndefined();
  expect(shared([b('a', 9, 2), b('b', 8, 3)], [b('a', 3, 2), b('b', 7, 2)])!.slug).toBe('b');
});
it('같은 이름이 나오는 짝은 드물다: 받는 분이 같은 단서끼리만 견준다', () => {
  const n = all.flatMap((x, i) => all.slice(i + 1).filter((y) => audOf(x.key) === audOf(y.key)).map((y) => shared(x.brands, y.brands))).filter(Boolean).length;
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(40);
});
it('예시에서 고를 수 있는 단서는 실제로 나눠도 고른 사람이 맡는다', async () => {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec('create role anon; create role authenticated; create role service_role; create schema extensions; create extension pgcrypto schema extensions;');
  await db.exec(readFileSync('supabase/setup.sql', 'utf8'));
  const one = async (sql: string, a: unknown[]) => (await db.query<{ r: any }>(`select ${sql} as r`, a)).rows[0].r;
  for (const a of DUO)
    for (const b of DUO.filter((k) => k !== a)) {
      await db.exec('delete from public.hits'); // 한 시간 제한에 걸리지 않게 비운다
      const { room, owner } = await one('public.pb_create_room($1, $2, $3, $4)', ['조카 선물', 'child', null, 'kid']);
      const tokens: string[] = [];
      for (const [who, k] of [['이모', a], ['삼촌', b]]) tokens.push((await one('public.pb_join($1, $2, $3, $4, $5)', [room, who, [k], 0, null])).token);
      await one('public.pb_assign($1, $2)', [room, owner]);
      const got = await Promise.all(tokens.map(async (t) => (await one('public.pb_me($1, $2)', [room, t])).pick));
      expect(got).toEqual([a, b]);
    }
}, 60000);
