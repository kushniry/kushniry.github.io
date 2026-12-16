// Сторінка дерева: стан, переходи між рівнями, вибір людини й лінія.
// Вигляд дерева підключається одним рядком (look/paint); дані, картка, «Хто ви?» і пошук від нього не залежать.
import { family } from './kin.js';
import { poster as look, paint } from './looks/poster.js';
import { View } from './view.js';
import { placeLabels } from './labels.js';
import { loadTree, memory } from './data.js';
import { cardHTML } from './ui/card.js';
import { Who } from './ui/who.js';
import { $, mk, esc, matches } from './ui/dom.js';
import { AddForm } from './ui/add.js';
import { API_URL, TURNSTILE_SITE_KEY } from './config.js';

const DEV = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const params = new URLSearchParams(location.search);
// адреса публічного Worker'а. Під час розробки ?api= веде на локальний Worker
const API = DEV ? params.get('api') || '/api' : API_URL;
const ART = 'art/';

class App {
  constructor(P) {
    this.P = P; this.F = family(P);
    this.byKey = new Map(P.map((p) => [p.key, p.id]));
    this.app = $('app'); this.vp = $('crown-view'); this.world = $('crown-world');
    this.phone = this.vp.clientWidth < 760;
    this.app.classList.toggle('phone', this.phone);
    this.T = look(this.F)(!this.phone);
    this.at = new Map(this.T.N.map((n) => [n.id, n]));
    const mine = memory.me();
    this.me = mine !== null && this.byKey.has(mine) && !P[this.byKey.get(mine)].d ? this.byKey.get(mine) : -1;
    this.st = { mode: 'all', br: -1, fam: -1, sel: -1, names: false, more: false };
    this.prev = null;
    this.view = new View(this.vp, this.world, (why, busy) => this.onView(why, busy));
    this.measure = document.createElement('canvas').getContext('2d');
    this.who = new Who(this.F, this.T.B.map((b) => b.i), (i) => this.photo(i), (i) => this.setMe(i), () => memory.setSeen(), () => this.form.add(-1, true));
    // під час розробки — тестовий ключ Turnstile, що завжди пропускає
    this.form = new AddForm({ F: this.F, api: API, siteKey: DEV ? '1x00000000000000000000AA' : TURNSTILE_SITE_KEY, photo: (i) => this.photo(i), me: () => this.me });
    this.build(); this.wire();
    this.drawTotal();
    this.goAll(0);
    if (!memory.seen()) this.who.open(this.me);
  }
  // версія в адресі: нове фото — нова адреса, тож старе з кешу браузера не залишиться
  photo(i) { return API + '/photo/' + encodeURIComponent(this.P[i].key) + '?v=' + this.P[i].ph; }
  face(i) { const p = this.P[i]; return p.ph ? '<img alt="" src="' + this.photo(i) + '">' : '<i>' + esc(p.n[0]) + '</i>'; }

