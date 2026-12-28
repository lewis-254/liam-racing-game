// The pen: writes flat block-print shapes as path data. Only M L C Z with absolute "x y" pairs, so any shape can be moved by
// transforming its numbers and the same drawing works in canvas (Path2D) and in SVG. A Print is a list of [ink, path] layers.
const f = v => Math.round(v * 100) / 100 + 0;
const pt = (x, y) => f(x) + ' ' + f(y);
const K = 0.5522847498;

/** Every closed shape is written clockwise, so shapes in one ink join up instead of cutting holes in each other. */
const cw = pts => {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i],
      q = pts[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a >= 0 ? pts : pts.slice().reverse();
};
export const poly = (pts, rev = false) => {
  let p = cw(pts);
  if (rev) p = p.slice().reverse();
  return 'M' + p.map(p => pt(p[0], p[1])).join('L') + 'Z';
};
export const rect = (x, y, w, h) =>
  poly([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
/** Ellipse. rev draws it the other way round, which makes a hole inside another shape. */
export const ell = (x, y, rx, ry = rx, rev = false) => {
  const a = rx * K,
    b = ry * K,
    s = rev ? -1 : 1;
  return `M${pt(x - rx, y)}C${pt(x - rx, y - b * s)} ${pt(x - a, y - ry * s)} ${pt(x, y - ry * s)}C${pt(x + a, y - ry * s)} ${pt(x + rx, y - b * s)} ${pt(x + rx, y)}C${pt(x + rx, y + b * s)} ${pt(x + a, y + ry * s)} ${pt(x, y + ry * s)}C${pt(x - a, y + ry * s)} ${pt(x - rx, y + b * s)} ${pt(x - rx, y)}Z`;
};
export const ring = (x, y, R, r) => ell(x, y, R) + ell(x, y, r, r, true);
/** Part of a disc or, with r0, of a ring. Angles in radians, 0 = right, clockwise on screen. */
export function wedge(x, y, R, a0, a1, r0 = 0) {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 0.8)),
    st = (a1 - a0) / n,
    k = (4 / 3) * Math.tan(st / 4);
  const P = (a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
  const arc = (r, from, s, kk) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = from + s * i,
        b = a + s,
        p = P(a, r),
        q = P(b, r);
      d += `C${pt(p[0] - Math.sin(a) * r * kk, p[1] + Math.cos(a) * r * kk)} ${pt(q[0] + Math.sin(b) * r * kk, q[1] - Math.cos(b) * r * kk)} ${pt(q[0], q[1])}`;
    }
    return d;
  };
  const s = P(a0, R);
  return 'M' + pt(...s) + arc(R, a0, st, k) + (r0 ? 'L' + pt(...P(a1, r0)) + arc(r0, a1, -st, -k) : 'L' + pt(x, y)) + 'Z';
}
/** Spikes round a circle: suns, stars, rosettes. */
export const star = (x, y, n, R, r, rot = 0) =>
  poly(
    Array.from({ length: n * 2 }, (_, i) => {
      const a = rot - Math.PI / 2 + (i * Math.PI) / n,
        q = i % 2 ? r : R;
      return [x + Math.cos(a) * q, y + Math.sin(a) * q];
    }),
  );
export const diamond = (x, y, w, h = w) =>
  poly([
    [x, y - h / 2],
    [x + w / 2, y],
    [x, y + h / 2],
    [x - w / 2, y],
  ]);
export const hex = (x, y, r, rot = 0) =>
  poly(Array.from({ length: 6 }, (_, i) => [x + Math.cos(rot + (i * Math.PI) / 3) * r, y + Math.sin(rot + (i * Math.PI) / 3) * r]));

