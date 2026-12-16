// Додавання людей у дерево (ті самі функції виконуватиме погодження в адмінці).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { family } from '../js/kin.js';
import { addChild, addMate, whyNotRemove, removePerson } from '../js/ops.js';
import { fictional } from './fixtures/family.js';

test('дитина кровної людини потрапляє в її шлюб і отримує сталий ключ', () => {
  const { P, id } = fictional();
  const k = addChild(P, id['Ігор'], { s: 'f', n: 'Нова', f: 'Вигадана', b: '01.01.2020' });
  assert.equal(P[k].par, id['Ігор']); assert.equal(P[k].g, P[id['Ігор']].g + 1);
  assert.match(P[k].key, /^[a-z0-9]{6}$/);
  assert.equal(family(P).kin(id['Роман'], k).t, 'онука');
});

test('дитина партнера йде в спільний шлюб', () => {
  const { P, id } = fictional();
  const k = addChild(P, id['Зоя'], { s: 'm', n: 'Новий', f: 'Вигаданий', b: '01.01.2020' });
  const F = family(P);
  assert.deepEqual(F.parents(k).sort(), [id['Тарас'], id['Зоя']].sort());
  assert.equal(F.kin(id['Богдан'], k).t, 'брат');
});

test('новий партнер стає другим із батьків для дітей без нього', () => {
  const { P, id } = fictional();
  const w = addMate(P, id['Роман'], { s: 'f', n: 'Нова', f: 'Вигадана', b: '01.01.1980' });
  const F = family(P);
  assert.deepEqual(F.parents(id['Ігор']).sort(), [id['Роман'], w].sort());
  assert.equal(F.kin(id['Ігор'], w).t, 'мама');
});

test('партнера можна додати тільки кровній людині', () => {
  const { P, id } = fictional();
  assert.throws(() => addMate(P, id['Зоя'], { s: 'm', n: 'Х', b: '01.01.1980' }));
});

test('діти стоять за датою народження; можна обрати шлюб', () => {
  const { P, id } = fictional();
  const a = addChild(P, id['Ліна'], { s: 'f', n: 'Старша', f: 'Вигадана', b: '01.01.1940' });
  assert.equal(P[id['Ліна']].un[0].k[0], a, 'народжена раніше стоїть першою');
  const b = addChild(P, id['Ліна'], { s: 'm', n: 'Другий', f: 'Вигаданий', b: '01.01.2000' }, 1);
  assert.equal(P[b].ui, 1);
  assert.ok(P[id['Ліна']].un[1].k.includes(b));
});

test('другого з батьків додаємо саме в шлюб дитини', () => {
  const { P, id } = fictional();
  assert.throws(() => addMate(P, id['Андрій'], { s: 'f', n: 'Х', b: '01.01.1960' }, 0), /вже є пара/);
  const w = addMate(P, id['Андрій'], { s: 'f', n: 'Друга', f: 'Вигадана', b: '01.01.1960' }, 1);
  assert.deepEqual(family(P).parents(id['Софія']).sort(), [id['Андрій'], w].sort());
});

test('прибрати можна лише людину без дітей і пари; порожній шлюб зникає', () => {
  const { P, id } = fictional();
  assert.match(whyNotRemove(P, id['Тарас']), /чоловіка чи дружину/);
  assert.match(whyNotRemove(P, id['Іван']), /Засновників/);
  assert.match(whyNotRemove(P, id['Віктор']), /дітей/);
  assert.equal(whyNotRemove(P, id['Злата']), '');
  removePerson(P, id['Злата']);
  assert.deepEqual(P[id['Ярема']].un, [], 'шлюб без пари й дітей прибрано');
  // Юрко — єдина дитина першого шлюбу Андрія; Софія з другого шлюбу зсувається на місце першого
  removePerson(P, id['Юрко']);
  assert.equal(P[id['Андрій']].un.length, 2);
  removePerson(P, id['Оксана']);
  assert.equal(P[id['Андрій']].un.length, 1);
  assert.equal(P[id['Софія']].ui, 0);
  assert.deepEqual(family(P).parents(id['Софія']), [id['Андрій']]);
});
