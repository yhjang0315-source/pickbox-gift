// 단서 모두, 시기별로 바꿔 묻는 질문, 단서 둘을 겹쳐 묻는 질문의 4주 반복 측정(cells_4w)을 모아 data/clue_cells.json으로 저장한다.
// 실행: npm run fetch:clues  (GenRank API 키 필요)
import { writeFileSync } from 'node:fs';
import { createClient } from '../../src/lib/genrank/api';
import { MADE } from '../../src/lib/gift/made.js';
import { clean, CLUES, MIXES, VARIANTS } from '../../src/lib/gift/clues';

interface Raw { question: { slug: string }; models: { model_id: string }[]; entities: { id: string; slug: string; name: string }[];
  cells_4w: { from_week: string; to_week: string; cells: { entity_id: string; model_id: string; trials: number; mentions: number }[] } }
const client = createClient(), slugs = [...new Set([...CLUES, ...VARIANTS, ...MIXES, ...MADE.filter((m) => m.q)].map((c) => c.q!))], results: Raw[] = [];
for (let i = 0; i < slugs.length; i += 50) results.push(...((await client.fetchJson('/questions/results', { slugs: slugs.slice(i, i + 50).join(',') })) as { results: Raw[] }).results);
const out: Record<string, unknown> = {};
for (const r of results) {
  const live = new Set(r.models.map((m) => m.model_id)); // 지금 측정 중인 AI 6곳만
  const names = new Map(r.entities.map((e) => [e.id, e]));
  const trials: Record<string, number> = {}, brands = new Map<string, { slug: string; name: string; by: Record<string, number> }>();
  for (const c of r.cells_4w.cells) {
    if (!live.has(c.model_id)) continue;
    trials[c.model_id] = Math.max(trials[c.model_id] ?? 0, c.trials);
    const e = names.get(c.entity_id);
    if (!c.mentions || !e) continue;
    const b = brands.get(e.id) ?? { slug: e.slug, name: e.name, by: {} };
    b.by[c.model_id] = c.mentions; brands.set(e.id, b);
  }
  out[r.question.slug] = { from: r.cells_4w.from_week, to: r.cells_4w.to_week, trials, named: new Set([...brands.values()].map((b) => clean(b.name))).size, brands: [...brands.values()].filter((b) => Object.keys(b.by).length >= 2) };
}
writeFileSync('data/clue_cells.json', JSON.stringify(out));
console.log('done', Object.keys(out).length);
