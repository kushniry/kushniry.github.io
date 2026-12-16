// Як записати людину із заявки на дерево. Спільне для сторінки адмінки (перевірки й перегляд)
// і для сервера (сам запис): сервер нічому з браузера не вірить і рахує все ще раз.
import { family } from './kin.js';
import { addChild, addMate } from './ops.js';

// [код, назва, як записати, стать]
export const ROLES = [
  ['sn', 'Син', 'child', 'm'], ['ds', 'Донька', 'child', 'f'], ['hb', 'Чоловік', 'mate', 'm'], ['wf', 'Дружина', 'mate', 'f'],
  ['fa', 'Тато', 'parent', 'm'], ['mo', 'Мама', 'parent', 'f'], ['br', 'Брат', 'sib', 'm'], ['si', 'Сестра', 'sib', 'f'],
  ['gf', 'Дідусь', 'gp', 'm'], ['gm', 'Бабуся', 'gp', 'f'], ['gs', 'Онук', 'gc', 'm'], ['gd', 'Онука', 'gc', 'f'], ['no', 'Не в дереві', 'none', ''],
];
export const role = (id) => ROLES.find((r) => r[0] === id) || null;

const DATE = /^(\d{2})\.(\d{2})\.(\d{4})$/;
export function okDate(s, today = new Date()) {
  const m = DATE.exec(s || '');
  if (!m) return false;
  const [d, mo, y] = [+m[1], +m[2], +m[3]], t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d && y >= 1800 && t.getTime() <= today.getTime();
}

// Здогадка з того, що написав родич: точна назва зі списку; «тато Остапа» для його мами означає чоловіка.
// «Брат двоюрідний» чи «син сестри» вирішує адмін.
export function guess(P, a, raw) {
  const F = family(P), w = String(raw || '').toLowerCase().trim().split(/\s+/), hit = ROLES.find((r) => r[1].toLowerCase() === w[0]);
  if (!hit || !P[a]) return '';
  if (hit[2] === 'parent' && w[1] && F.kids(a).some((k) => w[1].startsWith(P[k].n.slice(0, -1).toLowerCase()))) return hit[3] === 'm' ? 'hb' : 'wf';
  return w.length > 1 ? '' : hit[0];
}

