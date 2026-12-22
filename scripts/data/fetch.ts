// 수집 CLI: GenRank API → data/raw/<key>/{matrix,questions,results}.json
// 실행: npm run fetch  (이미 받은 파일은 건너뜀, 전부 새로 받기: npm run fetch -- --force. GenRank API 키 필요. 이 환경에선 프록시가 주입)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createClient } from '../../src/lib/genrank/api';
import { selectTargets } from '../../src/lib/genrank/targets';
import { compactResults } from '../../src/lib/genrank/compact';

const RAW = 'data/raw';
const force = process.argv.includes('--force');
const client = createClient();
const cats = JSON.parse(readFileSync('data/cats.json', 'utf8')).categories;
const targets = selectTargets(cats);
let week = '';

for (const [i, c] of targets.entries()) {
  const dir = `${RAW}/${c.key}`;
  const m = await client.fetchToFile(`/categories/${c.key}/matrix`, { limit: 50 }, `${dir}/matrix.json`, force);
  const q = await client.fetchToFile(`/categories/${c.key}/questions`, { limit: 200 }, `${dir}/questions.json`, force);
  const resultsFile = `${dir}/results.json`;
  let r: string = 'skipped';
  if (force || !existsSync(resultsFile)) {
    const qs = JSON.parse(readFileSync(`${dir}/questions.json`, 'utf8')).questions as { slug: string; status: string }[];
    const slugs = qs.filter((x) => x.status === 'active').map((x) => x.slug);
    const results: unknown[] = [];
    for (let s = 0; s < slugs.length; s += 50) {
      const part = (await client.fetchJson('/questions/results', { slugs: slugs.slice(s, s + 50).join(',') })) as { results: unknown[] };
      results.push(...part.results);
    }
    writeFileSync(resultsFile, JSON.stringify(compactResults({ results } as any)));
    r = 'written';
  }
  const mx = JSON.parse(readFileSync(`${dir}/matrix.json`, 'utf8'));
  week = mx.window?.to_week ?? week;
  console.log(`${i + 1}/${targets.length} ${c.key} matrix=${m} questions=${q} results=${r}`);
}
writeFileSync(`${RAW}/_manifest.json`, JSON.stringify({ fetched_at: new Date().toISOString(), week, keys: targets.map((c) => c.key) }, null, 2));
console.log('done', week);
