// Bibi Nuru's workshop, for the garage screen and the scenes that happen there. Open towards +Z, the sea through the back door, morning sun from the front right.
// All lamplight, bounced light and contact shade is worked out once and painted into the vertices (bake), so the room costs no lights at run time.
import * as THREE from 'three';
import { PaintKit, structMaterial, solid, place, uvOf, aspectOf, PAINT } from './signs.js';
import { bar, mix, crate, basket } from './structures_coast.js';
import { figure, seated, onHead, handAt, SKIN } from './people.js';
import { dhow } from './vehicles_boats.js';
import { rng, lerp, clamp, smooth, TAU } from '../../core/math.js';
import { GLSL_NOISE } from '../../render/shared.js';
import { quality } from '../../core/quality.js';
const { chalk, yolk, red, teal, coral } = PAINT,
  WARM = '#ffcf8a',
  WOOD = ['#8a5f3a', '#7a5232', '#96683f', '#84583a'],
  STEEL = '#9aa1a8',
  IRON = '#3d4047',
  RUBBER = '#25242a',
  LIME = '#e4d2ab',
  DADO = '#3b7f7b';
const SUN = new THREE.Vector3(0.62, 0.42, 0.66).normalize(),
  BACK = -4.4,
  LEFT = -5.6,
  RIGHT = 5.4,
  DOOR = [2.3, 4.1, 2.5],
  roofY = z => 3.62 + (z - BACK) * 0.105;

// ---------------------------------------------------------------- light, baked
/** kits: PaintKits drawn in room space. lamps: [x, y, z, power, colour]. Rays are walked through a coarse grid of filled cells. */
function bake(kits, lamps, { lo = [-6.2, -0.35, -5.2], hi = [6.6, 4.9, 3.6], cell = 0.13, level = 0.6 } = {}) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell),
    ny = Math.ceil((hi[1] - lo[1]) / cell),
    nz = Math.ceil((hi[2] - lo[2]) / cell),
    grid = new Uint8Array(nx * ny * nz),
    at = (x, y, z) => {
      const i = ((x - lo[0]) / cell) | 0,
        j = ((y - lo[1]) / cell) | 0,
        k = ((z - lo[2]) / cell) | 0;
      return x < lo[0] || y < lo[1] || z < lo[2] || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i;
    };
  for (const k of kits)
    for (let t = 0; t < k.P.length; t += 9) {
      if (k.F[(t / 3) * 4] > 0.5) continue;
      const P = k.P,
        ax = P[t],
        ay = P[t + 1],
        az = P[t + 2],
        bx = P[t + 3] - ax,
        by = P[t + 4] - ay,
        bz = P[t + 5] - az,
        cx = P[t + 6] - ax,
        cy = P[t + 7] - ay,
        cz = P[t + 8] - az,
        n = Math.max(1, Math.ceil(Math.max(Math.hypot(bx, by, bz), Math.hypot(cx, cy, cz), Math.hypot(cx - bx, cy - by, cz - bz)) / (cell * 0.8)));
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const u = i / n,
            v = j / n,
            q = at(ax + bx * u + cx * v, ay + by * u + cy * v, az + bz * u + cz * v);
          if (q >= 0) grid[q] = 1;
        }
    }
  const N = quality.tier === 'low' ? 9 : 16,
    dirs = Array.from({ length: N }, (_, i) => {
      const z = Math.sqrt(1 - (i + 0.5) / N),
        r = Math.sqrt(1 - z * z),
        a = i * 2.39996;
      return [r * Math.cos(a), r * Math.sin(a), z];
    }),
    steps = [];
  for (let d = cell * 1.5; d < 5.5; d += cell * (0.9 + d * 0.55)) steps.push(d);
  const L = lamps.map(([x, y, z, p, c]) => {
      const q = new THREE.Color(c || WARM);
      return [x, y, z, p * q.r, p * q.g, p * q.b];
    }),
    T = new THREE.Vector3(),
    B = new THREE.Vector3(),
    M = new THREE.Vector3(),
    seen = new Map();
  for (const k of kits)
    for (let i = 0; i < k.P.length / 3; i++) {
      const g = k.F[i * 4];
      if (g > 0.5 || g <= -0.99) continue;
      const x = k.P[i * 3],
        y = k.P[i * 3 + 1],
        z = k.P[i * 3 + 2],
        a = k.N[i * 3],
        b = k.N[i * 3 + 1],
        c = k.N[i * 3 + 2],
        key =
          ((((x * 60) | 0) * 73856093) ^ (((y * 60) | 0) * 19349663) ^ (((z * 60) | 0) * 83492791)) * 1000 +
          (((a * 4 + 5) | 0) * 100 + ((b * 4 + 5) | 0) * 10 + ((c * 4 + 5) | 0));
      let e = seen.get(key);
      if (!e) {
        M.set(a, b, c);
        T.set(Math.abs(b) > 0.9 ? 1 : 0, Math.abs(b) > 0.9 ? 0 : 1, 0)
          .cross(M)
          .normalize();
        B.crossVectors(M, T);
        const ox = x + a * cell * 0.8,
          oy = y + b * cell * 0.8,
          oz = z + c * cell * 0.8;
        let open = 0;
        for (const [p, q, r] of dirs) {
          const dx = T.x * p + B.x * q + a * r,
            dy = T.y * p + B.y * q + b * r,
            dz = T.z * p + B.z * q + c * r;
          let v = 1;
          for (const d of steps) {
            const h = at(ox + dx * d, oy + dy * d, oz + dz * d);
            if (h < 0) break;
            if (grid[h]) {
              v = lerp(0.08, 0.52, smooth(0.05, 2.6, d));
              break;
            }
          }
          open += v;
        }
        let R = 0,
          G2 = 0,
          Bl = 0;
        for (const [lx, ly, lz, r, gr, bl] of L) {
          const dx = lx - ox,
            dy = ly - oy,
            dz = lz - oz,
            d = Math.hypot(dx, dy, dz) || 0.01,
            f = (dx * a + dy * b + dz * c) / d;
          if (f < -0.15) continue;
          let w = (f + 0.15) / 1.15 / (d * d + 0.1);
          if (w * (r + gr) < 0.012) continue;
          const m = Math.min(18, Math.ceil(d / (cell * 1.4)));
          let hit = 0;
          for (let s = 1; s < m - 1; s++) {
            const h = at(ox + (dx * s) / m, oy + (dy * s) / m, oz + (dz * s) / m);
            if (h >= 0 && grid[h] && ++hit > 1) break;
          }
          if (hit > 1) continue;
          if (hit) w *= 0.5;
          R += w * r;
          G2 += w * gr;
          Bl += w * bl;
        }
        e = [open / N, R, G2, Bl];
        seen.set(key, e);
      }
      const [ao, r, gr, bl] = e,
        m = Math.min(0.96, Math.max(r, gr, bl)),
        s = m / Math.max(r, gr, bl, 1e-6),
        q = level + m;
      k.C[i * 3] *= (level * ao * 0.94 + r * s) / q;
      k.C[i * 3 + 1] *= (level * ao * 0.99 + gr * s) / q;
      k.C[i * 3 + 2] *= (level * ao * 1.1 + bl * s) / q;
      k.F[i * 4] = Math.max(g, 0) + m;
    }
}
// ---------------------------------------------------------------- drawing
/** A flat surface cut into small squares, so that shade can lie softly on it. a: corner; u, v: its edges. tone(s, t) -> name in paints; holes: [s0, t0, s1, t1] in metres. */
function sheet(k, a, u, v, paints, { step = 0.32, tone = () => 'a', holes = [], cs = [], ct = [] } = {}) {
  const LU = Math.hypot(...u),
    LV = Math.hypot(...v),
    cuts = (L, extra) => {
      const c = [0, L, ...extra.filter(q => q > 0.01 && q < L - 0.01)].sort((x, y) => x - y),
        o = [0];
      for (let i = 1; i < c.length; i++) {
        const n = Math.max(1, Math.round((c[i] - c[i - 1]) / step));
        for (let j = 1; j <= n; j++) o.push(lerp(c[i - 1], c[i], j / n));
      }
      return o;
    },
    S = cuts(LU, [...cs, ...holes.flatMap(h => [h[0], h[2]])]),
    Q = cuts(LV, [...ct, ...holes.flatMap(h => [h[1], h[3]])]),
    at = (s, t) => [0, 1, 2].map(i => a[i] + (u[i] * s) / LU + (v[i] * t) / LV),
    by = {};
  for (let i = 1; i < S.length; i++)
    for (let j = 1; j < Q.length; j++) {
      const s = (S[i] + S[i - 1]) / 2,
        t = (Q[j] + Q[j - 1]) / 2;
      if (holes.some(h => s > h[0] && s < h[2] && t > h[1] && t < h[3])) continue;
      const A = at(S[i - 1], Q[j - 1]),
        B = at(S[i], Q[j - 1]),
        C = at(S[i], Q[j]),
        D = at(S[i - 1], Q[j]);
      (by[tone(s, t)] ||= []).push(...A, ...B, ...C, ...A, ...C, ...D);
    }
  for (const n in by) {
    const [c, o] = paints[n];
    k.paint(c, o).raw(by[n], { crease: 1 });
  }
  return k;
}
/** Smooth surface from a print: f(s, t) -> [x, y, z]; t runs from the bottom of the print to its top. */
function drape(k, name, nu, nv, f, o = {}) {
  const [u0, v0, u1, v1] = uvOf(name),
    P = [],
    U = [],
    ix = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      P.push(...f(i / nu, j / nv));
      U.push(lerp(u0, u1, i / nu), lerp(v0, v1, j / nv));
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        b = a + nu + 1;
      ix.push(a, a + 1, b + 1, a, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  k.paint(o.color || '#fff', { gloss: o.gloss || 0 });
  k.emit(
    g.toNonIndexed(),
    {},
    ix.flatMap(i => [U[i * 2], U[i * 2 + 1]]),
  );
  return k;
}
/** Tyre on its rim, flat face to +Z, centre at the origin. */
function wheel(k, m, { r = 0.33, w = 0.2, rim = '#c9ccd2', worn = false, bare = false, plain = false } = {}) {
  const h = w / 2;
  if (plain) {
    k.paint(worn ? '#34323a' : RUBBER, { gloss: 0.1 }).lathe(
      [
        [r * 0.6, -h * 0.5],
        [r * 0.66, -h],
        [r * 0.9, -h],
        [r, -h * 0.6],
        [r, h * 0.6],
        [r * 0.9, h],
        [r * 0.66, h],
        [r * 0.6, h * 0.5],
      ],
      { rx: Math.PI / 2, seg: 14 },
    );
    return k;
  }
  k.paint(worn ? '#34323a' : RUBBER, { gloss: 0.1 }).lathe(
    [
      [r * 0.62, -h],
      [r * 0.9, -h],
      [r, -h * 0.62],
      [r, -h * 0.3],
      [r * 0.975, -h * 0.26],
      [r * 0.975, -h * 0.1],
      [r, -h * 0.06],
      [r, h * 0.3],
      [r * 0.975, h * 0.34],
      [r * 0.975, h * 0.5],
      [r, h * 0.54],
      [r, h * 0.62],
      [r * 0.9, h],
      [r * 0.62, h],
    ],
    { rx: Math.PI / 2, seg: 22 },
  );
  if (bare) {
    k.paint('#121116').lathe(
      [
        [r * 0.62, h],
        [r * 0.5, h * 0.5],
        [r * 0.5, -h * 0.5],
        [r * 0.62, -h],
      ],
      { rx: Math.PI / 2, seg: 16 },
    );
    return k;
  }
  m.paint(rim, { gloss: 0.5 }).lathe(
    [
      [0, h * 0.5],
      [r * 0.16, h * 0.52],
      [r * 0.2, h * 0.2],
      [r * 0.46, h * 0.1],
      [r * 0.56, h * 0.8],
      [r * 0.635, h * 0.98],
      [r * 0.64, h * 0.8],
    ],
    { rx: Math.PI / 2, seg: 18 },
  );
  m.paint('#1a1a20');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    m.cyl(r * 0.055, r * 0.055, 0.012, { x: Math.cos(a) * r * 0.36, y: Math.sin(a) * r * 0.36, z: h * 0.16, rx: Math.PI / 2, seg: 6 });
  }
  return k;
}
const SPANNER = [
  [-13, 50],
  [-6, 51],
  [-6.5, 39],
  [6.5, 39],
  [6, 51],
  [13, 50],
  [15.5, 40],
  [9, 30],
  [4.6, 23],
  [4, -27],
  [9, -32],
  [12, -41],
  [9, -50],
  [0, -54],
  [-9, -50],
  [-12, -41],
  [-9, -32],
  [-4, -27],
  [-4.6, 23],
  [-9, 30],
  [-15.5, 40],
];
const tin = (k, x, y, z, s, c, r) => {
  k.paint('#c4c8cc', { gloss: 0.6 }).cyl(0.085 * s, 0.085 * s, 0.2 * s, { x, y, z, seg: 12 });
  k.paint(c, { gloss: 0.2 }).cyl(0.0865 * s, 0.0865 * s, 0.115 * s, { x, y: y + 0.035 * s, z, seg: 12, open: true });
  k.paint(mix(c, '#ffffff', 0.1), { gloss: 0.5 }).cyl(0.07 * s, 0.07 * s, 0.006, { x, y: y + 0.198 * s, z, seg: 10 });
  if (r && r.chance(0.6))
    k.paint(c, { gloss: 0.5 }).box(0.02 * s, 0.09 * s, 0.008, { x: x + r.range(-0.04, 0.04) * s, y: y + 0.11 * s, z: z + 0.084 * s });
};
const plank = (k, x, y, z, w, h, d, r, o = {}) => {
  const c = new THREE.Color(o.color || r.pick(WOOD)).multiplyScalar(r.range(0.88, 1.1));
  k.paint(c, { gloss: o.gloss ?? 0.08 }).block(w, h, d, { b: Math.min(0.012, h * 0.3), x, y, z, ry: o.ry || 0, rx: o.rx || 0, rz: o.rz || 0 });
};
const jerry = (k, x, z, c, ry) =>
  k.group({ x, z, ry }, () => {
    k.paint(c, { gloss: 0.3 }).block(0.34, 0.44, 0.17, { b: 0.035 });
    k.paint(mix(c, '#000000', 0.25), { gloss: 0.3 })
      .block(0.2, 0.05, 0.05, { b: 0.015, y: 0.47 })
      .cyl(0.032, 0.032, 0.07, { x: 0.12, y: 0.43, seg: 8 });
    for (const s of [-1, 1])
      k.quad([-0.12, 0.08, 0.0862 * s], [0.12, 0.36, 0.0862 * s], [0.1, 0.37, 0.0862 * s], [-0.14, 0.09, 0.0862 * s], { two: true }).quad(
        [0.12, 0.08, 0.0862 * s],
        [0.14, 0.09, 0.0862 * s],
        [-0.1, 0.37, 0.0862 * s],
        [-0.12, 0.36, 0.0862 * s],
        { two: true },
      );
  });

