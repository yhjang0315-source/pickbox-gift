// 선물방 화면. 방의 상태는 서버(supabase의 pb_* 함수)에만 있고, 여기서는 받아서 그리기만 한다.
import { mountBojagi } from './bojagi';
import { addDays, leadDays, saveIcs } from '../lib/gift/ics.js';
import { add as addBook, givenTo, load as loadBook } from '../lib/gift/book.js';
import { failText, withSlowNotice } from './net.js';
import { measured } from '../lib/genrank/period';
import { drawResult } from './room-image.js';
import { cardFor } from './card.js';
import { madeFor, madeHtml } from '../lib/gift/made.js';
import { sumHtml } from '../lib/gift/summary.js';
const {
  SUPABASE_URL,
  SUPABASE_KEY,
  clues,
  variants,
  OCCASIONS,
  SEASON,
  legacy,
  GROUPS,
  AUDS,
  OCC_FIT,
  SPARE_CARD,
  DEMOS,
  COMMON,
  MADE_AI,
} = JSON.parse(document.getElementById('roomdata').textContent);
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 예시 방(?demo=1): 서버에 묻지 않고 가상의 세 사람의 결과를 같은 화면으로 보여 준다
const DEMO = !!new URLSearchParams(location.search).get('demo') && !new URLSearchParams(location.search).get('id');
const demoOf = new URLSearchParams(location.search).get('aud');
const demo = DEMOS.find((x) => x.aud === demoOf) || DEMOS[0]; // 실제 나누기 함수로 미리 나눠 둔 결과(tests/gift/demo.test.ts)
let demoI = 0; // 지금 누구의 화면인지
const demoRpc = (fn, body) => {
  const p = demo.people[demoI];
  if (fn === 'pb_room_info') {
    const today = new Date().toISOString().slice(0, 10),
      y = Number(today.slice(0, 4)),
      oc = OCCASIONS.find((o) => o.key === demo.occ);
    const dates = oc.dates || (oc.md ? [`${y}-${oc.md}`, `${y + 1}-${oc.md}`] : []);
    return {
      title: demo.title,
      status: 'done',
      count: 3,
      expected: 3,
      aud: demo.aud,
      occ: demo.occ,
      day: dates.find((x) => x >= today),
    };
  }
  if (fn === 'pb_me') return { ...p.me };
  if (fn === 'pb_mates') return { ...p.mates, mates: demo.people.map((x) => ({ nickname: x.me.nickname, bought: x.me.bought })) };
  if (fn === 'pb_set_bought') {
    p.me.bought = body.p_b;
    return true;
  }
  return null;
};
const drawDemo = () => {
  $('demowho').innerHTML = demo.people
    .map((p, i) => `<button type="button" data-i="${i}" aria-pressed="${i === demoI}">${esc(p.me.nickname)}</button>`)
    .join('');
  $('demoother').innerHTML = DEMOS.filter((x) => x !== demo)
    .map((x) => `<a href="/r?demo=1&aud=${x.aud}">${esc(x.title)} 예시</a>`)
    .join(' ');
};
if (DEMO)
  $('demowho').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    demoI = Number(b.dataset.i);
    load().then(() => document.querySelector(`#demowho [data-i="${demoI}"]`).focus({ preventScroll: true }));
  });
const rpc = async (fn, body) => {
  if (DEMO) return demoRpc(fn, body);
  const r = await withSlowNotice(fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout ? AbortSignal.timeout(fn === 'pb_assign' ? 20000 : 8000) : undefined,
  }));
  if (!r.ok) throw new Error(await r.text());
  return r.json();
};
const q = new URLSearchParams(location.search);
const room = DEMO ? 'demo' : (q.get('id') || '').replace(/[^0-9a-f]/g, '');
const meKey = `pb_me_${room}`,
  ownKey = `pb_owner_${room}`,
  invKey = `pb_inv_${room}`,
  sentKey = `pb_sent_${room}`;
const link = `${location.origin}/r?id=${room}`;
const byKey = Object.fromEntries(clues.map((g) => [g.key, g]));
// 언제 드리는지에 맞춰 단서 표를 바꾼다(서버의 pb_room_gifts와 같은 규칙)
// 때도 날도 안 정했으면 지금 달로 본다. 생신처럼 때만 있고 날이 비면 달을 모른다
const month = () => (info && info.day ? Number(info.day.slice(5, 7)) : info && !info.occ ? new Date().getMonth() + 1 : 0);
const occOf = () => (info ? OCCASIONS.find((o) => o.key === info.occ) : null);
const swapped = (k) => !!(byKey[k] && byKey[k].tag);
const fitsOcc = (k) => !!(info && info.occ && (OCC_FIT[info.occ] || []).includes(k));
const fitOf = (k) => {
  const s = SEASON[k];
  return swapped(k) || fitsOcc(k) || (s && s.on.includes(month())) ? -0.75 : s && s.off.includes(month()) ? 5 : 0;
};
const dayText = () => `${month()}월 ${Number(info.day.slice(8))}일`;
function applyTime() {
  const o = occOf();
  if (o && o.tag)
    variants
      .filter((v) => v.tag === o.tag)
      .forEach((v) => {
        byKey[v.key] = v;
      });
  $('when').hidden = !o;
  if (o) {
    const t = new Date(),
      left = info.day ? Math.round((Date.parse(info.day) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5) : null;
    $('when').textContent =
      left === null
        ? `${o.name} 선물`
        : left > 0
          ? `${o.name}(${dayText()})까지 ${left}일`
          : left === 0
            ? `오늘이 ${josa(o.name, '이에요', '예요')}`
            : `${o.name}(${dayText()}) 선물`;
  }
  markPicks();
}
function markPicks() {
  const had = new Set(givenTo(loadBook(), info?.title ?? '').map((e) => e.key)), // 이 기기의 수첩에서만 보고 서버로는 안 보낸다
    o = occOf(),
    [, hi] = budget();
  document.querySelectorAll('.pick').forEach((b) => {
    const k = b.dataset.key,
      over = !!hi && step === 3 && !!byKey[k] && byKey[k].min >= hi;
    b.classList.toggle('over', over);
    b.querySelector('.now').textContent = had.has(k)
      ? '전에 드린 선물이에요'
      : over
      ? ''
      : fitOf(k) < 0
        ? swapped(k) || fitsOcc(k)
          ? `${o.name} 선물로 어울려요`
          : `${month()}월에 쓰기 좋아요`
        : '';
  });
  $('overnote').hidden = !document.querySelector('.pick.over');
}
// 서버(pb_room_gifts)가 뒤로 보내는 생활용품
const homely = (k) =>
  !!(info && info.occ) &&
  ((['xmas', 'child', 'bday'].includes(info.occ) && ['k-lotion', 'k-wear'].includes(k)) ||
    (['valentine', 'white', 'pepero', 'love', 'couple', 'anniv'].includes(info.occ) &&
      ['f-paper', 'f-towel', 'f-robot', 'f-pan', 'f-spoon', 'f-pot', 'f-bowl'].includes(k)) ||
    (info.occ === 'bday' && ['f-paper', 'f-towel'].includes(k)));
// 결과 화면에 적는 때 이야기
function timeText(k) {
  const o = occOf(),
    f = fitOf(k);
  if (!f) return '';
  return swapped(k)
    ? `${o.name} 에 맞춰 “${esc(byKey[k].question)}”라고 물은 답이에요.`
    : fitsOcc(k) && !ageRank(k)
      ? `${o.name}에 잘 맞는 선물이라 순서를 조금 앞당겼어요.`
      : fitsOcc(k)
        ? '' // 날에는 맞지만 나이대가 어긋난 선물. 철 이야기를 대신 하지 않는다
        : f < 0
          ? `${month()}월에 쓰기 좋은 선물이에요.`
          : `${month()}월에는 철이 지난 선물이에요. 미리 사 두는 거라면 괜찮아요.`;
}
const labelOf = (k) => (byKey[k] ? byKey[k].label : legacy[k] || k);
const gOf = (k) => `g${byKey[k] ? GROUPS.indexOf(byKey[k].group) % 4 : 0}`;
const nim = (n) => (n.endsWith('님') ? n : `${n}님`);
// 받침에 맞는 조사: josa('와인', '은', '는') → '와인은'
const josa = (w, a, b) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return w + (c >= 0 && c < 11172 && c % 28 ? a : b);
};
const textOf = (k) => (byKey[k] ? byKey[k].text : legacy[k] || k);
// "엄마 선물" → "엄마". 호칭이 아닌 제목("우리 선물" 등)이면 null
const whom = () => {
  const w = info.title.replace(/\s*선물$/, '');
  return AUDS.some((a) => a.who.includes(w)) ? w : null;
};
// "내 기록 링크"(#k=…&o=…)로 들어오면 저장하고 주소에서 지운다
const h = new URLSearchParams(location.hash.slice(1));
if (h.get('k')) localStorage.setItem(meKey, h.get('k'));
if (/^[0-9a-f-]{36}$/.test(h.get('i') || '')) localStorage.setItem(invKey, h.get('i'));
if (/^(8|9|10|11)$/.test(h.get('g') || '')) localStorage.setItem(`pb_age_${room}`, h.get('g'));
if (h.get('o')) localStorage.setItem(ownKey, h.get('o'));
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
let info = null,
  me = null,
  order = [],
  editing = false;
const ageKey = `pb_age_${room}`,
  ageOf = () =>
    info && info.aud === 'kid' && /^(8|9|10|11)$/.test(localStorage.getItem(ageKey) || '')
      ? Number(localStorage.getItem(ageKey))
      : 0;

// 방장이 고른 나이대와 두 단계 넘게 떨어진 단서(나이대는 서버로 보내지 않으므로, 보내기 전에 이 브라우저에서 순서를 뒤로 옮긴다)
let held = ''; // 나이대가 멀어 넣지 않은 모습
const kept = new Set(); // 그래도 넣겠다고 한 모습
const farAge = (k) => !!ageOf() && !!byKey[k] && Math.abs(GROUPS.indexOf(byKey[k].group) - ageOf()) >= 2;
// 고른 나이대보다 한 단계 큰 아이 모습. 작은 부품이 있을 수 있어 나이가 맞는 모습보다 뒤로 둔다
const older = (k) => !!ageOf() && !!byKey[k] && GROUPS.indexOf(byKey[k].group) - ageOf() === 1;
const ageRank = (k) => (farAge(k) ? 2 : older(k) ? 1 : 0);
const waitText = (n) =>
  localStorage.getItem(ownKey)
    ? `${info.count ? `${info.count}명이 골랐고, ` : ''}초대한 ${n}명을 기다려요.`
    : me
      ? `${info.count}명이 골랐고, ${n}명을 기다려요.`
      : '내 차례예요. 아래에서 단서를 골라 주세요.';
// 받을 사람이 방 주소만 보고 눈치채지 않게, 초대장도 내 기록도 없으면 누구 선물인지 가린다
function veil() {
  document.title = '선물방 | pickbox';
  $('title').textContent = '선물방';
  $('status').textContent = '';
  $('when').hidden = true;
}
let invites = null,
  justMade = []; // 방금 초대장을 만든 이름
