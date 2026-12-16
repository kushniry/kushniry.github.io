// Зміни дерева. Ті самі функції виконує погодження в адмінці (і в браузері для перегляду, і на сервері для запису).
// P — масив людей у форматі people.json: id = місце в масиві (може змінюватися),
// key — сталий ключ людини: у перших 147 людей це їхній номер на плакаті, у нових — випадковий.

export const newKey = () => { const a = crypto.getRandomValues(new Uint8Array(6)); return [...a].map((x) => (x % 36).toString(36)).join(''); };
const pick = (o) => ({ key: o.key || newKey(), s: o.s, f: o.f || '', m: o.m || '', n: o.n, o: o.o || '', b: o.b || '', d: o.d || '' });
const day = (s) => { const [d, m, y] = String(s || '').split('.').map(Number); return y ? y * 10000 + m * 100 + d : Infinity; };

// Дитина людини a. Якщо a — партнер кровної людини, дитина йде в їхній шлюб.
// ui — у який шлюб кровної людини (за замовчуванням: перший з парою, інакше без пари). Діти стоять за датою народження.
export function addChild(P, a, person, ui) {
  const q = P[a];
  const par = q.blood ? a : q.sp;
  const p = P[par];
  if (!q.blood) ui = q.ui;
  else if (ui === undefined || ui < 0 || !p.un[ui]) {
    ui = p.un.findIndex((u) => u.s >= 0);
    if (ui < 0) ui = p.un.findIndex((u) => u.s < 0);
  }
  if (ui < 0) { p.un.push({ s: -1, k: [] }); ui = p.un.length - 1; }
  const id = P.length;
  P.push({ ...pick(person), id, g: p.g + 1, par, ui, blood: 1, un: [] });
  const k = p.un[ui].k, at = k.findIndex((x) => day(P[x].b) > day(person.b));
  k.splice(at < 0 ? k.length : at, 0, id);
  return id;
}

// Чоловік чи дружина кровної людини a. Якщо в неї є діти без другого з батьків, новий партнер стає ним.
// ui — до якого саме шлюбу без пари (наприклад, коли додаємо другого з батьків конкретної дитини).
export function addMate(P, a, person, ui) {
  const p = P[a];
  if (!p.blood) throw new Error('Партнера можна додати тільки кровній людині');
  if (ui !== undefined && ui >= 0) {
    if (!p.un[ui] || p.un[ui].s >= 0) throw new Error('У цьому шлюбі вже є пара');
  } else {
    ui = p.un.findIndex((u) => u.s < 0);
    if (ui < 0) { p.un.push({ s: -1, k: [] }); ui = p.un.length - 1; }
  }
  const id = P.length;
  p.un[ui].s = id;
  P.push({ ...pick(person), id, g: p.g, sp: a, ui, blood: 0 });
  return id;
}

// Чому людину не можна прибрати з дерева (порожньо — можна): прибираємо лише тих, у кого немає дітей і пари.
export function whyNotRemove(P, i) {
  const p = P[i];
  if (!p) return 'Немає такої людини';
  if (p.blood && p.par < 0) return 'Засновників роду не прибираємо';
  if (p.blood && p.un.some((u) => u.s >= 0)) return 'Спершу приберіть чоловіка чи дружину цієї людини';
  if (p.blood && p.un.some((u) => u.k.length)) return 'Спершу приберіть дітей цієї людини';
  if (!p.blood && P[p.sp].un[p.ui].k.length) return 'Спершу приберіть дітей цієї людини';
  return '';
}

// Прибрати людину: посилання на неї зникають, порожній шлюб теж. Сам рядок у P лишається, але на нього ніхто не посилається;
// при записі в базу його рядок видаляють (див. server/src/decide.js).
export function removePerson(P, i) {
  const why = whyNotRemove(P, i);
  if (why) throw new Error(why);
  const p = P[i];
  const host = p.blood ? P[p.par] : P[p.sp], ui = p.ui, u = host.un[ui];
  if (p.blood) u.k = u.k.filter((k) => k !== i); else u.s = -1;
  if (u.s < 0 && !u.k.length) {
    host.un.splice(ui, 1);
    // хто стояв у пізніших шлюбах цієї людини, зсувається на один
    for (const x of host.un.slice(ui)) {
      if (x.s >= 0) P[x.s].ui--;
      for (const k of x.k) P[k].ui--;
    }
  }
  return p.key;
}
