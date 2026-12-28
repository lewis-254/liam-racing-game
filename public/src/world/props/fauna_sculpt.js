// Sculpting animals from drawn outlines. A body part is a loft: a row of cross-sections whose edges are read straight off a side-view drawing
// (f = metres forward, y = metres up, x = metres to the right). Neighbouring parts melt together through a smooth union, so shoulders and haunches
// flow into the trunk; position, normal, colour and bone weights are all blended by the same factor and seams disappear.
import * as THREE from 'three';
import { clamp, sat } from '../../core/math.js';

const DS = 5,
  K = ['cx', 'cy', 'cz', 'up', 'dn', 'w', 'nu', 'nd'];
/** Smooth curve through (xs, ys) that never overshoots a drawn extreme. */
function hermite(xs, ys) {
  const n = xs.length,
    s = [],
    m = [];
  for (let i = 0; i < n - 1; i++) s.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1e-6));
  for (let i = 0; i < n; i++) {
    if (!i || i === n - 1) {
      m.push(s[i ? n - 2 : 0]);
      continue;
    }
    const a = xs[i] - xs[i - 1],
      b = xs[i + 1] - xs[i];
    m.push(s[i - 1] * s[i] <= 0 ? 0 : (b * s[i - 1] + a * s[i]) / (a + b));
  }
  return (i, t) => {
    const h = xs[i + 1] - xs[i],
      a = t * t,
      b = a * t;
    return ys[i] * (2 * b - 3 * a + 1) + m[i] * h * (b - 2 * a + t) + ys[i + 1] * (3 * a - 2 * b) + m[i + 1] * h * (b - a);
  };
}

