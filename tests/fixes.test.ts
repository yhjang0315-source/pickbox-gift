import { it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { categoryLead, BUCKET_TITLE } from '../src/lib/view';
import { loadAll } from '../src/lib/load';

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
  cpSync('data/sample/products-food', join(dir, 'products-food'), { recursive: true });
  cpSync('data/sample/products-electronics', join(dir, 'products-electronics'), { recursive: true });
  rmSync(join(dir, 'products-electronics', 'results.json'));
  const keys = loadAll(dir).map((x) => x.consensus.key);
  expect(keys).toEqual(['products-food']);
});
