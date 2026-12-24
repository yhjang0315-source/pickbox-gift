// 카드 문구가 집들이나 새 직장용이면 다른 날에는 어느 날에나 맞는 말로 바꾼다. 선물방과 혼자 고르기가 함께 쓴다
export function cardFor(card, occ) {
  const fits = /새 자리/.test(card) ? ['job', 'open', 'leave'] : /새집|새 집|집들이/.test(card) ? ['house', 'wedding'] : null;
  return !fits || fits.includes(occ) ? card : '매일 쓰는 거라 좋은 걸로 골랐어요.';
}
