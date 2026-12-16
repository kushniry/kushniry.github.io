// Локальний сервер для розробки. Дані родини бере з приватної папки ../tree,
// яка не входить у цей репозиторій. Імітує майбутнє API: /api/tree і /api/photo/:id.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addChild, addMate } from '../js/ops.js';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TREE = path.resolve(SITE, '../tree');
const PORT = +(process.env.PORT || 8787);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

function tree(extra) {
  const P = JSON.parse(fs.readFileSync(path.join(TREE, 'data/people.json'), 'utf8'));
  P.forEach((q) => { delete q.x; delete q.y; q.key = String(q.id); }); // сталий ключ: номер на плакаті
  if (extra) for (const e of JSON.parse(fs.readFileSync(path.join(TREE, 'probe/extra.json'), 'utf8'))) (e.op === 'child' ? addChild : addMate)(P, e.a, e.person);
  return P.map((q) => ({ ...q, ph: fs.existsSync(path.join(TREE, 'data/photos', q.key + '.jpg')) ? 1 : 0 }));
}

function send(res, file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/tree') {
    res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' });
    return res.end(JSON.stringify(tree(u.searchParams.has('extra'))));
  }
  const ph = u.pathname.match(/^\/api\/photo\/([a-z0-9]+)$/);
  if (ph) return send(res, path.join(TREE, 'data/photos', ph[1] + '.jpg'));
  const f = path.join(SITE, path.normalize(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!f.startsWith(SITE)) { res.writeHead(403); return res.end(); }
  send(res, f);
}).listen(PORT, '127.0.0.1', () => console.log('http://127.0.0.1:' + PORT + '/'));
