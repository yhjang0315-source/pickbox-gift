// 나누는 식이 쓰는 AI 점수를 지금 데이터(data/)로 다시 계산해 supabase/scores.sql로 적는다. 여러 번 실행해도 결과가 같다.
// 실행: npm run sql  (setup.sql 끝에도 이어 붙는다). 이미 돌고 있는 데이터베이스에는 이 파일만 실행하면 된다.
import { writeFileSync } from 'node:fs';
import { buildClues, buildVariants, clueScore, lowPick } from '../../src/lib/gift/clues';
import { loadAll } from '../../src/lib/genrank/load';

export function scoresSql(): string {
  const all = loadAll(), clues = buildClues(all), low = clues.flatMap((c) => (lowPick(c) ?? []).map((l) => [c.key, l.under, l.ai] as const));
  return [
    '-- 데이터에서 계산한 AI 점수. 손으로 고치지 않는다. 다시 만들기: npm run sql',
    ...clues.map((c) => `update public.gifts set ai = ${clueScore(c)} where key = '${c.key}';`),
    ...buildVariants(all).map((v) => `update public.gift_variants set ai = ${clueScore(v)} where key = '${v.key}' and tag = '${v.tag}';`),
    'delete from public.gift_low;',
    `insert into public.gift_low(key, under, ai) values\n${low.map((r) => `  ('${r[0]}', ${r[1]}, ${r[2]})`).join(',\n')};`,
  ].join('\n') + '\n';
}
if (process.argv[1]?.endsWith('scores.ts')) writeFileSync('supabase/scores.sql', scoresSql());