// 방장, 고른 사람, 초대받은 사람임을 보여 주는 열쇠. 하나도 안 맞으면 서버가 방 이름과 날을 주지 않는다
const keysOf = () => [ownKey, meKey, invKey].map((k) => localStorage.getItem(k)).filter(Boolean);
function showFail(e) {
  const [title, text] = failText(e);
  $('failh').textContent = title;
  $('failp').textContent = `방은 그대로 있어요. ${text}`;
  $('neterr').hidden = false;
}
async function load(focus) {
  let netErr = false;
  info = room
    ? await rpc('pb_room_info', { p_room: room, p_keys: keysOf() }).catch((e) => {
        netErr = e;
        return null;
      })
    : null;
  if (netErr || !info) $('loading').hidden = true;
  if (netErr) {
    showFail(netErr);
    $('room').hidden = true;
    return;
  }
  $('neterr').hidden = true;
  if (!info) {
    $('gone').hidden = false;
    $('room').hidden = true;
    return;
  }
  if (info.title == null) info.title = '';
  applyTime();
  document.title = `${info.title.replace(/ 선물$/, '')} 선물방 | pickbox`;
  $('title').textContent = `${info.title.replace(/ 선물$/, '')} 선물방`;
  const a = AUDS.find((x) => x.key === (info.aud || 'parents'));
  $('whom').textContent = whom() || a.short;
  if (info.aud === 'kid') $('mincopy').textContent = '아이 나이에 맞게 나누려면 하나는 골라 주세요.';
  document.querySelectorAll('#join [data-aud]').forEach((x) => {
    x.hidden = x.dataset.aud !== a.key;
  });
  // 출산·백일·돌 선물이면 큰 아이 묶음은 보이지 않는다
  const tooOld = a.key === 'kid' ? { birth: [10, 11], d100: [10, 11], dol: [10, 11] }[info.occ] || [] : [];
  tooOld.forEach((i) => {
    $(`cg${i}`).hidden = true;
    document.querySelector(`.tabs a[data-t="${i}"]`).hidden = true;
  });
  $('nick').placeholder =
    a.key === 'parents' ? '예: 큰딸, 둘째 사위' : a.key === 'friend' ? '예: 민지, 옆자리 김대리' : '예: 큰이모, 막내 삼촌';
  const owner = localStorage.getItem(ownKey);
  const token = DEMO ? 'demo' : localStorage.getItem(meKey);
  let got = null; // 새로 읽는 동안에는 지난 기록을 그대로 둔다(잠깐 '안 고른 사람'으로 보이지 않게)
  let meErr = false;
  $('demobar').hidden = $('demoo').hidden = !DEMO;
  if (DEMO) drawDemo();
  if (token) {
    try {
      got = await rpc('pb_me', { p_room: room, p_token: token });
      if (!got) localStorage.removeItem(meKey);
    } catch (e) {
      meErr = e;
    }
  }
  if (meErr) {
    showFail(meErr);
    $('room').hidden = true;
    return;
  } // 이미 고른 사람에게 빈 고르기 칸을 보이지 않는다
  me = got;
  // 방장 링크를 다른 브라우저에서 열었을 때: 이미 골랐으면 또 고르게 하지 않는다
  const ownerIn = !!(
    owner &&
    !me &&
    !DEMO &&
    info.status === 'open' &&
    (await rpc('pb_owner_joined', { p_room: room, p_owner: owner }).catch(() => false))
  );
  $('loading').hidden = true;
  const open = info.status === 'open';
  const all = info.invite ? info.count >= 2 && !info.waiting : info.expected && info.count >= info.expected; // 다 모였는지
  $('status').textContent = open
    ? info.invite
      ? info.waiting
        ? waitText(info.waiting)
        : all
          ? `${info.host ? `방장까지 모두 골랐어요(${info.count}명)` : `초대한 사람이 모두 골랐어요(${info.count}명)`}. ${owner ? (me || ownerIn ? '이제 나눌 수 있어요.' : '바로 나눠도 돼요. 나도 선물을 맡으려면 아래에서 먼저 골라 주세요.') : info.host ? '방장이 나누면 결과가 나와요.' : '방장은 아직 안 골랐어요. 방장이 나누면 결과가 나와요.'}`
          : owner
            ? me || ownerIn
              ? '함께 준비할 사람을 초대해 주세요.'
              : info.count ? `${info.count}명이 골랐어요. 내 단서도 고르면 나눌 수 있어요.` : '방을 만들었어요. 내 단서를 고른 다음 초대장을 보내요.'
            : '방장이 사람들을 초대하는 중이에요.'
      : info.expected
        ? `${info.expected}명 중 ${info.count}명이 골랐어요.${info.count >= info.expected ? ' 이제 방장이 나누면 돼요.' : ''}`
        : info.count
          ? `${info.count}명이 골랐어요. 모두 고르면 방장이 나눠요.`
          : '아직 아무도 안 골랐어요.'
    : info.count
      ? `${info.count}명, 겹친 선물 0개`
      : '';
  // 공유 상자: 방장이거나 이미 고른 사람에게만(고르는 중에는 폼이 먼저)
  $('sharebox').hidden = !(open && (owner || (me && !editing && !info.invite)));
  $('invbox').hidden = !info.invite;
  $('linkshare').hidden = !!info.invite;
  $('expectrow').hidden = !!info.invite;
  $('agetip').hidden = info.aud !== 'kid';
  showAge();
  if (owner && info.invite) {
    if (invites) ownSteps(invites); // 고른 직후에 ✓가 늦게 붙지 않게 아는 것부터 그린다
    drawInvites();
  }
  $('ownerbox').hidden = !owner;
  // 방을 막 만든 첫 화면에는 내 이름과 초대만 둔다. 방장 링크 저장은 초대했거나 내가 고른 뒤에 안내한다
  const fresh = open && !me && !info.waiting && !info.count;
  $('ownernew').hidden = !(owner && open && !fresh && q.get('new') === '1' && !localStorage.getItem(`pb_saved_${room}`));
  $('ownrow').hidden = !$('ownernew').hidden; // 저장 안내가 떠 있으면 같은 버튼을 두 번 보이지 않는다
  $('assignwrap').hidden = !open || info.count < 2; // 나눌 수 있을 때만 보인다
  $('donewrap').hidden = open || !owner;
  document.querySelector('#ownmore summary').textContent = open ? '방장 링크 복사, 방 파하기' : '방장 링크 복사';
  $('del').parentElement.hidden = !open; // 나눈 뒤에는 위의 '방 파하기' 하나만
  $('assign').disabled = info.count < 2;
  $('ownerbox').classList.toggle('quiet', fresh);
  $('assignhint').innerHTML =
    open && !fresh && info.count < 2
      ? '두 사람 이상 고르면 맨 위에 “지금 나누기”가 나와요. 혼자 준비한다면 <a href="/solo">혼자 고르기</a>를 쓰세요.'
      : '';
  if (owner && open) {
    $('who').textContent = info.count ? '고른 사람을 불러오는 중…' : '아직 고른 사람이 없어요.';
    $('expected').value = info.expected ?? '';
    // 고르기 칸이 늦게 뜨지 않게 이름은 기다리지 않고 나중에 채운다
    rpc('pb_owner_info', { p_room: room, p_owner: owner })
      .then((names) => {
        $('who').textContent =
          names && names.length ? `고른 사람: ${names.join(', ')} (${names.length}명)` : '아직 고른 사람이 없어요.';
      })
      .catch(() => {
        $('who').textContent = '고른 사람을 못 불러왔어요. 새로고침해 주세요.';
      });
  }
  // 고르는 중이면 공유 상자를 폼 아래로
  // 방장도 아직 안 골랐으면 고르기 칸이 먼저 오게 한다
  const fold = owner && open && !me && !ownerIn && !all; // 다 모였으면 접지 않고 나누기를 맨 위에 둔다
  $('ownerfold').hidden = !fold;
  if (!fold) $('demobar').after($('ownernew'), $('savemsg'));
  if (!owner) $('room').appendChild($('sharebox'));
  else if (!open)
    $('mine').after($('ownerbox')); // 나눈 뒤에는 내 선물이 먼저
  else if (fold) {
    $('demobar').after($('join'), $('ownerfold'));
    $('ownerfold').append($('sharebox'), $('ownernew'), $('savemsg'), $('ownerbox')); // 초대, 링크 저장, 나누기 순서
  } // 방장도 고르기가 맨 앞
  else if (all) {
    $('status').after($('ownerbox'));
    $('sharebox').hidden = !info.invite;
    $('ownerbox').after($('sharebox'));
  } // 다 모였으면 나누기가 맨 앞
  else if (me && !editing && (info.waiting || info.count >= 2))
    $('mine').after($('sharebox'), $('ownerbox')); // 초대를 보낸 뒤에는 내가 고른 것이 먼저
  else $('savemsg').after($('ownerbox'), $('sharebox'));
  if (owner && open) {
    // 초대 목록을 다시 받기 전에도 방장이 할 일은 맨 위에 있어야 한다
    $('status').after($('ownsteps'));
    if (all && !$('assigntop')) ownSteps(invites?.length ? invites.map((v) => ({ ...v, done: true })) : [{ done: true }]);
  }
  if (me) $('mine').after($('donewrap')); // 내 선물이 먼저, 알리기와 파하기는 그다음
  if (me && open && !localStorage.getItem(`pb_kept_${room}`))
    $('mine').before($('keepbox')); // 고른 직후에는 맨 위에서 권한다
  else $('mine').after($('keepbox'));
  $('keepbox').hidden = DEMO || !me || owner || info.status === 'done'; // 나눈 뒤에는 결과 안의 단추 하나만 둔다. // 방장은 방장 링크 하나에 내 기록까지 들어 있다
  $('room').hidden = false;
  // 초대받은 사람만 들어오는 방
  const said = $('status').textContent;
  if (open && info.invite && !me && !owner && localStorage.getItem(invKey)) $('status').textContent = '초대장을 확인하는 중…';
  const inv =
    open && info.invite && !me && !owner && localStorage.getItem(invKey)
      ? await rpc('pb_invite_open', { p_room: room, p_invite: localStorage.getItem(invKey) }).catch(() => null)
      : null;
  $('status').textContent = said;
  if (!DEMO && info.invite && !me && !owner && !localStorage.getItem(invKey)) veil();
  const shut = open && info.invite && !me && !owner && (!inv || inv.used);
  $('uninvited').hidden = !shut;
  if (shut) $('status').textContent = ''; // 못 들어오는 사람에게 "내 차례"라고 하지 않는다
  if (shut) {
    if (!inv) veil();
    $('usedinv').hidden = !inv;
    $('noinv').hidden = !!inv;
    $('join').hidden = true;
    $('mine').hidden = true;
    return;
  }
  if (ownerIn) {
    $('join').hidden = true;
    $('mine').hidden = false;
    $('mine').innerHTML =
      '<h2>방장님은 이미 골랐어요</h2><p>고른 내용과 내 담당은 처음 고른 브라우저나 저장해 둔 “내 기록 링크”에서 볼 수 있어요. 여기서는 초대하기와 나누기만 할 수 있어요.</p>';
  } else if (open && (!me || editing)) showForm();
  else showMine();
  if (focus) $('title').focus();
}

// 닉네임은 아무거나 골라 두고, 바꾸고 싶은 사람만 바꾼다
const NICK_A = ['졸린', '신난', '느긋한', '씩씩한', '반가운', '배고픈', '조용한', '동그란', '포근한', '명랑한', '수줍은', '바쁜'];
const NICK_B = [
  '수달',
  '고래',
  '토끼',
  '다람쥐',
  '펭귄',
  '고양이',
  '강아지',
  '판다',
  '부엉이',
  '거북이',
  '오리',
  '여우',
  '참새',
  '너구리',
  '고슴도치',
  '코알라',
  '햄스터',
  '사슴',
];
const any = (l) => l[Math.floor(Math.random() * l.length)];
let autoNick = '';
function rollNick() {
  const was = $('nick').value;
  do autoNick = `${any(NICK_A)} ${any(NICK_B)}`;
  while (autoNick === was);
  $('nick').value = autoNick;
}
$('reroll').addEventListener('click', () => {
  $('err').textContent = '';
  rollNick();
  saveDraft();
  $('nicksaid').textContent = `새 닉네임: ${autoNick}`;
});
function showForm() {
  $('join').hidden = false;
  $('mine').hidden = true;
  if (me && editing) {
    $('nick').value = me.nickname;
    order = me.ranking.filter((k) => byKey[k]);
    const i = [...document.querySelectorAll('input[name=budget]')].findIndex(
      (r) => Number(r.dataset.lo) === me.lo && (r.dataset.hi === '' ? null : Number(r.dataset.hi)) === me.hi,
    );
    if (i >= 0) document.querySelectorAll('input[name=budget]')[i].checked = true;
    $('cancel').hidden = false;
  } else if (!order.length) loadDraft();
  if (!$('nick').value) rollNick();
  refreshPicks();
  goStep(1, false);
}
// 한 화면에 질문 하나씩
let step = 1,
  warned = '';
function goStep(n, focus = true) {
  step = n;
  $('err').textContent = '';
  document.querySelectorAll('#join [data-step]').forEach((x) => {
    x.hidden = Number(x.dataset.step) !== n;
  });
  document.querySelectorAll('.prog li').forEach((x) => {
    const p = Number(x.dataset.p);
    x.className = p < n ? 'did' : p === n ? 'now' : '';
    if (p === n) x.setAttribute('aria-current', 'step');
    else x.removeAttribute('aria-current');
  });
  $('bar').classList.toggle('still', n < 3);
  if (n === 3 && !$('invname').value) $('ownerfold').open = false; // 단서를 고르는 동안은 초대와 방장 메뉴를 접어 둔다
  if (n === 3) {
    markPicks(); // 앞에서 고른 예산에 맞춰 표시한다
    refreshPicks();
  }
  $('back').hidden = n === 1;
  $('tray').hidden = n !== 3;
  $('order').hidden = n !== 3;
  goLabel();
  if (focus) {
    $('join').scrollIntoView({ block: 'start' });
    (n === 1 ? $('nick') : document.querySelector(`#join [data-step="${n}"] legend`)).focus({ preventScroll: true });
    spy(); // 스크롤이 없어도 첫 탭을 켠다
  }
}

