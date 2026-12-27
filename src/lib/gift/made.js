// 직접 만들거나 맞춤으로 주문하는 선물. 혼자 고르기와 방 화면이 함께 쓴다.
// 업체 이름은 GenRank.com 질문이 있는 것만 AI 답에서 가져오고, 없으면 검색 링크만 준다. days는 pickbox가 어림한, 받기까지 넉넉히 잡은 날수다.
const map = (q) => ({ t: `네이버 지도에서 "${q}" 찾기`, u: `https://map.naver.com/p/search/${encodeURIComponent(q)}` });
const idus = (q) => ({ t: `아이디어스에서 "${q}" 찾기`, u: `https://www.idus.com/v2/search?keyword=${encodeURIComponent(q)}` });
/** @typedef {{key:string,memo?:boolean,kind:'make'|'order',name:string,text:string,days:number,aud:string[],clues?:string[],occ?:string[],who?:string[],q?:string,ask?:string,links:{t:string,u:string}[]}} Made */
/** @type {Made[]} */
export const MADE = [
  { key: 'cup', memo: true, kind: 'make', name: '도자기 컵이나 그릇', text: '빚은 뒤에 말리고 굽는 시간이 있어서 넉넉히 잡아야 해요.', days: 35, aud: ['parents', 'friend'],
    clues: ['c-tea', 'c-herb', 'c-coffee', 'f-coffee', 'f-bowl', 'f-capsule', 'f-spoon', 'f-plant'], occ: ['house', 'wedding', 'couple'], q: 'education-art-transactional-oneday-class', ask: '원데이 클래스 저렴한 미술 공방 추천해 줘', links: [map('도자기 공방 원데이클래스')] },
  { key: 'scent', memo: true, kind: 'make', name: '향수나 비누, 초', text: '향을 직접 골라 섞어요. 만든 날 바로 가져올 수 있는지 물어보세요.', days: 3, aud: ['parents', 'friend'], clues: ['c-scent', 'f-candle', 'f-hand', 'f-decor', 'f-light'], links: [map('향수 공방')] },
  { key: 'ring', kind: 'make', name: '은반지', text: '두들기고 다듬어 만들고 안쪽에 글자도 새겨요. 손가락 둘레를 먼저 알아 두세요.', days: 5, aud: ['friend'], clues: ['f-ring'], occ: ['couple', 'anniv', 'love', 'valentine', 'white'], who: ['연인', '배우자'], links: [map('은반지 만들기 공방')] },
  { key: 'leather', kind: 'make', name: '가죽 지갑이나 소품', text: '이름 머리글자를 찍어 주는 곳도 있어요.', days: 5, aud: ['parents', 'friend'], clues: ['c-bag', 'f-pen', 'f-tumbler'], occ: ['job', 'grad'], links: [map('가죽 공방 원데이클래스'), idus('가죽 각인')] },
  { key: 'wood', kind: 'make', name: '나무 도마', text: '깎고 기름칠해 만들어요. 오래 쓰는 부엌살림이에요.', days: 5, aud: ['parents', 'friend'], clues: ['c-fruit', 'c-fry', 'f-pan', 'f-pot'], occ: ['house'], links: [map('목공방 도마 만들기'), idus('도마 각인')] },
  { key: 'choco', kind: 'make', name: '초콜릿이나 쿠키', text: '전날 만들어도 돼요. 못 먹는 재료가 있는지 물어보세요.', days: 2, aud: ['friend'], clues: ['f-choco'], occ: ['valentine', 'white', 'pepero', 'xmas'], links: [map('초콜릿 만들기 공방')] },
  { key: 'brew', kind: 'make', name: '직접 빚은 막걸리', text: '집에서 며칠 익혀야 해요. 마실 날을 거꾸로 세어 예약하세요.', days: 14, aud: ['parents', 'friend'], clues: ['c-makgeolli', 'c-wine', 'f-wine', 'f-whisky'], links: [map('막걸리 빚기 체험')] },
  { key: 'engrave', kind: 'order', name: '이름 새긴 잔이나 텀블러', text: '새길 말은 짧을수록 읽기 좋아요.', days: 10, aud: ['parents', 'friend'], clues: ['f-glass', 'f-whisky', 'f-wine', 'f-tumbler', 'c-wine', 'c-makgeolli'], occ: ['retire', 'job', 'adult', 'teacher'], links: [idus('각인 잔'), idus('각인 텀블러')] },
  { key: 'pen', kind: 'order', name: '이름 새긴 펜', text: '이름 글자를 한 번 더 확인하고 주문하세요.', days: 7, aud: ['parents', 'friend'], clues: ['f-pen'], occ: ['job', 'grad', 'retire', 'teacher'], links: [idus('각인 펜')] },
  { key: 'knit', kind: 'order', name: '손뜨개 목도리나 담요', text: '색과 길이를 정해 주문해요. 겨울에는 밀릴 수 있어요.', days: 14, aud: ['parents', 'friend'], clues: ['f-scarf', 'c-warm', 'c-quilt'], links: [idus('손뜨개 목도리'), idus('손뜨개 담요')] },
  { key: 'cake', kind: 'order', name: '주문 떡케이크', text: '글귀와 꽃 색을 정해 주문해요. 어르신은 떡이 편한지 먼저 물어보세요.', days: 5, aud: ['parents'], occ: ['birthday', 'jubilee', 'parents'], links: [map('떡케이크 주문제작'), idus('떡케이크')] },
  { key: 'cake2', kind: 'order', name: '주문 케이크', text: '그림이나 글귀를 넣어 주문해요. 못 먹는 재료를 꼭 알려 주세요.', days: 5, aud: ['friend', 'kid'], occ: ['bday', 'anniv', 'love', 'dol', 'd100', 'leave', 'exam'], links: [map('주문제작 케이크')] },
  { key: 'bouquet', kind: 'order', name: '주문 꽃다발', text: '좋아하는 색을 말하면 그날 꽃으로 묶어 줘요.', days: 2, aud: ['parents', 'friend'], occ: ['parents', 'teacher', 'birthday', 'anniv', 'love', 'grad', 'open', 'couple', 'white', 'adult', 'bday'], q: 'events-florists-best-bouquet', ask: '기념일 꽃다발 예쁘게 잘하는 꽃집 추천해 줘', links: [map('꽃다발 주문')] },
  { key: 'dried', kind: 'order', name: '시들지 않는 꽃', text: '생화를 가공해 오래 두고 볼 수 있어요. 글귀를 넣어 주는 곳도 있어요.', days: 7, aud: ['parents', 'friend'], clues: ['f-decor', 'f-plant'], occ: ['parents', 'wedding', 'open', 'anniv', 'retire'], q: 'events-florists-best-preserved-flower', ask: '프리저브드 플라워 예쁜 브랜드 추천해 줘', links: [idus('프리저브드 플라워')] },
  { key: 'photo', memo: true, kind: 'order', name: '가족사진 촬영', text: '예약하고 찍고 고르는 데 시간이 걸려요. 받는 분과 날짜를 맞춰야 해요.', days: 21, aud: ['parents'], occ: ['jubilee', 'parents', 'birthday', 'retire'], q: 'photography-studios-family-portraits-ko', ask: '가족사진 찍기 좋은 사진 스튜디오는?', links: [map('가족사진 사진관')] },
  { key: 'baby', kind: 'order', name: '아기 사진 촬영', text: '아기 컨디션에 따라 날짜가 바뀔 수 있어요. 부모와 먼저 정하세요.', days: 21, aud: ['kid'], occ: ['birth', 'd100', 'dol'], q: 'events-photography-best-baby-photo', ask: '아기 성장앨범 찍기 좋은 스튜디오 추천해 줘', links: [map('아기 사진관')] },
  { key: 'doll', kind: 'order', name: '이름 새긴 애착인형이나 담요', text: '이름을 수놓아 주는 곳에 주문해요. 장난감은 KC 인증을 확인하세요.', days: 10, aud: ['kid'], clues: ['k-cuddle', 'k-doll', 'k-first'], occ: ['birth', 'd100', 'dol'], links: [idus('애착인형 이름 자수'), idus('아기 담요 이름 자수')] },
  { key: 'kidcraft', memo: true, kind: 'make', name: '아이와 함께 가는 만들기 수업', text: '완성품보다 같이 보낸 하루가 선물이에요. 참여할 수 있는 나이를 확인하세요.', days: 3, aud: ['kid'], clues: ['k-board', 'k-block', 'k-magnet', 'k-figure'], occ: ['child', 'xmas', 'bday', 'school'], links: [map('어린이 도자기 체험')] },
  { key: 'book', memo: true, kind: 'order', name: '사진책', text: '함께 찍은 사진을 골라 한 권으로 묶어요. 사진 고르는 데 하루는 잡으세요.', days: 7, aud: ['parents', 'friend', 'kid'], clues: ['f-read', 'f-music'], occ: ['jubilee', 'retire', 'anniv', 'love', 'grad', 'school', 'leave'], links: [idus('포토북')] },
];
/**
 * 상황에 맞는 것을 셋까지. 남은 날보다 오래 걸리는 것은 뺀다
 * @param {{aud:string,clues:string[],occ?:string,who?:string,left:number|null,only?:boolean,memo?:boolean}} s memo: 기억에 남는 것을 찾는 중이면 함께 하는 체험과 사진을 넣는다. only: 맡은 선물과 바로 이어지는 것만(방에서 남과 겹치지 않게)
 */
