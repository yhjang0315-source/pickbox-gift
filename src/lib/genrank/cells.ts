// 질문 하나의 4주 반복 측정(cells_4w)을 사이트가 쓰는 모양(data/clue_cells.json)으로 줄인다.
import { clean, CLUES, MIXES, VARIANTS } from '../gift/clues';
import { MADE } from '../gift/made.js';

export interface RawCells { question: { slug: string }; models: { model_id: string }[]; entities: { id: string; slug: string; name: string }[];
  cells_4w: { from_week: string; to_week: string; cells: { entity_id: string; model_id: string; trials: number; mentions: number }[] } }
/** 단서, 시기별로 바꿔 묻는 질문, 단서 둘을 겹친 질문, 공방 질문 */
export const CLUE_SLUGS: string[] = [...new Set([...CLUES, ...VARIANTS, ...MIXES, ...MADE.filter((m) => m.q)].map((c) => c.q!))];

export function toCells(r: RawCells) {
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
  return { from: r.cells_4w.from_week, to: r.cells_4w.to_week, trials, named: new Set([...brands.values()].map((b) => clean(b.name))).size, brands: [...brands.values()].filter((b) => Object.keys(b.by).length >= 2) };
}