// 네이버 쇼핑 검색을 내 예산 상한까지로 열어 준다(하한을 걸면 싼 제품이 통째로 빠져 빈 화면이 나온다)
function shopUrl(name, word, cap) {
  const last = (word || '').split(' ').pop();
  const p = new URLSearchParams({ query: word && !name.includes(last) ? `${name} ${word}` : name });
  if (cap) p.set('maxPrice', me.hi);
  return `https://search.shopping.naver.com/search/all?${p}`;
}
function won(v) {
  return v >= 10000 ? `${v / 10000}만` : `${v}`;
}
const nOf = (n) => ['', '한 명', '두 명', '세 명', '네 명', '다섯 명', '여섯 명'][n] || `${n}명`;
// "아기 국민 장난감"을 물은 답이라 누워 지내는 아기용이 섞여 있다. 걷기 시작한 아이에게는 그렇다고 알린다
const forBaby = (k, name) => (k === 'k-all' && /모빌|체육관|점퍼$/.test(name) ? ' <small>(더 어린 아기용)</small>' : '');
const list = (g, bs, cls) =>
  `<ul class="blist ${cls}">${bs
    .map(
      (
        b,
      ) => `<li><span class="bn">${esc(b.name)}${forBaby(g.key, b.name)}</span><span class="bc"><span class="nw">${g.tries}번 중 ${b.hits}번</span>, <span class="nw">AI ${b.n}곳</span></span>
      <span class="lk"><a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}">GenRank.com 기록</a>${priceLink(b.name, g)}</span></li>`,
    )
    .join('')}</ul>`;
// 1위만 보고 끝내지 않으려는 사람에게 다섯째까지 편다. 횟수가 같으면 같은 순위(solo.ts의 topFive와 같다)
function topFive(g) {
  if (g.five.length < 2) return '';
  let n = 0;
  const rows = list(g, g.five, '').replace(/<span class="bn">/g, (t) => {
    const b = g.five[n++];
    return `${t}<span class=\"rk\">${g.five.filter((x) => x.hits > b.hits).length + 1}위</span>`;
  });
  return `<details class="fd top5"><summary>${g.five.length}위까지 보기</summary>${lowOf(g) ? '<p class="small">내 예산보다 비싼 이름도 들어 있어요.</p>' : ''}${rows}</details>`;
}
function askBlock(g) {
  // 살 것 상자에 이미 나온 이름은 되풀이하지 않는다
  const up = [...fitLow(g).picks, ...nextNames(fitLow(g))],
    fresh = (l) => l.filter((b) => !up.includes(b.name)),
    first = fresh(g.brands.slice(0, g.nt)),
    rare = fresh(g.rare);
  return `<section class="ask"><p class="small muted">AI 6곳에 물은 질문(${measured(g.from, g.to)})</p><h3>“${esc(g.question)}”</h3><p class="cl">${lowOf(g) ? `내 예산에서는 ${esc(lowOf(g).picks[0])}, ${g.tries}번 중 ${lowOf(g).hits}번으로 1위예요. ${lowOf(g).clear}` : g.clear}</p>
    ${first.length ? list(g, first, 'first') : ''}
    ${g.nt > 1 ? `<p class="muted small">${g.nt}개가 ${g.brands[0].hits}번씩 나와 공동 1위예요.</p>` : ''}
    ${rare.length ? `<details class="fd"><summary>덜 흔한 이름 ${rare.length}개 보기</summary><p class="muted small">AI 두 곳 이상에서 나왔지만 ${g.tries}번 중 4~8번뿐인 이름이에요.</p>${list(g, rare, '')}</details>` : ''}
    <p class="small"><a href="/c/${g.cat}/q/${g.q}">AI별 답 보기</a> · <a href="https://www.genrank.com/ko-kr/c/${g.cat}">GenRank.com 순위</a></p></section>`;
}
// 맡은 선물을 사는 대신 만들거나 주문하는 길. 맡은 선물과 이어지는 것만 보여 줘 남의 선물과 덜 겹친다
function madeBlock(g) {
  const left = info.day
    ? Math.max(0, Math.round((Date.parse(info.day) - Date.parse(new Date().toLocaleDateString('sv'))) / 864e5))
    : null;
  return madeHtml(
    madeFor({ aud: g.key[0] === 'f' ? 'friend' : g.key[0] === 'k' ? 'kid' : 'parents', clues: [g.key], left, only: true }),
    MADE_AI,
    left,
  );
}
function cardBlock(g) {
  return `    <details class="fd"><summary>함께 넣을 것, 카드 문구</summary><div class="touch ${gOf(g.key)}"><div><strong>함께 넣으면 좋은 것</strong>${esc(g.add)}</div><div><strong>카드 문구</strong><span id="cardline">“${esc(cardOf(g))}”</span></div></div></details>`;
}
// 먼저 누른 단서가 밀린 까닭 가운데 내 예산과 날, 나이대만으로 알 수 있는 것. 막대 옆의 말과 같은 순서로 본다
function lateWhy(k) {
  const light = (x) => byKey[x].max <= me.lo;
  if (light(k)) return light(me.pick) ? '' : '내 예산보다 싸서';
  if (farAge(k)) return farAge(me.pick) ? '' : '아이 나이대와 멀어서';
  if (older(k)) return ageRank(me.pick) ? '' : '조금 큰 아이용이라';
  if (fitOf(k) > 0) return fitOf(me.pick) > 0 ? '' : '철이 지나서';
  return homely(k) && !homely(me.pick) ? '이날 선물보다는 생활용품에 가까워서' : '';
}
// 나이대 때문에 누른 순서를 옮겼으면 몇 번째로 눌렀는지 말하지 않는다
const moved = () => me.ranking.some((k) => byKey[k] && ageRank(k));
// 예산을 넘는 선물에는 예산에 맞는 이름이 없으므로, 거르지 않은 1위 횟수를 쓴다
const tooDear = (k) => !!me.hi && byKey[k].min >= me.hi;
const rowHits = (k) => (tooDear(k) ? byKey[k].brands[0].hits : topHits(byKey[k]));
// 맡은 선물의 AI 답이 갈렸는데 내가 누른 것 중 훨씬 더 모인 것이 있으면 숨기지 않고 알린다. 왜 그것이 아닌지는 내 예산에서 온 것만 적는다
function clearOther(cheap = false) {
  const g = byKey[me.pick];
  if (topHits(g) >= 12) return '';
  const k = me.ranking

    .filter((x) => byKey[x] && x !== me.pick && !(cheap && tooDear(x)) && topHits(byKey[x]) >= Math.max(12, topHits(g) + 6))
    .sort((a, b) => topHits(byKey[b]) - topHits(byKey[a]))[0];
  if (!k) return '';
  const why =
    me.hi && byKey[k].min >= me.hi ? ' 그런데 내 예산보다 비싸요.' : byKey[k].max <= me.lo ? ' 그런데 내 예산보다 싸요.' : '';
  const top = (x) => `${lowOf(byKey[x]) && !tooDear(x) ? '예산에 맞는 ' : ''}1위 24번 중 ${rowHits(x)}번`;
  return ` AI가 같은 답을 더 많이 한 단서는 ${esc(josa(labelOf(k), '이에요', '예요'))}(${top(k)}, 이 선물은 ${top(me.pick)}).${why}`;
}
// 까닭이 한 단서와만 견주고 끝나면, 맨 먼저 누른 것이 빠진 까닭과 AI 답이 더 모인 단서를 덧붙인다. 모두 내 예산과 날, 내 단서에서만 나온 말이다
function alsoWhy(rank, said) {
  if (rank < 1) return '';
  const first = me.ranking.find((k) => byKey[k]),
    late =
      first &&
      first !== me.pick &&
      !said.includes(esc(textOf(first))) &&
      !said.includes(esc(labelOf(first))) &&
      !said.includes('예산보다 비싸')
        ? tooDear(first)
          ? '내 예산보다 비싸서'
          : lateWhy(first) || (said.includes('먼저 고른 단서') ? '' : '다른 사람 것까지 맞추느라')
        : '',
    other = clearOther(true); // 비싸서 빠진 것은 앞 문장에서 말했으니 되풀이하지 않는다
  // 먼저 누른 가벼운 선물이 여럿 밀렸으면 그 까닭을 접힌 칸 밖에서도 말한다
  const small = me.ranking
      .slice(0, rank)
      .filter(
        (k) => byKey[k] && k !== first && byKey[k].max <= me.lo && byKey[me.pick].max > me.lo && !said.includes(esc(textOf(k))),
      ),
    // 답이 갈려 뒤로 밀린 단서는 아무도 안 맡을 수 있다. 남이 맡았다고 여기지 않게 한다
    split = me.ranking.slice(0, rank).find((k) => byKey[k] && !tooDear(k) && rowHits(k) < 8);
  // 이 선물보다 AI 답이 더 모였는데도 밀린 앞 단서. 남의 담당은 말하지 않고 한꺼번에 나눈 탓이라고만 한다
  const fuller = other
    ? undefined
    : me.ranking
        .slice(0, rank)
        .find(
          (k) =>
            byKey[k] &&
            k !== first &&
            !tooDear(k) &&
            !lateWhy(k) &&
            topHits(byKey[k]) >= topHits(byKey[me.pick]) &&
            !said.includes(esc(textOf(k))),
        );
  const more =
    (fuller
      ? ` “${esc(textOf(fuller))}”도 AI가 같은 답을 ${topHits(byKey[fuller]) > topHits(byKey[me.pick]) ? '더' : '그만큼'} 많이 했지만(1위 24번 중 ${rowHits(fuller)}번), 다른 사람 것까지 맞추느라 밀렸어요.`
      : '') +
    (small.length ? ` ${small.map((k) => `“${esc(textOf(k))}”`).join(', ')} 단서는 내 예산보다 싼 선물이에요.` : '') +
    (split
      ? said.includes(esc(labelOf(split)))
        ? ' AI마다 답이 다른 단서는 아무도 안 맡을 수 있어요.' // 앞 문장에서 횟수를 이미 말했다
        : ` “${esc(textOf(split))}”는 AI마다 답이 달라서(1위 24번 중 ${rowHits(split)}번) 순서가 밀렸어요. 이런 단서는 아무도 안 맡을 수 있어요.`
      : '');
  return `${late ? ` ${moved() ? '함께' : '가장 먼저'} 고른 “${esc(textOf(first))}”는 ${late} 밀렸어요.` : ''}${other}${more}`;
}
// 왜 이 단서를 맡았는지: 서버가 나눌 때 쓴 점수(supabase/migrations의 마지막 pb_assign)와 똑같이 셈해, 실제로 가장 크게 작용한 까닭만 적는다
function whyText(rank, n, cnt, lost, same) {
  const g = byKey[me.pick],
    dear = (k) => me.hi && byKey[k].min >= me.hi,
    light = (k) => byKey[k].max <= me.lo;
  const mine = me.ranking.filter((k) => byKey[k]),
    free = mine.filter((k) => !dear(k));
  const q = (k) => `“${esc(textOf(k))}”`;
  if (!mine.length)
    return `단서를 안 골라서, ${me.hi ? '내 예산에서 ' : ''}다른 사람이 고른 단서 중 하나를 맡았어요. 겹치는 사람은 없어요.`;
  if (rank < 0) {
    // AI 답이 없었다면 내 단서를 맡았을 사람: 겹침 탓이 아니라 AI 답 때문이라고 바로 적는다
    if (me.plain && me.plain !== me.pick && mine.includes(me.plain))
      return `<span class="aibadge">AI 답으로 바뀌었어요</span> AI 답을 빼고 나누면 내가 고른 ${q(me.plain)}를 맡아요. AI 답을 넣어 나누니 다른 사람이 고른 이 단서로 바뀌었어요.${topHits(g) > topHits(byKey[me.plain]) ? ` AI 답 1위도 ${esc(josa(labelOf(me.plain), '은', '는'))} ${topHits(byKey[me.plain])}번, ${esc(josa(g.label, '은', '는'))} ${topHits(g)}번이에요.` : ''}`;
    if (mine.every(dear)) return '내가 고른 단서는 모두 예산보다 비싸요. 다른 사람이 고른 단서 중 예산에 맞는 걸 맡았어요.';
    if (lost)
      return mine.some((k) => dear(k) || light(k))
        ? '내가 고른 단서는 겹치거나 예산에 안 맞아서, 다른 사람이 고른 단서를 맡았어요.'
        : '내가 고른 단서는 겹치거나 비슷한 선물이 생겨서, 다른 사람이 고른 단서를 맡았어요.';
    if (free.every(light)) return '내가 고른 단서는 모두 예산보다 싸요. 다른 사람이 고른 단서 중 예산에 맞는 걸 맡았어요.';
    if (free.every((k) => fitOf(k) > 0)) return `내가 고른 단서는 ${month()}월에 철이 지나서, 다른 사람이 고른 단서를 맡았어요.`;
    const costly = mine.filter(dear).length;
    if (lost === null && costly)
      return `내가 고른 ${mine.length}개 중 ${costly}개는 예산보다 비싸고, 나머지는 겹치거나 비슷한 선물이 생겨요. 그래서 다른 사람이 고른 단서를 맡았어요.`;
    if (lost === null)
      return '내가 고른 단서는 겹치거나 비슷한 선물이 생겨서, 다른 사람이 고른 단서 중 예산과 AI 답이 맞는 걸 맡았어요.';
    if (n > Math.max(...free.map((k) => cnt[k] || 0))) return '내가 고른 것보다 더 많은 사람이 고른 단서라서 맡았어요.';
    return '예산과 AI 답을 따져 보니, 다른 사람이 고른 이 단서가 더 맞았어요.';
  }
  const turned = me.plain && me.plain !== me.pick;
  if (rank === 0)
    return `${moved() ? '내가 고른 단서예요.' : '내가 가장 먼저 고른 단서예요.'}${turned ? ' AI 답 때문에 다른 사람의 담당이 바뀌어서 내가 맡게 됐어요.' : clearOther()}`;
  // 무엇이 누구에게 갔는지는 서로 비밀이라, 겹쳐서 빠졌다는 것까지만 말한다
  if (lost) return '내가 고른 단서예요. 먼저 고른 단서가 있었지만, 선물이 겹치지 않게 나누느라 이걸 맡았어요.';
  // AI 답이 밀어낸 것이 있으면 그것과, 아니면 맨 먼저 누른 것과 견준다
  const over = free.find((k) => mine.indexOf(k) < rank && turned && k === me.plain) ?? free.find((k) => mine.indexOf(k) < rank);
  if (!over) return '내가 고른 단서예요. 그 앞의 단서는 내 예산보다 비싸요.';
  // 셋 이하인 방에서는 남이 무엇을 눌렀는지 짐작되는 말은 빼고, 내 예산에서 온 까닭만 짚는다
  const late = lateWhy(over);
  const own = late ? ` 먼저 고른 단서 ${q(over)}는 ${late} 밀렸어요.` : '';
  const hit = (x) => `${lowOf(x) ? `예산에 맞는 1위 ${esc(lowOf(x).picks[0])}` : esc(x.lead)}, 24번 중 ${topHits(x)}번`;
  // 내가 누른 두 단서끼리만 견주므로 남이 무엇을 눌렀는지는 드러나지 않는다
  // AI 답이 없었다면 맡았을 것과만 견준다. 다른 단서와 견주면 아래 '온 길'의 말과 어긋난다
  const was = turned && mine.includes(me.plain) ? me.plain : null;
  const clearer =
    was && !own && topHits(g) > topHits(byKey[was])
      ? ` ${lowOf(g) || lowOf(byKey[was]) ? '내 예산에 맞는 ' : ''}AI가 같은 답을 ${esc(josa(g.label, '은', '는'))} 24번 중 ${topHits(g)}번, ${esc(josa(labelOf(was), '은', '는'))} ${topHits(byKey[was])}번 했어요.`
      : '';
  if (lost === null)
    return `${turned ? '<span class="aibadge">AI 답으로 바뀌었어요</span> ' : ''}${moved() ? '내가 고른 단서예요.' : `내가 ${['첫', '두', '세', '네', '다섯'][rank]} 번째로 고른 단서예요.`}${own || clearer || ` 모두의 예산과 고른 순서${same ? '' : ', AI 답'}에 맞추느라 먼저 고른 단서는 밀렸어요. 다른 사람의 담당은 알려 주지 않아요.`}`;
  const by = {
    votes: n - (cnt[over] || 0),
    ai: (fitLow(g).ai - fitLow(byKey[over]).ai) / 4,
    budget: (light(over) ? 2 : 0) - (light(me.pick) ? 2 : 0),
    time: fitOf(over) - fitOf(me.pick),
  };
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0][0];
  if (top === 'budget') return `내가 고른 단서예요. 먼저 고른 단서 ${q(over)}는 내 예산보다 싼 선물이에요.`;
  if (top === 'time')
    return `내가 고른 단서예요. 먼저 고른 ${q(over)}보다 ${occOf() ? `${occOf().name}${month() ? `(${month()}월)` : ''}` : `${month()}월`}에 더 잘 맞아요.`;
  if (top === 'votes') return `내가 고른 단서예요. 먼저 고른 ${q(over)}보다 더 많은 사람이 골랐어요.`;
  if (me.plain && me.plain === me.pick)
    return `내가 고른 단서예요. 먼저 고른 단서는 ${q(over)}인데, 여러 사람이 고른 수와 AI 답을 따져 이걸로 정했어요.`;
  return `<span class="aibadge">AI 답으로 정했어요</span> 먼저 고른 단서는 ${q(over)}인데, AI 답 1위가 ${esc(josa(labelOf(over), '은', '는'))} ${hit(byKey[over])}, ${esc(josa(g.label, '은', '는'))} ${hit(g)}이라서 이걸로 정했어요.`;
}
// AI 점수만 빼고 서버가 한 번 더 나눠 본 결과와 견준다(그 전에 나눈 방에는 기록이 없어 아무것도 안 적는다)
// 누른 단서마다 1위와 AI 답이 모인 정도, 그 단서가 어떻게 됐는지를 한 줄에 모은다.
// 모두 내 것끼리만 견준 말이라 남이 무엇을 눌렀고 맡았는지는 드러나지 않는다
function noteOf(k, mine) {
  const x = byKey[k];
  if (k === me.pick) return '내 담당';
  if (k === me.given) return '이미 있대요';
  if (k === me.plain) return 'AI 답을 빼면 이것';
  if (tooDear(k)) return '예산보다 비싸요';
  if (x.max <= me.lo) return '예산보다 싸요';
  if (farAge(k)) return '나이대가 멀어요';
  if (older(k)) return '조금 큰 아이용이에요';
  if (fitOf(k) > 0) return '철이 지났어요';
  if (homely(k)) return '이날 선물보다는 생활용품 같아요';
  // 닮은 선물이나 남의 몫 때문일 수도 있어 까닭을 지어내지 않는다
  return mine.includes(me.pick) && mine.indexOf(k) > mine.indexOf(me.pick) ? '나중에 고른 단서' : '이번엔 밀렸어요';
}
// 숫자가 어디서 왔는지. 누른 단서를 견주는 칸 아래에 함께 둔다
const numText = (g) =>
  `<p class="small muted">AI 6곳은 ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI탭이에요. 한 곳에 매주 한 번씩 4주, 모두 24번 물은 GenRank.com 기록${g ? `(${g.from} 주부터 ${g.to} 주까지)` : ''}이에요. 두 곳 이상에서 나온 이름만 많이 나온 순으로 적었어요. "AI별 1위"는 한 AI가 네 번 중 두 번 이상 답한 이름이고, 횟수가 같으면 전체에서 더 많이 나온 이름이에요.</p><p class="small muted">나눌 때는 ${info.aud === 'kid' ? '인형 둘, 옷 둘' : info.aud === 'friend' ? '냄비와 프라이팬' : '마사지기 둘, 이불 둘'}처럼 비슷한 선물도 한 방에서 되도록 피해요.</p>`;
