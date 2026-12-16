export const $ = (id) => document.getElementById(id);
export const mk = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// пошук за ім'ям, по батькові, прізвищем чи дівочим прізвищем: кожне слово — початок одного з них
export function matches(p, q) {
  const words = (p.n + ' ' + p.o + ' ' + p.f + ' ' + (p.m || '')).toLowerCase().replace(/[’']/g, '').split(/\s+/);
  return q.toLowerCase().replace(/[’']/g, '').split(/\s+/).filter(Boolean).every((t) => words.some((w) => w.startsWith(t)));
}
