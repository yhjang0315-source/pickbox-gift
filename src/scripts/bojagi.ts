// 보자기 한 장을 WebGL로 그린다: 매듭지어 싼 모양(t=0) ↔ 매듭을 풀어 펼친 모양(t=1).
// 천은 정사각 격자이고, 두 모양 사이를 귀(모서리)부터 차례로 풀리게 섞는다. 조각 색은 단서 묶음 색이다.
export interface Bojagi { open(ms?: number): Promise<void>; close(ms?: number): Promise<void>; setPatches(colors: string[], hot?: number): void; destroy(): void }

const N = 88, SPAN = 1.414;
const PROFILE: [number, number, number][] = [ // 천 중심에서의 거리, 반지름, 높이
  [0, 0, 0], [0.34, 0.5, 0], [0.42, 0.62, 0.05], [0.56, 0.7, 0.3], [0.7, 0.64, 0.58], [0.84, 0.4, 0.78], [0.94, 0.13, 0.88], [1.0, 0.075, 0.97], [1.08, 0.15, 1.08], [1.22, 0.36, 1.2], [1.42, 0.6, 1.08],
];
const smooth = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
function profile(r: number): [number, number] {
  let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < r) i++;
  const a = PROFILE[i - 1], b = PROFILE[i], p = PROFILE[Math.max(0, i - 2)], n = PROFILE[Math.min(PROFILE.length - 1, i + 1)];
  const k = Math.min(1, (r - a[0]) / (b[0] - a[0]));
  const cr = (y0: number, y1: number, y2: number, y3: number) => y1 + 0.5 * k * (y2 - y0 + k * (2 * y0 - 5 * y1 + 4 * y2 - y3 + k * (3 * (y1 - y2) + y3 - y0)));
  return [Math.max(0, cr(p[1], a[1], b[1], n[1])), cr(p[2], a[2], b[2], n[2])];
}

/** 조각보 무늬: 큰 네모를 고르지 않게 나눠 조각마다 색을 준다. */
export function layout(count: number): [number, number, number, number][] {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cells: [number, number, number, number][] = [[0, 0, 1, 1]];
  while (cells.length < count) {
    cells.sort((a, b) => b[2] * b[3] - a[2] * a[3]);
    const [x, y, w, h] = cells.shift()!, k = 0.36 + rnd() * 0.28;
    if (w > h) cells.push([x, y, w * k, h], [x + w * k, y, w * (1 - k), h]); else cells.push([x, y, w, h * k], [x, y + h * k, w, h * (1 - k)]);
  }
  return cells.sort((a, b) => a[1] + a[0] - b[1] - b[0]);
}
function paint(colors: string[], hot: number): HTMLCanvasElement {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d')!;
  // 가운데 조각은 방금 고른 단서(hot)의 색
  const cells = layout(20), mid = cells.findIndex(([a, b, w, h]) => a <= 0.5 && a + w > 0.5 && b <= 0.5 && b + h > 0.5);
  cells.forEach(([a, b, w, h], i) => {
    x.fillStyle = i === mid && hot >= 0 ? colors[hot] : colors[(i * 5 + (i >> 2)) % colors.length];
    x.fillRect(a * S, b * S, w * S + 1, h * S + 1);
  });
  // 올: 가는 씨실과 날실
  for (let i = 0; i < S; i += 4) { x.fillStyle = `rgba(255,255,255,${0.05 + (i % 12 ? 0 : 0.05)})`; x.fillRect(i, 0, 1, S); x.fillStyle = `rgba(20,24,60,${0.04 + (i % 16 ? 0 : 0.03)})`; x.fillRect(0, i, S, 1); }
  // 솔기: 천이 겹쳐 진해지는 띠와 바늘땀
  cells.forEach(([a, b, w, h]) => {
    x.strokeStyle = 'rgba(24,28,72,.3)'; x.lineWidth = 11; x.strokeRect(a * S, b * S, w * S, h * S);
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2.5; x.setLineDash([9, 8]); x.strokeRect(a * S + 11, b * S + 11, w * S - 22, h * S - 22); x.setLineDash([]);
  });
  return cv;
}

