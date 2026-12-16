// Картка людини: хто це, ким доводиться мені, шлях через рідних і найближча родина.
// Нічого не знає про вигляд дерева: отримує родину (F), вибрану людину і мене.
import { esc } from './dom.js';

export function cardHTML({ F, sel, me, phone, more, photo }) {
  const P = F.P, p = P[sel], rel = me >= 0 && me !== sel ? F.kin(me, sel) : null;
  const face = (i, cls = '') => (P[i].ph ? '<img alt="" src="' + photo(i) + '">' : '<i>' + esc(P[i].n[0]) + '</i>') ;
  const a = F.age(sel);
  const dates = p.d ? F.date(p.b) + ' – ' + F.date(p.d) : F.date(p.b) + (a >= 0 ? ' · ' + F.plural(a, 'рік', 'роки', 'років') : '');
  let h = '<div class="c-top"><span class="c-ph">' + face(sel) + '</span><div class="c-name"><h2>' + esc(F.full(sel)) + '</h2><div class="c-sur">' + esc(F.sur(sel)) + '</div><div class="c-dates">' + esc(dates) + '</div></div></div>';
  h += '<button class="c-x" type="button" data-act="close" aria-label="Закрити картку"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15"/></svg></button>';

  if (me >= 0) {
    const k = rel ? rel.t : '';
    const title = sel === me ? 'Це ви. Торкніться когось на дереві' : /:| · /.test(k) ? k[0].toUpperCase() + k.slice(1) : (p.s === 'f' ? 'Ваша ' : 'Ваш ') + k;
    h += '<div class="c-kin"><div class="c-kin-t">' + esc(title) + '</div>';
    if (rel && rel.path.length > 2) {
      const many = rel.path.length > 7;
      h += '<div class="c-chain' + (many ? ' many' : '') + '">' + rel.path.map((i, j) => '<button type="button" data-go="' + i + '" class="' + (i === me ? 'me' : i === sel ? 'sel' : '') + (many && j % 2 ? ' low' : '') + '"><span class="c-mini">' + face(i) + '</span><span>' + (i === me ? 'Я' : esc(P[i].n)) + '</span></button>').join('') + '</div>';
      // спільні предки: батьки, від яких іде і моя, і її лінія
      const pu = rel.path.filter((i) => P[i].blood && P[i].par === rel.c).map((i) => P[i].ui);
      if (pu.length === 2 && rel.path.length > 3) {
        const mate = P[rel.c].un[pu[0]].s;
        h += '<div class="c-anc">' + (pu[0] === pu[1] && mate >= 0 ? 'Спільні предки: ' + esc(P[rel.c].n) + ' і ' + esc(P[mate].n) : 'Спільний предок: ' + esc(P[rel.c].n)) + '</div>';
      }
    }
    h += '</div>';
  } else {
    h += '<button type="button" class="c-ask" data-act="who">Оберіть себе, щоб побачити, хто ви одне одному</button>';
  }

  if (!phone || more) {
    const groups = [['Батьки', F.parents(sel)], [p.s === 'f' ? 'Чоловік' : 'Дружина', F.mates(sel)], ['Діти', F.kids(sel)], ['Брати й сестри', p.blood ? F.sib(sel) : []]];
    for (const [t, ids] of groups) if (ids.length) h += '<div class="c-group"><div class="c-gt">' + t + '</div><div class="c-chips">' + ids.map((i) => '<button type="button" data-go="' + i + '"><span class="c-mini">' + face(i) + '</span>' + esc(P[i].n) + '</button>').join('') + '</div></div>';
  }
  if (!phone || more) h += '<div class="c-acts c-help"><button type="button" class="c-btn soft" data-act="add">Додати рідних</button><button type="button" class="c-btn soft" data-act="fix">Тут помилка</button></div>';
  const acts = [];
  if (sel !== me && !p.d) acts.push('<button type="button" class="c-btn line" data-act="me">Це я</button>');
  if (phone && !more) acts.push('<button type="button" class="c-btn dark" data-act="more">Докладніше</button>');
  if (acts.length) h += '<div class="c-acts">' + acts.join('') + '</div>';
  return h;
}
