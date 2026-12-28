// The plant workshop: skins, limbs, leaf shells, blades and chiselled rock, with baked sky-light in the vertices and one leafy material.
import * as THREE from 'three';
import { patch } from '../../render/shared.js';
import { rng, makeNoise, lerp, sat, smooth, clamp, TAU } from '../../core/math.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const toRng = s => (typeof s === 'function' ? s : rng(typeof s === 'number' ? (s + 1) * 7919 : (s ?? 1)));
export const NZ = makeNoise(4241);

// ---- colour: linear [r, g, b] triples --------------------------------------------------------------------------------
const _c = new THREE.Color();
export const lin = hex => {
  _c.set(hex);
  return [_c.r, _c.g, _c.b];
};
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
/** ramp('#a', '#b', '#c') -> t => colour, evenly spaced. */
export const ramp = (...hex) => {
  const s = hex.map(lin),
    n = s.length - 1;
  return t => {
    const f = sat(t) * n,
      i = Math.min(n - 1, Math.floor(f));
    return mix(s[i], s[i + 1], f - i);
  };
};

const _a = V(),
  _b = V(),
  _n = V(),
  _t = V();

/** An indexed mesh being grown. Paint state (glow, gloss, tint, leaf, flut) applies to every vertex added after it is set.
 *  leaf 0..1: thin and lets light through. flut: metres of leaf flutter. sway(x, y, z): metres of wind travel at that point; flex adds to it. */
export class Grow {
  constructor(sway = null) {
    this.P = [];
    this.N = [];
    this.C = [];
    this.F = [];
    this.L = [];
    this.I = [];
    this.glow = this.gloss = this.tint = this.leaf = this.flut = 0;
    this.sway = sway;
  }
  get n() {
    return this.P.length / 3;
  }
  get triangles() {
    return this.I.length / 3;
  }
  set(o) {
    Object.assign(this, { glow: 0, gloss: 0, tint: 0, leaf: 0, flut: 0 }, o);
    return this;
  }
  v(p, n, c, flex = 0) {
    this.P.push(p.x, p.y, p.z);
    this.N.push(n.x, n.y, n.z);
    this.C.push(c[0], c[1], c[2]);
    this.F.push(this.glow, Math.max(0, (this.sway ? this.sway(p.x, p.y, p.z) : 0) + flex), this.gloss, this.tint);
    this.L.push(this.leaf, this.flut);
    return this.n - 1;
  }
  tri(a, b, c) {
    this.I.push(a, b, c);
    return this;
  }
  quad(a, b, c, d) {
    this.I.push(a, b, c, a, c, d);
    return this;
  }