const VS = `attribute vec3 p; attribute vec3 n; attribute vec2 uv; uniform mat4 m; varying vec3 vn; varying vec2 vt; varying vec3 vp;
void main(){ vn=n; vt=uv; vp=p; gl_Position=m*vec4(p,1.); }`;
const FS = `precision mediump float; uniform sampler2D s; uniform vec3 eye; uniform float mode; varying vec3 vn; varying vec2 vt; varying vec3 vp;
void main(){
  if(mode>.5){ float d=length(vt); float a=smoothstep(1.,.15,d)*.26; gl_FragColor=vec4(vec3(.09,.11,.28)*a,a); return; }
  vec3 c=texture2D(s,vt).rgb; vec3 v=normalize(eye-vp); vec3 n=normalize(vn); if(dot(n,v)<0.) n=-n;
  vec3 l=normalize(vec3(-.55,.95,.5)); float d=max(dot(n,l),0.);
  float through=pow(1.-abs(dot(n,v)),2.)*.35;            // 얇은 천이 빛을 받아 가장자리가 환해지는 느낌
  float sheen=pow(max(dot(n,normalize(l+v)),0.),28.)*.16;
  vec3 col=c*(.6+.5*d)+c*c*through+sheen;
  gl_FragColor=vec4(col,1.);
}`;