/** The room itself. */
function shell(k, r) {
  const W = RIGHT - LEFT,
    H = 3.62,
    d0 = DOOR[0] - LEFT,
    d1 = DOOR[1] - LEFT,
    wall = { up: [LIME, { gloss: -0.52 }], line: ['#a5432b', { gloss: -0.5 }], low: [DADO, { gloss: -0.52 }], trim: ['#2c5f5d', { gloss: -0.5 }] },
    tone = (s, t) => (t < 0.14 ? 'trim' : t < 1.12 ? 'low' : t < 1.18 ? 'line' : 'up'),
    ct = [0.14, 1.12, 1.18];
  sheet(k, [LEFT, 0, BACK], [W, 0, 0], [0, H, 0], wall, { tone, ct, holes: [[d0, -0.1, d1, DOOR[2]]] });
  sheet(k, [LEFT, 0, 3.0], [0, 0, BACK - 3.0], [0, H + 0.75, 0], wall, { tone, ct, step: 0.4, holes: [[2.5, 1.35, 3.9, 2.5]] });
  sheet(k, [RIGHT, 0, BACK], [0, 0, 1.0 - BACK], [0, H + 0.5, 0], wall, { tone, ct, step: 0.4, holes: [[2.5, -0.1, 4.1, 2.5]] });
  k.paint('#b7a27c', { gloss: -0.5 }).box(0.32, H + 0.6, 0.3, { x: RIGHT + 0.16, y: 0, z: 0.86 });
  k.paint('#a99570');
  for (const [a, b, y, h] of [
    [LEFT - 0.3, DOOR[0], 0, H],
    [DOOR[1], RIGHT + 0.3, 0, H],
    [DOOR[0], DOOR[1], DOOR[2], H - DOOR[2]],
  ])
    k.box(b - a, h, 0.1, { x: (a + b) / 2, y, z: BACK - 0.34 }); // outside face
  // the window in the left wall: a timber frame and two louvred shutters folded back
  k.group({ x: LEFT, y: 1.35, z: -0.2, ry: Math.PI / 2 }, () => {
    k.paint('#6b3f22', { gloss: 0.15 });
    for (const s of [-1, 1]) k.box(0.09, 1.27, 0.16, { x: s * 0.74, y: -0.06, z: 0.02 });
    k.box(1.66, 0.09, 0.2, { y: -0.09, z: 0.04 }).box(1.57, 0.09, 0.16, { y: 1.13, z: 0.02 }).box(0.04, 1.15, 0.05, { y: 0 });
    for (const s of [-1, 1])
      k.group({ x: s * 0.79, z: 0.06, ry: s * 0.16 }, () => {
        k.print('louvre', 0.68, 1.2, { x: s * 0.36, y: 0.57, z: 0.025, color: '#7fb0a4' });
        k.paint('#5f8d83').box(0.7, 1.22, 0.035, { x: s * 0.36, y: -0.04 });
      });
  });
  return k;
}
function floor(k, r) {
  const tones = {
      a: ['#93857a', { gloss: 0.12 }],
      b: ['#9a8c79', { gloss: 0.12 }],
      c: ['#8d8076', { gloss: 0.12 }],
      d: ['#a29280', { gloss: 0.12 }],
    },
    id = (s, t) => 'abcd'[(Math.floor(s / 1.85) * 3 + Math.floor(t / 1.85) * 5) % 4];
  const cs = [],
    ct = [];
  for (let i = 1; i < 8; i++) {
    cs.push(i * 1.85);
    ct.push(i * 1.85);
  }
  sheet(k, [LEFT, 0, 3.3], [RIGHT - LEFT + 0.9, 0, 0], [0, 0, BACK - 3.3 - 0.3], tones, { tone: id, step: 0.3, cs, ct });
  k.paint('#4a4138');
  for (let i = 1; i < 7; i++)
    k.quad(
      [LEFT + i * 1.85 - 0.008, 0.004, 3.3],
      [LEFT + i * 1.85 + 0.008, 0.004, 3.3],
      [LEFT + i * 1.85 + 0.008, 0.004, BACK],
      [LEFT + i * 1.85 - 0.008, 0.004, BACK],
    );
  for (let i = 1; i < 5; i++)
    k.quad(
      [LEFT, 0.004, 3.3 - i * 1.85 + 0.008],
      [RIGHT + 0.9, 0.004, 3.3 - i * 1.85 + 0.008],
      [RIGHT + 0.9, 0.004, 3.3 - i * 1.85 - 0.008],
      [LEFT, 0.004, 3.3 - i * 1.85 - 0.008],
    );
  for (const [x, z, s] of [
    [-3.3, -1.55, 0.5],
    [-2.2, 0.9, 0.34],
    [3.3, 1.5, 0.4],
    [1.2, -3.3, 0.3],
    [-3.9, 1.6, 0.26],
    [2.9, -2.9, 0.24],
  ]) {
    const n = 26,
      q = (i, f, y) => {
        const a = (i / n) * TAU,
          w = s * f * (1 + 0.2 * Math.sin(a * 2 + x * 3) + 0.13 * Math.sin(a * 3 + z * 5) + 0.06 * Math.sin(a * 5));
        return [x + Math.cos(a) * w * 1.25, y, z + Math.sin(a) * w];
      },
      p = [],
      e = [];
    for (let i = 0; i < n; i++) {
      p.push(x, 0.006, z, ...q(i + 1, 0.8, 0.006), ...q(i, 0.8, 0.006));
      e.push(...q(i, 0.8, 0.006), ...q(i + 1, 0.8, 0.006), ...q(i + 1, 1, 0.004), ...q(i, 0.8, 0.006), ...q(i + 1, 1, 0.004), ...q(i, 1, 0.004));
    }
    k.paint('#4a4039', { gloss: 0.5 }).raw(p, { crease: 1 });
    k.paint('#6d6157', { gloss: 0.3 }).raw(e, { crease: 1 });
  }
  k.paint('#b9a37c', { gloss: -0.4 });
  k.geo(new THREE.PlaneGeometry(40, 22, 20, 11), {
    rx: -Math.PI / 2,
    x: 0,
    y: -0.06,
    z: 14.2,
    shade: (x, y, z, c) =>
      c.multiplyScalar(0.9 + 0.14 * Math.sin(x * 1.7 + z * 0.6) * Math.sin(z * 1.3) - 0.12 * smooth(1.1, 0.7, Math.abs(Math.abs(x - 0.3) - 0.8))),
  });
  return k;
}
function roof(k, r) {
  const x0 = LEFT - 0.5,
    x1 = RIGHT + 1.0,
    z0 = BACK - 0.6,
    z1 = 2.95,
    n = 9,
    m = 7;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = lerp(x0, x1, i / n),
        b = lerp(x0, x1, (i + 1) / n),
        c = lerp(z0, z1, j / m),
        d = lerp(z0, z1, (j + 1) / m),
        t = r.range(0.82, 1.06),
        col = '#' + new THREE.Color('#b08f5f').multiplyScalar(t).getHexString();
      k.panel('thatch', [a, roofY(c) + 0.2, c], [b, roofY(c) + 0.2, c], [b, roofY(d) + 0.2, d], [a, roofY(d) + 0.2, d], {
        color: col,
        crop: [(i % 3) * 0.16, 0.03, (i % 3) * 0.16 + 0.5, 0.5],
      });
    }
  k.paint('#8d754c').raw(
    [
      x0,
      roofY(z0) + 0.42,
      z0,
      x1,
      roofY(z1) + 0.42,
      z1,
      x1,
      roofY(z0) + 0.42,
      z0,
      x0,
      roofY(z0) + 0.42,
      z0,
      x0,
      roofY(z1) + 0.42,
      z1,
      x1,
      roofY(z1) + 0.42,
      z1,
    ],
    { crease: 1 },
  );
  k.box(x1 - x0, 0.26, 0.1, { x: (x0 + x1) / 2, y: roofY(z1) + 0.17, z: z1 });
  for (let i = 0; i <= 11; i++) {
    const x = lerp(x0 + 0.2, x1 - 0.2, i / 11);
    k.paint(r.pick(['#6e4c2e', '#7d5836', '#644427']), { gloss: -0.2 });
    k.tube(
      [
        [x, roofY(z0) + 0.12, z0],
        [x + r.range(-0.05, 0.05), roofY(-1) + 0.12 + r.range(-0.02, 0.02), -1],
        [x, roofY(z1) + 0.12, z1],
      ],
      0.055,
      { sides: 6, seg: 3, cap: false },
    );
  }
  k.paint('#7a5a36', { gloss: -0.2 });
  for (let j = 0; j < 9; j++) {
    const z = lerp(z0 + 0.2, z1, j / 9);
    bar(k, [x0, roofY(z) + 0.185, z], [x1, roofY(z) + 0.185, z], 0.024, 4);
  }
  for (const x of [-5.1, -2.2, 1.12, 4.45]) {
    k.paint('#5a3d25', { gloss: -0.1 }).block(0.17, 0.2, z1 - BACK, { b: 0.025, x, y: roofY(BACK) - 0.16, z: (z1 + BACK) / 2, rx: -0.105 });
  }
  k.paint('#6a4a2c', { gloss: -0.1 }).block(W2, 0.18, 0.16, { b: 0.025, x: (LEFT + RIGHT) / 2, y: 3.52, z: -2.55 });
  k.paint('#6b4c30', { gloss: -0.2 });
  for (const [x, z] of [
    [LEFT + 0.05, 2.75],
    [RIGHT + 0.85, 2.85],
  ])
    k.cyl(0.075, 0.09, 4.4, { x, z, seg: 9 });
  return k;
}
const W2 = RIGHT - LEFT;
function doorway(k, m, r) {
  const [a, b, h] = DOOR,
    z = BACK,
    T = 0.16;
  for (const x of [a - T / 2 + 0.02, b + T / 2 - 0.02])
    k.paint('#6b3f22', { gloss: 0.15 }).block(T, h + 0.02, 0.3, { b: 0.02, x, y: 0, z: z - 0.06 });
  k.block(b - a + T * 2 + 0.1, 0.2, 0.34, { b: 0.03, x: (a + b) / 2, y: h - 0.02, z: z - 0.05 });
  k.print('carved', b - a + 0.1, 0.34, { x: (a + b) / 2, y: h + 0.36, z: z + 0.03, color: '#e8b98a' });
  k.paint('#6b3f22', { gloss: 0.15 }).block(b - a + T * 2 + 0.2, 0.06, 0.16, { b: 0.015, x: (a + b) / 2, y: h + 0.53, z: z + 0.04 });
  k.paint('#8a8074').box(b - a + 0.1, 0.07, 0.5, { x: (a + b) / 2, y: 0, z: z - 0.1 });
  for (const s of [0, 1]) k.paint(LIME, { gloss: -0.5 }).box(0.02, h, 0.34, { x: s ? b - 0.0 : a, y: 0, z: z - 0.2 }); // the thickness of the wall
  k.group({ x: b + 0.2, y: 0.03, z: z + 0.12, ry: -0.1 }, () => {
    k.paint('#5d3820', { gloss: 0.1 }).box(0.92, h - 0.08, 0.05, { x: 0.46, z: 0 });
    k.print('door', 0.88, h - 0.12, { x: 0.46, y: h / 2 - 0.01, z: 0.028, crop: [0, 0, 0.5, 1] });
  });
  return k; // one carved leaf, folded back against the wall
}
/** The bench along the back wall, with the board of tools above it. */
function bench(k, m, r) {
  const x0 = -2.25,
    x1 = 0.95,
    L = x1 - x0,
    cx = (x0 + x1) / 2,
    z = BACK + 0.4,
    D = 0.72;
  for (let i = 0; i < 4; i++) plank(k, cx + r.range(-0.02, 0.02), 0.86, z - D / 2 + ((i + 0.5) * D) / 4, L, 0.055, D / 4 - 0.006, r, { gloss: 0.16 });
  plank(k, cx, 0.72, z + D / 2 - 0.06, L - 0.1, 0.13, 0.03, r, { color: '#6a4528' });
  for (const x of [x0 + 0.12, cx, x1 - 0.12])
    for (const s of [-1, 1]) plank(k, x, 0, z + s * (D / 2 - 0.09), 0.09, 0.86, 0.09, r, { color: '#6a4528' });
  for (let i = 0; i < 3; i++) plank(k, cx, 0.2, z - 0.22 + i * 0.22, L - 0.2, 0.03, 0.2, r, { color: '#7a5536' });
  // under the bench: boxes, tins, a drum of rags
  crate(k, x0 + 0.55, 0.23, z + 0.02, 0.46, r, '#a98757');
  crate(k, x0 + 1.12, 0.23, z - 0.02, 0.42, r, '#3f7d86');
  for (let i = 0; i < 4; i++) tin(k, 0.1 + i * 0.2, 0.23, z + 0.12 - (i % 2) * 0.16, 1.2, [red, yolk, '#2f6fb8', '#3f8f4a'][i], r);
  basket(k, x0 + 1.75, 0.23, z + 0.05, '#c96a4a', r, { rad: 0.25, n: 7 });
  // vice
  k.group({ x: x1 - 0.35, y: 0.915, z: z + 0.2 }, () => {
    k.paint('#2f5f8f', { gloss: 0.35 })
      .block(0.2, 0.05, 0.2, { b: 0.012 })
      .block(0.13, 0.12, 0.13, { b: 0.02, y: 0.04 })
      .block(0.2, 0.07, 0.07, { b: 0.012, y: 0.14, z: -0.03 })
      .block(0.2, 0.07, 0.06, { b: 0.012, y: 0.14, z: 0.11 });
    m.paint(STEEL, { gloss: 0.6 });
    m.cyl(0.014, 0.014, 0.26, { x: 0, y: 0.16, z: 0.25, rx: Math.PI / 2, seg: 6 });
    m.cyl(0.008, 0.008, 0.26, { x: 0, y: 0.11, z: 0.3, seg: 5 });
    m.box(0.19, 0.03, 0.012, { y: 0.2, z: 0.008 }).box(0.19, 0.03, 0.012, { y: 0.2, z: 0.076 });
  });
  // the radio, tuned to Kasi FM
  k.group({ x: -1.72, y: 0.915, z: z - 0.1, ry: 0.22 }, () => {
    k.paint('#7a2a1e', { gloss: 0.4 }).block(0.5, 0.26, 0.15, { b: 0.03 });
    k.print('ws:radio', 0.46, 0.23, { y: 0.13, z: 0.077 });
    k.print('ws:radio', 0.46 * 0.59, 0.23 * 0.18, { x: -0.0865, y: 0.0475, z: 0.0785, crop: [0.055, 0.2, 0.64, 0.375], glow: 1.6 });
    m.paint('#d8dde2', { gloss: 0.8 });
    bar(m, [0.2, 0.26, -0.03], [0.44, 0.78, -0.08], 0.006, 4);
    m.tube(
      [
        [-0.2, 0.25, 0],
        [-0.18, 0.33, 0],
        [0.18, 0.33, 0],
        [0.2, 0.25, 0],
      ],
      0.011,
      { sides: 5, seg: 8 },
    );
  });
  // flask, mugs, oil can, a rag, plugs, a carburettor in pieces
  k.paint('#c8301f', { gloss: 0.45 }).lathe(
    [
      [0.055, 0],
      [0.062, 0.02],
      [0.062, 0.22],
      [0.045, 0.25],
    ],
    { x: -1.18, y: 0.915, z: z - 0.16, seg: 14 },
  );
  k.paint('#ffd27a', { gloss: 0.4 }).cyl(0.0632, 0.0632, 0.05, { x: -1.18, y: 1.0, z: z - 0.16, seg: 14, open: true });
  m.paint('#d8dde2', { gloss: 0.7 }).lathe(
    [
      [0.05, 0],
      [0.046, 0.07],
      [0.0, 0.075],
    ],
    { x: -1.18, y: 1.16, z: z - 0.16, seg: 12 },
  );
  for (const [x, q, c] of [
    [-0.98, 0.02, '#2f6fb8'],
    [-0.86, -0.1, '#3f8f4a'],
  ]) {
    k.paint('#f4f0e6', { gloss: 0.5 }).lathe(
      [
        [0, 0.006],
        [0.036, 0],
        [0.04, 0.085],
        [0.036, 0.085],
        [0.033, 0.02],
        [0, 0.02],
      ],
      { x, y: 0.915, z: z + q, seg: 12 },
    );
    k.paint(c, { gloss: 0.5 })
      .torus(0.039, 0.005, { x, y: 1.0, z: z + q, rx: Math.PI / 2, sides: 4, seg: 14 })
      .torus(0.024, 0.006, { x: x + 0.045, y: 0.96, z: z + q, sides: 4, seg: 8 });
  }
  m.paint('#b0793a', { gloss: 0.6 }).lathe(
    [
      [0.065, 0],
      [0.065, 0.09],
      [0.02, 0.14],
      [0.012, 0.15],
    ],
    { x: -0.52, y: 0.915, z: z - 0.08, seg: 14 },
  );
  m.tube(
    [
      [-0.52, 1.05, z - 0.08],
      [-0.45, 1.16, z - 0.05],
      [-0.33, 1.2, z - 0.02],
    ],
    [0.011, 0.005],
    { sides: 5, seg: 5 },
  );
  drape(k, 'kanga:coral', 8, 5, (s, t) => [
    -0.18 + s * 0.42 + 0.03 * Math.sin(t * 5),
    0.922 + 0.02 * Math.abs(Math.sin(s * 7 + t * 4)),
    z + 0.3 - t * 0.28 + 0.02 * Math.sin(s * 6),
  ]);
  m.paint('#c9ccd2', { gloss: 0.7 });
  for (let i = 0; i < 5; i++)
    m.group({ x: -0.42 + i * 0.06, y: 0.925, z: z + 0.24, rx: Math.PI / 2, rz: 0.15 }, () =>
      m.cyl(0.009, 0.009, 0.05, { seg: 6 }).cyl(0.013, 0.013, 0.016, { y: 0.05, seg: 6 }),
    );
  k.paint('#f0ece0', { gloss: 0.5 });
  for (let i = 0; i < 5; i++) k.cyl(0.007, 0.007, 0.03, { x: -0.42 + i * 0.06, y: 0.925, z: z + 0.19, rx: Math.PI / 2, seg: 5 });
  m.paint('#a8adb3', { gloss: 0.5 })
    .block(0.12, 0.1, 0.11, { b: 0.012, x: 0.3, y: 0.915, z: z - 0.06 })
    .cyl(0.042, 0.042, 0.08, { x: 0.3, y: 1.01, z: z - 0.06, seg: 12 })
    .cyl(0.03, 0.036, 0.07, { x: 0.4, y: 0.955, z: z - 0.06, rz: -Math.PI / 2, seg: 10 });
  m.paint('#c9a24a', { gloss: 0.6 })
    .cyl(0.012, 0.012, 0.05, { x: 0.24, y: 1.0, z: z + 0.03, seg: 6 })
    .torus(0.045, 0.012, { x: 0.12, y: 0.93, z: z - 0.1, rx: Math.PI / 2, seg: 16, sides: 5 });
  // the board
  const BW = 2.72,
    U = BW / 512,
    bx = -0.65,
    by = 2.08,
    bz = BACK + 0.055;
  k.paint('#5c3b20', { gloss: 0.1 }).block(BW + 0.12, 320 * U + 0.12, 0.05, { b: 0.012, x: bx, y: by - 160 * U - 0.06, z: BACK + 0.02 });
  k.print('ws:board', BW, 320 * U, { x: bx, y: by, z: bz });
  const hang = (px, py, s, fn, rot = 0) => {
    const t = { x: bx + (px - 256) * U, y: by + (160 - py) * U, z: bz + 0.012, rz: rot, s: s * U };
    k.group(t, () => m.group(t, fn));
  };
  for (let i = 0; i < 7; i++)
    if (i !== 4)
      hang(
        44 + i * 40,
        66 + i * 3,
        0.9 - i * 0.06,
        () => m.paint(['#c3c8cd', '#b4bac0', '#cfd3d8'][i % 3], { gloss: 0.7 }).slab(SPANNER, 3.2, { bevel: 0.9 }),
        ((i % 3) - 1) * 0.02,
      );
  hang(372, 70, 1, () => {
    m.paint('#8b929a', { gloss: 0.6 }).block(66, 19, 18, { b: 3, y: 26, z: 9 });
    k.paint('#a8713c', { gloss: 0.3 }).cyl(6.5, 7.5, 78, { y: -50, z: 9, seg: 8 });
  });
  hang(456, 74, 1, () => {
    k.paint('#c9402c', { gloss: 0.4 }).cyl(5, 7, 58, { y: -52, z: 7, seg: 8 });
    m.paint('#b8bdc3', { gloss: 0.6 }).block(34, 12, 10, { b: 2, y: 8, z: 7 });
    k.paint('#e0c690', { gloss: -0.2 }).block(33, 30, 9, { b: 3, y: 20, z: 7 });
  });
  for (let i = 0; i < 5; i++)
    hang(60 + i * 36, 214, 0.9, () => {
      k.paint([red, yolk, '#2f8f5a', '#2f6fb8', red][i], { gloss: 0.5 }).cyl(8, 8.5, 40, { y: -48, z: 9, seg: 8 });
      m.paint('#d8dde2', { gloss: 0.8 }).cyl(2.6, 2.6, 52, { y: -8, z: 9, seg: 6 });
    });
  hang(290, 214, 1.1, () => {
    m.paint('#9aa1a8', { gloss: 0.5 }).torus(46, 5, { y: -20, z: 7, sides: 5, seg: 16, arc: 1.75, rz: 0.69 });
    k.paint('#2f6fb8', { gloss: 0.4 }).block(12, 26, 10, { b: 3, x: -36, y: -4, z: 7, rz: -0.5 });
  });
  hang(372, 220, 1, () => {
    k.paint('#c9402c', { gloss: 0.5 });
    bar(k, [-18, -44, 6], [2, 0, 6], 5.5, 6);
    bar(k, [18, -44, 8], [-2, 0, 8], 5.5, 6);
    m.paint('#8b929a', { gloss: 0.6 });
    bar(m, [-2, -4, 6], [18, 42, 6], 6, 5);
    bar(m, [2, -4, 8], [-18, 42, 8], 6, 5);
  });
  return k;
}
/** Shelves of paint and spares, the calendar and the poster. */
function shelves(k, m, r) {
  const x0 = -4.0,
    x1 = -2.62,
    z = BACK + 0.22,
    ys = [0.12, 0.62, 1.12, 1.62, 2.06],
    L = x1 - x0,
    cx = (x0 + x1) / 2;
  for (const y of ys) plank(k, cx, y, z, L, 0.035, 0.38, r);
  for (const x of [x0, x1]) for (const s of [-1, 1]) plank(k, x, 0, z + s * 0.17, 0.05, 2.2, 0.05, r, { color: '#6a4528' });
  const cs = [red, yolk, teal, '#2f6fb8', '#3f8f4a', chalk, coral, '#7a4aa8', '#d98a2a', '#17153B'];
  for (let i = 0; i < 6; i++) tin(k, x0 + 0.16 + i * 0.21, ys[2] + 0.035, z + r.range(-0.06, 0.08), r.range(0.85, 1.1), cs[i], r);
  for (let i = 0; i < 4; i++) tin(k, x0 + 0.2 + i * 0.2, ys[1] + 0.035, z + r.range(-0.04, 0.06), 1.25, cs[i + 5], r);
  tin(k, x0 + 0.3, ys[1] + 0.29, z, 1.15, yolk, r);
  crate(k, x1 - 0.3, ys[1] + 0.035, z, 0.33, r, '#a37d4e');
  crate(k, x0 + 0.34, ys[0] + 0.035, z, 0.36, r, '#b08a5a');
  crate(k, x0 + 0.82, ys[0] + 0.035, z, 0.36, r, '#8f6a42');
  for (let i = 0; i < 6; i++) {
    const x = x0 + 0.14 + i * 0.15;
    k.paint(['#c9a24a', '#8f979f', '#b5622a'][i % 3], { gloss: 0.4 }).cyl(0.04, 0.04, 0.075, { x, y: ys[3] + 0.038, z: z + 0.06, seg: 9 });
    k.paint('#dfe9ea', { gloss: 0.8 }).cyl(0.048, 0.048, 0.125, {
      x,
      y: ys[3] + 0.035,
      z: z + 0.06,
      seg: 9,
      open: true,
      shade: (a, b, c, q) => q.multiplyScalar(0.55),
    });
    k.paint(red, { gloss: 0.3 }).cyl(0.05, 0.05, 0.025, { x, y: ys[3] + 0.16, z: z + 0.06, seg: 9 });
  }
  // her old helmet, and goggles on it
  k.group({ x: x1 - 0.27, y: ys[3] + 0.035, z: z + 0.03, ry: 0.3 }, () => {
    k.paint('#f3ead2', { gloss: 0.55 }).ball(0.155, {
      y: 0.13,
      seg: 18,
      rows: 10,
      s: [0.95, 1, 1.05],
      shade: (x, y, z2, c) => (Math.abs(x) < 0.035 ? c.set('#c8301f') : Math.abs(x) < 0.05 ? c.set('#17153B') : c),
    });
    k.paint('#2a1c14').box(0.24, 0.1, 0.1, { y: 0.0, z: 0.11 });
    k.paint('#3a2a1c', { gloss: 0.3 }).torus(0.158, 0.012, { y: 0.16, rx: Math.PI / 2 - 0.25, sides: 4, seg: 18 });
    for (const s of [-1, 1]) {
      m.paint('#c9a24a', { gloss: 0.7 }).torus(0.042, 0.009, { x: s * 0.05, y: 0.185, z: 0.142, rx: -0.25, sides: 5, seg: 12 });
      k.paint('#9fd0d8', { gloss: 0.95 }).cyl(0.038, 0.038, 0.01, { x: s * 0.05, y: 0.184, z: 0.143, rx: Math.PI / 2 - 0.25, seg: 10 });
    }
  });
  k.paint('#c98a3a', { gloss: 0.1 });
  for (let i = 0; i < 3; i++) k.block(0.3, 0.16, 0.22, { b: 0.01, x: x0 + 0.2 + i * 0.34, y: ys[4] + 0.035, z, ry: r.range(-0.1, 0.1) });
  k.print('shop:baiskeli', 0.27, 0.076, { x: x0 + 0.2, y: ys[4] + 0.12, z: z + 0.116 });
  k.paint('#efe0bd').box(0.8, 1.1, 0.012, { x: -3.32, y: 2.42, z: BACK + 0.01, rz: 0.02 });
  k.print('ws:poster', 0.74, 1.04, { x: -3.32, y: 2.97, z: BACK + 0.02, rz: 0.02 });
  k.print('ws:calendar', 0.36, 0.49, { x: -2.32, y: 1.72, z: BACK + 0.015, rz: -0.03 });
  m.paint(STEEL, { gloss: 0.6 }).cyl(0.008, 0.008, 0.02, { x: -2.32, y: 1.97, z: BACK + 0.01, rx: Math.PI / 2, seg: 5 });
  return k;
}
/** Tyre rack in the corner. */
function rack(k, m, r) {
  const x0 = LEFT + 0.12,
    x1 = -4.16;
  k.paint('#4a6a78', { gloss: 0.3 });
  for (const x of [x0, x1]) for (const s of [0, 1]) k.box(0.06, 2.6, 0.06, { x, z: BACK + 0.16 + s * 0.5 });
  for (const y of [0.16, 1.02, 1.88]) {
    for (const s of [0.24, 0.56]) k.box(x1 - x0, 0.05, 0.05, { x: (x0 + x1) / 2, y, z: BACK + s });
    for (let i = 0; i < 6; i++) {
      if (y > 1.8 && i > 3) continue;
      const g = { x: x0 + 0.16 + i * 0.225, y: y + 0.36, z: BACK + 0.42, ry: Math.PI / 2 };
      k.group(g, () => m.group(g, () => wheel(k, m, { r: 0.32 + ((i * 7) % 3) * 0.01, w: 0.19, plain: true, worn: r.chance(0.4) })));
    }
  }
  return k;
}
/** The engine on its stand, asleep under a kanga. */
function engine(k, m, r) {
  const t = { x: -3.35, z: -1.75, ry: 0.42 };
  const f = fn => k.group(t, () => m.group(t, fn));
  f(() => {
    k.paint('#d8a02a', { gloss: 0.35 });
    for (const s of [-1, 1]) {
      k.block(0.07, 0.07, 0.95, { b: 0.012, x: s * 0.34, y: 0.1 });
      k.block(0.06, 0.5, 0.06, { b: 0.01, x: s * 0.3, y: 0.14, z: -0.2 }).block(0.06, 0.5, 0.06, { b: 0.01, x: s * 0.3, y: 0.14, z: 0.2 });
      for (const q of [-0.42, 0.42]) {
        k.paint('#1b1a1f').cyl(0.05, 0.05, 0.035, { x: s * 0.34 - 0.017, y: 0.05, z: q, rz: -Math.PI / 2, seg: 10, base: false });
        k.paint('#d8a02a', { gloss: 0.35 });
      }
    }
    k.block(0.68, 0.06, 0.06, { b: 0.01, y: 0.11, z: 0.3 })
      .block(0.68, 0.06, 0.06, { b: 0.01, y: 0.11, z: -0.3 })
      .block(0.66, 0.05, 0.05, { b: 0.01, y: 0.6, z: 0.2 })
      .block(0.66, 0.05, 0.05, { b: 0.01, y: 0.6, z: -0.2 });
    m.paint('#6d727a', { gloss: 0.35 })
      .block(0.44, 0.16, 0.62, { b: 0.04, y: 0.52, taper: [1.12, 1] })
      .block(0.5, 0.34, 0.7, { b: 0.03, y: 0.66 });
    m.paint('#8d939b', { gloss: 0.4 }).block(0.42, 0.16, 0.7, { b: 0.02, y: 0.99 });
    k.paint('#b3261a', { gloss: 0.6 }).block(0.24, 0.08, 0.62, { b: 0.03, y: 1.14 });
    m.paint('#a8633a', { gloss: 0.3 });
    for (let i = 0; i < 4; i++)
      m.tube(
        [
          [0.24, 0.98, -0.24 + i * 0.16],
          [0.36, 0.97, -0.22 + i * 0.14],
          [0.4, 0.82, -0.12 + i * 0.08],
          [0.4, 0.62, -0.02 + i * 0.02],
        ],
        0.026,
        { sides: 6, seg: 7 },
      );
    m.paint('#4a4e56', { gloss: 0.4 });
    m.cyl(0.15, 0.15, 0.05, { y: 0.74, z: 0.37, rx: Math.PI / 2, seg: 18 })
      .cyl(0.08, 0.08, 0.06, { x: -0.16, y: 0.92, z: 0.37, rx: Math.PI / 2, seg: 14 })
      .cyl(0.06, 0.06, 0.06, { x: 0.17, y: 0.95, z: 0.37, rx: Math.PI / 2, seg: 12 });
    k.paint('#1b1a1f');
    k.tube(
      [
        [-0.23, 0.95, 0.395],
        [-0.15, 0.59, 0.395],
        [0, 0.57, 0.395],
        [0.15, 0.6, 0.395],
        [0.22, 0.99, 0.395],
        [0, 0.98, 0.395],
        [-0.23, 0.95, 0.395],
      ],
      0.012,
      { sides: 4, seg: 22 },
    );
    for (let i = 0; i < 4; i++) {
      k.paint('#1b1a1f').tube(
        [
          [-0.08, 1.2, -0.22 + i * 0.15],
          [-0.2, 1.24, -0.2 + i * 0.14],
          [-0.3, 1.05, -0.1 + i * 0.1],
          [-0.29, 0.86, 0],
        ],
        0.011,
        { sides: 4, seg: 7, cap: false },
      );
    }
    const HX = 0.33,
      HZ = 0.4,
      TOP = 1.245,
      W = 1.62,
      D = 1.62 / aspectOf('kanga:haraka');
    drape(k, 'kanga:haraka', 26, 18, (s, q) => {
      const sx = (s - 0.5) * W,
        sz = (0.5 - q) * D + 0.12,
        dx = Math.max(0, Math.abs(sx) - HX),
        dz = Math.max(0, Math.abs(sz) - HZ),
        d = Math.hypot(dx, dz),
        wob = Math.min(1, d * 4);
      return [
        Math.sign(sx) * (Math.min(Math.abs(sx), HX) + 0.12 * dx + 0.03 * wob) +
          0.028 * wob * Math.sin(sz * 17 + 1) * (dx > 0 ? 1 : 0) +
          (dz > dx ? 0.02 * Math.sin(sx * 9) * wob : 0),
        TOP - d * 0.97 - (d ? 0.012 : 0) + 0.02 * Math.sin(sx * 11 + 0.6) * Math.cos(sz * 8) * (1 - wob) - 0.015 * smooth(0.15, 0.33, Math.abs(sx)),
        Math.sign(sz) * (Math.min(Math.abs(sz), HZ) + 0.1 * dz + 0.03 * wob) + 0.034 * wob * Math.sin(sx * 15 + 0.5) * (dz > 0 ? 1 : 0),
      ];
    });
  });
  // chain hoist from the beam
  k.paint('#d8a02a', { gloss: 0.4 }).block(0.22, 0.26, 0.2, { b: 0.04, x: -3.45, y: 3.16, z: -2.35 });
  m.paint('#8b929a', { gloss: 0.6 });
  for (let i = 0; i < 26; i++) m.box(i % 2 ? 0.035 : 0.012, 0.058, i % 2 ? 0.012 : 0.035, { x: -3.42, y: 1.86 + i * 0.05, z: -2.35 });
  for (let i = 0; i < 32; i++)
    m.box(i % 2 ? 0.02 : 0.008, 0.05, i % 2 ? 0.008 : 0.02, { x: -3.54 - 0.06 * Math.sin((i / 32) * Math.PI), y: 1.42 + i * 0.055, z: -2.33 });
  m.paint('#c9402c', { gloss: 0.5 });
  m.tube(
    [
      [-3.42, 1.88, -2.35],
      [-3.42, 1.78, -2.35],
      [-3.36, 1.7, -2.35],
      [-3.42, 1.63, -2.35],
      [-3.49, 1.68, -2.35],
      [-3.485, 1.72, -2.35],
    ],
    [0.02, 0.01],
    { sides: 6, seg: 12 },
  );
  return k;
}
/** The shelf with the cup, the photograph, and the light she leaves on over them. */
function trophy(k, m, r) {
  const x = 1.62,
    y = 1.62,
    z = BACK + 0.17;
  plank(k, x, y - 0.035, z, 0.94, 0.04, 0.32, r, { color: '#7a4a28', gloss: 0.3 });
  k.paint(IRON);
  for (const s of [-1, 1])
    k.group({ x: x + s * 0.34, y: y - 0.24, z: BACK }, () =>
      k.box(0.02, 0.22, 0.02, { z: 0.02 }).tube(
        [
          [0, 0.02, 0.02],
          [0, 0.1, 0.12],
          [0, 0.2, 0.28],
        ],
        0.009,
        { sides: 4, seg: 5 },
      ),
    );
  k.group({ x: x + 0.02, y: y + 0.005, z }, () =>
    m.group({ x: x + 0.02, y: y + 0.005, z }, () => {
      k.paint('#33201a', { gloss: 0.5 }).block(0.19, 0.05, 0.19, { b: 0.008 }).block(0.15, 0.07, 0.15, { b: 0.008, y: 0.05 });
      m.paint('#e8c05a', { gloss: 0.7 }).box(0.09, 0.035, 0.004, { y: 0.068, z: 0.077 });
      m.paint('#eebf52', { gloss: 1 }).lathe(
        [
          [0.052, 0.12],
          [0.05, 0.13],
          [0.02, 0.15],
          [0.014, 0.2],
          [0.022, 0.215],
          [0.014, 0.23],
          [0.03, 0.25],
          [0.072, 0.29],
          [0.092, 0.35],
          [0.098, 0.43],
          [0.104, 0.438],
          [0.098, 0.44],
          [0.088, 0.36],
          [0.0, 0.31],
        ],
        { seg: 24 },
      );
      for (const s of [-1, 1])
        m.tube(
          [
            [s * 0.088, 0.41, 0],
            [s * 0.15, 0.425, 0],
            [s * 0.158, 0.36, 0],
            [s * 0.115, 0.31, 0],
            [s * 0.07, 0.3, 0],
          ],
          0.0085,
          { sides: 6, seg: 12 },
        );
      k.paint(red, { gloss: 0.1 });
      k.tube(
        [
          [-0.088, 0.4, 0.02],
          [-0.05, 0.33, 0.085],
          [0, 0.32, 0.098],
          [0.05, 0.33, 0.085],
          [0.088, 0.4, 0.02],
        ],
        0.009,
        { sides: 4, seg: 8 },
      );
      for (const s of [-1, 1])
        k.quad([s * 0.0 - 0.012, 0.16, 0.1], [s * 0.0 + 0.012, 0.16, 0.1], [0.012 + s * 0.02, 0.32, 0.1], [-0.012 + s * 0.02, 0.32, 0.1], {
          two: true,
        });
    }),
  );
  const frame = (px, py, w, h, name, rot = 0) =>
    k.group({ x: px, y: py, z: BACK + 0.02, rz: rot }, () => {
      k.paint('#4a2c1a', { gloss: 0.35 }).block(w + 0.07, h + 0.07, 0.03, { b: 0.008, y: -h / 2 - 0.035 });
      k.print(name, w, h, { z: 0.034 });
    });
  frame(1.62, 2.72, 0.62, 0.434, 'ws:photo', 0.015);
  k.group({ x: x - 0.3, y: y + 0.0, z: z - 0.04, rx: -0.16, ry: 0.2 }, () => {
    k.paint('#c9a24a', { gloss: 0.5 }).block(0.2, 0.15, 0.015, { b: 0.004 });
    k.print('ws:photo', 0.175, 0.125, { y: 0.075, z: 0.0165 });
  });
  k.paint('#e9e2d2', { gloss: 0.4 }).lathe(
    [
      [0.02, 0],
      [0.04, 0.02],
      [0.042, 0.07],
      [0.02, 0.11],
      [0.026, 0.13],
    ],
    { x: x + 0.33, y: y + 0.005, z, seg: 10 },
  );
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1;
    k.paint('#3f7a3a');
    bar(k, [x + 0.33, y + 0.12, z], [x + 0.33 + Math.cos(a) * 0.05, y + 0.24 + (i % 3) * 0.03, z + Math.sin(a) * 0.05], 0.003, 3);
    k.paint(['#ffffff', '#ffb0c8', '#ffd27a'][i % 3]).ball(0.02, {
      x: x + 0.33 + Math.cos(a) * 0.05,
      y: y + 0.25 + (i % 3) * 0.03,
      z: z + Math.sin(a) * 0.05,
      ico: 0,
    });
  }
  // jasmine round the photograph
  k.paint('#f6f1e2');
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    k.ball(0.017, { x: 1.62 - 0.36 + t * 0.72, y: 2.99 - 0.12 * Math.sin(t * Math.PI), z: BACK + 0.065, ico: 0 });
  }
  // drum and a red tool chest under the shelf
  k.paint('#2f6f8f', { gloss: 0.3 }).lathe(
    [
      [0, 0.0],
      [0.27, 0],
      [0.28, 0.02],
      [0.27, 0.28],
      [0.285, 0.3],
      [0.27, 0.32],
      [0.27, 0.56],
      [0.285, 0.58],
      [0.27, 0.6],
      [0.27, 0.84],
      [0.28, 0.86],
      [0.265, 0.87],
      [0.255, 0.85],
      [0, 0.85],
    ],
    { x: 2.0 - 0.02, z: BACK + 0.38, seg: 20 },
  );
  k.group({ x: 1.32, z: BACK + 0.36, ry: 0.05 }, () => {
    k.paint('#b3261a', { gloss: 0.5 }).block(0.56, 0.74, 0.4, { b: 0.015, y: 0.1 });
    for (let i = 0; i < 4; i++) {
      k.paint('#c9382a', { gloss: 0.5 }).block(0.52, 0.15, 0.02, { b: 0.006, y: 0.13 + i * 0.175, z: 0.205 });
      m.paint('#d8dde2', { gloss: 0.7 }).box(0.4, 0.014, 0.02, { x: 0, y: 0.235 + i * 0.175, z: 0.222 });
    }
    k.paint('#1b1a1f');
    for (const s of [-1, 1]) k.cyl(0.05, 0.05, 0.04, { x: s * 0.22, y: 0.05, z: 0.12, rx: Math.PI / 2, seg: 10, base: false });
  });
  m.group({ x: 1.32, z: BACK + 0.36, ry: 0.05 }, () => {});
  return k;
}
/** Loose things on the floor, at the sides, where they frame the car. */
function clutter(k, m, r) {
  for (let i = 0; i < 3; i++) {
    const g = { x: 3.12 + (i % 2) * 0.02, y: 0.1 + i * 0.2, z: -0.72 - (i % 2) * 0.02, rx: -Math.PI / 2, rz: i * 1.3 };
    k.group(g, () => m.group(g, () => wheel(k, m, { r: 0.335, w: 0.2, bare: true, worn: i === 1 })));
  }
  {
    const g = { x: 3.62, y: 0.33, z: -1.12, ry: 0.55, rx: -0.2 };
    k.group(g, () => m.group(g, () => wheel(k, m, { r: 0.335, w: 0.2, rim: yolk })));
  }
  jerry(k, 4.55, BACK + 0.35, '#c9402c', 0.1);
  jerry(k, 4.95, BACK + 0.32, '#d8a02a', -0.14);
  k.paint('#a8713c');
  bar(k, [2.02, 0.3, BACK + 0.8], [2.12, 1.55, BACK + 0.06], 0.013, 6);
  k.paint('#d9b36a', { gloss: -0.3 }).geo(new THREE.CylinderGeometry(0.05, 0.15, 0.34, 9), { x: 2.01, y: 0.2, z: BACK + 0.82 });
  crate(k, 4.9, 0, -2.9, 0.6, r, '#a98757');
  crate(k, 4.86, 0.54, -2.92, 0.48, r, '#3f7d86');
  basket(k, 4.86, 0.98, -2.92, '#ff9a2e', r, { rad: 0.22, n: 8 });
  // bucket and sponge, trolley jack, axle stands
  k.paint('#2f6fb8', { gloss: 0.35 }).lathe(
    [
      [0.11, 0],
      [0.15, 0.26],
      [0.158, 0.265],
      [0.145, 0.255],
      [0.108, 0.03],
      [0, 0.03],
    ],
    { x: -2.95, z: 0.25, seg: 16 },
  );
  k.paint('#cfe6ee', { gloss: 0.9 }).cyl(0.14, 0.14, 0.004, { x: -2.95, y: 0.2, z: 0.25, seg: 14 });
  k.paint('#ffd23a', { gloss: -0.3 }).block(0.13, 0.06, 0.08, { b: 0.015, x: -2.88, y: 0.225, z: 0.32, ry: 0.5, rx: 0.3 });
  m.paint(STEEL, { gloss: 0.5 }).tube(
    [
      [-3.1, 0.25, 0.25],
      [-3.06, 0.08, 0.36],
      [-2.95, 0.02, 0.4],
      [-2.84, 0.08, 0.36],
      [-2.8, 0.25, 0.25],
    ],
    0.005,
    { sides: 4, seg: 10, cap: false },
  );
  k.group({ x: -3.75, z: 0.35, ry: 2.5 }, () =>
    m.group({ x: -3.75, z: 0.35, ry: 2.5 }, () => {
      k.paint('#c9402c', { gloss: 0.4 });
      for (const s of [-1, 1]) k.block(0.03, 0.1, 0.56, { b: 0.01, x: s * 0.12, y: 0.06 });
      k.block(0.2, 0.05, 0.3, { b: 0.01, y: 0.1, z: 0.05, rx: -0.2 }).cyl(0.05, 0.06, 0.03, { y: 0.2, z: -0.12, seg: 12 });
      k.paint(IRON);
      for (const s of [-1, 1])
        for (const q of [-0.24, 0.24]) k.cyl(0.05, 0.05, 0.04, { x: s * 0.15, y: 0.05, z: q, rz: Math.PI / 2, seg: 10, base: false });
      m.paint(STEEL, { gloss: 0.6 });
      bar(m, [0, 0.14, 0.24], [0, 0.86, 0.78], 0.016, 6);
      k.paint('#1b1a1f');
      bar(k, [0, 0.74, 0.69], [0, 0.9, 0.81], 0.022, 6);
    }),
  );
  for (const [x, z] of [
    [-2.6, -2.3],
    [-2.25, -2.55],
  ]) {
    k.paint('#d8a02a', { gloss: 0.35 });
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      bar(k, [x + Math.cos(a) * 0.16, 0, z + Math.sin(a) * 0.16], [x, 0.3, z], 0.016, 4);
    }
    m.paint(STEEL, { gloss: 0.5 }).cyl(0.02, 0.02, 0.18, { x, y: 0.26, z, seg: 8 }).box(0.1, 0.02, 0.05, { x, y: 0.43, z });
  }
  // plants in cut-down tins at the edge of the yard
  for (const [x, z, c] of [
    [-4.95, 2.6, '#c9402c'],
    [-4.5, 2.85, '#2f6fb8'],
  ]) {
    k.paint(c, { gloss: 0.2 }).cyl(0.17, 0.15, 0.3, { x, z, seg: 12 });
    k.paint('#4d8a45', { sway: 0.03 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        h = r.range(0.35, 0.7);
      k.raw([
        x,
        0.28,
        z,
        x + Math.cos(a) * 0.13 - Math.sin(a) * 0.07,
        0.28 + h * 0.7,
        z + Math.sin(a) * 0.13 + Math.cos(a) * 0.07,
        x + Math.cos(a) * 0.34,
        0.28 + h,
        z + Math.sin(a) * 0.34,
        x,
        0.28,
        z,
        x + Math.cos(a) * 0.34,
        0.28 + h,
        z + Math.sin(a) * 0.34,
        x + Math.cos(a) * 0.13 + Math.sin(a) * 0.07,
        0.28 + h * 0.7,
        z + Math.sin(a) * 0.13 - Math.cos(a) * 0.07,
      ]);
      k.raw([
        x,
        0.28,
        z,
        x + Math.cos(a) * 0.34,
        0.28 + h,
        z + Math.sin(a) * 0.34,
        x + Math.cos(a) * 0.13 - Math.sin(a) * 0.07,
        0.28 + h * 0.7,
        z + Math.sin(a) * 0.13 + Math.cos(a) * 0.07,
        x,
        0.28,
        z,
        x + Math.cos(a) * 0.13 + Math.sin(a) * 0.07,
        0.28 + h * 0.7,
        z + Math.sin(a) * 0.13 - Math.cos(a) * 0.07,
        x + Math.cos(a) * 0.34,
        0.28 + h,
        z + Math.sin(a) * 0.34,
      ]);
    }
  }
  return k;
}
/** Bulbs on a string, two enamel lamps, the sign. Returns where the light comes from. */
function lamps(k, m) {
  const L = [],
    z = -2.42,
    n = 9,
    pt = t => [lerp(LEFT + 0.3, RIGHT - 0.1, t), 3.6 - (1 - (((2 * t * 2) % 2) - 1) ** 2) * 0.17, z];
  for (let i = 0; i < 24; i++) {
    k.paint('#1b1a1f');
    bar(k, pt(i / 24), pt((i + 1) / 24), 0.009, 3);
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = pt((i + 0.5) / n);
    k.paint('#1b1a1f').cyl(0.02, 0.024, 0.055, { x, y: y - 0.055, z, seg: 7 });
    k.paint('#ffdba0', { glow: 5.5 }).ball(0.048, { x, y: y - 0.095, z, seg: 10, rows: 7, s: [1, 1.18, 1] });
    if (i % 2) L.push([x, y - 0.12, z, 0.46, '#ffb765']);
  }
  for (const [x, y, zz, c] of [
    [-3.3, 3.0, -3.45, '#2f6f5f'],
    [1.62, 2.98, -3.72, '#2f6f5f'],
  ]) {
    k.paint('#1b1a1f');
    bar(k, [x, y + 0.2, zz], [x, 3.75, zz], 0.008, 3);
    k.paint(c, { gloss: 0.5 }).lathe(
      [
        [0.03, 0.2],
        [0.045, 0.17],
        [0.05, 0.13],
        [0.13, 0.1],
        [0.2, 0.02],
        [0.205, 0.0],
      ],
      { x, y, z: zz, seg: 18 },
    );
    k.paint('#fff6e2', { glow: 1.1 }).lathe(
      [
        [0.2, 0.0],
        [0.195, 0.018],
        [0.125, 0.09],
        [0.02, 0.11],
      ],
      { x, y: y - 0.002, z: zz, seg: 18 },
    );
    k.paint('#ffe2b0', { glow: 7 }).ball(0.05, { x, y: y + 0.02, z: zz, seg: 10, rows: 7 });
    L.push([x, y - 0.12, zz, 0.62, '#ffb765']);
  }
  k.paint('#4a2c1a', { gloss: 0.2 }).block(2.16, 0.66, 0.05, { b: 0.012, x: -0.65, y: 2.98, z: BACK + 0.04 });
  k.print('shop:gereji-nuru', 2.06, 0.579, { x: -0.65, y: 3.31, z: BACK + 0.097 });
  L.push([-0.65, 3.1, BACK + 0.75, 0.32, '#ffb765']);
  return L;
}
/** What the door looks out on. */
function beach(k, r) {
  k.paint('#d9bd86', { gloss: -0.4, glow: 0.06 });
  k.geo(new THREE.PlaneGeometry(60, 16, 40, 12), {
    rx: -Math.PI / 2,
    x: 8,
    y: 0,
    z: BACK - 8.3,
    warp: v => {
      v.y += -0.06 - 0.1 * Math.max(0, BACK - 1 - v.z) + 0.07 * Math.sin(v.x * 0.9 + v.z * 0.5);
    },
    shade: (x, y, z, c) => {
      c.multiplyScalar(0.95 + 0.1 * Math.sin(x * 2.1 + z * 3.3) * Math.sin(z * 1.7));
      if (y < -1.05) c.lerp(new THREE.Color('#8d7a58'), 0.6);
    },
  });
  const palm = (x, z, h, lx, s) => {
    const top = [x + lx, h, z + 0.3];
    k.paint('#8a7358', { gloss: -0.3 }).tube(
      [[x, -1, z], [x + lx * 0.25, h * 0.35, z + 0.05], [x + lx * 0.7, h * 0.75, z + 0.2], top],
      [0.17 * s, 0.1 * s],
      { sides: 7, seg: 10, cap: false },
    );
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + x,
        L = s * r.range(1.9, 2.6),
        up = r.range(0.1, 0.7),
        pos = [],
        e = t => [top[0] + Math.cos(a) * L * t, top[1] + up * L * t * 0.8 - L * 0.62 * t * t, top[2] + Math.sin(a) * L * t];
      const nx = -Math.sin(a),
        nz = Math.cos(a),
        n = 6;
      for (let j = 0; j < n; j++) {
        const t0 = j / n,
          t1 = (j + 1) / n,
          p = e(t0),
          q = e(t1),
          w = t => 0.3 * s * Math.sin(Math.PI * Math.pow(clamp(t, 0.02, 1), 0.6)) + 0.02,
          w0 = w(t0),
          w1 = w(t1);
        for (const d of [-1, 1]) {
          const P0 = [p[0] + nx * w0 * d, p[1] - w0 * 0.55, p[2] + nz * w0 * d],
            P1 = [q[0] + nx * w1 * d, q[1] - w1 * 0.55, q[2] + nz * w1 * d];
          pos.push(...p, ...P0, ...P1, ...p, ...P1, ...q, ...p, ...P1, ...P0, ...p, ...q, ...P1);
        }
      }
      k.paint(i % 3 ? '#4f8a3c' : '#6fa049', { gloss: 0.1, sway: 0.12, glow: 0.05 }).raw(pos, { crease: 30 });
    }
    k.paint('#8a6a34');
    for (let i = 0; i < 5; i++)
      k.ball(0.13 * s, { x: top[0] + Math.cos(i * 1.3) * 0.2 * s, y: top[1] - 0.16 * s, z: top[2] + Math.sin(i * 1.3) * 0.2 * s, ico: 0 });
  };
  palm(7.9, -19, 3.0, -1.7, 1.25);
  palm(3.2, -24, 4.3, -1.2, 1.5);
  palm(5.4, -8.2, 3.9, -0.9, 0.9);
  k.paint('#e8e0cc').geo(new THREE.CylinderGeometry(0.07, 0.09, 3, 6), { x: 6.9, y: -0.3, z: -14 });
  return k;
}
const SEA = () =>
  new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 } }]),
    vertexShader:
      'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader:
      GLSL_NOISE +
      'varying vec3 vW;uniform float t;\n#include <fog_pars_fragment>\nvoid main(){float d=-vW.z-15.5,e=1.-exp(-max(d,0.)*.035);vec3 c=mix(vec3(.16,.62,.56),vec3(.015,.16,.30),e);float w=vnoise(vec2(vW.x*.7+t*.2,vW.z*2.2+t*.6)),q=vnoise(vec2(vW.x*2.6-t*.3,vW.z*6.-t*.8));c*=.8+.4*w;c+=vec3(1.,.93,.78)*smoothstep(.74,.92,q*.6+w*.4)*(1.2+e);float f=d-1.1-.7*sin(t*.55)-1.2*vnoise(vec2(vW.x*.35,t*.2));c=mix(c,vec3(.95,.96,.92),(1.-smoothstep(.0,.45,abs(f)))*.85);float g=d-4.6-.5*sin(t*.5+1.)-1.6*vnoise(vec2(vW.x*.25+7.,t*.15));c=mix(c,vec3(.9,.95,.93),(1.-smoothstep(.0,.35,abs(g)))*.6);gl_FragColor=vec4(c,1.);\n#include <fog_fragment>\n}',
  });
