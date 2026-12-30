// 첫 화면 예시: 두 사람이 서로 다른 단서를 골랐는데 AI 답에 같은 이름이 나오는지 실제 기록에서 찾는다.
export interface DuoBrand {
  slug: string;
  name: string;
  /** 24번 가운데 나온 횟수 */ hits: number;
  /** 이 이름을 답한 AI 수 */ n: number;
}
/** 많이 나온 순서에서 몇 위인지. 횟수가 같으면 같은 순위 */
export const rankOf = (l: DuoBrand[], slug: string) => l.filter((b) => b.hits > l.find((x) => x.slug === slug)!.hits).length + 1;
/** 예시에서 골라 볼 단서. 모두 "걷기 시작한 아이" 묶음이다. 앞의 둘이 처음에 골라져 있다 */
export const DUO = ['k-sound', 'k-all', 'k-block', 'k-ride'];
export const DUO_WHO = ['이모', '삼촌'];
/** AI 두 곳 이상이 답한 이름 가운데 많이 나온 넷 */
const strong = (l: DuoBrand[]) => l.filter((b) => b.n >= 2).sort((a, b) => b.hits - a.hits).slice(0, 4);
/** 두 단서의 답에 함께 나온 이름. 없으면 undefined이고, 비슷한 이름을 같은 것으로 치지 않는다 */
export function shared(a: DuoBrand[], b: DuoBrand[]) {
  return strong(a)
    .map((x) => ({ x, y: strong(b).find((z) => z.slug === x.slug) }))
    .filter((p): p is { x: DuoBrand; y: DuoBrand } => !!p.y)
    .map(({ x, y }) => ({ slug: x.slug, name: x.name, hits: [x.hits, y.hits] as [number, number] }))
    .sort((p, q) => Math.min(...q.hits) - Math.min(...p.hits))[0];
}
