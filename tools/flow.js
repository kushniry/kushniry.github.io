// Повний шлях нової людини й виправлення на локальних Worker'ах:
// форма на сайті → «Чекають» в адмінці → погодження → людина на дереві без правок коду → повернення (прибирання слідів).
// Нові люди вигадані («Пробна»); справжні — лише за ключами плаката. Знімки — у shots/ (не в репозиторії).
//   node tools/flow.js [http://127.0.0.1:8788] [http://127.0.0.1:8789]
import { chromium } from 'playwright';
import { writeIndex } from './shots-index.js';

const API = process.argv[2] || 'http://127.0.0.1:8788', ADMIN = process.argv[3] || 'http://127.0.0.1:8789';
const SITE = 'http://127.0.0.1:8787/?api=' + encodeURIComponent(API);
const b = await chromium.launch({ channel: 'chrome' });
const bad = [];
const ok = (cond, what) => { console.log((cond ? '  так  ' : '  НІ   ') + what); if (!cond) bad.push(what); };

async function open(vp, url) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => bad.push('помилка сторінки: ' + e.message));
  await p.goto(url);
  return p;
}
const PHONE = { width: 390, height: 844 }, DESK = { width: 1280, height: 860 };
const shot = (p, name) => p.screenshot({ path: 'shots/' + name + '.png' });
const id = (p, key) => p.evaluate((k) => window.APP.byKey.get(k), key);
const select = async (p, key) => { await p.evaluate((i) => window.APP.select(i, 0), await id(p, key)); await p.waitForTimeout(300); };
const more = async (p) => { if (await p.$('[data-act=more]')) await p.click('[data-act=more]'); };

// фото для заявки: знімок шматка сторінки як JPEG
const photo = async (p) => ({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await p.screenshot({ type: 'jpeg', clip: { x: 0, y: 0, width: 300, height: 380 } }) });

// ---------- 1. сайт: «Мене тут немає», нова людина, виправлення
let p = await open(PHONE, SITE);
await p.waitForSelector('#who:not([hidden])');
await p.click('#who-none');
await p.waitForSelector('#add:not([hidden])');
await shot(p, 'flow-phone-1-nobody');
ok(await p.textContent('#add-send') === 'Оберіть, чия це рідня', 'без людини кнопка підказує обрати, чия це рідня');
await p.fill('#add-aq', await p.evaluate(() => { const q = window.APP.P[window.APP.byKey.get('127')]; return q.n + ' ' + q.f; })); // справжніх людей у скрипті не називаємо
await p.waitForSelector('#add-found button');
await p.click('#add-x, .add-x');
await p.evaluate(() => window.APP.setMe(window.APP.byKey.get('127')));
await p.waitForTimeout(700);
await more(p);
await p.click('[data-act=add]');
await p.waitForSelector('#add:not([hidden])');
ok((await p.textContent('#add-send')) === 'Впишіть ім’я', 'кнопка підказує: «Впишіть ім’я»');
await p.click('.add-chev');
await shot(p, 'flow-phone-2-kinds');
await p.click('[data-kind="Донька"]');
await p.fill('#add-n', 'Злата');
ok(/[іїя]вна$/.test(await p.inputValue('#add-o')), 'по батькові для доньки підставилось саме');
await p.fill('#add-f', 'Пробна');
await p.type('#add-b', '01022024');
ok(await p.inputValue('#add-b') === '01.02.2024', 'крапки в даті ставляться самі');
await p.setInputFiles('#add-file', await photo(p));
await p.waitForTimeout(400);
ok((await p.textContent('#add-send')) === 'Надіслати на погодження', 'усе заповнено — можна надсилати');
await shot(p, 'flow-phone-3-filled');
await p.click('#add-send');
await p.waitForSelector('.add-done', { timeout: 20000 });
await shot(p, 'flow-phone-4-sent');
ok(true, 'заявку надіслано');
await p.click('.add-done [data-act=close]');

await select(p, '23');
await more(p);
await p.click('[data-act=fix]');
await p.waitForSelector('#add:not([hidden])');
await p.fill('#add-b', '');
await p.type('#add-b', '02021950');
await p.fill('.add-form textarea', 'Пробний коментар: дата інша');
await shot(p, 'flow-phone-5-fix');
await p.click('#add-send');
await p.waitForSelector('.add-done', { timeout: 20000 });
ok(true, 'виправлення надіслано');
const fixWas = await p.evaluate((i) => window.APP.P[i].b, await id(p, '23'));
await p.context().close();

// форма на комп'ютері
p = await open(DESK, SITE);
await p.waitForSelector('#who:not([hidden])');
await p.evaluate(() => window.APP.setMe(window.APP.byKey.get('127')));
await p.waitForTimeout(700);
await p.click('[data-act=add]');
await p.waitForSelector('#add:not([hidden])');
await p.fill('#add-rel', 'брат');
await p.fill('#add-n', 'Остап');
await shot(p, 'flow-desk-1-form');
await p.context().close();