  /** Skin over a grid. at(u, v, out): u along 0..1, v across 0..1. closed: v wraps. Normals follow the shape unless normal(u, v, p, n) edits them. */
  surf(rows, cols, at, { closed = false, color, flex, flip = false, normal } = {}) {
    const nv = closed ? cols : cols + 1,
      G = [],
      base = this.n;
    for (let i = 0; i <= rows; i++) {
      const R = [];
      for (let j = 0; j < nv; j++) {
        const p = V();
        at(i / rows, j / cols, p);
        R.push(p);
      }
      G.push(R);
    }
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j < nv; j++) {
        const p = G[i][j];
        _a.copy(G[Math.min(i + 1, rows)][j]).sub(G[Math.max(i - 1, 0)][j]);
        closed ? _b.copy(G[i][(j + 1) % nv]).sub(G[i][(j - 1 + nv) % nv]) : _b.copy(G[i][Math.min(j + 1, nv - 1)]).sub(G[i][Math.max(j - 1, 0)]);
        _n.crossVectors(_a, _b);
        if (flip) _n.negate();
        if (_n.lengthSq() < 1e-14) {
          _n.copy(p).multiplyScalar(nv);
          for (const q of G[i ? i - 1 : 1]) _n.sub(q);
          if (_n.lengthSq() < 1e-10) _n.set(0, flip ? -1 : 1, 0);
        }
        _n.normalize();
        const u = i / rows,
          v = j / cols;
        normal?.(u, v, p, _n);
        this.v(p, _n, color(u, v, p, _n), flex ? flex(u, v, p) : 0);
      }
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const a = base + i * nv + j,
          b = base + i * nv + ((j + 1) % nv),
          c = a + nv,
          d = b + nv;
        flip ? this.I.push(a, b, c, b, d, c) : this.I.push(a, c, b, b, c, d);
      }
    return base;
  }

  /** Round (or ridged) limb along points. rad: metres, [from, to] or t => metres. ridge(a 0..1, t) multiplies it. cap: metres the end is domed. */
  limb(pts, rad, { sides = 6, color, ridge, cap = -1, flex, phase = 0, squash = 1 } = {}) {
    const n = pts.length - 1,
      r = typeof rad === 'function' ? rad : Array.isArray(rad) ? t => lerp(rad[0], rad[1], t) : () => rad,
      F = frames(pts);
    const base = this.surf(
      n,
      sides,
      (u, v, o) => {
        const i = Math.round(u * n),
          a = v * TAU + phase,
          R = r(u) * (ridge ? ridge(v, u) : 1);
        o.copy(pts[i])
          .addScaledVector(F.N[i], Math.cos(a) * R)
          .addScaledVector(F.B[i], Math.sin(a) * R * squash);
      },
      { closed: true, color, flex: flex && (u => flex(u)) },
    );
    if (cap >= 0) {
      const e = _t.copy(pts[n]).addScaledVector(F.T[n], cap),
        s = base + n * sides,
        c = this.v(e, F.T[n], color(1, 0, e, F.T[n]), flex ? flex(1) : 0);
      for (let k = 0; k < sides; k++) this.I.push(s + k, c, s + ((k + 1) % sides));
    }
    return base;
  }

  /** One leaf or leafy spray: a diamond (2 triangles) from p along dir, w wide, facing dir x side. n is the light-catching normal, usually borrowed from the crown. */
  leafy(p, dir, side, len, w, c0, c1, n, flex = 0, droop = 0, mid = 0.42) {
    const m = _a.copy(p).addScaledVector(dir, len * mid);
    m.y -= droop * 0.3 * len;
    const cm = mix(c0, c1, 0.55);
    const a = this.v(p, n, c0, flex),
      b = this.v(_b.copy(m).addScaledVector(side, w / 2), n, cm, flex),
      c = this.v(_b.copy(m).addScaledVector(side, -w / 2), n, cm, flex);
    _b.copy(p).addScaledVector(dir, len);
    _b.y -= droop * len;
    const d = this.v(_b, n, c1, flex);
    this.I.push(a, d, b, a, c, d);
    return this;
  }

  /** Three-sided thorn, twig end or icicle: 3 triangles. */
  spike(p, dir, len, w, c0, c1 = c0, flex = 0) {
    const s = _a
        .crossVectors(dir, Math.abs(dir.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0))
        .normalize()
        .clone(),
      t = V().crossVectors(dir, s),
      tip = p.clone().addScaledVector(dir, len),
      q = [0, 1, 2].map(i => {
        const a = (i / 3) * TAU,
          n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a));
        return [this.v(p.clone().addScaledVector(n, w), n, c0, flex), n];
      }),
      e = this.v(tip, dir, c1, flex);
    for (let i = 0; i < 3; i++) this.I.push(q[i][0], q[(i + 1) % 3][0], e);
    return this;
  }

  /** Long blade: a strip whose half-width is w(t), folded into a gutter by keel. It faces (along x side). Two points and a pointed tip make a single triangle. */
  blade(pts, w, side, { color, flex, keel = 0, point = true, nrm, lift = 0 } = {}) {
    const n = pts.length - 1,
      base = this.n,
      idx = [],
      T = _t;
    let S = side.clone().normalize();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      T.copy(pts[Math.min(i + 1, n)])
        .sub(pts[Math.max(i - 1, 0)])
        .normalize();
      S.addScaledVector(T, -S.dot(T)).normalize();
      const U = _n.crossVectors(T, S).normalize(),
        h = w(t),
        nn = nrm ? nrm(t, U) : U,
        f = flex ? flex(t) : 0,
        p = pts[i];
      if (point && i === n) {
        idx.push([this.v(p, nn, color(t, 0), f)]);
        break;
      }
      if (keel) {
        const N1 = nn
            .clone()
            .addScaledVector(S, keel * 1.2)
            .normalize(),
          N2 = nn
            .clone()
            .addScaledVector(S, -keel * 1.2)
            .normalize(),
          up = nn.clone();
        const l = this.v(
            _a
              .copy(p)
              .addScaledVector(S, -h)
              .addScaledVector(U, h * keel + lift),
            N1,
            color(t, -1),
            f,
          ),
          m = this.v(p, up, color(t, 0), f),
          r = this.v(
            _a
              .copy(p)
              .addScaledVector(S, h)
              .addScaledVector(U, h * keel + lift),
            N2,
            color(t, 1),
            f,
          );
        idx.push([l, m, r]);
      } else {
        const nc = nn.clone();
        idx.push([this.v(_a.copy(p).addScaledVector(S, -h), nc, color(t, -1), f), this.v(_a.copy(p).addScaledVector(S, h), nc, color(t, 1), f)]);
      }
    }
    for (let i = 0; i < idx.length - 1; i++) {
      const A = idx[i],
        B = idx[i + 1];
      for (let k = 0; k < A.length - 1; k++)
        B.length === 1 ? this.I.push(A[k], B[0], A[k + 1]) : this.I.push(A[k], B[k + 1], A[k + 1], A[k], B[k], B[k + 1]);
    }
    return base;
  }

  /** Small round thing: a 20-sided ball, stretched by s, softly lit. */
  ball(c, r, color, { s = [1, 1, 1], flex = 0, q = null } = {}) {
    const b = this.n;
    for (let i = 0; i < ICO.length; i++) {
      const n = _n.copy(ICO[i]);
      if (q) n.applyQuaternion(q);
      _t.copy(ICO[i]);
      _t.set(_t.x * r * s[0], _t.y * r * s[1], _t.z * r * s[2]);
      if (q) _t.applyQuaternion(q);
      _t.add(c);
      const nn = n.clone();
      this.v(_t, nn, typeof color === 'function' ? color(nn, _t) : color, flex);
    }
    for (const f of ICOF) this.I.push(b + f[0], b + f[1], b + f[2]);
    return this;
  }

  /** Copy another grown mesh in, moved by matrix m. flex: extra sway. tone: colour multiplier or fn(c, p). */
  stamp(g, m, { flex = 0, tone } = {}) {
    const b = this.n,
      nm = new THREE.Matrix3().getNormalMatrix(m),
      flip = m.determinant() < 0;
    for (let i = 0; i < g.n; i++) {
      _a.fromArray(g.P, i * 3).applyMatrix4(m);
      _n.fromArray(g.N, i * 3)
        .applyMatrix3(nm)
        .normalize();
      let c = [g.C[i * 3], g.C[i * 3 + 1], g.C[i * 3 + 2]];
      if (tone) c = typeof tone === 'function' ? tone(c, _a) : Array.isArray(tone) ? [c[0] * tone[0], c[1] * tone[1], c[2] * tone[2]] : mul(c, tone);
      this.P.push(_a.x, _a.y, _a.z);
      this.N.push(_n.x, _n.y, _n.z);
      this.C.push(...c);
      this.F.push(g.F[i * 4], g.F[i * 4 + 1] + flex + (this.sway ? this.sway(_a.x, _a.y, _a.z) : 0), g.F[i * 4 + 2], g.F[i * 4 + 3]);
      this.L.push(g.L[i * 2], g.L[i * 2 + 1]);
    }
    for (let i = 0; i < g.I.length; i += 3)
      flip ? this.I.push(b + g.I[i], b + g.I[i + 2], b + g.I[i + 1]) : this.I.push(b + g.I[i], b + g.I[i + 1], b + g.I[i + 2]);
    return this;
  }

  /** Repaint: fn(c, p, n, i) returns a colour or edits c in place. */
  shade(fn) {
    for (let i = 0; i < this.n; i++) {
      let c = [this.C[i * 3], this.C[i * 3 + 1], this.C[i * 3 + 2]];
      c = fn(c, _a.fromArray(this.P, i * 3), _n.fromArray(this.N, i * 3), i) || c;
      this.C[i * 3] = c[0];
      this.C[i * 3 + 1] = c[1];
      this.C[i * 3 + 2] = c[2];
    }
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry(),
      A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    A('position', this.P, 3);
    A('normal', this.N, 3);
    A('color', this.C, 3);
    A('aFx', this.F, 4);
    A('aLeaf', this.L, 2);
    g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const ICO = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  return [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ].map(p => V(...p).normalize());
})();
const ICOF = [
  [0, 11, 5],
  [0, 5, 1],
  [0, 1, 7],
  [0, 7, 10],
  [0, 10, 11],
  [1, 5, 9],
  [5, 11, 4],
  [11, 10, 2],
  [10, 7, 6],
  [7, 1, 8],
  [3, 9, 4],
  [3, 4, 2],
  [3, 2, 6],
  [3, 6, 8],
  [3, 8, 9],
  [4, 9, 5],
  [2, 4, 11],
  [6, 2, 10],
  [8, 6, 7],
  [9, 8, 1],
];

