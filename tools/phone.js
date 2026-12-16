// Доведення телефона: малі екрани, великий шрифт (масштаб сторінки), Safari й Firefox, повільний інтернет, повторний вхід.
// Після кожного кроку — PROBE (полотно) і UI (кнопки, поля, підписи поза полотном). Потрібен запущений `npm run dev`.
//   node tools/phone.js [швидко]
import { chromium, webkit, firefox } from 'playwright';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeIndex } from './shots-index.js';

const URL0 = 'http://127.0.0.1:8787/?extra';
const quick = process.argv[2] === 'швидко', only = process.argv[3] ? process.argv[3].split(',') : null;
const dir = new URL('../shots/', import.meta.url);
for (const f of fs.readdirSync(dir)) if (f.startsWith('mob-')) fs.rmSync(new URL(f, dir));

// розміри: справжні телефони, а також 390 px із великим шрифтом (Chrome на Android збільшує сторінку: 130 % ≈ 300 px, 150 % ≈ 260 px)
const DEV = [
  ['chromium', 320, 568, 'малий'], ['chromium', 360, 640, 'android'], ['chromium', 375, 667, 'se'], ['chromium', 390, 844, 'основний'],
  ['chromium', 412, 915, 'великий'], ['chromium', 300, 650, 'шрифт130'], ['chromium', 260, 563, 'шрифт150'],
  ['webkit', 390, 844, 'safari'], ['webkit', 320, 568, 'safari-малий'], ['firefox', 390, 844, 'firefox'],
];
const ENGINES = { chromium, webkit, firefox };

// що бачить людина поза полотном: нічого не вилазить за екран, текст не обрізано, кнопки не дрібні
const UI = () => {
  const W = innerWidth, out = { overflowX: document.documentElement.scrollWidth > W + 1, off: [], clipped: [], small: [] };
  const shown = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let x = e; x; x = x.parentElement) { const cs = getComputedStyle(x); if (x.hidden || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; } return true; };
  const name = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) + ' «' + (e.innerText || e.value || e.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 28) + '»';
  const roots = document.getElementById('add').hidden ? ['#head', '#bar', '#nav', '#card', '#who'] : ['#add'];
  const els = document.querySelectorAll(roots.map((r) => [' button', ' input', ' textarea', ' label', ' h1', ' h2', ' p', ' b', ' small', ' .add-new b', ' .add-old b', ' .c-dates', ' #bar-t', ' .chip-t'].map((t) => r + t).join(',')).join(','));
  for (const e of els) {
    if (!shown(e) || e.closest('.add-trap') || e.classList.contains('sr') || e.type === 'file' || e.type === 'hidden') continue;
    const r = e.getBoundingClientRect();
    if (r.left < -1 || r.right > W + 1) out.off.push(name(e));
    const cs = getComputedStyle(e);
    if (!/INPUT|TEXTAREA/.test(e.tagName) && e.scrollWidth > e.clientWidth + 1 && (cs.overflow !== 'visible' || cs.textOverflow === 'ellipsis')) out.clipped.push(name(e));
    // обрізано предком з overflow:hidden (прокрутні блоки не рахуємо: там текст можна догорнути)
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x).overflow; if (/auto|scroll/.test(o)) break; if (!/hidden|clip/.test(o)) continue; const a = x.getBoundingClientRect(); if (r.top < a.top - 1 || r.bottom > a.bottom + 1 || r.left < a.left - 1 || r.right > a.right + 1) { out.clipped.push(name(e) + ' (краєм ' + name(x).split(' ')[0] + ')'); break; } }
    if (/BUTTON|INPUT|TEXTAREA/.test(e.tagName) && !e.closest('.c-chain') && (r.height < 43.5 || r.width < 43.5)) out.small.push(name(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
  }
  return out;
};
// вибрана гілка цілком у кадрі
const BRANCH = () => { const A = window.APP; if (A.st.mode !== 'branch' || A.st.sel >= 0) return []; const V = document.getElementById('crown-view').getBoundingClientRect(); return A.branchIds(A.st.br).filter((i) => { const r = A.faceEl.get(i).getBoundingClientRect(); return r.left < V.left - 1 || r.right > V.right + 1 || r.top < V.top - 1 || r.bottom > V.bottom + 1; }).map((i) => A.P[i].n); };

