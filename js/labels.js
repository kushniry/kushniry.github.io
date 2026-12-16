// Розміщення підписів у пікселях екрана: біля свого портрета, не на обличчях,
// не на інших підписах і не за краєм екрана. Однаково працює для будь-якого вигляду дерева.

// частка, на яку прямокутник b заходить на саме фото портрета o (0 — не заходить).
// Рамку (зовнішні чверть радіуса) підпис закривати може, як бирка на рамці.
const FACE = 0.74;
function onFace(b, o, grow = 0) {
  const x = Math.max(b[0], Math.min(o.x, b[2])), y = Math.max(b[1], Math.min(o.y, b[3]));
  const e = Math.hypot((x - o.x) / (o.rx * FACE + grow), (y - o.y) / (o.ry * FACE + grow));
  return e < 1 ? 1 - e : 0;
}
const cross = (a, b, m = 0) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + m) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + m);
const far = (f, x, y) => Math.hypot((f.x - x) / f.rx, (f.y - y) / f.ry);

// 16 напрямків; униз найкраще, далі вгору, вбік, навскіс
const DIRS = [];
for (let a = 0; a < 16; a++) {
  const t = a / 16 * 2 * Math.PI, dx = Math.sin(t), dy = Math.cos(t);
  DIRS.push([dx, dy, dy > 0.9 ? 0 : dy < -0.9 ? 3 : Math.abs(dx) > 0.9 ? 6 : 9]);
}

/**
 * items: [{key, x, y, rx, ry, w, h, own?}] — центр і півосі свого портрета, розмір підпису (px екрана);
 *        own — ключі облич, на які цьому підпису можна заходити (табличка родини на своїй родині)
 * faces: [{key, x, y, rx, ry, dim}] — усі видимі портрети; dim — притемнений, на нього заходити можна
 * box: [ліво, верх, право, низ] — де підпис ще видно повністю
 * Повертає Map key → {x, y, ok}.
 */
export function placeLabels(items, faces, box) {
  const C = items.map((it) => {
    const out = [];
    for (const [dx, dy, pen] of DIRS) for (const extra of it.own ? [0, 8, 18, 30, 46, 64, 86, 110] : [0, 6, 14, 26, 42, 60]) {
      let x = it.x + dx * (it.rx * FACE + extra), y = it.y + dy * (it.ry * FACE + extra), t = 0;
      let b = [x - it.w / 2, y - it.h / 2, x + it.w / 2, y + it.h / 2];
      while (t < 60 && onFace(b, it, 1) > 0) { x += dx * 2; y += dy * 2; b = [x - it.w / 2, y - it.h / 2, x + it.w / 2, y + it.h / 2]; t++; }
      let p = pen + extra * 0.7;
      // за краєм екрана: підсуваємо всередину (на вузькому екрані табличка інакше не влазить), а якщо не влазить узагалі — штраф
      const sx = b[0] < box[0] ? box[0] - b[0] : b[2] > box[2] ? box[2] - b[2] : 0, sy = b[1] < box[1] ? box[1] - b[1] : b[3] > box[3] ? box[3] - b[3] : 0;
      if (sx || sy) {
        x += sx; y += sy; b = [x - it.w / 2, y - it.h / 2, x + it.w / 2, y + it.h / 2]; p += 40 + (Math.abs(sx) + Math.abs(sy)) * 3;
        if (b[0] < box[0] - 0.5 || b[1] < box[1] - 0.5 || b[2] > box[2] + 0.5 || b[3] > box[3] + 0.5 || onFace(b, it, 1) > 0) p += 5000;
      }
      const mine = far(it, x, y);
      for (const f of faces) if (f.key !== it.key) {
        const z = onFace(b, f, 2), ok = f.dim || (it.own && it.own.has(f.key));
        if (z > 0) p += ok ? 25 + z * 80 : 700 + z * 3000;
        else if (!f.dim && !it.own && far(f, x, y) < mine) p += 220; // підпис ближче до чужого обличчя, ніж до свого
      }
      out.push({ x, y, b, p });
    }
    return out.sort((a, b) => a.p - b.p);
  });
  const pick = C.map((c) => c[0]);
  const cost = (i, c) => { let v = c.p; pick.forEach((o, j) => { if (j !== i) { const z = cross(c.b, o.b, 3); if (z) v += 900 + z; } }); return v; };
  for (let r = 0; r < 40; r++) {
    let ch = 0;
    C.forEach((cs, i) => { let m = cost(i, pick[i]), o = pick[i]; for (const c of cs) { if (c.p >= m) break; const v = cost(i, c); if (v < m - 0.01) { m = v; o = c; } } if (o !== pick[i]) { pick[i] = o; ch++; } });
    if (!ch) break;
  }
  const res = new Map();
  items.forEach((it, i) => res.set(it.key, { x: pick[i].x, y: pick[i].y, ok: cost(i, pick[i]) < 700 }));
  return res;
}
