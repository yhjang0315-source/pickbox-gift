// 우리 식구가 각자 쓰는 AI로 물었을 때 선물이 얼마나 겹치는지. 빌드와 브라우저가 같은 식을 쓴다.
/** 이름 하나: [이름, 주소 끝말, AI마다 4주 네 번 가운데 나온 횟수]. 횟수는 AIS와 같은 차례의 숫자 여섯 개 */
export type Name = [name: string, slug: string, hits: string];
export interface FamilyGift {
  key: string;
  label: string;
  aud: string;
  names: Name[];
}
/** 고를 수 있는 AI. id는 보낸 주소에 남으니 바꾸지 않는다 */
export const AIS = [
  { id: 'gpt', name: 'ChatGPT', at: 'openai/' },
  { id: 'gem', name: 'Gemini', at: 'google/gemini' },
  { id: 'cla', name: 'Claude', at: 'anthropic/' },
  { id: 'nav', name: '네이버 AI탭', at: 'naver-ai-mode' },
  { id: 'nab', name: '네이버 AI 브리핑', at: 'naver-ai-overview' },
  { id: 'goo', name: '구글 AI 개요', at: 'google-ai-overview' },
];
export const TRIES = 4;
/** 모두의 답에 같은 이름이 들 확률. 가장 잘 겹치는 이름 하나만 센다. 같은 AI를 둘이 써도 따로 물은 것으로 본다 */
export function together(names: Name[], picks: number[]) {
  let best = { name: '', slug: '', p: 0 };
  for (const [name, slug, hits] of names) {
    const p = picks.reduce((x, i) => (x * Number(hits[i])) / TRIES, 1);
    if (p > best.p) best = { name, slug, p };
  }
  return best;
}
/** 받는 분의 선물 전체로 넓힌 결과. list는 잘 겹치는 것부터 */
export function family(gifts: FamilyGift[], aud: string, picks: number[]) {
  const list = gifts
    .filter((g) => g.aud === aud)
    .map((g) => ({ key: g.key, label: g.label, ...together(g.names, picks) }))
    .sort((a, b) => b.p - a.p || a.label.localeCompare(b.label, 'ko'));
  return { list, avg: list.reduce((s, x) => s + x.p, 0) / list.length, none: list.filter((x) => x.p === 0) };
}
export const COUNT = ['', '', '둘', '셋', '넷', '다섯'];
/** 첫 화면: 세 사람의 답이 얼마나 겹쳤는지 한 문장으로 */
export function verdict(label: string, names: string[]) {
  const n = Math.max(...names.map((x) => (x ? names.filter((y) => y === x).length : 0))),
    same = names.find((x) => x && names.filter((y) => y === x).length === n);
  return n === 3 ? `셋 다 ${same} ${label}예요` : n === 2 ? `셋 다 ${label}, 둘은 이름까지 ${same}` : `이름은 달라도 셋 다 ${label}예요`;
}
