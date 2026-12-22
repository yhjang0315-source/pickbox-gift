import { it, expect } from 'vitest';
import { releaseProblems } from '../../scripts/check/check-release';
it('flags placeholder site url and empty operator', () => {
  expect(releaseProblems({ SITE_URL: 'https://example.invalid', OPERATOR_NAME: '', OPERATOR_EMAIL: 'a@b.c' }).length).toBe(2);
  expect(releaseProblems({ SITE_URL: 'https://x.vercel.app', OPERATOR_NAME: 'n', OPERATOR_EMAIL: 'a@b.c' })).toEqual([]);
});
