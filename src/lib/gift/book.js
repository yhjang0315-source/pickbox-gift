// 선물 수첩: 누구에게 무엇을 언제 드렸는지. 이 기기(localStorage)에만 두고 서버로 보내지 않는다.
import { addDays } from './ics.js';
/** @typedef {{id:string,who:string,aud:string,key:string,label:string,occ:string,day:string,at:string}} Entry */
const KEY = 'pb_book',
  MAX = 300;
const cut = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && addDays(v, 0) === v;
/** 오늘(이 기기의 날짜) */
export const todayOf = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
/** 받는 분 이름. "엄마 선물"과 "엄마"를 같은 사람으로 본다 */
export const nameOf = (s) => cut(s, 24).replace(/\s*선물$/, '') || cut(s, 24);
/** 밖에서 온 값도 이 모양만 받는다. 이름과 선물이 없으면 버린다 @returns {Entry|null} */
export function clean(e) {
  if (!e || typeof e !== 'object') return null;
  const who = nameOf(e.who),
    label = cut(e.label, 40);
  if (!who || !label) return null;
  return {
    id: cut(e.id, 40) || `b-${Math.random().toString(36).slice(2, 10)}`,
    who,
    aud: ['parents', 'friend', 'kid'].includes(e.aud) ? e.aud : '',
    key: /^[a-z]{1,2}-[a-z0-9-]{1,30}$/.test(e.key) ? e.key : '',
    label,
    occ: /^[a-z0-9]{1,12}$/.test(e.occ) ? e.occ : '',
    day: isDay(e.day) ? e.day : '',
    at: isDay(e.at) ? e.at : todayOf(),
  };
}
/** @returns {Entry[]} */
export function load(store = localStorage) {
  try {
    const l = JSON.parse(store.getItem(KEY) || '[]');
    return Array.isArray(l) ? l.map(clean).filter((x) => x !== null) : [];
  } catch {
    return [];
  }
}
export const save = (list, store = localStorage) => store.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
/** 같은 id면 고쳐 쓴다. 저장하지 못하면(저장소가 막힌 브라우저) false */
export function add(entry, store = localStorage) {
  const e = clean(entry);
  if (!e) return false;
  try {
    save([e, ...load(store).filter((x) => x.id !== e.id)], store);
    return true;
  } catch {
    return false;
  }
}
/** 이 사람에게 이미 드린 선물. 드릴 날이 아직 안 지난 것은 이번 선물이라 넣지 않는다 @param {Entry[]} list @param {string} who */
export const givenTo = (list, who, today = todayOf()) => list.filter((e) => e.who === nameOf(who) && (e.day || e.at) < today);
/** 수첩에 적힌 사람마다 다가오는 날을 둘까지, 가까운 순으로 @param {Entry[]} list */
export function nextDays(list, occasions, today = todayOf()) {
  const year = Number(today.slice(0, 4)),
    end = `${year + 1}${today.slice(4)}`,
    out = [];
  for (const who of new Set(list.map((e) => e.who))) {
    const mine = list.filter((e) => e.who === who),
      aud = mine.find((e) => e.aud)?.aud,
      days = new Map();
    for (const o of occasions) {
      if (o.key === 'newyear' || !aud || !o.aud.includes(aud) || (o.who && !o.who.includes(who))) continue;
      const day = o.dates ? o.dates.find((d) => d >= today) : o.md ? [year, year + 1].map((y) => `${y}-${o.md}`).find((d) => d >= today) : '';
      if (day && day <= end) days.set(day, { who, aud, occ: o.key, name: o.name, day });
    }
    // 생일처럼 날이 저마다 다른 것은 적힌 날짜로 다음 해를 센다
    for (const e of mine) {
      const o = occasions.find((x) => x.key === e.occ);
      if (!e.day || (o && (o.dates || o.md))) continue;
      const md = e.day.slice(4),
        day = [year, year + 1].map((y) => `${y}${md}`).find((d) => d >= today && isDay(d));
      if (day && !days.has(day)) days.set(day, { who, aud: aud ?? '', occ: e.occ, name: o ? o.name : '지난번 드린 날', day });
    }
    out.push(
      ...[...days.values()]
        .sort((a, b) => a.day.localeCompare(b.day))
        .slice(0, 2)
        .map((d) => ({ ...d, last: mine.filter((e) => (e.day || e.at) < today).sort((a, b) => (b.day || b.at).localeCompare(a.day || a.at))[0] ?? null })),
    );
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || Number(!!b.last) - Number(!!a.last));
}
/** 남은 날수 */
export const leftDays = (day, today = todayOf()) => Math.round((Date.parse(day) - Date.parse(today)) / 864e5);
export const toFile = (list) => JSON.stringify({ app: 'pickbox', v: 1, list }, null, 1);
/** 저장해 둔 파일을 합친다. 읽을 수 없으면 null @param {string} text @param {Entry[]} list @returns {Entry[]|null} */
export function fromFile(text, list) {
  try {
    const d = JSON.parse(text);
    if (d?.app !== 'pickbox' || !Array.isArray(d.list)) return null;
    const add = d.list.slice(0, MAX).map(clean).filter((x) => x !== null),
      ids = new Set(add.map((e) => e.id));
    return [...add, ...list.filter((e) => !ids.has(e.id))].slice(0, MAX);
  } catch {
    return null;
  }
}