const BEAM = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, k: { value: 1 } },
    vertexShader:
      'attribute vec3 aB;varying vec3 vW,vB;void main(){vB=aB;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:
      GLSL_NOISE +
      'varying vec3 vW,vB;uniform float t,k;void main(){if(vW.z<-4.36||vW.y<.01)discard;float n=vnoise(vW.xy*1.7+vec2(t*.09,vW.z*1.3-t*.05))*.65+vnoise(vW.zy*4.1-vec2(t*.13,0.))*.35;float a=vB.z*(.35+1.1*n)*exp(-vB.x*.16)*smoothstep(0.,.12,vB.y)*smoothstep(1.,.9,vB.y);gl_FragColor=vec4(vec3(1.,.80,.52)*a*.03*k,1.);}',
  });
const MOTE = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, k: { value: 1 } },
    vertexShader:
      GLSL_NOISE +
      'attribute vec4 aM;varying vec2 vU;varying float vA;uniform float t;void main(){vec3 p=aM.xyz;float s=aM.w;p+=vec3(sin(t*.11+s*31.)*.5,sin(t*.07+s*17.)*.35-fract(t*.012+s)*.6+.3,sin(t*.09+s*47.)*.5);vA=pow(.5+.5*sin(t*(.5+s)+s*90.),3.);vU=position.xy;vec4 v=viewMatrix*modelMatrix*vec4(p,1.);v.xy+=position.xy*(.007+.008*s);gl_Position=projectionMatrix*v;}',
    fragmentShader:
      'varying vec2 vU;varying float vA;uniform float k;void main(){float d=1.-dot(vU,vU);if(d<=0.)discard;gl_FragColor=vec4(vec3(1.,.86,.6)*d*d*vA*2.2*k,1.);}',
  });
