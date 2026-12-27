// 첫 화면에서 해 보는 나누기. 선물방의 규칙(먼저 고른 것, AI 답이 모인 것 먼저)을 세 사람에 맞게 줄였다.
/** 가상의 두 사람이 미리 골라 둔 단서. 서로 겹치지 않아 내가 무엇을 고르든 셋으로 나뉜다 */
export const OTHERS = [
  { who: '둘째 사위', picks: ['c-warm', 'c-damp'] },
  { who: '막내', picks: ['c-neck', 'c-tea'] },
];
/** picks는 사람마다 먼저 고른 차례. 셋이 모두 다른 것을 맡는 경우 가운데 점수 합이 가장 큰 것을 고른다 */
export function share(picks: string[][], hits: Record<string, number>, tries: number) {
  const score = (k: string, i: number) => (i ? 0 : 1) + (hits[k] ?? 0) / tries;
  let best: { got: string[]; p: number } | undefined;
  const go = (n: number, got: string[], p: number) => {
    if (n === picks.length) {
      if (!best || p > best.p) best = { got, p };
      return;
    }
    picks[n].forEach((k, i) => {
      if (!got.includes(k)) go(n + 1, [...got, k], p + score(k, i));
    });
  };
  go(0, [], 0);
  // 나누기 전: 각자 처음 고른 대로 샀을 때 같은 것을 사는 사람들
  const first = picks.map((x) => x[0]),
    same = first.map((k, i) => (first.indexOf(k) !== first.lastIndexOf(k) ? i : -1)).filter((i) => i >= 0);
  return { got: best?.got ?? [], same, dup: same.length ? first[same[0]] : '', clash: same.length > 0 };
}
export const josa = (w: string, a: string, b: string) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