  // підпис під назвою: скільки людей і поколінь, а нижче — скільки дітей, онуків, правнуків мали засновники
  drawTotal() {
    const P = this.F.P, pl = this.F.plural, by = [], mates = P.filter((p) => !p.blood && p.g > 0).length;
    for (const p of P) if (p.blood || p.g === 0) by[p.g] = (by[p.g] || 0) + 1;
    const n = by.length, WORD = ['', 'одне', 'два', 'три', 'чотири', 'п’ять', 'шість', 'сім', 'вісім', 'дев’ять', 'десять'];
    $('total').textContent = pl(P.length, 'людина', 'людини', 'людей') + ', ' + (WORD[n] || n) + ' ' + (n === 1 ? 'покоління' : n < 5 ? 'покоління' : 'поколінь');
    const name = (g) => (g === 1 ? ['дитина', 'дитини', 'дітей'] : ['внук', 'внуки', 'внуків'].map((w) => (g === 2 ? 'о' + w.slice(1) : 'пра'.repeat(g - 2) + w)));
    const parts = by.slice(1).map((c, i) => '<b>' + pl(c, ...name(i + 1)).replace(' ', '</b> '));
    const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' і ' + parts[parts.length - 1] : parts.join('');
    $('gens').innerHTML = parts.length ? (by[0] === 2 ? 'Прадід і прабаба' : 'Засновники роду') + ' мали ' + list + '.' + (mates ? ' А ще <b>' + mates + '</b>&nbsp;— чоловіки й дружини, що стали родиною.' : '') : '';
  }
  // ---------- хто до чого належить
  fam(i) { const out = [i, ...this.F.mates(i)]; this.F.kids(i).forEach((k) => out.push(...this.fam(k))); return out; }
  famRoot(id) { const P = this.P, b = P[id].blood ? id : P[id].sp, a = this.F.up(b); return a.length >= 3 ? a[a.length - 3] : -1; }
  branchIds(b) { return this.T.N.filter((n) => n.br === b).map((n) => n.id); }
  boxOf(ids, mx = 0, my = 0) {
    const ns = ids.map((i) => this.at.get(i)).filter(Boolean);
    return [Math.min(...ns.map((n) => n.x - n.w / 2)) - mx, Math.min(...ns.map((n) => n.y - n.h / 2)) - my, Math.max(...ns.map((n) => n.x + n.w / 2)) + mx, Math.max(...ns.map((n) => n.y + n.h / 2)) + my];
  }
  minGap(ids) { const ns = ids.map((i) => this.at.get(i)); let m = 1e9; for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) m = Math.min(m, Math.hypot(ns[i].x - ns[j].x, ns[i].y - ns[j].y)); return m; }
  // шлях від мене до вибраної людини (порожній, якщо мене не обрано або вибрано себе)
  path() { const s = this.st.sel; return s >= 0 && this.me >= 0 && this.me !== s ? this.F.kin(this.me, s).path : []; }
  // лінія йде через одного з батьків; другий з батьків світиться поруч, бо дитина — їхня спільна
  coParents() {
    const key = this.me + ':' + this.st.sel + ':' + this.P.length; if (this._co && this._co.key === key) return this._co.set;
    const p = this.path(), F = this.F, set = new Set();
    for (let i = 0; i + 1 < p.length; i++) for (const [c, up] of [[p[i + 1], p[i]], [p[i], p[i + 1]]]) { const ps = F.parents(c); if (ps.includes(up)) for (const q of ps) if (!p.includes(q)) set.add(q); }
    this._co = { key, set }; return set;
  }
  // усі, хто на лінії: сама лінія й другі батьки
  lineIds() { const p = this.path(); return p.length > 1 ? [...p, ...this.coParents()].filter((i) => this.onPath(i)) : []; }
  // люди на лінії, яких показуємо збільшеними й з підписом (засновники лишаються внизу, біля коріння)
  onPath(id) { const p = this.path(); return p.length > 1 && (p.includes(id) || this.coParents().has(id)) && (this.P[id].g > 0 || id === this.me || id === this.st.sel); }
  // хто світиться, коли вибрано людину: уся лінія від мене, а без мене — предки, діти, брати й сестри
  lit() {
    const s = this.st.sel, F = this.F, P = this.P;
    const path = this.path();
    if (path.length > 1) { const set = new Set([...path, ...this.coParents()]); if (set.has(0) || set.has(1)) { set.add(0); set.add(1); } return set; }
    // чоловік чи дружина, що прийшли в родину: світяться пара й діти, а не предки пари
    if (!P[s].blood) return new Set([s, ...F.mates(s), ...F.kids(s)]);
    return new Set([s, ...F.up(s).flatMap((i) => [i, ...F.mates(i)]), ...F.kids(s), ...F.sib(s)]);
  }
  focus() { const st = this.st; return st.sel >= 0 ? this.lit() : st.mode === 'fam' ? new Set(this.fam(st.fam)) : st.mode === 'branch' ? new Set(this.branchIds(st.br)) : null; }

  // ---------- будова сторінки (раз)
  build() {
    const T = this.T, P = this.P, cv = T.cv;
    for (const c of [$('wood'), $('leafc')]) Object.assign(c.style, { left: cv.x + 'px', top: cv.y + 'px', width: cv.w + 'px', height: cv.h + 'px' });
    const I = {}, wait = ['oak', 'bark', 'root', 'wood'].map((k) => new Promise((ok) => { const i = new Image(); i.onload = ok; i.onerror = ok; i.src = ART + k + '.webp'; I[k] = i; }));
    Promise.all(wait).then(() => paint($('wood'), $('leafc'), T, I, this.phone ? 0.62 : 0.85));

    const lv = $('leaves');
    this.leafEl = (T.LF || []).map((q) => {
      const s = mk('span');
      Object.assign(s.style, { left: q.x + 'px', top: q.y + 'px', background: 'url(' + ART + 'pleaf.webp) ' + -(q.own % 9) * 202 + 'px ' + -Math.floor(q.own / 9) * 202 + 'px / 1818px 1010px', transform: q.flip ? 'scaleX(-1)' : '' });
      s.dataset.id = q.id; lv.append(s); return s;
    });

    const fc = $('faces'), nm = $('names');
    this.faceEl = new Map(); this.nameEl = new Map(); this.nameSize = new Map();
    for (const n of T.N) {
      const p = P[n.id], b = mk('button', 'md');
      b.type = 'button'; b.dataset.id = n.id;
      b.setAttribute('aria-label', p.n + ' ' + p.f + ', ' + this.F.years(n.id));
      Object.assign(b.style, { left: n.x + 'px', top: n.y + 'px', width: n.w + 'px', height: n.h + 'px', backgroundImage: 'url(' + ART + (n.kind === 'leaf' ? 'fg' : 'fw') + '.webp)' });
      if (p.ph) { const im = mk('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = this.photo(n.id); b.append(im); }
      else { const i = mk('i'); i.textContent = p.n[0]; b.append(i); }
      fc.append(b); this.faceEl.set(n.id, b);
      const l = mk('div', 'lb'); l.innerHTML = '<b class="nm">' + esc(p.n) + '</b><b class="ya">Я</b>' + (this.phone ? '' : '<small>' + esc(p.f) + '</small>');
      nm.append(l); this.nameEl.set(n.id, l);
    }

    const pq = $('plaques'); this.plaqueEl = new Map();
    const plaque = (key, i, n) => { const b = mk('button', 'pq'); b.type = 'button'; b.dataset.key = key; b.innerHTML = '<span>' + esc(P[i].n) + '<small>' + n + '</small></span>'; pq.append(b); this.plaqueEl.set(key, b); };
    for (const B of T.B) {
      plaque('b' + B.i, B.i, B.n);
      for (const k of this.F.kids(B.i)) plaque('f' + k, k, this.fam(k).length);
    }
  }

  textW(t, font) { this.measure.font = font; return this.measure.measureText(t).width; }
  // повний підпис — ім'я і прізвище; короткий (тільки ім'я) — там, де тісно, і завжди на телефоні; для мене на лінії — «Я»
  labelSize(id, short, ya) {
    const key = id + (short ? 's' : '') + (ya ? 'я' : '');
    if (!this.nameSize.has(key)) {
      const p = this.P[id], one = short || this.phone;
      const w = ya ? 32 : Math.max(this.textW(p.n, "800 15px 'Alegreya Sans'"), one ? 0 : this.textW(p.f, "400 12.5px 'Alegreya Sans'")) + 16;
      this.nameSize.set(key, [w, one || ya ? 19 : 33]);
    }
    return this.nameSize.get(key);
  }

  // ---------- події
  wire() {
    // натискання бере найближчий портрет: так кожна людина має свою зону, навіть коли портрети тісно
    this.vp.addEventListener('click', (e) => {
      if (e.target.closest('.pq')) return;
      const b = e.target.closest('.md'), r = this.vp.getBoundingClientRect();
      const id = e.detail === 0 ? (b ? +b.dataset.id : -1) : this.pickAt(e.clientX - r.left, e.clientY - r.top, b);
      if (id >= 0) this.tapFace(id);
    });
    $('plaques').addEventListener('click', (e) => { const b = e.target.closest('.pq'); if (!b) return; const k = b.dataset.key; if (k[0] === 'b') this.goBranch(+k.slice(1)); else this.goFam(+k.slice(1)); });
    $('back').onclick = () => (this.st.mode === 'fam' ? this.goBranch(this.st.br) : this.goAll());
    $('all').onclick = () => this.goAll();
    $('prev').onclick = () => this.step(-1);
    $('next').onclick = () => this.step(1);
    $('find-me').onclick = () => this.findMe();
    $('me').onclick = () => this.who.open(this.me);
    $('q').addEventListener('input', () => this.search());
    $('q').addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('q').value = ''; this.search(); } });
    $('card').addEventListener('click', (e) => {
      const b = e.target.closest('[data-go],[data-act]'); if (!b) return;
      if (b.dataset.go) return this.select(+b.dataset.go);
      const a = b.dataset.act;
      if (a === 'close') this.close();
      else if (a === 'more') { this.st.more = true; this.render(); this.layoutLabels(); }
      else if (a === 'me') this.setMe(this.st.sel);
      else if (a === 'who') this.who.open(this.me);
      else if (a === 'add') this.form.add(this.st.sel);
      else if (a === 'fix') this.form.fix(this.st.sel);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.st.sel >= 0 && $('who').hidden && $('add').hidden) this.close(); });
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if ((this.vp.clientWidth < 760) !== this.phone) location.reload(); }, 200); }).observe(this.vp);
  }

  pickAt(x, y, b) {
    const v = this.view.v, F = this.focus();
    if ((this.st.names || this.st.sel >= 0) && F) {
      // влучили просто в притемнений портрет — беремо його, якщо поруч немає підсвіченого під самим пальцем
      const direct = b && !F.has(+b.dataset.id);
      let best = -1, m = 1e9;
      for (const id of F) {
        const n = this.at.get(id); if (!n) continue;
        const sx = v.x + n.x * v.k, sy = v.y + n.y * v.k, d = Math.hypot(sx - x, sy - y), r = n.w * v.k * 0.5 * this.pt(id);
        if (d < m && d <= (direct ? r : Math.max(r * 1.2, 40))) { m = d; best = id; }
      }
      if (best >= 0) return best;
    }
    return b ? +b.dataset.id : -1;
  }
  tapFace(id) {
    const st = this.st, P = this.P;
    if (st.sel >= 0 || P[id].g === 0) return this.select(id);
    if (st.mode === 'all') return this.goBranch(this.F.branch(id));
    const f = this.famRoot(id);
    if (st.mode === 'branch' && st.br !== this.F.branch(id)) return this.goBranch(this.F.branch(id));
    if (st.mode === 'branch' && this.phone && !st.names && f >= 0) return this.goFam(f);
    if (st.mode === 'fam' && f !== st.fam && f >= 0) return this.goFam(f);
    this.select(id);
  }

  pads() {
    const s = this.phone;
    return { all: s ? [$('head').offsetHeight + 4, 4, 74, 4] : [14, 80, 10, 10], branch: s ? [62, 10, 80, 10] : [86, 40, 86, 40], fam: s ? [64, 0, 84, 0] : [96, 60, 96, 60] };
  }
  nav(o) { Object.assign(this.st, { sel: -1, more: false }, o); this.prev = null; this.render(); }
  goAll(ms = 650) { this.nav({ mode: 'all', br: -1, fam: -1, names: false }); this.view.fit(this.T.all, this.pads().all, 1.1, ms); }
  goBranch(b, ms = 650) {
    const B = this.T.B.find((q) => q.i === b); if (!B) return;
    const pad = this.pads().branch, W = this.vp.clientWidth - pad[1] - pad[3], H = this.vp.clientHeight - pad[0] - pad[2];
    const k = Math.min(1.1, W / (B.b[2] - B.b[0]), H / (B.b[3] - B.b[1]));
    // на телефоні імена в гілці тільки тоді, коли портретам вистачає місця для пальця
    this.nav({ mode: 'branch', br: b, fam: -1, names: !this.phone || this.minGap(this.branchIds(b)) * k >= 46 });
    this.view.fit(B.b, pad, 1.1, ms);
  }
  goFam(f, ms = 650) {
    this.nav({ mode: 'fam', br: this.F.branch(f), fam: f, names: true });
    const ids = this.fam(f), box = this.boxOf(ids, 0, 24), pad = this.pads().fam;
    if (this.phone) {
      // на вузькому екрані (чи з великим шрифтом) родина може не влізти з пальцевими цілями:
      // тоді масштаб такий, щоб сусіди були щонайменше за 48 px, у центрі — сама родина, решту видно, посунувши дерево
      const W = this.vp.clientWidth - pad[1] - pad[3], H = this.vp.clientHeight - pad[0] - pad[2];
      const fit = Math.min(1, W / (box[2] - box[0]), H / (box[3] - box[1])), need = 48 / this.minGap(ids);
      if (fit < need) { const k = Math.min(need, 1.4), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2; return this.view.set({ k, x: pad[3] + W / 2 - cx * k, y: pad[0] + H / 2 - cy * k }, ms); }
    }
    this.view.fit(box, pad, this.phone ? 1 : 1.1, ms);
  }
  step(d) {
    const st = this.st;
    if (st.mode === 'fam') { const ks = this.F.kids(st.br), i = ks.indexOf(st.fam); return this.goFam(ks[(i + d + ks.length) % ks.length]); }
    const bs = this.T.B.map((b) => b.i), i = bs.indexOf(st.br); this.goBranch(bs[(i + d + bs.length) % bs.length]);
  }

  // ---------- вибір людини
  select(id, ms = 650) {
    if (!this.prev) this.prev = { mode: this.st.mode, br: this.st.br, fam: this.st.fam };
    Object.assign(this.st, { sel: id, more: false });
    this.render(); this.flySel(ms);
  }
  flySel(ms) {
    const s = this.phone, id = this.st.sel, path = this.path();
    const cardH = s ? $('card').offsetHeight : 0;
    if (path.length > 1) {
      const on = this.lineIds();
      this.view.fit(this.boxOf(on, 30, 30), s ? [34, 6, cardH + 24, 6] : [60, 440, 90, 40], s ? 0.8 : 1, ms);
      return;
    }
    // без лінії від мене: у кадрі людина з найближчими (батьки, пара, діти, брати й сестри), далі лінія веде до коріння
    const F = this.F, P = this.P, near = [id, ...F.parents(id), ...F.mates(id), ...F.kids(id), ...(P[id].blood ? F.sib(id) : [])].filter((i) => P[i].g > 0 || i === id);
    // якщо найближчі не вміщаються без дрібних портретів, у центрі сама людина, а решту видно, посунувши дерево
    // найменший масштаб — щоб найближчі не стояли тісніше за 48 px (ціль для пальця)
    const box = this.boxOf(near, 30, 34), pad = s ? [34, 6, cardH + 24, 6] : [70, 440, 90, 40], kMin = Math.min(1.2, Math.max(s ? 0.7 : 0.85, near.length > 1 ? 48 / this.minGap(near) : 0));
    const W = this.vp.clientWidth - pad[1] - pad[3], H = this.vp.clientHeight - pad[0] - pad[2];
    if (Math.min(W / (box[2] - box[0]), H / (box[3] - box[1])) >= kMin) return this.view.fit(box, pad, s ? 0.86 : 1.05, ms);
    const n = this.at.get(id);
    this.view.set({ k: kMin, x: pad[3] + W / 2 - n.x * kMin, y: pad[0] + H / 2 - n.y * kMin }, ms);
  }
  close() {
    const p = this.prev; this.prev = null;
    if (!p) return this.goAll();
    if (p.mode === 'fam') this.goFam(p.fam); else if (p.mode === 'branch') this.goBranch(p.br); else this.goAll();
  }
  findMe() {
    const me = this.me; if (me < 0) return this.who.open(-1);
    const f = this.famRoot(me), br = this.F.branch(me);
    this.prev = this.phone && f >= 0 ? { mode: 'fam', fam: f, br } : br >= 0 ? { mode: 'branch', br, fam: -1 } : { mode: 'all', br: -1, fam: -1 };
    Object.assign(this.st, this.prev, { names: true });
    this.select(me);
  }
  setMe(i) {
    this.me = i; memory.setMe(this.P[i].key); this.who.close(); this.findMe();
  }
  // портрети на лінії не дрібніші за 40–48 px на екрані, хоч би яким дрібним був масштаб
  // але сусіди на лінії не мають закривати одне одного: тоді портрет росте лише до відстані між ними
  ptScales() {
    const k = this.view.v.k, want = this.phone ? 40 : 48, out = new Map();
    const on = this.lineIds().map((i) => this.at.get(i)).filter(Boolean);
    for (const n of on) {
      let lim = Infinity;
      for (const o of on) if (o !== n) lim = Math.min(lim, Math.hypot(n.x - o.x, n.y - o.y) * k * 1.15);
      out.set(n.id, Math.max(1, Math.min(want, lim) / (n.w * k)));
    }
    return out;
  }
  pt(id) { return (this.pts && this.pts.get(id)) || 1; }

  // ---------- стан → сторінка
  render() {
    const st = this.st, P = this.P, F = this.focus(), s = this.phone, path = this.path(), sel = st.sel >= 0;
    this.app.dataset.mode = st.mode;
    this.app.classList.toggle('sel', sel);
    for (const [id, b] of this.faceEl) {
      b.classList.toggle('dim', !!F && !F.has(id)); b.classList.toggle('pick', id === st.sel);
      b.classList.toggle('pt', this.onPath(id)); b.classList.toggle('mine', sel && id === this.me && path.length > 1);
    }
    this.leafEl.forEach((e) => { e.style.opacity = F && !F.has(+e.dataset.id) ? 0.3 : 1; });
    $('wood').style.opacity = F ? 0.55 : 1;
    // золота лінія: від мене до людини, а якщо мене не обрано — від людини до коріння
    // золота лінія до коріння — лише для тих, хто народився в роду; чоловік чи дружина її не мають
    const own = sel && P[st.sel].blood ? st.sel : -1;
    const d = !sel ? '' : path.length > 1 ? this.T.route(path) : own >= 0 ? this.T.route(this.F.up(own)) : '';
    $('route-o').setAttribute('d', d); $('route-i').setAttribute('d', d);
    // шапка, смуга, навігація
    $('bar').hidden = !s || st.mode === 'all' || sel;
    $('back-t').textContent = st.mode === 'fam' ? 'Гілка: ' + P[st.br].n : 'Усе дерево';
    const cnt = (n) => this.F.plural(n, 'людина', 'людини', 'людей');
    const here = st.mode === 'fam' ? ['Родина: ' + P[st.fam].n, this.fam(st.fam).length] : st.mode === 'branch' ? ['Гілка: ' + P[st.br].n, this.T.B.find((b) => b.i === st.br).n] : null;
    const bt = $('bar-t');
    bt.hidden = false; bt.textContent = here ? here[0] + ' · ' + here[1] : '';
    if (!$('bar').hidden && bt.scrollWidth > bt.clientWidth + 1) { bt.textContent = here[0].replace(/^.*: /, '') + ' · ' + here[1]; if (bt.scrollWidth > bt.clientWidth + 1) bt.hidden = true; }
    $('steps').hidden = st.mode === 'all' || sel;
    if (here) $('step-t').innerHTML = '<b>' + esc(here[0].replace(/^.*: /, '')) + '</b><br><small>' + cnt(here[1]) + '</small>';
    $('nav').hidden = s && sel;
    $('find-me').hidden = (s && st.mode !== 'all') || (sel && st.sel === this.me);
    $('all').hidden = s || (st.mode === 'all' && !sel);
    // хто я
    const M = this.me >= 0 ? P[this.me] : null;
    $('me').innerHTML = (M ? '<span class="chip-ph">' + this.face(this.me) + '</span>' : '') + '<span class="chip-t"><b>' + esc(M ? M.n : 'Хто ви?') + '</b><br>' + (M ? 'Змінити' : 'Обрати себе') + '</span>';
    // картка
    const card = $('card');
    card.hidden = !sel;
    if (sel) { card.innerHTML = cardHTML({ F: this.F, sel: st.sel, me: this.me, phone: s, more: st.more, photo: (i) => this.photo(i) }); card.scrollTop = 0;
      // ланцюжок переноситься в кілька рядків: на початку рядка риска-з'єднання не потрібна
      let top = null; for (const b of card.querySelectorAll('.c-chain button')) { b.classList.toggle('wrap', top !== null && b.offsetTop > top); top = b.offsetTop; } }
  }

  onView(why, busy) {
    this.app.classList.toggle('moving', busy && why === 'fit');
    this.pts = this.ptScales();
    for (const [id, b] of this.faceEl) { const g = this.pts.get(id); if (g) b.style.setProperty('--pt', g); else b.style.removeProperty('--pt'); }
    if (!busy) this.layoutLabels();
  }

  // вільне місце на екрані для підписів: без шапки, смуги, нижніх кнопок і картки
  freeBox() {
    const st = this.st, s = this.phone, W = this.vp.clientWidth, H = this.vp.clientHeight, sel = st.sel >= 0;
    let top = s ? (sel ? 6 : st.mode === 'all' ? $('head').offsetHeight : 60) : (st.mode === 'all' && !sel ? 8 : 70);
    let bottom = H - (s ? (sel ? 0 : 74) : 72), right = W - 6;
    if (sel) {
      const c = $('card').getBoundingClientRect(), v = this.vp.getBoundingClientRect();
      if (s) bottom = Math.min(bottom, c.top - v.top - 4); else right = c.left - v.left - 6;
    }
    return [6, top, right, bottom];
  }

  // підписи й таблички розставляються в пікселях екрана для поточного масштабу
  layoutLabels() {
    const st = this.st, v = this.view.v, k = v.k, W = this.vp.clientWidth, H = this.vp.clientHeight, s = this.phone;
    const box = this.freeBox(), path = this.path(), line = path.length > 1;
    const scr = (n) => [v.x + n.x * k, v.y + n.y * k];
    const faces = [], F = this.focus();
    for (const n of this.T.N) {
      const [x, y] = scr(n); if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
      const g = this.pt(n.id);
      faces.push({ key: n.id, x, y, rx: n.w * k / 2 * g, ry: n.h * k / 2 * g, n, dim: !!F && !F.has(n.id) });
    }
    const items = [], short = new Set();
    const ya = (id) => line && id === this.me;
    const nameItem = (id) => {
      const f = faces.find((q) => q.key === id); if (!f || f.x < box[0] || f.x > box[2] || f.y < box[1] || f.y > box[3]) return null;
      const [w, h] = this.labelSize(id, short.has(id), ya(id)); return { key: id, x: f.x, y: f.y, rx: f.rx, ry: f.ry, w, h };
    };
    const named = st.sel >= 0 ? (line ? this.lineIds() : [...F].filter((i) => this.P[i].g > 0)) : st.names ? [...F] : (st.mode === 'all' && k >= 0.55 ? faces.map((f) => f.key) : []);
    for (const id of named) { const it = nameItem(id); if (it) items.push(it); }
    const pqs = st.sel >= 0 ? [] : st.mode === 'all' && k < 0.55 ? this.T.B.map((b) => ['b' + b.i, b.i]) : st.mode === 'branch' && !st.names ? this.F.kids(st.br).map((i) => ['f' + i, i]) : [];
    for (const [key, i] of pqs) {
      const n = this.at.get(i), [x, y] = scr(n), el = this.plaqueEl.get(key), own = key[0] === 'b' ? this.branchIds(i) : this.fam(i);
      el.dataset.own = own.join(',');
      // розмір без масштабу = розмір на екрані
      items.push({ key, x, y, rx: n.w * k / 2, ry: n.h * k / 2, w: el.firstChild.offsetWidth || 110, h: Math.max(44, el.firstChild.offsetHeight), own: new Set(own) });
    }
    let pos = placeLabels(items, faces, box);
    const bad = items.filter((it) => typeof it.key === 'number' && !pos.get(it.key).ok);
    if (bad.length && !s) { bad.forEach((it) => { short.add(it.key); Object.assign(it, nameItem(it.key)); }); pos = placeLabels(items, faces, box); }
    for (const [id, el] of this.nameEl) {
      let p = pos.get(id);
      if (p && !p.ok && s && id !== st.sel) p = null;
      el.classList.toggle('on', !!p); el.classList.toggle('short', short.has(id));
      el.classList.toggle('me', ya(id)); el.classList.toggle('pick', st.sel === id);
      if (p) { el.style.left = (p.x - v.x) / k + 'px'; el.style.top = (p.y - v.y) / k + 'px'; }
    }
    for (const [key, el] of this.plaqueEl) { const p = pos.get(key); el.classList.toggle('on', !!p); if (p) { el.style.left = (p.x - v.x) / k + 'px'; el.style.top = (p.y - v.y) / k + 'px'; } }
  }

  search() {
    const q = $('q').value.trim(), box = $('found'), P = this.P;
    if (!q) { box.hidden = true; return; }
    const hit = P.filter((p) => matches(p, q)).slice(0, 6);
    box.innerHTML = hit.length ? '' : '<div class="none">Нікого не знайдено</div>';
    for (const p of hit) {
      const b = mk('button'); b.type = 'button';
      const rel = this.me >= 0 ? (p.id === this.me ? 'це ви' : this.F.kin(this.me, p.id).t) : '';
      b.innerHTML = '<span class="f-ph">' + this.face(p.id) + '</span><span><b>' + esc(p.n + ' ' + this.F.sur(p.id)) + '</b><br><small>' + esc(this.F.years(p.id) + (rel ? ' · ' + rel : '')) + '</small></span>';
      b.onclick = () => {
        $('q').value = ''; box.hidden = true; $('q').blur();
        const f = this.famRoot(p.id), br = this.F.branch(p.id);
        this.prev = this.phone && f >= 0 ? { mode: 'fam', fam: f, br } : br >= 0 && p.g > 0 ? { mode: 'branch', br, fam: -1 } : { mode: 'all', br: -1, fam: -1 };
        Object.assign(this.st, this.prev);
        this.select(p.id);
      };
      box.append(b);
    }
    box.hidden = false;
  }
}

