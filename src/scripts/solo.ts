import { add as addBook, givenTo, load as loadBook, todayOf } from '../lib/gift/book.js';
import { addDays, saveIcs } from '../lib/gift/ics.js';
import { measured } from '../lib/genrank/period';
import { DAILY_USE, LIGHT, MEMO, WAYS, type Way } from '../lib/gift/ways';
// 혼자 쓰기: 서버에 아무것도 보내지 않고 이 화면에서 후보를 정한다. 고른 내용은 주소의 # 뒤에만 남는다.
import { madeFor, madeHtml } from '../lib/gift/made.js';
import { pairWhy } from '../lib/gift/pairwhy';
import { mountBojagi } from './bojagi';
import { cardFor } from './card.js';
interface Brand {
  name: string;
  slug: string;
  n: number;
  hits: number;
  pf?: 1;
}
interface Item {
  key: string;
  g: number;
  gt: number;
  text: string;
  label: string;
  cat: string;
  q: string;
  question: string;
  min: number;
  max: number;
  tries: number;
  from: string;
  to: string;
  top: Brand[];
  picks: string[];
  /** 권한 이름 가운데 가장 적게 나온 횟수 */ low1: number;
  next: Brand[];
  five: Brand[];
  duel: string;
  pick: string;
  pickRare: string;
  tip: string;
  rare: Brand[];
  ai: number;
  shop: string;
  ask: string;
  add: string;
  card: string;
  img: string;
  why?: string;
  whys?: Record<string, string>;
  pairs?: [string, string][];
  on?: number[] | null;
  occ?: string;
  low?: {
    under: number;
    picks: string[];
    next: Brand[];
    html: string;
    ai: number;
    hits: number;
    least: number;
    rare: Brand[];
    rareHtml: string;
  }[];
  tag?: string;
}
interface Occ {
  key: string;
  name: string;
  aud: string[];
  who?: string[];
  tag?: string;
  day: string | null;
}
interface Cand {
  over: boolean;
  it: Item;
  from: string[];
  cost: number;
  season: number;
  why?: string;
}
const D = JSON.parse(document.getElementById('solodata')!.textContent!) as {
  clues: Item[];
  variants: Item[];
  mixes: Item[];
  SEASON: Record<string, { on: number[]; off: number[] }>;
  COMMON: string[];
  OCC_FIT: Record<string, string[]>;
  MADE_AI: Parameters<typeof madeHtml>[1];
  AUDS: { key: string; who: string[] }[];
  from: string;
  to: string;
};
/** 아이 피부에 쓰는 것은 덜 흔한 이름을 앞세우지 않는다 */
const SKIN = ['k-lotion', 'km-bath'];
for (const i of [...D.clues, ...D.variants, ...D.mixes])
  if (SKIN.includes(i.key)) {
    i.rare = [];
    i.low?.forEach((l) => (l.rare = []));
  }
const $ = (id: string) => document.getElementById(id)!;
const when = (window as any).pbWhen as {
  get(): { o: Occ | null; day: string | null; bad: boolean };
  set(k: string | null, d: string | null): void;
  who(a: string, name: string): void;
  today: string;
  all: Record<string, Occ>;
};
const form = $('solo') as HTMLFormElement,
  picks = [...document.querySelectorAll<HTMLButtonElement>('.pick')];
const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const won = (v: number) => `${v / 10000}만`;
const clue = (k: string) => D.clues.find((c) => c.key === k)!;
let flipped = false; // 결과 화면에서 스위치를 바꿨으면 뒤로 가도 그대로 둔다
let custom = ''; // 홈에서 직접 쓴 호칭
const who = () => custom || form.who.value;
/** 이미 있다고 했거나 수첩에 드렸다고 적힌 선물. 주소로 바로 연 선물은 빼지 않는다 */
const isOut = (k: string) => gone.includes(k) || (k !== shown && past.some((e) => e.key === k));
const pastNote = () =>
  past.length
    ? `<p class="pastn">수첩에 적힌 ${esc([...new Set(past.map((e) => e.label))].slice(0, 3).join(', '))}${past.length > 3 ? ' 등' : ''} 선물은 뺐어요. <button type="button" class="linkish" id="withpast">그래도 넣기</button></p>`
    : '';
const audNow = () => form.querySelector<HTMLInputElement>('input[name=who]:checked')!.dataset.aud!;
const audOf = (k: string) => (k[0] === 'f' ? 'friend' : k[0] === 'k' ? 'kid' : 'parents');
/** 출산·백일·돌 선물이면 큰 아이 묶음은 보이지 않는다(방과 같은 규칙) */
const TOO_OLD: Record<string, number[]> = { birth: [10, 11], d100: [10, 11], dol: [10, 11] };
const kept: Record<string, string[]> = {};
/** 공방과 주문제작. 고른 단서, 받는 분, 날, 남은 날수로 고른다 */
const daysLeft = () => {
  const { day } = when.get();
  return day ? Math.max(0, Math.round((Date.parse(day) - Date.parse(when.today)) / 864e5)) : null;
};
const madeNow = () =>
  madeFor({
    aud: audNow(),
    clues: auto ? [] : order,
    occ: when.get().o?.key,
    who: form.who.value,
    left: daysLeft(),
    memo: auto && (!way || way === 'memo'),
  });
/** 단서 없이 넓게 찾았을 때: 카테고리마다 추천을 하나씩, 한 화면에 모두 보여 준다 */
function board(ways: Map<Way, string[]>) {
  const w = when.get(),
    out = $('out');
  const spans = [...ways.values()].map((l) => measured(dated(l[0]).from, dated(l[0]).to)),
    oneSpan = spans.every((x) => x === spans[0]);
  const seen = new Set([...ways.values()].map((l) => l[0])); // 한 번 나온 선물은 다른 카테고리에 또 적지 않는다
  const card = ({ key, name, text }: (typeof WAYS)[number]) => {
    const [first, ...rest] = ways.get(key)!,
      others = rest.filter((k) => !seen.has(k)).slice(0, 3),
      it = dated(first),
      low = lowOf(it),
      rare = key === 'rare' ? rareOf(it)[0] : undefined,
      brand = rare?.name ?? low?.picks[0] ?? it.five[0].name,
      hits = rare?.hits ?? hitsOf(it),
      // 횟수가 같은 1위가 둘이면 둘 다 적는다
      tie = !rare && !low ? it.five.filter((b) => b.hits === hits).slice(0, 2) : [],
      named = tie.length ? tie : [{ name: brand, slug: rare?.slug ?? it.five.find((b) => b.name === brand)?.slug }],
      link = (b: { name: string; slug?: string }) =>
        b.slug ? `<a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}">${esc(b.name)}</a>` : esc(b.name);
    others.forEach((k) => seen.add(k));
    return `<section class="cat" data-cat="${key}"><h2>${name}</h2><p class="small">${text}</p>
      <div class="catm"><i aria-hidden="true">${it.img}</i><div><h3>${esc(it.label)}</h3><p><b>${named.map(link).join(', ')}</b> <span class="nw">${named.length > 1 ? '똑같이 ' : ''}${it.tries}번 중 ${hits}번</span></p>${oneSpan ? '' : `<p class="small muted">${measured(it.from, it.to)}</p>`}<p class="small">약 ${won(it.min)}~${won(it.max)}원</p></div></div>
      <p class="catb"><a class="pl" href="${esc(shopUrl(brand, it))}" target="_blank" rel="noopener">${priceText(it)}</a></p>
      <details class="fd"><summary>더 보기</summary><p><button type="button" data-more="${it.key}">카드 문구까지 자세히 보기</button> <button type="button" data-have="${it.key}">이미 있대요, 빼 주세요</button></p>
      ${topFive(it).replace('<details class="fd top5">', '<details class="fd top5" open>')}
      ${
        others.length
          ? `<p class="cato">다른 선물 ${others
              .slice(0, 3)
              .map((k) => `<button type="button" data-more="${k}">${esc(dated(k).label)}</button>`)
              .join('')}</p>`
          : ''
      }</details></section>`;
  };
  out.innerHTML = `<h1 tabindex="-1">AI는 이렇게 추천해요!</h1>${pastNote()}
    <p>단서를 안 골라서 카테고리별로 하나씩 추천해요.${oneSpan ? ` AI 답은 ${spans[0]}이에요.` : ''}</p>
    ${budgetBox()}
    <div class="board">${WAYS.filter((x) => ways.has(x.key))
      .map(card)
      .join('')}</div>
    ${madeHtml(madeNow(), D.MADE_AI, daysLeft())}
    <p class="row" style="margin-top:30px">${gone.length ? '<button type="button" id="back">뺀 선물 다시 넣기</button> ' : ''}<button type="button" id="again" class="ghost">단서 고르기</button></p>
    <p class="small muted">여럿이 준비한다면 <a href="/#create">선물방</a>을 만들어 보세요. AI 답은 GenRank.com 기록이고, 측정한 날은 선물마다 적었어요.</p>`;
  out.querySelectorAll<HTMLElement>('[data-more]').forEach((b) =>
    b.addEventListener('click', () => {
      way = b.closest<HTMLElement>('[data-cat]')!.dataset.cat as Way;
      shown = b.dataset.more!;
      history.pushState(null, '', save(true));
      result();
    }),
  );
  out.querySelectorAll<HTMLElement>('[data-have]').forEach((b) =>
    b.addEventListener('click', () => {
      const at = b.closest<HTMLElement>('[data-cat]')!.dataset.cat!;
      gone.push(b.dataset.have!);
      goneFor = who();
      history.pushState(null, '', save(true));
      result(false);
      (out.querySelector<HTMLElement>(`[data-cat=${at}] summary`) ?? $('again')).focus({ preventScroll: true });
    }),
  );
}
const budgetBox = () =>
  `<p class="budnow"><span class="forwho">${esc(who().replace(/ ?선물$/, ''))} 선물${when.get().o ? `, ${esc(when.get().o!.name)}` : ''}</span><label for="budnow">예산</label> <select id="budnow">${[...form.querySelectorAll<HTMLInputElement>('input[name=budget]')].map((r) => `<option value="${r.value}"${r.checked ? ' selected' : ''}>${esc(r.nextElementSibling!.textContent!)}</option>`).join('')}</select></p>`;