/** Twist-free frames along a polyline. */
export function frames(pts) {
  const n = pts.length - 1,
    T = [],
    N = [],
    B = [];
  for (let i = 0; i <= n; i++)
    T.push(
      V()
        .copy(pts[Math.min(i + 1, n)])
        .sub(pts[Math.max(i - 1, 0)])
        .normalize(),
    );
  const s = Math.abs(T[0].x) > 0.85 ? V(0, 0, 1) : V(1, 0, 0);
  for (let i = 0; i <= n; i++) {
    const p = (i ? N[i - 1] : s).clone();
    p.addScaledVector(T[i], -p.dot(T[i])).normalize();
    N.push(p);
    B.push(V().crossVectors(p, T[i]).normalize());
  }
  return { T, N, B };
}
/** Smooth path through control points, n + 1 samples. */
export const curve = (pts, n) =>
  pts.length < 3
    ? Array.from({ length: n + 1 }, (_, i) => pts[0].clone().lerp(pts[1], i / n))
    : new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);
export const place = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    Array.isArray(s) ? V(...s) : V(s, s, s),
  );
/** Rotation that takes +Y to dir, spun by a, then moved to p. */
export const aim = (p, dir, a = 0, s = 1) => {
  const q = new THREE.Quaternion()
    .setFromUnitVectors(V(0, 1, 0), _t.copy(dir).normalize())
    .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a));
  return new THREE.Matrix4().compose(p, q, Array.isArray(s) ? V(...s) : V(s, s, s));
};

