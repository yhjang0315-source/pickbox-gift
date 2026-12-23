// 다 나눴다고 알리는 그림(PNG). 브라우저 안에서만 그리고, 선물 이름은 받지도 그리지도 않는다.
/** 조각 색 [바탕, 글자]. 몇 번째 사람이든 색이 있다 */
export const TONES = [
  ['#2f4da0', '#ffffff'],
  ['#f2b632', '#1b2048'],
  ['#26796a', '#ffffff'],
  ['#c93a66', '#ffffff'],
];
export const toneOf = (i) => TONES[i % TONES.length];
const INK = '#1b2048',
  W = 1080,
  ROW = 190;

/** @param {{head: string, sub: string, note: string, site: string, img: string, rows: {name: string, state: string}[]}} m */
export async function drawResult(m) {
  // 글꼴이 글자 묶음별로 나뉘어 있어, 실제로 그릴 글자를 넘겨 미리 받는다
  const tail = '선물은 맡은 사람만 봐요',
    chars = [m.head, m.sub, m.note, m.site, tail, ...m.rows.flatMap((r) => [r.name, r.state])].join('');
  try {
    await Promise.all(
      [400, 700].map((w) => document.fonts.load(`${w} 40px "Pretendard Variable"`, chars)).concat(document.fonts.load('400 40px "Do Hyeon"', chars)),
    );
  } catch {
    /* 글꼴이 없으면 기본 글꼴로 그린다 */
  }
  const i = new Image();
  i.src = m.img;
  const pic = await i.decode().then(
    () => i,
    () => null,
  );
  const cv = document.createElement('canvas'),
    x = cv.getContext('2d');
  const body = (w, px) => `${w} ${px}px "Pretendard Variable", sans-serif`,
    show = (px) => `400 ${px}px "Do Hyeon", "Pretendard Variable", sans-serif`;
  /** 폭에 맞을 때까지 글자를 줄여 쓴다 */
  const put = (t, font, px, max, X, Y) => {
    do {
      x.font = font(px);
      px -= 2;
    } while (x.measureText(t).width > max && px > 18);
    x.fillText(t, X, Y);
  };
  const thin = (px) => body(400, px),
    bold = (px) => body(700, px),
    top = m.note ? 336 : 286;
  cv.width = W;
  cv.height = top + m.rows.length * ROW + 130;
  x.fillStyle = '#cfe5e4';
  x.fillRect(0, 0, W, cv.height);
  x.fillStyle = INK;
  put(m.head, show, 92, W - 144, 72, 164);
  put(m.sub, thin, 34, W - 144, 72, 226);
  if (m.note) put(m.note, bold, 34, W - 144, 72, 282);
  // 한 사람이 조각 하나: 이어 붙이고 솔기를 박는다
  m.rows.forEach((r, n) => {
    const y = top + n * ROW,
      [bg, fg] = toneOf(n);
    x.fillStyle = bg;
    x.fillRect(72, y, W - 144, ROW - 4);
    x.strokeStyle = fg;
    x.globalAlpha = 0.6;
    x.lineWidth = 2.5;
    x.setLineDash([11, 9]);
    x.strokeRect(84, y + 12, W - 168, ROW - 28);
    x.setLineDash([]);
    x.globalAlpha = 1;
    x.fillStyle = fg;
    if (pic) x.drawImage(pic, 100, y + 18, 150, 150);
    put(r.name, show, 66, 470, 280, y + 116);
    x.textAlign = 'right';
    put(r.state, bold, 34, 220, W - 112, y + 108);
    x.textAlign = 'left';
  });
  x.fillStyle = INK;
  put(m.site, bold, 28, 560, 72, cv.height - 46);
  x.textAlign = 'right';
  put(tail, thin, 28, 400, W - 72, cv.height - 46);
  x.textAlign = 'left';
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}
