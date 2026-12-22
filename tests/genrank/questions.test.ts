import { describe, it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildQuestionViews } from '../../src/lib/genrank/questions';
import { loadAll } from '../../src/lib/genrank/load';

const q = (slug: string, status: string, score: number) => ({ slug, text: `질문 ${slug}`, intent: 'best', status, rank: { score } });
const questions = { questions: [q('a', 'active', 1), q('b', 'active', 5), q('r', 'retired', 9)] };
const results = {
  results: [
    { question: { slug: 'a' }, models: [{ model_id: 'm1', name: 'M1' }, { model_id: 'm2', name: 'M2' }],
      responses: [
        { model_id: 'm1', status: 'ok', entities: [{ slug: 'y', name: 'Y', rank: 2 }, { slug: 'x', name: 'X', rank: 1 }] },
        { model_id: 'm2', status: 'failed', entities: [{ slug: 'z', name: 'Z', rank: 1 }] },
      ] },
    { question: { slug: 'b' }, models: [{ model_id: 'm1', name: 'M1' }], responses: [{ model_id: 'm1', status: 'empty', entities: [] }] },
  ],
};

describe('buildQuestionViews', () => {
  const v = buildQuestionViews(questions as any, results as any);
  it('retired questions excluded and sorted by score desc', () => {
    expect(v.map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('entities sorted by rank', () => {
    expect(v[1].answers[0].brands.map((b) => b.slug)).toEqual(['x', 'y']);
  });
  it('failed/empty response shows status and no brands', () => {
    expect(v[1].answers[1]).toMatchObject({ status: 'failed', brands: [] });
    expect(v[0].answers[0]).toMatchObject({ status: 'empty', brands: [] });
  });
});

describe('loadAll', () => {
  it('falls back to data/sample when raw dir missing', () => {
    const missing = join(mkdtempSync(join(tmpdir(), 'raw-')), 'nope');
    const all = loadAll(missing);
    expect(all.length).toBeGreaterThan(0);
    expect(all[0].consensus.key).toBeTruthy();
  });
});
