// 여러 사람이 각자 AI에게 물었을 때 선물이 겹치는 정도. 첫 화면과 /overlap이 함께 쓴다.
import { readFileSync } from 'node:fs';
import { shortModelName } from '../genrank/models';
import type { LoadedCategory } from '../genrank/load';
import { clean, type ClueView } from './clues';

/** AI마다 물은 횟수(trials)와, 이름마다 그 이름이 든 답의 횟수(by) */
export interface Cells {
  trials: Record<string, number>;
  brands: { name: string; slug: string; by: Record<string, number> }[];
}
/**
 * 세 사람이 서로 다른 AI에 한 번씩 물었을 때 세 답에 같은 이름이 들 확률.
 * AI 셋을 고르는 모든 경우를 똑같이 보고, 주마다의 답은 서로 관계없다고 본다. 가장 잘 겹치는 이름 하나만 세므로 실제보다 낮으면 낮았지 높지 않다.
 */
export function trioOverlap(d: Cells): { name: string; slug: string; p: number } {
  const models = Object.keys(d.trials).filter((m) => d.trials[m] > 0);
  const names = new Map<string, { slug: string; by: Record<string, number> }>();
  for (const b of d.brands) {
    const n = clean(b.name),
      x = names.get(n) ?? { slug: b.slug, by: {} };
    for (const [m, v] of Object.entries(b.by)) x.by[m] = Math.max(x.by[m] ?? 0, v); // 표기만 다른 이름이 한 답에 함께 나왔을 수 있어 더하지 않는다
    names.set(n, x);
  }
  let best = { name: '', slug: '', p: 0 };
  for (const [name, { slug, by }] of names) {
    const p = models.map((m) => (by[m] ?? 0) / d.trials[m]);
    let sum = 0,
      n = 0;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++)
        for (let k = j + 1; k < p.length; k++) {
          sum += p[i] * p[j] * p[k];
          n++;
        }
    if (n && sum / n > best.p) best = { name, slug, p: sum / n };
  }
  return best;
}
/** 모든 단서를 잘 겹치는 순서로 */
export function overlaps(clues: ClueView[], file = 'data/clue_cells.json') {
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cells>;
  return clues.map((c) => ({ c, ...trioOverlap(all[c.q]) })).sort((a, b) => b.p - a.p || a.c.label.localeCompare(b.c.label, 'ko'));
}
/** 이 질문에 그 AI가 가장 최근 주에 맨 먼저 답한 이름 */
export function firstAnswer(cats: LoadedCategory[], c: ClueView, model: string) {
  const q = cats.find((x) => x.consensus.key === c.cat)?.questions.find((x) => x.slug === c.q),
    b = q?.answers.find((a) => a.modelId === model)?.brands[0];
  return { ai: shortModelName(model, model), name: b ? clean(b.name) : '', slug: b?.slug ?? '' };
}
