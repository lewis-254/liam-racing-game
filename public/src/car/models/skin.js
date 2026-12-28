// Car surfaces. A Net is a cage of named lines and rows; its Skin is the smooth sheet pulled over that cage.
// Skins can be refined, cut along any shape without jagged edges, and given real thickness where they were cut.
// Everything here works on the right-hand half of a car (x >= 0); the kit mirrors it.
import { clamp, lerp, sat } from '../../core/math.js';

// ── 2D shapes: signed distance, negative inside. Used to cut windows, arches, intakes ───────────────────────────────

export const circle = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
export const oval = (cx, cy, rx, ry, rot = 0) => {
  const c = Math.cos(rot),
    s = Math.sin(rot);
  return (x, y) => {
    x -= cx;
    y -= cy;
    const a = (x * c + y * s) / rx,
      b = (y * c - x * s) / ry,
      k = Math.hypot(a, b);
    return (k - 1) * Math.min(rx, ry);
  };
};
export const rect = (cx, cy, w, h, r = 0, rot = 0) => {
  const c = Math.cos(rot),
    s = Math.sin(rot);
  return (x, y) => {
    x -= cx;
    y -= cy;
    const a = Math.abs(x * c + y * s) - w / 2 + r,
      b = Math.abs(y * c - x * s) - h / 2 + r;
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r;
  };
};
/** Any outline. Corners are [x, y] or [x, y, radius]; r is the radius for corners that do not give one. */
export const poly = (pts, r = 0) => {
  const Q = fillet(pts, r),
    n = Q.length;
  return (x, y) => {
    let d = 1e9,
      inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = Q[j][0],
        ay = Q[j][1],
        ex = Q[i][0] - ax,
        ey = Q[i][1] - ay,
        wx = x - ax,
        wy = y - ay,
        t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1),
        dx = wx - ex * t,
        dy = wy - ey * t;
      d = Math.min(d, dx * dx + dy * dy);
      if (Q[i][1] > y !== ay > y && x < ((ax - Q[i][0]) * (y - Q[i][1])) / (ay - Q[i][1]) + Q[i][0]) inside = !inside;
    }
    return inside ? -Math.sqrt(d) : Math.sqrt(d);
  };
};
export const grow = (f, d) => (x, y) => f(x, y) - d;
export const both =
  (...f) =>
  (x, y) =>
    Math.max(...f.map(g => g(x, y))); // where all of them overlap
export const any =
  (...f) =>
  (x, y) =>
    Math.min(...f.map(g => g(x, y))); // where any of them is
export const without = (f, g) => (x, y) => Math.max(f(x, y), -g(x, y));
/** Outline with rounded corners as a dense list of points. */
export function fillet(pts, r = 0, step = 0.25) {
  const out = [],
    n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i],
      a = pts[(i + n - 1) % n],
      b = pts[(i + 1) % n],
      rad = p[2] ?? r;
    if (!rad) {
      out.push([p[0], p[1]]);
      continue;
    }
    let ux = a[0] - p[0],
      uy = a[1] - p[1],
      vx = b[0] - p[0],
      vy = b[1] - p[1];
    const lu = Math.hypot(ux, uy),
      lv = Math.hypot(vx, vy);
    ux /= lu;
    uy /= lu;
    vx /= lv;
    vy /= lv;
    const ang = Math.acos(clamp(ux * vx + uy * vy, -1, 1));
    if (ang > 3.1) {
      out.push([p[0], p[1]]);
      continue;
    }
    const cut = Math.min(rad / Math.tan(ang / 2), lu * 0.49, lv * 0.49),
      R = cut * Math.tan(ang / 2),
      bx = ux + vx,
      by = uy + vy,
      bl = Math.hypot(bx, by) || 1,
      h = R / Math.sin(ang / 2),
      cx = p[0] + (bx / bl) * h,
      cy = p[1] + (by / bl) * h;
    const a0 = Math.atan2(p[1] + uy * cut - cy, p[0] + ux * cut - cx);
    let a1 = Math.atan2(p[1] + vy * cut - cy, p[0] + vx * cut - cx) - a0;
    a1 = Math.atan2(Math.sin(a1), Math.cos(a1));
    const k = Math.max(1, Math.ceil(Math.abs(a1) / step));
    for (let j = 0; j <= k; j++) out.push([cx + Math.cos(a0 + (a1 * j) / k) * R, cy + Math.sin(a0 + (a1 * j) / k) * R]);
  }
  return out;
}
// Look at the car from one side and cut with a 2D shape. fromFront(f, z) only touches what is ahead of z, so a grille does not reach through to the tail.
export const fromSide = f => (x, y, z) => f(z, y);
export const fromTop = f => (x, y, z) => f(x, z);
export const fromFront = (f, back = null) => (back === null ? (x, y, z) => f(x, y) : (x, y, z) => Math.max(f(x, y), z - back));

// ── The net ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const WU = [0, 0, 0, 0],
  WV = [0, 0, 0, 0],
  A = [0, 0, 0],
  B = [0, 0, 0],
  C = [0, 0, 0],
  N1 = [0, 0, 0],
  S0 = [0, 0, 0],
  S1 = [0, 0, 0];