/** 고른 사람의 단서표만 보인다. 묶음이 바뀌면 다른 표에서 누른 것은 따로 둔다 */
function table() {
  const a = audNow(),
    old = a === 'kid' ? (TOO_OLD[when.get().o?.key ?? ''] ?? []) : [];
  if (order.length && audOf(order[0]) !== a) {
    kept[audOf(order[0])] = order;
    order = kept[a] ?? [];
  } // 다른 묶음에 다녀와도 누른 것이 남는다
  $('soloage').hidden = a !== 'kid';
  order = order.filter((k) => audOf(k) === a && !old.includes(clue(k).gt));
  form.querySelectorAll<HTMLElement>('.tabs [data-aud], .cg[data-aud]').forEach((x) => {
    x.hidden = x.dataset.aud !== a || old.includes(Number(x.dataset.t ?? x.id.slice(2)));
  });
  // 고른 나이대의 묶음을 맨 앞에 둔다
  const top = (t: string) => (a === 'kid' && t === age.value ? -1 : Number(t));
  for (const [sel, id] of [
    ['.tabs a', (x: HTMLElement) => x.dataset.t!],
    ['.cg', (x: HTMLElement) => x.id.slice(2)],
  ] as [string, (x: HTMLElement) => string][]) {
    const now = [...form.querySelectorAll<HTMLElement>(sel)],
      want = [...now].sort((x, y) => top(id(x)) - top(id(y)));
    if (now.some((x, i) => x !== want[i])) {
      const mark = document.createComment('');
      now[0].before(mark);
      mark.replaceWith(...want);
    }
  }
}
const age = $('age') as HTMLSelectElement;
/** 고른 나이대와 얼마나 먼지: 2는 두 단계 넘게 먼 모습, 1은 한 단계 큰 아이 모습(방과 같은 규칙) */
const ageRank = (k: string) => {
  const a = audNow() === 'kid' ? Number(age.value) : 0,
    t = clue(k)?.gt;
  return !a || t === undefined ? 0 : Math.abs(t - a) >= 2 ? 2 : t - a === 1 ? 1 : 0;
};
// 큰 아이 선물은 작은 부품이 걱정되니, 나이에 맞는 후보가 있으면 늘 그 뒤에 둔다
const younger = (k: string) => audNow() === 'kid' && !!age.value && clue(k).gt < Number(age.value);
const ageCost = (from: string[]) => [0, 32, 60][Math.max(...from.map(ageRank))] || (from.some(younger) ? 12 : 0);
/** 누른 모습의 나이대가 서로 멀면 참. 같은 아이를 본 것이 맞는지 묻는다 */
const mixedAges = () => {
  const g = audNow() === 'kid' ? order.map((k) => clue(k).gt) : [];
  return g.length > 1 && Math.max(...g) - Math.min(...g) >= 2;
};
let held = ''; // 나이대가 멀어 넣지 않은 모습
const okFar = new Set<string>(); // 그래도 넣겠다고 한 모습
let lastEdit = ''; // 결과로 넘어오기 바로 전, 고르던 화면의 주소
let auto = false; // 단서를 안 골라 대신 골라 준 결과인지
let way: Way | '' = ''; // 단서 없이 볼 때 고른 기준
let order: string[] = [],
  gone: string[] = [],
  past: { key: string; label: string }[] = [], // 수첩에 이 사람에게 드렸다고 적힌 선물
  usePast = true,
  goneFor = '', // 누구에게 이미 있다고 했는지
  shown: string | null = null;

const month = () => {
  const { day } = when.get();
  return day ? Number(day.slice(5, 7)) : when.get().o ? 0 : new Date().getMonth() + 1;
}; // 날을 안 정했으면 지금 달, 생신처럼 날짜만 비웠으면 모름
// 철을 타는 짝은 그 철에만 연다. 날을 안 정했으면 지금 달로 보고, 생신처럼 날짜를 비워 둔 때에는 열지 않는다
const fits = (m: Item) => (!m.on || m.on.includes(month())) && (!m.occ || !when.get().o || when.get().o!.key === m.occ);
/** 연인 사이의 날에는 휴지나 프라이팬 같은 살림을 뒤로 보낸다 */
const SWEET = ['valentine', 'white', 'pepero', 'love', 'couple', 'anniv'],
  DAILY = ['f-paper', 'f-towel', 'f-robot', 'f-pan', 'f-spoon', 'f-pot', 'f-bowl', 'fm-tissue', 'fm-korbowl', 'fm-knife'];
/** 아이가 풀어 보는 날에는 로션이나 샴푸 같은 생활용품을 뒤로 보낸다 */
const PLAY = ['xmas', 'child', 'bday'],
  CARE = ['k-lotion', 'km-bath', 'k-wear'];
const chore = (k: string, o = when.get().o?.key) =>
  !!o && ((SWEET.includes(o) && DAILY.includes(k)) || (PLAY.includes(o) && CARE.includes(k)));
/** 겹친 답은 답 자체가 생활용품일 때 뒤로 보낸다. 재료 가운데 하나가 그래도 뒤로 보낸다 */
const mixChore = (k: string, p: string[]) => chore(k) || p.some((x) => chore(x));
/** 겹쳐 보라고 권할 짝: 철과 날은 물론 예산과도 맞아야 한다 */
const worth = (m: Item) => fits(m) && m.max > budget().lo && !(budget().hi && m.min >= budget().hi!) && !chore(m.key);
const pairOf = (m: Item, keys: string[]) => m.pairs!.find((p) => p.every((k) => keys.includes(k)));
/** 흔하지 않은 선물로 찾기. 끄면 겹치기를 열지 않고 가장 많이 나온 답을 앞에 둔다 */
const uncommon = () => (auto && way ? way === 'rare' : ($('uncommon') as HTMLInputElement).checked);
const opened = () => (!uncommon() || auto ? [] : D.mixes.filter((m) => (fits(m) || m.key === shown) && pairOf(m, order)));
/** 때에 맞으면 같은 단서라도 다른 질문의 답으로 바꾼다(방과 같은 규칙) */
const dated = (k: string, o = when.get().o): Item => {
  const c = clue(k),
    v = o?.tag && D.variants.find((x) => x.key === k && x.tag === o.tag);
  return v ? { ...c, ...v, text: c.text } : c;
};
/** 질문에 고른 날의 이름이 들어 있는가 */
const sameDay = (q: string, day: string) => q.replace('발렌타인', '밸런타인').includes(day.replace('데이', ''));
const seasonOf = (it: Item, mon = month(), occ = when.get().o?.key) => {
  const s = D.SEASON[it.key];
  return it.tag || (occ && D.OCC_FIT[occ]?.includes(it.key)) || s?.on.includes(mon) ? -0.75 : s?.off.includes(mon) ? 3 : 0;
};
const budget = () => {
  const r = form.querySelector<HTMLInputElement>('input[name=budget]:checked')!;
  return { lo: Number(r.dataset.lo), hi: Number(r.dataset.hi) || null };
};

