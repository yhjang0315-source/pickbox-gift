// 예시 방(/r?demo=1)의 결과가 실제 나누기 함수의 결과와 같은지 본다. 단서나 식을 바꿨으면 DEMO_WRITE=1 로 다시 만든다.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const FILE = 'src/lib/gift/demo.json';
// 점수가 같아 갈릴 수 있는 조합은 쓰지 않는다(누가 무엇을 맡을지 매번 같아야 한다)
const ROOMS = [
  { aud: 'parents', occ: 'seollal', title: '엄마 선물', who: [['큰딸', ['c-hike', 'c-warm', 'c-neck'], 200000, 500000], ['둘째 사위', ['c-neck', 'c-ginseng', 'c-coffee'], 100000, 200000], ['막내', ['c-neck', 'c-coffee', 'c-tea'], 50000, 100000]] },
  { aud: 'friend', occ: 'house', title: '친구 선물', who: [['민지', ['f-paper', 'f-decor', 'f-glass'], 100000, 200000], ['수현', ['f-paper', 'f-plant', 'f-pot'], 50000, 100000], ['지훈', ['f-whisky', 'f-pot', 'f-light'], 30000, 50000]] },
  { aud: 'kid', occ: 'child', title: '조카 선물', who: [['이모', ['k-doll', 'k-figure', 'k-first'], 50000, 100000], ['삼촌', ['k-doll', 'k-first', 'k-magnet'], 30000, 50000], ['고모', ['k-magnet', 'k-doll', 'k-figure'], 100000, 200000]] },
] as const;

it('예시 방 세 개는 실제로 나눈 결과다', async () => {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec('create role anon; create role authenticated; create role service_role; create schema extensions; create extension pgcrypto schema extensions;');
  await db.exec(readFileSync('supabase/setup.sql', 'utf8'));
  const one = async (sql: string, a: unknown[]) => (await db.query<{ r: any }>(`select ${sql} as r`, a)).rows[0].r;
  const out = [];
  for (const { aud, occ, title, who } of ROOMS) {
    const { room, owner } = await one('public.pb_create_room($1, $2, $3, $4)', [title, occ, null, aud]);
    const tokens: string[] = [];
    for (const [n, k, lo, hi] of who) tokens.push((await one('public.pb_join($1, $2, $3, $4, $5)', [room, n, k, lo, hi])).token);
    await one('public.pb_assign($1, $2)', [room, owner]);
    out.push({ aud, occ, title, people: await Promise.all(tokens.map(async (t) => ({ me: await one('public.pb_me($1, $2)', [room, t]), mates: await one('public.pb_mates($1, $2)', [room, t]) }))) });
  }
  if (process.env.DEMO_WRITE) writeFileSync(FILE, JSON.stringify(out, null, 1) + '\n');
  expect(JSON.parse(readFileSync(FILE, 'utf8'))).toEqual(out);
  for (const r of out) {
    expect(new Set(r.people.map((p) => p.me.pick)).size).toBe(3);
    expect(r.people[0].me.plain).toBeTruthy(); expect(r.people[0].me.plain).not.toBe(r.people[0].me.pick); // 첫 사람은 AI 답으로 담당이 바뀐 예
    expect(r.people[0].mates.spare).toBe(1);
  }
}, 60000);
