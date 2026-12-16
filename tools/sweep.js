// Обхід усіх гілок і родин, а потім вибір кожної людини (з «мною» і без): після кожного кроку та сама перевірка, що й у shoot.js.
// node tools/sweep.js [phone|desk] [адреса] [ключ «мене»]
import { chromium } from 'playwright';
const kind = process.argv[2] || 'phone', url = process.argv[3] || 'http://127.0.0.1:8787/?extra', meKey = process.argv[4] || '127';
const phone = kind === 'phone';
const browser = await chromium.launch({ channel: 'chrome' });
const [VW, VH] = (process.env.SIZE || '390x844').split('x').map(Number);
const page = await browser.newPage(phone ? { viewport: { width: VW, height: VH }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 } });
page.on('pageerror', (e) => console.log('ПОМИЛКА', e.message));
const open = async (me) => {
  await page.goto(url);
  await page.evaluate((me) => { localStorage.clear(); localStorage.setItem('kushniry-seen', '1'); if (me) localStorage.setItem('kushniry-me', me); }, me);
  await page.goto(url);
  await page.waitForFunction(() => window.APP && document.getElementById('loading').classList.contains('gone'));
};
let bad = 0, n = 0, minD = 1e9;
const probe = async (label) => {
  const r = await page.evaluate(() => window.PROBE());
  n++;
  const fail = r.drift || r.overlaps.length || r.clipped.length || r.onFaces.length || r.tight.length || r.hidden.length || r.covered.length || r.smallChain || (phone && r.minFace !== null && r.minFace < 44);
  if (r.minFace !== null) minD = Math.min(minD, r.minFace);
  if (fail) { bad++; console.log('✗', label, JSON.stringify(r)); }
};

await open(null);
const steps = await page.evaluate(() => { const A = window.APP, out = []; for (const b of A.T.B) { out.push(['b', b.i]); for (const k of A.F.kids(b.i)) out.push(['f', k]); } return out; });
for (const [t, i] of steps) {
  await page.evaluate(([t, i]) => (t === 'b' ? window.APP.goBranch(i, 0) : window.APP.goFam(i, 0)), [t, i]);
  await page.waitForTimeout(120);
  await probe((t === 'b' ? 'гілка ' : 'родина ') + await page.evaluate((i) => window.APP.P[i].n, i));
}
const levels = n;
// вибір кожної людини: без «мене» і з «мною»
for (const me of [null, meKey]) {
  await open(me);
  const ids = await page.evaluate(() => window.APP.T.N.map((x) => x.id));
  for (const i of ids) {
    await page.evaluate((i) => { const A = window.APP; A.prev = null; A.st.sel = -1; A.select(i, 0); }, i);
    await page.waitForTimeout(80);
    await probe((me ? 'лінія до ' : 'вибрано ') + await page.evaluate((i) => window.APP.P[i].n + ' #' + i, i));
  }
}
console.log(kind, 'рівнів', levels, 'усього перевірок', n, 'з вадами', bad, 'найменший портрет-ціль', minD + 'px');
await browser.close();