let bad = 0;
const report = [];
async function run([eng, w, h, tag]) {
  const b = await ENGINES[eng].launch(eng === 'chromium' ? { channel: 'chrome' } : {});
  const touch = eng !== 'firefox';
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(touch ? { isMobile: eng === 'chromium', hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  let n = 0;
  const check = async (step, { shot = true } = {}) => {
    await page.waitForTimeout(800);
    const over = await page.evaluate(() => !document.getElementById('add').hidden);
    const p0 = await page.evaluate(() => window.PROBE()), p = over ? { ...p0, overlaps: [], clipped: [], onFaces: [], tight: [], hidden: [], covered: [], minFace: null, smallChain: 0 } : p0;
    const u = await page.evaluate(UI), br = await page.evaluate(BRANCH);
    const probs = [];
    if (p.drift) probs.push('зсув ' + p.drift);
    for (const [k, t] of [['overlaps', 'накладання'], ['clipped', 'обрізані підписи'], ['onFaces', 'підписи на обличчях'], ['tight', 'тісно'], ['hidden', 'не видно на лінії'], ['covered', 'закриті']]) if (p[k].length) probs.push(t + ': ' + p[k].join('; '));
    if (p.minFace !== null && p.minFace < 44) probs.push('дрібний портрет ' + p.minFace);
    if (p.smallChain) probs.push('дрібний ланцюжок ' + p.smallChain);
    if (u.overflowX) probs.push('сторінка ширша за екран');
    if (u.off.length) probs.push('за краєм: ' + u.off.join('; '));
    if (u.clipped.length) probs.push('обрізано: ' + u.clipped.join('; '));
    if (u.small.length) probs.push('дрібні кнопки: ' + u.small.join('; '));
    if (br.length) probs.push('гілка не вся в кадрі: ' + br.length + ' людей');
    if (errs.length) probs.push('помилки: ' + errs.splice(0).join('; '));
    const file = 'mob-' + tag + '-' + String(++n).padStart(2, '0') + '-' + step + '.png';
    if (shot) await page.screenshot({ path: fileURLToPath(new URL(file, dir)) });
    if (probs.length) bad++;
    report.push((probs.length ? '✗ ' : '✓ ') + tag + ' ' + w + '×' + h + ' ' + step + (probs.length ? '\n     ' + probs.join('\n     ') : ''));
  };
  const id = (k) => page.evaluate((w) => window.APP.P.find((p) => (/^\d+$/.test(w) ? p.key === w : p.n === w && /^Пробн/.test(p.f))).id, k);
  const tap = (sel) => page.locator(sel).first().click();

  await page.goto(URL0);
  await page.waitForFunction(() => window.APP && document.getElementById('loading').classList.contains('gone'));
  await check('хто-ви');
  await tap('#who-skip');
  await check('огляд');
  for (const k of quick ? ['56'] : ['56', '82', '23']) {
    await tap('.pq.on[data-key="b' + await id(k) + '"]'); await check('гілка-' + k);
    const f = await page.evaluate(() => { const A = window.APP; return A.F.kids(A.st.br).sort((a, b) => A.fam(b).length - A.fam(a).length)[0]; });
    if (await page.isVisible('.pq.on[data-key="f' + f + '"]')) { await tap('.pq.on[data-key="f' + f + '"]'); await check('найбільша-родина-' + k); await tap('#back'); }
    await tap('#back'); await page.waitForTimeout(500);
  }
  // найдовше ім'я й прізвище — у картці
  const long = await page.evaluate(() => { const P = window.APP.P; return P.reduce((a, p) => ((p.n + p.o + p.f).length > (a.n + a.o + a.f).length ? p : a)).id; });
  await page.evaluate((i) => window.APP.select(i, 0), long); await check('картка-найдовше-ім’я');
  if (await page.isVisible('[data-act=more]')) { await tap('[data-act=more]'); await check('докладніше'); }
  await page.evaluate((i) => window.APP.setMe(i), await id('127'));
  await page.waitForTimeout(700); await check('знайти-мене');
  await page.evaluate((i) => window.APP.select(i, 0), await id('Тарас')); await check('лінія-далеко');
  // форма
  if (await page.isVisible('[data-act=more]')) await tap('[data-act=more]');
  await tap('[data-act=add]'); await page.waitForSelector('#add:not([hidden])');
  await check('форма');
  await page.click('.add-chev'); await check('форма-варіанти');
  await page.click('[data-kind="Дружина"]'); await page.fill('#add-n', 'Пробна'); await check('форма-заповнена', { shot: !quick });
  await page.click('.add-x');
  await page.evaluate(() => window.APP.close());
  if (await page.isVisible('[data-act=more]')) await tap('[data-act=more]');
  await page.evaluate((i) => window.APP.select(i, 0), await id('Тарас'));
  if (await page.isVisible('[data-act=more]')) await tap('[data-act=more]');
  await tap('[data-act=fix]'); await page.waitForSelector('#add:not([hidden])'); await check('тут-помилка');
  await page.click('.add-x');
  // повторний вхід: «Хто ви?» не питаємо, «я» пам'ятаємо
  await page.reload();
  await page.waitForFunction(() => window.APP && document.getElementById('loading').classList.contains('gone'));
  const again = await page.evaluate(() => ({ who: !document.getElementById('who').hidden, me: window.APP.me }));
  report.push((again.who || again.me < 0 ? '✗ ' : '✓ ') + tag + ' повторний вхід: ' + (again.who ? '«Хто ви?» знову' : 'без «Хто ви?»') + ', я ' + (again.me >= 0 ? 'пам’ятаю' : 'забуто'));
  if (again.who || again.me < 0) bad++;
  await check('повторний-вхід');
  await b.close();
}

for (const d of only ? DEV.filter((d) => only.includes(d[3])) : quick ? DEV.filter((d) => ['основний', 'малий', 'safari'].includes(d[3])) : DEV) {
  try { await run(d); } catch (e) { bad++; report.push('✗ ' + d[3] + ' не дійшло до кінця: ' + e.message.split('\n')[0]); }
}
console.log(report.join('\n'));
writeIndex();
console.log(bad ? '\nВАД: ' + bad : '\nУСЕ ГАРАЗД');
process.exit(bad ? 1 : 0);
