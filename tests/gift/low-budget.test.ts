import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DEAR, HIGH, LUXE, buildClues, buildVariants, lowPick, splitLine } from '../../src/lib/gift/clues';
import { loadAll } from '../../src/lib/genrank/load';

const room = readFileSync('src/scripts/room.js', 'utf8');
const fitLow = (g: unknown, hi: number | null) => new Function('g', 'me', `${room.match(/const lowOf = .*;/)![0]} ${room.match(/const fitLow = [\s\S]*?\n};/)![0]} return fitLow(g);`)(g, { hi });

it('예산이 낮으면 선물방 결과에서도 값이 높은 편인 이름을 빼고, 넉넉하면 그대로 둔다', () => {
  const views = buildClues(loadAll()), low = views.filter((c) => lowPick(c));
  expect(low.map((c) => c.key)).toContain('f-candle');
  for (const c of low) {
    const tiers = lowPick(c)!, g = { picks: ['원래'], duel: '원래', low: tiers }, top = tiers.at(-1)!.under;
    for (const hi of [30000, 50000, 100000, 200000]) {
      const f = fitLow(g, hi);
      if (hi > top) { expect(f).toBe(g); continue; }
      expect(f.picks).not.toContain('원래');
      for (const n of f.picks) for (const [set, under] of [[LUXE, 200000], [HIGH, 100000], [DEAR, 50000]] as const) if (hi <= under) expect(set.has(n), `${c.key} ${hi} ${n}`).toBe(false);
    }
    expect(fitLow(g, null)).toBe(g);
  }
  const at = (key: string, hi: number) => fitLow({ picks: [], low: lowPick(views.find((c) => c.key === key)!) }, hi).picks.join();
  expect(at('f-candle', 50000)).not.toContain('딥티크');
  expect(at('f-whisky', 200000)).not.toMatch(/블루 라벨|로얄 살루트|21년/);
  expect(at('f-music', 100000)).toMatch(/앤커|QCY/);
  expect(at('f-music', 100000)).not.toMatch(/에어팟 프로|버즈4 프로|1000XM|보스/);
  expect(at('f-pot', 100000)).not.toMatch(/스타우브|르크루제/);
  // 살 것 상자를 그리는 곳이 이 규칙을 지나야 한다
  expect(room).toContain('const g = fitLow(byKey[me.pick]);\n  const rank');
});

it('비싼 이름을 뺀 예산에서도 살 수 있는 덜 흔한 답이 있으면 버리지 않는다', () => {
  const views = buildClues(loadAll()), sets = (u: number) => [LUXE, ...(u <= 100000 ? [HIGH] : []), ...(u <= 50000 ? [DEAR] : [])];
  let kept = 0;
  for (const c of views) for (const l of lowPick(c) ?? []) {
    for (const b of l.rare) expect(sets(l.under).some((s) => s.has(b.name)), `${c.key} ${l.under} ${b.name}`).toBe(false);
    expect(!!l.rareHtml).toBe(l.rare.length > 0);
    kept += l.rare.length;
  }
  expect(kept).toBeGreaterThan(5);
  expect(lowPick(views.find((c) => c.key === 'f-plant')!)!.find((l) => l.under >= 100000)!.rare.map((b) => b.name).join()).toContain('팜');
});

it('그날에 맞춰 바뀐 질문에는 원래 질문의 예산용 이름이 섞이지 않는다', () => {
  // 값이 없으면 JSON에서 칸이 사라져 원래 단서의 이름(스파클링 와인에 레드와인)이 남는다
  for (const f of ['src/pages/r.astro', 'src/pages/solo.astro']) expect(readFileSync(f, 'utf8')).toMatch(/low: lowPick\(c\).*\?\? null/);
  for (const v of buildVariants(loadAll())) {
    const base = { ...buildClues(loadAll()).find((c) => c.key === v.key)!, picks: ['원래'], low: lowPick(buildClues(loadAll()).find((c) => c.key === v.key)!) ?? null };
    const merged = { ...base, ...JSON.parse(JSON.stringify({ picks: ['바뀐 질문'], low: lowPick(v) ?? null })) };
    expect(fitLow(merged, 100000).picks).toEqual(['바뀐 질문']);
  }
});

it('AI마다 가장 자주 답한 이름의 수를 더하면 여섯 곳이 된다', () => {
  for (const c of buildClues(loadAll())) {
    const t = splitLine(c), n = [...t.matchAll(/(\d)곳(?: 모두|\(|,|\.|은)/g)].reduce((s, m) => s + Number(m[1]), 0);
    expect(n, `${c.key} ${t}`).toBe(6);
  }
});