export function createBojagi(cv: HTMLCanvasElement, colors: string[], opts: { t?: number; hot?: number } = {}): Bojagi | null {
  const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const V = (N + 1) * (N + 1), rest = new Float32Array(V * 3), flat = new Float32Array(V * 3), far = new Float32Array(V), pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), uv = new Float32Array(V * 2);
  for (let j = 0, q = 0; j <= N; j++) for (let i = 0; i <= N; i++, q++) {
    const u = (i / N) * 2 - 1, v = (j / N) * 2 - 1, r = Math.hypot(u, v), th = Math.atan2(v, u);
    let [R, H] = profile(r);
    const side = smooth((r - 0.2) / 0.25) * (1 - smooth((r - 0.68) / 0.24)); // 상자를 싼 듯 모난 옆면
    R *= 1 + side * (1 / Math.pow(Math.abs(Math.cos(th)) ** 5 + Math.abs(Math.sin(th)) ** 5, 0.2) - 1) * 0.9;
    const pleat = smooth((r - 0.46) / 0.4);
    R *= 1 + pleat * (0.1 * Math.cos(th * 20 + Math.sin(th * 3) * 1.6) + 0.05 * Math.cos(th * 33));
    if (r > 1) { const c = Math.round((th - Math.PI / 4) / (Math.PI / 2)), a = th - (c * Math.PI / 2 + Math.PI / 4); H += (0.16 * Math.cos(a * 9) - 0.05) * smooth((r - 1) / 0.2) + (c % 2 ? 0.1 : -0.06) * smooth((r - 1.05) / 0.3); }
    rest.set([Math.cos(th) * R, H, Math.sin(th) * R], q * 3);
    const curl = Math.max(0, r - 1) ** 2;
    flat.set([u * 1.16, 0.02 + 0.035 * Math.sin(u * 5 + v * 2) * r + 0.03 * Math.sin(v * 7 - u * 3) * r + curl * 0.5, v * 1.16], q * 3);
    far[q] = r / SPAN; uv.set([i / N, j / N], q * 2);
  }
  const idx = new Uint16Array(N * N * 6);
  for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.set([a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1], q); q += 6; }
  // 매듭: 가운데를 감은 짧은 띠(풀리면 줄어든다)
  const KA = 28, KB = 12, KV = (KA + 1) * (KB + 1), kp = new Float32Array(KV * 3), kn = new Float32Array(KV * 3), ku = new Float32Array(KV * 2), ki = new Uint16Array(KA * KB * 6);
  for (let j = 0, q = 0; j < KA; j++) for (let i = 0; i < KB; i++) { const a = j * (KB + 1) + i; ki.set([a, a + 1, a + KB + 1, a + 1, a + KB + 2, a + KB + 1], q); q += 6; }
  const buf = (d: BufferSource, usage: number, kind: number = gl.ARRAY_BUFFER) => { const b = gl.createBuffer()!; gl.bindBuffer(kind, b); gl.bufferData(kind, d, usage); return b; };
  const bP = buf(pos, gl.DYNAMIC_DRAW), bN = buf(nor, gl.DYNAMIC_DRAW), bU = buf(uv, gl.STATIC_DRAW), bI = buf(idx, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
  const kP = buf(kp, gl.DYNAMIC_DRAW), kN = buf(kn, gl.DYNAMIC_DRAW), kU = buf(ku, gl.DYNAMIC_DRAW), kI = buf(ki, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
  const sq = new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), sP = buf(sq, gl.DYNAMIC_DRAW), sU = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const at = (n: string) => gl.getAttribLocation(pr, n), un = (n: string) => gl.getUniformLocation(pr, n);
  const [aP, aN, aU, uM, uE, uMode] = [at('p'), at('n'), at('uv'), un('m'), un('eye'), un('mode')];
  [aP, aN, aU].forEach((a) => gl.enableVertexAttribArray(a));
  const bind = (P: WebGLBuffer, Nn: WebGLBuffer, U: WebGLBuffer) => { gl.bindBuffer(gl.ARRAY_BUFFER, P); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, Nn); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, U); gl.vertexAttribPointer(aU, 2, gl.FLOAT, false, 0, 0); };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  const upload = (cs: string[], hot: number) => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, paint(cs, hot)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
  upload(colors, opts.hot ?? -1);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

  let t = opts.t ?? 0, raf = 0, visible = true, dead = false, dirty = true, anim: { from: number; to: number; at: number; ms: number; done: () => void } | null = null;
  const normals = (P: Float32Array, O: Float32Array, w: number, h: number) => {
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const c = (j * (w + 1) + i) * 3, a = (j * (w + 1) + Math.max(0, i - 1)) * 3, b = (j * (w + 1) + Math.min(w, i + 1)) * 3, d = (Math.max(0, j - 1) * (w + 1) + i) * 3, e = (Math.min(h, j + 1) * (w + 1) + i) * 3;
      const x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[e] - P[d], y2 = P[e + 1] - P[d + 1], z2 = P[e + 2] - P[d + 2];
      O[c] = y2 * z1 - z2 * y1; O[c + 1] = z2 * x1 - x2 * z1; O[c + 2] = x2 * y1 - y2 * x1;
    }
  };
  function draw(now: number) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl!.viewport(0, 0, w, h); gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    const s = still ? 0 : now / 1000;
    for (let q = 0; q < V; q++) {
      const f = far[q], k = smooth(t * 1.75 - (1 - f) * 0.75), lift = Math.sin(Math.PI * k) * f, o = q * 3; // 귀부터 풀린다
      const sway = (1 - k) * Math.max(0, f - 0.7) * Math.sin(s * 1.6 + rest[o] * 4) * 0.1;
      pos[o] = rest[o] + (flat[o] - rest[o]) * k + rest[o] * lift * 0.35 + sway;
      pos[o + 1] = rest[o + 1] + (flat[o + 1] - rest[o + 1]) * k + lift * 0.3 + k * f * Math.sin(s * 1.3 + flat[o] * 3 + flat[o + 2] * 2) * 0.012;
      pos[o + 2] = rest[o + 2] + (flat[o + 2] - rest[o + 2]) * k + rest[o + 2] * lift * 0.35;
    }
    normals(pos, nor, N, N);
    // 시점: 싸여 있을 땐 옆에서, 펼치면 위에서 내려다본다
    const e = smooth(t), pitch = 0.42 + e * 0.62, yaw = 0.5 + Math.sin(s * 0.5) * 0.12 * (1 - e) - e * 0.28, asp = w / h;
    const dist = (4.7 + e * 0.75 + Math.sin(Math.PI * t) * 1.5) * Math.max(1, 1.12 / asp), ty = 0.56 * (1 - e), ey = [Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist];
    const zx = ey[0] / dist, zy = (ey[1] - ty) / dist, zz = ey[2] / dist, xl = Math.hypot(zz, zx), xx = zz / xl, xz = -zx / xl, yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    const F = 1 / Math.tan(0.26), A = F / asp, zn = 0.5, zf = 20, c = (zf + zn) / (zn - zf), d = (2 * zf * zn) / (zn - zf);
    const tx = -(xx * ey[0] + xz * ey[2]), tyy = -(yx * ey[0] + yy * ey[1] + yz * ey[2]), tz = -(zx * ey[0] + zy * ey[1] + zz * ey[2]);
    gl!.uniformMatrix4fv(uM, false, [A * xx, F * yx, c * zx, -zx, 0, F * yy, c * zy, -zy, A * xz, F * yz, c * zz, -zz, A * tx, F * tyy, c * tz + d, -tz]);
    gl!.uniform3f(uE, ey[0], ey[1], ey[2]);
    // 바닥 그림자
    const g = 1.1 + e * 0.55; [[-g, -g], [g, -g], [-g, g], [g, g]].forEach(([a, b], i) => sq.set([a + 0.1, -0.03, b - 0.05], i * 3));
    gl!.uniform1f(uMode, 1); gl!.bindBuffer(gl!.ARRAY_BUFFER, sP); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, sq); bind(sP, sP, sU); gl!.depthMask(false); gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4); gl!.depthMask(true);
    gl!.uniform1f(uMode, 0);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bP); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, pos); gl!.bindBuffer(gl!.ARRAY_BUFFER, bN); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, nor);
    bind(bP, bN, bU); gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, bI); gl!.drawElements(gl!.TRIANGLES, idx.length, gl!.UNSIGNED_SHORT, 0);
    const kk = 1 - smooth(t * 4);
    if (kk > 0.01) {
      for (let j = 0, q = 0; j <= KA; j++) for (let i = 0; i <= KB; i++, q++) {
        const a = (j / KA) * Math.PI * 2, b = (i / KB) * Math.PI * 2, r = 0.085 * kk * (1 + 0.12 * Math.sin(a * 6 + b * 2)), R = 0.115;
        kp.set([Math.cos(a) * (R + r * Math.cos(b)), 0.985 + r * 1.15 * Math.sin(b) + Math.sin(a) * 0.03, Math.sin(a) * (R + r * Math.cos(b))], q * 3); ku.set([0.46 + 0.02 * Math.cos(a), 0.48 + 0.02 * Math.sin(b)], q * 2);
      }
      normals(kp, kn, KB, KA);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, kP); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, kp); gl!.bindBuffer(gl!.ARRAY_BUFFER, kN); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, kn); gl!.bindBuffer(gl!.ARRAY_BUFFER, kU); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, ku);
      bind(kP, kN, kU); gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, kI); gl!.drawElements(gl!.TRIANGLES, ki.length, gl!.UNSIGNED_SHORT, 0);
    }
  }
  function frame(now: number) {
    raf = 0; if (dead) return;
    if (anim) { const k = Math.min(1, (now - anim.at) / anim.ms); t = anim.from + (anim.to - anim.from) * k; dirty = true; if (k === 1) { const f = anim.done; anim = null; f(); } }
    if (dirty || !still) { draw(now); dirty = false; }
    if (visible && !document.hidden && (!still || anim)) kick();
  }
  const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) kick(); }); io.observe(cv);
  const ro = new ResizeObserver(() => { dirty = true; kick(); }); ro.observe(cv);
  const vis = () => { if (!document.hidden) kick(); }; document.addEventListener('visibilitychange', vis);
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; cv.dataset.lost = '1'; anim?.done(); anim = null; });
  const go = (to: number, ms: number) => new Promise<void>((res) => {
    anim?.done(); anim = null;
    if (dead || still || t === to || !visible || document.hidden) { t = to; dirty = true; kick(); res(); return; }
    anim = { from: t, to, at: performance.now(), ms: Math.max(1, ms * Math.abs(to - t)), done: res }; kick();
  });
  kick();
  return {
    open: (ms = 1500) => go(1, ms), close: (ms = 700) => go(0, ms),
    setPatches: (cs, hot = -1) => { if (!dead) { upload(cs, hot); dirty = true; kick(); } },
    destroy: () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', vis); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

/** 네 묶음 색(몸과 잠, 입맛, 집안일, 나들이와 취향) 뒤에 옅은 조각들 */
export const GROUP_COLORS = ['#9cc7a4', '#f0c869', '#9fb0d8', '#e3a3a0', '#fff8ea', '#344b70', '#ffe9b0', '#c93f37', '#cfe9d9'];
/** WebGL이 없으면 미리 그려 둔 두 장(싼 것, 편 것)으로 대신한다. */
export function mountBojagi(cv: HTMLCanvasElement, opts: { t?: number; hot?: number } = {}): Bojagi {
  const b = createBojagi(cv, GROUP_COLORS, opts);
  if (b) return b;
  const show = async (open: boolean) => { cv.style.background = `url(/bojagi${open ? '-open' : ''}.webp) center / contain no-repeat`; };
  show(!!opts.t);
  return { open: () => show(true), close: () => show(false), setPatches: () => {}, destroy: () => {} };
}
