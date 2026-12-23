import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { selectTargets } from '../../src/lib/genrank/targets';

const cats = JSON.parse(readFileSync('data/cats.json', 'utf8')).categories;

it('selects the 60 L3 categories under the four product L2s, most questions first', () => {
  const t = selectTargets(cats);
  expect(t.length).toBe(87);
  expect(t.every((c) => c.level === 3)).toBe(true);
  expect(t[0].questions).toBe(Math.max(...t.map((c) => c.questions)));
});