// ---- baked sky light -------------------------------------------------------------------------------------------------
const DIRS = Array.from({ length: 34 }, (_, i) => {
  const y = 1 - ((i + 0.5) / 34) * 2,
    r = Math.sqrt(1 - y * y),
    a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
/** How much open sky each vertex sees, marched through a little density grid of the first mesh, so every detail level agrees.
 *  paint(c, sky 0..1, p, n, leaf) returns the final colour. leafy: how solid leaves are. ground: light bounced back from below. */
export function skylight(meshes, paint, { res = 26, leafy = 0.5, solid = 1.6, ground = 0.4, floor = true } = {}) {
  const src = meshes[0],
    P = src.P,
    lo = V(1e9, 1e9, 1e9),
    hi = V(-1e9, -1e9, -1e9);
  for (let i = 0; i < P.length; i += 3) {
    _a.set(P[i], P[i + 1], P[i + 2]);
    lo.min(_a);
    hi.max(_a);
  }
  const h = Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) / res || 1;
  lo.subScalar(h);
  hi.addScalar(h);
  const nx = Math.ceil((hi.x - lo.x) / h),
    ny = Math.ceil((hi.y - lo.y) / h),
    nz = Math.ceil((hi.z - lo.z) / h),
    D = new Float32Array(nx * ny * nz),
    I = src.I;
  const A = V(),
    B = V(),
    Cc = V(),
    rr = rng(5);
  for (let t = 0; t < I.length; t += 3) {
    A.fromArray(P, I[t] * 3);
    B.fromArray(P, I[t + 1] * 3).sub(A);
    Cc.fromArray(P, I[t + 2] * 3).sub(A);
    const ar = _n.crossVectors(B, Cc).length() / 2 / (h * h),
      k = Math.min(60, Math.ceil(ar * 5)),
      w = (ar / k) * (src.L[I[t] * 2] > 0.2 ? leafy : solid);
    for (let q = 0; q < k; q++) {
      let u = rr(),
        v = rr();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const x = ((A.x + B.x * u + Cc.x * v - lo.x) / h) | 0,
        y = ((A.y + B.y * u + Cc.y * v - lo.y) / h) | 0,
        z = ((A.z + B.z * u + Cc.z * v - lo.z) / h) | 0;
      D[(y * nz + z) * nx + x] += w;
    }
  }
  for (let i = 0; i < D.length; i++) D[i] = Math.exp(-D[i]);
  for (const m of meshes)
    for (let i = 0; i < m.n; i++) {
      const px = m.P[i * 3],
        py = m.P[i * 3 + 1],
        pz = m.P[i * 3 + 2],
        ax = m.N[i * 3],
        ay = m.N[i * 3 + 1],
        az = m.N[i * 3 + 2],
        lf = m.L[i * 2];
      let sum = 0,
        wt = 0;
      for (const d of DIRS) {
        const nd = d[0] * ax + d[1] * ay + d[2] * az,
          w = lf > 0.2 ? 0.35 + 0.65 * Math.max(0, nd) + 0.3 * Math.max(0, d[1]) : Math.max(0, nd);
        if (w < 0.02) continue;
        wt += w;
        let T = 1,
          x = (px + ax * h * 0.9 - lo.x) / h + d[0] * 0.8,
          y = (py + ay * h * 0.9 - lo.y) / h + d[1] * 0.8,
          z = (pz + az * h * 0.9 - lo.z) / h + d[2] * 0.8;
        const gy = -lo.y / h;
        for (let s = 0; s < 40; s++) {
          if (floor && y < gy) {
            T *= ground;
            break;
          }
          if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) {
            if (floor && d[1] < 0) T *= ground;
            break;
          }
          T *= D[((y | 0) * nz + (z | 0)) * nx + (x | 0)];
          if (T < 0.03) break;
          x += d[0];
          y += d[1];
          z += d[2];
        }
        sum += w * T;
      }
      if (lf > 0.2) m.L[i * 2] = Math.max(0.24, lf * sat(0.12 + (sum / wt) * 1.05) ** 1.4);
      const c = paint([m.C[i * 3], m.C[i * 3 + 1], m.C[i * 3 + 2]], sum / wt, _a.set(px, py, pz), _n.set(ax, ay, az), lf, m.F[i * 4]);
      m.C[i * 3] = c[0];
      m.C[i * 3 + 1] = c[1];
      m.C[i * 3 + 2] = c[2];
    }
}

