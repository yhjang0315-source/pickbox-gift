import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { computeConsensus, type CategoryConsensus } from './consensus';
import { buildQuestionViews, type QuestionView } from './questions';
import { CLUES, MIXES, VARIANTS } from '../gift/clues';
import { GIFTS, KO_NAME, NOT_BRANDS, GIFT_SKIP } from '../gift/gifts';

export const RAW_DIR = 'data/raw';
export const SAMPLE_DIR = 'data/sample';
export interface LoadedCategory { consensus: CategoryConsensus; questions: QuestionView[] }

const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));

const FILES = ['matrix.json', 'questions.json', 'results.json'];
const complete = (dir: string, k: string) => FILES.every((f) => existsSync(join(dir, k, f)));

function resolveDir(dir: string): string {
  return existsSync(dir) && readdirSync(dir).some((d) => complete(dir, d)) ? dir : SAMPLE_DIR;
}

export function loadCategory(key: string, dir = RAW_DIR): LoadedCategory {
  const base = join(resolveDir(dir), key);
  const consensus = computeConsensus(read(join(base, 'matrix.json')));
  const questions = buildQuestionViews(read(join(base, 'questions.json')), read(join(base, 'results.json')));
  const skip = GIFT_SKIP[consensus.key];
  consensus.brands = consensus.brands.filter((b) => !NOT_BRANDS.has(b.name) && !skip?.has(b.name));
  for (const q of questions) for (const a of q.answers) a.brands = a.brands.filter((b) => !NOT_BRANDS.has(b.name));
  for (const b of consensus.brands) b.name = b.name.replace(/\s*\([^)]*브랜드\)$/, '');
  // 화면에 보이는 이름만 한국어로(링크용 slug는 그대로)
  for (const b of consensus.brands) b.name = KO_NAME[b.name] ?? b.name;
  for (const q of questions) for (const a of q.answers) for (const b of a.brands) b.name = KO_NAME[b.name] ?? b.name;
  return { consensus, questions };
}

export function loadAll(dir = RAW_DIR): LoadedCategory[] {
  const d = resolveDir(dir);
  return readdirSync(d)
    .filter((k) => complete(d, k))
    .map((k) => loadCategory(k, d))
    .filter((x) => x.consensus.brands.length > 0);
}

/** 선물방 품목만(페이지 생성용). 품목 이름은 선물방에서 쓰는 이름으로 맞춘다. */
/** 품목 목록에는 없지만 겹친 선물의 질문 페이지는 있어야 하는 품목(초콜릿)까지 */
export function loadQuestionCats(dir = RAW_DIR): (LoadedCategory & { only?: string[] })[] {
  const gifts = loadGiftCats(dir), has = new Set(gifts.map((x) => x.consensus.key)), all = loadAll(dir), extra = new Map<string, string[]>();
  for (const m of [...CLUES, ...VARIANTS, ...MIXES]) if (!has.has(m.cat)) extra.set(m.cat, [...(extra.get(m.cat) ?? []), m.q]);
  return [...gifts, ...[...extra].map(([k, qs]) => { const x = all.find((y) => y.consensus.key === k)!; return { ...x, questions: x.questions.filter((q) => qs.includes(q.slug)), only: qs }; })];
}
export function loadGiftCats(dir = RAW_DIR): LoadedCategory[] {
  const all = loadAll(dir);
  return GIFTS.flatMap((g) => {
    const x = all.find((y) => y.consensus.key === g.key);
    return x ? [{ ...x, consensus: { ...x.consensus, name: g.label } }] : [];
  });
}