/** Smooth outline through points. A point [x, y, 1] is a sharp corner. rev: write it anticlockwise, to be a hole. */
export function curve(pts, { closed = true, k = 0.36, rev = false } = {}) {
  if (closed) {
    pts = cw(pts);
    if (rev) pts = pts.slice().reverse();
  }
  const n = pts.length,
    P = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = 'M' + pt(pts[0][0], pts[0][1]);
  const tan = i => {
    const a = P(i - 1),
      b = P(i + 1),
      x = b[0] - a[0],
      y = b[1] - a[1],
      l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  };
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = P(i),
      b = P(i + 1),
      L = Math.hypot(b[0] - a[0], b[1] - a[1]) * k;
    const ta = a[2] ? null : tan(i),
      tb = b[2] ? null : tan(i + 1),
      ux = (b[0] - a[0]) * k,
      uy = (b[1] - a[1]) * k;
    d += `C${pt(a[0] + (ta ? ta[0] * L : ux), a[1] + (ta ? ta[1] * L : uy))} ${pt(b[0] - (tb ? tb[0] * L : ux), b[1] - (tb ? tb[1] * L : uy))} ${pt(b[0], b[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
/** Points along a smooth line. */
export function along(pts, seg = 5) {
  const out = [],
    n = pts.length;
  const P = i => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const a = P(i - 1),
      b = P(i),
      c = P(i + 1),
      e = P(i + 2);
    for (let j = 0; j < seg; j++) {
      const t = j / seg,
        t2 = t * t,
        t3 = t2 * t;
      const q = m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * t3);
      out.push([q(0), q(1)]);
    }
  }
  out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}
/** Tapered stroke through points: necks, branches, tails, tongues of flame. w: number, list of widths along the length, or t => width. */
export function limb(pts, w, { seg = 5, cap = 'round' } = {}) {
  const Q = pts.length > 2 ? along(pts, seg) : [pts[0], pts[1]],
    n = Q.length - 1,
    W =
      typeof w === 'function'
        ? w
        : Array.isArray(w)
          ? t => {
              const x = t * (w.length - 1),
                i = Math.min(w.length - 2, Math.floor(x));
              return w[i] + (w[i + 1] - w[i]) * (x - i);
            }
          : () => w;
  const L = [],
    R = [];
  Q.forEach((p, i) => {
    const a = Q[Math.max(0, i - 1)],
      b = Q[Math.min(n, i + 1)],
      x = b[0] - a[0],
      y = b[1] - a[1],
      l = Math.hypot(x, y) || 1,
      h = Math.max(0, W(i / n)) / 2;
    L.push([p[0] - (y / l) * h, p[1] + (x / l) * h]);
    R.push([p[0] + (y / l) * h, p[1] - (x / l) * h]);
  });
  const c = v => [v[0], v[1], 1],
    ends = (p, q) => {
      const x = p[0] - q[0],
        y = p[1] - q[1],
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    };
  const body = [...L.map((p, i) => (i === 0 || i === n ? c(p) : p))];
  const hEnd = W(1) / 2,
    h0 = W(0) / 2;
  if (cap === 'round' && hEnd > 0.3) {
    const e = ends(Q[n], Q[n - 1]);
    body.push([Q[n][0] + e[0] * hEnd, Q[n][1] + e[1] * hEnd]);
  }
  body.push(
    ...R.slice()
      .reverse()
      .map((p, i) => (i === 0 || i === n ? c(p) : p)),
  );
  if (cap === 'round' && h0 > 0.3) {
    const e = ends(Q[0], Q[1]);
    body.push([Q[0][0] + e[0] * h0, Q[0][1] + e[1] * h0]);
  }
  return curve(body);
}
/** Move path data by a matrix. */
export const xf = (d, m) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => pt(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]));
export const T = (x = 0, y = 0, s = 1, r = 0, flip = 1) => {
  const c = Math.cos(r),
    n = Math.sin(r);
  return [c * s * flip, n * s * flip, -n * s, c * s, x, y];
};
export const mul = (a, b) => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
];

export class Print {
  constructor(w = 100, h = w) {
    this.w = w;
    this.h = h;
    this.L = [];
    this.m = null;
  }
  /** Print shapes in one ink. ink: a colour role (a b c ink paper ...) or a css colour. */
  ink(ink, ...d) {
    let s = d.flat(9).join('');
    if (!s) return this;
    if (this.m) s = xf(s, this.m);
    const l = this.L.at(-1),
      mir = !!this.m && this.m[0] * this.m[3] - this.m[1] * this.m[2] < 0; // mirrored shapes run the other way, so they get their own layer
    if (l && l[0] === ink && l[2] === mir) l[1] += s;
    else this.L.push([ink, s, mir]);
    return this;
  }
  /** Everything printed inside fn is placed by x, y, scale, rotation; flip -1 mirrors it left to right. */
  at(x, y, s, r, fn, flip = 1) {
    const o = this.m,
      m = T(x, y, s, r, flip);
    this.m = o ? mul(o, m) : m;
    fn(this);
    this.m = o;
    return this;
  }
  /** Print another print here. inks: { from: to } swaps colours. */
  put(p, x = 0, y = 0, s = 1, r = 0, flip = 1, inks = null) {
    return this.at(
      x,
      y,
      s,
      r,
      () => {
        for (const [k, d] of p.L) this.ink(inks?.[k] ?? k, d);
      },
      flip,
    );
  }
}

const paths = new Map();
const p2 = d => {
  let p = paths.get(d);
  if (!p) {
    if (paths.size > 900) paths.clear();
    paths.set(d, (p = new Path2D(d)));
  }
  return p;
};
/** Each ink is its own printing plate, and plates never line up perfectly. Offsets in units of `mis`. */
const PLATE = { a: [0.55, -0.35], b: [-0.6, 0.5], c: [0.35, 0.7], paper: [0, 0], ink: [0, 0] };
/** Fill a print into a canvas. m: matrix. mis: plate slip in device pixels. */
export function paint(ctx, print, inks, m = [1, 0, 0, 1, 0, 0], mis = 0) {
  ctx.save();
  const base = ctx.getTransform();
  for (const [k, d] of print.L) {
    const o = PLATE[k] || PLATE.ink;
    ctx.setTransform(base);
    if (mis) ctx.translate(o[0] * mis, o[1] * mis);
    ctx.transform(...m);
    ctx.fillStyle = inks[k] || k;
    ctx.fill(p2(d));
  }
  ctx.restore();
}
/** The same print as SVG markup. box: [x, y, w, h]. */
export const svg = (print, inks, { box = [0, 0, print.w, print.h], cls = '', attrs = '', under = '', body = '' } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}"${cls ? ` class="${cls}"` : ''} ${attrs}>${under}${print.L.map(([k, d]) => `<path fill="${inks[k] || k}" d="${d}"/>`).join('')}${body}</svg>`;
export const dataUri = markup =>
  `url("data:image/svg+xml,${markup.replace(/"/g, "'").replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/\s+/g, ' ')}")`;
export const inksOf = w => ({ a: w.palette.a, b: w.palette.b, c: w.palette.c, ink: w.palette.ink, paper: '#FFFDF6' });