// ---- the leafy material ----------------------------------------------------------------------------------------------
/** Same channels as propMaterial (color + aFx, per-instance tint, snow, wet) plus aLeaf: light glows through leaves, crowns shade softly from
 *  both sides, gusts travel across the land, stems bow to the passing car. fade [near, far]: metres over which small things sink into the ground. */
const mats = new Map();
export function floraMaterial({ fade = null, rough = 0.88, glow = 1, wind = 1 } = {}) {
  const key = [fade, rough, glow, wind].join('|');
  if (mats.has(key)) return mats.get(key);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, side: THREE.DoubleSide });
  m.name = 'flora';
  const U = m.userData;
  U.glow = { value: glow };
  U.wind = { value: wind };
  U.fade = { value: new THREE.Vector2(...(fade || [1e6, 2e6])) };
  patch(m, 'flora-v3', s => {
    s.uniforms.uGlowK = U.glow;
    s.uniforms.uWindK = U.wind;
    s.uniforms.uFade = U.fade;
    s.vertexShader =
      `attribute vec4 aFx;attribute vec2 aLeaf;varying vec4 vFx;varying float vUp;varying float vLf;varying float vPulse;varying vec3 vIn;
      uniform vec4 uWind;uniform vec3 uPlayer;uniform vec2 uFade;uniform float uTime,uWindK;\n` +
      s.vertexShader
        .replace(
          '#include <color_vertex>',
          `vFx=aFx;vLf=aLeaf.x;vColor=vec4(color,1.);
      #ifdef USE_INSTANCING_COLOR
       vColor.rgb*=mix(vec3(1.),instanceColor.rgb,aFx.w);
      #endif`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed=position;vUp=normal.y;
      #ifdef USE_INSTANCING
       mat4 im4=modelMatrix*instanceMatrix;vUp=normalize(mat3(instanceMatrix)*normal).y;
      #else
       mat4 im4=modelMatrix;
      #endif
      vec3 ip=im4[3].xyz;vec3 wp=(im4*vec4(position,1.)).xyz;float ph=dot(ip.xz,vec2(.37,.23));vIn=wp-ip;
      vPulse=1.+.22*sin(uTime*1.9+ph*3.+position.x+position.z);
      float keep=1.-smoothstep(uFade.x,uFade.y,distance(cameraPosition.xz,ip.xz));transformed*=keep;
      if(aFx.y>0.){
       float along=dot(ip.xz,uWind.xy),across=dot(ip.xz,vec2(-uWind.y,uWind.x));
       float gust=.5+.5*sin(along*.05-uTime*1.3+sin(across*.043+uTime*.31)*1.6+sin(along*.017-uTime*.4)*1.2);gust*=gust;
       float lean=(.22+.95*gust+.2*sin(uTime*2.1+ph*2.+position.y*.35)+.1*sin(uTime*3.7+ph*5.))*uWind.z*uWindK;
       vec3 w=vec3(uWind.x,0.,uWind.y)*(lean*aFx.y);w.xz+=vec2(-uWind.y,uWind.x)*(sin(uTime*1.7+ph*4.)*.16*uWind.z*aFx.y*uWindK);
       if(aLeaf.y>0.){float f=uTime*(5.+3.*fract(ph))+dot(wp,vec3(2.3,1.7,2.9));w+=vec3(sin(f),cos(f*1.13),sin(f*.87+1.))*(aLeaf.y*(.3+gust)*uWind.z*uWindK);}
       vec3 away=wp-uPlayer;float near=(1.-smoothstep(.9,3.1,length(away)))*smoothstep(.02,.1,aFx.y);w.xz+=away.xz/max(length(away.xz),.2)*near*min(max(wp.y-ip.y,0.),1.1)*.75;
       w.y-=dot(w.xz,w.xz)*.38/max(wp.y-ip.y,.35);
       transformed+=transpose(mat3(im4))*w/max(dot(im4[0].xyz,im4[0].xyz),1e-4)*keep;
       vColor.rgb*=1.+aLeaf.x*uWind.z*(gust-.3)*.22*min(aFx.y*4.,1.);
      }`,
        );
    s.fragmentShader =
      `varying vec4 vFx;varying float vUp;varying float vLf;varying float vPulse;varying vec3 vIn;uniform float uGlowK,uWet,uSnow;\n` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `diffuseColor.rgb*=max(vColor.rgb,vec3(0.));float sn=uSnow*smoothstep(.35,.8,vUp)*(1.-clamp(vFx.x*2.,0.,1.)),lfy=clamp(vLf*1.5,0.,1.);
       if(sn*lfy>.001){ // on leaves snow lies in patches, and only on the upper face
        float over=smoothstep(-.05,.3,dot(normalize(vViewPosition),normalize(vNormal))),lie=smoothstep(.2,.8,sin(vIn.x*6.1+vIn.y*2.3)*sin(vIn.z*6.7-vIn.y*3.1)*.5+uSnow-.35);sn*=mix(1.,over*lie*.62,lfy);}
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.92,.98),sn);diffuseColor.rgb*=1.-.35*uWet*(1.-vFx.x)*(1.-.5*vLf);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor=mix(roughness,.12,clamp(vFx.z,0.,1.));roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.4),uWet*.7);`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `float faceDirection=gl_FrontFacing?1.:-1.;vec3 normal=normalize(vNormal)*mix(faceDirection,1.,step(.2,vLf));vec3 nonPerturbedNormal=normal;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `vec3 lit=max(vColor.rgb*vFx.x,vec3(0.))*uGlowK*vPulse;float glass=smoothstep(.8,.9,vFx.z)*(1.-sn);
       if(glass>0.){ // ice and crystal: look a little way in along the bent ray, where flat planes catch the light
        vec3 vw=normalize(vViewPosition),nw=inverseTransformDirection(normal,viewMatrix),bent=refract(-inverseTransformDirection(vw,viewMatrix),nw,.72);float rim=pow(max(0.,1.-abs(dot(normal,vw))),3.),cell=0.,seam=0.;
        for(int i=0;i<2;i++){vec3 q=vIn+bent*(.16+.34*float(i)),a=vec3(dot(q,vec3(.81,.33,.48)),dot(q,vec3(-.42,.27,.87)),dot(q,vec3(.55,.42,-.72)))*(3.1-float(i)*1.2)+float(i)*5.7,c=floor(a),e=abs(fract(a)-.5);
         cell+=fract(sin(dot(c,vec3(12.99,78.23,37.72)))*43758.5)*(.62-.24*float(i));seam=max(seam,smoothstep(.475,.5,max(e.x,max(e.y,e.z)))*(.8-.4*float(i)));}
        vec3 body=diffuseColor.rgb,clear=body/max(max(body.r,max(body.g,body.b)),.05);
        #ifdef USE_FOG
         vec3 far=skyGradient(bent);far=mix(vec3(dot(far,vec3(.3,.5,.2))),far,.45);lit+=glass*far*mix(body,clear,.35)*(.25+.75*cell+seam*.5)*(1.-rim)*.8;
        #endif
        lit*=mix(1.,.45+1.15*cell+seam*.9+rim*.8,glass*step(.3,vFx.x));lit+=glass*clear*rim*.12*(.3+max(max(body.r,body.g),body.b));diffuseColor.rgb*=1.-.55*glass;
       }totalEmissiveRadiance+=lit;`,
        )
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>
       {float dull=1.-clamp(vLf,0.,1.)*(1.-clamp(vFx.z,0.,1.))*.85;material.specularColor*=dull;material.specularColorBlended*=dull;material.specularF90*=dull;}`,
        )
        .replace(
          '#include <lights_physical_pars_fragment>',
          `#include <lights_physical_pars_fragment>
       void RE_Direct_Flora(const in IncidentLight L,const in vec3 gp,const in vec3 n,const in vec3 v,const in vec3 cn,const in PhysicalMaterial m,inout ReflectedLight r){
        RE_Direct_Physical(L,gp,n,v,cn,m,r);float lf=clamp(vLf,0.,1.);if(lf<.01)return;
        vec3 raw=L.color;
        #if NUM_SUN_LIGHTS > 0
         raw=sunLights[0].color;
        #elif NUM_DIR_LIGHTS > 0
         raw=directionalLights[0].color;
        #endif
        float ndl=dot(n,L.direction),wrap=max(0.,ndl*.62+.38);wrap=max(0.,wrap*wrap-max(ndl,0.)*.55);
        float thru=saturate(-dot(v,L.direction));thru=.1+.9*thru*thru*thru;
        vec3 c=m.diffuseContribution,g=c*sqrt(c/max(max(c.r,c.g),max(c.b,.001)))*1.5;
        r.directDiffuse+=RECIPROCAL_PI*lf*(L.color*c*wrap*.8+(L.color*.75+raw*.25)*g*thru*1.15);}
       #undef RE_Direct
       #define RE_Direct RE_Direct_Flora`,
        );
  });
  mats.set(key, m);
  return m;
}