class Loft {
  constructor(name, plane, rows, o) {
    this.name = name;
    this.o = o;
    const S = rows.map(r => {
      if (plane === 'x') {
        const [f, top, bot, w, mid = 0.47, nu = 2, nd = 2] = r,
          y = bot + (top - bot) * mid;
        return { cx: 0, cy: y, cz: -f, up: top - y, dn: y - bot, w, nu, nd };
      }
      if (plane === 'y') {
        const [y, fr, bk, w, x = 0, nu = 2, nd = 2] = r,
          f = (fr + bk) / 2;
        return { cx: x, cy: y, cz: -f, up: fr - f, dn: f - bk, w, nu, nd };
      }
      const [f, y, up, dn, w, nu = 2, nd = 2] = r;
      return { cx: o.x || 0, cy: y, cz: -f, up, dn, w, nu, nd };
    });
    const M = (this.m = S.length),
      xs = [0];
    for (let i = 1; i < M; i++) xs.push(xs[i - 1] + Math.max(1e-4, Math.hypot(S[i].cy - S[i - 1].cy, S[i].cz - S[i - 1].cz)));
    const n = (this.n = (M - 1) * DS + 1);
    for (const k of K) {
      const e = hermite(
          xs,
          S.map(s => s[k]),
        ),
        a = (this[k] = new Float64Array(n));
      for (let i = 0; i < n; i++) {
        const j = Math.min(M - 2, Math.floor(i / DS));
        a[i] = e(j, i / DS - j);
        if (k === 'up' || k === 'dn' || k === 'w') a[i] = Math.max(a[i], 1e-4);
      }
    }
    const ty = (this.ty = new Float64Array(n)),
      tz = (this.tz = new Float64Array(n)),
      L = (this.L = new Float64Array(n));
    for (let i = 0; i < n; i++) {
      if (plane === 'x') {
        tz[i] = -1;
      } else if (plane === 'y') {
        ty[i] = -1;
      } else {
        const a = Math.max(0, i - 2),
          b = Math.min(n - 1, i + 2),
          dy = this.cy[b] - this.cy[a],
          dz = this.cz[b] - this.cz[a],
          l = Math.hypot(dy, dz) || 1;
        ty[i] = dy / l;
        tz[i] = dz / l;
      }
      if (i) L[i] = L[i - 1] + Math.hypot(this.cy[i] - this.cy[i - 1], this.cz[i] - this.cz[i - 1], this.cx[i] - this.cx[i - 1]);
    }
    this.s = {};
    this.t = 0;
    this.links = [];
  }
  /** cross-section at a (fractional) dense index */
  at(t, o = this.s) {
    const i = Math.min(this.n - 2, Math.max(0, Math.floor(t))),
      f = clamp(t - i, 0, 1),
      g = 1 - f;
    for (const k of K) o[k] = this[k][i] * g + this[k][i + 1] * f;
    o.ty = this.ty[i] * g + this.ty[i + 1] * f;
    o.tz = this.tz[i] * g + this.tz[i + 1] * f;
    o.L = this.L[i] * g + this.L[i + 1] * f;
    return o;
  }
  /** Signed distance (close to exact near the skin). Leaves the station index in this.t. */
  dist(x, y, z) {
    const n = this.n,
      pl = i => (y - this.cy[i]) * this.ty[i] + (z - this.cz[i]) * this.tz[i];
    let a = 0,
      b = n - 1,
      over = 0,
      t;
    const s0 = pl(0),
      s1 = pl(b);
    if (s0 <= 0) {
      t = 0;
      over = -s0;
    } else if (s1 >= 0) {
      t = b;
      over = s1;
    } else {
      let sa = s0,
        sb = s1;
      while (b - a > 1) {
        const m = (a + b) >> 1,
          s = pl(m);
        if (s >= 0) {
          a = m;
          sa = s;
        } else {
          b = m;
          sb = s;
        }
      }
      t = a + sa / (sa - sb);
    }
    this.t = t;
    const s = this.at(t),
      lx = x - s.cx,
      dy = y - s.cy,
      dz = z - s.cz,
      lv = -dy * s.tz + dz * s.ty;
    const d = ell(lx, lv, s);
    return over > 0 ? (d > 0 ? Math.hypot(d, over) : Math.max(d, over)) : d;
  }
}
/** distance to a super-ellipse section, first order */
function ell(lx, lv, s) {
  const h = lv >= 0 ? s.up : s.dn,
    n = lv >= 0 ? s.nu : s.nd,
    a = Math.abs(lx) / s.w,
    b = Math.abs(lv) / h;
  if (a + b < 1e-6) return -Math.min(s.w, h);
  let g, ga, gb;
  if (n === 2) {
    g = Math.sqrt(a * a + b * b);
    ga = a / (g * s.w);
    gb = b / (g * h);
  } else {
    g = Math.pow(Math.pow(a, n) + Math.pow(b, n), 1 / n);
    const q = Math.pow(g, 1 - n);
    ga = (Math.pow(a, n - 1) * q) / s.w;
    gb = (Math.pow(b, n - 1) * q) / h;
  }
  return (g - 1) / Math.max(1e-6, Math.hypot(ga, gb));
}
const ray = (cx, sv, s) => {
  const h = sv >= 0 ? s.up : s.dn,
    n = sv >= 0 ? s.nu : s.nd;
  return 1 / Math.pow(Math.pow(Math.abs(cx) / s.w, n) + Math.pow(Math.abs(sv) / h, n), 1 / n);
};

