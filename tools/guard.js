// Сторож публічного репозиторію: перед комітом шукає в файлах дані родини, пошти й ключі.
// Список людей бере з приватної папки ../tree (її в репозиторії немає), тож працює лише на цьому комп'ютері.
//   node tools/guard.js            — усі файли, які git бачить (відстежені й нові, без .gitignore)
//   node tools/guard.js --staged   — лише те, що піде в коміт (так його викликає .git/hooks/pre-commit)
// Знайдене друкує без самих збігів: файл, рядок і вид знахідки, щоб імена не потрапляли в журнали.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PEOPLE = path.resolve(SITE, '../tree/data/people.json');
const staged = process.argv.includes('--staged');
const git = (...a) => execFileSync('git', a, { cwd: SITE, encoding: 'buffer', maxBuffer: 1 << 28 });

if (!fs.existsSync(PEOPLE)) { console.error('Сторож: немає ' + PEOPLE + ' — без списку людей перевірити неможливо, коміт зупинено.'); process.exit(1); }
const P = JSON.parse(fs.readFileSync(PEOPLE, 'utf8'));

// Прізвище роду стоїть у назві сайту й організації (kushniry), тож його дозволено.
const ALLOWED = new Set(['Кушнір']);
// Малюнки дерева без облич і QR з книги — єдині картинки, які можна викласти.
const IMAGES_OK = /^(art\/(bark|fg|fw|oak|pleaf|root|wood)\.webp|qr\/qr_book\.(png|svg))$/;

const L = '\\p{L}\\p{M}\'’ʼ', W = '\\p{L}\\p{M}'; // L — усередині слова (з апострофом), W — межа слова
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// основа без закінчення, щоб ловити відмінки: Пробна → Пробн(ої), Вигаданий → Вигадан(ого)
const stem = (w) => { const s = w.replace(/(ий|ій|ая|а|я|о|е|і|и|й|ь)$/u, ''); return s.length >= 4 ? s : w; };
const surnames = [...new Set(P.flatMap((p) => [p.f, p.m]).filter(Boolean).flatMap((s) => s.split(/[\s-]+/)))].filter((s) => s.length >= 3 && !ALLOWED.has(s));
const firsts = [...new Set(P.map((p) => p.n).filter(Boolean))];
const rxSur = new RegExp('(?<![' + W + '])(' + surnames.map((s) => esc(stem(s))).sort((a, b) => b.length - a.length).join('|') + ')[' + L + ']{0,4}(?![' + W + '])', 'gu');
// ім'я поруч із прізвищем (зокрема Кушнір) — уже конкретна людина
const rxFirstPair = new RegExp('(?<![' + W + '])(' + firsts.map((s) => esc(stem(s))).join('|') + ')[' + L + ']{0,4}\\s+(Кушнір|' + surnames.map((s) => esc(stem(s))).join('|') + ')', 'gu');
const MON = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const dates = new Set();
for (const p of P) for (const d of [p.b, p.d]) {
  const m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(d || ''); if (!m) continue;
  dates.add(m[0]); dates.add(m[3] + '-' + m[2] + '-' + m[1]); dates.add(+m[1] + ' ' + MON[+m[2] - 1] + ' ' + m[3]);
}
const rxDate = new RegExp('(' + [...dates].map(esc).join('|') + ')', 'g');
const CHECKS = [
  ['прізвище з родини', rxSur],
  ['ім’я з прізвищем', rxFirstPair],
  ['дата народження чи смерті з родини', rxDate],
  ['пошта', /[\w.+-]+@[\w-]+\.[\w.-]+/g],
  ['секретний ключ Turnstile', /0x4AAAAAAA[\w-]{20,}/g],
  ['приватний ключ', /-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
  ['токен GitHub', /\b(ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{20,}/g],
  ['ключ AWS', /\bAKIA[0-9A-Z]{16}\b/g],
  ['довгий шістнадцятковий ключ', /\b[0-9a-f]{64}\b/g],
  ['секрет у коді', /(secret|token|password|passwd|api[_-]?key)\s*[:=]\s*['"][^'"\s]{16,}['"]/gi],
];

const files = staged
  ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z').toString('utf8').split('\0').filter(Boolean)
  : git('ls-files', '-co', '--exclude-standard', '-z').toString('utf8').split('\0').filter(Boolean);
const read = (f) => (staged ? git('show', ':' + f) : fs.readFileSync(path.join(SITE, f)));

const found = [];
for (const f of files) {
  if (/\.(png|jpe?g|webp|gif|avif|heic|bmp|tiff?)$/i.test(f)) { if (!IMAGES_OK.test(f)) found.push([f, 0, 'картинка поза дозволеним списком (фото?)']); continue; }
  if (/\.(pdf|zip|sqlite|db|bin)$/i.test(f) || /(^|\/)\.env/.test(f)) { found.push([f, 0, 'файл такого типу не викладаємо']); continue; }
  if (f === 'package-lock.json') continue; // хеші пакетів npm, своїх даних там немає
  const text = read(f).toString('utf8');
  text.split('\n').forEach((line, i) => { for (const [what, rx] of CHECKS) { rx.lastIndex = 0; if (rx.test(line)) found.push([f, i + 1, what]); } });
}

if (found.length) {
  console.error('Сторож зупинив коміт: знайдено ' + found.length + ' місць, схожих на дані родини чи секрети.');
  for (const [f, n, what] of found) console.error('  ' + f + (n ? ':' + n : '') + ' — ' + what);
  console.error('Приберіть їх (у тестах лише вигадані люди й номери з плаката) і спробуйте ще раз.');
  process.exit(1);
}
console.log('Сторож: перевірено файлів ' + files.length + ', даних родини й секретів не знайдено.');
