// Дані дерева: з сервера, а якщо він не відповідає, то з останньої копії в браузері.
const CACHE = 'kushniry-tree';

export async function loadTree(api, extra) {
  const url = api + '/tree' + (extra ? '?extra' : '');
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(CACHE)); } catch (e) { /* немає копії */ }
  try {
    // повільний інтернет: якщо є копія, довго не чекаємо (наступного разу буде свіжа); без копії чекаємо довше
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), cached && !extra ? 6000 : 30000);
    const r = await fetch(url, { cache: 'no-cache', signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const P = await r.json();
    if (!extra) try { localStorage.setItem(CACHE, JSON.stringify(P)); } catch (e) { /* місця немає — не страшно */ }
    return P;
  } catch (e) {
    if (cached && !extra) return cached;
    throw e;
  }
}

// хто я: сталий ключ людини в пам'яті браузера
const ME = 'kushniry-me', SEEN = 'kushniry-seen';
export const memory = {
  me() { try { return localStorage.getItem(ME); } catch (e) { return null; } },
  setMe(key) { try { localStorage.setItem(ME, key); localStorage.setItem(SEEN, '1'); } catch (e) { /* приватний режим */ } },
  seen() { try { return !!localStorage.getItem(SEEN) || !!localStorage.getItem(ME); } catch (e) { return true; } },
  setSeen() { try { localStorage.setItem(SEEN, '1'); } catch (e) { /* приватний режим */ } },
};