// перевірка для тестів: зсув полотна, накладання й обрізання підписів, підписи на обличчях, цілі для пальця
window.PROBE = () => {
  const q = (s) => [...document.querySelectorAll(s)], R = (e) => e.getBoundingClientRect();
  const vis = (e) => { let o = 1; for (let x = e; x && x !== document.body; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o > 0.12; };
  const app = window.APP, v = app.view.v, cv = app.T.cv, w = R($('crown-world')), c = R($('wood'));
  const drift = Math.round(Math.hypot(c.left - (w.left + cv.x * v.k), c.top - (w.top + cv.y * v.k)));
  const V = R($('crown-view')), card = $('card').hidden ? null : R($('card'));
  const under = (r) => !!card && r.right > card.left && r.left < card.right && r.bottom > card.top && r.top < card.bottom;
  const inn = (r) => r.right > V.left && r.left < V.right && r.bottom > V.top && r.top < V.bottom;
  const L = q('.lb.on,.pq.on').filter(vis).map((e) => ({ t: e.innerText.replace(/\n/g, ' '), own: new Set((e.dataset.own || '').split(',').filter(Boolean).map(Number)), r: R(e.classList.contains('pq') ? e.firstElementChild : e) })).filter((x) => inn(x.r));
  const hit = (a, b, m) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > m && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > m;
  const over = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (hit(L[i].r, L[j].r, 2)) over.push(L[i].t + ' × ' + L[j].t);
  const clip = L.filter((l) => l.r.left < V.left || l.r.top < V.top || l.r.right > V.right || l.r.bottom > V.bottom || under(l.r)).map((l) => l.t);
  const Fc = q('.md').filter(vis).map((e) => ({ id: +e.dataset.id, t: e.getAttribute('aria-label').split(',')[0], r: R(e), dim: e.classList.contains('dim') })).filter((x) => inn(x.r));
  // портрет дрібніший за 14 px (огляд усього дерева) — це крапка, а не обличчя: табличка гілки на ньому не заважає
  const onf = []; L.forEach((l) => Fc.forEach((p) => { if (p.dim || l.own.has(p.id) || p.r.width < 14) return; const cx = (p.r.left + p.r.right) / 2, cy = (p.r.top + p.r.bottom) / 2, x = Math.max(l.r.left + 2, Math.min(cx, l.r.right - 2)), y = Math.max(l.r.top + 2, Math.min(cy, l.r.bottom - 2)); if (((x - cx) / (p.r.width * 0.375)) ** 2 + ((y - cy) / (p.r.height * 0.375)) ** 2 < 1) onf.push(l.t + ' на ' + p.t); }));
  // цілі для пальця: портрети, натискання на які відкриває саму людину; зона кожної — усе, що ближче до її центру
  // на лінії людей вибирають у ланцюжку картки (кожна кнопка ≥ 44 px), а портрети на дереві не мають закривати одне одного
  const line = app.path().length > 1;
  const act = line ? [] : app.st.names || app.st.sel >= 0 ? Fc.filter((p) => !p.dim && !under(p.r)) : [];
  const chain = (card ? q('#card .c-chain button') : []).map((e) => R(e)).filter((r) => r.width < 44 || r.height < 44).length;
  const pf = line ? app.lineIds().map((i) => ({ t: app.P[i].n, r: R(app.faceEl.get(i)) })) : [];
  const covered = [];
  for (let i = 0; i < pf.length; i++) for (let j = i + 1; j < pf.length; j++) { const a = pf[i].r, b = pf[j].r, ov = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)); if (ov > 0.3 * Math.min(a.width * a.height, b.width * b.height)) covered.push(pf[i].t + ' і ' + pf[j].t); }
  const tight = [];
  for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) { const a = act[i].r, b = act[j].r, d = Math.hypot((a.left + a.right - b.left - b.right) / 2, (a.top + a.bottom - b.top - b.bottom) / 2); if (d < 44) tight.push(act[i].t + ' і ' + act[j].t + ' ' + Math.round(d) + 'px'); }
  // у режимі лінії: усі люди на лінії видно на екрані й не під карткою
  const hidden = app.lineIds().filter((i) => { const r = R(app.faceEl.get(i)); return !inn(r) || under(r) || r.left < V.left || r.right > V.right || r.top < V.top || r.bottom > V.bottom; }).map((i) => app.P[i].n);
  return { drift, labels: L.length, overlaps: over, clipped: clip, onFaces: onf, targets: act.length, minFace: act.length ? Math.round(Math.min(...act.map((p) => p.r.width))) : null, tight, hidden, covered, smallChain: chain, k: +v.k.toFixed(3) };
};

(async () => {
  try {
    // на повільному інтернеті скажемо, що ще вантажимо
    const slow = setTimeout(() => { $('loading').textContent = 'Інтернет повільний, ще трохи…'; }, 5000);
    const P = await loadTree(API, params.has('extra'));
    // шрифти чекаємо недовго: якщо прийдуть пізніше, підписи переміряємо
    let late = false;
    await Promise.race([document.fonts.ready, new Promise((ok) => setTimeout(() => { late = true; ok(); }, 2500))]);
    clearTimeout(slow);
    window.APP = new App(P);
    $('loading').classList.add('gone');
    if (late) document.fonts.ready.then(() => { const A = window.APP; A.nameSize.clear(); A.layoutLabels(); });
  } catch (e) {
    $('loading').textContent = 'Не вдалося завантажити дерево. Спробуйте ще раз трохи згодом.';
    console.error(e);
  }
})();
