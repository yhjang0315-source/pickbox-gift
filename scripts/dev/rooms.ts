// 데이터베이스를 따로 만들지 않고 선물방까지 돌려 본다: npm run dev:rooms
// 메모리 안의 Postgres(PGlite)에 supabase/setup.sql을 그대로 깔고, 브라우저가 부르는 주소(/rest/v1/rpc/pb_*)만 흉내 낸다.
// 운영과 똑같이 anon 권한으로만 부르므로 표는 직접 못 읽는다. 끄면 방은 모두 사라진다.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = Number(process.env.ROOMS_PORT || 54399);
const db = await PGlite.create({ extensions: { pgcrypto } });
await db.exec(
  'create role anon; create role authenticated; create role service_role; create schema extensions; create extension pgcrypto schema extensions;',
);
await db.exec(readFileSync('supabase/setup.sql', 'utf8'));
await db.exec('grant usage on schema public to anon; set role anon;');

createServer(async (req, res) => {
  const send = (code: number, body: unknown) =>
    res
      .writeHead(code, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
      })
      .end(JSON.stringify(body));
  if (req.method === 'OPTIONS') return send(200, null);
  const fn = req.url?.match(/^\/rest\/v1\/rpc\/(pb_[a-z_]+)$/)?.[1];
  if (!fn || req.method !== 'POST') return send(404, { message: 'pb_ 함수만 부를 수 있어요' });
  try {
    let raw = '';
    for await (const part of req) raw += part;
    const args = Object.entries(JSON.parse(raw || '{}'));
    if (args.some(([k]) => !/^p_[a-z_]+$/.test(k))) return send(400, { message: 'bad argument' });
    const { rows } = await db.query<{ r: unknown }>(
      `select public.${fn}(${args.map(([k], i) => `${k} => $${i + 1}`).join(', ')}) as r`,
      args.map(([, v]) => v),
    );
    send(200, rows[0].r);
  } catch (e) {
    send(400, { message: (e as Error).message });
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`시험용 선물방 서버: http://localhost:${PORT} (끄면 방이 모두 사라져요)`);
  const site = spawn('npx', ['astro', 'dev', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: { ...process.env, PUBLIC_SUPABASE_URL: `http://localhost:${PORT}`, PUBLIC_SUPABASE_KEY: 'local' },
  });
  site.on('exit', (code) => process.exit(code ?? 0));
  for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => site.kill(s));
});
