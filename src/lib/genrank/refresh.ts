/** 새 주 자료를 어디까지 받았는지. done에는 질문 주소와 "/품목"을 적는다 */
export interface Progress { week: string; done: string[] }
/** 아직 안 받은 것을 받을 순서대로: 선물 나누기에 쓰는 질문, 나머지 질문, 품목 표. 새 주가 나오면 처음부터 다시 받는다 */
export function planRefresh(week: string, old: Progress, clueSlugs: string[], cats: { key: string; slugs: string[] }[]) {
  const done = old.week === week ? old.done : [], had = new Set(done);
  const slugs = [...new Set([...clueSlugs, ...cats.flatMap((c) => c.slugs)])].filter((s) => !had.has(s));
  return { done, slugs, cats: cats.map((c) => c.key).filter((k) => !had.has(`/${k}`)) };
}
