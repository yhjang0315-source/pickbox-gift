import { shopWord, type ClueDef } from './clues';
/** 네이버 쇼핑 검색 주소. 이름에 품목이 들어 있으면 품목을 다시 붙이지 않는다(room.js, solo.ts의 shopUrl과 같다) */
export function shopUrl(c: ClueDef | { pairs: [string, string][]; shop: string }, name: string, cap?: number | null) {
  const w = 'pairs' in c ? c.shop : shopWord(c),
    last = w.split(' ').pop()!;
  const p = new URLSearchParams({ query: name.includes(last) ? name : `${name} ${w}` });
  if (cap) p.set('maxPrice', String(cap));
  return `https://search.shopping.naver.com/search/all?${p}`;
}
