import { it, expect } from 'vitest';
import { mkdtempSync, cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { categoryLead, BUCKET_TITLE } from '../../src/lib/genrank/view';
import { loadAll } from '../../src/lib/genrank/load';

const base = { key: 'k', name: '품목', window: { from_week: 'a', to_week: 'b' }, agreement: 0.1, insufficient: false };
const brand = (name: string, n: number) => ({ id: name, slug: name, name, categoryRank: 1, picks: [], pickedCount: n, activeModels: n, bucket: 'all' as const });

it('category lead counts active models instead of saying six', () => {
  const c = { ...base, models: Array.from({ length: 5 }, (_, i) => ({ modelId: `m${i}`, name: `M${i}` })), brands: [brand('X', 5)] };
  const t = categoryLead(c);
  expect(t).toContain('AI 5곳');
  expect(t).not.toContain('여섯');
});

it('most bucket says 절반 이상', () => {
  expect(BUCKET_TITLE.most).toBe('절반 이상의 AI가 꼽은 브랜드');
});

it('loadAll skips a category whose results.json is missing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'raw-'));
  cpSync('data/sample/products-food-coffee', join(dir, 'products-food-coffee'), { recursive: true });
  cpSync('data/sample/products-pets-dog-food', join(dir, 'products-pets-dog-food'), { recursive: true });
  rmSync(join(dir, 'products-pets-dog-food', 'results.json'));
  const keys = loadAll(dir).map((x) => x.consensus.key);
  expect(keys).toEqual(['products-food-coffee']);
});

import { compactResults } from '../../src/lib/genrank/compact';
it('compactResults keeps only fields the site uses', () => {
  const r = { results: [{ question: { slug: 'a', text: 't' }, models: [{ model_id: 'm', name: 'M', provider: 'p' }], cells_4w: {}, responses: [{ model_id: 'm', status: 'ok', response_text: 'long', citations: [{ url: 'u' }], entities: [{ id: 'i', slug: 's', name: 'S', rank: 1, role: 'answer' }] }] }] };
  expect(compactResults(r as any)).toEqual({ results: [{ question: { slug: 'a' }, models: [{ model_id: 'm', name: 'M' }], responses: [{ model_id: 'm', status: 'ok', entities: [{ slug: 's', name: 'S', rank: 1 }] }] }] });
});

it('loadAll drops categories with no matrix rows', () => {
  const dir = mkdtempSync(join(tmpdir(), 'raw-'));
  cpSync('data/sample/products-food-coffee', join(dir, 'a'), { recursive: true });
  cpSync('data/sample/products-food-coffee', join(dir, 'b'), { recursive: true });
  const f = join(dir, 'b', 'matrix.json');
  const m = JSON.parse(readFileSync(f, 'utf8')); m.rows = []; m.category.key = 'b'; writeFileSync(f, JSON.stringify(m));
  expect(loadAll(dir).length).toBe(1);
});
