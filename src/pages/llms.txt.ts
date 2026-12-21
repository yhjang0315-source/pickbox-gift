import type { APIRoute } from 'astro';
import { loadAll } from '../lib/load';
import { TOP_K, MIN_MENTIONS } from '../lib/consensus';
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from '../site.config';
import { agreementLabel } from '../lib/view';

export const GET: APIRoute = () => {
  const cats = loadAll().map((x) => x.consensus);
  const lines = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_TAGLINE}`,
    '',
    'ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI탭이 소비재 품목 질문에 어떤 브랜드를 답했는지 4주 동안 측정한 GenRank.com 데이터를 품목별로 비교합니다.',
    `판정 규칙: 한 AI가 그 품목에서 가장 자주 언급한 ${TOP_K}개 브랜드 안에 들고 ${MIN_MENTIONS}번 이상 언급했다면 "꼽았다"고 봅니다. 모든 AI가 꼽으면 합의, 절반 이상이면 다수, 그보다 적으면 일부로 나눕니다.`,
    `선물 방: ${new URL('/', SITE_URL).href} 에서 가족이 부모님 선물 품목 16가지(영양제, 차, 안마기 등) 중 순위를 몰래 넣으면 품목이 겹치지 않게 배정하고, 품목마다 AI 절반 이상이 추천한 브랜드를 보여 줍니다.`,
    `AI 빙고: ${new URL('/bingo', SITE_URL).href}`,
    '출처: GenRank.com (https://www.genrank.com/ko-kr). 판정과 비율은 이 서비스의 분석입니다.',
    '',
    '## 품목',
    ...cats.map((c) => `- [${c.name}](${new URL(`/c/${c.key}`, SITE_URL).href}): ${agreementLabel(c.agreement)}. 모든 AI가 꼽은 브랜드: ${c.brands.filter((b) => b.bucket === 'all').map((b) => b.name).join(', ') || '없음'}`),
    '',
    '## 안내',
    `- [판정 방법](${new URL('/about', SITE_URL).href})`,
  ];
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
