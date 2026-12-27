// 단서와 이어진 질문의 4주 반복 측정(cells_4w)을 한꺼번에 받아 data/clue_cells.json으로 저장한다.
// 실행: npm run fetch:clues  (하루 한도가 질문 109개보다 커야 한다. 무료 한도면 npm run refresh로 나눠 받는다)
import { writeFileSync } from 'node:fs';
import { createClient } from '../../src/lib/genrank/api';
import { CLUE_SLUGS, toCells, type RawCells } from '../../src/lib/genrank/cells';

const client = createClient(), out: Record<string, unknown> = {};
for (let i = 0; i < CLUE_SLUGS.length; i += 50)
  for (const r of ((await client.fetchJson('/questions/results', { slugs: CLUE_SLUGS.slice(i, i + 50).join(',') })) as { results: RawCells[] }).results) out[r.question.slug] = toCells(r);
writeFileSync('data/clue_cells.json', JSON.stringify(out));
console.log('done', Object.keys(out).length);