/** Slices of dusty air where the sun comes through the side door. */
function beamGeo() {
  const z0 = BACK + 2.5,
    z1 = BACK + 4.1,
    N = 16,
    pos = [],
    b = [],
    v = (y, z, s) => {
      pos.push(RIGHT - SUN.x * s, y - SUN.y * s, z - SUN.z * s);
    };
  for (let i = 0; i < N; i++) {
    const f = (i + 0.5) / N,
      z = lerp(z0, z1, f),
      e = Math.min(1, Math.min(f, 1 - f) * 7),
      S = 2.5 / SUN.y;
    for (const [y, s, h] of [
      [0, 0, 0],
      [2.5, 0, 1],
      [2.5, S, 1],
      [0, 0, 0],
      [2.5, S, 1],
      [0, S * 0.001, 0],
    ].slice(0, 3)) {
      v(y, z, s);
      b.push(s, h, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3));
  return g;
}
function moteGeo(n) {
  const r = rng(5),
    g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const s = r() * 5.4,
      z = lerp(BACK + 2.5, BACK + 4.1, r()),
      y = r.range(0.2, 2.5),
      side = i % 3 === 0;
    if (side) a.set([r.range(-4, 3.4), r.range(0.3, 2.6), r.range(-2.4, 1.6), r()], i * 4);
    else a.set([RIGHT - SUN.x * s, Math.max(0.1, y - SUN.y * s), Math.max(BACK + 0.1, z - SUN.z * s), r()], i * 4);
  }
  g.setAttribute('aM', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  return g;
}
function catKit() {
  const k = new PaintKit(),
    tab = (x, y, z, c) => {
      const s = Math.sin(x * 34 + z * 15) * 0.5 + 0.5;
      if (s > 0.72) c.multiplyScalar(0.62);
      if (y < 0.035) c.lerp(new THREE.Color('#f3e6cf'), 0.6);
    };
  k.paint('#d9853a', { gloss: -0.1 }).ball(0.17, { y: 0.085, s: [1.12, 0.56, 0.88], seg: 18, rows: 10, shade: tab });
  k.tube(
    [
      [0.17, 0.07, -0.02],
      [0.17, 0.075, 0.1],
      [0.08, 0.055, 0.17],
      [-0.05, 0.045, 0.175],
      [-0.13, 0.04, 0.13],
    ],
    [0.05, 0.018],
    { sides: 7, seg: 14, shade: tab },
  );
  k.paint('#d9853a', { gloss: -0.1 }).ball(0.078, {
    x: -0.13,
    y: 0.1,
    z: 0.085,
    seg: 14,
    rows: 9,
    s: [1, 0.86, 0.95],
    shade: (x, y, z, c) => {
      if (y < 0.088 && z > 0.11) c.set('#f6ead6');
      else tab(x, y, z, c);
    },
  });
  for (const s of [-1, 1]) {
    k.paint('#c9742c').cone(0.026, 0.05, { x: -0.13 + s * 0.042, y: 0.15, z: 0.07, seg: 4, rz: -s * 0.25 });
    k.paint('#2a1a12').torus(0.013, 0.003, { x: -0.13 + s * 0.03, y: 0.108, z: 0.156, arc: Math.PI, rz: Math.PI, sides: 3, seg: 6 });
  }
  k.paint('#c9606a').ball(0.008, { x: -0.13, y: 0.09, z: 0.164, ico: 0 });
  return k;
}
/** Light made for this room: more sun, deeper shade than a plain day. Pass to stage.setAtmosphere(). */
export const WORKSHOP_LIGHT = {
  zenith: '#4f86b0',
  mid: '#cfc6a6',
  horizon: '#ffe3b4',
  ground: '#7a5a40',
  sunGlow: '#ffcf86',
  sunDir: [0.62, 0.42, 0.66],
  sun: { color: '#ffd6a0', intensity: 5.6 },
  ambient: { sky: '#cfc9bd', ground: '#7a5234', intensity: 0.5 },
  env: 0.52,
  fog: { density: 0.0012, max: 0.35 },
  exposure: 1.06,
  clouds: null,
  grade: { contrast: 1.07, saturation: 1.08, warmth: 0.08, vignette: 0.4 },
  bloom: { threshold: 1, strength: 0.5, radius: 0.7 },
  rays: 0.3,
  wet: 0,
  snow: 0,
  night: 0,
};
/** The whole set. Add .group to the scene; put the car at .carSpot; call update(dt, t). turn(angle) turns the plate under the car with it. */
export class Workshop {
  constructor() {
    const r = rng(77),
      k = new PaintKit(),
      m = new PaintKit(),
      out = new PaintKit(),
      g = (this.group = new THREE.Group());
    g.name = 'workshop';
    this.carSpot = new THREE.Vector3(0, 0.13, 0);
    this.own = [];
    this.t = 0;
    shell(k, r);
    floor(k, r);
    roof(k, r);
    doorway(k, m, r);
    bench(k, m, r);
    shelves(k, m, r);
    rack(k, m, r);
    engine(k, m, r);
    trophy(k, m, r);
    clutter(k, m, r);
    const L = lamps(k, m);
    // turntable: painted ring in the floor, steel plate on top
    const seg = 56,
      ring = (r0, r1, y, f) => {
        for (let i = 0; i < seg; i++) {
          const a = (i / seg) * TAU,
            b = ((i + 1) / seg) * TAU,
            P = (R, q) => [Math.cos(q) * R, y, Math.sin(q) * R];
          f(i);
          k.raw([...P(r0, a), ...P(r1, b), ...P(r1, a), ...P(r0, a), ...P(r0, b), ...P(r1, b)], { crease: 1 });
        }
      };
    ring(2.72, 3.0, 0.008, i => k.paint(i % 4 < 2 ? '#d8a02a' : '#24232a', { gloss: -0.3 }));
    k.paint('#54575e', { gloss: 0.35 }).lathe(
      [
        [2.72, 0.0],
        [2.72, 0.1],
        [2.69, 0.13],
        [2.6, 0.13],
      ],
      { seg: 72 },
    );
    for (const [r0, r1, c] of [
      [2.2, 2.6, '#6a6d74'],
      [1.7, 2.2, '#62656c'],
      [1.1, 1.7, '#6a6d74'],
      [0.5, 1.1, '#62656c'],
      [0, 0.5, '#6a6d74'],
    ])
      ring(r0, r1, 0.13, () => k.paint(c, { gloss: 0.3 }));
    k.paint('#d8a02a', { gloss: 0.1 });
    ring(2.36, 2.42, 0.1325, () => {});
    const bx = [2.78, -2.36],
      bibi = new PaintKit();
    crate(k, bx[0], 0, bx[1], 0.52, r, '#8f6a42');
    k.paint('#c8301f').block(0.44, 0.06, 0.44, { b: 0.025, x: bx[0], y: 0.47, z: bx[1], ry: 0.1 });
    const B = {
      x: bx[0],
      z: bx[1] + 0.02,
      ry: -0.92,
      wear: ['skirt', 'long', 'scarf'],
      skin: SKIN[1],
      top: '#c9402c',
      accent: '#f0a41c',
      print: 'kanga:mango',
      ...seated(0.53, { spread: 0.1 }),
      y: 0.53 - 0.82 + 0.02,
      skirt: [1.3, 0, 1.24],
      L: [0.16, 0.72, 0.5, 0.72],
      R: [0.12, 0.82, 0.34, 1.5],
      lean: 0.07,
      twist: 0.1,
      head: [0.16, 0.05, 0.06],
    };
    figure(bibi, B);
    // goggles pushed up, gold hoops, tea
    onHead(bibi, B, () => {
      bibi.paint('#3a2a1c').torus(0.147, 0.011, { y: 1.688, z: -0.012, rx: Math.PI / 2 - 0.12, s: [0.95, 1.04, 1], sides: 4, seg: 20 });
      for (const s of [-1, 1]) {
        bibi.paint('#c98a3a', { gloss: 0.6 }).torus(0.036, 0.0095, { x: s * 0.044, y: 1.7, z: 0.128, rx: -0.42, ry: s * 0.3, sides: 6, seg: 14 });
        bibi
          .paint('#2f5f66', { gloss: 0.95 })
          .cyl(0.034, 0.034, 0.008, { x: s * 0.044, y: 1.699, z: 0.128, rx: Math.PI / 2 - 0.42, ry: s * 0.3, seg: 12 });
        bibi.paint('#eebf52', { gloss: 0.9 }).torus(0.017, 0.0035, { x: s * 0.137, y: 1.475, z: 0.03, ry: 0.5, sides: 4, seg: 10 });
      }
    });
    const [hx, hy, hz] = handAt(B, -1);
    bibi.group({ x: hx - 0.035, y: hy - 0.035, z: hz + 0.02 }, () => {
      bibi.paint('#f4f0e6', { gloss: 0.5 }).lathe(
        [
          [0, 0.006],
          [0.038, 0],
          [0.043, 0.09],
          [0.039, 0.09],
          [0.035, 0.075],
          [0, 0.072],
        ],
        { seg: 14, shade: (x, y, z, c) => (y > 0.07 && y < 0.08 && Math.hypot(x, z) < 0.034 ? c.set('#6b3a1c') : c) },
      );
      bibi.paint('#2f6fb8', { gloss: 0.5 }).torus(0.041, 0.0045, { y: 0.09, rx: Math.PI / 2, sides: 4, seg: 14 });
    });
    // daylight that comes in: through the doors, and up off the sunlit floor
    L.push([(DOOR[0] + DOOR[1]) / 2, 1.5, BACK - 0.55, 1.5, '#fff0d0'], [(DOOR[0] + DOOR[1]) / 2, 0.5, BACK - 0.5, 0.8, '#ffe2b0']);
    for (const [x, z] of [
      [-3.6, 0.6],
      [-1.2, -0.6],
      [1.2, 1.4],
      [-1.6, 1.8],
      [2.6, 0.8],
      [0.2, -2.8],
      [-2.8, -2.6],
    ])
      L.push([x, 0.22, z, 0.34, '#ffd2a0']);
    L.push([2.6, 0.25, -3.2, 0.3, '#ffd9a0'], [LEFT + 0.9, 1.9, -0.2, 0.4, '#fff0d0']);
    bake([k, m, bibi], L);
    beach(out, r);
    const mat = structMaterial(),
      metal = structMaterial({ metal: 0.82, rough: 0.42 });
    const add = (geo, ma, o) => {
      const s = solid(geo, ma, o);
      this.own.push(geo);
      g.add(s);
      return s;
    };
    add(k.build(), mat);
    add(m.build(), metal);
    add(out.build(), mat, { cast: false });
    this.bibi = add(bibi.build(), mat);
    // seams and bolts on the plate: shown only once turn() is used, so that a still plate never gives itself away
    const pl = new PaintKit();
    pl.paint('#3d3f46');
    for (let i = 0; i < 4; i++) pl.box(5.1, 0.003, 0.014, { y: 0.1305, ry: (i * Math.PI) / 4 });
    pl.paint('#9aa1a8', { gloss: 0.6 });
    for (let i = 0; i < 32; i++)
      pl.cyl(0.022, 0.026, 0.008, { x: Math.cos((i * TAU) / 32) * 2.51, y: 0.13, z: Math.sin((i * TAU) / 32) * 2.51, seg: 6 });
    this.plate = add(pl.build(), mat, { cast: false });
    this.plate.visible = false;
    // the cat, on the tyres, in the sun
    this.cat = add(catKit().build(), mat);
    this.cat.position.set(3.12, 0.6, -0.72);
    this.cat.rotation.y = -0.35;
    // ceiling fan, slow
    const f = new PaintKit();
    f.paint('#8a929a', { gloss: 0.4 }).lathe(
      [
        [0.02, 0.3],
        [0.02, 0.06],
        [0.1, 0.05],
        [0.12, 0],
        [0.1, -0.05],
        [0.03, -0.07],
        [0, -0.07],
      ],
      { seg: 14 },
    );
    for (let i = 0; i < 4; i++)
      f.group({ ry: (i * TAU) / 4 }, () =>
        f
          .paint('#8a5f3a', { gloss: 0.2 })
          .block(0.13, 0.014, 0.62, { b: 0.004, z: 0.46, rz: 0.16 })
          .paint('#c9a24a', { gloss: 0.5 })
          .box(0.04, 0.01, 0.16, { z: 0.14, y: -0.004 }),
      );
    this.fan = add(f.build(), mat);
    this.fan.position.set(3.05, 3.42, -1.75);
    // cloth: kangas drying by the left wall, a curtain in the back door
    const c = new PaintKit();
    c.paint('#e8e0d0').cable([LEFT + 0.5, 2.62, 2.5], [LEFT + 0.5, 2.62, -2.9], 0.1, 0.007, { seg: 10 });
    ['kanga:bahari', 'kanga:jua', 'kanga:zambarau'].forEach((n, i) =>
      c.group({ x: LEFT + 0.5, y: 2.54, z: 1.65 - i * 1.7, ry: Math.PI / 2 }, () => c.cloth(n, 1.5, 1.03, { two: true })),
    );
    c.group({ x: DOOR[1] - 0.26, y: DOOR[2] - 0.1, z: BACK - 0.02 }, () =>
      c.cloth('kanga:nyota', 0.5, 2.1, {
        rot: true,
        crop: [0, 0, 0.5, 1],
        heavy: 0.4,
        curve: (v, s) => {
          v.z += 0.05 * Math.sin(s * 16);
        },
      }),
    );
    add(c.build(), structMaterial({ cloth: true }));
    // two palms behind the camera: only their shadows are ever seen, moving over the yard
    const pk = new PaintKit();
    pk.paint('#4f8a3c');
    for (const [px, py, pz] of [
      [6.9, 6, 13],
      [11.6, 6.6, 14.6],
    ]) {
      bar(pk, [px + 1.4, 0, pz + 0.6], [px, py, pz], 0.14, 6);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4,
          n = 11,
          R = 2.5;
        for (let j = 1; j <= n; j++)
          for (const d of [-1, 1]) {
            const t = j / n,
              w = 0.85 * Math.sin(Math.PI * Math.pow(t, 0.7)) + 0.08,
              x = px + Math.cos(a) * R * t,
              y = py + 0.9 * t - 1.7 * t * t,
              z = pz + Math.sin(a) * R * t,
              q = [x - Math.sin(a) * w * d + Math.cos(a) * 0.3, y - w * 0.5, z + Math.cos(a) * w * d + Math.sin(a) * 0.3],
              ox = Math.cos(a) * 0.075,
              oz = Math.sin(a) * 0.075;
            pk.set({ sway: 0.1 + 0.12 * t });
            pk.raw([x - ox, y, z - oz, x + ox, y, z + oz, ...q], { crease: 1 });
          }
      }
    }
    this.palms = add(pk.build(), structMaterial({ cloth: true }));
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(420, 300).rotateX(-Math.PI / 2).translate(30, -1.3, -165.4), (this.seaMat = SEA()));
    g.add(sea);
    this.dhow = place(dhow({ seed: 3, state: 'sail' }), { x: 12, y: -1.3, z: -58, ry: 1.75, lod: 1 });
    g.add(this.dhow);
    this.beam = new THREE.Mesh(beamGeo(), (this.beamMat = BEAM()));
    this.beam.renderOrder = 5;
    this.beam.layers.set(2);
    this.motes = new THREE.Mesh(moteGeo(150), (this.moteMat = MOTE()));
    this.motes.frustumCulled = false;
    this.motes.renderOrder = 6;
    this.motes.layers.set(2);
    g.add(this.beam, this.motes);
    this.own.push(sea.geometry, this.beam.geometry, this.motes.geometry, this.seaMat, this.beamMat, this.moteMat);
    this.triangles = (k.P.length + m.P.length + out.P.length) / 9;
  }
  turn(angle) {
    this.plate.visible = true;
    this.plate.rotation.y = angle;
  }
  update(dt, t) {
    this.t = t = t ?? this.t + dt;
    this.seaMat.uniforms.t.value = this.beamMat.uniforms.t.value = this.moteMat.uniforms.t.value = t;
    this.fan.rotation.y = -t * 1.5;
    const b = 1 + 0.02 * Math.sin(t * 1.9);
    this.cat.scale.set(1, b, 1);
    this.bibi.rotation.z = 0.004 * Math.sin(t * 0.9);
    this.dhow.position.x = 4 + ((t * 0.35 + 9) % 44);
    this.dhow.position.y = -1.3 + 0.12 * Math.sin(t * 0.8);
  }
  dispose() {
    this.group.removeFromParent();
    for (const o of this.own) o.dispose();
    this.own.length = 0;
  }
}
