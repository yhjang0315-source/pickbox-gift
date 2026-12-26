import { readFileSync } from 'node:fs';
import { clean } from './clues';
import { MADE } from './made.js';

type Cell = { to: string; trials: Record<string, number>; brands: { slug: string; name: string; by: Record<string, number> }[] };
/** 여섯 번에 한 번은 나와야 보여 준다(24번 중 4번) */
const ENOUGH = 1 / 6;
/** 찾아갈 공방이 아니라 예약만 받는 곳이라 이름으로 권하지 않는다 */
const NOT_SHOP = ['네이버 예약'];
/** 공방·주문제작 질문마다 AI 두 곳 이상이 답한 이름을 많이 나온 순으로 셋까지 */
export function buildMade(file = 'data/clue_cells.json') {
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cell>;
  return Object.fromEntries(MADE.flatMap((m) => {
    if (!m.q) return [];
    const d = all[m.q];
    if (!d) throw new Error(`made question missing: ${m.q}`);
    const [y, mon] = d.to.split('-');
    const tries = Object.values(d.trials).reduce((a, v) => a + v, 0);
    const names = d.brands.map((b) => ({ name: clean(b.name), slug: b.slug, hits: Object.values(b.by).reduce((a, v) => a + v, 0) }))
      .filter((b) => b.hits >= tries * ENOUGH && !NOT_SHOP.includes(b.name)).sort((a, b) => b.hits - a.hits || a.name.localeCompare(b.name, 'ko')).slice(0, 3);
    return [[m.q, { tries, month: `${y}년 ${Number(mon)}월까지 4주`, names }]];
  }));
}
