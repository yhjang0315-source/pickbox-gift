// 화면 캡처: 검토 루프용. 사용: npx tsx scripts/check/screens.ts <outDir> [path...]
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH ?? 'playwright');
import { spawn } from 'node:child_process';
const out = process.argv[2] ?? 'screens';
const paths = process.argv.slice(3).length ? process.argv.slice(3) : ['/'];
const srv = spawn('npx', ['astro', 'preview', '--port', '4329'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 3000));
const browser = await chromium.launch();
for (const [name, ctxOpt] of [['desktop', { viewport: { width: 1280, height: 900 } }], ['mobile', devices['iPhone 13']]] as const) {
  const ctx = await browser.newContext(ctxOpt as any);
  const page = await ctx.newPage();
  for (const p of paths) {
    await page.goto(`http://localhost:4329${p}`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${out}/${name}${p.replace(/\W+/g, '_')}.png`, fullPage: true });
  }
  await ctx.close();
}
await browser.close();
srv.kill();
