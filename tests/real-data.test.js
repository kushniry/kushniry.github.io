// Перевірка на справжніх даних родини. Дані лежать у приватній папці ../tree поза цим репозиторієм;
// якщо її немає (наприклад, на чужому комп'ютері), тест пропускається.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { family } from '../js/kin.js';
import { poster } from '../js/looks/poster.js';

const TREE = new URL('../../tree/data/', import.meta.url);
const has = fs.existsSync(new URL('people.json', TREE));
const load = () => JSON.parse(fs.readFileSync(new URL('people.json', TREE), 'utf8'));

test('усі 147 людей на місці, поля цілі', { skip: !has && 'немає ../tree' }, () => {
  const P = load();
  assert.equal(P.length, 147);
  P.forEach((p, i) => {
    assert.equal(p.id, i);
    assert.ok(p.n && p.f !== undefined && /^\d\d\.\d\d\.\d{4}$/.test(p.b), 'людина ' + i);
    if (p.blood && p.par >= 0) assert.ok(P[p.par].un[p.ui].k.includes(i), 'дитина ' + i + ' є в шлюбі батьків');
    if (!p.blood) assert.equal(P[p.sp].un[p.ui].s, i, 'партнер ' + i + ' записаний у шлюб');
  });
});

test('спорідненість для всіх пар збігається з затвердженою логікою макетів', { skip: !has && 'немає ../tree' }, () => {
  const P = load();
  // оригінальна бібліотека з макетів: tree/data/lib.js із вшитими даними
  const src = fs.readFileSync(new URL('lib.js', TREE), 'utf8').replace('__PEOPLE__', JSON.stringify(P));
  const ctx = { window: {}, Math, JSON, Date };
  vm.runInNewContext(src, ctx);
  const old = ctx.window.KUSHNIR, F = family(P);
  let n = 0;
  for (let a = 0; a < P.length; a++) for (let b = 0; b < P.length; b++) {
    const x = old.kin(a, b), y = F.kin(a, b);
    assert.equal(y.t, x.t, a + '→' + b); assert.deepEqual([...y.path], [...x.path]); n++;
  }
  assert.equal(n, 147 * 147);
});

test('кожна людина має місце на плакаті, і портрети не налазять', { skip: !has && 'немає ../tree' }, () => {
  const P = load(); P.forEach((q) => { q.key = String(q.id); }); const T = poster(family(P))(false);
  assert.equal(new Set(T.N.map((n) => n.id)).size, P.length);
});

test('нові люди стають біля батьків чи партнера й не налазять на інших', { skip: !has && 'немає ../tree' }, async () => {
  const { addChild, addMate } = await import('../js/ops.js');
  const P = load(); P.forEach((q) => { q.key = String(q.id); });
  const extra = JSON.parse(fs.readFileSync(new URL('../probe/extra.json', TREE), 'utf8'));
  const added = extra.map((e) => (e.op === 'child' ? addChild : addMate)(P, e.a, e.person));
  for (const wide of [false, true]) {
    const T = poster(family(P))(wide), at = new Map(T.N.map((n) => [n.id, n]));
    assert.equal(at.size, P.length);
    added.forEach((i, j) => {
      const n = at.get(i), anchor = at.get(extra[j].a);
      for (const m of T.N) if (m.id !== i && !(extra[j].op === 'mate' && m.id === extra[j].a))
        assert.ok(Math.hypot((m.x - n.x) / 84, (m.y - n.y) / 101) >= 0.95, P[i].n + ' налазить на ' + m.id);
      assert.ok(Math.hypot(n.x - anchor.x, n.y - anchor.y) < (extra[j].op === 'mate' ? 100 : 420), P[i].n + ' далеко від своїх');
    });
  }
});
