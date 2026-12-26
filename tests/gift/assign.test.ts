// 나누기 함수를 진짜 Postgres(PGlite, 메모리)에 설치해 돌려 본다. 글자 대조가 아니라 결과를 본다.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { dumpFunctions } from '../../scripts/db/functions';
import { CLUES, GROUPS } from '../../src/lib/gift/clues';

type Who = [name: string, ranking: string[], lo: number, hi: number | null];
let db: PGlite;
const one = async (sql: string, args: unknown[] = []) => (await db.query<{ r: any }>(`select ${sql} as r`, args)).rows[0].r;
// 시험은 모두 한 주소에서 오는 것으로 세어져 한 시간 한도에 닿으므로, 방을 만들 때마다 센 것을 비운다
async function room(who: Who[], occ: string | null = null, day: string | null = null, aud = 'parents') {
  await db.exec('delete from public.hits');
  const { room: id, owner } = await one('public.pb_create_room($1, $2, $3, $4)', ['시험 선물', occ, day, aud]);
  if (!occ && !day) await db.query("update public.rooms set created_at = '2027-09-10' where id = $1", [id]); // 시험하는 달에 따라 결과가 바뀌지 않게 한다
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
  it('셋인 방에서는 몇 명이 같은 단서를 눌렀는지 알려 주지 않는다', async () => {
    const k = ['c-tea', 'c-neck', 'c-coffee'], r = await room([['가', k, 0, 100000], ['나', k, 0, 100000], ['다', k, 0, 100000]]);
    await r.assign();
    for (const t of r.tokens) expect(await one('public.pb_mates($1, $2)', [r.id, t])).toMatchObject({ spare: 1, votes: 1, mine: Object.fromEntries(k.map((x) => [x, 1])) });
  });
  it('남은 단서가 있으면 한 방에서 아기 옷이 둘 나가지 않는다', async () => {
    const r = await room([['엄마', ['k-wear', 'k-clothes', 'k-block'], 30000, 50000], ['이모', ['k-wear', 'k-clothes', 'k-block'], 30000, 50000], ['삼촌', ['k-wear', 'k-clothes', 'k-lotion'], 0, 30000]], 'dol', '2027-02-20', 'kid');
    await r.assign();
    expect((await r.rows()).filter((x) => ['k-wear', 'k-clothes', 'k-style'].includes(x.pick))).toHaveLength(1);
  });
  it('AI 답이 또렷한 쪽으로 바뀐 사람만 바뀌었다고 센다', async () => {
    const r = await room([['큰딸', ['c-hike', 'c-warm', 'c-bag'], 100000, 200000], ['막내', ['c-tea', 'c-herb', 'c-light'], 0, 30000]]);
    await r.assign();
    const rows = await r.rows();
    expect(rows[0]).toMatchObject({ pick: 'c-warm', plain: 'c-hike' });
    expect((await one('public.pb_mates($1, $2)', [r.id, r.owner])).effect).toBe(Math.min(1, rows.filter((x) => x.pick !== x.plain).length));
    expect((await one('public.pb_me($1, $2)', [r.id, r.tokens[0]])).plain).toBe('c-hike'); // 내가 누른 둘만 견줘 설명되는 까닭은 알려 준다
  });
  it('때도 날도 안 정한 방은 만든 달로 철을 보고, 때만 정한 방은 달을 모른다', async () => {
    const fit = async (occ: string | null, at: string) => { const r = await room([['가', ['c-hot', 'c-tea', 'c-neck'], 0, 100000]], occ, null); await db.query('update public.rooms set created_at = $2 where id = $1', [r.id, at]); return (await db.query<{ fit: number }>("select fit from public.pb_room_gifts($1) where key = 'c-hot'", [r.id])).rows[0].fit; };
    expect(await fit(null, '2026-12-24')).toBe(5); expect(await fit(null, '2027-07-01')).toBe(-0.75); expect(await fit('birthday', '2026-12-24')).toBe(0);
  });
  it('예산 때문에 뺀 비싼 이름의 횟수로는 담당을 정하지 않는다', async () => {
    const at = async (key: string, hi: number | null, occ: string | null = null) => { const r = await room([['가', ['f-plant', 'f-coffee', 'f-paper'], 0, 50000]], occ, null, 'friend'); return one('public.pb_ai($1, $2, 99, $3)', [r.id, key, hi]); };
    expect(await at('f-plant', 100000)).toBe(5); expect(await at('f-plant', 200000)).toBe(99); expect(await at('f-plant', null)).toBe(99); expect(await at('f-coffee', 30000)).toBe(99);
    const r = await room([['방장', ['f-paper', 'f-towel', 'f-coffee', 'f-glass'], 30000, 50000], ['민지', ['f-paper', 'f-coffee', 'f-robot', 'f-plant'], 50000, 100000], ['수현', ['f-paper', 'f-towel', 'f-plant'], 0, 30000]], 'house', '2027-01-09', 'friend');
    await r.assign(); const x = (await r.rows())[1]; expect(x.pick).toBe('f-plant'); // 원두는 답이 갈려(24번 중 7번) 두 칸 뒤로 간다(0035)
  });
  it('철 지난 선물은 AI 답이 가장 많이 모였어도 제철 단서보다 앞에 오지 않는다', async () => {
    const r = await room([['가', ['c-warm', 'c-damp', 'c-chair'], 200000, null], ['나', ['c-tea', 'c-herb', 'c-light'], 0, 50000]], 'parents', '2027-05-08');
    await r.assign(); expect((await r.rows())[0].pick).toBe('c-damp');
  });
  it('셋인 방에서는 남의 선물이 짐작되는 "AI 답이 없었다면"을 주지 않고, 넷이면 준다', async () => {
    const hit = async (id: string, k: string) => (await db.query<{ ai: number }>('select ai from public.pb_room_gifts($1) where key = $2', [id, k])).rows[0].ai;
    const base: Who[] = [['지훈', ['f-coffee', 'f-paper', 'f-plant'], 50000, 100000], ['민지', ['f-coffee', 'f-glass', 'f-tumbler'], 30000, 50000], ['수현', ['f-paper', 'f-coffee', 'f-robot', 'f-plant'], 100000, 200000]];
    const s = await room(base, 'house', null, 'friend'); await s.assign(); const rows = await s.rows(); let hidden = 0;
    for (const [i, t] of s.tokens.entries()) {
      const x = rows[i], p = (await one('public.pb_me($1, $2)', [s.id, t])).plain, a = x.ranking.indexOf(x.plain), b = x.ranking.indexOf(x.pick);
      if (a >= 0 && b > a && (await hit(s.id, x.pick)) > (await hit(s.id, x.plain))) expect(p).toBe(x.plain); else { expect(p).toBeNull(); hidden++; }
    }
    expect(hidden).toBeGreaterThan(0);
    const f = await room([...base, ['다은', ['f-candle', 'f-hand', 'f-glass'], 30000, 50000]], 'house', null, 'friend'); await f.assign();
    for (const [i, t] of f.tokens.entries()) expect((await one('public.pb_me($1, $2)', [f.id, t])).plain).toBe((await f.rows())[i].plain);
  });
  it('친구 집들이 방은 친구 단서로만, 아이 방의 여분은 누른 묶음에서 채운다', async () => {
    const f = await room(Array.from({ length: 5 }, (_, i) => [`친구${i}`, ['f-paper', 'f-towel', 'f-bowl'], 0, 50000] as Who), 'house', null, 'friend');
    expect((await one('public.pb_room_info($1, $2)', [f.id, []])).aud).toBe('friend');
    await f.assign(); const p = (await f.rows()).map((x) => x.pick);
    expect(new Set(p).size).toBe(5); expect(p.every((k) => k.startsWith('f-'))).toBe(true); expect(p).toEqual(expect.arrayContaining(['f-paper', 'f-towel']));
    const k = await room(Array.from({ length: 4 }, (_, i) => [`이모${i}`, ['k-clothes', 'k-wear', 'k-lotion'], 20000, 100000] as Who), 'birth', null, 'kid');
    await k.assign();
    for (const r of await k.rows()) expect(CLUES.find((c) => c.key === r.pick)!.group).toBe('누워 지내는 아기');
    await expect(room([['가', ['c-tea', 'f-paper', 'f-towel'], 0, 50000]], null, null, 'friend')).rejects.toThrow('bad ranking');
    await expect(room([['가', ['c-tea', 'c-herb', 'c-wine'], 0, 50000]], null, null, '없는표')).rejects.toThrow();
    // 예전 화면은 aud 없이 부른다
    const old = await one('public.pb_create_room($1)', ['옛 방']); expect((await one('public.pb_room_info($1, $2)', [old.room, []])).aud).toBe('parents');
  });
  it('예산과 단서를 안 정해도 서로 다른 선물을 하나씩 맡는다', async () => {
    const r = await room([['가', [], 0, null], ['나', ['c-tea'], 30000, 50000], ['다', [], 50000, 100000], ['라', [], 0, null]]);
    await r.assign(); const rows = await r.rows();
    expect(new Set(rows.map((x) => x.pick)).size).toBe(4); expect(rows[1].pick).toBe('c-tea');
    for (const x of [rows[0], rows[3]]) expect(CLUES.find((c) => c.key === x.pick)!.min).toBeLessThan(200000); // 예산을 모르면 비싼 것을 맡기지 않는다
    expect(CLUES.find((c) => c.key === rows[2].pick)!.min).toBeLessThan(100000);
    const o = await one('public.pb_mates($1, $2)', [r.id, r.tokens[0]]);
    expect(o.sum).toEqual({ avg: null, mid: null, unset: 2, picks: [{ key: 'c-tea', n: 1 }] });
    // 한 명만 예산을 정했으면 그 사람 예산이 드러나므로 평균을 주지 않는다
    const s = await room([['가', [], 0, null], ['나', [], 30000, 50000], ['다', [], 0, null]]); await s.assign();
    expect((await one('public.pb_mates($1, $2)', [s.id, s.tokens[0]])).sum).toEqual({ avg: null, mid: null, unset: 2, picks: null });
  });
  it('방장 열쇠가 다르거나 이미 나눈 방이면 거절한다', async () => {
    const r = await room([['가', ['c-tea', 'c-herb', 'c-wine'], 0, 50000], ['나', ['c-tea', 'c-coffee', 'c-wine'], 0, 50000]]);
    await expect(one('public.pb_assign($1, $2)', [r.id, r.tokens[0]])).rejects.toThrow('not allowed');
    await r.assign(); await expect(r.assign()).rejects.toThrow('not allowed');
  });
  it('나눈 뒤에도 남의 선물은 아무에게도(방장에게도) 돌려주지 않는다', async () => {
    const r = await room([['비밀이름', ['c-tea', 'c-herb', 'c-wine'], 0, 50000], ['나', ['c-tea', 'c-coffee', 'c-wine'], 0, 50000]]);
    const see = (t: string) => one('public.pb_mates($1, $2)', [r.id, t]);
    expect(await see(r.tokens[0]) ?? null).toBeNull();
    expect(JSON.stringify(await one('public.pb_room_info($1, $2)', [r.id, []]))).not.toContain('비밀이름');
    await r.assign();
    const rows = await r.rows();
    for (const [i, t] of [...r.tokens, r.owner].entries()) {
      const o = await see(t), text = JSON.stringify({ ...o, mine: null });
      expect(o.mates.map((x: any) => Object.keys(x).sort())).toEqual([['bought', 'nickname'], ['bought', 'nickname']]);
      expect(text).not.toMatch(/"c-/); expect(o.spare).toBeNull(); expect(o.pool).toBeNull();
      if (i < 2) expect(Object.values(o.mine)).toEqual([1, 1, 1]); // 둘이면 숫자가 곧 상대가 누른 단서라 세어 주지 않는다
      if (i < 2) expect(Object.keys(o.mine).sort()).toEqual([...rows[i].ranking].sort());
    }
    for (const t of r.tokens) expect((await see(t)).lost).toBeNull(); // 둘뿐이면 까닭이 곧 상대 선물이라 말하지 않는다
    const three = await room([['가', ['c-tea', 'c-herb', 'c-wine'], 0, 50000], ['나', ['c-tea', 'c-coffee', 'c-wine'], 0, 50000], ['다', ['c-tea', 'c-wine', 'c-herb'], 0, 50000], ['라', ['c-tea', 'c-wine', 'c-coffee'], 0, 50000]]);
    await three.assign();
    const lost = await Promise.all(three.tokens.map(async (t) => (await one('public.pb_mates($1, $2)', [three.id, t])).lost)); expect(lost.filter(Boolean).length).toBeGreaterThan(0); expect(lost).not.toContain(null);
    expect(await see('00000000-0000-0000-0000-000000000000') ?? null).toBeNull();
    for (const f of ['pb_result', 'pb_clues', 'pb_overlap']) await expect(one(`public.${f}($1)`, [r.id])).rejects.toThrow('does not exist');
  });
  it('닮은 선물은 함께 나가지 않고, 비싸서 빠진 단서는 누른 사람에게만 알린다', async () => {
    const k = await room([['이모', ['k-cuddle', 'k-clothes', 'k-doll'], 20000, 100000], ['삼촌', ['k-cuddle', 'k-doll', 'k-lamp'], 20000, 100000], ['고모', ['k-clothes', 'k-sound', 'k-cuddle'], 20000, 100000]], null, null, 'kid');
    await k.assign(); const p = (await k.rows()).map((x) => x.pick);
    expect(p.filter((x) => x === 'k-cuddle' || x === 'k-doll')).toHaveLength(1);
    const f = await room([['가', ['f-robot', 'f-paper', 'f-towel'], 30000, 50000], ['나', ['f-robot', 'f-coffee', 'f-hand'], 50000, 100000], ['다', ['f-robot', 'f-towel', 'f-bowl'], 0, 30000]], null, null, 'friend');
    await f.assign(); expect((await f.rows()).map((x) => x.pick)).not.toContain('f-robot');
    for (const t of f.tokens) { const o = await one('public.pb_mates($1, $2)', [f.id, t]); expect(o.pool).toBeNull(); expect(o.lost).toBeNull(); } // 셋이면 남이 누른 단서가 드러나서 알리지 않는다
    const f4 = await room([['가', ['f-robot', 'f-paper', 'f-towel'], 30000, 50000], ['나', ['f-robot', 'f-coffee', 'f-hand'], 50000, 100000], ['다', ['f-robot', 'f-towel', 'f-bowl'], 0, 30000], ['라', ['f-glass', 'f-candle', 'f-hand'], 50000, 100000]], null, null, 'friend');
    await f4.assign(); expect((await one('public.pb_mates($1, $2)', [f4.id, f4.tokens[0]])).pool).toEqual({ key: 'f-robot', n: 3 }); expect((await one('public.pb_mates($1, $2)', [f4.id, f4.tokens[3]])).pool).toBeNull();
    expect((await one('public.pb_mates($1, $2)', [f.id, f.owner])).pool).toBeNull();
    // 누른 사람 가운데 한 명이라도 예산이 되면 "예산에 맞는 사람이 없었다"고 하지 않는다
    const h = await room([['사위', ['c-hike', 'c-warm', 'c-coffee'], 50000, 100000], ['막내', ['c-hike', 'c-ginseng', 'c-neck'], 30000, 50000], ['큰딸', ['c-hike', 'c-ginseng', 'c-warm', 'c-quilt'], 100000, 200000]]);
    await h.assign(); for (const t of h.tokens) expect((await one('public.pb_mates($1, $2)', [h.id, t])).pool?.key).not.toBe('c-hike');
    const one1 = await room([['혼자', ['c-tea', 'c-herb', 'c-wine'], 0, 50000]]); await expect(one1.assign()).rejects.toThrow('need two');
  });
  it('초대받은 사람만 들어오고, 초대장 하나로 한 사람만 들어온다', async () => {
    await db.exec('delete from public.hits');
    const { room: id, owner } = await one('public.pb_create_room($1, $2, $3, $4, $5)', ['친구 선물', null, null, 'friend', true]);
    const keys = ['f-paper', 'f-towel', 'f-bowl'], join = (n: string, k: string | null) => one('public.pb_join($1, $2, $3, $4, $5, $6)', [id, n, keys, 0, 50000, k]);
    const invite = (n: string, o = owner) => one('public.pb_invite($1, $2, $3)', [id, o, n]), open = (t: string) => one('public.pb_invite_open($1, $2)', [id, t]);
    await expect(join('모르는 사람', null)).rejects.toThrow('not invited');
    await expect(invite('민지', '00000000-0000-0000-0000-000000000000')).rejects.toThrow('not allowed');
    const a = (await invite('민지')).token, b = (await invite('수현')).token;
    await expect(invite('민지')).rejects.toThrow('name taken');
    await expect(join('수 현', owner)).rejects.toThrow('name taken'); // 아직 안 온 사람의 이름은 비워 둔다
    expect(await open(a)).toEqual({ name: '민지', used: false });
    const me = (await join('민지', a)).token; expect(me).not.toBe(a); // 방장이 아는 초대장으로는 고른 것을 볼 수 없다
    expect(await one('public.pb_me($1, $2)', [id, a]) ?? null).toBeNull();
    await expect(join('다른 사람', a)).rejects.toThrow('not invited');
    // 방장도 한 번만. 취소하면 다시 참여할 수 있다
    const mine = (await join('나', owner)).token; await expect(join('나 또', owner)).rejects.toThrow('owner joined');
    await one('public.pb_leave($1, $2)', [id, mine]); expect(await one('public.pb_owner_joined($1, $2)', [id, owner])).toBe(false);
    await join('나', owner); expect(await one('public.pb_owner_joined($1, $2)', [id, owner])).toBe(true);
    expect(await one('public.pb_room_info($1, $2)', [id, []])).toEqual({ status: 'open', invite: true }); // 열쇠가 없으면 누구 선물인지 주지 않는다
    expect(await one('public.pb_room_info($1, $2)', [id, ['없는 열쇠']])).toEqual({ status: 'open', invite: true });
    for (const k of [owner, me, a, b]) expect(await one('public.pb_room_info($1, $2)', [id, [k]])).toMatchObject({ title: '친구 선물', invite: true, waiting: 1, count: 2 });
    expect((await one('public.pb_invites($1, $2)', [id, owner])).map((x: any) => [x.name, x.done])).toEqual([['민지', true], ['수현', false]]);
    await one('public.pb_leave($1, $2)', [id, me]); expect((await open(a)).used).toBe(false); // 참여를 취소하면 같은 초대장으로 다시 들어온다
    await join('민지', a);
    expect(await one('public.pb_uninvite($1, $2, $3)', [id, owner, b])).toBe(true); expect(await open(b) ?? null).toBeNull();
    expect(await one('public.pb_assign($1, $2)', [id, owner])).toBe(2);
    expect(await one('public.pb_delete_room($1, $2)', [id, owner])).toBe(true); expect(await open(a) ?? null).toBeNull();
  });
  it('아이가 풀어 보는 날에는 로션과 내의를, 연인의 날에는 살림을 뒤로 보낸다', async () => {
    const fit = async (occ: string | null, aud: string, keys: string[], k: string) => {
      const r = await room([['가', keys, 0, 100000]], occ, null, aud);
      return Number((await db.query<{ fit: number }>('select fit from public.pb_room_gifts($1) where key = $2', [r.id, k])).rows[0].fit);
    };
    const kid = ['k-lotion', 'k-doll', 'k-wear'], home = ['f-paper', 'f-glass', 'f-candle'];
    for (const k of ['k-lotion', 'k-wear']) { expect(await fit('child', 'kid', kid, k)).toBeGreaterThan(2); expect(await fit('dol', 'kid', kid, k)).toBeLessThanOrEqual(0); }
    for (const k of ['f-paper', 'f-towel']) expect(await fit('bday', 'friend', home, k)).toBeGreaterThan(2);
    expect(await fit('white', 'friend', home, 'f-paper')).toBeGreaterThan(2); expect(await fit('house', 'friend', home, 'f-paper')).toBeLessThanOrEqual(0);
  }, 60000);
  it('예산에 맞는 내 단서가 남아 있으면 남의 단서보다 먼저 맡는다(닮은 선물이 있어도)', async () => {
    // 나는 인형과 애착 인형만 예산에 맞는다. 닮았다고 남이 누른 것을 맡기지 않는다
    const r = await room([['이모', ['k-cuddle', 'k-sound', 'k-block'], 20000, 100000], ['삼촌', ['k-doll', 'k-cuddle', 'k-wear'], 20000, 100000], ['고모', ['k-wear', 'k-clothes', 'k-lotion'], 20000, 100000]], null, null, 'kid');
    await r.assign(); for (const x of await r.rows()) expect(x.ranking).toContain(x.pick);
  });
  it('아이 선물은 바꿔도 고른 나이대에서 나오고, 다 떨어지면 바로 옆 나이대에서 나온다', async () => {
    const r = await room([['가', ['k-ride'], 30000, 50000], ['나', ['k-ride', 'k-all'], 30000, 50000], ['다', ['k-ride', 'k-sound'], 50000, 100000]], null, null, 'kid');
    await r.assign(); const at = async (i: number) => GROUPS.kid.indexOf(CLUES.find((c) => c.key === '' + pick[i])!.group as never), home = GROUPS.kid.indexOf(CLUES.find((c) => c.key === 'k-ride')!.group as never);
    let pick: string[] = [];
    for (const [i, t] of r.tokens.entries()) { await one('public.pb_swap($1, $2)', [r.id, t]); pick = (await r.rows()).map((x) => x.pick); expect(Math.abs((await at(i)) - home), pick[i]).toBeLessThanOrEqual(i ? 1 : 0); }
  }, 60000);
  it('이미 가진 선물은 겹치지 않는 다른 선물로 바꾸고, 그 방에서 다시 나오지 않는다', async () => {
    const k = ['c-tea', 'c-coffee', 'c-neck', 'c-herb'], r = await room([['가', k, 0, 100000], ['나', k, 0, 100000], ['다', k, 0, 100000], ['라', k, 0, 100000]]);
    const swap = (t: string) => one('public.pb_swap($1, $2)', [r.id, t]), me = (t: string) => one('public.pb_me($1, $2)', [r.id, t]);
    await expect(swap(r.tokens[0])).rejects.toThrow('not allowed'); // 나누기 전
    await r.assign(); const was = (await r.rows()).map((x) => x.pick), effect = (await one('public.pb_mates($1, $2)', [r.id, r.owner])).effect;
    for (const bad of [r.owner, '00000000-0000-0000-0000-000000000000']) await expect(swap(bad)).rejects.toThrow('not allowed');
    expect(await me(r.tokens[0])).toMatchObject({ given: null, left: 2 });
    await swap(r.tokens[0]); await swap(r.tokens[1]);
    const now = (await r.rows()).map((x) => x.pick);
    expect(new Set(now).size).toBe(4); expect(now.slice(2)).toEqual(was.slice(2)); // 다른 사람 것은 그대로
    expect(now).not.toContain(was[0]); expect(now).not.toContain(was[1]);
    expect(await me(r.tokens[0])).toMatchObject({ pick: now[0], given: was[0], left: 1, plain: null });
    const seen = await one('public.pb_mates($1, $2)', [r.id, r.tokens[2]]);
    expect(seen.effect).toBe(effect); expect(seen.mates.map((x: any) => Object.keys(x).sort())).toEqual(Array(4).fill(['bought', 'nickname'])); // 바꿨다는 것도 남에게는 안 보인다
    await swap(r.tokens[0]); await expect(swap(r.tokens[0])).rejects.toThrow('no more swaps'); expect((await me(r.tokens[0])).given).toBe(was[0]);
    await one('public.pb_set_bought($1, $2, true)', [r.id, r.tokens[2]]); await expect(swap(r.tokens[2])).rejects.toThrow('already bought');
    const s = await room([['가', k, 0, 100000], ['나', k, 0, 100000], ['다', k, 0, 100000]]); await s.assign();
    await one('public.pb_swap($1, $2)', [s.id, s.tokens[0]]); await expect(one('public.pb_swap($1, $2)', [s.id, s.tokens[0]])).rejects.toThrow('no more swaps'); // 셋이면 한 번
    const can = async (f: string) => (await db.query<{ r: boolean }>('select has_function_privilege(\'anon\', $1, \'execute\') as r', [f])).rows[0].r;
    expect([await can('public.pb_swap(text, uuid)'), await can('public.pb_costs(text)'), await can('public.pb_swaps_left(bigint)')]).toEqual([true, false, false]);
  });
  it('나눈 뒤 이름 없는 요약: 셋부터 모두에게, 둘이면 둘 다 동의할 때 두 사람에게만', async () => {
    const mates = (r: any, t: string) => one('public.pb_mates($1, $2)', [r.id, t]), share = (r: any, t: string, b: boolean) => one('public.pb_set_shared($1, $2, $3)', [r.id, t, b]);
    const r = await room([['가', ['c-tea', 'c-coffee', 'c-neck'], 50000, 100000], ['나', ['c-tea', 'c-herb', 'c-neck'], 100000, 200000], ['다', ['c-tea', 'c-wine', 'c-hike'], 500000, null as any]]);
    expect(await mates(r, r.owner)).toBeNull(); await r.assign(); // 나누기 전에는 없다
    const o = await mates(r, r.tokens[0]);
    expect(o.sum).toEqual({ avg: 240000, mid: 150000, unset: 0, picks: [{ key: 'c-tea', n: 3 }, { key: 'c-neck', n: 2 }, { key: 'c-coffee', n: 1 }, { key: 'c-herb', n: 1 }, { key: 'c-hike', n: 1 }, { key: 'c-wine', n: 1 }] });
    expect(o.shared).toBeNull(); expect((await mates(r, r.owner)).sum).toEqual(o.sum);
    const s = await room([['가', ['c-tea', 'c-coffee', 'c-neck'], 0, 30000], ['나', ['c-tea', 'c-herb', 'c-neck'], 30000, 50000]]);
    await expect(share(s, s.tokens[0], true)).rejects.toThrow('not allowed'); await s.assign(); await expect(share(s, s.owner, true)).rejects.toThrow('not allowed');
    expect(await mates(s, s.tokens[0])).toMatchObject({ sum: null, shared: false });
    await share(s, s.tokens[0], true); expect(await mates(s, s.tokens[0])).toMatchObject({ sum: null, shared: true });
    const other = await mates(s, s.tokens[1]); expect(other).toMatchObject({ sum: null, shared: false }); // 상대가 동의했다는 것은 알리지 않는다
    await share(s, s.tokens[1], true); expect((await mates(s, s.tokens[1])).sum).toMatchObject({ avg: 30000, mid: 30000 }); expect((await mates(s, s.owner)).sum).toBeNull();
    await share(s, s.tokens[0], false); expect((await mates(s, s.tokens[1])).sum).toBeNull();
    await db.query('update public.rooms set summed = false where id = $1', [r.id]); expect((await mates(r, r.tokens[0])).sum).toBeNull(); // 전에 만든 방
  });
  it('supabase/functions.sql이 지금 도는 함수와 같다', async () => {
    expect(readFileSync('supabase/functions.sql', 'utf8')).toBe(await dumpFunctions());
  }, 60000);
});