// Розбір рішення адміна. d = { anchor (номер у P), role, via (номер у P), uni (номер шлюбу), raw, fields }.
// Повертає, кого куди записати, перелік перевірок і причину, чому погодити не можна (block), якщо вона є.
export function plan(P, d, today = new Date()) {
  const F = family(P), a = d.anchor, A = P[a], R = role(d.role), type = R ? R[2] : '', sx = R ? R[3] : '';
  const fl = d.fields || {}, n = (fl.n || '').trim(), f = (fl.f || '').trim();
  const checks = [], add = (ok, t) => checks.push({ ok, t });
  const kids = F.kids(a), par = F.parents(a), mates = F.mates(a);
  const orphan = kids.filter((k) => F.parents(k).length < 2);
  // брат чи сестра — дитина тих самих батьків; дідусь і бабуся — батьки тата чи мами; онуки — діти дитини
  const vs = type === 'gp' ? par : type === 'gc' ? kids : [];
  const E = type === 'sib' ? (par.find((i) => P[i].blood) ?? -1)
    : vs.length ? (vs.includes(d.via) ? d.via : vs.length === 1 ? vs[0] : -1)
      : type === 'gp' || type === 'gc' ? -1 : a;
  const et = type === 'sib' || type === 'gc' ? 'child' : type === 'gp' ? 'parent' : type;
  const lost = !!R && type !== 'none' && E < 0, ep = E >= 0 ? F.parents(E) : [];
  // у який шлюб іде дитина: для брата чи сестри — той самий, що в людини; для інших можна обрати, якщо шлюбів кілька
  let unions = [], ui;
  if (et === 'child' && E >= 0) {
    if (type === 'sib') ui = A.ui;
    else if (P[E].blood && P[E].un.length > 1) {
      unions = P[E].un.map((u, i) => ({ i, t: u.s >= 0 ? 'з ' + P[u.s].n + ' ' + P[u.s].f : 'без пари' }));
      ui = unions.some((u) => u.i === d.uni) ? d.uni : P[E].un.findIndex((u) => u.s >= 0);
      if (ui < 0) ui = 0;
    }
  }
  const raw = String(d.raw || '').trim(), g = guess(P, a, raw);
  if (!R) add(false, 'Оберіть, як записати на дереві');
  else if (d.role === g && R[1].toLowerCase() !== raw.toLowerCase()) add(true, 'Підказка: «' + raw + '» тут означає «' + R[1].toLowerCase() + '»');
  let block = R ? '' : 'Оберіть, як записати на дереві';
  const stop = (t) => { add(false, t); if (!block) block = t; };
  if (type === 'mate' && !A.blood) stop('Чоловіка чи дружину додаємо тільки людині з роду. ' + A.n + ' вже в шлюбі з ' + P[A.sp].n + ' ' + P[A.sp].f);
  else {
    if (type === 'mate' && orphan.length) add(true, 'Стане другим із батьків: ' + orphan.map((k) => P[k].n).join(', '));
    if (type === 'mate' && mates.length) add(false, 'На дереві вже є шлюб: ' + mates.map((k) => P[k].n + ' ' + P[k].f).join(', '));
  }
  if (lost) stop(vs.length ? (type === 'gp' ? 'Оберіть, по чиїй це лінії' : 'Оберіть, чия це дитина') : type === 'gc' ? 'Дітей цієї людини ще немає на дереві. Спершу додайте їх.' : 'Батьків цієї людини ще немає на дереві. Спершу додайте їх.');
  if (et === 'parent' && !lost && ep.length > 1) stop('Обоє батьків уже є на дереві: ' + ep.map((k) => P[k].n).join(' і '));
  if (et === 'parent' && !lost && !ep.length) stop(P[E].blood ? 'Це предки засновників роду. На дереві їх поки не показуємо.' : 'Це рід чоловіка чи дружини. На дереві його поки не показуємо.');
  if (type === 'sib' && !lost) add(true, 'Стане дитиною: ' + par.map((k) => P[k].n).join(' і '));
  if (unions.length) add(true, 'Дитина від шлюбу ' + unions.find((u) => u.i === ui).t);
  if (type === 'none') block = block || 'Цю людину на дерево не додаємо';
  if (type && type !== 'none') {
    if (!n) stop('Впишіть ім’я');
    if (!okDate(fl.b, today)) stop('Вкажіть дату народження: дд.мм.рррр');
    if (fl.d && !okDate(fl.d, today)) stop('Перевірте дату смерті: дд.мм.рррр');
  }
  const twin = n && f ? P.find((p) => p.n === n && p.f === f) : null;
  if (twin) add(false, 'Можливо, вже є на дереві: ' + F.full(twin.id) + ' ' + twin.f + ', ' + F.year(twin.b));
  else if (f) add(true, 'Схожих людей на дереві немає');
  return { R, type, sx, E, et, ep, vs, ui, unions, orphan, checks, block, sum: type === 'none' ? 'На дерево не додаємо' : R ? R[1] + ': ' + (n || '?') : 'Ще не визначено' };
}

// людина із полів заявки (стать — з обраної ролі)
export function personOf(fields, sx) {
  const t = (k) => String(fields[k] || '').trim();
  return { s: sx, n: t('n'), o: t('o'), f: t('f'), m: sx === 'f' ? t('m') : '', b: t('b'), d: t('d') };
}

// Записати в P (змінює масив). Повертає номер нової людини. Якщо погодити не можна — помилка зі словами для адміна.
export function apply(P, d, today = new Date()) {
  const p = plan(P, d, today);
  if (p.block) throw new Error(p.block);
  const person = personOf(d.fields, p.sx);
  if (d.key) person.key = d.key;
  if (p.et === 'child') return addChild(P, p.E, person, p.ui);
  if (p.type === 'mate') return addMate(P, d.anchor, person);
  if (p.et === 'parent') return addMate(P, p.ep[0], person, P[p.E].ui);
  throw new Error('Невідомий запис');
}
