// Screen changes are cloth. A whole kanga, cut into bands with a pinked edge, is pulled across the screen and pulled away again.
// Each band is one bitmap moved by the compositor, so the cloth keeps moving smoothly even while a world is being built.
import { h, calm, nap } from './dom.js';
import { clothBitmap, clothOf, inks } from './kanga.js';
const IN = 470,
  OUT = 420,
  LAG = 80;
export class Wipe {
  constructor(el, C) {
    this.el = el;
    this.C = C;
    this.sheets = [];
    el.classList.add('wipes');
  }
  /** the finished cloth for this screen size: once drawn it is kept, so a prepared wipe starts at once */
  bitmap(world) {
    const W = innerWidth,
      H = innerHeight,
      px = Math.min(devicePixelRatio || 1, W * H > 2.6e6 ? 1 : 1.5);
    return { px, W, H, art: clothBitmap(clothOf(world), W * px, H * px, { px, lane: this.lane() * px }) };
  }
  lane() {
    return parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.1;
  }
  prepare(world) {
    this.bitmap(world);
  }
  sheet(world) {
    const { px, W, H, art } = this.bitmap(world),
      n = W > H ? 20 : 26,
      bh = Math.ceil(H / n),
      T = Math.round(bh * 0.62),
      K = inks(clothOf(world)),
      el = h('div.wipe'),
      bands = [];
    el.dataset.world = world;
    for (let i = 0; i < n; i++) {
      const y = i * bh;
      if (y >= H) break;
      const c = document.createElement('canvas'),
        x = c.getContext('2d');
      c.width = (W + T * 2) * px;
      c.height = (bh + 1) * px;
      c.style.cssText = `left:${-T}px;top:${y}px;width:${W + T * 2}px;height:${bh + 1}px`;
      const q = c.height,
        t = T * px,
        R = c.width;
      x.fillStyle = K.ink;
      x.beginPath();
      x.moveTo(t + 1, 0);
      x.lineTo(0, q / 2);
      x.lineTo(t + 1, q);
      x.lineTo(R - t - 1, q);
      x.lineTo(R, q / 2);
      x.lineTo(R - t - 1, 0);
      x.fill();
      x.fillStyle = K.b;
      x.beginPath();
      x.moveTo(t + 1, q * 0.2);
      x.lineTo(t * 0.42, q / 2);
      x.lineTo(t + 1, q * 0.8);
      x.lineTo(R - t - 1, q * 0.8);
      x.lineTo(R - t * 0.42, q / 2);
      x.lineTo(R - t - 1, q * 0.2);
      x.fill();
      x.drawImage(art, 0, y * px, art.width, q, t, 0, art.width, q);
      bands.push(c);
      el.append(c);
    }
    this.el.append(el);
    return { el, bands, world, W, T };
  }
  /** the edge ripples because every band sets off a moment after its neighbour */
  run(s, out) {
    const far = s.W + s.T * 2 + 4,
      ph = Math.random() * 6;
    const all = s.bands.map(
      (b, i) =>
        b.animate(
          out
            ? [{ transform: 'none' }, { transform: `translate3d(${-far}px,0,0)` }]
            : [{ transform: `translate3d(${far}px,0,0)` }, { transform: 'none' }],
          {
            duration: out ? OUT : IN,
            delay: LAG * (0.5 + 0.34 * Math.sin(i * 0.42 + ph) + 0.16 * Math.sin(i * 1.13 + ph * 2)),
            easing: out ? 'cubic-bezier(.62,0,.9,.55)' : 'cubic-bezier(.12,.5,.2,1)',
            fill: 'both',
          },
        ).finished,
    );
    return Promise.race([Promise.all(all), nap((out ? OUT : IN) + LAG + 90)]).catch(() => {});
  }
  fade(s, out) {
    return Promise.race([
      s.el.animate(out ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 180, fill: 'both' }).finished,
      nap(260),
    ]).catch(() => {});
  }
  drop(s) {
    s.el.remove();
    for (const b of s.bands) b.width = b.height = 1;
  }
  get on() {
    return this.sheets.length > 0;
  }
  async cover(world = 'farasi') {
    const top = this.sheets.at(-1);
    if (top?.world === world) return top.ready;
    const s = this.sheet(world),
      under = this.sheets.slice();
    this.sheets.push(s);
    this.el.style.pointerEvents = 'auto';
    this.el.classList.add('on');
    this.C.play('wipe');
    s.ready = (calm() ? this.fade(s) : this.run(s)).then(() => {
      for (const u of under) {
        u.label?.remove();
        this.drop(u);
        this.sheets = this.sheets.filter(q => q !== u);
      }
    });
    return s.ready;
  }
  async uncover() {
    const S = this.sheets;
    if (!S.length) return;
    this.sheets = [];
    this.el.style.pointerEvents = 'none';
    this.el.classList.remove('on');
    this.C.play('unwipe');
    await Promise.all(
      S.map(async s => {
        await s.ready;
        s.label?.leave();
        await (calm() ? this.fade(s, true) : this.run(s, true));
        s.label?.remove();
        this.drop(s);
      }),
    );
  }
  resize() {
    clearTimeout(this.t);
    if (this.on)
      this.t = setTimeout(() => {
        const old = this.sheets;
        this.sheets = old.map(s => {
          const n = this.sheet(s.world);
          n.ready = Promise.resolve();
          n.label = s.label;
          this.drop(s);
          return n;
        });
      }, 120);
  }
}