export class Sculpt {
  /** rig: bones to hang on. lod: 0 near, 1 middle, 2 far. Set .whole to keep skin that other parts cover (for poses that fold far from the modelling pose). paint(v, color): v has x y f nx ny nz part t ang side mix, and may set v.a v.b (pattern), v.mark (metres inside a marking), v.gloss */
  constructor(rig, lod, paint) {
    this.rig = rig;
    this.lod = lod;
    this.paint = paint;
    this.lofts = {};
    this.brushes = [];
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.bone = [];
    this.wgt = [];
    this.pat = [];
    this.ix = [];
    this.acc = new Map();
    this.v = { mix: {} };
    this.c = new THREE.Color();
    this._n = [0, 0, 0];
  }
  loft(name, plane, rows, o = {}) {
    if (this.mold) rows = rows.map(r => this.mold.row(name, plane, r));
    const l = (this.lofts[name] = new Loft(name, plane, rows, o));
    if (o.bones) {
      l.chain = o.bones.map(b => ({ b, L: this.along(l, this.rig.at(b.replace('#', 'R'))) }));
      l.soft = o.soft ?? 0.06;
    }
    return l;
  }
  along(l, p) {
    let best = 1e9,
      L = 0;
    for (let i = 0; i < l.n; i++) {
      const d = (l.cy[i] - p[1]) ** 2 + (l.cz[i] - p[2]) ** 2;
      if (d < best) {
        best = d;
        L = l.L[i];
      }
    }
    return L;
  }
  /** Melt two parts into each other over k metres. */
  fuse(a, b, k) {
    this.lofts[a].links.push([this.lofts[b], k]);
    this.lofts[b].links.push([this.lofts[a], k]);
    return this;
  }
  /** Push the skin out (amp > 0) or in, round a point or along a line. at/to: [f, y, x]. Mirrored when x is not 0. */
  brush(at, r, amp, to) {
    if (this.mold && at[0] > 1.55) at = this.mold.pt('head', at);
    const R = Array.isArray(r) ? r : [r, r, r];
    this.brushes.push({ at, to, R, amp, m: at[2] !== 0 });
    return this;
  }
  bump(x, y, z) {
    let s = 0;
    const f = -z;
    for (const b of this.brushes) {
      const X = b.m ? Math.abs(x) : x;
      let af = b.at[0],
        ay = b.at[1],
        ax = b.at[2];
      if (b.to) {
        const vf = b.to[0] - af,
          vy = b.to[1] - ay,
          vx = b.to[2] - ax,
          k = sat(((f - af) * vf + (y - ay) * vy + (X - ax) * vx) / (vf * vf + vy * vy + vx * vx));
        af += vf * k;
        ay += vy * k;
        ax += vx * k;
      }
      const a = (f - af) / b.R[0],
        c = (y - ay) / b.R[1],
        d = (X - ax) / b.R[2],
        q = a * a + c * c + d * d;
      if (q < 1) s += b.amp * (1 - q) * (1 - q);
    }
    return s;
  }
  /** The body as one field, seen from part l. Fills this.w0 (share of the part itself) and each link's share. */
  field(l, x, y, z, side, share) {
    let d = l.dist(l.o.mirror ? x * side : x, y, z);
    const lt = l.t;
    let own = 1;
    for (let i = 0; i < l.links.length; i++) {
      const [q, k] = l.links[i],
        e = q.dist(q.o.mirror ? Math.abs(x) : x, y, z),
        h = clamp(0.5 + (0.5 * (e - d)) / k, 0, 1);
      d = e + (d - e) * h - k * h * (1 - h);
      if (share) {
        own *= h;
        for (let j = 0; j < i; j++) share[j].w *= h;
        share[i].w = 1 - h;
        share[i].t = q.t;
      }
    }
    if (share) {
      this.w0 = own;
      this.t0 = lt;
    }
    return this.brushes.length ? d - this.bump(x, y, z) : d;
  }
  chain(l, t, side, k) {
    if (!l.chain) return;
    const L = l.at(t).L,
      C = l.chain;
    let rest = k;
    for (let j = C.length - 1; j >= 0; j--) {
      const u = j ? sat((L - C[j].L) / (2 * (typeof l.soft === 'number' ? l.soft : l.soft[j])) + 0.5) : 1,
        w = rest * u * u * (3 - 2 * u);
      if (w > 1e-4) {
        const id = this.rig.id(C[j].b.replace('#', side > 0 ? 'R' : 'L'));
        this.acc.set(id, (this.acc.get(id) || 0) + w);
      }
      rest -= w;
    }
  }
  /** Push one finished vertex. Bone weights are in this.acc. */
  emit(p, n, part, t, ang, side, o = {}) {
    if (this.mold && !this.lofts[part]) {
      const q = this.mold.pt(part, [-p[2], p[1], p[0]]);
      p = [q[2], q[1], -q[0]];
    }
    const v = this.v,
      W = [...this.acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
      sum = W.reduce((s, e) => s + e[1], 0) || 1;
    while (W.length < 3) W.push([W[0]?.[0] ?? 0, 0]);
    v.x = p[0];
    v.y = p[1];
    v.z = p[2];
    v.f = -p[2];
    v.nx = n[0];
    v.ny = n[1];
    v.nz = n[2];
    v.part = part;
    v.t = t;
    v.ang = ang;
    v.side = side;
    v.a = v.b = v.mark = 0;
    v.gloss = o.gloss || 0;
    this.c.set(o.color || '#888888');
    this.paint?.(v, this.c);
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(this.c.r, this.c.g, this.c.b);
    this.bone.push(W[0][0], W[1][0], W[2][0], o.group || 0);
    this.wgt.push(W[1][1] / sum, W[2][1] / sum, v.gloss, o.thin || 0);
    this.pat.push(v.a, v.b, v.mark);
    return this.pos.length / 3 - 1;
  }
  /** Mesh one loft. rows: number of cross-sections (or list of station numbers), ring: points round it. */
  skin(name, { rows, ring = 8, side = 0, cap = true, thin = 0, group = 0, range } = {}) {
    if (side === 0 && this.lofts[name].o.mirror) {
      this.skin(name, { rows, ring, side: 1, cap, thin, group, range });
      return this.skin(name, { rows, ring, side: -1, cap, thin, group, range });
    }
    const l = this.lofts[name],
      sg = side || 1,
      T = [];
    if (Array.isArray(rows)) for (const r of rows) T.push(r * DS);
    else {
      const a = (range?.[0] ?? 0) * DS,
        b = (range?.[1] ?? l.m - 1) * DS;
      for (let i = 0; i <= rows; i++) T.push(a + ((b - a) * i) / rows);
    }
    const base = [],
      S = {},
      share = l.links.map(() => ({ w: 0, t: 0 })),
      fat = 1 + 0.5 * (1 / Math.cos(Math.PI / ring) - 1),
      eps = 0.008 * (l.o.scale || 1),
      N = this._n,
      deep = [];
    for (const t of T) {
      l.at(t, S);
      const row = [];
      for (let k = 0; k < ring; k++) {
        const a = Math.PI / 2 + (k / ring) * Math.PI * 2,
          ca = Math.cos(a),
          sa = Math.sin(a),
          dx = ca,
          dy = -sa * S.tz,
          dz = sa * S.ty;
        let r = ray(ca, sa, S) * fat;
        const cap = l.o.cap ?? 0.1;
        let mx = (S.cx + dx * r) * sg,
          my = S.cy + dy * r,
          mz = S.cz + dz * r,
          tot = 0;
        if (l.links.length || this.brushes.length)
          for (let it = 0; it < 6; it++) {
            let d = this.field(l, mx, my, mz, sg);
            if (Math.abs(d) < 2e-4) break;
            d = clamp(d, -cap - tot, cap);
            if (Math.abs(d) < 1e-5) break;
            tot += d;
            mx -= dx * sg * d;
            my -= dy * d;
            mz -= dz * d;
          }
        const f = this.field(l, mx, my, mz, sg, share);
        deep.push(f < -0.012 * (l.o.scale || 1));
        const w0 = this.w0,
          t0 = this.t0;
        const sh = share.map(s => [s.w, s.t]);
        N[0] = this.field(l, mx + eps, my, mz, sg) - this.field(l, mx - eps, my, mz, sg);
        N[1] = this.field(l, mx, my + eps, mz, sg) - this.field(l, mx, my - eps, mz, sg);
        N[2] = this.field(l, mx, my, mz + eps, sg) - this.field(l, mx, my, mz - eps, sg);
        const q = Math.hypot(N[0], N[1], N[2]) || 1;
        N[0] /= q;
        N[1] /= q;
        N[2] /= q;
        this.acc.clear();
        const vs = mx >= 0 ? 1 : -1;
        this.chain(l, t0, sg, w0);
        const mix = (this.v.mix = { [name]: w0 });
        for (let i = 0; i < sh.length; i++)
          if (sh[i][0] > 0.01) {
            const q2 = l.links[i][0];
            this.chain(q2, sh[i][1], q2.o.mirror ? vs : 1, sh[i][0]);
            mix[q2.name] = (mix[q2.name] || 0) + sh[i][0];
          }
        this.v.st = t / DS;
        row.push(this.emit([mx, my, mz], N, name, l.at(t).L / l.L[l.n - 1], a, sg, { ...l.o, thin, group }));
      }
      base.push(row);
    }
    const tri = (a, b, c) => {
      const b0 = base[0][0];
      if (!this.whole && deep[a - b0] && deep[b - b0] && deep[c - b0]) return;
      sg > 0 ? this.ix.push(a, b, c) : this.ix.push(a, c, b);
    };
    for (let j = 0; j < T.length - 1; j++)
      for (let k = 0; k < ring; k++) {
        const q = (k + 1) % ring,
          a = base[j][k],
          b = base[j][q],
          c = base[j + 1][k],
          d = base[j + 1][q];
        tri(a, c, b);
        tri(b, c, d);
      }
    if (cap)
      for (const [j, dir] of [
        [0, -1],
        [T.length - 1, 1],
      ]) {
        l.at(T[j], S);
        this.acc.clear();
        this.chain(l, T[j], sg, 1);
        this.v.mix = { [name]: 1 };
        const f = this.field(l, S.cx * sg, S.cy, S.cz, sg);
        const e = this.emit([S.cx * sg, S.cy, S.cz], [0, S.ty * dir, S.tz * dir], name, j ? 1 : 0, Math.PI / 2, sg, { ...l.o, thin, group });
        deep[e - base[0][0]] = f < -0.05;
        for (let k = 0; k < ring; k++) {
          const a = base[j][k],
            b = base[j][(k + 1) % ring];
          dir < 0 ? tri(e, a, b) : tri(e, b, a);
        }
      }
    return this;
  }
  /** A point on the finished skin: station t (0..1 along the part), angle a round it (0 = right, PI/2 = top). Gives p, n, dir (toward the start of the part) and up to two bones [id, weight]. */
  surface(name, t, a) {
    const l = this.lofts[name],
      S = l.at(t * (l.n - 1), {}),
      ca = Math.cos(a),
      sa = Math.sin(a),
      dy = -sa * S.tz,
      dz = sa * S.ty,
      r = ray(ca, sa, S),
      eps = 0.006,
      F = (x, y, z) => this.field(l, x, y, z, 1);
    let x = S.cx + ca * r,
      y = S.cy + dy * r,
      z = S.cz + dz * r;
    for (let i = 0; i < 10; i++) {
      const d = F(x, y, z);
      x -= ca * d;
      y -= dy * d;
      z -= dz * d;
      if (Math.abs(d) < 1e-4) break;
    }
    let nx = F(x + eps, y, z) - F(x - eps, y, z),
      ny = F(x, y + eps, z) - F(x, y - eps, z),
      nz = F(x, y, z + eps) - F(x, y, z - eps);
    const q = Math.hypot(nx, ny, nz) || 1;
    nx /= q;
    ny /= q;
    nz /= q;
    let ty = -S.ty,
      tz = -S.tz,
      tx = 0;
    const k = ty * ny + tz * nz;
    tx -= nx * k;
    ty -= ny * k;
    tz -= nz * k;
    const m = Math.hypot(tx, ty, tz) || 1;
    const share = l.links.map(() => ({ w: 0, t: 0 }));
    this.field(l, x, y, z, 1, share);
    const own = this.w0,
      t0 = this.t0;
    this.acc.clear();
    this.chain(l, t0, 1, own);
    share.forEach((s, i) => {
      if (s.w > 0.01) this.chain(l.links[i][0], s.t, x >= 0 ? 1 : -1, s.w);
    });
    const W = [...this.acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2),
      sum = W.reduce((s, e) => s + e[1], 0) || 1;
    return { p: [x, y, z], n: [nx, ny, nz], dir: [tx / m, ty / m, tz / m], own, bones: W.map(e => [e[0], e[1] / sum]) };
  }
  weigh(bones, t, side, soft = 0.35) {
    if (soft === 'spline') {
      this.acc.clear();
      const N = bones.length,
        u = t * N - 0.5,
        j = clamp(Math.round(u), 0, N - 1),
        d = clamp(u - j, -0.5, 0.5);
      for (const [q, w] of [
        [j - 1, 0.5 * (0.5 - d) ** 2],
        [j, 0.75 - d * d],
        [j + 1, 0.5 * (0.5 + d) ** 2],
      ]) {
        const id = this.rig.id(bones[clamp(q, 0, N - 1)].replace('#', side > 0 ? 'R' : 'L'));
        this.acc.set(id, (this.acc.get(id) || 0) + w);
      }
      return;
    }
    this.acc.clear();
    if (typeof bones === 'string') {
      this.acc.set(this.rig.id(bones.replace('#', side > 0 ? 'R' : 'L')), 1);
      return;
    }
    const n = bones.length,
      u = t * (n - 1),
      i = Math.min(n - 2, Math.floor(u)),
      f = u - i,
      k = sat((f - 0.5) / (2 * soft) + 0.5),
      w = k * k * (3 - 2 * k);
    const id = j => this.rig.id(bones[j].replace('#', side > 0 ? 'R' : 'L'));
    this.acc.set(id(i), 1 - w);
    this.acc.set(id(i + 1), (this.acc.get(id(i + 1)) || 0) + w);
  }
  /** Horns, tusks, tails: a tapering tube through points [f, y, x]. rad: number | [r0, r1] | t => r. mirror: build both sides. */
  tube(part, pts, rad, { bones, sides = 6, seg, mirror = false, squash = 1, group = 0, soft, thin = 0, ...o } = {}) {
    for (const sg of mirror ? [1, -1] : [1]) {
      const cv = new THREE.CatmullRomCurve3(
          pts.map(p => new THREE.Vector3((p[2] || 0) * sg, p[1], -p[0])),
          false,
          'centripetal',
        ),
        n = seg || pts.length * 2,
        r = typeof rad === 'function' ? rad : Array.isArray(rad) ? t => rad[0] + (rad[1] - rad[0]) * t : () => rad;
      const N = new THREE.Vector3(1, 0, 0),
        B = new THREE.Vector3(),
        T = new THREE.Vector3(),
        P = new THREE.Vector3(),
        rows = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        cv.getPoint(t, P);
        cv.getTangent(t, T);
        N.addScaledVector(T, -N.dot(T)).normalize();
        B.crossVectors(T, N);
        const R = r(t),
          row = [],
          sl = (r(Math.min(1, t + 0.02)) - r(Math.max(0, t - 0.02))) / (0.04 * cv.getLength() || 1);
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * Math.PI * 2,
            c = Math.cos(a),
            s = Math.sin(a);
          const nx = N.x * c + B.x * s - T.x * sl,
            ny = N.y * c + B.y * s - T.y * sl,
            nz = N.z * c + B.z * s - T.z * sl,
            l = Math.hypot(nx, ny, nz);
          this.weigh(bones, t, sg, soft);
          this.v.mix = {};
          row.push(
            this.emit(
              [P.x + (N.x * c * squash + B.x * s) * R, P.y + (N.y * c * squash + B.y * s) * R, P.z + (N.z * c * squash + B.z * s) * R],
              [nx / l, ny / l, nz / l],
              part,
              t,
              a,
              sg,
              { ...o, group, thin },
            ),
          );
        }
        rows.push(row);
      }
      for (let i = 0; i < n; i++)
        for (let k = 0; k < sides; k++) {
          const q = (k + 1) % sides,
            a = rows[i][k],
            b = rows[i][q],
            c = rows[i + 1][k],
            d = rows[i + 1][q];
          this.ix.push(a, b, c, b, d, c);
        }
      cv.getPoint(1, P);
      cv.getTangent(1, T);
      this.weigh(bones, 1, sg, soft);
      const e = this.emit([P.x + T.x * r(1), P.y + T.y * r(1), P.z + T.z * r(1)], [T.x, T.y, T.z], part, 1, 0, sg, { ...o, group, thin });
      for (let k = 0; k < sides; k++) this.ix.push(rows[n][k], rows[n][(k + 1) % sides], e);
    }
    return this;
  }
  /** Thin surfaces (ears, manes, feathers): fn(u, v, side) -> [f, y, x], drawn on both faces. u across, v along. thick: metres each face stands off, or (u, v) => metres. */
  sheet(part, nu, nv, fn, { bones, mirror = false, group = 0, two = true, soft, thin = 0, thick = 0, across = false, ...o } = {}) {
    for (const sg of mirror ? [1, -1] : [1]) {
      const P = [],
        q = (u, v) => {
          const p = fn(u, v);
          return [(p[2] || 0) * sg, p[1], -p[0]];
        };
      const e = 0.01;
      for (const face of two ? [1, -1] : [1]) {
        const id = [];
        for (let j = 0; j <= nv; j++)
          for (let i = 0; i <= nu; i++) {
            const u = i / nu,
              v = j / nv,
              p = q(u, v),
              a = q(Math.min(1, u + e), v),
              b = q(Math.max(0, u - e), v),
              c = q(u, Math.min(1, v + e)),
              d = q(u, Math.max(0, v - e));
            const ax = a[0] - b[0],
              ay = a[1] - b[1],
              az = a[2] - b[2],
              bx = c[0] - d[0],
              by = c[1] - d[1],
              bz = c[2] - d[2];
            let nx = ay * bz - az * by,
              ny = az * bx - ax * bz,
              nz = ax * by - ay * bx;
            const l = (Math.hypot(nx, ny, nz) || 1) * sg * face;
            nx /= l;
            ny /= l;
            nz /= l;
            this.weigh(bones, across ? u : v, sg, soft);
            this.v.mix = {};
            this.v.face = face;
            this.v.u = u;
            const h = typeof thick === 'number' ? thick : thick(u, v);
            id.push(this.emit([p[0] + nx * h, p[1] + ny * h, p[2] + nz * h], [nx, ny, nz], part, v, u, sg, { ...o, group, thin }));
          }
        const fl = sg * face > 0;
        for (let j = 0; j < nv; j++)
          for (let i = 0; i < nu; i++) {
            const a = id[j * (nu + 1) + i],
              b = a + 1,
              c = a + nu + 1,
              d = c + 1;
            fl ? this.ix.push(a, b, c, b, d, c) : this.ix.push(a, c, b, b, c, d);
          }
      }
    }
    return this;
  }
  /** at: [f, y, x], r: number | [rf, ry, rx] */
  ball(part, at, r, { bones, seg = 8, rows = 6, mirror = false, group = 0, rot = 0, ...o } = {}) {
    const R = Array.isArray(r) ? r : [r, r, r],
      cr = Math.cos(rot),
      sr = Math.sin(rot);
    for (const sg of mirror ? [1, -1] : [1]) {
      const id = [];
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= seg; i++) {
          const a = (i / seg) * Math.PI * 2,
            b = (j / rows) * Math.PI,
            nx = Math.sin(b) * Math.cos(a),
            ny = Math.cos(b),
            nf = Math.sin(b) * Math.sin(a),
            f = nf * R[0],
            y = ny * R[1];
          let Nx = nx / R[2],
            Nf = nf / R[0],
            Ny = ny / R[1];
          const l = Math.hypot(Nx, Ny, Nf);
          const F = f * cr - y * sr,
            Y = f * sr + y * cr,
            NF = (Nf * cr - Ny * sr) / l,
            NY = (Nf * sr + Ny * cr) / l;
          this.weigh(bones, 0, sg);
          this.v.mix = {};
          id.push(this.emit([(at[2] + nx * R[2]) * sg, at[1] + Y, -(at[0] + F)], [(Nx / l) * sg, NY, -NF], part, j / rows, a, sg, { ...o, group }));
        }
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < seg; i++) {
          const a = j * (seg + 1) + i,
            b = a + 1,
            c = a + seg + 1,
            d = c + 1;
          const t = (p, q, r2) => (sg > 0 ? this.ix.push(id[p], id[q], id[r2]) : this.ix.push(id[p], id[r2], id[q]));
          if (j) t(a, c, b);
          if (j < rows - 1) t(b, c, d);
        }
    }
    return this;
  }
  /** Bring in something made with Kit (saddles, baskets), hung on one bone. */
  kit(kit, bone, part = 'kit') {
    const b0 = this.pos.length / 3;
    for (let i = 0; i < kit.P.length; i += 3) {
      this.weigh(bone, 0, 1);
      this.v.mix = {};
      this.v.raw = [kit.C[i], kit.C[i + 1], kit.C[i + 2]];
      this.emit([kit.P[i], kit.P[i + 1], kit.P[i + 2]], [kit.N[i], kit.N[i + 1], kit.N[i + 2]], part, 0, 0, 1, {});
      const n = this.col.length;
      this.col[n - 3] = kit.C[i];
      this.col[n - 2] = kit.C[i + 1];
      this.col[n - 1] = kit.C[i + 2];
      this.ix.push(b0 + i / 3);
    }
    return this;
  }
  get triangles() {
    return this.ix.length / 3;
  }
  build() {
    const used = new Int32Array(this.pos.length / 3).fill(-1),
      order = [];
    for (let i = 0; i < this.ix.length; i++) {
      const v = this.ix[i];
      if (used[v] < 0) {
        used[v] = order.length;
        order.push(v);
      }
      this.ix[i] = used[v];
    }
    const g = new THREE.BufferGeometry(),
      put = (name, src, s, T = Float32Array, norm = false, k = 1) => {
        const a = new T(order.length * s);
        order.forEach((v, i) => {
          for (let j = 0; j < s; j++) a[i * s + j] = src[v * s + j] * k;
        });
        g.setAttribute(name, new THREE.BufferAttribute(a, s, norm));
      };
    put('position', this.pos, 3);
    put('normal', this.nor, 3);
    put('color', this.col, 3);
    put('aBone', this.bone, 4, Uint8Array);
    put('aWgt', this.wgt, 4);
    put('aPat', this.pat, 3);
    g.setIndex(new THREE.BufferAttribute(order.length > 65535 ? new Uint32Array(this.ix) : new Uint16Array(this.ix), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