// Cubic B-spline weights for the four neighbours, with a corner of strength c0 / c1 at either end (0 smooth, 1 sharp and exactly on the point).
function weights(t, c0, c1, W) {
  const s = 1 - t,
    b0 = s * s * s,
    b1 = 3 * t * s * s,
    b2 = 3 * t * t * s,
    b3 = t * t * t,
    a = (b0 * (1 - c0)) / 6,
    d = (b3 * (1 - c1)) / 6;
  W[0] = a;
  W[1] = b0 * (c0 + ((1 - c0) * 2) / 3) + (b1 * 2) / 3 + b2 / 3 + d;
  W[2] = a + b1 / 3 + (b2 * 2) / 3 + b3 * (c1 + ((1 - c1) * 2) / 3);
  W[3] = d;
}

export class Net {
  /** lines: names from the bottom of the car up to its centre line. rows: front to back, [z, [x, y, dz?], ...one per line], plus row.crease.
   *  The sheet is pulled toward the points like cloth over pegs, which is what keeps reflections clean. On a crease it passes exactly through them.
   *  crease: { lineName: 0..1 or [per row] }. wrap: 'front' | 'rear' | 'both' closes that end round the nose (its row must have x = 0).
   *  warp(p): last-minute push of a point [x, y, z], for flares and bulges. edge: how wide the rounded highlight on a crease is, in metres. */
  constructor({ lines, rows, crease = {}, rowCrease = {}, mirror = true, wrap = '', warp = null, edge = 0.014 }) {
    this.lines = lines;
    this.nl = lines.length;
    this.nr = rows.length;
    this.mirror = mirror;
    this.warp = warp;
    this.edge = edge;
    this.P = new Float64Array(this.nl * this.nr * 3);
    rows.forEach((r, j) => {
      if (r.length !== this.nl + 1) throw new Error(`net row ${j} (z ${r[0]}) has ${r.length - 1} points, wants ${this.nl}`);
      for (let i = 0; i < this.nl; i++) {
        const p = r[i + 1],
          o = (j * this.nl + i) * 3;
        this.P[o] = p[0];
        this.P[o + 1] = p[1];
        this.P[o + 2] = r[0] + (p[2] || 0);
      }
    });
    this.wrapF = wrap === 'front' || wrap === 'both';
    this.wrapR = wrap === 'rear' || wrap === 'both';
    this.cu = lines.map((n, i) => {
      const c = crease[n];
      return rows.map((_, j) => (i === 0 || (!mirror && i === this.nl - 1) ? 1 : Array.isArray(c) ? (c[Math.min(j, c.length - 1)] ?? 0) : c || 0));
    });
    this.cv = rows.map((_, j) => rowCrease[j] ?? rowCrease[j - this.nr] ?? 0);
    if (!this.wrapF) this.cv[0] = 1;
    if (!this.wrapR) this.cv[this.nr - 1] = 1;
  }
  line(name) {
    return typeof name === 'string' ? this.lines.indexOf(name) : name;
  }
  /** strength of the crease on line i at row position v */
  creaseAt(i, v) {
    const c = this.cu[i],
      j = Math.min(Math.floor(v), this.nr - 2),
      t = v - j;
    return c[j] + (c[j + 1] - c[j]) * t;
  }
  /** Point in band bu / segment bv at fractions fu, fv. */
  S(bu, fu, bv, fv, o) {
    const nl = this.nl,
      nr = this.nr,
      P = this.P,
      v = bv + fv;
    weights(fv, this.cv[bv], this.cv[bv + 1], WV);
    weights(fu, this.creaseAt(bu, v), this.creaseAt(bu + 1, v), WU);
    let x = 0,
      y = 0,
      z = 0;
    for (let k = 0; k < 4; k++) {
      const wu = WU[k];
      if (!wu) continue;
      let i = bu + k - 1,
        mx = 1;
      if (i < 0) i = 0;
      else if (i >= nl) {
        i = 2 * (nl - 1) - i;
        mx = this.mirror ? -1 : 1;
      }
      for (let m = 0; m < 4; m++) {
        const w = wu * WV[m];
        if (!w) continue;
        let j = bv + m - 1,
          sx = mx;
        if (j < 0) {
          j = -j;
          sx = -sx;
        } else if (j >= nr) {
          j = 2 * (nr - 1) - j;
          sx = -sx;
        }
        const q = (j * nl + i) * 3;
        x += w * sx * P[q];
        y += w * P[q + 1];
        z += w * P[q + 2];
      }
    }
    o[0] = x;
    o[1] = y;
    o[2] = z;
    if (this.warp) this.warp(o);
    return o;
  }
  /** Normal seen from inside one band and segment. */
  facing(bu, fu, bv, fv, o) {
    const h = 2e-3;
    for (let tries = 0; tries < 4; tries++) {
      const du = fu > 0.5 ? -h : h,
        dv = fv > 0.5 ? -h : h;
      this.S(bu, fu, bv, fv, A);
      this.S(bu, fu + du, bv, fv, B);
      this.S(bu, fu, bv, fv + dv, C);
      const k = du * dv > 0 ? 1 : -1,
        ux = B[0] - A[0],
        uy = B[1] - A[1],
        uz = B[2] - A[2],
        vx = C[0] - A[0],
        vy = C[1] - A[1],
        vz = C[2] - A[2];
      const x = (uy * vz - uz * vy) * k,
        y = (uz * vx - ux * vz) * k,
        z = (ux * vy - uy * vx) * k,
        l = Math.hypot(x, y, z);
      if (l > 1e-10) {
        o[0] = x / l;
        o[1] = y / l;
        o[2] = z / l;
        return o;
      }
      fv = fv > 0.5 ? fv - 0.04 : fv + 0.04;
      fu = fu > 0.5 ? fu - 0.02 : fu + 0.02;
    }
    o[0] = 0;
    o[1] = 1;
    o[2] = 0;
    return o;
  }
  split(u, n) {
    let b = Math.floor(u + 1e-6);
    if (b > n - 2) b = n - 2;
    if (b < 0) b = 0;
    let f = u - b;
    if (f < 1e-6) f = 0;
    else if (f > 1 - 1e-6) f = 1;
    return [b, f];
  }
  point(u, v, o = [0, 0, 0]) {
    const [bu, fu] = this.split(u, this.nl),
      [bv, fv] = this.split(v, this.nr);
    return this.S(bu, fu, bv, fv, o);
  }
  /** Smooth normal; within `edge` of a crease it rolls over to the other side, so creases catch the light like pressed metal. */
  normal(u, v, o = [0, 0, 0]) {
    const [bu, fu] = this.split(u, this.nl),
      [bv, fv] = this.split(v, this.nr);
    let ou = -1,
      ku = 0,
      ofu = 0,
      ov = -1,
      kv = 0,
      ofv = 0;
    const near = (b, f, n, crease, len) => {
      const lo = f < 0.5,
        k = lo ? b : b + 1,
        other = lo ? b - 1 : b + 1;
      if (other < 0 || other > n - 2) return null;
      const c = crease(k);
      if (c < 0.02) return null;
      const d = (lo ? f : 1 - f) * len();
      return d < this.edge ? [other, lo ? 1 : 0, (1 - d / this.edge) * 0.5] : null;
    };
    const a = near(
      bu,
      fu,
      this.nl,
      k => this.creaseAt(k, v),
      () => {
        this.S(bu, 0, bv, fv, S0);
        this.S(bu, 1, bv, fv, S1);
        return Math.hypot(S1[0] - S0[0], S1[1] - S0[1], S1[2] - S0[2]);
      },
    );
    if (a) [ou, ofu, ku] = a;
    const b = near(
      bv,
      fv,
      this.nr,
      k => this.cv[k],
      () => {
        this.S(bu, fu, bv, 0, S0);
        this.S(bu, fu, bv, 1, S1);
        return Math.hypot(S1[0] - S0[0], S1[1] - S0[1], S1[2] - S0[2]);
      },
    );
    if (b) [ov, ofv, kv] = b;
    this.facing(bu, fu, bv, fv, o);
    if (!ku && !kv) return o;
    const add = (w, i, f, j, g) => {
      if (!w) return;
      this.facing(i, f, j, g, N1);
      X += N1[0] * w;
      Y += N1[1] * w;
      Z += N1[2] * w;
    };
    let X = o[0] * (1 - ku) * (1 - kv),
      Y = o[1] * (1 - ku) * (1 - kv),
      Z = o[2] * (1 - ku) * (1 - kv);
    add(ku * (1 - kv), ou, ofu, bv, fv);
    add((1 - ku) * kv, bu, fu, ov, ofv);
    add(ku * kv, ou, ofu, ov, ofv);
    const l = Math.hypot(X, Y, Z) || 1;
    o[0] = X / l;
    o[1] = Y / l;
    o[2] = Z / l;
    return o;
  }
  /** Triangles. size: longest edge along the car, across: longest edge round the body; turn: most the surface may bend (radians) between two vertices. */
  skin({ size = 0.09, across = size * 0.8, turn = 0.22, u = [0, this.nl - 1], v = [0, this.nr - 1] } = {}) {
    const sk = new Skin(this),
      U = [],
      V = [],
      p = [0, 0, 0],
      q = [0, 0, 0],
      n = [0, 0, 0],
      m = [0, 0, 0];
    const count = (len, ang, s) => Math.max(1, Math.ceil(Math.max(len / s, ang / turn) - 0.3));
    for (let b = Math.floor(u[0]); b < Math.ceil(u[1]); b++) {
      let L = 0,
        G = 0;
      for (let k = 0; k <= 12; k++) {
        const vv = lerp(v[0], v[1], k / 12),
          [bv, fv] = this.split(vv, this.nr);
        this.S(b, 0, bv, fv, p);
        this.S(b, 1, bv, fv, q);
        L = Math.max(L, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
        this.facing(b, 0.02, bv, fv, n);
        this.facing(b, 0.98, bv, fv, m);
        if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.03) G = Math.max(G, Math.acos(clamp(n[0] * m[0] + n[1] * m[1] + n[2] * m[2], -1, 1)));
      }
      const k = count(L, G, across),
        e0 = Math.max(...this.cu[b]) > 0.02 && b > 0,
        e1 = Math.max(...this.cu[b + 1]) > 0.02 && b + 1 < this.nl - 1;
      for (let i = 0; i < k; i++) {
        U.push([b, i / k, 0]);
        if (!i && e0) U.push([b, 0, 1]);
        if (i === k - 1 && e1) U.push([b, 1, -1]);
      }
    }
    U.push([this.nl - 2, 1, 0]);
    for (let b = Math.floor(v[0]); b < Math.ceil(v[1]); b++) {
      let L = 0,
        G = 0;
      for (let k = 0; k <= 10; k++) {
        const [bu, fu] = this.split(lerp(u[0], u[1], k / 10), this.nl);
        this.S(bu, fu, b, 0, p);
        this.S(bu, fu, b, 1, q);
        L = Math.max(L, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
        this.facing(bu, fu, b, 0.02, n);
        this.facing(bu, fu, b, 0.98, m);
        G = Math.max(G, Math.acos(clamp(n[0] * m[0] + n[1] * m[1] + n[2] * m[2], -1, 1)));
      }
      const k = count(L, G * 0.8, size),
        e0 = this.cv[b] > 0.02 && b > 0,
        e1 = this.cv[b + 1] > 0.02 && b + 1 < this.nr - 1;
      for (let i = 0; i < k; i++) {
        V.push([b, i / k, 0]);
        if (!i && e0) V.push([b, 0, 1]);
        if (i === k - 1 && e1) V.push([b, 1, -1]);
      }
    }
    V.push([this.nr - 2, 1, 0]);
    const nu = U.length,
      nv = V.length;
    for (const [bv, fv0, ev] of V)
      for (const [bu, fu0, eu] of U) {
        let fu = fu0,
          fv = fv0;
        if (eu) {
          this.S(bu, 0, bv, fv, p);
          this.S(bu, 1, bv, fv, q);
          const e = Math.min(0.3, this.edge / (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1));
          fu = eu > 0 ? e : 1 - e;
        }
        if (ev) {
          this.S(bu, fu, bv, 0, p);
          this.S(bu, fu, bv, 1, q);
          const e = Math.min(0.3, this.edge / (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1));
          fv = ev > 0 ? e : 1 - e;
        }
        this.S(bu, fu, bv, fv, p);
        this.normal(bu + fu, bv + fv, n);
        sk.vert(p[0], p[1], p[2], n[0], n[1], n[2], bu + fu, bv + fv);
      }
    for (let j = 0; j < nv - 1; j++)
      for (let i = 0; i < nu - 1; i++) {
        const a = j * nu + i,
          b = a + 1,
          d = a + nu,
          c = d + 1;
        sk.quad(a, b, c, d);
      }
    return sk;
  }
  /** Points along one line or one row: net.along('sill', { v: [2, 9] }) or net.across(12). For seams, trims and caps. */
  along(name, { v = [0, this.nr - 1], n = 40, off = 0 } = {}) {
    const i = this.line(name),
      r = [];
    for (let k = 0; k <= n; k++) {
      const vv = lerp(v[0], v[1], k / n),
        p = this.point(i + off, vv);
      r.push([...p, ...this.normal(i + off, vv)]);
    }
    return r;
  }
  across(v = this.nr - 1, { u = [0, this.nl - 1], n = 32 } = {}) {
    const r = [];
    for (let k = 0; k <= n; k++) {
      const uu = lerp(u[0], u[1], k / n),
        p = this.point(uu, v);
      r.push([...p, ...this.normal(uu, v)]);
    }
    return r;
  }
}

// ── The skin ────────────────────────────────────────────────────────────────────────────────────────────────────────

const KEY = 4194304,
  pt = [0, 0, 0],
  nn = [0, 0, 0];
export class Skin {
  /** X: x y z nx ny nz u v per vertex. T: triangles, anticlockwise from outside. src: the Net it came from, so new vertices land on the true surface. */
  constructor(src = null) {
    this.src = src;
    this.X = [];
    this.T = [];
  }
  get count() {
    return this.X.length / 8;
  }
  get triangles() {
    return this.T.length / 3;
  }
  vert(x, y, z, nx = 0, ny = 1, nz = 0, u = 0, v = 0) {
    this.X.push(x, y, z, nx, ny, nz, u, v);
    return this.X.length / 8 - 1;
  }
  tri(a, b, c) {
    this.T.push(a, b, c);
    return this;
  }
  /** Corners in order. Split along the shorter diagonal, and quietly drop collapsed halves. */
  quad(a, b, c, d) {
    const D = (i, j) => this.dist(i, j);
    if (D(a, c) <= D(b, d)) {
      if (D(b, c) > 1e-6 && D(a, b) > 1e-6) this.T.push(a, b, c);
      if (D(c, d) > 1e-6 && D(a, d) > 1e-6) this.T.push(a, c, d);
    } else {
      if (D(a, b) > 1e-6 && D(a, d) > 1e-6) this.T.push(a, b, d);
      if (D(b, c) > 1e-6 && D(c, d) > 1e-6) this.T.push(b, c, d);
    }
    return this;
  }
  dist(a, b) {
    const X = this.X;
    a *= 8;
    b *= 8;
    return Math.hypot(X[a] - X[b], X[a + 1] - X[b + 1], X[a + 2] - X[b + 2]);
  }
  probe(a, b, t, f) {
    const X = this.X,
      A = a * 8,
      B = b * 8,
      u = lerp(X[A + 6], X[B + 6], t),
      v = lerp(X[A + 7], X[B + 7], t);
    if (this.src) this.src.point(u, v, pt);
    else for (let i = 0; i < 3; i++) pt[i] = lerp(X[A + i], X[B + i], t);
    return f(pt[0], pt[1], pt[2], u, v);
  }
  between(a, b, t) {
    const X = this.X,
      A = a * 8,
      B = b * 8,
      u = lerp(X[A + 6], X[B + 6], t),
      v = lerp(X[A + 7], X[B + 7], t);
    if (this.src) {
      this.src.point(u, v, pt);
      this.src.normal(u, v, nn);
    } else {
      for (let i = 0; i < 3; i++) {
        pt[i] = lerp(X[A + i], X[B + i], t);
        nn[i] = lerp(X[A + 3 + i], X[B + 3 + i], t);
      }
      const l = Math.hypot(nn[0], nn[1], nn[2]) || 1;
      nn[0] /= l;
      nn[1] /= l;
      nn[2] /= l;
    }
    return this.vert(pt[0], pt[1], pt[2], nn[0], nn[1], nn[2], u, v);
  }
  value(f, i) {
    const X = this.X,
      o = i * 8;
    return f(X[o], X[o + 1], X[o + 2], X[o + 6], X[o + 7]);
  }
  /** Split edges longer than size that lie within reach of the line f = 0 (inside: everywhere f < 0 as well). */
  refine(f, size = 0.03, { reach = 0.8, passes = 5, inside = false } = {}) {
    const F = [];
    for (let i = 0; i < this.count; i++) F[i] = this.value(f, i);
    for (let k = 0; k < passes; k++) {
      const mid = new Map(),
        T = this.T,
        out = [];
      let hit = false;
      const m = (a, b) => {
        const key = a < b ? a * KEY + b : b * KEY + a,
          e = mid.get(key);
        if (e !== undefined) return e;
        let r = -1;
        const L = this.dist(a, b);
        if (L > size && (Math.min(Math.abs(F[a]), Math.abs(F[b])) < L * reach || F[a] * F[b] < 0 || (inside && F[a] < 0 && F[b] < 0))) {
          r = this.between(a, b, 0.5);
          F[r] = this.value(f, r);
          hit = true;
        }
        mid.set(key, r);
        return r;
      };
      for (let i = 0; i < T.length; i += 3) {
        const a = T[i],
          b = T[i + 1],
          c = T[i + 2],
          ab = m(a, b),
          bc = m(b, c),
          ca = m(c, a),
          n = (ab >= 0) + (bc >= 0) + (ca >= 0);
        if (!n) out.push(a, b, c);
        else if (n === 3) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        else if (n === 1) {
          if (ab >= 0) out.push(a, ab, c, ab, b, c);
          else if (bc >= 0) out.push(b, bc, a, bc, c, a);
          else out.push(c, ca, b, ca, a, b);
        } else {
          let p, q, r, x, y;
          if (ab < 0) {
            p = c;
            q = a;
            r = b;
            x = ca;
            y = bc;
          } else if (bc < 0) {
            p = a;
            q = b;
            r = c;
            x = ab;
            y = ca;
          } else {
            p = b;
            q = c;
            r = a;
            x = bc;
            y = ab;
          }
          out.push(p, x, y);
          if (this.dist(x, r) < this.dist(q, y)) out.push(x, q, r, x, r, y);
          else out.push(x, q, y, q, r, y);
        }
      }
      this.T = out;
      if (!hit) break;
    }
    return this;
  }
  /** Cut along f = 0. Returns { out, in, loops }: the sheet with the hole, the piece that came out, and the edge of the hole (for rim()). size refines near the cut first. */
  cut(f, size = 0) {
    if (size) this.refine(f, size);
    const F = [],
      n0 = this.count;
    for (let i = 0; i < n0; i++) {
      F[i] = this.value(f, i);
      if (Math.abs(F[i]) < 1e-6) F[i] = 0;
    }
    const root = (a, b) => {
      let lo = 0,
        hi = 1,
        fa = F[a],
        fb = F[b],
        t = 0.5;
      for (let k = 0; k < 14; k++) {
        t = k < 6 ? clamp(lo + (hi - lo) * (fa / (fa - fb)), lo + (hi - lo) * 0.04, hi - (hi - lo) * 0.04) : (lo + hi) / 2;
        const v = this.probe(a, b, t, f);
        if (Math.abs(v) < 1e-5) break;
        if (v * F[a] > 0) {
          lo = t;
          fa = v;
        } else {
          hi = t;
          fb = v;
        }
      }
      return t;
    };
    // slide vertices that are nearly on the line onto it, so the cut leaves no slivers
    const best = new Map();
    for (let i = 0; i < this.T.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const a = this.T[i + k],
          b = this.T[i + ((k + 1) % 3)];
        if (F[a] * F[b] >= 0) continue;
        const t = F[a] / (F[a] - F[b]);
        if (t < 0.2) {
          const o = best.get(a);
          if (!o || o[1] > t) best.set(a, [b, t]);
        }
        if (t > 0.8) {
          const o = best.get(b);
          if (!o || o[1] > 1 - t) best.set(b, [a, 1 - t]);
        }
      }
    for (const [a, [b]] of best) {
      if (!F[a] || !F[b] || F[a] * F[b] > 0) continue;
      const j = this.between(a, b, root(a, b));
      for (let k = 0; k < 8; k++) this.X[a * 8 + k] = this.X[j * 8 + k];
      F[a] = 0;
    }
    this.X.length = n0 * 8;
    const seam = new Map(),
      at = (a, b) => {
        const key = a < b ? a * KEY + b : b * KEY + a;
        let i = seam.get(key);
        if (i === undefined) {
          const lo = Math.min(a, b),
            hi = Math.max(a, b);
          i = this.between(lo, hi, root(lo, hi));
          F[i] = 0;
          seam.set(key, i);
        }
        return i;
      };
    const O = [],
      I = [];
    for (let i = 0; i < this.T.length; i += 3) {
      const V = [this.T[i], this.T[i + 1], this.T[i + 2]],
        neg = V.some(a => F[a] < 0),
        pos = V.some(a => F[a] > 0);
      if (!neg || !pos) {
        let s = neg ? -1 : 1;
        if (!neg && !pos) {
          const X = this.X,
            m = k => (X[V[0] * 8 + k] + X[V[1] * 8 + k] + X[V[2] * 8 + k]) / 3;
          s = f(m(0), m(1), m(2), m(6), m(7));
        }
        (s < 0 ? I : O).push(...V);
        continue;
      }
      const P = [],
        M = [];
      for (let k = 0; k < 3; k++) {
        const a = V[k],
          b = V[(k + 1) % 3];
        if (F[a] >= 0) P.push(a);
        if (F[a] <= 0) M.push(a);
        if (F[a] * F[b] < 0) {
          const s = at(a, b);
          P.push(s);
          M.push(s);
        }
      }
      for (let k = 1; k < P.length - 1; k++) O.push(P[0], P[k], P[k + 1]);
      for (let k = 1; k < M.length - 1; k++) I.push(M[0], M[k], M[k + 1]);
    }
    const next = new Map(),
      dir = new Set();
    for (let i = 0; i < O.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const a = O[i + k],
          b = O[i + ((k + 1) % 3)];
        if (F[a] === 0 && F[b] === 0) dir.add(a * KEY + b);
      }
    for (const e of dir) {
      const a = Math.floor(e / KEY),
        b = e % KEY;
      if (!dir.has(b * KEY + a)) next.set(a, b);
    }
    const loops = [],
      into = new Set(next.values()),
      used = new Set(),
      walk = s => {
        const l = [s];
        used.add(s);
        let c = next.get(s);
        while (c !== undefined && !used.has(c)) {
          l.push(c);
          used.add(c);
          c = next.get(c);
        }
        l.closed = c === s;
        return l;
      };
    for (const s of next.keys()) if (!into.has(s)) loops.push(walk(s));
    for (const s of next.keys()) if (!used.has(s)) loops.push(walk(s));
    const pts = loops
      .filter(l => l.length > 2)
      .map(l => {
        const r = l.map(i => this.X.slice(i * 8, i * 8 + 8));
        r.closed = l.closed;
        return r;
      });
    return { out: this.pick(O), in: this.pick(I), loops: pts };
  }
  /** A new skin from a list of triangles of this one. */
  pick(T) {
    const s = new Skin(this.src),
      map = new Map();
    for (const i of T) {
      let j = map.get(i);
      if (j === undefined) {
        j = s.X.length / 8;
        for (let k = 0; k < 8; k++) s.X.push(this.X[i * 8 + k]);
        map.set(i, j);
      }
      s.T.push(j);
    }
    return s;
  }
  /** Keep only triangles whose middle passes the test. */
  filter(f) {
    const X = this.X,
      T = [];
    for (let i = 0; i < this.T.length; i += 3) {
      const a = this.T[i] * 8,
        b = this.T[i + 1] * 8,
        c = this.T[i + 2] * 8,
        m = k => (X[a + k] + X[b + k] + X[c + k]) / 3;
      if (f(m(0), m(1), m(2), m(3), m(4), m(5), m(6), m(7))) T.push(this.T[i], this.T[i + 1], this.T[i + 2]);
    }
    return this.pick(T);
  }
  clone() {
    const s = new Skin(this.src);
    s.X = this.X.slice();
    s.T = this.T.slice();
    return s;
  }
  add(o) {
    const n = this.count;
    for (const x of o.X) this.X.push(x);
    for (const t of o.T) this.T.push(t + n);
    this.src = null;
    return this;
  }
  /** Push every vertex along its normal. */
  offset(d) {
    const X = this.X;
    for (let i = 0; i < X.length; i += 8) {
      X[i] += X[i + 3] * d;
      X[i + 1] += X[i + 4] * d;
      X[i + 2] += X[i + 5] * d;
    }
    this.src = null;
    return this;
  }
  move(x, y, z) {
    const X = this.X;
    for (let i = 0; i < X.length; i += 8) {
      X[i] += x;
      X[i + 1] += y;
      X[i + 2] += z;
    }
    this.src = null;
    return this;
  }
  flip() {
    const X = this.X,
      T = this.T;
    for (let i = 0; i < X.length; i += 8) {
      X[i + 3] *= -1;
      X[i + 4] *= -1;
      X[i + 5] *= -1;
    }
    for (let i = 0; i < T.length; i += 3) {
      const t = T[i + 1];
      T[i + 1] = T[i + 2];
      T[i + 2] = t;
    }
    return this;
  }
  /** Where a ray from outside first meets the sheet: side(z, y), top(x, z), front(x, y), rear(x, y) -> [x, y, z, nx, ny, nz] or null. */
  hit(ax, ay, axis, sign, a, b) {
    const X = this.X,
      T = this.T;
    let best = null,
      bd = -1e9;
    for (let i = 0; i < T.length; i += 3) {
      const p = T[i] * 8,
        q = T[i + 1] * 8,
        r = T[i + 2] * 8,
        x0 = X[p + ax],
        y0 = X[p + ay],
        x1 = X[q + ax] - x0,
        y1 = X[q + ay] - y0,
        x2 = X[r + ax] - x0,
        y2 = X[r + ay] - y0,
        d = x1 * y2 - x2 * y1;
      if (Math.abs(d) < 1e-12) continue;
      const u = ((a - x0) * y2 - x2 * (b - y0)) / d,
        v = (x1 * (b - y0) - (a - x0) * y1) / d;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const at = k => X[p + k] + (X[q + k] - X[p + k]) * u + (X[r + k] - X[p + k]) * v,
        dep = at(axis) * sign;
      if (dep > bd) {
        bd = dep;
        best = [at(0), at(1), at(2), at(3), at(4), at(5)];
      }
    }
    if (best) {
      const l = Math.hypot(best[3], best[4], best[5]) || 1;
      best[3] /= l;
      best[4] /= l;
      best[5] /= l;
    }
    return best;
  }
  side(z, y) {
    return this.hit(2, 1, 0, 1, z, y);
  }
  top(x, z) {
    return this.hit(0, 2, 1, 1, x, z);
  }
  front(x, y) {
    return this.hit(0, 1, 2, -1, x, y);
  }
  rear(x, y) {
    return this.hit(0, 1, 2, 1, x, y);
  }
}

/** Give a cut edge thickness. profile: [[toward the hole, into the body], ...] in metres, starting at [0, 0]. dir: which way is "into" (default: straight through the sheet). */
export function rim(
  loop,
  profile = [
    [0, 0],
    [0.004, 0.004],
    [0.004, 0.03],
  ],
  { dir = null } = {},
) {
  const s = new Skin(),
    n = loop.length,
    m = profile.length,
    fr = loop.map((p, i) => {
      const a = loop.closed ? loop[(i + n - 1) % n] : loop[Math.max(0, i - 1)],
        b = loop.closed ? loop[(i + 1) % n] : loop[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0],
        ty = b[1] - a[1],
        tz = b[2] - a[2];
      const l = Math.hypot(tx, ty, tz) || 1;
      tx /= l;
      ty /= l;
      tz /= l;
      const [, , , nx, ny, nz] = p;
      let sx = ty * nz - tz * ny,
        sy = tz * nx - tx * nz,
        sz = tx * ny - ty * nx;
      const q = Math.hypot(sx, sy, sz) || 1;
      const d = dir || [-nx, -ny, -nz];
      return { t: [tx, ty, tz], s: [sx / q, sy / q, sz / q], d };
    });
  for (let j = 0; j < m - 1; j++) {
    const base = s.count;
    for (let i = 0; i < n; i++) {
      const p = loop[i],
        f = fr[i],
        [a0, b0] = profile[j],
        [a1, b1] = profile[j + 1],
        e = [0, 1, 2].map(k => f.s[k] * (a1 - a0) + f.d[k] * (b1 - b0));
      const N = [e[1] * f.t[2] - e[2] * f.t[1], e[2] * f.t[0] - e[0] * f.t[2], e[0] * f.t[1] - e[1] * f.t[0]],
        l = Math.hypot(...N) || 1;
      for (const [a, b] of [
        [a0, b0],
        [a1, b1],
      ])
        s.vert(p[0] + f.s[0] * a + f.d[0] * b, p[1] + f.s[1] * a + f.d[1] * b, p[2] + f.s[2] * a + f.d[2] * b, N[0] / l, N[1] / l, N[2] / l, i, b);
    }
    for (let i = 0; i < (loop.closed ? n : n - 1); i++) {
      const a = base + i * 2,
        b = base + ((i + 1) % n) * 2;
      s.quad(a, a + 1, b + 1, b);
    }
  }
  return s;
}

/** Pull a section along a path, for sills, splitters, bumpers and trims. path runs front to back down the right side (or from the middle of the nose outward);
 *  section: [[out, up], ...] from bottom to top on the outside. Each segment gets a crisp edge. taper: [metres at the start, metres at the end] over which it melts into the path. */
export function sweep(path, section, { caps = true, taper = null } = {}) {
  const loop = Object.assign(
      path.map(p => [p[0], p[1], p[2], 0, 1, 0]),
      { closed: !!path.closed },
    ),
    prof = section.map(([o, u]) => [-o, u]),
    s = rim(loop, prof, { dir: [0, 1, 0] }),
    K = path.map(() => 1);
  if (taper) {
    const len = [0];
    for (let i = 1; i < path.length; i++)
      len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
    const L = len[len.length - 1];
    for (let i = 0; i < K.length; i++) {
      const q = Math.min(1, taper[0] ? len[i] / taper[0] : 1, taper[1] ? (L - len[i]) / taper[1] : 1);
      K[i] = 0.06 + 0.94 * q * (2 - q);
    }
    for (let o = 0; o < s.X.length; o += 8) {
      const i = s.X[o + 6];
      for (let c = 0; c < 3; c++) s.X[o + c] = path[i][c] + (s.X[o + c] - path[i][c]) * K[i];
    }
  }
  if (path.closed || !caps) return s;
  for (const [i, k, f] of [
    [0, 1, -1],
    [path.length - 1, path.length - 2, 1],
  ]) {
    const a = path[i],
      b = path[k],
      d = [(a[0] - b[0]) * f, 0, (a[2] - b[2]) * f],
      l = Math.hypot(d[0], d[2]) || 1,
      tx = d[0] / l,
      tz = d[2] / l,
      n = section.length,
      base = s.count;
    for (const [o, u] of section) s.vert(a[0] + tz * o * K[i], a[1] + u * K[i], a[2] - tx * o * K[i], tx * f, 0, tz * f);
    for (let q = 1; q < n - 1; q++) f > 0 ? s.T.push(base, base + q + 1, base + q) : s.T.push(base, base + q, base + q + 1);
  }
  return s;
}

/** A sheet between two matching rows of points, or through many: ruled([[p...], [p...]]). Normals smooth along and across. */
export function sheet(rows, { flip = false, closed = false } = {}) {
  const s = new Skin(),
    nr = rows.length,
    nc = rows[0].length,
    g = (j, i) => rows[clamp(j, 0, nr - 1)][closed ? (i + nc) % nc : clamp(i, 0, nc - 1)];
  for (let j = 0; j < nr; j++)
    for (let i = 0; i < nc; i++) {
      const a = g(j, i - 1),
        b = g(j, i + 1),
        c = g(j - 1, i),
        d = g(j + 1, i),
        ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = d[0] - c[0],
        vy = d[1] - c[1],
        vz = d[2] - c[2];
      let x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      const l = Math.hypot(x, y, z) || 1,
        p = rows[j][i];
      s.vert(p[0], p[1], p[2], x / l, y / l, z / l, i, j);
    }
  for (let j = 0; j < nr - 1; j++)
    for (let i = 0; i < (closed ? nc : nc - 1); i++) {
      const a = j * nc + i,
        b = j * nc + ((i + 1) % nc);
      s.quad(a, b, b + nc, a + nc);
    }
  return flip ? s.flip() : s;
}

/** Fill the space between a half outline (bottom to top, x >= 0) and the centre plane, facing the rear (flip: facing the front). depth(x, y) gives z. For tail panels and bulkheads. */
export function fill(outline, { depth = null, nx = 8, flip = false } = {}) {
  return sheet(
    outline.map(p => {
      const r = [];
      for (let i = 0; i <= nx; i++) {
        const x = (p[0] * i) / nx;
        r.push([x, p[1], depth ? depth(x, p[1]) : p[2]]);
      }
      return r;
    }),
    { flip },
  );
}

/** Shrink an outline of points toward its inside by d, in the plane seen from behind. */
export function inset(pts, d) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0],
      ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    if (i === n - 1) {
      tx = -1;
      ty = 0;
    }
    const k = typeof d === 'function' ? d(i / (n - 1), p) : d;
    return [Math.max(0, p[0] - ty * k), p[1] + tx * k * 1, p[2], ...p.slice(3)];
  });
}

export { clamp, lerp, sat };