function pathBox(g) {
  const mine = me.ranking.filter((k) => byKey[k]),
    rows = mine.includes(me.pick) ? mine : [...mine, me.pick];
  return `<section class="path"><p class="role">${aiRole()}</p>${plainText()}<details class="fd"><summary>고른 단서별 AI 답과 숫자 설명</summary><p id="effline"></p><p id="gap"></p><p class="mbt">${rows.length > 1 ? '고른 단서별 AI 답' : '내 선물의 AI 답'}<small>1위가 24번 중 나온 횟수</small></p><div class="mb" role="list">${rows
    .map((k) => {
      const x = byKey[k],
        l = !tooDear(k) && lowOf(x),
        top = l ? { name: l.picks[0], hits: l.hits } : x.brands[0];
      return `<div class="mr${k === me.pick ? ' mine' : ''}" role="listitem"><span><b>${esc(labelOf(k))}</b></span><i aria-hidden="true"><b style="width:${Math.round((top.hits / x.tries) * 100)}%"></b></i><span class="mn">${top.hits}번</span><small>${noteOf(k, mine)}, <a href="/c/${x.cat}/q/${x.q}">${l ? '예산에 맞는 ' : x.nt > 1 ? '공동 ' : ''}1위 ${esc(top.name)}</a></small></div>`;
    })
    .join(
      '',
    )}</div><p class="role" id="didrow">${aiDid()}</p><p class="mbt">숫자는 어디서 왔나요?</p>${numText(g)}</details></section>`;
}
// 방장이 정한 나이대와 먼 선물이면 사기 전에 확인하게 한다
function ageText() {
  const a = ageOf(),
    i = GROUPS.indexOf(byKey[me.pick].group),
    gap = a ? Math.abs(i - a) : 0,
    who = i > a ? '큰' : '어린';
  if (gap >= 2) return `<p><b>“${GROUPS[a]}”보다 ${who} 아이에게 맞는 선물이에요.</b> 권장 나이를 먼저 확인해 주세요.</p>`;
  return gap
    ? `<p>${who === '큰' ? '<b>' : ''}“${GROUPS[a]}”보다 조금 ${who} 아이에게 맞는 선물이에요.${who === '큰' ? '</b> 작은 부품이 없는지, 권장 나이가 맞는지 먼저 확인해 주세요.' : ' 권장 나이를 확인해 주세요.'}</p>`
    : '';
}
// 사흘 안에 줘야 하면 배송부터 살피게 한다
function soonText() {
  const t = new Date(),
    left = info.day ? Math.round((Date.parse(info.day) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5) : 99;
  return left >= 0 && left <= 3 && !me.bought
    ? `<p class="small"><b>${left > 1 ? `${left}일 남았어요.` : left ? '내일이에요.' : '오늘이에요.'}</b> 배송이 늦을 수 있으니 가까운 매장부터 확인하세요.</p>`
    : '';
}
// 예산이 낮으면 명품을 뺀 이름을 권한다
// 1위가 나온 횟수. 예산 때문에 뺀 이름이 1위였으면 실제로 권한 이름의 횟수를 쓴다
const topHits = (g) => {
  const f = fitLow(g);
  return lowOf(g)?.hits ?? f.brands[0].hits;
};
const lowOf = (g) => (g && g.low && me.hi ? g.low.find((l) => me.hi <= l.under) : undefined);
const fitLow = (g) => {
  const l = lowOf(g);
  return l ? { ...g, picks: l.picks, duel: l.html, nextb: l.next, ai: l.ai, split: l.split, solo: l.solo } : g;
};
// 선물이 바뀌었든 아니든, AI 답이 내게 해 준 일을 한 줄로 늘 보여 준다
function aiDid() {
  const g = fitLow(byKey[me.pick]),
    hits = (k) => topHits(byKey[k]),
    mine = me.ranking.filter((k) => byKey[k] && !(me.hi && byKey[k].min >= me.hi) && byKey[k].max > me.lo);
  const same = !me.plain || me.plain === me.pick;
  const best = same && mine.length > 1 && mine.includes(me.pick) && mine.every((k) => k === me.pick || hits(k) < hits(me.pick));
  const named =
    topHits(byKey[me.pick]) < 8
      ? `${lowOf(byKey[me.pick]) ? '내 예산에서는' : '이 선물은'} AI마다 답이 달라서 많이 나온 이름 ${g.picks.length}개를 적었어요.`
      : `AI 6곳에서 나온 이름 ${g.named}가지 중 ${g.picks.length}개를 골랐어요.`;
  return `${best ? `${mine.length < me.ranking.length ? '예산에 맞는' : '고른'} 단서 ${mine.length}개 중 AI가 같은 답을 가장 많이 한 선물이에요. ` : ''}${named}`;
}
// AI 한 곳에만 물었을 때와 견준다. 여섯 곳을 모은 까닭이 여기서 드러나므로 접지 않는다
function aloneText() {
  const g = fitLow(byKey[me.pick]);
  return g.solo?.other > 1
    ? `<p class="small">AI 한 곳에만 물었다면 여섯 곳 중 ${g.solo.other}곳은 다른 이름을 먼저 답했을 거예요${g.solo.other <= 3 && g.solo.who ? `(${g.solo.who.map((w) => esc(w) + forBaby(me.pick, w)).join(', ')})` : ''}.</p>`
    : '';
}
// 다른 사람의 담당이 바뀌면서 나까지 바뀐 경우: 맡은 쪽 답이 덜 모였어도 틀린 게 아니라고 알려 준다
function aiRole() {
  const p = me.plain && me.plain !== me.pick && byKey[me.plain];
  return p && me.ranking.includes(me.pick) && topHits(p) >= topHits(byKey[me.pick])
    ? `AI 답 때문에 다른 사람의 담당이 바뀌면서 나도 ${esc(labelOf(me.plain))} 대신 이걸 맡았어요.`
    : '';
}
const cardOf = (g) => cardFor(g.card, info.occ);
function plainText() {
  if (!me.plain || me.plain === me.pick || me.ranking.includes(me.plain)) return ''; // 그대로면 '어떻게 나눴는지'에만 적는다
  return `<p class="plain"><span>AI 답을 빼면</span> <s>${esc(labelOf(me.plain))}</s> <span>AI 답을 넣으면</span> <strong>${esc(labelOf(me.pick))}</strong></p>`;
}
// 담당이 그대로인 방에서도, 내가 누른 단서끼리는 답이 얼마나 모이고 갈렸는지 한 줄로 보여 준다
function gapLine() {
  const mine = (me?.ranking ?? []).filter((k) => byKey[k]).sort((a, b) => rowHits(b) - rowHits(a));
  if (mine.length < 2 || rowHits(mine[0]) - rowHits(mine.at(-1)) < 4) return '';
  return `내가 고른 단서 중 AI가 같은 답을 가장 많이 한 건 ${labelOf(mine[0])}${tooDear(mine[0]) ? '(내 예산보다 비싸요)' : ''}, 가장 적게 한 건 ${josa(labelOf(mine.at(-1)), '이에요', '예요')}.`;
}
// 까닭 문장이 이미 AI 답을 견줬으면 같은 말을 되풀이하지 않는다. 까닭과 이 줄은 따로 도착하므로 둘 다 그린 뒤에 맞춘다
function showGap() {
  if ($('gap'))
    $('gap').textContent = /AI 답 1위|AI가 같은 답을|AI마다 답이 달라/.test(
      `${$('why')?.textContent} ${$('effline')?.textContent}`,
    )
      ? ''
      : gapLine();
}
// 함께 보는 것은 이름과 "샀어요"까지. 남의 선물은 서버가 아예 주지 않는다
const getMates = () =>
  rpc('pb_mates', { p_room: room, p_token: DEMO ? 'demo' : localStorage.getItem(me ? meKey : ownKey) }).catch(() => null);
// 이 방에서 일어난 일을 그림으로: 첫 단서대로 샀다면 포개졌을 꾸러미가, 나눈 뒤 한 사람에 하나씩이 됐다. 내 것만 그림이 보인다
function scene(mates, spare) {
  const wrap = '<img src="/gifts/gift.webp" width="320" height="320" alt="" />',
    heap = mates.length > 3 ? spare + 1 : 2, // 셋 이하면 몇 개가 겹쳤는지 밝히지 않는다
    nb = mates.filter((m) => m.bought).length,
    trio = byKey[me.pick]?.trio;
  return `<section class="scene" aria-label="이 방의 선물 나누기 결과">${spare ? `<div class="was"><div class="heap" aria-hidden="true">${wrap.repeat(heap)}</div><p>각자 처음 고른 대로 샀다면<br /><b>${mates.length > 3 ? `선물 ${spare}개가` : '선물이'} 겹쳤을 거예요</b></p></div>` : ''}
    <p class="now">나눈 뒤 겹친 선물 0개</p>
    ${trio?.p >= 10 ? `<p class="small">세 사람이 서로 다른 AI에게 ${esc(josa(byKey[me.pick].label, '을', '를'))} 물으면 모두 ${esc(josa(trio.name, '이라는', '라는'))} 답을 볼 가능성은 ${trio.p}%로 어림돼요.</p>` : ''}
    <ul class="mates">${mates
      .map((m, i) => {
        const mine = m.nickname === me.nickname;
        return `<li class="g${i % 4}">${mine && byKey[me.pick] ? byKey[me.pick].img : wrap}<strong>${esc(m.nickname)}</strong><span>${m.bought ? '✓ 샀어요' : '준비 중'}${mine ? '(나)' : ''}</span></li>`;
      })
      .join('')}</ul>
    <p class="small muted">${mates.length}명 중 ${nb}명이 샀어요</p></section>`;
}
// 누가 골랐는지 없는 요약. 둘인 방은 둘 다 동의해야 서버가 준다
function sumBox({ sum, shared, mates }) {
  // 셋 이상인 방에서 둘만 예산을 정했으면 평균에서 내 것을 빼 상대의 예산을 알 수 있으므로 적지 않는다
  if (sum && mates?.length > 2 && mates.length - (sum.unset ?? 0) < 3) sum = { ...sum, avg: null, mid: null };
  const ask = typeof shared === 'boolean',
    btn = (t, on) => `<button type="button" id="share2" data-on="${on}">${t}</button>`;
  if (sum)
    return `<section class="sum"><h3>모두의 답 모아 보기</h3><p class="small muted">누가 골랐는지는 안 나와요. 예산은 고른 범위의 가운데 값으로 계산했어요.</p>
      ${sumHtml(sum, (k) => byKey[k] && { label: esc(labelOf(k)), img: byKey[k].img })}
      ${ask ? `<p class="small muted">둘 다 동의해서 보여요. 취소하면 둘 다 볼 수 없어요.</p>${btn('동의 취소', false)}` : ''}</section>`;
  if (!ask) return '';
  return `<section class="sum"><h3>둘의 답 모아 보기</h3><p>예산 평균과 중간값, 둘이 고른 선물을 볼 수 있어요. 두 명이라 상대의 예산과 고른 선물을 서로 알게 돼요. 둘 다 동의할 때만 보여요.</p>
    ${shared ? `<p role="status"><strong>동의했어요.</strong> 상대도 동의하면 여기에 나와요.</p>${btn('동의 취소', false)}` : btn('요약 보기에 동의', true)}</section>`;
}
async function setShared(e) {
  const b = e.currentTarget;
  b.disabled = true;
  const ok = await rpc('pb_set_shared', {
    p_room: room,
    p_token: localStorage.getItem(meKey),
    p_b: b.dataset.on === 'true',
  }).catch(() => null);
  if (ok) {
    const o = await getMates();
    if (o?.mates && $('sumbox')) {
      drawSum(o);
      $('share2')?.focus();
      return;
    }
  }
  b.disabled = false;
  alert('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
}
function drawSum(o) {
  $('sumbox').innerHTML = sumBox(o);
  $('share2')?.addEventListener('click', setShared);
}
async function family() {
  const o = await getMates();
  if (!o || !o.mates) return '';
  const { mates, effect, spare } = o,
    nb = mates.filter((m) => m.bought).length;
  if ($('saved')) $('saved').innerHTML = scene(mates, spare);
  if ($('sumbox')) drawSum(o);
  if ($('effline'))
    $('effline').textContent =
      (effect && me?.given ? '처음 나눌 때 기준이에요. ' : '') +
      (effect && me && me.plain === me.pick ? '내 담당은 AI 답을 빼도 같아요. ' : '') +
      (effect
        ? mates.length > 3
          ? `AI 답을 빼고 다시 나눠 보니 ${mates.length}명 중 ${effect}명의 선물이 달랐어요.`
          : `AI 답을 빼고 다시 나눠 보니 담당이 달라지는 사람이 있었어요.${me && me.plain ? '' : ' 누구인지는 알려 주지 않아요.'}`
        : effect === 0
          ? `${me && byKey[me.pick] ? aiDid() : '무엇을 살지는 AI 답으로 골랐어요.'} ${me?.given ? '처음 나눌 때 ' : ''}누가 맡을지는 AI 답을 빼도 같았어요.`
          : '');
  if ($('didrow')) $('didrow').hidden = effect === 0; // 위에서 이미 말했다
  if (!(effect && mates.length > 3)) showGap();
  return `<div class="sendbox"><div><p class="aidid">누가 무엇을 맡았는지는 <strong>본인에게만</strong> 보여 줘요. 방장에게도 안 보여요.</p>
    ${nb === mates.length ? '<p class="small">모두 샀어요. 방장은 이제 방을 파해도 돼요.</p>' : ''}
    <button type="button" class="primary" id="famimg">결과 그림 보내기</button> <p class="small muted">그림에 선물 이름은 없어요.</p></div><img id="fampre" class="fampre" alt="보낼 그림 미리보기. 이름과 준비 상태만 있고 선물 이름은 없어요" hidden /></div>`;
}
async function famBlob() {
  const o = await getMates();
  if (!o || !o.mates) return null;
  return drawResult({
    head: !o.spare
      ? `선물 ${o.mates.length}개, 안 겹쳐요`
      : o.mates.length > 3
        ? `겹칠 선물 ${o.spare}개를 0개로`
        : '겹치는 선물 없이 나눴어요',
    sub: `${info.title}, 각자 하나씩 맡았어요`,
    note: !o.effect ? '' : o.mates.length > 3 ? `AI 답을 넣어 ${o.effect}명의 선물이 바뀌었어요` : 'AI 답을 넣어 나눴어요',
    rows: o.mates.map((m) => ({ name: m.nickname, state: m.bought ? '✓ 샀어요' : '준비 중' })),
    img: '/gifts/gift.webp',
    site: `pickbox · ${location.host}`,
  });
}
async function sendFamImage() {
  const blob = await famBlob();
  if (!blob) return;
  const file = new File([blob], 'pickbox-result.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${info.title}, 안 겹치게 나눴어요. 각자 링크에서 자기 선물을 확인하세요.` });
      return;
    } catch {
      return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pickbox-result.png';
  a.click();
  const btn = $('famimg');
  if (btn) {
    btn.textContent = '그림을 저장했어요. 다시 저장하기';
  }
}
// 예산 때문에 뺀 이름에는 예산 상한을 걸지 않고, 비싼 편이라고 적는다. 글과 링크가 늘 같은 조건을 따르게 여기서만 만든다
const priceLink = (n, g) => {
  const out = !!lowOf(g)?.out.includes(n),
    cap = !!me.hi && !out;
  return `<a href="${shopUrl(n, g.shop, cap)}" target="_blank" rel="noopener">${out ? '예산보다 비싼 편' : cap ? `${won(me.hi)}원까지 가격 보기` : '가격 보기'}</a>`;
};
// 1위 이름 하나만 권하는데 예산이 빠듯하면, 많이 나온 다음 답 둘을 바로 옆에 둔다(제품별 가격은 GenRank에 없어 쇼핑 검색으로 확인하게 한다)
// 예산을 넘을 수 있을 때 그다음으로 볼 이름
const nextOf = (g) =>
  me.hi && g.max > me.hi && (g.nextb || g.picks.length === 1)
    ? (g.nextb ?? g.brands).filter((b) => !g.picks.includes(b.name)).slice(0, 2)
    : [];
const nextNames = (g) => nextOf(g).map((b) => b.name);
// 홍삼처럼 흔한 선물을 맡았으면 덜 흔한 이름을 접지 않고 알려 준다
const rareTip = (g) => {
  const l = COMMON.includes(me.pick) ? g.rare.filter((b) => !g.picks.includes(b.name)).slice(0, 2) : [];
  return l.length
    ? `<p class="small">덜 흔한 이름: ${l.map((b) => `<a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}">${esc(b.name)}</a>(24번 중 ${b.hits}번)`).join(', ')}</p>`
    : '';
};
const nextBuy = (g) => {
  const more = nextOf(g);
  const top = Math.min(...g.picks.map((n) => g.brands.concat(g.rare).find((b) => b.name === n)?.hits ?? 99)),
    part = (list, title) =>
      list.length
        ? `<p class="small"><b>${title}</b></p>${list.map((b) => `<p><a class="nm" href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}">${esc(b.name)}</a> <span class="small muted">${g.tries}번 중 ${b.hits}번</span> ${priceLink(b.name, g).replace('<a ', '<a class="pl" ')}</p>`).join('')}`
        : '';
  return more.length
    ? `<div class="nextbuy">${part(
        more.filter((b) => b.hits >= top),
        '똑같이 많이 나온 이름',
      )}${part(
        more.filter((b) => b.hits < top),
        '그다음으로 많이 나온 이름',
      )}</div>`
    : '';
};
// 받을 사람이 이미 가진 선물이면 겹치지 않는 다른 선물로 바꾼다. 몇 번 남았는지는 서버가 센다
const swapBox = () =>
  me.left > 0 && !DEMO
    ? `<p class="small" id="swapbox"${me.bought ? ' hidden' : ''}>받을 분이 이미 갖고 있다면 <button type="button" class="linkish" id="swap">이미 있대요, 바꾸기</button> <span id="swapmsg" role="status"></span></p>`
    : '';
async function swapGift() {
  const old = labelOf(me.pick),
    b = $('swap');
  if (
    !confirm(
      `${josa(old, '을', '를')} 다른 선물로 바꿀까요? 되돌릴 수 없고, 이 방에서는 다시 나오지 않아요. ${me.left > 1 ? `${nOf(me.left).replace('명', '번')}까지 바꿀 수 있어요.` : '이번 한 번만 바꿀 수 있어요.'}`,
    )
  )
    return;
  b.disabled = true;
  $('swapmsg').textContent = '바꾸는 중…';
  try {
    await rpc('pb_swap', { p_room: room, p_token: localStorage.getItem(meKey) });
  } catch (e) {
    b.disabled = false;
    $('swapmsg').textContent = /nothing left/.test(e.message)
      ? '예산에 맞으면서 겹치지 않는 선물이 더 없어요.'
      : /already bought|no more swaps/.test(e.message)
        ? '이미 샀거나 바꿀 수 있는 횟수를 다 썼어요. 새로고침해 주세요.'
        : '바꾸지 못했어요. 잠시 뒤 다시 눌러 주세요.';
    return;
  }
  await load(false);
  $('tag')?.setAttribute('tabindex', '-1');
  $('tag')?.focus();
}
// 바꾼 선물이 어디서 왔는지만 말한다. 남이 무엇을 맡았는지는 적지 않는다
const swapWhy = (rank, n) =>
  `${esc(josa(labelOf(me.given), '은', '는'))} 이미 있다고 해서 바꿨어요. ${rank >= 0 ? '내가 고른 다른 단서예요.' : n ? '다른 사람이 고른 단서예요.' : '남은 단서가 없어서, 내 예산에서 AI가 같은 답을 많이 한 선물로 골랐어요.'}`;
// 남은 날. 날을 안 정했으면 없다
function daysLeft() {
  const t = new Date();
  return info.day ? Math.round((Date.parse(info.day) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5) : null;
}
// 이제 할 일: 가격 견주기 → 샀다고 표시하기 → 같이 준비하는 사람에게 알리기. 지금 할 것 하나만 진하게 보인다
let budNote = ''; // 가격대 뒤에 붙는 예산 안내. 샀어요를 눌러 다시 그릴 때도 쓴다
function todoBox(g, note = budNote) {
  budNote = note;
  const brand = (n) => [...g.brands, ...g.rare].find((b) => b.name === n),
    hits = (n) => brand(n)?.hits,
    ais = (n) => brand(n)?.n,
    lead = me.bought ? 0 : leadDays(daysLeft() ?? 0);
  return `<section class="todo${me.bought ? ' got' : ''}" id="todo" aria-label="이제 할 일"><ol>
    ${
      g
        ? `<li class="t1"><h3>${g.picks.length > 1 ? '가격을 견줘 하나 고르기' : '가격 보기'} <small>약 ${won(g.min)}~${won(g.max)}원</small></h3><div class="cmp">${g.picks
            .map((n) =>
              priceLink(n, g).replace(/>([^<]*)<\/a>$/, (_, t) => `><b>${esc(n)}</b><span>${hits(n) ? `${g.tries}번 중 ${hits(n)}번${ais(n) ? `, AI ${ais(n)}곳` : ''}` : ''}</span><em>${t}</em></a>`),
            )
            .join('')}</div>${note ? `<p class="small over">${note.replace(/^\. /, '')}</p>` : ''}</li>`
        : ''
    }
    <li class="t2"><h3>샀으면 표시하기</h3><button type="button" id="bought" aria-pressed="${me.bought ? 'true' : 'false'}">${me.bought ? '✓ 샀어요 (취소하려면 누르기)' : '샀어요'}</button>
      ${me.bought && g ? '<p class="small"><button type="button" class="linkish" id="tobook">선물 수첩에 적기</button> <span id="bookmsg" role="status">다음에는 이 선물을 빼고 골라 줘요.</span></p>' : ''}
      ${lead ? `<p class="small">나중에 살 거면 <button type="button" class="linkish" id="remind">${lead === 14 ? '2주' : '3일'} 전 알림을 달력에 넣기</button> <span id="remindmsg" role="status"></span></p>` : ''}</li>
    <li class="t3"><h3>같이 준비하는 사람에게 알리기</h3><button type="button" id="notify">${me.bought ? '샀다고 알리기' : '나눴다고 알리기'}</button><p class="small muted">내 선물 이름은 안 보내요.</p><p class="small" id="notifymsg" role="status"></p></li>
  </ol></section>`;
}
function bindTodo(g, showFam) {
  $('notify').addEventListener('click', async () => {
    const text = me.bought
      ? `${info.title}, 저는 샀어요. 각자 링크에서 샀다고 표시해 주세요.`
      : `${info.title}, 안 겹치게 나눴어요. 각자 링크에서 자기 선물을 확인하세요.`;
    const url = DEMO ? location.href : link;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'pickbox 선물방', text, url });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    copyText(`${text} ${url}`, '알릴 말을 복사했어요. 같이 준비하는 사람과의 채팅에 붙여 넣어 주세요.', 'notifymsg');
  });
  $('tobook')?.addEventListener('click', () => {
    const ok =
      !DEMO &&
      addBook({
        id: `r-${room}`,
        who: info.title,
        aud: me.pick[0] === 'f' ? 'friend' : me.pick[0] === 'k' ? 'kid' : 'parents',
        key: me.pick,
        label: labelOf(me.pick),
        occ: info.occ ?? '',
        day: info.day ?? '',
      });
    $('bookmsg').innerHTML = DEMO
      ? '예시 방이라 적지 않았어요. 내 선물방에서는 수첩에 남아요.'
      : ok
        ? '적었어요. <a href="/book">수첩 보기</a>'
        : '적지 못했어요. 브라우저가 저장을 막고 있어요.';
  });
  $('remind')?.addEventListener('click', () => {
    const lead = leadDays(daysLeft());
    saveIcs([
      {
        uid: `room-${room}`,
        day: addDays(info.day, -lead),
        title: `${info.title} ${lead === 14 ? '2주' : '3일'} 전, 선물 챙기기`,
        text: `내 선물 보기: ${DEMO ? location.href : link}`,
        alarm: `${info.title} 챙길 때예요`,
      },
    ]);
    $('remindmsg').textContent = '달력 파일을 저장했어요. 열면 알림이 들어가요.';
  });
  $('bought').addEventListener('click', async (e) => {
    const btn = e.currentTarget; // await 뒤에는 currentTarget이 비므로 먼저 잡아 둔다
    const on = btn.getAttribute('aria-pressed') !== 'true';
    const was = btn.textContent;
    btn.disabled = true;
    btn.textContent = '저장 중…';
    const ok = await rpc('pb_set_bought', { p_room: room, p_token: localStorage.getItem(meKey), p_b: on }).catch(() => null);
    if (!ok) {
      btn.disabled = false;
      btn.textContent = was;
      $('notifymsg').textContent = '';
      alert('표시하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
      return;
    }
    me.bought = on;
    if ($('swapbox')) $('swapbox').hidden = on;
    $('todo').outerHTML = todoBox(g);
    bindTodo(g, showFam);
    $('bought').focus({ preventScroll: true });
    await showFam(); // 산 사람 수도 함께 바뀌게 한다
  });
}
async function showMine() {
  $('join').hidden = true;
  const box = $('mine'),
    wait = '<p class="muted small">나눈 결과를 불러오는 중…</p>';
  const showFam = () =>
    family().then((h) => {
      if ($('fam')) {
        $('fam').innerHTML = h;
        // 무엇을 보내게 되는지 누르기 전에 보여 준다
        if ($('fampre'))
          famBlob()
            .then((b) => {
              if (!b || !$('fampre')) return;
              $('fampre').onload = () => URL.revokeObjectURL($('fampre').src);
              $('fampre').src = URL.createObjectURL(b);
              $('fampre').hidden = false;
            })
            .catch(() => {});
        $('famimg')?.addEventListener('click', () =>
          sendFamImage().catch(() => {
            const b = $('famimg');
            if (b) b.textContent = '그림을 못 만들었어요. 다시 눌러 주세요';
          }),
        );
      }
    });
  if (!me) {
    box.hidden = info.status === 'open';
    box.innerHTML = localStorage.getItem(ownKey)
      ? `<h2>나누기가 끝났어요</h2><p>다른 분들은 받은 링크를 다시 누르면 자기 담당을 볼 수 있어요.</p><div id="sumbox"></div><div id="fam">${wait}</div>`
      : `<h2>이미 나눈 방이에요</h2><p>누가 무엇을 맡았는지는 맡은 사람만 볼 수 있어요. 참여했다면 처음 고른 브라우저나 저장해 둔 "내 기록 링크"로 열면 내 담당이 보여요.</p><p><a href="/">새 선물방 만들기</a></p>`;
    if (localStorage.getItem(ownKey)) showFam();
    return;
  }
  box.hidden = false;
  if (me.status === 'open') {
    const ready = info.invite && info.count >= 2 && !info.waiting;
    box.innerHTML = `<p class="kicker">${esc(nim(me.nickname))}, 다 골랐어요</p>
      <h2>${ready ? '모두 골랐어요. 이제 나누면 돼요' : '다른 사람을 기다리는 중이에요'}</h2>
      <p>${localStorage.getItem(ownKey) ? (ready ? '맨 위의 “지금 나누기”를 눌러 주세요.' : '모두 고르면 맨 위에 “지금 나누기”가 나와요.') : '방장이 나누면 이 화면에 결과가 나와요. 닫아도 괜찮아요.'}</p><p class="small muted">${localStorage.getItem(ownKey) ? '다른 브라우저에서도 보려면 방장 메뉴에서 “방장 링크 복사”를 눌러 저장해 두세요.' : '초대장은 한 번만 쓸 수 있어요. 다른 브라우저에서도 보려면 위 상자의 “내 기록 링크 복사”를 눌러 두세요.'}</p>
      ${me.ranking.length ? `<p class="small muted">내가 고른 단서</p><ol class="mine-c">${me.ranking.map((k) => `<li>${esc(textOf(k))}</li>`).join('')}</ol>` : '<p class="small muted">단서 없이 참여했어요. 나눌 때 AI 답이 많이 모인 선물로 골라 드려요. 떠오르는 단서가 있으면 “고치기”에서 넣을 수 있어요.</p>'}
      <div class="row"><button type="button" id="edit">고치기</button><button type="button" id="leave" class="ghost">참여 취소</button></div>`;
    $('edit').addEventListener('click', () => {
      editing = true;
      showForm();
      goStep(1);
    });
    $('leave').addEventListener('click', async () => {
      if (!confirm('참여를 취소할까요? 고른 단서가 지워져요.')) return;
      const btn = $('leave');
      btn.disabled = $('edit').disabled = true;
      btn.textContent = '취소하는 중…';
      try {
        await rpc('pb_leave', { p_room: room, p_token: localStorage.getItem(meKey) });
      } catch {
        btn.disabled = $('edit').disabled = false;
        btn.textContent = '참여 취소';
        alert('취소하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
        return;
      }
      localStorage.removeItem(meKey);
      editing = false;
      order = [];
      load(true);
    });
    return;
  }
  const g = fitLow(byKey[me.pick]);
  const rank = me.ranking.indexOf(me.pick);
  const seenKey = `pb_seen_${room}`,
    seen = DEMO || localStorage.getItem(seenKey);
  const money = (x) =>
    x.max <= me.lo
      ? '. 내 예산보다 싸요. 남는 돈으로 함께 넣을 만한 것: ' + esc(x.add) + '.'
      : me.hi && x.min >= me.hi
        ? '. 내 예산보다 비싸요. 예산에 맞는 단서가 모자랐어요. 다른 분과 나눠 내는 방법도 있어요.'
        : me.hi && x.max > me.hi
          ? x.min >= me.hi * 0.7 && x.max >= me.hi * 2 // solo.ts의 tightFor와 같다
            ? `. 내 예산으로는 작은 것이나 기본형만 있을 수 있어요.`
            : `. 내 예산에 맞는 상품이 없으면 다른 이름을 보세요.`
          : '';
  box.innerHTML = `<h2 class="aihead">AI는 이렇게 추천해요!</h2><p class="kicker">${esc(nim(me.nickname))} 담당${occOf() ? `, ${esc(occOf().name)} 선물` : ''}</p>
    <div class="gift ${gOf(me.pick)}${seen ? ' done' : ' wrapped'}" id="gift"><div class="cloth" aria-hidden="true"><canvas id="boj" class="boj"></canvas><div class="gicon">${g ? g.img : ''}</div></div>
      <div class="clq"><span class="${gOf(me.pick)}">${rank >= 0 && g ? esc(g.text) : 'AI 답으로 골랐어요'}</span></div>
      <button type="button" class="primary big" id="reveal" ${seen ? 'hidden' : ''}>내 담당 열어 보기</button>
      <div class="tag" id="tag" ${seen ? '' : 'hidden'}><span class="tag-v">${esc(labelOf(me.pick))}</span></div>${g ? `<p class="pfact">${esc((byKey[me.pick]?.five?.[0] ?? g.brands[0]).name)}<br />AI 답 ${g.tries}번 중 ${(byKey[me.pick]?.five?.[0] ?? g.brands[0]).hits}번</p>` : ''}</div>
    <div id="detail" ${seen ? '' : 'hidden'}>
    ${todoBox(g, g ? money(g) : '')}
    <div id="saved"></div>
    <div class="dtop">${g ? `<div class="buybox">${aloneText()}<p class="tip"><b>${g.picks.length > 1 ? '고를 때 볼 것' : '살 때 볼 것'}</b> ${esc(g.tip)}</p>${swapBox()}${soonText()}<p class="small">가격은 네이버 쇼핑에서 확인해요. AI 답은 ${measured(g.from, g.to)}, <a href="https://www.genrank.com/ko-kr/c/${g.cat}">GenRank.com</a>.</p>${/(위스키|와인)$/.test(g.shop) ? '<p class="small">술은 배송이 안 되는 것이 많아요. 가까운 매장에 있는지 먼저 확인하세요.</p>' : ''}${g.picks.length > 1 ? '' : nextBuy(g)}${rareTip(g)}<details class="fd aiwhy"><summary>AI가 답한 이름 모두 보기</summary>${g.duel}${topFive(byKey[me.pick]).replace('<details class="fd top5">', '<details class="fd top5" open>')}${g.picks.length > 1 ? nextBuy(g) : ''}<p class="small">${g.split}</p>${askBlock(byKey[me.pick])}</details></div>` : ''}</div>
    ${g ? `<div class="whyq"><p id="votes"></p><p id="ctext">${rank >= 0 ? '' : `“${esc(g.text)}”`}</p><p id="why" class="muted">불러오는 중…</p>${timeText(me.pick) ? `<p>${timeText(me.pick)}</p>` : ''}${ageText()}</div>${pathBox(g)}` : ''}
    ${
      g
        ? `${DEMO || localStorage.getItem(ownKey) ? '' : '<p class="small keepline">다른 기기에서 보려면 <button type="button" class="linkish" id="keepnow">내 기록 링크 복사</button> <span id="keepmsg" role="status"></span></p>'}<div id="sumbox"></div>${cardBlock(g)}${madeBlock(g)}<div id="poolbox"></div><div id="fam">${wait}</div>`
        : `<p><a href="/c/${esc(me.pick)}">AI가 함께 꼽은 브랜드 보기</a></p><div id="sumbox"></div><div id="fam"></div>`
    }
    ${g ? '' : `<details class="fd"><summary>숫자는 어디서 왔나요?</summary>${numText(g)}</details>`}</div>`;
  if (g)
    getMates()
      .then((o) => {
        if (!o || !o.mates) {
          $('why').textContent = '';
          return;
        } // 못 불러왔으면 이유를 지어내지 않는다
        $('why').className = 'ok';
        const n = o.votes;
        if (o.pool && byKey[o.pool.key]) {
          const x = byKey[o.pool.key],
            each = Math.ceil(x.min / o.mates.length / 1000) * 1000;
          $('poolbox').innerHTML =
            `<div class="pool">${x.img}<p><strong>${o.pool.n ? `${nOf(o.pool.n)}이` : '여럿이'} 고른 ${esc(josa(x.label, '은', '는'))} 아무도 안 맡았어요</strong>보통 ${won(x.min)}원부터라 고른 사람의 예산을 넘었어요. ${o.mates.length}명이 모으면 한 사람에 ${won(each)}원쯤이에요. 이 단서를 고른 사람에게만 보여요.</p></div>`;
        }
        if (n > 1)
          $('votes').textContent = n === info.count ? '나 말고도 고른 사람이 있어요 ' : `${info.count}명 중 ${n}명이 골랐어요 `;
        if (!n) {
          $('ctext').textContent = '';
          $('cardline').textContent = `“${SPARE_CARD}”`;
          $('why').innerHTML = me.given
            ? swapWhy(rank, n)
            : !me.ranking.length
              ? `<span class="aibadge">AI 답으로 골랐어요</span> 단서를 안 골라서, ${me.hi ? '내 예산에서 ' : ''}AI가 같은 답을 많이 한 선물로 골랐어요.`
              : `<span class="aibadge">AI 답으로 채움</span> ${me.hi && me.ranking.every((k) => !byKey[k] || byKey[k].min >= me.hi) ? '고른 단서가 모두 예산보다 비싸서, 내 예산에서' : `고른 단서가 겹치거나 비슷한 선물이 생겨서, ${me.hi ? '내 예산에서' : '남은 것 중'}`} AI가 같은 답을 많이 한 선물로 채웠어요.`;
        } else {
          const said = me.given ? swapWhy(rank, n) : whyText(rank, n, o.mine, o.lost, o.effect === 0);
          $('why').innerHTML =
            said +
            (me.given ? '' : alsoWhy(rank, said)) +
            (homely(me.pick) ? ' 생활용품에 가까우니 작은 것 하나를 함께 넣어 보세요.' : '');
        }
        if ($('gap').textContent) showGap();
      })
      .catch(() => {
        $('why').textContent = '';
      });
  showFam();
  $('keepnow')?.addEventListener('click', () => keepLink('keepmsg'));
  $('swap')?.addEventListener('click', swapGift);
  bindTodo(g, showFam);
  let boj = null;
  const hot = g ? Number(gOf(g.key)[1]) : 0;
  if ($('boj')) boj = mountBojagi($('boj'), { t: seen ? 1 : 0, hot });

  const reveal = async () => {
    if ($('reveal').disabled) return;
    localStorage.setItem(seenKey, '1');
    $('reveal').disabled = true;
    $('gift').classList.remove('wrapped');
    if (boj) await boj.open(1700); // 매듭이 풀리는 동안은 이름을 가려 둔다
    $('reveal').hidden = true;
    $('tag').hidden = false;
    $('tag').classList.add('opening');
    $('detail').hidden = false;
    $('tag').setAttribute('tabindex', '-1');
    $('tag').focus({ preventScroll: true });
    setTimeout(() => $('gift')?.classList.add('done'), 1100); // 다 펼친 뒤에는 그림을 줄여 살 것을 끌어올린다
  };
  if (!seen) {
    $('reveal').addEventListener('click', reveal);
    $('boj').addEventListener('click', reveal);
  }
}

function budget() {
  const r = document.querySelector('input[name=budget]:checked');
  return [Number(r.dataset.lo), r.dataset.hi === '' ? null : Number(r.dataset.hi)];
}
// 고르는 중에 새로고침해도 남도록 이 탭에만 잠시 둔다. 다 고르면 지운다
const draftKey = `pb_draft_${room}`;
function saveDraft() {
  if (editing) return;
  const b = [...document.querySelectorAll('input[name=budget]')].findIndex((r) => r.checked);
  try {
    sessionStorage.setItem(draftKey, JSON.stringify({ nick: $('nick').value, order, b }));
  } catch {}
}
function loadDraft() {
  try {
    const d = JSON.parse(sessionStorage.getItem(draftKey));
    if (!d) return;
    $('nick').value = d.nick;
    order = d.order.filter((k) => byKey[k]).slice(0, 5);
    const b = document.querySelectorAll('input[name=budget]')[d.b];
    if (b) b.checked = true;
  } catch {}
}
function goLabel() {
  $('go').classList.toggle('soft', step === 3 && !order.length); // 아무것도 안 골랐으면 연하게
  $('go').textContent =
    step < 3
      ? '다음'
      : editing
        ? '고친 내용 저장'
        : order.length
          ? '다 골랐어요'
          : info.aud === 'kid'
            ? '단서를 하나 골라 주세요'
            : '단서 없이 저장';
}
function refreshPicks() {
  goLabel();
  document.querySelectorAll('.pick').forEach((b) => {
    const i = order.indexOf(b.dataset.key);
    b.setAttribute('aria-pressed', String(i >= 0));
    b.querySelector('.no').textContent = i >= 0 ? i + 1 : '';
    b.setAttribute(
      'aria-label',
      `${i >= 0 ? `${i + 1}번째, ` : ''}${b.dataset.text}${b.classList.contains('over') ? ', 내 예산보다 비싸요' : ''}`,
    );
    b.disabled = i < 0 && order.length >= 5;
  });
  $('tray').innerHTML = [0, 1, 2, 3, 4]
    .map((i) => `<i class="${order[i] ? `${gOf(order[i])} on` : ''}">${order[i] ? i + 1 : ''}</i>`)
    .join('');
  document.querySelectorAll('.tabs a').forEach((a) => {
    const n = order.filter((k) => GROUPS.indexOf(byKey[k]?.group) === Number(a.dataset.t)).length;
    a.querySelector('b').textContent = n || '';
  });
  // 아이는 나이를 묻지 않으니, 나이대가 먼 모습이 섞이면 알려 준다
  const ages = order.map((k) => GROUPS.indexOf(byKey[k]?.group)).filter((i) => i >= 8);
  const age = ageOf(),
    far = age && ages.some((i) => Math.abs(i - age) >= 2),
    big = order.some(older) && order.some((k) => !ageRank(k));
  $('agewarn').hidden = !(far || big || (ages.length && Math.max(...ages) - Math.min(...ages) >= 2));
  $('agewarn').textContent = far
    ? `“${GROUPS[age]}”와 나이대가 먼 단서는 순서를 맨 뒤로 옮겼어요.`
    : big
      ? '조금 큰 아이 단서는 순서를 뒤로 옮겼어요.'
      : '나이대가 다른 단서가 섞였어요. 같은 아이가 맞다면 그대로 두세요.';
  // 나이대는 서버가 모르므로 먼 모습을 맡게 될 수도 있다. 누른 자리에서 바로 뺄 수 있게 한다
  if (far)
    $('agewarn').insertAdjacentHTML(
      'beforeend',
      ' 그래도 맡을 수 있어요. <button type="button" class="linkish" id="dropfar">먼 단서 빼기</button>',
    );
  if (held) {
    $('agewarn').hidden = false;
    $('agewarn').innerHTML =
      `“${esc(textOf(held))}”는 “${GROUPS[age]}”${farAge(held) ? '와 나이대가 멀어서' : '보다 조금 큰 아이 단서예요. 작은 부품이 있을 수 있어서'} 넣지 않았어요. <button type="button" class="linkish" id="keepfar">그래도 넣기</button>`;
  }
  $('err').textContent = '';
  $('order').textContent = order.length ? `${order.length}개 골랐어요${order.length === 5 ? '. 다시 누르면 빠져요' : ''}` : '';
}
$('agewarn').addEventListener('click', (e) => {
  if (e.target.id === 'keepfar') {
    const k = held;
    kept.add(k);
    document.querySelector(`.pick[data-key="${k}"]`).click();
    document.querySelector(`.pick[data-key="${k}"]`).focus({ preventScroll: true });
    return;
  }
  if (e.target.id !== 'dropfar') return;
  order = order.filter((k) => !farAge(k));
  refreshPicks();
  saveDraft();
});
document.querySelectorAll('.pick').forEach((b) =>
  b.addEventListener('click', () => {
    const k = b.dataset.key,
      i = order.indexOf(k);
    held = '';
    if (i >= 0) order.splice(i, 1);
    // 나이대는 서버가 모르니, 먼 모습과 큰 아이 모습은 여기서 빼 두고 넣을지 직접 고르게 한다
    else if (ageRank(k) && !kept.has(k)) held = k;
    else order.push(k);
    order.sort((a, b) => ageRank(a) - ageRank(b)); // 나이대가 먼 모습과 조금 큰 아이 모습은 나중에 누른 것으로 친다
    refreshPicks();
    saveDraft();
  }),
);
$('back').addEventListener('click', () => goStep(step - 1));
// 묶음 탭: 누르면 그 묶음으로, 내리면 지금 보는 묶음에 표시
const tabs = [...document.querySelectorAll('.tabs a')],
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
tabs.forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const c = $(`cg${a.dataset.t}`);
    c.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    c.querySelector('.pick:not(:disabled)')?.focus({ preventScroll: true });
  }),
);
const spy = () => {
  if (step !== 3) return;
  // 나이대를 고르면 묶음 순서가 바뀌므로 화면에서 160px 위로 지나간 것 가운데 가장 아래 것을 고른다
  const seen = tabs.map((t, i) => ({ i, top: t.hidden ? Infinity : $(`cg${i}`).getBoundingClientRect().top })),
    past = seen.filter((x) => x.top < 160).sort((a, b) => b.top - a.top)[0],
    on = (past ?? seen.sort((a, b) => a.top - b.top)[0]).i;
  tabs.forEach((a, i) => {
    if (i === on) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
};
addEventListener('scroll', spy, { passive: true });
spy();
$('nick').addEventListener('input', () => {
  $('err').textContent = '';
  saveDraft();
});
document.querySelectorAll('input[name=budget]').forEach((r) => r.addEventListener('change', saveDraft));
$('join').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nick = $('nick').value.trim();
  if (!nick) {
    if (step !== 1) goStep(1);
    $('err').textContent = '닉네임을 넣어 주세요.';
    $('nick').focus();
    return;
  }
  if (step === 1) {
    goStep(2);
    return;
  }
  if (step === 2) {
    goStep(3);
    return;
  }
  // 아이 선물은 나이에 맞아야 하고 서버는 나이대를 모르므로, 단서 하나로 나이대를 알 수 있게 한다
  if (!order.length && info.aud === 'kid') {
    if (step !== 3) goStep(3);
    $('err').textContent = '아이 나이에 맞게 나누려면 단서를 하나는 골라 주세요.';
    return;
  }
  const [lo, hi] = budget();
  // 누른 것이 모두 예산보다 비싸면 남의 단서를 맡게 되니, 저장하기 전에 한 번만 알리고 예산에 맞는 모습을 짚어 준다
  const now = `${order}|${hi}`;
  if (hi && order.length && warned !== now && order.every((k) => byKey[k].min >= hi)) {
    warned = now;
    const near = [...document.querySelectorAll('.pick:not(.over)')].filter((b) => b.offsetParent && fitOf(b.dataset.key) <= 0),
      same = near.filter((b) => order.some((k) => byKey[k].group === byKey[b.dataset.key].group)),
      tip = [...new Set([...same, ...near])].slice(0, 3).map((b) => `“${b.dataset.text}”`);
    $('err').textContent =
      `고른 단서가 모두 내 예산보다 비싸요.${tip.length ? ` ${tip.join(', ')} 중 맞는 것도 골라 주세요.` : ''} 그대로 저장하려면 한 번 더 누르세요.`;
    return;
  }
  $('err').textContent = '';
  $('go').disabled = true;
  const goText = $('go').textContent;
  $('go').textContent = '저장 중…';
  try {
    if (me && editing)
      await rpc('pb_update', {
        p_room: room,
        p_token: localStorage.getItem(meKey),
        p_nickname: nick,
        p_ranking: order,
        p_lo: lo,
        p_hi: hi,
      });
    else {
      const r = await rpc('pb_join', {
        p_room: room,
        p_nickname: nick,
        p_ranking: order,
        p_lo: lo,
        p_hi: hi,
        p_key: localStorage.getItem(ownKey) || localStorage.getItem(invKey),
      });
      localStorage.setItem(meKey, r.token);
      sessionStorage.removeItem(draftKey);
    }
    editing = false;
    $('cancel').hidden = true;
    await load(true);
  } catch (err) {
    const m = err.message || '';
    // 고치는 사이에 방장이 나눴으면 결과를 바로 보여 준다
    if (/room closed/.test(m) && localStorage.getItem(meKey)) {
      editing = false;
      $('cancel').hidden = true;
      await load(true);
      return;
    }
    if (/name taken/.test(m)) {
      goStep(1);
      if (nick === autoNick) rollNick();
    }
    $('err').textContent = /name taken/.test(m)
      ? nick === $('nick').value
        ? '이 방에 같은 닉네임이 있어요. 다른 닉네임으로 바꿔 주세요.'
        : '이 방에 같은 닉네임이 있어서 새로 골랐어요. 다음을 눌러 저장해 주세요.'
      : /owner joined/.test(m)
        ? '방장님은 다른 브라우저에서 이미 골랐어요. 새로고침하면 초대와 나누기를 할 수 있어요.'
        : /room full/.test(m)
          ? '이 방은 12명이 다 찼어요.'
          : /not invited/.test(m)
            ? '취소됐거나 이미 쓴 초대장이에요. 방장에게 새로 달라고 해 주세요.'
            : /room closed/.test(m)
              ? '방장이 이미 나눴어요.'
              : /too many/.test(m)
                ? '잠시 뒤 다시 시도해 주세요.'
                : '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
  } finally {
    $('go').disabled = false;
    if ($('go').textContent === '저장 중…') $('go').textContent = goText;
  }
});

