import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { dirname } from 'node:path';

export const API_BASE = 'https://www.genrank.com/api/v2';
const MIN_GAP_MS = 2200;
const MAX_RETRIES = 3;

export class ApiError extends Error {
  constructor(public status: number, public path: string) {
    super(`GenRank API ${status} on ${path}`);
  }
}

type Params = Record<string, string | number>;
export interface ClientOptions {
  fetchImpl?: (url: string) => Promise<Response>;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

async function defaultFetch(url: string): Promise<Response> {
  try { process.loadEnvFile('.env'); } catch { /* .env가 없으면 환경변수만 쓴다 */ }
  const { fetch, EnvHttpProxyAgent } = await import('undici');
  // 키는 환경변수로만 받는다. 키를 프록시가 넣어 주는 환경이면 비워 둬도 된다.
  const key = process.env.GENRANK_API_KEY;
  return fetch(url, { dispatcher: new EnvHttpProxyAgent(), headers: key ? { Authorization: `Bearer ${key}` } : {} }) as unknown as Response;
}

export function createClient(opts: ClientOptions = {}) {
  const fetchImpl = opts.fetchImpl ?? defaultFetch;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = opts.now ?? Date.now;
  let last = -Infinity;

  async function fetchJson(path: string, params: Params): Promise<unknown> {
    const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), language: 'ko' });
    const url = `${API_BASE}${path}?${qs}`;
    for (let attempt = 0; ; attempt++) {
      const wait = last + MIN_GAP_MS - now();
      if (wait > 0) await sleep(wait);
      last = now();
      const res = await fetchImpl(url);
      if (res.ok) return res.json();
      if (res.status === 429 && attempt < MAX_RETRIES) {
        const reset = Number(res.headers.get('X-Ratelimit-Reset'));
        const ms = Number.isFinite(reset) && reset > 0 ? reset * 1000 - now() + 1000 : 60_000;
        await sleep(Math.max(ms, MIN_GAP_MS));
        continue;
      }
      throw new ApiError(res.status, path);
    }
  }

  async function fetchToFile(path: string, params: Params, outFile: string, force = false): Promise<'skipped' | 'written'> {
    if (!force && existsSync(outFile) && statSync(outFile).size > 0) return 'skipped';
    const data = await fetchJson(path, params);
    mkdirSync(dirname(outFile), { recursive: true });
    writeFileSync(outFile, JSON.stringify(data));
    return 'written';
  }

  return { fetchJson, fetchToFile };
}
