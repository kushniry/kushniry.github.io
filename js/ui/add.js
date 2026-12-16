// Форма «Додати людину» (макет AddPerson) і «Тут помилка». Заявка йде на сервер, на дереві людина з'явиться
// лише після погодження адміна. Захист: Turnstile, поле-пастка, сервер перевіряє все ще раз.
import { $, esc, matches } from './dom.js';
import { okDate } from '../place.js';
import { limb, leaf } from '../looks/geom.js';

const KINDS = ['Син', 'Донька', 'Чоловік', 'Дружина', 'Тато', 'Мама', 'Брат', 'Сестра', 'Дідусь', 'Бабуся', 'Онук', 'Онука'];
const FEM = /^(дон|доч|доц|друж|жін|жон|сест|мам|мат|баб|онука|онучк|внучк|тіт|племінниц|свекр(у|ов)|тещ|невіст)/;
const MASC = /^(син|чолов|муж|брат|тат|бать|дід|онук|внук|дяд|племінник|свекор|тест|зят)/;

// по батькові з імені батька
export function patronymic(n, f) {
  if (!n) return '';
  const S = { 'Микола': ['Миколайович', 'Миколаївна'], 'Григорій': ['Григорович', 'Григорівна'], 'Яків': ['Якович', 'Яківна'], 'Лев': ['Львович', 'Львівна'], 'Ілля': ['Ілліч', 'Іллівна'], 'Ігор': ['Ігорович', 'Ігорівна'] };
  if (S[n]) return S[n][f ? 1 : 0];
  const e = n.slice(-1), b = n.slice(0, -1);
  if (e === 'й') return b + (f ? 'ївна' : 'йович');
  if (e === 'ь') return b + (f ? 'івна' : 'ьович');
  if (e === 'о') return b + (f ? 'івна' : 'ович');
  if (/[аеиіуяюєї]/.test(e)) return '';
  return n + (f ? 'івна' : 'ович');
}
// жіноче прізвище з чоловічого
export const feminine = (s, f) => (f ? s.replace(/(с|ц)ький$/, '$1ька').replace(/(ов|ев|єв|йов|ін|їн)$/, '$1а') : s);
// дата як у дереві: дд.мм.рррр, крапки ставимо самі
export const maskDate = (v) => { const d = v.replace(/\D/g, '').slice(0, 8); return d.length > 4 ? d.slice(0, 2) + '.' + d.slice(2, 4) + '.' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '.' + d.slice(2) : d; };

// фото зменшуємо до 600 px: так заявка легка, а сервер приймає до 1 МБ
async function shrink(file, max = 600) {
  // старіший Safari (до 15) не має createImageBitmap: тоді через звичайне зображення
  const bmp = window.createImageBitmap ? await createImageBitmap(file) : await new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = no; im.src = u; });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86));
}

let tsLoad = null;
const turnstileReady = () => tsLoad || (tsLoad = new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
  s.onload = () => ok(window.turnstile); s.onerror = () => { tsLoad = null; no(new Error('Не вдалося завантажити перевірку. Перевірте інтернет')); };
  document.head.append(s);
}));

