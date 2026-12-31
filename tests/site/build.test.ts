import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { loadGiftCats, loadMoreCats } from '../../src/lib/genrank/load';
import { genrankEntityUrl } from '../../src/lib/genrank/links';

const all = loadGiftCats();
const html = (p: string) => readFileSync(`dist/${p}`, 'utf8');

beforeAll(() => { execSync('npx astro build', { stdio: 'ignore', env: { ...process.env, PUBLIC_PICKBOX_LIVE: '1' } }); }, 180_000);

describe('built site', () => {
  it('index has 출처 link to GenRank home', () => {
    expect(html('index.html')).toMatch(/<a[^>]+href="https:\/\/www\.genrank\.com\/ko-kr"[^>]*>출처: GenRank\.com<\/a>/);
  });
  it('첫 화면의 HTML에 AI가 답한 이름과 겹칠 확률, 측정한 날이 들어 있다', () => {
    const h = html('index.html');
    const s = h.slice(h.indexOf('id="demo"'), h.indexOf('id="mk"'));
    expect(s).toContain('예시'); expect(s).toContain('가상 인물'); expect(s).toContain('단서는 다른데 같은 추천 이름'); expect(s.match(/24번 중 \d+번/g)!.length).toBe(2); expect(s).toMatch(/\d{4}\.\d\d\.\d\d~\d\d\.\d\d 측정/);
    expect(s.match(/href="https:\/\/www\.genrank\.com\/ko-kr\/q\//g)!.length).toBe(2);
    expect(s).not.toContain('%'); // 77%, 27%는 첫 화면이 아니라 계산법과 함께 /overlap에 둔다
    expect(html('overlap/index.html').match(/<li[^>]* data-aud=/g)!.length).toBeGreaterThan(60); expect(existsSync('dist/og/overlap.png')).toBe(true);
  });
  it('겹침 추정치 옆에 가정, 분모, 한계, 질문 원문이 있다', () => {
    const h = html('overlap/index.html'), s = h.slice(h.indexOf('class="model"'), h.indexOf('</section>', h.indexOf('class="model"')));
    for (const w of ['세 사람이 같은 추천 이름을 볼 가능성', '모형 추정치', '서로 독립적으로 질문한다고 가정', '실제 구매 중복률이나 pickbox로 줄인 비율이 아니에요', '분모', '한계']) expect(s).toContain(w);
    expect(s.match(/genrank\.com\/ko-kr\/q\//g)!.length).toBe(24);
  });
  it('제목과 설명에 코드 조각이 그대로 나오지 않는다', () => {
    for (const p of ['index.html', 'overlap/index.html', 'solo/index.html', 'example/index.html', 'book/index.html', 'about/index.html'])
      for (const m of html(p).matchAll(/<title>[^<]*|<meta (?:name|property)="[^"]*(?:title|description)" content="[^"]*/g)) expect(m[0], p).not.toMatch(/[{}]|undefined|NaN/);
  });
  it('운영 배포는 서버 주소를 여는 표시를 단다', () => {
    expect(JSON.parse(readFileSync('vercel.json', 'utf8')).buildCommand).toBe('PUBLIC_PICKBOX_LIVE=1 npm run build');
  });
  it('빌드한 사이트에는 방을 만들 서버 주소가 들어 있고 개발 경고는 없다', () => {
    for (const f of ['index.html', 'r/index.html']) { expect(html(f)).toMatch(/"?SUPABASE_URL"?\s*[:=]\s*"https:\/\//); expect(html(f)).not.toContain('개발 모드:'); }
  });
  it('every category page exists', () => {
    for (const c of [...all, ...loadMoreCats()]) {
      expect(existsSync(`dist/c/${c.consensus.key}/index.html`)).toBe(true);
      expect(html('c/index.html')).toContain(`href="/c/${c.consensus.key}"`);
    }
    // 끝에 /가 붙은 주소도 열려야 하고, 있는 품목을 다른 곳으로 돌려보내면 안 된다
    const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
    expect(v.trailingSlash).toBe(false); expect(v.redirects.filter((r: { source: string }) => r.source.startsWith('/c/'))).toEqual([]);
  });
  it('category page has no scripts except JSON-LD', () => {
    const h = html(`c/${all[0].consensus.key}/index.html`);
    const scripts = h.match(/<script[^>]*>/g) ?? [];
    expect(scripts.every((s) => s.includes('application/ld+json'))).toBe(true);
  });
  it('brand link href equals genrankEntityUrl(slug)', () => {
    const c = all[0].consensus;
    const b = c.brands.find((x) => x.bucket !== 'none')!;
    expect(html(`c/${c.key}/index.html`)).toContain(`href="${genrankEntityUrl(b.slug)}"`);
  });
  it('shows raw counts beside rates', () => {
    const c = all[0].consensus;
    const p = c.brands.find((x) => x.bucket !== 'none')!.picks[0];
    expect(html(`c/${c.key}/index.html`)).toContain(`${p.mentions}/${p.trials}`);
  });
});

describe('verdict pages', () => {
  const c = all[0].consensus;
  const b = c.brands.find((x) => x.bucket !== 'none')!;
  const path = `c/${c.key}/b/${encodeURIComponent(b.slug)}/index.html`;
  it('verdict page exists with og:image absolute URL', () => {
    const h = readFileSync(`dist/${decodeURIComponent(path)}`, 'utf8');
    expect(h).toMatch(/<meta property="og:image" content="https?:\/\/[^"]+\/og\/[^"]+\.png"/);
    expect(h).toContain(`AI ${b.activeModels}곳 중 ${b.pickedCount}곳이 꼽았어요`);
  });
  it('og png file is emitted', () => {
    expect(existsSync(`dist/og/${c.key}/${decodeURIComponent(encodeURIComponent(b.slug))}.png`)).toBe(true);
  });
  it('no verdict page for bucket none', () => {
    const n = c.brands.find((x) => x.bucket === 'none');
    if (n) expect(existsSync(`dist/c/${c.key}/b/${n.slug}/index.html`)).toBe(false);
  });
  it('slug with spaces or hangul builds to a valid path', () => {
    const odd = all.flatMap((x) => x.consensus.brands.filter((y) => y.bucket !== 'none' && /[^a-z0-9-]/.test(y.slug)).map((y) => [x.consensus.key, y.slug]))[0];
    if (odd) expect(existsSync(`dist/c/${odd[0]}/b/${odd[1]}/index.html`)).toBe(true);
  });
});

describe('seo and legal', () => {
  const pages = () => {
    const out: string[] = [];
    const walk = (d: string) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) walk(p); else if (f.name.endsWith('.html')) out.push(p); } };
    walk('dist'); return out;
  };
  it('robots, sitemap and llms.txt exist', () => {
    for (const f of ['robots.txt', 'sitemap-index.xml', 'llms.txt']) expect(existsSync(`dist/${f}`)).toBe(true);
    expect(readFileSync('dist/robots.txt', 'utf8')).toContain('Sitemap:');
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain('출처: GenRank.com');
  });
  it('every page has canonical and JSON-LD', () => {
    for (const p of pages()) {
      const h = readFileSync(p, 'utf8');
      expect(h, p).toContain('rel="canonical"');
      expect(h, p).not.toMatch(/rel="canonical" href="https:\/\/[^"/]+\/[^"]+\/"/); // 서버가 끝 빗금 없는 주소로 넘기므로 대표 주소에도 없다
      expect(h, p).toContain('application/ld+json');
    }
  });
  it('every img has alt', () => {
    for (const p of pages()) for (const tag of readFileSync(p, 'utf8').match(/<img[^>]*>/g) ?? []) expect(tag, p).toMatch(/alt="[^"]+"|class=\\?"gi\\?"[^>]* alt=\\?"\\?"/);
  });
  it('사이트 안 링크와 혼자 고르기의 질문 링크가 모두 있는 쪽으로 간다', () => {
    const bad = new Set<string>(), ok = (h: string) => { const u = decodeURIComponent(h.split(/[?#]/)[0]); return existsSync(`dist${u}`) && !!u.match(/\.\w+$/) || existsSync(`dist${u.replace(/\/$/, '')}/index.html`) || existsSync(`dist${u}.html`); };
    for (const p of pages()) for (const [, h] of readFileSync(p, 'utf8').matchAll(/href="(\/[^"/][^"]*|\/)"/g)) if (!h.includes('${') && !ok(h)) bad.add(h);
    const solo = readFileSync('dist/solo/index.html', 'utf8');
    for (const [, cat, q] of solo.matchAll(/"cat":"([^"]+)","q":"([^"]+)"/g)) if (!ok(`/c/${cat}/q/${q}`)) bad.add(`/c/${cat}/q/${q}`);
    expect([...bad]).toEqual([]);
  });
  it('legal and about pages exist', () => {
    for (const f of ['about', 'terms', 'privacy']) expect(existsSync(`dist/${f}/index.html`)).toBe(true);
  });
});