function showLink(text, near) {
  const box = $('linkbox');
  near.before(box);
  box.hidden = false;
  box.value = text;
  box.select();
}
async function copyText(text, msg, target = 'sharemsg') {
  const out = $(target);
  try {
    await navigator.clipboard.writeText(text);
    out.textContent = msg;
    out.className = 'muted small';
    return true;
  } catch {
    showLink(text, out);
    out.textContent = '위 칸을 길게 눌러 복사해 주세요.';
    return false;
  }
}
const shareText = () =>
  `${info.title}${occOf() ? `(${occOf().name}${info.day ? ` ${dayText()}` : ''})` : ''}, 같이 준비해요. 단서만 고르면 안 겹치게 나눠 줘요.`;
$('share').addEventListener('click', async () => {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'pickbox 선물방', text: shareText(), url: link });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  copyText(`${shareText()} ${link}`, '초대 문구를 복사했어요. 초대할 사람과의 채팅에 붙여 넣어 주세요.');
});
// 초대장: 이름마다 링크가 따로 있고, 한 사람이 쓰면 끝난다
// 아이 나이대는 서버에 두지 않고 초대 링크에만 싣는다
const inviteLink = (t) => `${link}#i=${t}${ageOf() ? `&g=${ageOf()}` : ''}`;
$('agesel').addEventListener('change', () => {
  localStorage.setItem(ageKey, $('agesel').value);
  showAge();
});
// 방장이 알려 준 나이대를 맨 앞에 둔다
function showAge() {
  const a = ageOf(),
    first = document.querySelector('.cg');
  $('agesel').value = a || '';
  $('agehint').hidden = !a;
  if (!a) return;
  $('agehint').textContent = `“${GROUPS[a]}”에 맞는 단서를 맨 위에 뒀어요.`;
  if (first !== $(`cg${a}`)) first.before($(`cg${a}`));
  document.querySelector('.tabs').prepend(document.querySelector(`.tabs a[data-t="${a}"]`));
}
const refresh = () => ($('join').hidden ? load(false) : drawInvites()); // 고르는 중이면 고르던 칸은 그대로 둔다
// 방장이 할 일 셋을 화면 순서대로 보이고, 지금 할 것을 짚어 준다
function ownSteps(list) {
  const left = list.filter((v) => !v.done).length,
    sent = JSON.parse(localStorage.getItem(sentKey) || '[]'),
    todo = [
      ['내 단서 고르기', !!me || !!info.host, '아래에서 골라요. 초대부터 해도 돼요.'],
      [
        '초대장 보내기',
        list.length > 0 && list.every((v) => v.done || sent.includes(v.token)),
        list.length ? '만든 초대장을 보내 주세요.' : '아래에 이름을 적으면 초대장이 만들어져요.',
      ],
      ['지금 나누기', false, info.count > 1 ? '' : '두 명이 고르면 나눌 수 있어요.'],
    ],
    at = todo.findIndex((t) => !t[1]),
    left3 = info.day ? Math.round((Date.parse(info.day) - Date.parse(new Date().toLocaleDateString('sv'))) / 864e5) : 99,
    hurry =
      left3 >= 0 && left3 <= 2
        ? `<p class="small">선물할 날이 ${['오늘', '내일', '모레'][left3]}이에요. 시간이 없으면 <a href="/solo">혼자 고르기</a>가 빨라요.</p>`
        : '';
  $('status').after($('ownsteps')); // 다른 칸이 자리를 옮겨도 늘 맨 위에 둔다
  $('ownsteps').hidden = info.status !== 'open';
  $('ownsteps').innerHTML =
    `<ol aria-label="방장이 할 일">${todo.map(([t, ok], i) => `<li${ok ? ' class="ok"' : ''}${i === at ? ' aria-current="step"' : ''}>${ok ? '<span aria-label="했어요">✓</span> ' : `${i + 1}. `}${t}</li>`).join('')}</ol>${todo[at][2] ? `<p class="small">${todo[at][2]}</p>` : ''}${at === 2 && info.count > 1 ? '<p><button type="button" class="primary" id="assigntop">지금 나누기</button></p>' : ''}${at < 2 ? hurry : ''}`;
  $('assignrow').hidden = !!$('assigntop'); // 같은 단추를 두 번 보이지 않는다
  if ($('assigntop')) $('assigntop').onclick = () => $('assign').click(); // 메뉴까지 내려가지 않아도 되게
}
let synced = 0;
async function drawInvites() {
  if (!invites && !$('invlist').children.length) $('invlist').innerHTML = '<li class="muted">초대한 사람을 불러오는 중…</li>';
  const list = await rpc('pb_invites', { p_room: room, p_owner: localStorage.getItem(ownKey) }).catch(() => null);
  if (!list) {
    $('invmsg').textContent = '초대 목록을 못 불러왔어요. 새로고침해 주세요.';
    return;
  }
  invites = list;
  // 초대 목록이 방 정보보다 새것이면 인원수가 어긋난다. 방 정보도 다시 받아 같은 때의 값으로 그린다
  const came = list.filter((v) => v.done).length;
  if (info.status === 'open' && came > info.count && synced !== came) {
    synced = came;
    if ($('join').hidden || (!order.length && (!$('nick').value || $('nick').value === autoNick))) return load(false);
    info.count = came;
  }
  // 방금 만든 초대장으로 누가 들어왔으면 "보내기를 눌러 주세요"를 거둔다
  if (justMade.some((n) => !list.some((v) => v.name === n && !v.done))) {
    justMade = [];
    $('invmsg').textContent = '';
  }
  ownSteps(list);
  const sent = JSON.parse(localStorage.getItem(sentKey) || '[]'),
    left = list.filter((v) => !v.done).length;
  if (info.status === 'open' && (left || info.count < 2))
    $('status').textContent = left
      ? waitText(left)
      : me
        ? '함께 준비할 사람을 초대해 주세요.'
        : info.count ? `${info.count}명이 골랐어요. 내 단서도 고르면 나눌 수 있어요.` : '방을 만들었어요. 내 단서를 고른 다음 초대장을 보내요.';
  if (list.length && info.status === 'open') {
    $('ownerbox').classList.remove('quiet');
    $('ownernew').hidden = q.get('new') !== '1' || !!localStorage.getItem(`pb_saved_${room}`);
    $('ownrow').hidden = !$('ownernew').hidden;
  }
  // 초대한 사람이 모두 골랐으면 초대 칸은 접어 두고 나누기 단추만 남긴다
  const full = list.length > 0 && !left && info.count > 1;
  if ($('invmore').classList.contains('fold') !== full) {
    $('invmore').classList.toggle('fold', full);
    $('invmore').open = !full;
  }
  $('invlist').innerHTML = list
    .map(
      (v) =>
        `<li data-t="${v.token}"><strong>${esc(v.name)}</strong><span>${v.done ? '✓ 골랐어요' : sent.includes(v.token) ? '보냈어요, 기다리는 중' : '아직 안 보냈어요'}</span>${v.done ? '' : `<button type="button" class="send">${sent.includes(v.token) ? '다시 보내기' : '초대장 보내기'}</button>`}<button type="button" class="linkish off">${v.done ? '내보내기' : '초대 취소'}</button></li>`,
    )
    .join('');
}
$('invlist').addEventListener('click', async (e) => {
  const b = e.target.closest('button'),
    li = e.target.closest('li');
  if (!b) return;
  const name = li.querySelector('strong').textContent,
    joined = !li.querySelector('.send');
  if (b.classList.contains('send')) {
    const text = `${name}님을 초대해요. ${shareText()} ${info.aud === 'kid' ? '아이에게 맞는 단서를 하나만 골라도 돼요.' : '예산과 단서는 아는 만큼만 고르면 돼요.'}`,
      url = inviteLink(li.dataset.t);
    const mark = () => {
      localStorage.setItem(
        sentKey,
        JSON.stringify([...new Set([...JSON.parse(localStorage.getItem(sentKey) || '[]'), li.dataset.t])]),
      );
      // 여럿이면 다음 사람 단추로 바로 넘어가게 한다
      drawInvites().then(() => {
        const next = [...$('invlist').querySelectorAll('li')].find(
          (x) => x.querySelector('.send')?.textContent === '초대장 보내기',
        );
        if (!next) {
          $('invmsg').textContent += ' 초대장을 모두 보냈어요.';
          return;
        }
        next.querySelector('.send').focus();
        $('invmsg').textContent += ` 다음은 ${next.querySelector('strong').textContent}님이에요.`;
      });
    };
    if (navigator.share) {
      try {
        await navigator.share({ title: 'pickbox 초대장', text, url });
        mark();
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyText(
      `${text} ${url}`,
      `${name}님 초대장을 복사했어요. ${name}님과의 채팅에 붙여 넣어 주세요.`,
      'invmsg',
    );
    if (ok) mark(); // 복사도 못 했으면 보냈다고 적지 않는다
  } else if (confirm(joined ? `${name}님을 내보낼까요? 고른 내용도 지워져요.` : `${name}님 초대를 취소할까요? 보낸 초대장은 못 쓰게 돼요.`)) {
    $('invmsg').textContent = joined ? `${name}님을 내보내는 중이에요.` : `${name}님 초대를 취소하는 중이에요.`;
    await rpc('pb_uninvite', { p_room: room, p_owner: localStorage.getItem(ownKey), p_invite: li.dataset.t })
      .catch(() => {
        $('invmsg').textContent = '취소하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
        return null;
      })
      .then(async (ok) => {
        if (ok) li.remove();
        await refresh(); // 이름과 기다리는 사람 수를 먼저 바꾸고 알린다
        if (ok) $('invmsg').textContent = joined ? `${name}님을 내보냈어요.` : `${name}님 초대를 취소했어요.`;
      });
  }
});
$('invform').addEventListener('submit', async (e) => {
  e.preventDefault();
  // 쉼표로 이어 적으면 여러 장을 한 번에 만든다
  const names = [
    ...new Set(
      $('invname')
        .value.split(/[,，、\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ];
  if (!names.length) {
    $('invname').focus();
    return;
  }
  const made = [],
    failed = [],
    mk = $('invform').querySelector('button');
  mk.disabled = true;
  $('invmsg').textContent = '초대장을 만드는 중…';
  for (const name of names) {
    if (name.length > 12) {
      failed.push(`${name}: 이름은 12자까지예요`);
      continue;
    }
    try {
      await rpc('pb_invite', { p_room: room, p_owner: localStorage.getItem(ownKey), p_name: name });
      made.push(name);
      if (!invites) $('invlist').textContent = '';
      $('invlist').insertAdjacentHTML('beforeend', `<li class="muted"><strong>${esc(name)}</strong> 초대장을 만들었어요</li>`); // 여러 장이면 되는 대로 보인다
    } catch (err) {
      const m = err.message || '';
      failed.push(
        `${name}: ${/name taken/.test(m) ? '같은 이름이 이미 있어요' : /room full/.test(m) ? '한 방에 나까지 12명까지예요' : /too many/.test(m) ? '잠시 뒤 다시 시도해 주세요' : '못 만들었어요'}`,
      );
    }
  }
  mk.disabled = false;
  $('invname').value = '';
  justMade = made;
  $('invmsg').textContent = '초대 목록을 불러오는 중…';
  const counted = refresh(); // 인원수는 따로 받아 와도 되니 목록을 기다리게 하지 않는다
  await drawInvites(); // 목록에 단추가 뜬 뒤에 누르라고 한다
  $('invmsg').textContent = [
    made.length ? `${made.map((x) => `${x}님`).join(', ')} 초대장을 만들었어요. "초대장 보내기"를 눌러 주세요.` : '',
    ...failed,
  ]
    .filter(Boolean)
    .join(' ');
  $('invname').focus();
  await counted;
});
$('copy').addEventListener('click', () => copyText(link, '링크를 복사했어요.'));
function keepLink(target) {
  localStorage.setItem(`pb_kept_${room}`, '1');
  const p = new URLSearchParams();
  if (localStorage.getItem(meKey)) p.set('k', localStorage.getItem(meKey));
  if (localStorage.getItem(ownKey)) p.set('o', localStorage.getItem(ownKey));
  if (ageOf()) p.set('g', ageOf());
  copyText(`${link}#${p}`, '내 기록 링크를 복사했어요. 나만 볼 수 있게 저장해 두세요(남에게 보내지 마세요).', target);
}
$('mylink').addEventListener('click', () => keepLink('mylinkmsg'));
$('cancel').addEventListener('click', () => {
  editing = false;
  $('cancel').hidden = true;
  load(true);
});
const saveOwner = (target) => {
  const p = new URLSearchParams({ o: localStorage.getItem(ownKey) });
  if (localStorage.getItem(meKey)) p.set('k', localStorage.getItem(meKey));
  if (ageOf()) p.set('g', ageOf());
  localStorage.setItem(`pb_saved_${room}`, '1');
  $('ownernew').hidden = true;
  copyText(`${link}#${p}`, '방장 링크를 복사했어요. 나와의 채팅이나 메모에 붙여 두세요.', target);
};
$('ownlink').addEventListener('click', () => saveOwner('ownermsg'));
$('ownsave').addEventListener('click', () => saveOwner('savemsg'));
$('tellall').addEventListener('click', async () => {
  const text = `${info.title}, 다 나눴어요. 처음 고른 휴대폰이나 컴퓨터에서 링크를 눌러 내 담당을 확인하세요.`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'pickbox 선물방', text, url: link });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  copyText(`${text} ${link}`, '알림 문구를 복사했어요. 초대한 사람과의 채팅에 붙여 넣어 주세요.', 'tellallmsg');
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !editing && $('join').hidden) load(false);
});
// 기다리는 동안 15초마다 새로 고른 사람이 있는지, 다 나눴는지만 물어본다
if (room && !DEMO)
  setInterval(async () => {
    if (
      document.hidden ||
      editing ||
      !info ||
      info.status !== 'open' ||
      !$('join').hidden ||
      $('invname') === document.activeElement
    )
      return;
    const now = await rpc('pb_room_info', { p_room: room, p_keys: keysOf() }).catch(() => undefined);
    if (now === undefined || editing || !$('join').hidden) return;
    if (!now || now.status !== info.status || now.count !== info.count) load(false);
  }, 15000);
$('expected').addEventListener('change', async (e) => {
  const v = e.target.value ? Number(e.target.value) : null;
  await rpc('pb_set_expected', { p_room: room, p_owner: localStorage.getItem(ownKey), p_n: v }).catch(() => null);
  load(false);
});
$('assign').addEventListener('click', async () => {
  if (
    !confirm(
      `${info.aud === 'kid' && !ageOf() ? '아이 나이대를 정하지 않아서, 나이대가 다른 선물이 섞일 수 있어요. ' : ''}${me || info.host ? '' : '방장님은 아직 단서를 안 골라서 빠져요. '}${info.waiting ? `아직 안 고른 ${info.waiting}명은 빠져요. ` : ''}${info.count}명에게 지금 나눌까요? 나눈 뒤에는 새로 참여하거나 고칠 수 없어요.`,
    )
  )
    return;
  $('assign').disabled = true;
  try {
    await rpc('pb_assign', { p_room: room, p_owner: localStorage.getItem(ownKey) });
    await load(true);
  } catch (err) {
    alert(/need two/.test(err.message || '') ? '2명 이상 골라야 나눌 수 있어요.' : '나누지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    $('assign').disabled = false;
  }
});
// 방 파하기: 방과 모두가 고른 내용을 서버에서 바로 지운다. 아직 안 산 사람이 있으면 먼저 알려 준다
async function endRoom(msg) {
  const rows = info.status === 'done' ? ((await getMates()) || {}).mates || [] : [],
    left = rows.filter((r) => !r.bought).length;
  if (
    !confirm(
      `${left ? `아직 샀다고 표시하지 않은 사람이 ${left}명 있어요. ` : ''}방을 파하면 모두가 고른 내용과 결과가 바로 지워지고, 보낸 링크도 열리지 않아요. 내 선물은 선물 수첩에 적어 두면 남아요. 모두 자기 선물을 확인했나요? 방을 파할까요?`,
    )
  )
    return;
  const ok = await rpc('pb_delete_room', { p_room: room, p_owner: localStorage.getItem(ownKey) }).catch(() => false);
  if (ok) {
    localStorage.removeItem(ownKey);
    localStorage.removeItem(meKey);
    localStorage.removeItem(invKey);
    localStorage.removeItem(`pb_seen_${room}`);
    localStorage.removeItem(`pb_saved_${room}`);
    location.href = '/?ended=1';
  } else $(msg).textContent = '방을 파하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
}
$('del').addEventListener('click', () => endRoom('ownermsg'));
$('end').addEventListener('click', () => endRoom('tellallmsg'));
load(false);
