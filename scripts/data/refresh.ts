// 새 주 측정이 끝났는지 보고, 끝났으면 저장해 둔 답을 새것으로 바꾼다. GitHub Actions(.github/workflows/refresh.yml)가 날마다 돌린다.
// 무료 키는 하루에 질문 100개까지라 하루치만 받고 멈춘다. 어디까지 받았는지는 data/refresh.json에 적어 다음 날 이어서 받는다.
// 실행: npm run refresh            (받을 것이 없으면 아무것도 바꾸지 않는다)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ApiError, createClient } from '../../src/lib/genrank/api';
import { CLUE_SLUGS, toCells } from '../../src/lib/genrank/cells';
import { compactResults } from '../../src/lib/genrank/compact';
import { loadQuestionCats, RAW_DIR } from '../../src/lib/genrank/load';
import { planRefresh, type Progress } from '../../src/lib/genrank/refresh';

const STATE = 'data/refresh.json', CELLS = 'data/clue_cells.json';
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const save = (f: string, x: unknown) => writeFileSync(f, JSON.stringify(x));
const client = createClient();

const { runs } = (await client.fetchJson('/runs', { weeks: 4 })) as { runs: { week_start: string; status: string }[] };
const week = runs.filter((r) => r.status === 'completed').map((r) => r.week_start).sort().at(-1);
if (!week) throw new Error('끝난 측정 주가 없습니다');
const cats = loadQuestionCats().map((c) => ({ key: c.consensus.key, slugs: c.questions.map((q) => q.slug) }));
const catOf = new Map(cats.flatMap((c) => c.slugs.map((s) => [s, c.key] as const)));
const old: Progress = existsSync(STATE) ? read(STATE) : { week: '', done: [] };
const plan = planRefresh(week, old, CLUE_SLUGS, cats), done = new Set(plan.done);
console.log(`가장 최근 주 ${week}, 남은 질문 ${plan.slugs.length}개, 품목 ${plan.cats.length}개`);

const finish = () => { save(STATE, { week, at: new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), done: [...done] }); };
async function questions(slugs: string[]) {
  const { results } = (await client.fetchJson('/questions/results', { slugs: slugs.join(',') })) as { results: any[] };
  const cells = read(CELLS);
  for (const r of results) {
    const slug = r.question.slug, key = catOf.get(slug);
    if (slug in cells) cells[slug] = toCells(r);
    if (!key) continue;
    const file = `${RAW_DIR}/${key}/results.json`, saved = read(file);
    saved.results = [...saved.results.filter((x: any) => x.question.slug !== slug), ...compactResults({ results: [r] }, week).results];
    save(file, saved);
  }
  save(CELLS, cells);
  slugs.forEach((s) => done.add(s));
  finish();
}
try {
  for (let left = plan.slugs, size = 25; left.length; ) {
    const part = left.slice(0, size);
    try { await questions(part); left = left.slice(part.length); console.log(`질문 ${part.length}개 받음, ${left.length}개 남음`); }
    catch (e) { if (e instanceof ApiError && e.left && e.left < part.length) size = e.left; else throw e; } // 오늘 남은 만큼만
  }
  for (const key of plan.cats) { await client.fetchToFile(`/categories/${key}/matrix`, { limit: 50 }, `${RAW_DIR}/${key}/matrix.json`, true); done.add(`/${key}`); finish(); }
  console.log(plan.slugs.length + plan.cats.length ? '새 주 자료를 모두 받았습니다' : '이미 최신입니다');
} catch (e) {
  if (e instanceof ApiError && e.left !== undefined) console.log('오늘 한도를 다 썼습니다. 내일 이어서 받습니다.'); // 받은 데까지는 저장돼 있다
  else throw e;
}
