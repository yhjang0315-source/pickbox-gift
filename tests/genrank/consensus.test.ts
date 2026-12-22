import { describe, it, expect } from 'vitest';
import { computeConsensus, type MatrixResponse } from '../../src/lib/genrank/consensus';

const MODELS = ['a', 'b', 'c', 'd', 'e', 'f'];
function matrix(rows: number[][], trials: number[] = MODELS.map(() => 100)): MatrixResponse {
  return {
    category: { key: 'k', name_ko: '품목', name_en: 'K', level: 3 },
    window: { from_week: '2026-11-29', to_week: '2026-12-20' },
    surfaces: MODELS.map((m) => ({ model_id: m, name: m.toUpperCase(), role: 'scored', weight: 1 })),
    rows: rows.map((ms, i) => ({
      id: `id${i}`, slug: `b${i}`, name: `B${i}`, rank: i + 1, pinned: false,
      cells: ms.map((m, j) => ({ model_id: MODELS[j], trials: trials[j], mentions: m })),
      total: { trials: 0, mentions: 0 },
    })),
  };
}
const desc = (n: number) => Array.from({ length: n }, (_, i) => MODELS.map(() => 50 - i));

describe('computeConsensus', () => {
  it('all six pick → bucket all', () => {
    const c = computeConsensus(matrix(desc(12)));
    expect(c.brands[0].pickedCount).toBe(6);
    expect(c.brands[0].bucket).toBe('all');
  });
  it('one model with 0 trials → activeModels 5', () => {
    const c = computeConsensus(matrix(desc(12), [100, 100, 100, 100, 100, 0]));
    expect(c.brands[0].activeModels).toBe(5);
    expect(c.brands[0].bucket).toBe('all');
    expect(c.models.length).toBe(5);
  });
  it('mentions below MIN_MENTIONS (2) is not a pick even in top 10', () => {
    const rows = desc(12);
    rows[0] = [1, 50, 50, 50, 50, 50];
    rows.forEach((r, i) => { if (i > 0) r[0] = 0; });
    const c = computeConsensus(matrix(rows));
    expect(c.brands.find((b) => b.slug === 'b0')!.picks[0].picked).toBe(false);
  });
  it('ties share rank', () => {
    const rows = desc(12);
    rows[10] = MODELS.map(() => 41); // ties row 9 (41)
    const c = computeConsensus(matrix(rows));
    const r9 = c.brands.find((b) => b.slug === 'b9')!.picks[0].rankInModel;
    const r10 = c.brands.find((b) => b.slug === 'b10')!.picks[0].rankInModel;
    expect(r9).toBe(10); expect(r10).toBe(10);
  });
  it('bucket most and few', () => {
    const rows = desc(12);
    rows[11] = [99, 99, 99, 0, 0, 0];
    rows[10] = [99, 0, 0, 0, 0, 0];
    const c = computeConsensus(matrix(rows));
    expect(c.brands.find((b) => b.slug === 'b11')!.bucket).toBe('most');
    expect(c.brands.find((b) => b.slug === 'b10')!.bucket).toBe('few');
  });
  it('agreement is 1 for identical columns', () => {
    expect(computeConsensus(matrix(desc(12))).agreement).toBeCloseTo(1);
  });
  it('agreement null and insufficient when rows < 10', () => {
    const c = computeConsensus(matrix(desc(5)));
    expect(c.agreement).toBeNull();
    expect(c.insufficient).toBe(true);
  });
  it('ignores observed surfaces', () => {
    const m = matrix(desc(12));
    m.surfaces[5].role = 'observed';
    expect(computeConsensus(m).models.length).toBe(5);
  });
});
