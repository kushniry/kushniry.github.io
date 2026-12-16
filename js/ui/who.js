// «Хто ви?»: пошук себе за ім'ям або вибір у своїй гілці. Показуємо тільки живих.
import { $, esc, matches } from './dom.js';

export class Who {
  constructor(F, branches, photo, onPick, onSkip, onNone) {
    this.F = F; this.branches = branches; this.photo = photo; this.onPick = onPick; this.onSkip = onSkip; this.onNone = onNone;
    this.el = $('who'); this.q = $('who-q'); this.list = $('who-list'); this.wb = -1;
    this.q.addEventListener('input', () => { this.wb = -1; this.draw(); });
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick],[data-br],[data-act]'); if (!b) { if (e.target === this.el) this.close(); return; }
      if (b.dataset.pick) this.onPick(+b.dataset.pick);
      else if (b.dataset.br) { this.wb = +b.dataset.br; this.draw(); }
      else if (b.dataset.act === 'all') { this.wb = -1; this.q.value = ''; this.draw(); }
      else if (b.dataset.act === 'skip') { this.close(); this.onSkip(); }
      else if (b.dataset.act === 'none') { this.close(); this.onSkip(); this.onNone(); }
    });
    this.el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { this.close(); this.onSkip(); } });
  }
  open(me) {
    this.me = me; this.wb = -1; this.q.value = '';
    $('who-t').textContent = me >= 0 ? 'Зараз ви — ' + this.F.full(me) + ' ' + this.F.P[me].f + '. Можна обрати іншу людину.' : 'Оберіть себе, і дерево покаже, ким вам доводиться кожен із рідних.';
    $('who-skip').textContent = me >= 0 ? 'Залишити як є' : 'Просто подивитися';
    this.el.hidden = false; this.draw();
    setTimeout(() => this.q.focus({ preventScroll: true }), 50);
  }
  close() { this.el.hidden = true; }
  face(i) { const p = this.F.P[i]; return p.ph ? '<img alt="" src="' + this.photo(i) + '">' : '<i>' + esc(p.n[0]) + '</i>'; }
  draw() {
    const F = this.F, P = F.P, q = this.q.value.trim();
    if (!q && this.wb < 0) {
      this.list.className = 'who-grid';
      this.list.innerHTML = '<div class="who-h">Або знайдіть себе у своїй гілці</div>' + this.branches.map((b) => '<button type="button" data-br="' + b + '"><span class="who-ph">' + this.face(b) + '</span>' + esc(P[b].n) + '</button>').join('');
      return;
    }
    const alive = P.filter((p) => !p.d);
    const rows = q ? alive.filter((p) => matches(p, q)).slice(0, 12) : alive.filter((p) => F.branch(p.id) === this.wb).sort((a, b) => F.year(a.b) - F.year(b.b));
    const head = q ? (rows.length ? 'Знайшли' : 'Нікого не знайшли') : 'Гілка: ' + P[this.wb].n;
    this.list.className = 'who-rows';
    this.list.innerHTML = '<div class="who-h"><b>' + esc(head) + '</b><button type="button" data-act="all">Усі гілки</button></div>' + rows.map((p) => '<button type="button" data-pick="' + p.id + '"><span class="who-ph">' + this.face(p.id) + '</span><span><b>' + esc(F.full(p.id)) + '</b><br>' + esc(F.sur(p.id) + ', ' + F.year(p.b)) + '</span></button>').join('');
  }
}
