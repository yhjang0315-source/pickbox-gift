// 서버를 부르는 화면이 함께 쓴다: 늦어지면 기다리는 중이라고 알리고, 실패하면 까닭에 맞는 말을 고른다.
const SLOW_MS = 2500;
let bar, waiting = 0;
const show = (on) => {
  if (!bar) {
    if (!on) return;
    bar = Object.assign(document.createElement('p'), { className: 'slowbar', hidden: true });
    bar.setAttribute('role', 'status');
    document.body.append(bar);
  }
  bar.hidden = !on;
  bar.textContent = on ? '평소보다 오래 걸려요. 조금만 기다려 주세요.' : '';
};
/** 응답이 2.5초를 넘기면 화면 아래에 알리고, 끝나면 지운다 */
export async function withSlowNotice(job) {
  let late = false;
  const t = setTimeout(() => {
    late = true;
    waiting++;
    show(true);
  }, SLOW_MS);
  try {
    return await job;
  } finally {
    clearTimeout(t);
    if (late && !--waiting) show(false);
  }
}
/** 실패한 까닭: 연결이 끊김, 시간 초과, 서버 오류 */
export function failText(err, online = navigator.onLine) {
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError')
    return ['응답이 너무 늦어요', '서버가 붐비는 것 같아요. 잠시 뒤 다시 열어 주세요.'];
  if (!online || err instanceof TypeError) return ['인터넷에 연결하지 못했어요', '인터넷 연결을 확인하고 다시 열어 주세요.'];
  return ['방을 불러오지 못했어요', '서버에 잠깐 문제가 있어요. 잠시 뒤 다시 열어 주세요.'];
}
