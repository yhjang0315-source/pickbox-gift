import { it, expect } from 'vitest';
import { renderVerdictPng } from '../../src/lib/share/og';
import { loadAll } from '../../src/lib/genrank/load';

it('renderVerdictPng returns a 1200x630 PNG', async () => {
  const c = loadAll()[0].consensus;
  const b = c.brands.find((x) => x.bucket !== 'none')!;
  const png = await renderVerdictPng(b, c.name);
  expect([...png.slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  const view = new DataView(png.buffer, png.byteOffset);
  expect(view.getUint32(16)).toBe(1200);
  expect(view.getUint32(20)).toBe(630);
}, 30_000);
