// 첫 화면에서 해 보는 나누기. 선물방의 규칙(먼저 고른 것, AI 답이 모인 것 먼저)을 세 사람에 맞게 줄였다.
/** 가상의 두 사람이 고른 단서. 둘 다 온수매트를 먼저 골라 그냥 사면 늘 겹치지만, 두 번째가 달라 내가 무엇을 골라도 셋으로 나뉜다 */
export const OTHERS = [
  { who: '둘째 사위', picks: ['c-warm', 'c-neck'] },
  { who: '막내', picks: ['c-warm', 'c-tea'] },
];
/** 처음에 골라 둔 큰딸의 단서 */
export const START = ['c-warm', 'c-coffee'];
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
/** 나누기 전 모습을 한마디로. label은 겹친 선물 이름 */
export const before = (same: number[], label: string) => `${same.length === 3 ? '셋 다' : '둘이 똑같이'} ${label}`;
export const josa = (w: string, a: string, b: string) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
