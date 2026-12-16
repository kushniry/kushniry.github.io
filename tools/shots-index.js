// Сторінка зі всіма знімками: shots/index.html (папка shots/ не входить у репозиторій).
import fs from 'node:fs';
const MOB = [['основний', 'основний 390×844'], ['малий', 'малий 320×568'], ['se', 'iPhone SE 375×667'], ['android', 'Android 360×640'], ['великий', 'великий 412×915'],
  ['шрифт130', 'шрифт 130 %'], ['шрифт150', 'шрифт 150 %'], ['safari', 'Safari 390×844'], ['safari-малий', 'Safari 320×568'], ['firefox', 'Firefox 390×844'], ['мережа', 'повільний інтернет, без сервера, старий браузер']];
export function writeIndex() {
  const dir = new URL('../shots/', import.meta.url);
  const all = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
  const fig = (f) => '<figure><img src="' + f + '" loading="lazy"><figcaption>' + f.replace(/^.*?-\d+-?|\.png$/g, '').replace(/-/g, ' ') + '</figcaption></figure>';
  const part = (k, t, c) => { const fs_ = all.filter((f) => f.startsWith(k + '-') && /^\d/.test(f.slice(k.length + 1))); return fs_.length ? '<h2>' + t + '</h2><div class="g ' + c + '">' + fs_.map(fig).join('') + '</div>' : ''; };
  fs.writeFileSync(new URL('index.html', dir), '<!doctype html><meta charset=utf-8><title>Знімки дерева</title><style>body{font-family:sans-serif;background:#e6dac4;margin:20px}h2{margin:24px 0 8px}.g{display:flex;flex-wrap:wrap;gap:14px}figure{margin:0}figure img{display:block;border-radius:10px;box-shadow:0 2px 8px #0003}.p img{width:300px}.d img{width:640px}figcaption{font-size:14px;margin-top:4px}</style><h1>Знімки дерева</h1>'
    + part('live-phone', 'Живий сайт kushniry.github.io · телефон 390×844', 'p') + part('live-desk', 'Живий сайт · комп’ютер 1280×860', 'd')
    + part('prod-phone', 'Справжній сервер · телефон 390×844', 'p') + part('prod-desk', 'Справжній сервер · комп’ютер 1280×860', 'd')
    + part('flow-phone', 'Форма й погодження · телефон', 'p') + part('flow-desk', 'Форма й погодження · комп’ютер', 'd')
    + part('admin-phone', 'Адмінка · телефон', 'p') + part('admin-desk', 'Адмінка · комп’ютер', 'd')
    + MOB.map(([k, t, c]) => part('mob-' + k, 'Телефони · ' + t, c || 'p')).join('')
    + part('phone', 'Сценарій з вигаданими людьми · телефон', 'p') + part('desk', 'Сценарій з вигаданими людьми · комп’ютер', 'd'));
}
