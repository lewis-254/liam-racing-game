// Livery: a canvas you draw on in metres, straight onto the car seen from the side, above, behind or in front. Holds paint, stripes, numbers and panel gaps.
import * as THREE from 'three';
import { fillet } from './skin.js';

export const FONTS = { number: "'Tac One'", plate: "'Barlow Condensed'", sign: "'Danfo'" };
let fonts = null;
/** The game's own faces, loaded once. Cars painted before they arrive are repainted. */
export const loadFonts = () =>
  (fonts ||= Promise.all(
    [
      ['Tac One', 'tac-one-400', {}],
      ['Barlow Condensed', 'barlow-cond-700', { weight: '700' }],
      ['Barlow Condensed', 'barlow-cond-800i', { weight: '800', style: 'italic' }],
      ['Danfo', 'danfo-400', {}],
    ].map(([n, f, d]) =>
      new FontFace(n, `url(${new URL(`../../../fonts/${f}.woff2`, import.meta.url)})`, d)
        .load()
        .then(x => document.fonts.add(x))
        .catch(() => 0),
    ),
  ));

/** Where each view of the car lives in the texture. All sizes in metres; both sides, top, rear and front. */
export class Atlas {
  constructor({ length: l, width: w, height: h, z0 = -l / 2, z1 = l / 2 }) {
    const m = 0.07;
    this.m = m;
    this.z0 = z0 - m;
    this.z1 = z1 + m;
    this.L = z1 - z0 + 2 * m;
    this.W = w + 2 * m;
    this.H = h + 2 * m;
    this.TW = Math.max(this.L, 2 * this.W);
    this.TH = 3 * this.H + this.W;
    const { L, W, H } = this;
    this.at = { right: [0, 0, L, H], left: [0, H, L, H], top: [0, 2 * H, L, W], rear: [0, 2 * H + W, W, H], front: [W, 2 * H + W, W, H] };
  }
  /** texture coordinate of a point on the car in a given view */
  uv(view, x, y, z, o) {
    const [X, Y, , h] = this.at[view];
    let a, b;
    if (view === 'right') {
      a = this.z1 - z;
      b = h - (y + this.m);
    } else if (view === 'left') {
      a = z - this.z0;
      b = h - (y + this.m);
    } else if (view === 'top') {
      a = z - this.z0;
      b = this.W / 2 - x;
    } else if (view === 'rear') {
      a = x + this.W / 2;
      b = h - (y + this.m);
    } else {
      a = this.W / 2 - x;
      b = h - (y + this.m);
    }
    o[0] = (X + a) / this.TW;
    o[1] = 1 - (Y + b) / this.TH;
    return o;
  }
  /** Which view sees this normal best. */
  view(nx, ny, nz) {
    return ny > 0.64 || ny < -0.8 ? 'top' : Math.abs(nz) > Math.abs(nx) * 1.05 ? (nz > 0 ? 'rear' : 'front') : nx > 0 ? 'right' : 'left';
  }
  /** Canvas transform so that 1 unit is 1 metre and text reads the right way round. Returns the mapping from the view's own axes: side (z, y), top (x, z), rear and front (x, y). */
  frame(ctx, view, w, h) {
    const [X, Y, vw, vh] = this.at[view],
      sx = w / this.TW,
      sy = h / this.TH;
    ctx.setTransform(sx, 0, 0, sy, X * sx, Y * sy);
    ctx.beginPath();
    ctx.rect(0, 0, vw, vh);
    ctx.clip();
    if (view === 'right') {
      ctx.translate(this.z1, vh - this.m);
      return (z, y) => [-z, -y];
    }
    if (view === 'left') {
      ctx.translate(-this.z0, vh - this.m);
      return (z, y) => [z, -y];
    }
    if (view === 'top') {
      ctx.translate(-this.z0, this.W / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.scale(1, 1);
      return (x, z) => [x, z];
    }
    ctx.translate(this.W / 2, vh - this.m);
    return view === 'rear' ? (x, y) => [x, -y] : (x, y) => [-x, -y];
  }
}

/** The brush handed to a car's livery function. Everything is in metres on the car. */
class Brush {
  constructor(ctx, map, view, gaps, o) {
    Object.assign(this, { c: ctx, map, view, gaps }, o);
  }
  trace(pts, { r = 0, closed = true } = {}) {
    const c = this.c,
      P = (r || pts.some(p => p.length > 2)) && closed ? fillet(pts, r, 0.12) : pts;
    c.beginPath();
    P.forEach((p, i) => {
      const [x, y] = this.map(p[0], p[1]);
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    });
    if (closed) c.closePath();
    return c;
  }
  /** filled outline; corners may be [a, b, radius] */
  poly(pts, color, o = {}) {
    const c = this.trace(pts, o);
    c.globalAlpha = o.alpha ?? 1;
    c.fillStyle = color;
    c.fill();
    c.globalAlpha = 1;
    return this;
  }
  line(pts, color, width = 0.02, o = {}) {
    const c = this.trace(pts, { closed: false, ...o });
    c.globalAlpha = o.alpha ?? 1;
    c.lineWidth = width;
    c.lineJoin = 'round';
    c.lineCap = o.cap || 'butt';
    c.strokeStyle = color;
    c.stroke();
    c.globalAlpha = 1;
    return this;
  }
  /** Brush stroke through points [a, b, width], smooth and tapering. */
  strand(pts, color, { n = 12, alpha = 1 } = {}) {
    const L = [],
      R = [],
      g = i => pts[Math.max(0, Math.min(pts.length - 1, i))],
      at = (i, t) =>
        [0, 1, 2].map(k => {
          const p0 = g(i - 1)[k],
            p1 = g(i)[k],
            p2 = g(i + 1)[k],
            p3 = g(i + 2)[k];
          return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
        });
    let last = null;
    for (let i = 0; i < pts.length - 1; i++)
      for (let j = 0; j <= n; j++) {
        if (j === n && i < pts.length - 2) continue;
        const p = at(i, j / n),
          q = at(i, j / n + 0.01),
          dx = q[0] - p[0],
          dy = q[1] - p[1],
          l = Math.hypot(dx, dy) || 1,
          w = Math.max(0, p[2]) / 2;
        L.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]);
        R.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
        last = p;
      }
    return this.poly(L.concat(R.reverse()), color, { alpha });
  }
  /** Closed curve through points. A point with a third value is a sharp corner. */
  blob(pts, color, { n = 8, alpha = 1 } = {}) {
    const N = pts.length,
      g = i => pts[(i + N) % N],
      P = [];
    for (let i = 0; i < N; i++) {
      const a = g(i),
        b = g(i + 1),
        m = a.length > 2 ? a : g(i - 1),
        q = b.length > 2 ? b : g(i + 2);
      for (let j = 0; j < n; j++) {
        const t = j / n;
        P.push(
          [0, 1].map(
            k =>
              0.5 *
              (2 * a[k] + (b[k] - m[k]) * t + (2 * m[k] - 5 * a[k] + 4 * b[k] - q[k]) * t * t + (3 * a[k] - m[k] - 3 * b[k] + q[k]) * t * t * t),
          ),
        );
      }
    }
    return this.poly(P, color, { alpha });
  }
  circle(a, b, r, color, o = {}) {
    const c = this.c,
      [x, y] = this.map(a, b);
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.globalAlpha = o.alpha ?? 1;
    if (o.ring) {
      c.lineWidth = o.ring;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
    c.globalAlpha = 1;
    return this;
  }
  fill(color, o = {}) {
    const c = this.c;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = o.alpha ?? 1;
    c.fillStyle = color;
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.restore();
    return this;
  }
  /** Upright text centred on a point. h: cap height in metres. squash: width factor. */
  text(str, a, b, h, color, { font = FONTS.number, weight = '', align = 'center', squash = 1, rot = 0, fit = 0 } = {}) {
    const c = this.c,
      [x, y] = this.map(a, b);
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    const px = 100,
      k = h / (px * 0.7);
    c.scale(k * squash, k);
    c.font = `${weight} ${px}px ${font}, 'Arial Narrow', sans-serif`;
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    if (fit) {
      const w = c.measureText(str).width * k * squash;
      if (w > fit) c.scale(fit / w, 1);
    }
    c.fillStyle = color;
    c.fillText(str, 0, px * 0.35);
    c.restore();
    return this;
  }
  /** Draw by hand in metres: fn(ctx) with (0,0) at the point, x to the right, y down as you look at the car. mirror: flip so it faces the nose on both sides. */
  free(a, b, fn, { faceNose = false } = {}) {
    const c = this.c,
      [x, y] = this.map(a, b);
    c.save();
    c.translate(x, y);
    if (faceNose && this.view === 'right') c.scale(-1, 1);
    fn(c);
    c.restore();
    return this;
  }
  /** A shut line. Kept apart from the paint so it stays razor sharp close up. */
  gap(pts, o = {}) {
    const P = (o.r || pts.some(p => p.length > 2)) && o.closed ? fillet(pts, o.r || 0, 0.12) : pts;
    this.gaps.push({ view: this.view, P: P.map(p => this.map(p[0], p[1])), closed: !!o.closed, w: o.w || 1 });
    return this;
  }
  /** Soft painted shade (amount 0..1) and matt finish, on the same map as the gaps. */
  shade(pts, amount = 0.5, soft = 0.03, o = {}) {
    const P = o.r || pts.some(p => p.length > 2) ? fillet(pts, o.r || 0, 0.12) : pts;
    this.gaps.push({ view: this.view, P: P.map(p => this.map(p[0], p[1])), shade: amount, soft });
    return this;
  }
  matt(pts, o = {}) {
    const P = o.r || pts.some(p => p.length > 2) ? fillet(pts, o.r || 0, 0.12) : pts;
    this.gaps.push({ view: this.view, P: P.map(p => this.map(p[0], p[1])), matt: 1 });
    return this;
  }
}