const vague = (i: Item) => (i.top[0].hits < i.tries / 4 ? 4 : i.top[0].hits < i.tries / 3 ? 1.5 : 0); // AI 답이 갈린 선물은 조금 뒤로
const fitsOcc = (it: Item) => !!D.OCC_FIT[when.get().o?.key ?? '']?.includes(it.key);
const tightFor = (i: Item, hi: number | null) => !!hi && i.min >= hi * 0.7 && i.max >= hi * 2;
/** 단서를 안 골랐을 때 기준마다 놓을 후보 다섯까지. 예산과 날, 나이대에 맞고 AI 답이 많이 모인 순서 */
function wayPicks() {
  const { lo, hi } = budget(),
    used = new Set<string>(),
    out = new Map<Way, string[]>();
  const fit = D.clues
    .filter((c) => audOf(c.key) === audNow() && !isOut(c.key) && ageRank(c.key) === 0 && !younger(c.key))
    .map((c) => dated(c.key))
    .filter((c) => seasonOf(c) <= 0 && c.max > lo && c.min < (hi ?? 200000) && !tightFor(c, hi))
    .sort((a, b) => Number(fitsOcc(b)) - Number(fitsOcc(a)) || seasonOf(a) - seasonOf(b) || hitsOf(b) - hitsOf(a));
  const pick: Record<Way, (c: Item) => boolean> = {
    most: (c) => !chore(c.key),
    memo: (c) => MEMO.includes(c.key),
    daily: (c) => DAILY_USE.includes(c.key),
    rare: (c) => !chore(c.key) && !D.COMMON.includes(c.key) && rareOf(c).length > 0,
    light: (c) => !chore(c.key) && c.min <= LIGHT.from && c.max <= LIGHT.to,
  };
  for (const { key } of WAYS) {
    // 예산을 안 정했으면 10만원부터인 선물은 '가장 많이 나온 것'에만 넣는다
    let l = fit.filter((c) => pick[key](c) && (hi || key === 'most' || c.min < 100000)).map((c) => c.key);
    // '가장 많이 나온 것'은 말 그대로 횟수로만 줄 세운다
    if (key === 'most') l.sort((a, b) => hitsOf(dated(b)) - hitsOf(dated(a)));
    // 앞 기준에서 이미 맨 앞에 놓은 선물은 뒤로 돌려 기준마다 다른 선물을 보인다
    l = [...l.filter((k) => !used.has(k)), ...l.filter((k) => used.has(k))].slice(0, 12);
    if (!l.length || used.has(l[0])) continue; // 새로 보일 선물이 없는 기준은 내지 않는다
    used.add(l[0]);
    out.set(key, l);
  }
  return out;
}
function candidates(): Cand[] {
  const { lo, hi } = budget(),
    skip = uncommon(),
    // 무난한 답을 찾을 때는 AI 답이 모인 정도로 24점까지 벌어지니, 예산보다 가벼운 선물도 그만큼 뒤로 보낸다
    // 예산에 맞는 단서가 하나도 없으면 가볍다고 뒤로 보내지 않는다(열렸다고 알린 답이 먼저 나오게)
    some = order.some((k) => {
      const i = dated(k);
      return i.max > lo && !(hi && i.min >= hi);
    }),
    // 가격대가 예산에 겨우 걸치고 거의 다 넘으면(5~10만원에 8만~25만원) 조금 뒤로 보낸다
    tight = (i: Item) => tightFor(i, hi),
    over = (i: Item) => (hi && i.min >= hi ? 40 : tight(i) ? 5 : i.max <= lo ? (skip ? (some ? 8 : 0) : 12) : 0);
  const singles = order.map((k, n) => {
    const it = dated(k),
      season = seasonOf(it);
    return {
      it,
      from: [k],
      season,
      over: over(it) === 40,
      why:
        !(hi && it.min >= hi) && it.max <= lo
          ? '예산보다 싸요'
          : season > 0
            ? '철이 지났어요'
            : chore(k)
              ? '이날 선물보다는 생활용품 같아요'
              : ageRank(k)
                ? ageRank(k) === 2
                  ? '나이대가 멀어요'
                  : '조금 큰 아이용이에요'
                : skip && D.COMMON.includes(k)
                  ? '흔한 선물이에요'
                  : vague(it)
                    ? `AI마다 답이 달라요(1위 ${it.tries}번 중 ${it.top[0].hits}번)`
                    : skip && !rareOf(it).length
                      ? '덜 흔한 이름이 없어요'
                      : '',
      cost:
        ageCost([k]) +
        (season > 0 ? 24 : 0) -
        (it.tag ? 2 : 0) -
        (!skip && (fitsOcc(it) || it.tag) ? 8 : 0) +
        (skip ? n + 1 - (lowOf(it)?.ai ?? it.ai) / 8 : (1 - (lowOf(it)?.hits ?? it.top[0].hits) / it.tries) * 24 + n * 2) +
        season +
        over(it) * (it.max < lo * 0.7 ? 3 : 1) +
        (skip && D.COMMON.includes(k) ? 16 : 0) +
        vague(it) +
        (chore(k) ? 12 : 0) +
        (skip && !rareOf(it).length ? 6 : 0), // 덜 흔한 이름을 댈 수 있는 선물이 먼저
    };
  });
  // 겹쳐서 열린 답은 두 단서 중 먼저 누른 것보다 앞에 온다
  // 그날에 맞춘 질문이 따로 있는 단서가 끼어 있으면, 겹친 답보다 그 답을 먼저 권한다
  // 예산 하한의 70%에도 못 미치는 겹친 답은 낱개 뒤로 보낸다
  const mixed = opened().map((it) => {
    const p = pairOf(it, order)!;
    return {
      it,
      from: [...p],
      over: over(it) === 40,
      why: it.key === 'm-stick' || it.key === 'm-grain' ? '혼자 드리기엔 가벼운 선물이에요' : it.max <= lo ? '예산보다 싸요' : '',
      season: it.on ? -0.75 : Math.max(0, seasonOf(it)),
      cost:
        ageCost(p) +
        Math.min(...p.map((k) => order.indexOf(k))) -
        7 -
        (lowOf(it)?.ai ?? it.ai) / 8 +
        over(it) * (it.max < lo * 0.7 ? 4 : 1) +
        (it.max <= lo && some ? 8 : 0) + // 예산에 맞는 낱개가 있으면 가벼운 겹친 답은 그 뒤로
        (seasonOf(it) > 0 ? 24 : 0) + // 더운 달의 초콜릿
        vague(it) +
        (mixChore(it.key, p) || it.key === 'm-stick' || it.key === 'm-grain' ? 14 : 0) +
        // 날에 맞춘 답이라도 겹친 답보다 AI 답이 훨씬 덜 모였으면 앞세우지 않는다
        (p.some((k) => dated(k).tag && hitsOf(dated(k)) * 1.5 >= hitsOf(it)) ? 8 : 0),
    };
  });
  if (auto) return singles; // 기준에 맞춰 이미 줄을 세웠다
  return [...mixed, ...singles].filter((c) => !isOut(c.it.key)).sort((a, b) => a.cost - b.cost);
}

/** 지금 누른 것과 겹치면 새 답이 열리는 조각 둘까지. 화면 밖에 있어도 아래 막대에서 바로 누르게 한다 */
const partners = () =>
  [
    ...new Set(
      D.mixes
        .filter((m) => worth(m))
        .flatMap((m) => m.pairs!)
        .filter((p) => !p.some((k) => chore(k) || (!order.includes(k) && ageRank(k))))
        .filter((p) => p.some((k) => order.includes(k)) && !p.every((k) => order.includes(k)))
        .map((p) => p.find((k) => !order.includes(k))!),
    ),
  ].slice(0, 2);

