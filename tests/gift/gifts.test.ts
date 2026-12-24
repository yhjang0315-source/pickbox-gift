import { hasGift } from '../../src/lib/gift/icons';
import { describe, it, expect } from 'vitest';
import { GIFTS, buildGifts, fitsBudget, priceLabel } from '../../src/lib/gift/gifts';
import { loadAll } from '../../src/lib/genrank/load';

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

import { buildClues, buildMixes, buildVariants, clueStrength, clueScore, lowPick, CLUES, MIXES, PARENT_CLUES, GROUPS, AUDS, audOf, gi, OCC_FIT, OCCASIONS, SEASON } from '../../src/lib/gift/clues';
import { readFileSync } from 'node:fs';
import { TOUCH, mixWhy } from '../../src/lib/gift/touch';
describe('clues', () => {
  const clues = buildClues(loadAll());
  it('단서마다 AI 두 곳 이상이 함께 답한 것이 2개 이상', () => {
    for (const c of clues) { expect(c.brands.length, c.key).toBeGreaterThanOrEqual(2); for (const b of c.brands) expect(b.n).toBeGreaterThanOrEqual(2); }
    expect(new Set(CLUES.map((c) => c.key)).size).toBe(CLUES.length);
    for (const c of CLUES) expect(GROUPS[audOf(c.key)]).toContain(c.group);
  });
  it('받는 사람마다 모든 예산에서 맞는 단서가 3개 이상', () => {
    // 50만 원 넘게는 아이 선물이 게임기뿐이라 더 싼 것도 맡는다
    for (const a of AUDS) for (const [lo, hi] of [[0, 30000], [30000, 50000], [50000, 100000], [100000, 200000], [200000, 500000], [500000, null]] as [number, number | null][]) if (a.key !== 'kid' || hi)
      expect(CLUES.filter((c) => audOf(c.key) === a.key && c.max >= lo && (hi === null || c.min <= hi)).length).toBeGreaterThanOrEqual(3);
  });
  const later = readFileSync('supabase/migrations/0017_same_names.sql', 'utf8');
  it('DB 단서표(0012, 0017)가 clues.ts와 같다', () => {
    const sql = readFileSync('supabase/migrations/0012_clue_handover.sql', 'utf8');
    const db = [...sql.matchAll(/\('(c-[a-z]+)',(\d+),(\d+),(\d+),(\d+),true\)/g)].map((m) => [m[1], ...m.slice(2).map(Number)]);
    const fix = Object.fromEntries([...later.matchAll(/gifts set ai = (\d+) where key = '([a-z-]+)';/g)].map((m) => [m[2], Number(m[1])]));
    for (const r of db) r[4] = fix[r[0] as string] ?? r[4];
    expect(db).toEqual(clues.filter((c) => audOf(c.key) === 'parents').map((c, i) => [c.key, c.min, c.max, i + 1, clueStrength(c)]));
  });
  const sql35 = readFileSync('supabase/migrations/0035_split.sql', 'utf8');
  const sql36 = readFileSync('supabase/migrations/0036_room_key.sql', 'utf8');
  const redo: Record<string, { min?: string; max?: string; ai: string }> = Object.fromEntries([...sql36.matchAll(/gifts set (?:min = (\d+), max = (\d+), )?ai = (\d+) where key = '([a-z-]+)';/g)].map((m) => [m[4], { min: m[1], max: m[2], ai: m[3] }]));
  const split = {
    gifts: Object.fromEntries([...sql35.matchAll(/gifts set ai = (-?\d+) where key = '([a-z-]+)';/g)].map((m) => [m[2], Number(m[1])])),
    variants: Object.fromEntries([...sql35.matchAll(/gift_variants set ai = (-?\d+) where key = '([a-z-]+)' and tag = '(\w+)';/g)].map((m) => [`${m[2]} ${m[3]}`, Number(m[1])])),
    low: Object.fromEntries([...sql35.matchAll(/gift_low set ai = (-?\d+) where key = '([a-z-]+)' and under = (\d+);/g)].map((m) => [`${m[2]} ${m[3]}`, Number(m[1])])) as Record<string, number>,
  };
  it('답이 갈리는 선물을 미루는 점수(0035)가 clues.ts와 같다', () => {
    const of = (cs: any[], id: (c: any) => string) => Object.fromEntries(cs.filter((c) => clueScore(c) !== clueStrength(c)).map((c) => [id(c), clueScore(c)]));
    expect(Object.fromEntries(Object.entries(split.gifts).filter(([k]) => !redo[k]))).toEqual(of(clues, (c) => c.key));
    expect(split.variants).toEqual(of(buildVariants(loadAll()), (c) => `${c.key} ${c.tag}`));
  });
  it('예산이 낮을 때의 AI 점수(0034)가 clues.ts와 같다', () => {
    const sql = readFileSync('supabase/migrations/0034_low_ai.sql', 'utf8'), rows = [...sql.matchAll(/\('([a-z-]+)', (\d+), (\d+)\)/g)].map((m) => [m[1], Number(m[2]), Number(m[3])]);
    const cut = split.low;
    rows.push(...[...sql36.matchAll(/\('([a-z-]+)', (\d+), (\d+)\)/g)].map((m) => [m[1], Number(m[2]), Number(m[3])] as [string, number, number]));
    const order = clues.map((c) => c.key), by = (a: any[], b: any[]) => order.indexOf(a[0]) - order.indexOf(b[0]) || a[1] - b[1];
    rows.sort(by);
    expect(rows.map(([k, u, ai]) => [k, u, cut[`${k} ${u}`] ?? ai])).toEqual(buildClues(loadAll()).flatMap((c) => (lowPick(c) ?? []).map((l) => [c.key, l.under, l.ai])));
    expect(buildVariants(loadAll()).some((v) => lowPick(v))).toBe(false);
  });
  it('철과 때(0016)가 clues.ts와 같다', () => {
    const sql = readFileSync('supabase/migrations/0016_occasion.sql', 'utf8'), nums = (t: string) => (t ? t.split(',').map(Number) : []);
    expect(Object.fromEntries([...sql.matchAll(/\('(c-[a-z]+)','\{([\d,]*)\}'::int\[\],'\{([\d,]*)\}'::int\[\]\)/g)].map((m) => [m[1], { on: nums(m[2]), off: nums(m[3]) }]))).toEqual(Object.fromEntries(Object.entries(SEASON).filter(([k]) => audOf(k) === 'parents')));
    expect([...sql.matchAll(/\('(c-[a-z]+)','(holiday|party)',(\d+),(\d+),(\d+)\)/g)].map((m) => [m[1], m[2], Number(m[3]), Number(m[4]), Number(later.match(new RegExp(`ai = (\\d+) where key = '${m[1]}' and tag = '${m[2]}'`))?.[1] ?? m[5])]))
      .toEqual(buildVariants(loadAll()).map((v) => [v.key, v.tag, v.min, v.max, clueStrength(v)]));
    for (const v of buildVariants(loadAll())) expect(v.brands.length).toBeGreaterThanOrEqual(2);
    for (const s of Object.values(SEASON)) expect(s.on.filter((m) => s.off.includes(m))).toEqual([]);
  });
  it('친구·아이 단서, 기념일(0018)이 clues.ts와 같다', () => {
    const sql = readFileSync('supabase/migrations/0018_more_people.sql', 'utf8'), arr = (a?: number[]) => (a ?? []).join(',');
    expect([...sql.matchAll(/\('([fk]-[a-z]+)',(\d+),(\d+),(\d+),(\d+),'(friend|kid)',(\d),'\{([\d,]*)\}','\{([\d,]*)\}'\)/g)].map((m) => m.slice(1)).map((m) => (redo[m[0]] ? [m[0], redo[m[0]].min ?? m[1], redo[m[0]].max ?? m[2], m[3], redo[m[0]].ai, ...m.slice(5)] : m)))
      .toEqual(clues.map((c, i) => [c.key, String(c.min), String(c.max), String(i + 1), String(clueStrength(c)), audOf(c.key), String(gi(c.group)), arr(SEASON[c.key]?.on), arr(SEASON[c.key]?.off)]).filter((r) => r[5] !== 'parents'));
    expect(sql.match(/occ in \(([^)]*)\)\);/)![1].replaceAll("'", '').split(',')).toEqual(OCCASIONS.map((o) => o.key));
    expect([...sql.matchAll(/\('([a-z0-9]+)','([fk]-[a-z]+)'\)/g)].map((m) => `${m[1]} ${m[2]}`)).toEqual(Object.entries(OCC_FIT).flatMap(([o, ks]) => ks.map((k) => `${o} ${k}`)));
    for (const [o, ks] of Object.entries(OCC_FIT)) for (const k of ks) { expect(CLUES.some((c) => c.key === k), k).toBe(true); expect(OCCASIONS.find((x) => x.key === o)!.aud, `${o} ${k}`).toContain(audOf(k)); }
    expect(sql.match(/r\.occ in \(([^)]*)\) then 'party'/)![1].replaceAll("'", '').split(',')).toEqual(OCCASIONS.filter((o) => o.tag === 'party').map((o) => o.key));
  });
  it('겹치기는 같은 사람의 단서끼리만', () => {
    for (const m of MIXES) expect(new Set(m.pairs.flat().map(audOf)).size, m.key).toBe(1);
    expect(PARENT_CLUES).toHaveLength(24);
    for (const o of OCCASIONS) if (o.dates) expect(o.dates.at(-1)! > '2030').toBe(true);
  });
  it('어느 달이든 철에 맞거나 안 타는 단서가 열 개 이상', () => {
    for (let m = 1; m <= 12; m++) for (const a of AUDS) expect(CLUES.filter((c) => audOf(c.key) === a.key && !SEASON[c.key]?.off.includes(m)).length).toBeGreaterThanOrEqual(10);
  });
  it('겹친 단서: 짝마다 단서가 있고, 같은 철에 한 짝이 두 답을 열지 않는다', () => {
    const keys = new Set(CLUES.map((c) => c.key));
    for (const m of MIXES) for (const p of m.pairs) { expect(p[0]).not.toBe(p[1]); for (const k of p) expect(keys.has(k), k).toBe(true); }
    for (let mon = 1; mon <= 12; mon++) { const open = MIXES.filter((m) => !m.on || m.on.includes(mon)).flatMap((m) => m.pairs.map((p) => [...p].sort().join())); expect(new Set(open).size, `${mon}월`).toBe(open.length); }
  });
  it('두 모습을 이은 까닭: 안 누른 모습을 대지 않는다', () => {
    const said: [RegExp, string[]][] = [[/단것/, ['f-choco']], [/튀김/, ['c-fry']], [/산에/, ['c-hike']], [/눅눅|빨래/, ['c-damp']], [/건배/, ['f-wine']], [/화분/, ['f-plant']], [/청소/, ['f-robot']], [/장신구/, ['f-ring']], [/홍삼/, ['c-ginseng']], [/욕실 수건은/, ['f-towel']], [/책을|읽/, ['f-read']]];
    for (const m of MIXES) for (const p of m.pairs) for (const [w, ks] of said) if (w.test(mixWhy(m, p))) expect(ks.some((k) => p.includes(k)), `${m.key} ${p.join('+')} ${w}`).toBe(true);
  });
  it('덜 흔한 답: 네 번 이상 나오고, 두 곳 이상이 꼽고, 1위의 절반 안쪽', () => {
    for (const c of [...clues, ...buildVariants(loadAll()), ...buildMixes(loadAll())]) {
      for (const b of c.rare) { expect(b.hits, c.key).toBeGreaterThanOrEqual(4); expect(b.n).toBeGreaterThanOrEqual(2); expect(b.hits).toBeLessThanOrEqual(Math.min(c.tries / 3, c.brands[0].hits / 2)); expect(b.name).not.toBe(c.brands[0].name); }
    }
    for (const c of CLUES) for (const t of ['ask', 'add', 'card'] as const) expect(TOUCH[c.key][t].length, c.key).toBeGreaterThan(3);
  });
  it('겹칠 짝이 하나도 없는 단서가 없다', () => {
    const paired = new Set(MIXES.flatMap((m) => m.pairs.flat()));
    expect(CLUES.filter((c) => !paired.has(c.key)).map((c) => c.key)).toEqual([]);
  });
  it('단서와 겹치기마다 선물 그림 파일이 있다', () => {
    const need = [...CLUES.map((c) => c.key), ...MIXES.map((m) => m.pic ?? m.icon), 'v-spark', 'gift'];
    expect(need.filter((k) => !hasGift(k))).toEqual([]);
  });
});