/** Is a colour light? Used to pick a trim that shows up on it. */
export const light = c => {
  const k = new THREE.Color(c);
  return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b > 0.42;
};

/** The two textures of one car: art (colour) and marks (red: distance to a panel gap, green: painted shade, blue: matt). */
export class Livery {
  constructor(atlas, fn, size, marks) {
    this.atlas = atlas;
    this.fn = fn;
    const mk = s => {
      const c = document.createElement('canvas');
      c.width = c.height = s;
      return c;
    };
    this.art = mk(size);
    this.tex = new THREE.CanvasTexture(this.art);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.marks = marks ? mk(marks) : null;
    if (marks) {
      this.mtex = new THREE.CanvasTexture(this.marks);
      this.mtex.anisotropy = 8;
    }
  }
  paint(o) {
    const c = this.art.getContext('2d'),
      n = this.art.width,
      gaps = [];
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = o.main;
    c.fillRect(0, 0, n, n);
    const on = view => {
        c.save();
        const map = this.atlas.frame(c, view, n, n),
          b = new Brush(c, map, view, gaps, o);
        return b;
      },
      d = {
        ...o,
        right: f => {
          f(on('right'));
          c.restore();
        },
        left: f => {
          f(on('left'));
          c.restore();
        },
        side: f => {
          d.right(f);
          d.left(f);
        },
        top: f => {
          f(on('top'));
          c.restore();
        },
        rear: f => {
          f(on('rear'));
          c.restore();
        },
        front: f => {
          f(on('front'));
          c.restore();
        },
      };
    this.fn?.(d);
    if (!this.marks) {
      for (const g of gaps) {
        c.save();
        this.atlas.frame(c, g.view, n, n);
        this.path(c, g);
        if (g.matt) {
          c.restore();
          continue;
        }
        if (g.shade) {
          c.fillStyle = `rgba(0,0,0,${g.shade * 0.5})`;
          c.fill();
        } else {
          c.lineWidth = 0.013;
          c.lineJoin = 'round';
          c.strokeStyle = 'rgba(8,4,8,.62)';
          c.stroke();
        }
        c.restore();
      }
    } else if (!this.done) {
      this.done = true;
      const m = this.marks.getContext('2d'),
        k = this.marks.width;
      m.fillStyle = '#000';
      m.fillRect(0, 0, k, k);
      const each = (list, f) => {
        for (const g of list) {
          m.save();
          this.atlas.frame(m, g.view, k, k);
          this.path(m, g);
          f(g);
          m.restore();
        }
      };
      m.globalCompositeOperation = 'lighter';
      each(
        gaps.filter(g => g.matt),
        () => {
          m.fillStyle = '#00f';
          m.fill();
        },
      );
      each(
        gaps.filter(g => g.shade),
        g => {
          m.filter = `blur(${Math.max(1, (g.soft * k) / this.atlas.TW)}px)`;
          m.fillStyle = `rgb(0,${(g.shade * 255) | 0},0)`;
          m.fill();
        },
      );
      // distance ramp: wide dim strokes first, narrow bright ones on top, so crossing gaps merge cleanly
      const L = document.createElement('canvas');
      L.width = L.height = k;
      const x = L.getContext('2d');
      x.fillStyle = '#000';
      x.fillRect(0, 0, k, k);
      const lines = gaps.filter(g => !g.shade && !g.matt),
        R = 0.022;
      for (let i = 14; i >= 0; i--) {
        const w = (2 * R * i) / 14 || 0.0012,
          v = Math.round(255 * (1 - i / 14));
        for (const g of lines) {
          x.save();
          this.atlas.frame(x, g.view, k, k);
          this.path(x, g);
          x.lineWidth = w * (i ? 1 : g.w);
          x.lineJoin = x.lineCap = 'round';
          x.strokeStyle = `rgb(${v},0,0)`;
          x.stroke();
          x.restore();
        }
      }
      m.setTransform(1, 0, 0, 1, 0, 0);
      m.filter = 'none';
      m.drawImage(L, 0, 0);
      m.globalCompositeOperation = 'source-over';
      this.mtex.needsUpdate = true;
    }
    this.tex.needsUpdate = true;
  }
  path(c, g) {
    c.beginPath();
    g.P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    if (g.closed || g.shade || g.matt) c.closePath();
  }
  dispose() {
    this.tex.dispose();
    this.mtex?.dispose();
    this.art.width = this.art.height = 1;
    if (this.marks) this.marks.width = this.marks.height = 1;
  }
}
