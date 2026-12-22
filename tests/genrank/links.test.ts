import { it, expect } from 'vitest';
import { genrankEntityUrl, GENRANK_HOME, GENRANK_API_PAGE } from '../../src/lib/genrank/links';
it('builds encoded entity url', () => {
  expect(genrankEntityUrl('울트라-마린-jeju')).toBe('https://www.genrank.com/ko-kr/e/%EC%9A%B8%ED%8A%B8%EB%9D%BC-%EB%A7%88%EB%A6%B0-jeju');
  expect(GENRANK_HOME).toBe('https://www.genrank.com/ko-kr');
  expect(GENRANK_API_PAGE).toBe('https://www.genrank.com/data/api');
});
import { shortModelName } from '../../src/lib/genrank/models';
it('maps model ids to short Korean names', () => {
  expect(shortModelName('serpapi/naver-ai-overview', 'Naver AI Briefing')).toBe('네이버 AI 브리핑');
  expect(shortModelName('openai/gpt-6-luna', 'GPT-6 Luna')).toBe('ChatGPT');
  expect(shortModelName('unknown/x', 'Fallback')).toBe('Fallback');
});
