import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient, ApiError } from '../../src/lib/genrank/api';

function res(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers });
}
function harness(responses: Response[], start = 1_000_000) {
  let t = start;
  const calls: string[] = [];
  const sleeps: number[] = [];
  const client = createClient({
    fetchImpl: (async (url: string) => { calls.push(String(url)); return responses.shift()!; }) as any,
    sleep: async (ms) => { sleeps.push(ms); t += ms; },
    now: () => t,
  });
  return { client, calls, sleeps };
}

describe('api client', () => {
  it('adds language=ko', async () => {
    const h = harness([res(200, { ok: 1 })]);
    await h.client.fetchJson('/models', {});
    expect(h.calls[0]).toContain('language=ko');
    expect(h.calls[0]).toMatch(/^https:\/\/www\.genrank\.com\/api\/v2\/models\?/);
  });
  it('retries after 429 until reset', async () => {
    const start = 1_000_000;
    const reset = String(Math.floor(start / 1000) + 5);
    const h = harness([res(429, {}, { 'X-Ratelimit-Reset': reset }), res(200, { ok: 2 })], start);
    const out = await h.client.fetchJson('/models', {});
    expect(out).toEqual({ ok: 2 });
    expect(Math.max(...h.sleeps)).toBeGreaterThanOrEqual(5000);
  });
  it('하루 한도를 다 쓰면 기다리지 않고 남은 수와 함께 알린다', async () => {
    const h = harness([res(429, {}, { 'Retry-After': '17813', 'X-Quota-Remaining': '47' })]);
    await expect(h.client.fetchJson('/questions/results', {})).rejects.toMatchObject({ status: 429, left: 47 });
    expect(h.sleeps).toEqual([]);
  });
  it('throws ApiError on 404', async () => {
    const h = harness([res(404, {})]);
    await expect(h.client.fetchJson('/x', {})).rejects.toBeInstanceOf(ApiError);
  });
  it('spaces requests by at least 2200ms', async () => {
    const h = harness([res(200, {}), res(200, {})]);
    await h.client.fetchJson('/a', {});
    await h.client.fetchJson('/b', {});
    expect(h.sleeps.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(2200);
  });
  it('fetchToFile skips existing non-empty file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'api-'));
    const f = join(dir, 'x.json');
    writeFileSync(f, '{"a":1}');
    const h = harness([]);
    expect(await h.client.fetchToFile('/x', {}, f)).toBe('skipped');
    expect(h.calls.length).toBe(0);
  });
});
