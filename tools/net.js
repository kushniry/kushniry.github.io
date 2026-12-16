// Повільний інтернет, повторний вхід без мережі, сервер не відповідає, старий браузер. Потрібен запущений `npm run dev`.
//   node tools/net.js
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { writeIndex } from './shots-index.js';

const URL0 = 'http://127.0.0.1:8787/';
const shot = (p, n) => p.screenshot({ path: fileURLToPath(new URL('../shots/mob-мережа-' + n + '.png', import.meta.url)) });
const b = await chromium.launch({ channel: 'chrome' });
const out = [];
let bad = 0;
const ok = (c, t) => { out.push((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
const phone = () => b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const ready = (p, timeout = 60000) => p.waitForFunction(() => window.APP && document.getElementById('loading').classList.contains('gone'), null, { timeout });
// «повільний 3G»: 400 мс затримки, 50 КБ/с
async function slow(p) {
  const s = await p.context().newCDPSession(p);
  await s.send('Network.enable');
  await s.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 25_000 });
}

// 1. Перший вхід на повільному інтернеті
let ctx = await phone(), p = await ctx.newPage();
await slow(p);
let t0 = Date.now();
await p.goto(URL0, { waitUntil: 'commit' });
await p.waitForTimeout(3000); await shot(p, '1-повільно-3с');
const msg = await p.textContent('#loading');
await ready(p);
const first = (Date.now() - t0) / 1000;
ok(first < 30, 'повільний інтернет, перший вхід: дерево за ' + first.toFixed(1) + ' с (напис: «' + msg.trim() + '»)');
await p.click('#who-skip');
t0 = Date.now();
await p.waitForFunction(() => [...document.querySelectorAll('.md img')].every((i) => i.complete), null, { timeout: 120000 }).catch(() => {});
const photos = await p.evaluate(() => { const a = [...document.querySelectorAll('.md img')]; return a.filter((i) => i.complete && i.naturalWidth).length + '/' + a.length; });
out.push('  фото на повільному інтернеті: ' + photos + ' ще за ' + ((Date.now() - t0) / 1000).toFixed(1) + ' с');
await shot(p, '2-повільно-готово');
await p.evaluate(() => window.APP.setMe(window.APP.byKey.get('127')));

// 2. Повторний вхід на тому ж повільному інтернеті: дерево з копії, «Хто ви?» не питаємо
t0 = Date.now();
await p.reload({ waitUntil: 'commit' });
await ready(p);
const again = (Date.now() - t0) / 1000;
ok(again < first + 1, 'повторний вхід на повільному: ' + again.toFixed(1) + ' с');
ok(await p.isHidden('#who'), 'повторно «Хто ви?» не питаємо');
await shot(p, '3-повторно');

// 3. Без мережі до сервера: дерево з копії в браузері
await p.route('**/api/**', (r) => r.abort());
await p.reload();
await ready(p, 20000).then(() => ok(true, 'сервер не відповідає: дерево з копії в браузері'), () => ok(false, 'сервер не відповідає: дерево не відкрилось'));
await ctx.close();

// 4. Сервер не відповідає і копії немає: зрозумілий напис, а не вічне «Завантажуємо»
ctx = await phone(); p = await ctx.newPage();
await p.route('**/api/**', (r) => r.abort());
await p.goto(URL0);
await p.waitForFunction(() => /Не вдалося/.test(document.getElementById('loading').textContent), null, { timeout: 40000 }).then(() => ok(true, 'без сервера й копії: напис «Не вдалося завантажити дерево…»'), () => ok(false, 'без сервера й копії немає напису'));
await shot(p, '4-без-сервера');
await ctx.close();

// 5. Шрифти не завантажились: дерево однаково відкривається
ctx = await phone(); p = await ctx.newPage();
await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
await p.goto(URL0);
await ready(p, 15000).then(() => ok(true, 'без шрифтів дерево відкривається'), () => ok(false, 'без шрифтів дерево не відкрилось'));
await ctx.close();

// 6. Старий браузер (немає ResizeObserver, як у Safari до 13.1): напис, що робити
ctx = await phone(); p = await ctx.newPage();
await p.addInitScript(() => { delete window.ResizeObserver; });
await p.goto(URL0);
await p.waitForTimeout(800);
ok(await p.isVisible('#old') && await p.isHidden('#loading'), 'старий браузер: напис «Цей браузер застарий…»');
await shot(p, '5-старий-браузер');
await ctx.close();

await b.close();
writeIndex();
console.log(out.join('\n') + (bad ? '\n\nВАД: ' + bad : '\n\nУСЕ ГАРАЗД'));
process.exit(bad ? 1 : 0);
