// Перетягування, масштаб і кадрування. Місце й розмір полотна задає тільки цей об'єкт:
// усе намальоване лежить у #crown-world у світових координатах, а змінюється лише transform.
export class View {
  constructor(vp, world, onChange) {
    this.vp = vp; this.world = world; this.onChange = onChange;
    this.v = { x: 0, y: 0, k: 0.2 }; this.min = 0.08; this.max = 2.4;
    this.pt = new Map(); this.moved = 0; this.timer = 0;
    const at = (e) => { const r = vp.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    vp.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = at(e); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)), x, y); }, { passive: false });
    vp.addEventListener('pointerdown', (e) => { this.pt.set(e.pointerId, at(e)); if (this.pt.size === 1) this.moved = 0; });
    window.addEventListener('pointermove', (e) => {
      const o = this.pt.get(e.pointerId); if (!o) return; const n = at(e);
      if (this.pt.size === 1) {
        this.moved += Math.hypot(n[0] - o[0], n[1] - o[1]);
        if (this.moved > 6) this.set({ ...this.v, x: this.v.x + n[0] - o[0], y: this.v.y + n[1] - o[1] }, 0, 'pan');
      } else {
        const q = [...this.pt.entries()].find(([id]) => id !== e.pointerId)[1];
        const a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(n[0] - q[0], n[1] - q[1]);
        this.moved = 99; this.zoom(b / (a || 1), (n[0] + q[0]) / 2, (n[1] + q[1]) / 2);
      }
      this.pt.set(e.pointerId, n);
    });
    const up = (e) => { this.pt.delete(e.pointerId); };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    // після перетягування натискання не спрацьовує
    vp.addEventListener('click', (e) => { if (this.moved > 6) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  get W() { return this.vp.clientWidth; }
  get H() { return this.vp.clientHeight; }
  zoom(f, x, y) {
    const k = Math.min(this.max, Math.max(this.min, this.v.k * f)), r = k / this.v.k;
    this.set({ k, x: x - (x - this.v.x) * r, y: y - (y - this.v.y) * r }, 0, 'zoom');
  }
  set(v, ms = 0, why = 'fit') {
    this.v = v; const w = this.world;
    w.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(.3,.05,.2,1)' : 'none';
    w.style.transform = 'translate(' + v.x + 'px,' + v.y + 'px) scale(' + v.k + ')';
    w.style.setProperty('--ik', 1 / v.k);
    clearTimeout(this.timer);
    this.onChange(why, true);
    this.timer = setTimeout(() => this.onChange(why, false), ms + 30);
  }
  // box у світових одиницях; pad = [верх, право, низ, ліво] у пікселях екрана
  fit(box, pad, maxK = 1.1, ms = 650) {
    const W = this.W - pad[1] - pad[3], H = this.H - pad[0] - pad[2], w = box[2] - box[0], h = box[3] - box[1];
    const k = Math.min(maxK, W / w, H / h);
    this.set({ k, x: pad[3] + (W - w * k) / 2 - box[0] * k, y: pad[0] + (H - h * k) / 2 - box[1] * k }, ms);
  }
  toScreen(x, y) { return [this.v.x + x * this.v.k, this.v.y + y * this.v.k]; }
}
