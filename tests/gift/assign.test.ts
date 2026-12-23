// 나누기 함수를 진짜 Postgres(PGlite, 메모리)에 설치해 돌려 본다. 글자 대조가 아니라 결과를 본다.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLUES } from '../../src/lib/gift/clues';

type Who = [name: string, ranking: string[], lo: number, hi: number | null];
let db: PGlite;
const one = async (sql: string, args: unknown[] = []) => (await db.query<{ r: any }>(`select ${sql} as r`, args)).rows[0].r;
async function room(who: Who[], occ: string | null = null, day: string | null = null, aud = 'parents') {
  const { room: id, owner } = await one('public.pb_create_room($1, $2, $3, $4)', ['시험 선물', occ, day, aud]);
  const tokens: string[] = [];
  for (const [n, k, lo, hi] of who) tokens.push((await one('public.pb_join($1, $2, $3, $4, $5)', [id, n, k, lo, hi])).token);
  return { id, owner, tokens, assign: () => one('public.pb_assign($1, $2)', [id, owner]) as Promise<number>,
    rows: async () => (await db.query<{ nickname: string; pick: string; plain: string; ranking: string[] }>('select nickname, pick, plain, ranking from public.members where room_id = $1 order by id', [id])).rows };
}
const min = (k: string) => CLUES.find((c) => c.key === k)!.min;

describe('pb_assign을 실제로 실행', () => {
  beforeAll(async () => {
    db = await PGlite.create({ extensions: { pgcrypto } });
    await db.exec('create role anon; create role authenticated; create role service_role; create schema extensions; create extension pgcrypto schema extensions;');
    await db.exec(readFileSync('supabase/setup.sql', 'utf8'));
  }, 60000);

  it('모두 같은 단서를 눌러도 여섯 명이 하나씩, 겹침 0개', async () => {
    const r = await room(Array.from({ length: 6 }, (_, i) => [`가족${i}`, ['c-ginseng', 'c-neck', 'c-tea'], 50000, 100000] as Who));
    expect(await r.assign()).toBe(6);
    const picks = (await r.rows()).map((x) => x.pick);
    expect(new Set(picks).size).toBe(6);
    expect(picks).toEqual(expect.arrayContaining(['c-ginseng', 'c-neck', 'c-tea']));
  });
  it('예산에 맞는 단서가 있으면 예산보다 비싼 선물을 맡지 않는다', async () => {
    const r = await room([['큰딸', ['c-warm', 'c-hike', 'c-neck'], 0, 30000], ['막내', ['c-warm', 'c-neck', 'c-tea'], 30000, 50000]], 'chuseok', null);
    await r.assign();
    const [a, b] = await r.rows();
    expect(min(a.pick)).toBeLessThan(30000); expect(min(b.pick)).toBeLessThan(50000); expect(a.pick).not.toBe(b.pick);
  });
  it('AI 답이 또렷한 쪽으로 바뀐 사람만 바뀌었다고 센다', async () => {
    const r = await room([['큰딸', ['c-hike', 'c-warm', 'c-bag'], 100000, 200000], ['막내', ['c-tea', 'c-herb', 'c-light'], 0, 30000]]);
    await r.assign();
    const rows = await r.rows();
    expect(rows[0]).toMatchObject({ pick: 'c-warm', plain: 'c-hike' });
    expect(await one('public.pb_effect($1)', [r.id])).toBe(rows.filter((x) => x.pick !== x.plain).length);
  });
  it('친구 집들이 방은 친구 단서로만, 아이 방의 여분은 누른 묶음에서 채운다', async () => {
    const f = await room(Array.from({ length: 5 }, (_, i) => [`친구${i}`, ['f-paper', 'f-towel', 'f-bowl'], 0, 50000] as Who), 'house', null, 'friend');
    expect((await one('public.pb_room_info($1)', [f.id])).aud).toBe('friend');
    await f.assign(); const p = (await f.rows()).map((x) => x.pick);
    expect(new Set(p).size).toBe(5); expect(p.every((k) => k.startsWith('f-'))).toBe(true); expect(p).toEqual(expect.arrayContaining(['f-paper', 'f-towel']));
    const k = await room(Array.from({ length: 4 }, (_, i) => [`이모${i}`, ['k-clothes', 'k-wear', 'k-lotion'], 20000, 100000] as Who), 'birth', null, 'kid');
    await k.assign();
    for (const r of await k.rows()) expect(CLUES.find((c) => c.key === r.pick)!.group).toBe('누워 지내는 아기');
    await expect(room([['가', ['c-tea', 'f-paper', 'f-towel'], 0, 50000]], null, null, 'friend')).rejects.toThrow('bad ranking');
    await expect(room([['가', ['c-tea', 'c-herb', 'c-wine'], 0, 50000]], null, null, '없는표')).rejects.toThrow();
    // 예전 화면은 aud 없이 부른다
    const old = await one('public.pb_create_room($1)', ['옛 방']); expect((await one('public.pb_room_info($1)', [old.room])).aud).toBe('parents');
  });
  it('방장 열쇠가 다르거나 이미 나눈 방이면 거절한다', async () => {
    const r = await room([['가', ['c-tea', 'c-herb', 'c-wine'], 0, 50000], ['나', ['c-tea', 'c-coffee', 'c-wine'], 0, 50000]]);
    await expect(one('public.pb_assign($1, $2)', [r.id, r.tokens[0]])).rejects.toThrow('not allowed');
    await r.assign(); await expect(r.assign()).rejects.toThrow('not allowed');
  });
  it('나누기 전에는 결과와 단서를 돌려주지 않고, 나눈 뒤 단서에는 이름이 없다', async () => {
    const r = await room([['비밀이름', ['c-tea', 'c-herb', 'c-wine'], 0, 50000], ['나', ['c-tea', 'c-coffee', 'c-wine'], 0, 50000]]);
    for (const f of ['pb_result', 'pb_clues']) expect((await one(`public.${f}($1)`, [r.id])) ?? []).toEqual([]);
    expect(JSON.stringify(await one('public.pb_room_info($1)', [r.id]))).not.toContain('비밀이름');
    await r.assign();
    const c = await one('public.pb_clues($1)', [r.id]);
    expect(c.find((x: any) => x.key === 'c-tea').n).toBe(2); expect(JSON.stringify(c)).not.toContain('비밀이름');
  });
});