function paint() {
  picks.forEach((b) => {
    const k = b.dataset.key!,
      i = order.indexOf(k),
      it = dated(k),
      now = b.querySelector('.now')!;
    b.setAttribute('aria-pressed', String(i >= 0));
    b.querySelector('.no')!.textContent = i >= 0 ? String(i + 1) : '';
    b.disabled = i < 0 && order.length >= 5;
    const mix =
      uncommon() && i < 0 && !b.disabled
        ? D.mixes.find((m) => worth(m) && !pairOf(m, order) && pairOf(m, [...order, k]))
        : undefined;
    const dear = tooDear(k);
    b.classList.toggle('can', !!mix);
    b.classList.toggle('over', dear && !mix);
    now.textContent = mix
      ? '함께 고르면 새 선물'
      : dear
        ? '예산보다 비싸요'
        : it.tag || fitsOcc(it)
          ? `${when.get().o!.name} 선물로 어울려요`
          : seasonOf(it) < 0
            ? `${month()}월에 쓰기 좋아요`
            : '';
  });
  $('overnote').hidden = !document.querySelector('.cg:not([hidden]) .pick.over');
  document.querySelectorAll<HTMLElement>('.tabs a').forEach((a) => {
    a.querySelector('b')!.textContent = String(order.filter((k) => clue(k).gt === Number(a.dataset.t)).length || '');
  });
  document.querySelector('#solo h1')!.innerHTML = uncommon() ? '어떤 분인지<br />골라 주세요' : '단서를<br />골라 주세요';
  // 아이 선물은 나이에 맞아야 해서 나이대는 받는다
  const free = audNow() === 'kid' ? '나이대만 골라도 추천받을 수 있어요.' : '안 골라도 돼요.';
  $('lead').textContent = uncommon()
    ? `두 가지를 고르면 둘 다 맞는 선물도 찾아요. ${free}`
    : `AI가 가장 많이 답한 무난한 선물부터 보여 줘요. ${free}`;
  $('go').textContent = order.length ? '선물 보기' : '단서 없이 추천받기';
  $('go').classList.toggle('soft', !order.length);
  ($('budsel') as HTMLSelectElement).value = form.budget.value;
  $('swhint').textContent = uncommon() ? '끄면 무난한 선물부터 보여 줘요.' : '켜면 덜 흔한 선물부터 보여 줘요.';
  const o = opened(),
    first = o.length ? candidates()[0] : undefined; // 열렸다고 알린 답이 맨 앞이 아니면 미리 말해 둔다
  $('open').innerHTML = o.length
    ? `새 선물이 나왔어요: <b>${o.map((m) => esc(m.label)).join(', ')}</b>${o.every((m) => m.min >= (budget().hi ?? Infinity)) ? ' <small>예산보다 비싸서 뒤에 나와요.</small>' : first && !o.some((m) => m.key === first.it.key) ? ` <small>${o.every((m) => m.max <= budget().lo) ? '예산보다 싸서' : '이번엔 덜 맞아서'} ${esc(first.it.label)} 다음에 나와요.</small>` : ''}`
    : order.length
      ? `${order.length}개 골랐어요. ${partners().length ? '이 단서도 맞으면 새 선물이 나와요.<br />' : ''}${partners()
          .map((k) => `<button type="button" data-add="${k}">${esc(clue(k).text)}</button>`)
          .join('')}`
      : '';
  if (order.length >= 5)
    $('open').innerHTML = `${o.length ? $('open').innerHTML : '5개 골랐어요.'} <small>5개까지예요. 다시 누르면 빠져요.</small>`;
  else if (order.length && !o.length && (!uncommon() || !document.querySelector('.pick.can') || !partners().length))
    $('open').textContent = `${order.length}개 골랐어요.`;
  // 아이는 나이를 묻지 않으니, 나이대가 먼 모습이 섞이면 알려 준다
  if (mixedAges())
    $('open').insertAdjacentHTML(
      'beforeend',
      '<small class="age">나이대가 다른 단서가 섞였어요. 같은 아이가 맞다면 그대로 두세요.</small>',
    );
  if (held)
    $('open').innerHTML =
      `“${esc(clue(held).text)}”는 “${age.selectedOptions[0].text}”와 나이대가 멀어서 넣지 않았어요.<br /><button type="button" data-far="${held}">그래도 넣기</button>`;
  const w = when.get();
  $('sum').textContent =
    `${who()} · ${audNow() === 'kid' && age.value ? `${age.selectedOptions[0].text} · ` : ''}${w.o ? w.o.name + (w.day ? ` ${Number(w.day.slice(5, 7))}월 ${Number(w.day.slice(8))}일` : '') : '날을 안 정했어요'}`;
}
function save(result: boolean) {
  const w = when.get(),
    p = new URLSearchParams({ w: who(), a: audNow(), k: auto ? '' : order.join(','), b: form.budget.value });
  if (w.o) p.set('o', w.o.key);
  if (w.o && w.day) p.set('d', w.day);
  if (!($('uncommon') as HTMLInputElement).checked) p.set('c', '1'); // 보고 있는 카테고리가 아니라 스위치 그대로
  if (audNow() === 'kid' && age.value) p.set('g', age.value);
  if (gone.length) p.set('x', gone.join(','));
  if (result) {
    p.set('r', '1');
    if (shown) p.set('s', shown);
    if (auto && way) p.set('m', way);
  }
  return `#${p}`;
}

/** 쇼핑 링크의 글. shopUrl이 예산 상한을 거는 조건과 늘 같아야 한다 */
const priceText = (it: Item) => (budget().hi && it.min < budget().hi! ? `${won(budget().hi!)}원까지 가격 보기` : '가격 보기');
/** 예산 때문에 비싼 이름을 뺐으면, 남은 이름으로 다시 센 것 */
const lowOf = (it: Item) => (budget().hi ? it.low?.find((l) => budget().hi! <= l.under) : undefined);
/** 지금 예산에서 권할 수 있는 덜 흔한 이름 */
const rareOf = (it: Item) => lowOf(it)?.rare ?? it.rare;
const shopUrl = (name: string, it: Item) => {
  const { hi } = budget(),
    last = it.shop.split(' ').pop()!,
    p = new URLSearchParams({ query: name.includes(last) ? name : `${name} ${it.shop}` });
  if (hi && it.min < hi) p.set('maxPrice', String(hi));
  return `https://search.shopping.naver.com/search/all?${p}`;
};
const row = (it: Item, b: Brand) =>
  `<li><span class="bn"${b.pf ? ' style="font-family:inherit"' : ''}>${esc(b.name)}${it.key === 'k-all' && /모빌|체육관|점퍼$/.test(b.name) ? ' <small>(더 어린 아기용)</small>' : ''}</span><span class="bc">${it.tries}번 중 ${b.hits}번, AI ${b.n}곳</span><span class="lk"><a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}">GenRank.com 기록</a><a href="${esc(shopUrl(b.name, it))}" target="_blank" rel="noopener">${priceText(it)}</a></span></li>`;

/** 1위만 보고 끝내지 않으려는 사람에게 다섯째까지 편다. 횟수가 같으면 같은 순위 */
const topFive = (it: Item) =>
  it.five.length > 1
    ? `<details class="fd top5"><summary>${it.five.length}위까지 보기</summary>${lowOf(it) ? '<p class="small">예산보다 비싼 이름도 들어 있어요.</p>' : ''}<ol class="blist">${it.five
        .map((b) =>
          row(it, b).replace(
            /<span class=\"bn\"[^>]*>/,
            (t) => `${t}<span class=\"rk\">${it.five.filter((x) => x.hits > b.hits).length + 1}위</span>`,
          ),
        )
        .join('')}</ol></details>`
    : '';
/** 남은 단서를 다가오는 날에 하나씩 놓는다. 철이 맞는 것부터 */
const LOVE = ['valentine', 'white', 'couple', 'pepero'];
const next = (o: Occ) => {
  const a = audNow();
  return (
    o.aud.includes(a) &&
    (a === 'parents'
      ? o.key !== 'couple'
      : a === 'kid'
        ? ['child', 'xmas'].includes(o.key)
        : o.key === 'xmas' ||
          (LOVE.includes(o.key) && ['연인', '남편·아내'].includes(who()) && (!o.who || o.who.includes(who()))))
  );
};
const tooDear = (k: string) => !!budget().hi && dated(k).min >= budget().hi!;
// 한 아이에게 나이대가 먼 선물을 다음 날에 잡아 두지 않는다
const apart = (k: string, used: string[]) => audNow() === 'kid' && used.some((u) => Math.abs(clue(u).gt - clue(k).gt) >= 2);
/** 날에 못 놓은 단서: 맞는 날이 아예 없는지, 다른 선물이 그날을 먼저 가져갔는지 갈라서 말한다 */
const idleText = (idle: string[], from: string[]) => {
  const full = idle.filter((k) => later(from, [k]).length),
    none = idle.filter((k) => !full.includes(k)),
    names = (l: string[]) => l.map((k) => esc(clue(k).label)).join(', ');
  return `${full.length ? ` ${names(full)} 단서는 그날에 다른 선물이 있어서 뺐어요.` : ''}${none.length ? ` ${names(none)} 단서는 열 달 안에 맞는 기념일이 없어서 뺐어요.` : ''}`;
};
function later(used: string[], only = order) {
  const now = when.get(),
    left = only.filter((k) => !used.includes(k) && !isOut(k) && !tooDear(k) && !apart(k, used)); // 예산보다 비싸다고 한 것을 다른 날에 다시 권하지 않는다
  // 2주 전에 알려 주므로, 2주가 안 남은 날은 뺀다
  const soon = new Date(Date.parse(when.today) + 15 * 864e5).toISOString().slice(0, 10);
  // 열 달 넘게 남은 날은 '다음 기념일'로 권하지 않는다
  const far = new Date(Date.parse(when.today) + 300 * 864e5).toISOString().slice(0, 10);
  const days = Object.values(when.all)
    .filter(
      (o) =>
        o.day &&
        next(o) &&
        o.day >= soon &&
        o.day <= far &&
        o.key !== 'newyear' &&
        o.key !== now.o?.key &&
        (!now.day || o.day > now.day),
    )
    .sort((a, b) => a.day!.localeCompare(b.day!));
  const out: { o: Occ; it: Item }[] = [];
  for (const o of days) {
    if (!left.length) break;
    const mon = Number(o.day!.slice(5, 7)),
      // 철을 타는 선물은 제철이 아니면(온수매트를 추석에) 놓지 않는다
      fit = (k: string) => {
        const s = seasonOf(dated(k, o), mon, o.key);
        return chore(k, o.key) || (s === 0 && D.SEASON[k]) ? 1 : s;
      },
      best = [...left].sort((a, b) => fit(a) - fit(b) || order.indexOf(a) - order.indexOf(b))[0];
    if (fit(best) > 0) continue; // 철이 안 맞는 날에는 놓지 않는다
    out.push({ o, it: dated(best, o) });
    left.splice(left.indexOf(best), 1);
  }
  return out;
}
const hitsOf = (it: Item) => lowOf(it)?.hits ?? it.top[0].hits;
function calendar(list: { o: Occ; it: Item }[]) {
  // 남이 달력을 볼 수도 있어 제목에는 선물 이름을 적지 않는다
  saveIcs(
    list.map(({ o, it }) => ({
      uid: `${o.key}-${o.day}`,
      day: addDays(o.day!, -14),
      title: `${o.name} 2주 전, 선물 챙기기`,
      text: `단서: ${it.text}\n다시 고르기: ${location.origin}/solo#${new URLSearchParams({ w: who(), a: audNow(), k: it.key, o: o.key, b: form.budget.value })}`,
      alarm: `${o.name} 2주 전이에요`,
    })),
  );
}

