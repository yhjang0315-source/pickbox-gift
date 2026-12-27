// 여러 사람이 각자 AI에게 물었을 때 선물이 겹치는 정도. 첫 화면과 /overlap이 함께 쓴다.
import { readFileSync } from 'node:fs';
import { shortModelName } from '../genrank/models';
import type { LoadedCategory } from '../genrank/load';
import { audOf, clean, type ClueView } from './clues';
import { AIS, TRIES, type FamilyGift, type Name } from './family';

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
/** 브라우저에서 식구 수와 AI를 바꿔 계산할 수 있게 줄인 기록. 어떤 조합에서도 1위가 될 수 없는 이름은 뺀다 */
export function familyGifts(clues: ClueView[], file = 'data/clue_cells.json'): FamilyGift[] {
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cells>;
  return clues.map((c) => {
    const d = all[c.q],
      at = AIS.map((a) => Object.keys(d.trials).find((m) => m.includes(a.at))),
      names = new Map<string, { slug: string; h: number[] }>();
    if (at.some((m) => !m || d.trials[m] !== TRIES)) throw new Error(`${c.key}: AI 여섯 곳에 네 번씩 물은 기록이 아닙니다`);
    for (const b of d.brands) {
      const n = clean(b.name),
        old = names.get(n);
      names.set(n, { slug: old?.slug ?? b.slug, h: at.map((m, i) => Math.max(old?.h[i] ?? 0, b.by[m!] ?? 0)) });
    }
    const rows = [...names].map(([n, x]) => ({ n, ...x })),
      keep = rows.filter((x, i) => !rows.some((y, j) => j !== i && y.h.every((v, k) => v >= x.h[k]) && (j < i || y.h.some((v, k) => v > x.h[k]))));
    return { key: c.key, label: c.label, aud: audOf(c.key), names: keep.map((x): Name => [x.n, x.slug, x.h.join('')]) };
  });
}
/** 이 질문에 그 AI가 가장 최근 주에 맨 먼저 답한 이름 */
export function firstAnswer(cats: LoadedCategory[], c: ClueView, model: string) {
  const q = cats.find((x) => x.consensus.key === c.cat)?.questions.find((x) => x.slug === c.q),
    b = q?.answers.find((a) => a.modelId.includes(model))?.brands[0];
  return { ai: AIS.find((a) => a.at === model)?.name ?? shortModelName(model, model), name: b ? clean(b.name) : '', slug: b?.slug ?? '' };
}
