// Назви споріднення на вигаданій родині (tests/fixtures/family.js).
//
//                     Іван + Марія
//        ┌──────────────┼──────────────────┐
//   Петро + Ганна   Олена + Степан   Андрій + Оксана | (2-й шлюб)
//    ┌────┴─────┐       │                 │              │
// Тарас+Зоя   Ліна     Роман             Юрко          Софія
//    │      +Віктор | (2-й)  │
//  Богдан    Марко   Дана   Ігор
//    │
//  Ярема
//    │
//  Злата
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { family } from '../js/kin.js';
import { fictional } from './fixtures/family.js';

const { P, id } = fictional();
const F = family(P);
const t = (me, x) => F.kin(id[me], id[x]).t;

test('прямі предки, зокрема через шлюб', () => {
  assert.equal(t('Тарас', 'Петро'), 'батько');
  assert.equal(t('Тарас', 'Ганна'), 'мама');
  assert.equal(t('Тарас', 'Іван'), 'дідусь');
  assert.equal(t('Тарас', 'Марія'), 'бабуся');
  assert.equal(t('Богдан', 'Іван'), 'прадідусь');
  assert.equal(t('Ярема', 'Марія'), 'прапрабабуся');
});

test('нащадки', () => {
  assert.equal(t('Тарас', 'Богдан'), 'син');
  assert.equal(t('Тарас', 'Ярема'), 'онук');
  assert.equal(t('Тарас', 'Злата'), 'правнучка');
  assert.equal(t('Іван', 'Злата'), 'прапраправнучка');
});

test('брати й сестри, зокрема по одному з батьків', () => {
  assert.equal(t('Тарас', 'Ліна'), 'сестра');
  assert.equal(t('Ліна', 'Тарас'), 'брат');
  assert.equal(t('Софія', 'Юрко'), 'брат по батькові');
  assert.equal(t('Марко', 'Дана'), 'сестра по мамі');
});

test('двоюрідні й троюрідні', () => {
  assert.equal(t('Тарас', 'Роман'), 'двоюрідний брат');
  assert.equal(t('Роман', 'Ліна'), 'двоюрідна сестра');
  assert.equal(t('Богдан', 'Ігор'), 'троюрідний брат');
});

test('дядьки, тітки, племінники', () => {
  assert.equal(t('Тарас', 'Олена'), 'тітка');
  assert.equal(t('Роман', 'Петро'), 'дядько');
  assert.equal(t('Олена', 'Тарас'), 'племінник');
  assert.equal(t('Тарас', 'Ігор'), 'двоюрідний племінник');
  assert.equal(t('Ярема', 'Ігор'), 'троюрідний дядько');
  assert.equal(t('Ярема', 'Олена'), 'двоюрідна прабабуся');
  assert.equal(t('Олена', 'Богдан'), 'двоюрідний онук');
});

test('чоловіки й дружини', () => {
  assert.equal(t('Тарас', 'Зоя'), 'дружина');
  assert.equal(t('Зоя', 'Тарас'), 'чоловік');
  assert.equal(t('Тарас', 'Степан'), 'чоловік: Олена вам тітка');
});

test('людина, що прийшла в родину через шлюб', () => {
  assert.equal(t('Ганна', 'Петро'), 'чоловік');
  assert.equal(t('Ганна', 'Тарас'), 'син');
  assert.equal(t('Ганна', 'Роман'), 'племінник · через чоловіка'); // Роман — племінник її чоловіка
  assert.equal(t('Зоя', 'Богдан'), 'син');
});

test('сам до себе і без вибраної людини', () => {
  assert.equal(t('Тарас', 'Тарас'), 'це ви');
  assert.deepEqual(F.kin(-1, id['Тарас']), { t: '', path: [] });
});

test('шлях іде через спільного предка, і він на своєму місці', () => {
  const r = F.kin(id['Богдан'], id['Ігор']);
  assert.deepEqual(r.path.map((i) => P[i].n), ['Богдан', 'Тарас', 'Петро', 'Іван', 'Олена', 'Роман', 'Ігор']);
  assert.equal(P[r.c].n, 'Іван');
});

test('гілка: до якої дитини засновників належить людина', () => {
  assert.equal(P[F.branch(id['Злата'])].n, 'Петро');
  assert.equal(P[F.branch(id['Зоя'])].n, 'Петро');
  assert.equal(F.branch(id['Іван']), -1);
});

import { patronymic, feminine, maskDate } from '../js/ui/add.js';
test('форма: по батькові, жіноче прізвище, дата з крапками', () => {
  assert.equal(patronymic('Богдан', true), 'Богданівна');
  assert.equal(patronymic('Богдан', false), 'Богданович');
  assert.equal(patronymic('Андрій', true), 'Андріївна');
  assert.equal(patronymic('Андрій', false), 'Андрійович');
  assert.equal(patronymic('Микола', false), 'Миколайович');
  assert.equal(patronymic('Ігор', true), 'Ігорівна');
  assert.equal(patronymic('Василь', false), 'Васильович');
  assert.equal(patronymic('Дмитро', true), 'Дмитрівна');
  assert.equal(patronymic('Ілля', false), 'Ілліч');
  assert.equal(patronymic('Сава', false), '', 'незвичне — нехай людина впише сама');
  assert.equal(feminine('Вигаданський', true), 'Вигаданська');
  assert.equal(feminine('Петров', true), 'Петрова');
  assert.equal(feminine('Кушнір', true), 'Кушнір');
  assert.equal(maskDate('01022024'), '01.02.2024');
  assert.equal(maskDate('0102'), '01.02');
  assert.equal(maskDate('01.0'), '01.0');
});