function result(focus = true) {
  past = usePast ? givenTo(loadBook(), who()).filter((e) => e.key) : [];
  if (auto || !order.length) {
    auto = true;
    const ways = wayPicks();
    if (!($('uncommon') as HTMLInputElement).checked) ways.delete('rare'); // 흔하지 않은 선물을 안 찾는다고 했다
    if (!shown || !way || !ways.get(way)?.includes(shown)) {
      shown = null;
      way = '';
      order = [];
    } else order = ways.get(way)!;
    if (!shown && ways.size) {
      form.hidden = true;
      $('out').hidden = false;
      board(ways);
      bindEnds(focus);
      return;
    }
  }
  const all = candidates(),
    cur = all.find((c) => c.it.key === shown) ?? all[0],
    out = $('out');
  form.hidden = true;
  out.hidden = false;
  if (!cur) {
    out.innerHTML =
      '<h1 tabindex="-1">남은 후보가 없어요</h1><p class="lead">다른 단서를 더 골라 보세요.</p>' +
      pastNote() +
      (gone.length ? '<button type="button" class="primary big" id="back">넘긴 후보 다시 보기</button> ' : '') +
      '<button type="button" id="again">단서 다시 고르기</button>';
  } else {
    const { from } = cur,
      low = lowOf(cur.it),
      it: Item = low
        ? { ...cur.it, picks: low.picks, next: low.next, pick: low.html, pickRare: low.rareHtml, rare: low.rare, duel: '' }
        : cur.it,
      w = when.get(),
      { lo, hi } = budget(),
      mon = month(),
      rest = all.filter((c) => c !== cur),
      plan = auto ? [] : later(from),
      idle = order.filter(
        (k) => !from.includes(k) && !isOut(k) && !tooDear(k) && !apart(k, from) && !plan.some((p) => p.it.key === k),
      );
    const over = cur.over
      ? ` ${all.every((c) => c.over) ? '고른 단서에는 예산에 맞는 후보가 없어요. 다른 단서를 더 고르거나 다른 분과 나눠 내세요.' : '예산보다 비싸요.'}`
      : it.max <= lo
        ? ' 예산보다 싸요. 남는 돈으로 함께 넣을 만한 것: ' + esc(it.add) + '.'
        : hi && it.max > hi
          ? tightFor(it, hi)
            ? ` 이 예산으로는 작은 것이나 기본형만 있을 수 있어요.`
            : ` 예산에 맞는 상품이 없으면 다른 이름을 보세요.`
          : '';
    const time = it.tag
      ? `${w.o!.name}에 맞는 질문의 답이에요.`
      : fitsOcc(it) || from.some((k) => fitsOcc(dated(k)))
        ? `${w.o!.name}에 잘 맞는 선물이에요.`
        : cur.season < 0 && mon
          ? `${mon}월에 쓰기 좋은 선물이에요.`
          : cur.season > 0
            ? `${mon}월에는 철이 지난 선물이에요. 미리 사 두는 거라면 괜찮아요.`
            : w.o && !D.SEASON[it.key] && !it.on && !from.some((k) => D.SEASON[k])
              ? from.some((k) => chore(k))
                ? `${w.o.name} 선물보다는 생활용품에 가까워요. 단서를 하나 더 골라 보세요.`
                : sameDay(it.question, w.o.name)
                  ? `${w.o.name}에 맞는 질문의 답이에요.`
                  : auto
                    ? ''
                    : `${w.o.name}보다는 고른 단서에 맞춘 선물이에요.`
              : mon && D.SEASON[it.key]?.on.length
                ? ''
                : '';
    const first = auto ? undefined : order.map((k) => all.find((c) => c.from.length === 1 && c.from[0] === k)).find((c) => c),
      lead =
        !uncommon() && cur === all[0] && first && first !== cur && hitsOf(it) > hitsOf(first.it)
          ? ` 먼저 고른 ${first.it.label}보다 ${(tightFor(first.it, hi) && !tightFor(it, hi)) || (first.it.max <= lo && it.max > lo) ? '예산에 더 맞고, ' : ''}AI가 같은 답을 더 많이 했어요(${lowOf(it) || lowOf(first.it) ? '예산에 맞는 이름 중 ' : ''}1위가 ${it.tries}번 중 ${hitsOf(it)}번, ${first.it.label} 1위는 ${hitsOf(first.it)}번).`
          : '';
    // 무난한 답을 찾는데 AI 답이 더 모인 것을 제치고 앞에 왔으면, 날 때문이라고 밝힌다
    const passed =
        !auto && !uncommon() && cur === all[0] && cur.season < 0
          ? all
              .filter((c) => c !== cur && !c.over && c.season === 0 && c.it.max > lo && hitsOf(c.it) > hitsOf(it))
              .sort((a, b) => hitsOf(b.it) - hitsOf(a.it))[0]
          : undefined,
      day = passed
        ? ` AI가 같은 답을 더 많이 한 건 ${passed.it.label}인데(${lowOf(passed.it) ? '예산에 맞는 1위가 ' : ''}${passed.it.tries}번 중 ${hitsOf(passed.it)}번), ${w.o ? w.o.name : `${mon}월`}에는 이 선물이 더 맞아요.`
        : '';
    // 먼저 누른 모습의 후보가 밀렸으면 까닭을 적는다
    const at = (c: Cand) => Math.min(...c.from.map((k) => order.indexOf(k))),
      was =
        auto || lead || cur !== all[0]
          ? undefined
          : all.filter((c) => c !== cur && at(c) < at(cur)).sort((a, b) => at(a) - at(b) || b.from.length - a.from.length)[0],
      ahead = was
        ? `먼저 고른 “${esc(was.it.label)}” 선물은 ${was.over ? '예산보다 비싸서' : was.it.max <= lo && it.max > lo ? '예산보다 싸서' : was.season > 0 ? '철이 지나서' : Math.max(...was.from.map(ageRank)) > Math.max(...from.map(ageRank)) ? '아이 나이대와 덜 맞아서' : was.from.some(younger) && !from.some(younger) ? '조금 더 어린 아이용이라' : mixChore(was.it.key, was.from) ? '생활용품에 가까워서' : uncommon() && D.COMMON.includes(was.it.key) ? '흔한 선물이라' : vague(was.it) > vague(it) ? `AI마다 답이 달라서(1위 ${was.it.tries}번 중 ${was.it.top[0].hits}번)` : uncommon() && !was.it.rare.length && it.rare.length ? '덜 흔한 이름이 없어서' : cur.season < 0 && was.season >= 0 ? `이 선물이 ${w.o ? w.o.name : `${mon}월`}에 더 맞아서` : 'AI 답까지 따져서'} 다음 후보로 뒀어요. `
        : '';
    // 고른 나이대보다 큰 아이의 모습에서 나온 선물이면 권장 나이를 확인하게 한다
    const gap = Math.max(...from.map(ageRank)),
      older = from.some((k) => clue(k).gt > Number(age.value)),
      aged = gap
        ? `<p class="aged"><b>“${esc(age.selectedOptions[0].text)}”보다 ${gap > 1 ? '' : '조금 '}${older ? '큰' : '어린'} 아이에게 맞는 선물이에요.</b> ${older ? '작은 부품이 없는지, ' : ''}권장 나이가 맞는지 먼저 확인해 주세요.</p>`
        : from.some(younger)
          ? `<p class="aged">“${esc(age.selectedOptions[0].text)}”보다 조금 어린 아이에게 맞는 선물이에요. 권장 나이를 확인해 주세요.</p>`
          : '';
    // 사흘 안에 줘야 하면 배송부터 살피게 한다
    const due = w.day ? Math.round((Date.parse(w.day) - Date.parse(new Date().toLocaleDateString('sv'))) / 864e5) : 99,
      soon =
        due >= 0 && due <= 3
          ? ` ${due > 1 ? `${due}일 뒤라` : due ? '내일이라' : '오늘이라'} 배송이 늦을 수 있어요. 가까운 매장부터 확인하세요.`
          : '';
    const plainOnly =
      !auto && uncommon() && D.COMMON.includes(it.key) && cur === all[0]
        ? order.length > 1
          ? order.every((k) => D.COMMON.includes(k))
            ? ' 고른 단서가 모두 흔한 선물이에요. 단서를 하나 더 골라 보세요.'
            : ' 흔한 선물이지만, 함께 고른 다른 단서는 예산이나 때에 덜 맞아요.'
          : ' 흔한 선물이지만 고른 단서가 이것뿐이에요. 하나 더 골라 보세요.'
        : '';
    // 겹친 답이 없으면 까닭과, 누른 것과 만나는 조각 하나를 알려 준다
    const near =
      !auto && uncommon() && from.length === 1 && !opened().length && order.length < 5
        ? D.mixes
            .filter((m) => worth(m))
            .flatMap((m) =>
              m
                .pairs!.filter((p) => !p.some((k) => chore(k) || (!order.includes(k) && ageRank(k))))
                .map((p) => ({ m, have: p.find((k) => order.includes(k)), add: p.find((k) => !order.includes(k)) })),
            )
            .filter((x) => x.have && x.add)
            .sort((a, b) => order.indexOf(a.have!) - order.indexOf(b.have!))[0]
        : undefined;
    const hint = near
      ? `<p class="near">“${esc(clue(near.add!).text)}”도 맞다면 ${esc(near.m.label)}도 볼 수 있어요. <button type="button" id="near">이 단서도 넣기</button></p>`
      : '';
    // 누른 것이 모두 철 지난 것이면, 그 달에 맞는 모습을 먼저 권한다
    const cold =
      all.every((c) => c.season > 0 || c.over) && all.some((c) => c.season > 0) && order.length < 5
        ? D.clues
            .filter(
              (c) =>
                audOf(c.key) === audNow() &&
                !order.includes(c.key) &&
                !ageRank(c.key) &&
                seasonOf(dated(c.key)) < 0 &&
                !(hi && dated(c.key).min >= hi),
            )
            .slice(0, 3)
        : [];
    // 제철 선물이 모자라면 철을 타지 않으면서 예산에 맞는 것으로 셋을 채운다
    if (cold.length && cold.length < 3)
      cold.push(
        ...D.clues
          .filter(
            (c) =>
              audOf(c.key) === audNow() &&
              !order.includes(c.key) &&
              !ageRank(c.key) &&
              !cold.includes(c) &&
              seasonOf(dated(c.key)) === 0 &&
              !chore(c.key) &&
              !(hi && dated(c.key).min >= hi) &&
              dated(c.key).max > lo,
          )
          .sort((a, b) => b.ai - a.ai)
          .slice(0, 3 - cold.length),
      );
    const alt = (c: Item) =>
      `<button type="button" data-cold="${c.key}" class="alt">${c.img}<span><b>${esc(c.label)}</b><small>${esc(c.text)}</small></span></button>`;
    const warmer = cold.length
      ? `<div class="near cold"><b>고른 단서는 ${mon}월에 철이 지났${all.some((c) => c.over) ? '거나 예산보다 비싸요' : '어요'}.</b> 지금 철에 맞는 선물이에요. 맞는 단서를 눌러 주세요.${cold.map(alt).join('')}</div>`
      : '';
    // 누른 것이 모두 예산을 넘으면, 예산 안에서 고를 수 있는 모습을 권한다
    const near2 =
      !cold.length && hi && all.every((c) => c.over) && order.length < 5
        ? D.clues
            .filter(
              (c) =>
                audOf(c.key) === audNow() &&
                !order.includes(c.key) &&
                !ageRank(c.key) &&
                dated(c.key).min < hi &&
                dated(c.key).max > lo &&
                seasonOf(dated(c.key)) <= 0,
            )
            .sort((a, b) => b.ai - a.ai)
            .slice(0, 3)
        : [];
    const cheaper = near2.length
        ? `<div class="near cold"><b>고른 단서에는 예산에 맞는 후보가 없어요.</b> 예산 안에서 고를 수 있는 선물이에요. 맞는 단서를 눌러 주세요.${near2.map(alt).join('')}</div>`
        : '',
      aside = !shown && near2.length + cold.length > 0; // 맞는 후보가 없으면 누른 선물은 접어 두고 대안을 먼저 보인다
    // 스위치를 바꿔도 같은 답이면 바꿔 보기 단추를 내지 않는다
    const box = $('uncommon') as HTMLInputElement;
    box.checked = !box.checked;
    const flips = it.rare.length > 0 || candidates()[0]?.it.key !== it.key;
    box.checked = !box.checked;
    // 위 상자에 이미 나온 이름은 아래에서 되풀이하지 않는다
    const rareFirst = uncommon() && it.rare.length > 0,
      tops = low ? low.picks.slice(0, 1) : it.top.slice(0, 3).map((b) => b.name),
      // clues.ts의 rareOrder와 같은 순서
      names = !rareFirst ? it.picks : it.rare[0].hits < 6 ? [...tops, it.rare[0].name] : [it.rare[0].name, ...tops],
      next = hi && it.max > hi ? it.next.filter((b) => !names.includes(b.name)).slice(0, 2) : [],
      left = it.rare.filter((b) => !names.includes(b.name)),
      few = left.length
        ? `<p class="muted small">AI 두 곳 이상에서 나왔지만 ${it.tries}번 중 4~8번뿐인 이름이에요.</p><ul class="blist">${left.map((b) => row(it, b)).join('')}</ul>`
        : '',
      brandOf = (n: string) => [...(low ? low.next : []), ...it.five, ...it.rare, ...it.top].find((b) => b.name === n),
      hitOf = (n: string) => brandOf(n)?.hits,
      aiOf = (n: string) => brandOf(n)?.n,
      // 이제 할 일: 가격을 견주고, 가족이나 친구에게 보내 의견을 묻는다(선물방의 todoBox와 같은 모양)
      todo = `<section class="todo" aria-label="이제 할 일"><ol><li class="t1"><h3>${names.length > 1 ? '가격을 견줘 하나 고르기' : '가격 보기'} <small>약 ${won(it.min)}~${won(it.max)}원</small></h3><div class="cmp">${names
        .map((n) => `<a href="${esc(shopUrl(n, it))}" target="_blank" rel="noopener"><b>${esc(n)}</b>${names.length > 1 && rareFirst ? `<i>${n === it.rare[0].name ? '덜 흔한 이름' : '가장 많이 나온 이름'}</i>` : ''}<span>${hitOf(n) ? `${it.tries}번 중 ${hitOf(n)}번${aiOf(n) ? `, AI ${aiOf(n)}곳` : ''}` : ''}</span><em>${priceText(it)}</em></a>`)
        .join('')}</div>${over ? `<p class="small over">${over.trim()}</p>` : ''}<p class="small muted">${measured(it.from, it.to)}. <a href="/c/${it.cat}/q/${it.q}">AI별 답 보기</a></p></li><li class="t3"><h3>다른 사람 생각 물어보기</h3><button type="button" id="ask">이 추천 보내기</button><p class="small" id="askmsg" role="status"></p></li><li class="t4"><h3>정했으면 적어 두기</h3><button type="button" id="tobook">선물 수첩에 적기</button><p class="small" id="bookmsg" role="status"></p></li></ol></section>`;
    const more = `${next.length ? `<div class="nextbuy"><p class="small"><b>${!rareFirst && next[0].hits >= (low?.least ?? it.low1) ? '똑같이 많이 나온 이름' : '그다음으로 많이 나온 이름'}</b></p>${next.map((b) => `<p><a class="nm" href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}">${esc(b.name)}</a> <span class="small muted">${it.tries}번 중 ${b.hits}번</span> <a class="pl" href="${esc(shopUrl(b.name, it))}" target="_blank" rel="noopener">${priceText(it)}</a></p>`).join('')}</div>` : ''}`;
    // 단서를 둘 이상 골랐는데 하나로만 찾았으면 나머지가 어디 갔는지 알려 준다
    const mates = rest.filter((c) => c.from.length === 1 && order.includes(c.from[0])).map((c) => c.it.label + (seasonOf(c.it) > 0 ? '(철 지남)' : '')),
      alone =
        !auto && !aside && order.length > 1 && from.length === 1 && !opened().length && mates.length
          ? `<p class="alone">${lead || ahead ? (lead || ahead).trim() : '함께 맞는 선물은 없어요.'} <a href="#others">${esc(mates.join(', '))}도 보기</a></p>`
          : '';
    const nowWay = auto ? WAYS.find((x) => x.key === way) : undefined,
      madeList = madeNow();
    out.innerHTML = `<h1 tabindex="-1">AI는 이렇게 추천해요!</h1>${pastNote()}${warmer}${cheaper}
      ${budgetBox()}
      ${aside ? `<details class="fd overb"><summary>그래도 ${esc(it.label)} 보기</summary>` : ''}<div class="gift wrapped g${it.g}" id="gift"${aside ? ' hidden' : ''}><div class="cloth" aria-hidden="true"><canvas id="boj" class="boj"></canvas><div class="gicon">${it.img}</div></div><div class="clq">${auto ? `<span class="g${it.g}">${esc(nowWay?.name ?? '단서 없이 골랐어요')}</span>` : from.map((k) => `<span class="g${clue(k).g}">${esc(clue(k).text)}</span>`).join('')}</div><div class="tag"><span class="tag-v">${esc(it.label)}</span></div><p class="pfact">${esc(names[0] ?? it.five[0].name)}<br />${it.tries}번 중 ${hitOf(names[0]) || it.five[0].hits}번</p></div>${!aside && !alone && (lead || ahead) ? `<p class="alone">${(lead || ahead).trim()}</p>` : ''}${alone}
      ${aged}
      ${uncommon() && !rareFirst ? `<p class="small">${SKIN.includes(it.key) ? '아이 피부에 쓰는 거라 많이 나온 이름만 보여 줘요.' : `${low ? '예산 안에는' : '이 선물에는'} 덜 흔한 이름이 없어서 많이 나온 이름을 보여 줘요.`}</p>` : ''}${todo}
      <p class="row" style="margin-top:18px"${aside ? ' hidden' : ''}><button type="button" id="have">이미 있대요, 다음 후보</button> ${flips && !auto ? `<button type="button" id="flip">${uncommon() ? '무난한 선물 보기' : '흔하지 않은 선물 보기'}</button>` : ''}${gone.length ? ' <button type="button" id="back">뺀 선물 다시 넣기</button>' : ''}</p>
      <div class="buybox"><p class="tip"><b>${names.length > 1 ? '고를 때 볼 것' : '살 때 볼 것'}</b> ${esc(it.tip)}</p>${/(위스키|와인)$/.test(it.shop) ? '<p class="small">술은 배송이 안 되는 것이 많아요. 가까운 매장에 있는지 먼저 확인하세요.</p>' : ''}${names.length > 1 ? '' : more}</div>
      <p class="ok">${from.length > 1 ? `<span class="aibadge">단서 두 개로 찾았어요</span> ${esc(pairWhy(it.whys, from) ?? it.why)}` : auto ? `<span class="aibadge">${nowWay?.name ?? '단서 없이 골랐어요'}</span> ${nowWay?.text ?? ''} 1위 이름이 ${it.tries}번 중 ${hitsOf(it)}번 나왔어요.${nowWay?.key === 'memo' && madeList.length ? ' <a href="#made">함께 만들거나 찍는 선물</a>도 아래에 있어요.' : ''}` : '내가 고른 단서에 맞는 선물이에요.'} ${[
        aside ? lead + ahead : '',
        passed !== was ? day : '',
        time,
        soon,
        plainOnly,
      ]
        .map((t) => t.trim())
        .filter(Boolean)
        .join(
          ' ',
        )}</p>${mixedAges() && !aged ? '<p class="small">나이대가 다른 단서를 함께 골랐어요. 사기 전에 권장 나이를 확인하세요.</p>' : ''}
      ${hint}
      <div class="folds"><details class="fd"><summary>AI가 답한 이름 모두 보기</summary><section class="ask"><h3>AI에게 한 질문: “${esc(it.question)}”</h3>${rareFirst ? it.pickRare : it.pick}${names.length > 1 ? more : ''}${topFive(it).replace('<details class="fd top5">', '<details class="fd top5" open>')}
        ${it.duel && (rareFirst || it.picks.length > 1) ? `<p class="small rv">${it.duel}</p>` : ''}
        ${few ? `<details class="fd"${rareFirst ? ' open' : ''}><summary>덜 흔한 이름 ${left.length}개 ${rareFirst ? '더 ' : ''}보기</summary>${few}</details>` : ''}
        <p class="small muted">사기 전에 후기를 확인하세요. <a href="https://www.genrank.com/ko-kr/c/${it.cat}">GenRank.com 순위</a></p></section></details>
      <details class="fd" id="cardfold"><summary>물어볼 말과 카드 문구</summary><div class="touch g${it.g}"><div><strong>사기 전에 물어볼 말</strong>“${esc(it.ask)}”</div><div><strong>함께 넣으면 좋은 것</strong>${esc(it.add)}</div></div>
      <div class="note"><label for="card">카드 문구, 고쳐 써도 돼요</label><textarea id="card" rows="2" maxlength="200">${esc(cardFor(it.card, w.o?.key ?? ''))}</textarea><button type="button" id="copy">문구 복사</button> <span id="copymsg" class="muted small" role="status"></span></div></details></div>${aside ? '</details>' : ''}
      ${rest.length ? `<h2 id="others">다른 후보</h2><ul class="more-c">${rest.map((c) => `<li class="g${c.it.g}"><button type="button" data-go="${c.it.key}"><i>${c.it.img}</i><span><b>${esc(c.it.label)}</b><small>${auto ? esc(clue(c.from[0]).text.replace(/다$/, '다면')) : c.from.map((k) => esc(clue(k).text)).join(' + ')}${c.over ? '. 예산보다 비싸요' : c.why && (c.why.startsWith('철이') || c.from.length > 1 || order.indexOf(c.from[0]) < Math.min(...cur.from.map((k) => order.indexOf(k)))) ? `. ${c.why}` : ''}</small></span></button></li>`).join('')}</ul>` : ''}
      <div class="folds">      ${madeHtml(madeList, D.MADE_AI, daysLeft())}
      ${plan.length ? `<details class="fd"><summary>다음 기념일에 쓸 단서</summary><p class="muted">이번에 안 쓴 단서를 다가오는 날에 맞춰 뒀어요.${idleText(idle, from)}${order.some((k) => apart(k, from)) ? ' 나이대가 먼 단서는 뺐어요.' : ''} AI 답은 매주 바뀌니 브랜드는 그때 다시 확인하세요.</p><ul class="later">${plan.map((p) => `<li><span>${esc(p.o.name)}<br /><small class="muted">${p.o.day!.replace(/-/g, '. ')}</small></span><span><b>${esc(p.it.label)}</b><small class="muted">${esc(p.it.text)}</small></span></li>`).join('')}</ul><p><button type="button" id="cal">2주 전 알림을 달력에 넣기</button></p></details>` : ''}</div>
      <p class="row" style="margin-top:30px">${auto ? '<button type="button" id="toboard">카테고리별 추천으로</button> ' : ''}<button type="button" id="again" class="ghost">${auto ? '단서 고르기' : '단서 다시 고르기'}</button></p>
      <p class="small muted">여럿이 준비한다면 <a href="/#create">선물방</a>을 만들어 보세요. AI 답은 GenRank.com 기록이고, 측정한 날은 선물마다 적었어요.</p>`;
    $('tobook').addEventListener('click', () => {
      const ok = addBook({ id: `s-${who()}-${it.key}-${w.day ?? todayOf()}`.slice(0, 40), who: who(), aud: audNow(), key: it.key, label: it.label, occ: w.o?.key ?? '', day: w.day ?? '' });
      $('bookmsg').innerHTML = ok ? '적었어요. 다음에는 이 선물을 빼고 골라 줘요. <a href="/book">수첩 보기</a>' : '적지 못했어요. 브라우저가 저장을 막고 있어요.';
    });
    $('ask').addEventListener('click', async () => {
      const text = `${who()}, ${it.label} 어때요? GenRank.com 기록에서 AI가 답한 이름: ${names.slice(0, 3).join(', ')}`;
      if (navigator.share) {
        try {
          await navigator.share({ title: 'pickbox', text, url: location.href });
          return;
        } catch (e) {
          if ((e as Error).name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(`${text} ${location.href}`);
        $('askmsg').textContent = '보낼 말과 주소를 복사했어요. 채팅에 붙여 넣어 주세요.';
      } catch {
        $('askmsg').textContent = '복사하지 못했어요. 주소창의 주소를 복사해 보내 주세요.';
      }
    });
    if (!aside) {
      const g = $('gift'),
        boj = mountBojagi($('boj') as HTMLCanvasElement, { t: 0, hot: it.g });
      requestAnimationFrame(() => {
        g.classList.remove('wrapped');
        boj.open(1500).then(() => g.classList.add('done')); // 다 펼친 뒤에는 그림을 줄인다
      });
    }
    $('copy').addEventListener('click', async () => {
      const t = $('card') as HTMLTextAreaElement;
      try {
        await navigator.clipboard.writeText(t.value);
        $('copymsg').textContent = '복사했어요.';
      } catch {
        t.select();
        $('copymsg').textContent = '복사하지 못했어요. 선택된 글을 직접 복사해 주세요.';
      }
    });
    $('have').addEventListener('click', () => {
      gone.push(it.key);
      goneFor = who();
      shown = null;
      history.pushState(null, '', save(true));
      result();
    });
    document.getElementById('flip')?.addEventListener('click', () => {
      ($('uncommon') as HTMLInputElement).checked = !uncommon();
      flipped = true;
      shown = null;
      history.replaceState(null, '', save(true));
      result();
    });
    document.getElementById('toboard')?.addEventListener('click', () => {
      shown = null;
      way = '';
      history.pushState(null, '', save(true));
      result();
    });
    out.querySelector('a[href="#made"]')?.addEventListener('click', (e) => {
      e.preventDefault(); // 주소의 # 뒤에는 고른 내용이 있어 바꾸지 않는다
      const m = out.querySelector<HTMLDetailsElement>('.made');
      if (m) m.open = true;
      m?.scrollIntoView({ block: 'start' });
    });
    out.querySelectorAll<HTMLElement>('[data-go]').forEach((b) =>
      b.addEventListener('click', () => {
        shown = b.dataset.go!;
        history.pushState(null, '', save(true));
        result();
      }),
    );
    // 고쳐 쓴 한마디는 새로고침해도 남게 이 화면 기록에만 둔다
    document.getElementById('near')?.addEventListener('click', () => {
      if (auto) order = [];
      auto = false;
      order.push(near!.add!);
      shown = null;
      history.pushState(null, '', save(true));
      result();
    });
    out.querySelectorAll<HTMLElement>('[data-cold]').forEach((b) =>
      b.addEventListener('click', () => {
        if (auto) order = [];
        auto = false;
        order.push(b.dataset.cold!);
        shown = null;
        history.pushState(null, '', save(true));
        result();
      }),
    );
    const note = $('card') as HTMLTextAreaElement,
      tall = () => {
        note.style.height = 'auto';
        note.style.height = `${note.scrollHeight + 4}px`;
      },
      kept = history.state?.card;
    if (kept?.key === it.key) note.value = kept.text;
    tall();
    $('cardfold').addEventListener('toggle', tall); // 접혀 있을 때는 높이를 잴 수 없다
    document.fonts?.ready.then(tall);
    note.addEventListener('input', tall);
    note.addEventListener('input', () => history.replaceState({ card: { key: it.key, text: note.value } }, ''));
    document.getElementById('cal')?.addEventListener('click', () => calendar(plan));
  }
  bindEnds(focus);
}
$('budsel').addEventListener('change', (e) => {
  const r = form.querySelector<HTMLInputElement>(`input[name=budget][value="${(e.target as HTMLSelectElement).value}"]`)!;
  r.checked = true;
  r.dispatchEvent(new Event('change', { bubbles: true }));
});
/** 결과 화면마다 있는 단추 */
function bindEnds(focus: boolean) {
  document.getElementById('budnow')?.addEventListener('change', (e) => {
    form.querySelector<HTMLInputElement>(`input[name=budget][value="${(e.target as HTMLSelectElement).value}"]`)!.checked = true;
    shown = null;
    history.replaceState(null, '', save(true));
    result();
    $('budnow').focus({ preventScroll: true });
  });
  document.getElementById('withpast')?.addEventListener('click', () => {
    usePast = false;
    result();
  });
  document.getElementById('back')?.addEventListener('click', () => {
    gone = [];
    shown = null;
    history.replaceState(null, '', save(true));
    result();
  });
  $('again').addEventListener('click', () => {
    shown = null;
    history.pushState(null, '', save(false));
    edit(true);
  });
  if (focus) {
    scrollTo(0, 0);
    $('out').querySelector<HTMLElement>('h1')!.focus({ preventScroll: true });
  }
}
function edit(focus = false) {
  if (auto) {
    auto = false;
    order = [];
  }
  form.hidden = false;
  $('out').hidden = true;
  paint();
  if (focus) {
    scrollTo(0, 0);
    form.querySelector('h1')!.focus({ preventScroll: true });
  }
}

/** 주소에서 되살리기 */
function restore() {
  const h = new URLSearchParams(location.hash.slice(1)),
    name = (h.get('w') ?? '').slice(0, 20),
    who = [...form.querySelectorAll<HTMLInputElement>('input[name=who]')].find((r) => r.value === name);
  const first = (h.get('k') ?? '').split(',')[0],
    a = who?.dataset.aud ?? h.get('a') ?? (first ? audOf(first) : 'parents');
  custom = who ? '' : name;
  (
    who ?? form.querySelector<HTMLInputElement>(`input[name=who][data-aud="${['friend', 'kid'].includes(a) ? a : 'parents'}"]`)!
  ).checked = true;
  when.who(audNow(), who?.value ?? '');
  if (h.get('o') && when.all[h.get('o')!]) when.set(h.get('o'), h.get('d'));
  age.value = /^(8|9|10|11)$/.test(h.get('g') ?? '') ? h.get('g')! : '';
  order = [...new Set((h.get('k') ?? '').split(','))].filter((k) => D.clues.some((c) => c.key === k)).slice(0, 5);
  auto = false;
  table();
  gone = (h.get('x') ?? '').split(',').filter(Boolean);
  goneFor = h.get('w') ?? '';
  shown = h.get('s');
  way = WAYS.find((w) => w.key === h.get('m'))?.key ?? '';
  const b = form.querySelector<HTMLInputElement>(`input[name=budget][value="${Number(h.get('b') ?? (h.get('k') ? 2 : 5))}"]`);
  if (b) b.checked = true;
  const back = flipped && !h.get('r') && location.hash === lastEdit;
  if (!back) ($('uncommon') as HTMLInputElement).checked = h.get('c') !== '1';
  else {
    lastEdit = save(false);
    history.replaceState(null, '', lastEdit);
    lastEdit = location.hash;
  }
  if (h.get('r')) result(false);
  else edit();
}
$('open').addEventListener('click', (e) => {
  const t = e.target as HTMLElement,
    k = t.dataset.add ?? t.dataset.far;
  if (!k) return;
  if (t.dataset.far) okFar.add(k);
  held = '';
  order.push(k);
  paint();
  $('go').focus({ preventScroll: true });
});
picks.forEach((b) =>
  b.addEventListener('click', () => {
    const k = b.dataset.key!;
    held = '';
    // 고른 나이대와 먼 모습은 빼 두고, 넣을지 직접 고르게 한다(방과 같은 규칙)
    if (!order.includes(k) && ageRank(k) === 2 && !okFar.has(k)) held = k;
    else order = order.includes(k) ? order.filter((x) => x !== k) : [...order, k];
    $('err').textContent = '';
    paint();
  }),
);
form.addEventListener('change', (e) => {
  if ((e.target as HTMLInputElement).name === 'who') {
    custom = '';
    when.who(audNow(), who());
  }
  held = '';
  table();
  paint();
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  // 아이 선물은 나이에 맞아야 하므로 나이대나 단서 하나는 받는다
  if (!order.length && audNow() === 'kid' && !age.value) {
    $('err').textContent = '아이 나이에 맞게 고르려면 나이대나 단서를 하나는 골라 주세요.';
    return;
  }
  if (when.get().bad) {
    $('err').textContent = '오늘부터 일 년 안의 날짜를 골라 주세요.';
    ($('about') as HTMLDetailsElement).open = true;
    document.querySelector<HTMLDetailsElement>('.whenbox')!.open = true;
    return;
  }
  // "이미 있대요"로 뺀 선물은 모습을 다시 골라도 기억한다. 받는 사람이 바뀌면 잊는다
  if (goneFor !== who()) gone = [];
  usePast = true;
  goneFor = who();
  shown = null;
  way = '';
  history.replaceState(null, '', save(false));
  lastEdit = location.hash;
  flipped = false;
  history.pushState(null, '', save(true));
  result();
});
document.querySelectorAll<HTMLElement>('.tabs a').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    $(`cg${a.dataset.t}`).scrollIntoView({ block: 'start' });
  }),
);
addEventListener('popstate', restore);
addEventListener('hashchange', restore);
restore();
