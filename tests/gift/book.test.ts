import { expect, it } from 'vitest';
import { OCCASIONS } from '../../src/lib/gift/clues';
import { add, clean, fromFile, givenTo, leftDays, load, nextDays, toFile } from '../../src/lib/gift/book.js';
const store = (v = '') => ({ getItem: () => v || null, setItem: (_: string, x: string) => { v = x; } }) as unknown as Storage;
const E = (o: object) => clean({ who: '엄마 선물', aud: 'parents', key: 'c-warm', label: '온수매트', at: '2026-02-01', ...o })!;
it('적은 것을 다시 읽고, 같은 방의 기록은 고쳐 쓴다', () => {
  const s = store();
  expect(add({ id: 'r-1', who: '엄마 선물', label: '온수매트', key: 'c-warm' }, s)).toBe(true);
  add({ id: 'r-1', who: '엄마', label: '제습기', key: 'c-damp' }, s);
  expect(load(s).map((e) => [e.who, e.label])).toEqual([['엄마', '제습기']]);
  expect(add({ who: '', label: '무엇' }, s)).toBe(false);
  expect(load(store('{깨진'))).toEqual([]);
});
it('드릴 날이 지난 선물만 이미 드린 것으로 본다', () => {
  const l = [E({ id: 'a', day: '2026-02-17' }), E({ id: 'b', key: 'c-damp', day: '2027-02-07' }), E({ id: 'c', who: '아빠', key: 'c-hike' })];
  expect(givenTo(l, '엄마', '2026-12-27').map((e) => e.key)).toEqual(['c-warm']);
});
it('사람마다 다가오는 날을 가까운 순으로 둘까지 찾고, 생신은 적힌 날짜로 다음 해를 센다', () => {
  const l = [E({ id: 'a', occ: 'birthday', day: '2026-03-10' }), E({ id: 'b', who: '조카', aud: 'kid', key: 'k-board', label: '보드게임' })];
  const d = nextDays(l, OCCASIONS, '2026-12-27');
  expect(d.map((x) => [x.who, x.day])).toEqual([['엄마', '2027-02-07'], ['조카', '2027-02-07'], ['엄마', '2027-03-10'], ['조카', '2027-05-05']]);
  expect(d[0].last?.label).toBe('온수매트');
  expect(leftDays('2027-02-07', '2026-12-27')).toBe(42);
});
it('파일로 내보냈다가 합칠 수 있고, 남의 파일이나 이상한 값은 받지 않는다', () => {
  const l = [E({ id: 'a' })];
  expect(fromFile(toFile(l), [E({ id: 'z', label: '차' })])!.map((e) => e.id)).toEqual(['a', 'z']);
  expect(fromFile('{"list":[]}', l)).toBeNull();
  expect(fromFile('x', l)).toBeNull();
  expect(clean({ who: 'x', label: 'y', key: '"><img', day: '2026-02-31', aud: 'z' })).toMatchObject({ key: '', day: '', aud: '' });
});
