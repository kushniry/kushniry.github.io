// Як адмін записує людину із заявки: ролі, перевірки з макета Admin і сам запис.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { family } from '../js/kin.js';
import { plan, apply, guess } from '../js/place.js';
import { fictional } from './fixtures/family.js';

const fields = (n, extra = {}) => ({ n, f: 'Вигаданий', b: '02.02.2010', ...extra });
const go = (P, anchor, role, more = {}) => apply(P, { anchor, role, raw: '', fields: fields('Новий'), ...more });
const texts = (p) => p.checks.map((c) => c.t).join(' | ');

test('здогадка: точне слово, «тато <ім’я дитини>» — чоловік, складне — адміну', () => {
  const { P, id } = fictional();
  assert.equal(guess(P, id['Тарас'], 'Донька'), 'ds');
  assert.equal(guess(P, id['Зоя'], 'тато Богдана'), 'hb');
  assert.equal(guess(P, id['Тарас'], 'брат двоюрідний'), '');
  assert.equal(guess(P, id['Тарас'], 'донічка'), '');
});

test('кожна роль стає правильною спорідненістю', () => {
  const cases = [
    ['Тарас', 'sn', 'Богдан', 'брат'],
    ['Зоя', 'ds', 'Богдан', 'сестра'],
    ['Тарас', 'br', 'Тарас', 'брат'],
    ['Тарас', 'si', 'Богдан', 'тітка'],
    ['Богдан', 'gs', 'Богдан', 'онук'],
    ['Ярема', 'gd', 'Ярема', 'онука', { via: 'Злата' }],
    ['Ліна', 'hb', 'Дана', 'батько'],
  ];
  for (const [a, r, from, want, extra = {}] of cases) {
    const { P, id } = fictional();
    const more = { ...extra };
    if (more.via) more.via = id[more.via];
    if (r === 'gs') { const k = go(P, id['Богдан'], 'gs', { via: id['Ярема'] }); assert.equal(family(P).kin(id[from], k).t, want, r); continue; }
    if (r === 'gd') { const k = apply(P, { anchor: id['Богдан'], role: 'gd', fields: fields('Нова'), via: id['Ярема'] }); assert.equal(family(P).kin(id['Богдан'], k).t, 'онука'); continue; }
    const k = apply(P, { anchor: id[a], role: r, fields: fields('Новий'), ...more });
    assert.equal(family(P).kin(id[from], k).t, want, a + ' ' + r);
  }
});

test('дружина для людини з дітьми без другого з батьків стає їхньою мамою', () => {
  const { P, id } = fictional();
  const p = plan(P, { anchor: id['Ярема'], role: 'wf', fields: fields('Нова') });
  assert.match(texts(p), /Стане другим із батьків: Злата/);
  const k = apply(P, { anchor: id['Ярема'], role: 'wf', fields: fields('Нова') });
  assert.equal(family(P).kin(id['Злата'], k).t, 'мама');
});

test('тато для людини, в якої є лише мама з роду', () => {
  const { P, id } = fictional();
  // у Софії тато Андрій з роду, другого з батьків немає
  const p = plan(P, { anchor: id['Софія'], role: 'mo', fields: fields('Нова') });
  assert.equal(p.block, '');
  const k = apply(P, { anchor: id['Софія'], role: 'mo', fields: fields('Нова') });
  assert.equal(family(P).kin(id['Софія'], k).t, 'мама');
  assert.equal(family(P).kin(id['Юрко'], k).t.includes('мама'), false, 'Юрко з іншого шлюбу');
});

test('перевірки блокують неможливе', () => {
  const { P, id } = fictional();
  const block = (anchor, r, more = {}) => plan(P, { anchor: id[anchor], role: r, fields: fields('Х'), ...more }).block;
  assert.match(block('Богдан', 'fa'), /Обоє батьків/);
  assert.match(block('Іван', 'fa'), /предки засновників/);
  assert.match(block('Зоя', 'mo'), /рід чоловіка чи дружини/);
  assert.match(block('Зоя', 'hb'), /тільки людині з роду/);
  assert.match(block('Тарас', 'gf'), /по чиїй/, 'двоє батьків — треба обрати лінію');
  assert.match(block('Тарас', 'gf', { via: id['Ганна'] }), /рід чоловіка чи дружини/);
  assert.match(block('Злата', 'gs'), /Дітей цієї людини ще немає/);
  assert.match(block('Тарас', 'no'), /не додаємо/);
  assert.match(block('Тарас', ''), /Оберіть, як записати/);
  assert.match(plan(P, { anchor: id['Тарас'], role: 'sn', fields: { n: '', b: '01.01.2000' } }).block, /ім’я/);
  assert.match(plan(P, { anchor: id['Тарас'], role: 'sn', fields: { n: 'А', b: '31.02.2000' } }).block, /дату народження/);
  assert.match(plan(P, { anchor: id['Тарас'], role: 'sn', fields: { n: 'А', b: '01.01.2999' } }).block, /дату народження/);
});

test('можливий двійник і шлюб, що вже є', () => {
  const { P, id } = fictional();
  const p = plan(P, { anchor: id['Тарас'], role: 'sn', fields: { n: 'Богдан', f: 'Вигаданий', b: '01.01.2000' } });
  assert.match(texts(p), /Можливо, вже є на дереві: Богдан/);
  assert.equal(p.block, '', 'двійник — лише попередження');
  assert.match(texts(plan(P, { anchor: id['Тарас'], role: 'wf', fields: fields('Друга') })), /вже є шлюб: Зоя/);
});

test('дитина людини з кількома шлюбами: адмін обирає шлюб', () => {
  const { P, id } = fictional();
  const p = plan(P, { anchor: id['Ліна'], role: 'sn', fields: fields('Новий') });
  assert.equal(p.unions.length, 2);
  const k = apply(P, { anchor: id['Ліна'], role: 'sn', uni: 1, fields: fields('Новий') });
  assert.equal(family(P).kin(id['Дана'], k).t, 'брат');
  assert.deepEqual(family(P).parents(k), [id['Ліна']]);
});
