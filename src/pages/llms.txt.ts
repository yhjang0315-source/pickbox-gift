import type { APIRoute } from 'astro';
import { loadQuestionCats } from '../lib/genrank/load';
import { CLUES } from '../lib/gift/clues';
import { TOP_K, MIN_MENTIONS } from '../lib/genrank/consensus';
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from '../site.config';
import { agreementLabel } from '../lib/genrank/view';

export const GET: APIRoute = () => {
  const cats = loadQuestionCats().map((x) => x.consensus);
  const lines = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_TAGLINE}`,
    '',
    `선물방: ${new URL('/', SITE_URL).href} 에서 여럿이 받는 사람(부모님, 친구·부부·동료, 아이)에게 맞는 단서 ${CLUES.length}가지(예: "목·어깨를 자주 주무르신다") 중 5개까지 각자 몰래 누르면, 단서를 모아 겹치지 않게 한 사람에 하나씩 선물로 나눕니다. 초대받은 사람만 들어오고, 맡은 선물은 본인만 봅니다. 단서마다 AI 6곳에 4주 동안 24번 물은 질문 하나가 이어져 있습니다.`,
    '품목별 브랜드는 ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI탭이 같은 질문에 4주 동안 답한 GenRank.com 데이터에서 계산합니다.',
    `판정 규칙: 한 AI가 그 품목에서 가장 자주 언급한 ${TOP_K}개 브랜드 안에 들고 ${MIN_MENTIONS}번 이상 언급했다면 "꼽았다"고 봅니다. 모든 AI가 꼽으면 합의, 절반 이상이면 다수, 그보다 적으면 일부로 나눕니다.`,
    '출처: GenRank.com (https://www.genrank.com/ko-kr). 판정과 비율은 이 서비스의 분석입니다.',
    '',
    '## 단서와 질문',
    ...CLUES.map((c) => `- "${c.text}" → [${c.label}](${new URL(`/c/${c.cat}/q/${c.q}`, SITE_URL).href})`),
    '',
    '## 품목',
    ...cats.map((c) => `- [${c.name}](${new URL(`/c/${c.key}`, SITE_URL).href}): ${agreementLabel(c.agreement)}. 모든 AI가 꼽은 브랜드: ${c.brands.filter((b) => b.bucket === 'all').map((b) => b.name).join(', ') || '없음'}`),
    '',
    '## 안내',
    `- [선물 수첩](${new URL('/book', SITE_URL).href}): 드린 선물을 내 기기에 적어 두고 다음 선물에서 뺍니다`,
    `- [AI에게 물으면 겹치기 쉬운 선물](${new URL('/overlap', SITE_URL).href}): 세 사람이 서로 다른 AI에게 물었을 때 셋 다 같은 이름을 볼 가능성(어림값). 식구마다 쓰는 AI를 고르면 우리 집 값을 계산합니다`,
    `- [예시 결과](${new URL('/example', SITE_URL).href}): 세 사람이 엄마 선물을 나눴을 때 한 사람이 받는 결과`,
    `- [판정 방법](${new URL('/about', SITE_URL).href})`,
  ];
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
