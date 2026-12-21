import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { computeConsensus, type CategoryConsensus } from './consensus';
import { buildQuestionViews, type QuestionView } from './questions';

export const RAW_DIR = 'data/raw';
export const SAMPLE_DIR = 'data/sample';
export interface LoadedCategory { consensus: CategoryConsensus; questions: QuestionView[] }

const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));

function resolveDir(dir: string): string {
  return existsSync(dir) && readdirSync(dir).some((d) => existsSync(join(dir, d, 'matrix.json'))) ? dir : SAMPLE_DIR;
}

export function loadCategory(key: string, dir = RAW_DIR): LoadedCategory {
  const base = join(resolveDir(dir), key);
  return {
    consensus: computeConsensus(read(join(base, 'matrix.json'))),
    questions: buildQuestionViews(read(join(base, 'questions.json')), read(join(base, 'results.json'))),
  };
}

export function loadAll(dir = RAW_DIR): LoadedCategory[] {
  const d = resolveDir(dir);
  return readdirSync(d)
    .filter((k) => existsSync(join(d, k, 'matrix.json')))
    .map((k) => loadCategory(k, d));
}
