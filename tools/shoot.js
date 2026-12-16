// Знімки й перевірки після кожного натискання. Потрібен запущений `npm run dev`.
// node tools/shoot.js [phone|desk] [адреса]
import { chromium } from 'playwright';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeIndex } from './shots-index.js';

const kind = process.argv[2] || 'phone';
const url = process.argv[3] || 'http://127.0.0.1:8787/?extra';
const dir = new URL('../shots/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
for (const f of fs.readdirSync(dir)) if (f.startsWith(kind + '-')) fs.rmSync(new URL(f, dir)); // старі знімки цього розміру
const phone = kind === 'phone';
const browser = await chromium.launch({ channel: 'chrome' }); // встановлений Chrome, без окремого завантаження
const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('ПОМИЛКА', e.message));
const open = async () => {
  await page.goto(url);
  await page.waitForFunction(() => window.APP && document.getElementById('loading').classList.contains('gone'));
  await page.waitForTimeout(1200);
};

let n = 0, bad = 0;
async function check(name) {
  await page.waitForTimeout(900);
  const r = await page.evaluate(() => window.PROBE());
  const file = kind + '-' + String(++n).padStart(2, '0') + '-' + name + '.png';
  await page.screenshot({ path: fileURLToPath(new URL(file, dir)) });
  const fail = r.drift !== 0 || r.overlaps.length || r.clipped.length || r.onFaces.length || r.tight.length || r.hidden.length || r.covered.length || r.smallChain || (r.minFace !== null && r.minFace < 44 && phone);
  if (fail) bad++;
  console.log((fail ? '✗ ' : '✓ ') + file, JSON.stringify({ k: r.k, зсув: r.drift, підписів: r.labels, накладання: r.overlaps, обрізані: r.clipped, наОбличчях: r.onFaces, цілей: r.targets, найменшийПортрет: r.minFace, тісно: r.tight, неВидно: r.hidden, закриті: r.covered, малийЛанцюжок: r.smallChain }));
}
// справжніх людей називаємо тільки ключем (номером на плакаті), а вигаданих (прізвище «Пробний») — на ім'я
const id = (who) => page.evaluate((w) => window.APP.P.find((p) => (/^\d+$/.test(w) ? p.key === w : p.n === w && /^Пробн/.test(p.f))).id, who);
const fam = async (name) => page.evaluate((i) => window.APP.famRoot(i), await id(name));
const tapKey = async (key) => { await page.locator('.pq.on[data-key="' + key + '"]').click(); };
// натискаємо туди, де портрет на екрані, як палець
const tapFace = async (i) => { const [x, y] = await page.evaluate((i) => { const n = window.APP.at.get(i), v = window.APP.view.v; return [v.x + n.x * v.k, v.y + n.y * v.k]; }, i); await page.mouse.click(x, y); };
const find = async (text) => { await page.fill('#q', text); await page.waitForTimeout(150); await page.locator('#found button').first().click(); };
const closeCard = () => page.click('#card [data-act="close"]');
// на телефоні пошук і чіп є тільки в огляді: закрити картку й повернутися до всього дерева
const toTop = async () => { if (!phone) return; if (await page.isVisible('#card')) await closeCard(); for (let i = 0; i < 2; i++) if (await page.isVisible('#back')) { await page.click('#back'); await page.waitForTimeout(400); } await page.waitForTimeout(400); };

// 1. Перший вхід: «Хто ви?», потім «Просто подивитися» і рух деревом без «мене»
await open();
await check('хто-ви');
await page.click('#who-skip'); await page.waitForTimeout(300);
await check('огляд');
if (phone) {
  await tapKey('b' + await id('56')); await check('гілка-56');
  await tapKey('f' + await fam('Злата')); await check('родина-вигаданої-Злати');
  await page.click('#next'); await check('наступна-родина');
  await page.click('#back'); await check('назад-до-гілки');
  await page.click('#back'); await check('усе-дерево');
  await tapKey('b' + await id('82')); await check('гілка-82');
  await tapKey('f' + await fam('Ярослава')); await check('родина-вигаданої-Ярослави');
  await page.click('#back'); await page.click('#back'); await page.waitForTimeout(700);
  await tapKey('b' + await id('23')); await check('гілка-23');
  await tapFace(await id('Устим')); await check('родина-Устима');
  await tapFace(await id('Устим')); await check('картка-без-мене');
  await page.click('#card [data-act="more"]'); await check('картка-докладніше');
  await closeCard(); await check('закрито-назад-до-родини');
} else {
  for (const nm of ['56', '82', '137']) { await page.click('#all').catch(() => {}); await page.waitForTimeout(700); await tapKey('b' + await id(nm)); await check('гілка-' + nm); }
  await page.click('#all'); await page.waitForTimeout(700); await tapKey('b' + await id('56')); await page.waitForTimeout(700);
  await tapFace(await id('Злата')); await check('картка-без-мене');
  await closeCard(); await check('закрито-назад-до-гілки');
}

// 2. Обрати себе через чіп угорі (на телефоні він є в огляді)
if (phone) { await page.click('#back'); await page.click('#back'); await page.waitForTimeout(700); }
await page.click('#me'); await page.waitForTimeout(300);
await page.locator('#who-list [data-br]').first().click(); await check('хто-ви-гілка');
await page.fill('#who-q', 'Устим Пробний'); await page.waitForTimeout(200);
await page.locator('#who-list [data-pick]').first().click(); await check('я-обрано');

// 3. Лінія від мене до інших
await toTop(); await find('Злата Пробна'); await check('лінія-до-Злати');
await page.locator('#card .c-chain button').nth(1).click(); await check('лінія-крок-по-ланцюжку');
// натискання на притемнений портрет поруч вибирає саме цю людину
{
  const dim = await page.evaluate(() => { const A = window.APP, c = document.getElementById('card').getBoundingClientRect(), W = innerWidth, H = innerHeight; let best = -1, m = 1e9; for (const [id, b] of A.faceEl) { if (!b.classList.contains('dim')) continue; const r = b.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; if (x < 30 || y < 90 || x > W - 30 || y > H - 30 || (x > c.left && y > c.top && x < c.right && y < c.bottom)) continue; const d = Math.hypot(x - W / 3, y - H / 3); if (d < m) { m = d; best = id; } } return best; });
  await tapFace(dim); const got = await page.evaluate(() => window.APP.st.sel);
  if (got !== dim) { bad++; console.log('✗ натиснули на', dim, 'а вибрано', got); }
  await check('лінія-до-сусіда');
}
await closeCard(); await check('закрито');
if (phone) await toTop(); else { await page.click('#all').catch(() => {}); await page.waitForTimeout(700); }
await page.click('#find-me'); await check('знайти-мене');
await toTop(); await find('Тарас Пробний'); await check('лінія-до-Тараса');

console.log(bad ? 'НЕ ПРОЙШЛО: ' + bad : 'УСЕ ГАРАЗД');
await browser.close();

writeIndex();