export function madeFor(s) {
  const score = (m) => (s.clues.some((k) => m.clues?.includes(k)) ? 4 - s.clues.findIndex((k) => m.clues?.includes(k)) / 10 : 0) + (s.only ? 0 : (m.occ?.includes(s.occ ?? '') ? 3 : 0) + (m.who?.includes(s.who ?? '') ? 2 : 0) + (s.memo && m.memo ? 1 : 0));
  return MADE.map((m, i) => ({ m, i, v: score(m) }))
    .filter((x) => x.v > 0 && x.m.aud.includes(s.aud) && (s.left == null || x.m.days <= s.left))
    .sort((a, b) => b.v - a.v || a.i - b.i)
    .slice(0, s.only ? 2 : 3)
    .map((x) => x.m);
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** 카드 그림. 펜은 단서 그림을 함께 쓴다. 이름이 바로 옆에 있어 화면 낭독기는 건너뛴다 */
export const madePic = (key) => (key === 'pen' ? 'f-pen' : `made-${key}`);
const span = (d) => (d < 7 ? `${d}일` : d % 7 ? `${d}일` : `${d / 7}주`);
/** @param {Made[]} list @param {Record<string,{tries:number,month:string,names:{name:string,slug:string,hits:number}[]}>} ai @param {number|null} left */
export function madeHtml(list, ai, left) {
  if (!list.length) return '';
  const one = (m) => {
    const shoot = m.key === 'photo' || m.key === 'baby';
    const a = m.q && ai[m.q];
    return `<li><div class="mh"><img src="/gifts/${madePic(m.key)}.webp" width="320" height="320" alt="" loading="lazy" decoding="async" /><div><h3>${m.name}</h3><p class="mk"><b>${m.kind === 'make' ? '직접 만들기' : shoot ? '사진 촬영' : '주문제작'}</b> 넉넉히 ${span(m.days)} 전에 ${m.kind === 'make' || shoot ? '예약' : '주문'}하세요</p></div></div><p>${m.text}</p>${
      a ? `<p class="small">AI에게 “${esc(m.ask)}”라고 ${a.tries}번 물었을 때 AI 두 곳 이상이 답한 이름이에요(${a.month}).</p><ul class="mn">${a.names.map((n) => `<li><a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(n.slug)}">${esc(n.name)}</a> ${n.hits}번</li>`).join('')}</ul>` : ''
    }<p class="ml">${m.links.map((l) => `<a href="${l.u}" target="_blank" rel="noopener noreferrer">${esc(l.t)}<span class="sr-only">(새 창)</span></a>`).join('')}</p></li>`;
  };
  return `<details class="fd made"><summary>만들거나 맞춤 주문하기</summary><p class="small">${left == null ? '날을 정하면 그때까지 되는 것만 보여 줘요.' : `남은 ${left}일 안에 되는 것만 골랐어요.`} 값은 곳마다 달라요.</p><ul class="mades">${list.map(one).join('')}</ul><p class="small">주문제작은 취소나 환불이 안 될 수 있어요. 주문하기 전에 확인하세요.</p></details>`;
}