export class AddForm {
  // o: { F, api, siteKey, photo(i), me() }
  constructor(o) {
    Object.assign(this, o);
    this.el = $('add'); this.box = $('add-box');
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('input', (e) => this.input(e));
    this.el.addEventListener('change', (e) => this.change(e));
    this.el.addEventListener('submit', (e) => { e.preventDefault(); this.send(); });
    this.el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (this.st && this.st.open) { this.st.open = false; this.draw(); } else this.close(); } });
    document.addEventListener('pointerdown', (e) => { if (this.st && this.st.open && !e.target.closest('[data-rel]')) { this.st.open = false; this.drawKinds(); } });
  }
  // нова людина: рідня для anchor (-1 — ще не обрано)
  add(anchor, self = false) { this.start({ kind: 'add', anchor, self, rel: '', n: '', o: null, f: null, b: '' }); }
  // виправлення людини i: поля вже заповнені
  fix(i) { const p = this.F.P[i]; this.start({ kind: 'fix', anchor: i, n: p.n, o: p.o, f: p.f, m: p.m || '', b: p.b, d: p.d || '', note: '' }); }
  start(st) {
    this.st = { ...st, open: false, aq: null, photo: null, photoUrl: '', err: '', sending: false, done: false };
    this.el.hidden = false; this.draw();
    this.widget(); // перевірку Turnstile готуємо заздалегідь: зазвичай вона непомітна
    setTimeout(() => { const f = this.el.querySelector(st.kind === 'add' && st.anchor < 0 ? '#add-aq' : 'input:not([type=hidden])'); if (f && !this.phoneish()) f.focus({ preventScroll: true }); }, 50);
  }
  phoneish() { return innerWidth < 760; }
  close() { this.el.hidden = true; if (this.st && this.st.photoUrl) URL.revokeObjectURL(this.st.photoUrl); this.st = null; if (this.onClose) this.onClose(); }

  // ---------- що підставити саме
  guess() {
    const st = this.st, P = this.F.P, F = this.F, A = st.anchor >= 0 ? P[st.anchor] : null, rel = (st.rel || '').trim().toLowerCase(), has = (re) => re.test(rel);
    // лише одне слово: «син сестри» чи «двоюрідний брат» розбирає адмін
    const type = has(/^(дон|доч|доц|син)\S*$/) ? 'child' : has(/^(друж|жін|жон|чолов|муж)\S*$/) ? 'mate' : has(/^(брат|сест)\S*$/) ? 'sib' : '';
    const f = FEM.test(rel), sex = f ? 'f' : MASC.test(rel) ? 'm' : '';
    if (!A) return { type, sex, o: '', f: '' };
    const dad = type === 'sib' ? F.parents(A.id).map((i) => P[i]).find((p) => p.s === 'm') : A.s === 'm' ? A : P[F.mates(A.id)[0]];
    const o = type && type !== 'mate' && dad ? patronymic(dad.n, f) : '';
    const sur = type === 'child' ? feminine((dad || A).f, f) : type === 'sib' && dad ? feminine(dad.f, f) : type === 'mate' && f ? feminine(A.f, f) : '';
    return { type, sex, o, f: sur };
  }
  val(k) { const st = this.st; if (st[k] !== null && st[k] !== undefined) return st[k]; return st.kind === 'add' ? this.guess()[k] || '' : ''; }
  missing() {
    const st = this.st;
    if (st.kind === 'add') {
      if (st.anchor < 0) return 'Оберіть, чия це рідня';
      if (!st.n.trim()) return 'Впишіть ім’я';
      if (!(st.rel || '').trim()) return 'Напишіть, хто це';
      if (!this.val('f').trim()) return 'Впишіть прізвище';
      if (!okDate(st.b)) return st.b ? 'Перевірте дату: дд.мм.рррр' : 'Вкажіть дату народження';
      return '';
    }
    const p = this.F.P[st.anchor];
    if (!st.n.trim()) return 'Впишіть ім’я';
    if (!okDate(st.b)) return 'Перевірте дату народження';
    if (st.d && !okDate(st.d)) return 'Перевірте дату смерті';
    const changed = ['n', 'o', 'f', 'm', 'b', 'd'].some((k) => (st[k] || '') !== (p[k] || ''));
    return changed || st.note.trim() || st.photo ? '' : 'Виправте поле або напишіть, що не так';
  }

  // ---------- малювання
  draw() {
    const st = this.st, P = this.F.P; if (!st) return;
    const add = st.kind === 'add', A = st.anchor >= 0 ? P[st.anchor] : null;
    this.box.className = 'add-box' + (add ? '' : ' fix');
    let h = '<button type="button" class="add-x" data-act="close" aria-label="Закрити"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15"/></svg></button>';
    h += '<div class="add-top" id="add-top" aria-hidden="true"></div>';
    if (st.done) {
      h += '<div class="add-form add-done"><h2 id="add-h" tabindex="-1">Надіслано адміну</h2><p><b>' + esc(this.doneT) + '</b><br>' + esc(this.doneR) + '</p>';
      h += '<p class="add-soft">' + (add ? 'Поки що це брунька. Листком вона стане, коли адмін погодить.' : 'Адмін перевірить і виправить на дереві.') + '</p>';
      h += '<div class="add-acts">' + (add ? '<button type="button" class="add-go dark" data-act="again">Додати ще когось</button>' : '') + '<button type="button" class="add-go line" data-act="close">До дерева</button></div></div>';
      this.box.innerHTML = h; this.drawTop(); $('add-h').focus({ preventScroll: true }); return;
    }
    h += '<form class="add-form" id="add-form" novalidate><h2 id="add-h" class="sr">' + (add ? 'Додати людину' : 'Тут помилка') + '</h2>';
    if (add) {
      if (st.self && st.anchor < 0) h += '<div class="add-lead">Додайте себе: оберіть когось із рідних, хто вже є на дереві, і напишіть, ким ви доводитесь цій людині.</div>';
      h += '<div class="add-anchor"><label><span>Рідня для</span><input id="add-aq" type="search" placeholder="Чиє ім’я?" autocomplete="off" value="' + esc(st.aq ?? (A ? A.n + ' ' + A.f + ', ' + this.F.year(A.b) : '')) + '"></label><div id="add-found" class="add-found" hidden></div></div>';
      const relT = st.anchor >= 0 && st.anchor === this.me() ? 'Хто для Вас' : 'Хто для цієї людини';
      h += '<div class="add-rel" data-rel><label>' + relT + '<input id="add-rel" data-k="rel" value="' + esc(st.rel) + '" autocomplete="off" placeholder="Напишіть своїми словами" maxlength="60"></label>';
      h += '<button type="button" class="add-chev" data-act="kinds" aria-label="Показати варіанти" aria-expanded="false"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path d="M3.5 6.5L9 12l5.5-5.5"/></svg></button><div id="add-kinds" class="add-kinds" role="group" aria-label="Варіанти" hidden></div></div>';
    } else {
      h += '<div class="add-lead">Виправте те, що не так. Адмін побачить, що саме змінено.</div>';
    }
    h += this.field('f', 'Прізвище', 'add-wide');
    if (!add && A.s === 'f') h += this.field('m', 'Дівоче прізвище', 'add-wide');
    h += '<div class="add-two">' + this.field('n', 'Ім’я') + this.field('o', 'По батькові') + '</div>';
    h += '<div class="add-two">' + this.field('b', 'Дата народження', '', 'дд.мм.рррр') + (add ? this.photoBtn() : this.field('d', 'Дата смерті', '', 'якщо є')) + '</div>';
    if (!add) h += '<div class="add-two">' + this.photoBtn() + '<span></span></div><label class="add-wide">Що не так? Можна не писати<textarea data-k="note" maxlength="500" rows="3" placeholder="Напишіть своїми словами">' + esc(st.note) + '</textarea></label>';
    h += '<label class="add-trap" aria-hidden="true">Сайт<input name="website" id="add-web" tabindex="-1" autocomplete="off"></label>';
    h += '<div id="add-err" class="add-err" role="alert"' + (st.err ? '' : ' hidden') + '>' + esc(st.err) + '</div>';
    h += '<button type="submit" class="add-send" id="add-send"></button><div class="add-soft add-after">' + (add ? 'На дереві з’явиться після погодження адміна' : 'Адмін перевірить і виправить на дереві') + '</div></form>';
    this.box.innerHTML = h;
    this.drawTop(); this.drawSend();
  }
  field(k, t, cls = '', ph = '') {
    const date = k === 'b' || k === 'd';
    return '<label class="' + cls + '">' + t + '<input data-k="' + k + '" id="add-' + k + '" value="' + esc(this.val(k)) + '" autocomplete="off"' + (ph ? ' placeholder="' + ph + '"' : '') + (date ? ' inputmode="numeric" maxlength="10"' : ' maxlength="40"') + '></label>';
  }
  photoBtn() {
    return '<label class="add-photo">' + (this.st.photo ? 'Фото додано ✓' : 'Додати фото') + '<input type="file" accept="image/*" id="add-file"></label>';
  }
  // угорі: людина, до якої додаємо, гілка й брунька нової людини
  drawTop() {
    const st = this.st, P = this.F.P, el = $('add-top'); if (!el) return;
    const A = st.anchor >= 0 ? P[st.anchor] : null, add = st.kind === 'add';
    const face = (i) => (P[i].ph ? '<img alt="" src="' + this.photo(i) + '">' : '<i>' + esc(P[i].n[0]) + '</i>');
    if (!add) {
      const nm = [st.n, st.f].filter(Boolean).join(' ') || P[st.anchor].n;
      el.innerHTML = '<div class="add-old fix"><span class="add-fr">' + (st.photoUrl ? '<img alt="" src="' + st.photoUrl + '">' : face(st.anchor)) + '</span><b>' + esc(nm) + '</b></div><div class="add-title">Тут помилка</div>';
      return;
    }
    const g = this.guess(), mate = g.type === 'mate', old = /^(тат|бать|мам|мат|дід|баб)/.test((st.rel || '').trim().toLowerCase());
    const nm = st.n.trim(), ok = !this.missing(), shown = nm || (st.rel || '').trim() || 'Нова людина';
    const tone = ok ? (mate || old ? '#b97a2e' : '#5c7a30') : '#7a4a35';
    let svg = '<svg width="390" height="262" viewBox="0 0 390 262">';
    if (A && !mate) svg += '<path class="limb" d="' + limb(104, 172, 16, 268, 112, 8, 10) + '"/>';
    if (A && !mate && !old) svg += '<path class="leaf" style="opacity:' + (st.done ? 0.6 : ok ? 0.75 : 0.35) + '" d="' + leaf(222, 142, 170, -0.5, 1.45) + '"/>';
    svg += '</svg>';
    const anchor = A ? '<div class="add-old"><span class="add-fr">' + face(A.id) + '</span><b>' + esc(A.n) + '</b></div>' : '<div class="add-old none"><span class="add-fr"><i>?</i></span><b>Оберіть людину</b></div>';
    el.innerHTML = '<div class="add-stage">' + svg + anchor + '<div class="add-new" style="left:' + (mate ? 96 : 208) + 'px;top:' + (mate ? 86 : 42) + 'px"><span class="add-bud" style="border-color:' + tone + '">' + (st.photoUrl ? '<img alt="" src="' + st.photoUrl + '">' : esc(nm ? nm[0].toUpperCase() : '+')) + '</span><b>' + esc(shown) + '</b></div></div>';
    // малюнок розрахований на 390 px: на вужчому екрані (чи з великим шрифтом) зменшуємо його цілим
    const k = Math.min(1, el.clientWidth / 390);
    el.style.height = k < 1 ? Math.round(236 * k) + 'px' : '';
    el.firstChild.style.transform = k < 1 ? 'scale(' + k + ')' : '';
  }
  drawSend() {
    const b = $('add-send'); if (!b) return;
    const miss = this.missing(), st = this.st;
    b.textContent = st.sending ? 'Надсилаємо…' : miss || (st.kind === 'add' ? 'Надіслати на погодження' : 'Надіслати виправлення');
    b.classList.toggle('ready', !miss && !st.sending);
    b.setAttribute('aria-disabled', String(!!miss || st.sending));
  }
  drawKinds() {
    const st = this.st, el = $('add-kinds'); if (!el) return;
    const rel = (st.rel || '').trim().toLowerCase(), exact = KINDS.some((t) => t.toLowerCase() === rel);
    const list = KINDS.filter((t) => !rel || exact || t.toLowerCase().startsWith(rel));
    const open = st.open && list.length > 0;
    el.hidden = !open;
    el.innerHTML = list.map((t) => '<button type="button" data-kind="' + t + '" aria-pressed="' + (rel === t.toLowerCase()) + '">' + t + '</button>').join('');
    const ch = this.el.querySelector('.add-chev');
    ch.setAttribute('aria-expanded', String(open));
    ch.querySelector('path').setAttribute('d', open ? 'M3.5 11.5L9 6l5.5 5.5' : 'M3.5 6.5L9 12l5.5-5.5');
  }
  drawFound() {
    const st = this.st, el = $('add-found'), q = (st.aq || '').trim();
    const list = q ? this.F.P.filter((p) => matches(p, q)).slice(0, 6) : [];
    el.hidden = !q;
    const face = (p) => (p.ph ? '<img alt="" src="' + this.photo(p.id) + '">' : '<i>' + esc(p.n[0]) + '</i>');
    el.innerHTML = list.length ? list.map((p) => '<button type="button" data-anchor="' + p.id + '"><span class="f-ph">' + face(p) + '</span><span><b>' + esc(p.n + ' ' + p.f) + '</b>, ' + esc(this.F.year(p.b)) + '</span></button>').join('') : '<div class="none">Нікого не знайшли. Спробуйте інше ім’я</div>';
  }
  // поля, що підставляються самі (по батькові, прізвище), оновлюємо, не чіпаючи того, що людина вже пише
  refreshAuto() {
    for (const k of ['o', 'f']) { const i = $('add-' + k); if (i && this.st[k] === null && document.activeElement !== i) i.value = this.val(k); }
    this.drawTop(); this.drawSend();
  }

  // ---------- події
  click(e) {
    if (e.target === this.el) return this.close();
    const b = e.target.closest('button'); if (!b) return;
    const st = this.st;
    if (b.dataset.kind) { st.rel = b.dataset.kind; st.o = null; st.f = null; st.open = false; $('add-rel').value = st.rel; this.drawKinds(); this.refreshAuto(); return; }
    if (b.dataset.anchor) { st.anchor = +b.dataset.anchor; st.aq = null; st.o = null; st.f = null; this.draw(); return; }
    const a = b.dataset.act;
    if (a === 'close') this.close();
    else if (a === 'kinds') { st.open = !st.open; this.drawKinds(); if (st.open) $('add-rel').focus({ preventScroll: true }); }
    else if (a === 'again') this.add(st.anchor);
  }
  input(e) {
    const t = e.target, st = this.st; if (!st) return;
    if (t.id === 'add-aq') { st.aq = t.value; this.drawFound(); return; }
    const k = t.dataset.k; if (!k) return;
    if (k === 'b' || k === 'd') { const v = maskDate(t.value); if (v !== t.value) t.value = v; }
    st[k] = t.value;
    if (k === 'rel') { st.open = true; this.drawKinds(); }
    if (st.err) { st.err = ''; $('add-err').hidden = true; }
    this.refreshAuto();
  }
  async change(e) {
    const t = e.target;
    if (t.id === 'add-file' && t.files[0]) {
      try {
        const blob = await shrink(t.files[0]);
        if (this.st.photoUrl) URL.revokeObjectURL(this.st.photoUrl);
        this.st.photo = blob; this.st.photoUrl = URL.createObjectURL(blob);
        t.parentElement.firstChild.textContent = 'Фото додано ✓';
        this.drawTop(); this.drawSend();
      } catch { this.fail('Не вдалося відкрити фото. Спробуйте інше'); }
    }
  }
  fail(msg, field) {
    this.st.err = msg; const el = $('add-err'); if (el) { el.textContent = msg; el.hidden = false; }
    const f = field && $('add-' + field); if (f) f.focus(); else el?.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Turnstile: зазвичай непомітний; якщо треба, сам покаже галочку
  async widget() {
    if (this.tsId !== undefined) return;
    try {
      const ts = await turnstileReady();
      if (this.tsId !== undefined) return;
      // вікно перевірки стоїть поза формою: форма перемальовується, а віджет має лишатися на місці
      this.tsId = ts.render($('add-ts'), { sitekey: this.siteKey, appearance: 'interaction-only', size: 'flexible', language: 'uk', callback: (t) => { this.token = t; }, 'expired-callback': () => { this.token = ''; }, 'error-callback': () => { this.token = ''; } });
    } catch (e) { /* покажемо при надсиланні */ }
  }
  async tokenNow() {
    for (let i = 0; i < 60 && !this.token; i++) await new Promise((ok) => setTimeout(ok, 250));
    return this.token;
  }
  async send() {
    const st = this.st, miss = this.missing();
    if (st.sending) return;
    if (miss) return this.fail(miss === 'Оберіть, чия це рідня' ? 'Спершу оберіть людину в полі «Рідня для»' : miss);
    st.sending = true; this.drawSend();
    try {
      await this.widget();
      const token = await this.tokenNow();
      if (!token) throw new Error('Не вдалося перевірити, що ви не робот. Оновіть сторінку й спробуйте ще раз');
      const P = this.F.P, fd = new FormData(), add = st.kind === 'add', me = this.me();
      fd.append('kind', st.kind); fd.append('anchor', P[st.anchor].key);
      if (me >= 0) fd.append('sender', P[me].key);
      fd.append('website', $('add-web').value);
      fd.append('cf-turnstile-response', token);
      if (add) {
        const g = this.guess();
        for (const [k, v] of [['rel', st.rel], ['f', this.val('f')], ['n', st.n], ['o', this.val('o')], ['b', st.b], ['s', g.sex]]) if ((v || '').trim()) fd.append(k, v.trim());
      } else {
        const p = P[st.anchor];
        // надсилаємо лише змінене: адмін бачить «було → стане»
        for (const k of ['f', 'm', 'n', 'o', 'b', 'd']) if ((st[k] || '') !== (p[k] || '') && (st[k] || '').trim()) fd.append(k, st[k].trim());
        if (st.note.trim()) fd.append('note', st.note.trim());
      }
      if (st.photo) fd.append('photo', st.photo, 'photo.jpg');
      const r = await fetch(this.api + '/request', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(j.error || 'Не вдалося надіслати. Спробуйте ще раз'); e.field = j.field; throw e; }
      const A = P[st.anchor];
      this.doneT = add ? [st.n, this.val('o'), this.val('f')].filter((x) => x && x.trim()).join(' ') : A.n + ' ' + A.f;
      this.doneR = add ? st.rel.trim() + ' · ' + A.n + ' ' + A.f : 'Виправлення надіслано';
      st.done = true;
      this.draw();
    } catch (e) {
      st.sending = false; this.drawSend();
      this.fail(e.message, e.field);
    } finally {
      this.token = '';
      if (window.turnstile && this.tsId !== undefined) try { window.turnstile.reset(this.tsId); } catch { /* немає віджета */ }
    }
  }
}
