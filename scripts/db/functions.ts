// 마이그레이션을 메모리 Postgres에 모두 실행한 뒤, 지금 돌아가는 pb_* 함수의 완성본을 supabase/functions.sql로 적는다(읽기용).
// 실행: npm run sql
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, writeFileSync } from 'node:fs';

export async function dumpFunctions(): Promise<string> {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec('create role anon; create role authenticated; create role service_role; create schema extensions; create extension pgcrypto schema extensions;');
  await db.exec(readFileSync('supabase/setup.sql', 'utf8'));
  const { rows } = await db.query<{ d: string }>("select pg_get_functiondef(p.oid) as d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'pb\\_%' order by p.proname, p.oid::regprocedure::text");
  await db.close();
  return `-- 읽기용: 마이그레이션을 모두 적용한 뒤의 pb_* 함수 완성본. 설치에는 setup.sql을 쓴다. 다시 만들기: npm run sql\n\n${rows.map((r) => `${r.d.trim()};\n`).join('\n')}`;
}
if (process.argv[1]?.endsWith('functions.ts')) writeFileSync('supabase/functions.sql', await dumpFunctions());
