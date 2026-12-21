import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { loadAll } from '../src/lib/load';
import { genrankEntityUrl } from '../src/lib/links';

const all = loadAll();
const html = (p: string) => readFileSync(`dist/${p}`, 'utf8');

beforeAll(() => { execSync('npx astro build', { stdio: 'ignore' }); }, 180_000);

describe('built site', () => {
  it('index has 출처 link to GenRank home', () => {
    expect(html('index.html')).toMatch(/<a[^>]+href="https:\/\/www\.genrank\.com\/ko-kr"[^>]*>출처: GenRank\.com<\/a>/);
  });
  it('every category page exists', () => {
    for (const c of all) expect(existsSync(`dist/c/${c.consensus.key}/index.html`)).toBe(true);
  });
  it('category page has no scripts except JSON-LD', () => {
    const h = html(`c/${all[0].consensus.key}/index.html`);
    const scripts = h.match(/<script[^>]*>/g) ?? [];
    expect(scripts.every((s) => s.includes('application/ld+json'))).toBe(true);
  });
  it('brand link href equals genrankEntityUrl(slug)', () => {
    const c = all[0].consensus;
    const b = c.brands.find((x) => x.bucket !== 'none')!;
    expect(html(`c/${c.key}/index.html`)).toContain(`href="${genrankEntityUrl(b.slug)}"`);
  });
  it('shows raw counts beside rates', () => {
    const c = all[0].consensus;
    const p = c.brands.find((x) => x.bucket !== 'none')!.picks[0];
    expect(html(`c/${c.key}/index.html`)).toContain(`${p.mentions}/${p.trials}`);
  });
});