// ---------- 2. адмінка: погодити обидві (спершу — як це виглядає на телефоні)
p = await open(PHONE, ADMIN);
await p.waitForSelector('#side .row');
await p.screenshot({ path: 'shots/admin-phone-1-list.png', fullPage: true });
await p.context().close();
p = await open(DESK, ADMIN);
await p.waitForSelector('#side .row');
const row = async (txt) => { const r = p.locator('#side .row', { hasText: txt }).first(); await r.click(); await p.waitForTimeout(300); };
await row('Злата Пробна');
ok(await p.getAttribute('[data-role=ds]', 'aria-pressed') === 'true', 'адмінка сама обрала «Донька»');
await shot(p, 'flow-desk-2-admin-add');
await p.click('#approve');
await p.waitForSelector('#msg.good');
ok((await p.textContent('#msg')).startsWith('Погоджено'), 'погоджено: ' + await p.textContent('#msg'));
await row('Тут помилка');
ok(await p.$('label.changed input[data-f=b]') !== null, 'видно, що змінено дату (було → стане)');
await shot(p, 'flow-desk-3-admin-fix');
await p.click('#approve');
await p.waitForSelector('#msg.good');
await shot(p, 'flow-desk-4-admin-done');
await p.context().close();

// ---------- 3. сайт: нова людина на дереві, виправлення на місці
p = await open(PHONE, SITE);
await p.evaluate(() => localStorage.setItem('kushniry-seen', '1'));
await p.reload();
await p.waitForFunction(() => window.APP);
const got = await p.evaluate(() => { const A = window.APP, z = A.P.find((q) => q.n === 'Злата' && q.f === 'Пробна'); return z && { par: A.P[z.par].key, ph: z.ph, id: z.id, n: A.P.length, b23: A.P[A.byKey.get('23')].b }; });
ok(!!got, 'Злата Пробна є на дереві');
ok(got && got.par === '127', 'її батько — людина 127');
ok(got && got.ph === 1, 'з фото із заявки');
ok(got && got.b23 === '02.02.1950', 'виправлення дати на місці');
await p.evaluate((i) => window.APP.select(i, 0), got.id);
await p.waitForTimeout(500);
const img = await p.evaluate((i) => { const im = window.APP.faceEl.get(i).querySelector('img'); return im && im.complete && im.naturalWidth > 0; }, got.id);
ok(img, 'фото нової людини показується на дереві');
const probe = await p.evaluate(() => window.PROBE());
ok(probe.drift === 0 && !probe.overlaps.length, 'портрети на місці, підписи не накладаються');
await shot(p, 'flow-phone-6-on-tree');
await p.context().close();

// ---------- 3б. адмінка: «Люди» — пошук, правка, фото, прибирання
for (const [vp, nm] of [[DESK, 'admin-desk-5-people'], [PHONE, 'admin-phone-2-people']]) {
  p = await open(vp, ADMIN);
  await p.waitForSelector('#tabs');
  await p.click('[data-tab=people]');
  const who = await p.evaluate(async () => (await (await fetch('/api/tree')).json()).P.find((q) => q.key === '23').n);
  await p.fill('#pq', who);
  await p.locator('#pl .row').first().click();
  await p.waitForSelector('[data-act=save]');
  ok(await p.$('[data-act=remove]') === null, 'людину з дітьми прибрати не можна — кнопки немає');
  await p.screenshot({ path: 'shots/' + nm + '.png', fullPage: vp === PHONE });
  await p.context().close();
}

// ---------- 4. прибрати сліди: повернути обидві заявки на розгляд і відхилити
p = await open(DESK, ADMIN);
await p.waitForSelector('#tabs');
await p.click('[data-tab=ok]');
for (const t of ['Тут помилка', 'Злата Пробна']) {
  await p.waitForTimeout(300);
  await row(t);
  await p.click('[data-act=wait]');
  await p.waitForSelector('#msg.good');
}
await p.click('[data-tab=wait]');
for (const t of ['Тут помилка', 'Злата Пробна']) { await p.waitForTimeout(300); await row(t); await p.click('[data-act=no]'); await p.waitForSelector('#msg.good'); }
await p.context().close();
p = await open(PHONE, SITE);
await p.waitForFunction(() => window.APP);
const after = await p.evaluate(() => ({ n: window.APP.P.length, z: window.APP.P.some((q) => q.f === 'Пробна'), b23: window.APP.P[window.APP.byKey.get('23')].b }));
ok(after.n === got.n - 1 && !after.z, 'після повернення людини на дереві немає');
ok(after.b23 === fixWas, 'дата повернулась як була');
await p.context().close();

await b.close();
writeIndex();
console.log(bad.length ? '\nВАДИ: ' + bad.length + '\n' + bad.join('\n') : '\nУСЕ ГАРАЗД');
process.exit(bad.length ? 1 : 0);
