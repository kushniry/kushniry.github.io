// Перевірка сайту з справжнім сервером: сторінки сайту беремо з цієї папки, але браузер вважає, що вони
// відкриті з https://kushniry.github.io (як після запуску), тож запити до сервера йдуть з правильного сайту.
// node tools/prod-check.js [phone|desk]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeIndex } from './shots-index.js';

const kind = process.argv[2] || 'phone', phone = kind === 'phone';
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = new URL('../shots/', import.meta.url);
for (const f of fs.readdirSync(dir)) if (f.startsWith('prod-' + kind)) fs.rmSync(new URL(f, dir));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 } });
await ctx.route('https://kushniry.github.io/**', (route) => {
  const p = new URL(route.request().url()).pathname;
  const file = path.join(SITE, p === '/' ? 'index.html' : p);
  if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
  route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
});
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('ПОМИЛКА', e.message));
let n = 0, bad = 0;
async function check(name) {
  await page.waitForTimeout(1200);
  // фото вантажаться з сервера: даємо до 8 с, а потім рахуємо, скільки видимих так і не з'явилося
  await page.waitForFunction(() => [...document.querySelectorAll('#faces .md:not(.dim) img')].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  const r = await page.evaluate(() => window.PROBE());
  const ph = await page.evaluate(() => { const a = [...document.querySelectorAll('#faces .md:not(.dim) img')].filter((i) => { const b = i.getBoundingClientRect(); return b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight; }); return [a.filter((i) => i.complete && i.naturalWidth > 0).length, a.length]; });
  const fail = r.drift || r.overlaps.length || r.clipped.length || r.onFaces.length || r.tight.length || r.hidden.length || r.covered.length || r.smallChain || (phone && r.minFace !== null && r.minFace < 44) || ph[0] < ph[1];
  if (fail) bad++;
  const file = 'prod-' + kind + '-' + String(++n).padStart(2, '0') + '-' + name + '.png';
  await page.screenshot({ path: fileURLToPath(new URL(file, dir)) });
  console.log((fail ? '✗ ' : '✓ ') + file, 'фото ' + ph[0] + '/' + ph[1], JSON.stringify({ k: r.k, зсув: r.drift, підписів: r.labels, накладання: r.overlaps, обрізані: r.clipped, наОбличчях: r.onFaces, тісно: r.tight, неВидно: r.hidden }));
}
const ready = () => page.waitForFunction(() => window.APP && document.getElementById('loading').classList.contains('gone'), null, { timeout: 20000 });
await page.goto('https://kushniry.github.io/'); await ready();
console.log('людей з сервера:', await page.evaluate(() => window.APP.P.length));
await check('хто-ви');
await page.click('#who-skip'); await check('огляд');
const B = await page.evaluate(() => window.APP.T.B.map((b) => b.i));
await page.locator('.pq.on[data-key="b' + B[3] + '"]').click(); await check('гілка');
if (phone) { const f = await page.evaluate((b) => window.APP.F.kids(b)[0], B[3]); await page.locator('.pq.on[data-key="f' + f + '"]').click(); await check('родина'); }
const someone = await page.evaluate(() => [...window.APP.focus()].find((i) => window.APP.P[i].g >= 3));
await page.evaluate((i) => window.APP.select(i), someone); await check('картка-без-мене');
// «я» — людина з ключем 127; лінія до голови іншої гілки
await page.evaluate(() => { localStorage.setItem('kushniry-me', '127'); });
await page.goto('https://kushniry.github.io/'); await ready();
await page.click('#find-me'); await check('знайти-мене');
await page.evaluate((b) => window.APP.select(b), B[0]); await check('лінія');
// без мережі: дерево з копії в браузері
await ctx.route('https://kushniry-api.kushniry.workers.dev/tree', (r) => r.abort());
await page.goto('https://kushniry.github.io/'); await ready();
console.log('без сервера дерево відкрилося з копії:', await page.evaluate(() => window.APP.P.length), 'людей');
console.log(bad ? 'НЕ ПРОЙШЛО: ' + bad : 'УСЕ ГАРАЗД');
await browser.close();
writeIndex();
