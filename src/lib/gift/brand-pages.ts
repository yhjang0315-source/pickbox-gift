import { loadAll, loadGiftCats, loadMoreCats } from '../genrank/load';
import { buildClues, buildVariants, buildMixes, cluesWith } from './clues';

/** 브랜드 페이지를 만들 이름들. 친구·아이 품목은 단서의 질문에 답으로 나온 이름만 만든다(선물과 상관없는 이름으로 쪽수만 늘리지 않는다). */
function make() {
  const L = loadAll(), views = [...buildClues(L), ...buildVariants(L), ...buildMixes(L)];
  const page = (c: ReturnType<typeof loadGiftCats>[number]['consensus'], more: boolean) => {
    const mine = views.filter((v) => v.cat === c.key), near = mine.filter((v) => !('pairs' in v) && !('tag' in v)).slice(0, 3);
    return c.brands.filter((b) => b.bucket !== 'none').map((b) => ({ c, b, more, near, seen: cluesWith(b.slug, mine).slice(0, 4) })).filter((x, i, a) => !more || (x.seen.length > 0 && a.findIndex((y) => y.b.name === x.b.name && y.seen.length) === i)) // 이름이 같은 것은 하나만;
  };
  return [...loadGiftCats().flatMap((x) => page(x.consensus, false)), ...loadMoreCats().flatMap((x) => page(x.consensus, true))];
}
let memo: ReturnType<typeof make> | undefined;
export const brandPages = () => (memo ??= make());
export const brandSlugs = (cat: string) => new Set(brandPages().filter((x) => x.c.key === cat).map((x) => x.b.slug));
