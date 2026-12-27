// PROTOTYPE: renders the frames of direction C with headless Chrome while the dev server runs.
// node prototypes/c/render.mjs <samples> [frame...]   PW = path to playwright-core
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PW);
const [samples = '40', ...only] = process.argv.slice(2);
const out = new URL('./frames/', import.meta.url);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('error', e.message));
page.on('console', m => m.type() === 'error' && console.log(m.text()));
await page.goto('http://localhost:4390/c/render.html');
await page.waitForFunction(() => window.ready, null, { timeout: 15000 });
const total = await page.evaluate(() => window.total);
const list = only.length ? only.map(Number) : Array.from({ length: total }, (_, i) => i);
const start = Date.now();
let size = 0;
for (const f of list) {
  const bytes = Buffer.from(await page.evaluate(([n, s]) => window.frame(n, s), [f, Number(samples)]), 'base64');
  size += bytes.length;
  writeFileSync(new URL(`${String(f).padStart(3, '0')}.webp`, out), bytes);
}
console.log(`${list.length} of ${total} frames, ${Date.now() - start} ms, ${Math.round(size / 1024)} KB`);
await browser.close();