/** A cheaper level has fewer dark gaps and thin edges, so it would flash lighter or darker as it swaps in. name: [mid, far] colour gain, measured with __match() on the test page. */
const MATCH = {
  acacia: [1, 0.34],
  baobab: [1, 0.77],
  feverTree: [1.1, 0.4],
  jacaranda: [1.03, 0.6],
  nandiFlame: [1.02, 0.78],
  whistlingThorn: [0.98, 0.49],
  euphorbia: [1, 0.88],
  deadTree: [1.03, 1.09],
  scorchedAcacia: [1.55, 0.77],
  charredStump: [0.67, 0.56],
  casuarina: [0.98, 0.7],
  bougainvillea: [1, 0.93],
  frangipani: [0.88, 0.87],
  coconutPalm: [1.03, 1.2],
  cityPalm: [1, 1.17],
  doumPalm: [1.09, 0.87],
  bananaPlant: [0.97, 0.94],
  graniteBoulder: [1.02, 1.05],
  kopje: [1.04, 0.98],
  termiteMound: [0.93, 0.91],
  lakeRock: [1.13, 1.51],
  sulphurRock: [1.38, 1.33],
  emberRock: [0.36, 0.54],
  snowyBoulder: [1.17, 1.08],
  iceShards: [1.02, 1.56],
  crystalCluster: [1.09, 2],
  scree: [1.16, 1.22],
  cairn: [1.13, 0.4],
  basaltColumns: [1.11, 1.59],
  shells: [1.58],
  driftwood: [0.92],
  dryGrass: [1.02, 1.06],
  beachGrass: [1.04, 1.22],
  wetGrass: [1.08, 0.84],
  tussock: [1, 0.87],
  reeds: [0.93, 0.79],
  papyrus: [0.8, 0.62],
  lilyPads: [0.79, 1.42],
  sansevieria: [1.03, 1.47],
  aloe: [0.69, 1.08],
  planter: [0.96, 1.66],
  petals: [1.04, 1.01],
  giantGroundsel: [1.03, 0.85],
  giantLobelia: [1.08, 2.2],
  starFlowers: [2.2, 0.25],
  lightReeds: [1.03, 0.25],
};
/** Wrap finished meshes as a plantable prop. to: how far each level is used. trunk: radius of what a car would hit (0 = nothing). */
export function finish(name, meshes, to, { material = floraMaterial(), trunk = 0, height, radius, ...more } = {}) {
  meshes.forEach((m, i) => {
    const k = MATCH[name]?.[i - 1] ?? 1;
    if (k === 1) return;
    const leafy = m.L.some((v, j) => !(j & 1) && v > 0.2);
    for (let j = 0; j < m.n; j++) if (m.F[j * 4] < 0.3 && (!leafy || m.L[j * 2] > 0.2)) for (let q = j * 3; q < j * 3 + 3; q++) m.C[q] *= k;
  });
  const lods = meshes.map((m, i) => ({ geometry: m.isBufferGeometry ? m : m.geometry(), to: to[i], material }));
  const b = lods[0].geometry.boundingBox;
  return { name, lods, height: height ?? b.max.y, radius: radius ?? Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z), trunk, material, ...more };
}
export { lerp, sat, smooth, clamp, TAU };
