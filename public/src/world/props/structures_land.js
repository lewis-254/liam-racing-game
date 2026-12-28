// Nyika: the railway and its viaduct, ranger post, water tower, wind pump, bush airstrip, road signs. (Part of structures.js.)
import * as THREE from 'three';
import { PaintKit, structMaterial, prop, solid, plant, archPts, aspectOf, KANGA_IDS, PAINT, Batch } from './signs.js';
import { bar, mast, bulb, mix, planeAt, makuti, jar, crate } from './structures_coast.js';
import { RailPath } from './vehicles_train.js';
import { rng, lerp, clamp, smooth, TAU } from '../../core/math.js';
import { G } from '../../render/shared.js';
export { RailPath };
const { ink, chalk, yolk, red, teal } = PAINT,
  STEEL = '#8f98a3',
  DARK = '#23262e',
  TIMBER = '#7a4e2c',
  OLDWOOD = '#8a7358',
  CONC = '#d3c4aa',
  STONE = '#a08468';
const v2 = p => new THREE.Vector2(p[0], p[1]);
/** Flat painted shape facing +Z. */
export const flat = (k, pts, o = {}) => k.geo(new THREE.ShapeGeometry(new THREE.Shape(pts.map(v2)), 4), o);
const blob = (r, x, y, w, h, n = 6) => {
  const a0 = r() * TAU;
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + (i / n) * TAU,
      q = r.range(0.82, 1.12);
    return [x + Math.cos(a) * w * q, y + Math.sin(a) * h * q];
  });
};

// ---------------------------------------------------------------- the railway
/** A painted giraffe looking out from a pier, w wide, H high, on a wall facing +Z whose surface is at depth zAt(y). */
function twiga(k, w, H, seed, zAt) {
  const warp = v => {
    v.z += zAt(v.y);
  };
  const r = rng(seed * 31 + 5),
    top = H - 2.5,
    m = seed % 2 ? -1 : 1,
    X = x => x * w * m,
    P = [
      [-0.47, 0],
      [0.33, 0],
      [0.18, top * 0.45],
      [0.08, top * 0.85],
      [0.06, top + 0.1],
      [0.2, top + 0.16],
      [0.42, top + 0.2],
      [0.47, top + 0.42],
      [0.43, top + 0.62],
      [0.22, top + 0.95],
      [0.12, top + 1.2],
      [-0.1, top + 1.24],
      [-0.3, top + 0.98],
      [-0.33, top + 0.4],
      [-0.37, top * 0.6],
      [-0.42, top * 0.3],
    ],
    fix = p => (m < 0 ? p.slice().reverse() : p),
    at = pts => fix(pts.map(([x, y]) => [X(x), y]));
  const wide = y => {
    const t = clamp(y / top, 0, 1);
    return [lerp(-0.45, -0.34, t), lerp(0.31, 0.07, Math.min(1, t * 1.5))];
  };
  k.paint('#e9b04a', { gloss: -0.5 });
  flat(k, at(P), { warp });
  k.paint('#7a4420', { gloss: -0.4 });
  flat(
    k,
    at([
      [-0.47, 0],
      [-0.42, 0],
      [-0.385, top * 0.35],
      [-0.35, top * 0.65],
      [-0.3, top + 0.4],
      [-0.27, top + 1.02],
      [-0.33, top + 1.05],
      [-0.38, top + 0.4],
      [-0.42, top * 0.5],
    ]),
    { z: 0.012, warp },
  );
  k.paint('#a35a26', { gloss: -0.4 });
  for (let y = 0.5, j = 0; y < top + 0.2; y += lerp(1.05, 0.62, y / top), j++) {
    const [a, b] = wide(y),
      c = (a + b) / 2,
      d = (b - a) / 2,
      s = lerp(0.5, 0.3, y / top);
    flat(k, fix(blob(r, X(c - d * 0.42), y + (j % 2) * 0.16, d * 0.33 * w, s * 0.8)), { z: 0.012, warp });
    flat(k, fix(blob(r, X(c + d * 0.46), y + 0.34, d * 0.3 * w, s * 0.72)), { z: 0.012, warp });
  }
  k.paint('#7a4420', { gloss: -0.3 });
  for (const x of [-0.12, 0.04]) {
    flat(
      k,
      at([
        [x - 0.022, top + 1.15],
        [x + 0.022, top + 1.15],
        [x + 0.02, top + 1.62],
        [x - 0.02, top + 1.62],
      ]),
      { z: 0.012, warp },
    );
    k.geo(new THREE.CircleGeometry(0.1, 8), { x: X(x), y: top + 1.66, z: 0.014, warp });
  }
  k.paint('#e9b04a', { gloss: -0.4 });
  flat(
    k,
    at([
      [-0.27, top + 0.95],
      [-0.24, top + 1.08],
      [-0.46, top + 1.3],
      [-0.44, top + 1.08],
    ]),
    { z: 0.013, warp },
  );
  k.paint('#f6e3bd');
  flat(
    k,
    at([
      [0.3, top + 0.19],
      [0.42, top + 0.2],
      [0.47, top + 0.42],
      [0.43, top + 0.6],
      [0.33, top + 0.55],
    ]),
    { z: 0.014, warp },
  );
  k.paint(ink);
  k.geo(new THREE.CircleGeometry(0.12, 12), { x: X(0.13), y: top + 0.82, z: 0.016, warp });
  k.geo(new THREE.CircleGeometry(0.035, 6), { x: X(0.415), y: top + 0.47, z: 0.018, warp });
  k.paint(chalk);
  k.geo(new THREE.CircleGeometry(0.04, 7), { x: X(0.13) + 0.035, y: top + 0.86, z: 0.018, warp });
  return k;
}
/** Bands of zebra paint round a pier. P(j, y, out): corner j of its outline at height y. */
const zebra = (k, P, h, seed) => {
  const r = rng(seed),
    q = [];
  for (let y = 0.25; y < h; y += 0.74) {
    const a = Array.from({ length: 9 }, (_, i) => y + r.range(-0.12, 0.12) + (i % 2 ? 0.1 : -0.06)),
      b = Array.from({ length: 9 }, () => r.range(0.2, 0.4) * (1 - (0.35 * y) / h));
    a[8] = a[0];
    b[8] = b[0];
    for (let j = 0; j < 8; j++)
      q.push(
        ...P(j, a[j], 0.014),
        ...P(j + 1, a[j + 1], 0.014),
        ...P(j + 1, a[j + 1] + b[j + 1], 0.014),
        ...P(j, a[j], 0.014),
        ...P(j + 1, a[j + 1] + b[j + 1], 0.014),
        ...P(j, a[j] + b[j], 0.014),
      );
  }
  return k.paint('#1c1a22', { gloss: -0.4 }).raw(q, { crease: 1 });
};
const TOP = [
    [-1.45, -3.0],
    [-1.95, -1.4],
    [-3.5, -1.02],
    [-3.62, -0.82],
    [-3.62, 0.7],
    [-3.38, 0.7],
    [-3.34, -0.34],
    [-1.85, -0.34],
    [-1.5, -0.17],
    [1.5, -0.17],
    [1.85, -0.34],
    [3.34, -0.34],
    [3.38, 0.7],
    [3.62, 0.7],
    [3.62, -0.82],
    [3.5, -1.02],
    [1.95, -1.4],
    [1.45, -3.0],
  ],
  isBed = j => j >= 7 && j <= 9;
const BANK = [
  [-9.4, -5.4],
  [-3.0, -0.42],
  [-1.6, -0.17],
  [1.6, -0.17],
  [3.0, -0.42],
  [9.4, -5.4],
];
/** Concrete pier with a flared head: H from its foot to the underside of the deck. art: 'twiga' 'zebra' or null. */
export function pier(k, H, { lod = 0, art = null, seed = 1 } = {}) {
  const lv = [
      [-1.2, 1.5, 1.02],
      [Math.max(0.5, H * 0.5), 1.42, 0.96],
      [H - 2.1, 1.34, 0.9],
      [H - 0.7, 1.95, 1.0],
      [H, 2.05, 1.05],
    ],
    c = 0.3,
    ring = ([y, a, b]) =>
      [
        [a - c, b],
        [a, b - c],
        [a, -b + c],
        [a - c, -b],
        [-a + c, -b],
        [-a, -b + c],
        [-a, b - c],
        [-a + c, b],
      ].map(p => [p[0], y, p[1]]),
    R = lv.map(ring),
    pos = [];
  for (let i = 0; i < R.length - 1; i++)
    for (let j = 0; j < 8; j++) {
      const n = (j + 1) % 8,
        A = R[i][j],
        B = R[i][n],
        C = R[i + 1][n],
        D = R[i + 1][j];
      pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    }
  k.paint(CONC, { gloss: -0.5 }).raw(pos, { crease: 28, shade: (x, y, z, q) => q.multiplyScalar(0.8 + 0.2 * smooth(-0.6, 2.4, y)) });
  k.paint(mix(CONC, '#8a6a4a', 0.3), { gloss: -0.9 });
  k[lod ? 'box' : 'block'](4.0, 1.7, 3.0, { b: 0.16, y: -1.3 });
  if (art) {
    const half = y => {
        let i = 0;
        while (i < 3 && y > lv[i + 1][0]) i++;
        const t = clamp((y - lv[i][0]) / (lv[i + 1][0] - lv[i][0]), 0, 1);
        return [y, lerp(lv[i][1], lv[i + 1][1], t), lerp(lv[i][2], lv[i + 1][2], t)];
      },
      P = (j, y, o) => {
        const [, a, b] = half(y);
        return ring([y, a + o, b + o])[(j + 8) % 8];
      };
    if (art === 'twiga' && H > 6.5) {
      const h = Math.min(H - 2.4, 12),
        q = [],
        L = [0.4, H * 0.5, h + 0.4].filter((y, i2, A) => !i2 || (y > A[i2 - 1] + 0.2 && y <= h + 0.41));
      for (let i = 0; i < L.length - 1; i++)
        for (let j = 0; j < 8; j++)
          q.push(
            ...P(j, L[i], 0.012),
            ...P(j + 1, L[i], 0.012),
            ...P(j + 1, L[i + 1], 0.012),
            ...P(j, L[i], 0.012),
            ...P(j + 1, L[i + 1], 0.012),
            ...P(j, L[i + 1], 0.012),
          );
      k.paint(['#1b7f86', '#c9502c', '#3f4f9a'][seed % 3], { gloss: -0.5 }).raw(q, { crease: 1 });
      for (const [ry, w, side] of [
        [0, 2.2, 2],
        [Math.PI, 2.2, 2],
        [Math.PI / 2, 1.34, 1],
        [-Math.PI / 2, 1.34, 1],
      ])
        k.group({ ry, y: 0.4 }, () => twiga(k, w, h - 0.1, seed + (ry ? 1 : 0), y => half(y + 0.4)[side] + 0.06));
    } else if (art === 'zebra') zebra(k, P, Math.min(5.2, H - 2.3), seed);
    else if (KANGA_IDS.includes(art) && H > 5)
      for (let j = 0; j < 8; j++) {
        const long = j === 3 || j === 7,
          wide = j === 1 || j === 5;
        k.panel('kanga:' + art, P(j, 1.1, 0.014), P(j + 1, 1.1, 0.014), P(j + 1, 3.0, 0.014), P(j, 3.0, 0.014), {
          crop: long ? [0, 0, 1, 1] : wide ? [0.22, 0, 0.78, 1] : [0, 0, 0.1, 1],
          gloss: -0.4,
        });
      }
  }
  return k;
}
/** The line itself, any length: rails, ballast and sleepers, on an embankment where the ground is near and on a viaduct where it is not.
 *  path: points along the top of the rails. ground(x, z): height of the land. cross: [[x, z], ...] places where a road goes under; a span is centred on each.
 *  Add .group to the scene and call update(cameras) once a frame. .path is ready to hand to Train. .piers lists { x, y, z, h }. */
export class Railway {
  constructor({ path, ground = () => 0, span = 32, cross = [], art = true, seed = 1, embank = 3.6 } = {}) {
    const P = (this.path = path instanceof RailPath ? path : new RailPath(path)),
      L = P.length,
      v = new THREE.Vector3(),
      v3 = new THREE.Vector3(),
      clear = s => {
        P.at(s, v);
        return v.y - ground(v.x, v.z);
      };
    this.batch = new Batch({ name: 'railway' });
    this.group = this.batch.group;
    this.piers = [];
    const N = Math.ceil(L / 4),
      high = [];
    for (let i = 0; i <= N; i++) high.push(clear(Math.min(L, i * 4)) > embank);
    const runs = [];
    for (let i = 0; i <= N; i++)
      if (high[i]) {
        const l = runs.at(-1);
        if (l && i * 4 - l[1] < 44) l[1] = i * 4;
        else runs.push([i * 4, i * 4]);
      }
    const spans = runs.filter(r => r[1] - r[0] > 12).map(([a, b]) => [Math.max(0, a - 8), Math.min(L, b + 8)]),
      near = cross
        .map(([x, z]) => {
          let best = 0,
            d0 = 1e18;
          for (let s = 0; s <= L; s += 2) {
            P.at(s, v);
            const d = (v.x - x) ** 2 + (v.z - z) ** 2;
            if (d < d0) {
              d0 = d;
              best = s;
            }
          }
          return best;
        })
        .sort((a, b) => a - b);
    const stops = [];
    for (const [a, b] of spans) {
      const fix = [a, ...near.filter(s => s > a + 10 && s < b - 10).flatMap(s => [s - span / 2, s + span / 2]), b];
      for (let i = 0; i < fix.length - 1; i++) {
        const l = fix[i + 1] - fix[i],
          n = Math.max(1, Math.round(l / span));
        for (let j = i ? 0 : 1; j < n; j++) stops.push(fix[i] + (l * j) / n);
      }
    }
    // pieces of about 128 m, each a prop with two levels
    const cuts = [0];
    for (const [a, b] of spans) cuts.push(a, b);
    cuts.push(L);
    const parts = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i],
        b = cuts[i + 1],
        n = Math.max(1, Math.round((b - a) / 128));
      if (b - a > 0.5) for (let j = 0; j < n; j++) parts.push([lerp(a, b, j / n), lerp(a, b, (j + 1) / n), i % 2 === 1]);
    }
    parts.forEach(([a, b, up], q) => {
      const c = P.at((a + b) / 2, v3).toArray(),
        loc = p => [p[0] - c[0], p[1] - c[1], p[2] - c[2]],
        mine = stops.filter(s => s >= a && s < b);
      const draw = lod => k => {
        const pts = P.points([8, 22, 44][lod], a, b).map(loc),
          prof = up ? TOP : BANK,
          m = prof.length,
          from = k.P.length;
        let n = 0;
        const r = rng(seed * 7 + q);
        k.paint(CONC, { gloss: -0.5 }).sweep(prof, pts, { ring: up, crease: 30 });
        const col = up ? j => (isBed(j) ? '#857362' : j > 13 || j < 3 ? '#c0b196' : CONC) : j => (j === 0 || j === 4 ? '#a5673a' : '#857362');
        k.faces(from, (x, y, z, cc) => {
          cc.set(col(((n++ / 2) | 0) % (up ? m : m - 1)));
        });
        for (const s of [-1, 1]) {
          k.paint('#8b5a3a', { gloss: 0.1 }).sweep(
            [
              [-0.07, -0.17],
              [-0.036, -0.12],
              [-0.036, -0.004],
              [0.036, -0.004],
              [0.036, -0.12],
              [0.07, -0.17],
            ].map(([x, y]) => [x + s * 0.75, y]),
            pts,
            { crease: 30 },
          );
          k.paint('#d6d2ca', { gloss: 0.85 }).sweep(
            [
              [-0.03, 0],
              [0.03, 0],
            ].map(([x, y]) => [x + s * 0.75, y]),
            pts,
          );
          if (up && !lod) {
            k.paint(STEEL, { gloss: 0.3 }).sweep(
              [
                [-0.03, 1.18],
                [0, 1.22],
                [0.03, 1.18],
                [0, 1.14],
              ].map(([x, y]) => [x + s * 3.5, y]),
              pts,
              { ring: true },
            );
            for (let d = a + 1; d < b; d += 4) this.on(k, c, d, () => k.box(0.05, 0.5, 0.05, { x: s * 3.5, y: 0.68 }));
          }
        }
        if (!lod)
          for (let d = a; d < b; d += 0.72)
            this.on(k, c, d, () => {
              k.paint('#b3a894', { gloss: -0.4, jitter: 0.1 }).raw(
                [
                  -1.25, -0.09, 0.12, 1.25, -0.09, 0.12, 1.25, -0.09, -0.12, -1.25, -0.09, 0.12, 1.25, -0.09, -0.12, -1.25, -0.09, -0.12, -1.25, -0.2,
                  0.15, 1.25, -0.2, 0.15, 1.25, -0.09, 0.12, -1.25, -0.2, 0.15, 1.25, -0.09, 0.12, -1.25, -0.09, 0.12, 1.25, -0.2, -0.15, -1.25, -0.2,
                  -0.15, -1.25, -0.09, -0.12, 1.25, -0.2, -0.15, -1.25, -0.09, -0.12, 1.25, -0.09, -0.12,
                ],
                { crease: 1 },
              );
            });
        for (const s of mine)
          this.on(k, c, s, p => {
            const g = ground(p.x, p.z),
              H = Math.max(1.5, p.y - 3.0 - g),
              i = stops.indexOf(s),
              kind = !art ? null : ['twiga', 'zebra', KANGA_IDS[(i * 3 + seed) % KANGA_IDS.length], null][(i * 5 + seed) % 4];
            k.group({ y: -3.0 - H }, () => pier(k, H, { lod, art: lod > 1 ? null : kind, seed: i + seed }));
            if (!lod) {
              k.paint('#4a4038');
              for (const e of [-1, 1]) k.box(0.02, 1.5, 0.07, { x: e * 3.625, y: -0.81 });
              k.box(3, 0.5, 1.4, { y: -3.2 });
              this.piers.push({ x: p.x, y: g, z: p.z, h: H });
            }
          });
        if (up)
          for (const e of [a, b])
            if (spans.some(q2 => Math.abs(q2[0] - e) < 0.1 || Math.abs(q2[1] - e) < 0.1))
              this.on(k, c, e, () => {
                k.paint(mix(CONC, '#8a6a4a', 0.18), { gloss: -1 })[lod ? 'box' : 'block'](8.2, 6.4, 3.4, { b: 0.2, y: -6.7, z: 0 });
              });
        void r;
      };
      this.batch.add(
        prop([
          [draw(0), 150],
          [draw(1), 1400],
          [draw(2), 1e6],
        ]),
        { x: c[0], y: c[1], z: c[2] },
      );
    });
  }
  /** Draw something at distance s along the line, square to it. c: local origin. */
  on(k, c, s, fn) {
    const P = this.path,
      a = P.at(Math.max(0, s - 1), new THREE.Vector3()),
      b = P.at(Math.min(P.length, s + 1), new THREE.Vector3()),
      p = P.at(s, new THREE.Vector3()),
      d = b.sub(a);
    k.group({ x: p.x - c[0], y: p.y - c[1], z: p.z - c[2], ry: Math.atan2(-d.x, -d.z) }, () => fn(p));
  }
  update(cams) {
    this.batch.update(cams);
  }
  dispose() {
    this.batch.dispose();
  }
}

// ---------------------------------------------------------------- bush places
const sheet = (k, a, b, c, d, color, crop) => k.panel('mabati', a, b, c, d, { color, gloss: 0.12, crop });
/** Ranger post: a stone and lime house under an iron roof, with a radio mast, a water tank and the reserve's sign. */
export function rangerPost({ seed = 1 } = {}) {
  const roof = ['#6f9468', '#c9683c', '#7a98a8'][seed % 3],
    W = 9.6,
    D = 6.2,
    H = 3.1,
    V = 2.7;
  const draw = lod => k => {
    const r = rng(seed * 19);
    k.paint(STONE, { gloss: -1 })[lod ? 'box' : 'block'](W + 1.4, 0.46, D + V + 1, { b: 0.08, y: 0, z: -D / 2 + V / 2 - 0.1 });
    k.group({ y: 0.46 }, () => {
      const doors = lod > 1 ? [] : [archPts(-0.4, 0, 1.15, 2.15, 'flat')],
        win = lod > 1 ? [] : [archPts(-3.2, 1.0, 1.3, 1.15, 'flat'), archPts(2.6, 1.0, 1.7, 1.15, 'flat')],
        out = [
          [-W / 2, -0.9],
          [W / 2, -0.9],
          [W / 2, H],
          [-W / 2, H],
        ];
      k.paint('#ecdcbc', { gloss: -0.9 }).wall(out, [...doors.map(d => d.map(([x, y]) => [x, y - 0.3])), ...win], { deep: 0.22 });
      k.paint('#e2d0ad', { gloss: -0.9 }).box(W, H, D - 0.3, { z: -D / 2 - 0.15 });
      k.paint(STONE, { gloss: -1 });
      for (const [x0, x1] of [
        [-W / 2, -1.02],
        [0.24, W / 2],
      ])
        k.box(x1 - x0, 0.85, 0.12, { x: (x0 + x1) / 2, z: 0.06 });
      if (lod < 2) {
        k.paint('#5a3a20');
        planeAt(k, 1.2, 2.2, { x: -0.4, y: 1.05, z: -0.2 });
        k.panel('planks', [-0.97, 0, -0.16], [0.17, 0, -0.16], [0.17, 2.12, -0.16], [-0.97, 2.12, -0.16], { color: '#4f8a72' });
        for (const [x, w] of [
          [-3.2, 1.3],
          [2.6, 1.7],
        ]) {
          k.paint('#8a5a26', { glow: -5 });
          planeAt(k, w, 1.15, { x, y: 1.57, z: -0.18 });
          if (!lod) {
            k.paint('#f2e6cc');
            k.box(0.05, 1.15, 0.05, { x, y: 1.0, z: -0.12 }).box(w, 0.05, 0.05, { x, y: 1.55, z: -0.12 });
            for (const s of [-1, 1])
              k.panel(
                'planks',
                [x + s * (w / 2 + 0.3) - 0.28, 0.98, 0.05],
                [x + s * (w / 2 + 0.3) + 0.28, 0.98, 0.05],
                [x + s * (w / 2 + 0.3) + 0.28, 2.18, 0.05],
                [x + s * (w / 2 + 0.3) - 0.28, 2.18, 0.05],
                { color: '#4f8a72' },
              );
          }
        }
      }
      // roof: hipped iron over the house, a lean-to over the veranda
      const y0 = H - 0.05,
        y1 = H + 1.75,
        a = W / 2 + 0.5,
        z0 = 0.25,
        z1 = -D - 0.5,
        zr = -D / 2 - 0.1,
        m = W / 2 - 2;
      sheet(k, [-a, y0, z0], [a, y0, z0], [m, y1, zr], [-m, y1, zr], roof, [0, 0, 1, 0.8]);
      sheet(k, [a, y0, z1], [-a, y0, z1], [-m, y1, zr], [m, y1, zr], roof, [0, 0, 1, 0.8]);
      sheet(k, [a, y0, z0], [a, y0, z1], [m, y1, zr], [m, y1, zr - 0.01], roof, [0, 0, 0.6, 0.8]);
      sheet(k, [-a, y0, z1], [-a, y0, z0], [-m, y1, zr], [-m, y1, zr - 0.01], roof, [0, 0, 0.6, 0.8]);
      sheet(
        k,
        [-a + 0.1, H - 0.72, V + 0.35],
        [a - 0.1, H - 0.72, V + 0.35],
        [a - 0.1, y0 - 0.02, z0 - 0.1],
        [-a + 0.1, y0 - 0.02, z0 - 0.1],
        mix(roof, '#ffffff', 0.12),
        [0, 0, 1, 0.6],
      );
      k.paint('#3a2a1c').raw(
        [
          -a,
          y0 - 0.04,
          z0,
          a,
          y0 - 0.04,
          z1,
          a,
          y0 - 0.04,
          z0,
          -a,
          y0 - 0.04,
          z0,
          -a,
          y0 - 0.04,
          z1,
          a,
          y0 - 0.04,
          z1,
          -a,
          H - 0.76,
          V + 0.35,
          a,
          y0 - 0.06,
          0,
          a,
          H - 0.76,
          V + 0.35,
          -a,
          H - 0.76,
          V + 0.35,
          -a,
          y0 - 0.06,
          0,
          a,
          y0 - 0.06,
          0,
        ],
        { crease: 1 },
      );
      if (lod > 1) return;
      k.paint(mix(roof, '#ffffff', 0.3), { gloss: 0.2 });
      k.tube(
        [
          [-m, y1 + 0.02, zr],
          [m, y1 + 0.02, zr],
        ],
        0.08,
        { sides: 4, seg: 1 },
      );
      k.paint(TIMBER, { gloss: -0.6 });
      for (let i = 0; i < 5; i++) {
        const x = lerp(-W / 2 + 0.1, W / 2 - 0.1, i / 4);
        if (lod) k.box(0.16, H - 0.75, 0.16, { x, z: V });
        else {
          k.tube(
            [
              [x, -0.1, V],
              [x + r.range(-0.04, 0.04), 1.1, V + r.range(-0.03, 0.03)],
              [x, H - 0.8, V],
            ],
            [0.1, 0.075],
            { sides: 6, seg: 3, cap: false },
          );
          bar(k, [x, 1.7, V], [x + 0.5, H - 0.82, V], 0.045, 4);
          bar(k, [x, 1.7, V], [x - 0.5, H - 0.82, V], 0.045, 4);
        }
      }
      k.box(W + 0.3, 0.12, 0.12, { y: H - 0.86, z: V });
      k.paint('#8a6a48', { gloss: -0.4 });
      if (!lod)
        for (const [x0, x1] of [
          [-W / 2, -2.4],
          [2.4, W / 2],
        ])
          for (const y of [0.5, 0.92]) bar(k, [x0, y, V], [x1, y, V], 0.045, 5);
      if (!lod) {
        k.paint(TIMBER, { gloss: -0.3 }).block(2, 0.08, 0.42, { b: 0.02, x: 2.7, y: 0.46, z: 0.5 });
        for (const s of [-0.8, 0.8]) k.box(0.08, 0.46, 0.36, { x: 2.7 + s, z: 0.5 });
        k.group({ x: -3.3, y: 0.62, z: 0.3 }, () => {
          k.paint(TIMBER).block(1.5, 1.02, 0.07, { b: 0.02, y: 0.9 });
          k.print('ws:poster', 0.52, 0.78, { x: -0.36, y: 1.42, z: 0.045 });
          k.print('kanga:jua', 0.7, 0.46, { x: 0.3, y: 1.55, z: 0.045 });
        });
        bulb(k, -0.4, 2.5, 0.12, 0.1, '#ffcf8a', -9);
        jar(k, 4.2, 0, 2.2, 0.9);
        jar(k, 3.7, 0, 2.35, 0.6, 0, '#8a5a3a');
        crate(k, -4.2, 0, 0.5, 0.7, r);
        k.lamplight(-0.4, 2.4, 0.5, { r: 3.4, k: 0.95 });
        k.paint('#12202c', { gloss: 0.9 });
        k.group({ x: 2.6, y: H + 0.74, z: -0.95, rx: -1.03 }, () => {
          k.block(1.9, 1.2, 0.06, { b: 0.02 });
          k.paint('#3a4a5a');
          for (let i = 1; i < 4; i++) k.box(0.02, 1.18, 0.01, { x: -0.95 + i * 0.475, z: 0.036 });
        });
      }
    });
    if (lod > 1) {
      k.paint(red).box(0.18, 13, 0.18, { x: -7.2, z: -3 });
      return;
    }
    // tank on a stand, radio mast, flag, sign
    k.group({ x: 6.6, z: -3.4 }, () => {
      k.paint(OLDWOOD, { gloss: -0.5 });
      for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) k.box(0.16, 1.9, 0.16, { x, z });
      k.box(1.9, 0.12, 1.9, { y: 1.9 });
      k.paint('#22262c', { gloss: 0.25 }).lathe(
        lod
          ? [
              [0.86, 2],
              [0.86, 3.6],
              [0.3, 3.95],
              [0, 3.95],
            ]
          : [
              [0.84, 2.02],
              [0.88, 2.2],
              [0.84, 2.3],
              [0.88, 2.55],
              [0.84, 2.65],
              [0.88, 2.9],
              [0.84, 3.0],
              [0.88, 3.25],
              [0.84, 3.4],
              [0.8, 3.6],
              [0.34, 3.9],
              [0.3, 4.02],
              [0, 4.02],
            ],
        { seg: lod ? 8 : 14 },
      );
      k.paint('#3a6a9a');
      bar(k, [0.88, 2.3, 0], [0.95, 0.3, 0.2], 0.035, 4);
    });
    k.group({ x: -7.2, z: -3 }, () => {
      if (lod) {
        k.paint('#c9584a');
        bar(k, [0, 0, 0], [0, 14, 0], 0.12, 4);
      } else mast(k, [0, 0, 0], [0, 14, 0], 0.5, 0.3, 10, 0.035, red, chalk);
      k.paint(STEEL);
      if (!lod)
        for (let i = 0; i < 3; i++) {
          const a = (i * TAU) / 3 + 0.4;
          k.cable([0, 11, 0], [Math.cos(a) * 5, 0, Math.sin(a) * 5], 0.15, 0.014);
        }
      bulb(k, 0, 14.2, 0, 0.13, '#ff3020', -10);
    });
    k.group({ x: 5.9, z: 4.8, ry: -0.16 }, () => {
      k.paint(TIMBER, { gloss: -0.6 });
      for (const x of [-1.7, 1.7])
        k.tube(
          [
            [x, -0.2, -0.06],
            [x * 1.01, 2.7, -0.06],
          ],
          [0.13, 0.1],
          { sides: lod ? 4 : 7, seg: 1 },
        );
      const a = 3.2,
        h = a / aspectOf('sign:hifadhi');
      k.block(a + 0.16, h + 0.16, 0.08, { b: 0.03, y: 1.0, z: -0.01 });
      k.print('sign:hifadhi', a, h, { y: 1.08 + h / 2, z: 0.036, glow: -0.4 });
    });
    k.paint(chalk).cyl(0.035, 0.05, 6.4, { x: -5.6, z: 3.6, seg: lod ? 4 : 7 });
    k.cloth('flag:rally', 1.7, 1.13, { kind: 'flag', x: -5.55, y: 5.7, z: 3.6, seg: lod ? [3, 1] : [8, 3] });
    k.ground(1.1, 0.35);
  };
  return prop(
    [
      [draw(0), 90],
      [draw(1), 300],
      [draw(2), 1600],
    ],
    { material: structMaterial({ cloth: true }) },
  );
}
/** Steel water tower with a painted tank, about 12 m. */
export function waterTower({ seed = 1 } = {}) {
  const H = 8.4,
    R = 2.2,
    col = ['#d9d2c0', '#c9683c', '#5f93a8'][seed % 3];
  const draw = lod => k => {
    if (lod) {
      k.paint('#7d6a58');
      for (const x of [-1, 1]) for (const z of [-1, 1]) bar(k, [x * 1.9, 0, z * 1.9], [x * 1.35, H, z * 1.35], 0.1, 3);
      if (lod < 2)
        for (const y of [2.8, 5.6]) {
          const w = lerp(1.9, 1.35, y / H);
          for (const s of [-1, 1]) {
            k.box(w * 2, 0.09, 0.09, { y, z: s * w });
            k.box(0.09, 0.09, w * 2, { y, x: s * w });
          }
        }
    } else mast(k, [0, 0, 0], [0, H, 0], 3.8, 2.7, 4, 0.11, '#7d6a58', '#8a7866');
    k.paint('#5a4a3c').cyl(R + 0.35, R + 0.35, 0.14, { y: H, seg: lod ? 8 : 18 });
    k.paint(col, { gloss: -0.6 }).lathe(
      [
        [R, H + 0.14],
        [R, H + 3.0],
        [R + 0.12, H + 3.05],
        [0.2, H + 3.9],
        [0, H + 3.95],
      ],
      { seg: lod ? 9 : 22 },
    );
    if (lod > 1) return;
    for (const a of [0.4, 0.4 + Math.PI])
      k.group({ ry: a }, () =>
        k.print('truck:maji', 4.6, 1.7, {
          y: H + 1.55,
          z: R + 0.02,
          gloss: -0.4,
          seg: [lod ? 4 : 10, 1],
          curve: v => {
            const t = v.x / (R + 0.02);
            v.x = Math.sin(t) * (R + 0.02);
            v.z = (Math.cos(t) - 1) * (R + 0.02);
          },
        }),
      );
    k.paint('#3f6a8a', { gloss: 0.2 });
    k.tube(
      [
        [0, H, 0],
        [0, 1.2, 0],
        [0, 0.5, 0.4],
        [0, 0.4, 3.0],
      ],
      0.1,
      { sides: lod ? 4 : 7, seg: lod ? 3 : 8 },
    );
    if (lod) return;
    k.paint(mix(col, '#7a3a1c', 0.4), { gloss: -0.6 });
    for (const y of [0.75, 1.5, 2.25]) k.torus(R + 0.01, 0.035, { y: H + y, rx: Math.PI / 2, seg: 22, sides: 4 });
    k.paint(STEEL, { gloss: 0.3 });
    for (const x of [-0.22, 0.22]) bar(k, [x, 0, 2.15], [x, H + 3.2, 2.3], 0.028, 4);
    for (let i = 0; i < 24; i++) k.box(0.44, 0.03, 0.03, { y: 0.4 + i * 0.47, z: lerp(2.15, 2.3, i / 24) });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      bar(k, [Math.cos(a) * (R + 0.3), H + 0.1, Math.sin(a) * (R + 0.3)], [Math.cos(a) * (R + 0.3), H + 1.0, Math.sin(a) * (R + 0.3)], 0.02, 3);
    }
    k.torus(R + 0.3, 0.025, { y: H + 1.0, rx: Math.PI / 2, seg: 24, sides: 3 });
    for (const x of [-1.9, 1.9]) for (const z of [-1.9, 1.9]) k.paint(CONC, { gloss: -0.8 }).block(0.7, 0.4, 0.7, { b: 0.05, x, z });
    k.ground(1.4, 0.4);
  };
  return prop([
    [draw(0), 90],
    [draw(1), 300],
    [draw(2), 2200],
  ]);
}
/** Borehole with a wind pump: the wheel turns with the wind, water runs into a trough for the animals. update(dt, t). */
export class WindPump {
  constructor() {
    const H = 9,
      k = new PaintKit();
    mast(k, [0, 0, 0], [0, H, 0], 2.5, 0.34, 7, 0.055, '#9aa0a6', '#a9aeb2');
    k.paint('#7d6a58');
    bar(k, [0, 0.2, 0], [0, H, 0], 0.035, 5);
    k.paint(OLDWOOD, { gloss: -0.5 }).block(1.5, 0.1, 1.5, { b: 0.02, y: H * 0.72 });
    k.paint(CONC, { gloss: -0.9 }).cyl(0.5, 0.55, 0.45, { seg: 10 });
    k.paint('#3f6a8a', { gloss: 0.2 }).tube(
      [
        [0, 0.7, 0],
        [0.8, 0.8, 0.2],
        [1.9, 0.95, 0.5],
        [2.3, 0.95, 0.6],
        [2.45, 0.75, 0.65],
      ],
      0.06,
      { sides: 6, seg: 9 },
    );
    k.group({ x: 3.6, z: 0.9, ry: -0.3 }, () => {
      k.paint(CONC, { gloss: -0.9 }).block(4.6, 0.62, 1.5, { b: 0.06, no: 't' });
      k.paint('#6f6456').box(4.3, 0.02, 1.2, { y: 0.3 });
      k.paint('#3f8a9a', { gloss: 1 }).box(4.26, 0.02, 1.16, { y: 0.47 });
      k.paint(CONC, { gloss: -0.8 });
      for (const s of [-1, 1]) {
        k.block(4.6, 0.1, 0.16, { b: 0.03, y: 0.58, z: s * 0.67 });
        k.block(0.16, 0.1, 1.5, { b: 0.03, x: s * 2.22, y: 0.58 });
      }
    });
    k.paint('#6b4a34', { gloss: 0.35 }).geo(new THREE.CircleGeometry(2.6, 16), { rx: -Math.PI / 2, x: 3.2, y: 0.025, z: 1.4, s: [1.5, 1, 1] });
    k.ground(1, 0.4);
    this.group = new THREE.Group();
    this.group.add(solid(k.build()));
    const h = new PaintKit();
    h.paint('#8a4a2a', { gloss: 0.2 }).block(0.4, 0.4, 0.9, { b: 0.08, base: false });
    bar(h, [0, 0, 0.3], [0, 0.05, 2.4], 0.03, 4);
    h.paint('#d9d2c0', { gloss: 0.2 }).slab(
      [
        [0, -0.5],
        [1.1, -0.75],
        [1.35, 0],
        [1.1, 0.75],
        [0, 0.5],
      ],
      0.02,
      { ry: -Math.PI / 2, y: 0.05, z: 2.1 },
    );
    for (const s of [1, -1]) h.print('kikoi', 0.9, 0.62, { ry: (s * Math.PI) / 2, x: s * 0.022 - 0.01, y: 0.05, z: 2.75 });
    this.head = solid(h.build());
    this.head.position.y = H + 0.15;
    this.group.add(this.head);
    const w = new PaintKit(),
      n = 18;
    w.paint('#c9ced2', { gloss: 0.35, jitter: 0.08 });
    for (let i = 0; i < n; i++)
      w.group({ rz: (i / n) * TAU }, () => {
        w.raw(
          [
            -0.09, 0.5, 0.03, 0.09, 0.5, -0.05, 0.24, 1.75, -0.1, -0.09, 0.5, 0.03, 0.24, 1.75, -0.1, -0.22, 1.75, 0.06, 0.09, 0.5, -0.05, -0.09, 0.5,
            0.03, -0.22, 1.75, 0.06, 0.09, 0.5, -0.05, -0.22, 1.75, 0.06, 0.24, 1.75, -0.1,
          ],
          { crease: 1 },
        );
      });
    w.paint(red, { gloss: 0.3 })
      .torus(1.32, 0.025, { sides: 4, seg: 24 })
      .torus(0.62, 0.025, { sides: 4, seg: 16 })
      .cyl(0.14, 0.14, 0.3, { rx: Math.PI / 2, z: -0.15, seg: 8 });
    this.wheel = solid(w.build());
    this.wheel.position.z = -0.62;
    this.head.add(this.wheel);
    this.a = 0;
    this.update(0, 0);
  }
  update(dt, t) {
    const w = G.uWind.value;
    this.a += dt * (0.4 + 3.4 * w.z) * (0.8 + 0.2 * Math.sin(t * 0.7));
    this.wheel.rotation.z = this.a;
    this.head.rotation.y = Math.atan2(w.x, w.y) + 0.12 * Math.sin(t * 0.4);
  }
  dispose() {
    this.group.traverse(o => o.geometry?.dispose());
  }
}
/** Yaw that turns a prop's +X down the wind (for windsocks). */
export const downwind = () => Math.atan2(-G.uWind.value.y, G.uWind.value.x);
/** Airstrip windsock on a striped pole. Plant it with ry: downwind(). */
export function windsock({ h = 6 } = {}) {
  const draw = lod => k => {
    for (let i = 0; i < 6; i++) k.paint(i % 2 ? chalk : red, { gloss: 0.2 }).cyl(0.055, 0.06, h / 6, { y: (i * h) / 6, seg: lod ? 4 : 8 });
    k.paint(STEEL).torus(0.42, 0.025, { ry: Math.PI / 2, x: 0.5, y: h - 0.2, seg: 12, sides: 3 });
    bar(k, [0, h - 0.2, 0], [0.5, h - 0.2, 0], 0.025, 4);
    const n = lod ? 5 : 10,
      m = lod ? 6 : 10,
      pos = [],
      cl = [],
      ix = [],
      L = 3.1;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const s = i / n,
          a = (j / m) * TAU,
          r = lerp(0.42, 0.17, s);
        pos.push(0.5 + s * L, h - 0.2 + Math.sin(a) * r, Math.cos(a) * r);
        cl.push(1, s * L, 0, 0);
      }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = i * (m + 1) + j;
        ix.push(a, a + 1, a + m + 2, a, a + m + 2, a + m + 1);
      }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('q', new THREE.Float32BufferAttribute(cl, 4));
    g.setIndex(ix);
    g.computeVertexNormals();
    g = g.toNonIndexed();
    const Q = g.attributes.q.array;
    g.deleteAttribute('q');
    const from = k.P.length;
    k.paint('#ff7a1a');
    k.emit(g, {}, null, null, Q);
    k.pad();
    let f = 0;
    k.faces(from, (x, y, z, c) => {
      if (((f++ / (2 * m)) | 0) % (lod ? 2 : 4) >= (lod ? 1 : 2)) c.set(chalk);
    });
    if (!lod) {
      k.paint('#e8e0cf', { gloss: -0.6 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        k.ball(0.22, { x: Math.cos(a) * 1.3, y: 0.06, z: Math.sin(a) * 1.3, ico: 0, s: [1, 0.7, 1.1] });
      }
    }
    k.ground(0.6, 0.35);
  };
  return prop(
    [
      [draw(0), 90],
      [draw(1), 700],
    ],
    { material: structMaterial({ cloth: true }) },
  );
}
/** Road sign on posts. name: any warn: sign: or road: print. style: 'wood' or 'steel'. w: board width (each kind has its own default). */
export function roadSign({ name = 'warn:tembo', style = 'wood', w } = {}) {
  const kind = name.split(':')[0],
    W = w || { warn: 1.05, sign: 3.4, road: 3.8 }[kind] || 2.4,
    h = W / aspectOf(name),
    y0 = { warn: 1.05, sign: 1.1, road: 2.3 }[kind] || 1.2,
    two = W > 1.5,
    wood = style === 'wood';
  const draw = lod => k => {
    k.paint(wood ? TIMBER : '#a9afb5', { gloss: wood ? -0.6 : 0.35 });
    for (const x of two ? [-W * 0.36, W * 0.36] : [0]) {
      if (lod) k.box(0.13, y0 + h * 0.8, 0.1, { x, z: -0.1 });
      else if (wood)
        k.tube(
          [
            [x, -0.2, -0.11],
            [x + 0.02, y0 + h + 0.12, -0.11],
          ],
          [0.09, 0.07],
          { sides: 7, seg: 1 },
        );
      else k.cyl(0.055, 0.055, y0 + h + 0.05, { x, z: -0.09, seg: 8 });
    }
    k.paint(wood ? '#5f3d22' : '#8f98a3', { gloss: wood ? -0.4 : 0.3 });
    if (lod) k.box(W + 0.06, h + 0.06, 0.04, { y: y0 - 0.03, z: -0.03 });
    else k.block(W + 0.1, h + 0.1, 0.06, { b: 0.02, y: y0 - 0.05, z: -0.034 });
    k.print(name, W, h, { y: y0 + h / 2, z: 0.004, glow: -0.5 });
    k.ground(0.7, 0.4);
  };
  return prop([
    [draw(0), 70],
    [draw(1), 420],
  ]);
}

// ---------------------------------------------------------------- Moto: the power station
const SILVER = '#c6cbd2',
  frameAt = (P, s, t, r) => {
    P.at(Math.min(P.length, s + 0.6), t);
    P.at(Math.max(0, s - 0.6), r);
    t.sub(r).setY(0).normalize();
    r.set(-t.z, 0, t.x);
  };
/** Steam pipes that run beside the road, with expansion loops, saddles and flanges. path: points on the ground along the middle of the bundle (Vector3 or [x, y, z]).
 *  n pipes of radius r; a loop every `loop` metres that rises `lift` and steps out `out` to the right (negative: left). portals: distances where the bundle climbs 7.4 m to let a side road under.
 *  .group, update(cameras), .vents: Vector3[] where a little steam should leak. */
export class SteamPipes {
  constructor({ path, n = 3, r = 0.42, loop = 72, lift = 2.6, out = 3.2, h = 1.15, portals = [], seed = 1 } = {}) {
    const P = (this.path = path instanceof RailPath ? path : new RailPath(path)),
      L = P.length,
      R = rng(seed * 53),
      gap = r * 2.7,
      T = new THREE.Vector3(),
      N = new THREE.Vector3(),
      V = new THREE.Vector3();
    this.batch = new Batch({ name: 'steam-pipes' });
    this.group = this.batch.group;
    this.vents = [];
    const loops = [];
    for (let s = loop * 0.5; s < L - 16; s += loop) if (!portals.some(q => Math.abs(q - s) < 24)) loops.push(s);
    // stations along the way: [s, side step, rise]
    const line = i => {
      const st = [[0, 0, 0]];
      const ev = [...loops.map(s => [s, 0]), ...portals.map(s => [s, 1])].sort((a, b) => a[0] - b[0]),
        e = (n - 1 - i) * gap;
      for (const [s, big] of ev) {
        const w = (big ? 10 : 3.2) + (out > 0 ? e : i * gap),
          up = (big ? 6.6 : lift) + e * 0.0 + i * gap * (big ? 0 : 0);
        if (big) st.push([s - w, 0, 0], [s - w, 0, up + e], [s + w, 0, up + e], [s + w, 0, 0]);
        else st.push([s - w, 0, 0], [s - w, out * 0.5, up], [s - w, out, up], [s + w, out, up], [s + w, out * 0.5, up], [s + w, 0, 0]);
      }
      st.push([L, 0, 0]);
      return st;
    };
    const at = (s, side, rise, i, o) => {
      P.at(clamp(s, 0, L), V);
      frameAt(P, s, T, N);
      return o
        .copy(V)
        .addScaledVector(N, side + (i - (n - 1) / 2) * gap)
        .add(new THREE.Vector3(0, h + r + rise, 0));
    };
    const cn = Math.max(1, Math.round(L / 90)),
      bands = ['#ff7a3a', '#ffd23a', '#7fc4d8', '#e0453a'];
    for (let c = 0; c < cn; c++) {
      const a = (L * c) / cn,
        b = (L * (c + 1)) / cn,
        o = P.at((a + b) / 2, new THREE.Vector3()).clone(),
        loc = p => [p.x - o.x, p.y - o.y, p.z - o.z];
      const draw = lod => k => {
        const v = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
          const st = line(i),
            pts = [];
          for (let j = 0; j < st.length; j++) {
            const [s, d, u] = st[j];
            if (j) {
              const [s0, d0, u0] = st[j - 1],
                len = s - s0;
              if (len > 9) {
                const m = Math.ceil(len / 9);
                for (let q = 1; q < m; q++) {
                  const t = q / m,
                    S = lerp(s0, s, t);
                  if (S > a - 0.01 && S < b + 0.01) pts.push([S, lerp(d0, d, t), lerp(u0, u, t), 1]);
                }
              }
            }
            if (s > a - 0.01 && s < b + 0.01) pts.push([s, d, u, 0]);
          }
          if (!pts.length || pts[0][0] > a + 0.1) {
            const f = st.findIndex(q => q[0] > a),
              p = st[f - 1],
              q = st[f],
              t = (a - p[0]) / (q[0] - p[0] || 1);
            pts.unshift([a, lerp(p[1], q[1], t), lerp(p[2], q[2], t), 1]);
          }
          if (pts.at(-1)[0] < b - 0.1) {
            const f = st.findIndex(q => q[0] >= b),
              p = st[f - 1],
              q = st[f],
              t = (b - p[0]) / (q[0] - p[0] || 1);
            pts.push([b, lerp(p[1], q[1], t), lerp(p[2], q[2], t), 1]);
          }
          // round the corners
          const W = pts.map(p => new THREE.Vector3(...loc(at(p[0], p[1], p[2], i, v)))),
            Q = [];
          W.forEach((p, j) => {
            const A = W[j - 1],
              B = W[j + 1];
            if (pts[j][3] || !A || !B || lod) {
              Q.push(p);
              return;
            }
            const c0 = Math.min(1.1, A.distanceTo(p) * 0.45),
              c1 = Math.min(1.1, B.distanceTo(p) * 0.45),
              x = p.clone().lerp(A, c0 / A.distanceTo(p)),
              y = p.clone().lerp(B, c1 / B.distanceTo(p));
            for (const t of [0, 0.33, 0.67, 1])
              Q.push(
                x
                  .clone()
                  .multiplyScalar((1 - t) ** 2)
                  .addScaledVector(p, 2 * t * (1 - t))
                  .addScaledVector(y, t * t),
              );
          });
          k.paint(SILVER, { gloss: 0.5 });
          k.tube(Q, r, { sides: lod ? 6 : 10, seg: Q.length - 1, straight: true, cap: false });
          if (lod) continue;
          k.paint(bands[i % 4], { gloss: 0.4 });
          W.forEach((p, j) => {
            const B = W[j + 1];
            if (!B) return;
            const d = B.clone().sub(p),
              l = d.length();
            if (l < 3) return;
            d.normalize();
            const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), 'YXZ'),
              put = (t, len, c2, rr) => {
                const m = p.clone().addScaledVector(d, t);
                k.paint(c2, { gloss: c2 === SILVER ? 0.65 : 0.35 }).cyl(rr, rr, len, {
                  x: m.x,
                  y: m.y,
                  z: m.z,
                  rx: e.x,
                  ry: e.y,
                  rz: e.z,
                  seg: 10,
                  open: c2 !== '#8f959e',
                });
              };
            put(l * 0.5, 0.2, '#8f959e', r * 1.2);
            if ((j + i) % 4 === 1) put(l * 0.22, 0.5, bands[i % 4], r * 1.015);
          });
        }
        // saddles
        for (let s = a + 4.5; s < b; s += 9) {
          if (loops.some(q => Math.abs(q - s) < 3.2 + n * gap + 0.6) || portals.some(q => Math.abs(q - s) < 10 + n * gap + 0.5)) continue;
          const p = loc(at(s, 0, 0, (n - 1) / 2, v));
          frameAt(P, s, T, N);
          k.group({ x: p[0], y: p[1] - r - h, z: p[2], ry: Math.atan2(-T.x, -T.z) }, () => {
            if (lod) {
              k.paint('#6d6862').box(n * gap + 0.4, h + 0.1, 0.3, {});
              return;
            }
            k.paint('#9a9086', { gloss: -0.8 }).block(n * gap + 0.9, 0.3, 0.9, { b: 0.05, y: -0.12 });
            k.paint('#4a5560', { gloss: 0.3 });
            for (const x of [-1, 1]) k.box(0.16, h - 0.1, 0.16, { x: x * ((n * gap) / 2 - 0.1), y: 0.1 });
            k.block(n * gap + 0.3, 0.18, 0.26, { b: 0.03, y: h - 0.14 });
          });
        }
        for (const q of [...loops, ...portals])
          if (q > a && q <= b) {
            const big = portals.includes(q),
              y0 = big ? 6.6 : lift,
              w = big ? 9 : 2.4;
            for (const e of [-w, w]) {
              const p = loc(at(q + e, big ? 0 : out, y0, (n - 1) / 2, v));
              frameAt(P, q + e, T, N);
              k.group({ x: p[0], y: p[1] - r - y0 - h, z: p[2], ry: Math.atan2(-T.x, -T.z) }, () => {
                k.paint('#4a5560', { gloss: 0.3 });
                for (const x of [-1, 1]) k.box(0.2, h + y0, 0.2, { x: x * ((n * gap) / 2) });
                k.box(n * gap + 0.4, 0.22, 0.26, { y: h + y0 - 0.2 });
                if (!lod) {
                  bar(k, [(-n * gap) / 2, 0.3, 0], [(n * gap) / 2, h + y0 - 0.3, 0], 0.05, 4);
                  bar(k, [(n * gap) / 2, 0.3, 0], [(-n * gap) / 2, h + y0 - 0.3, 0], 0.05, 4);
                }
              });
            }
          }
      };
      this.batch.add(
        prop([
          [draw(0), 90],
          [draw(1), 900],
        ]),
        { x: o.x, y: o.y, z: o.z },
      );
    }
    for (const s of loops)
      if (R.chance(0.6))
        this.vents.push(
          at(s + (R.chance(0.5) ? 3 : -3), out, lift, R.int(0, n - 1), new THREE.Vector3())
            .clone()
            .add(new THREE.Vector3(0, r + 0.1, 0)),
        );
  }
  update(cams) {
    this.batch.update(cams);
  }
  dispose() {
    this.batch.dispose();
  }
}
const wheelV = (k, x, y, z, r, col, o = {}) =>
  k.group({ x, y, z, ...o }, () => {
    k.paint(col, { gloss: 0.4 }).torus(r, r * 0.11, { sides: 5, seg: 16 });
    for (let i = 0; i < 3; i++) k.box(r * 1.9, r * 0.12, r * 0.12, { rz: (i * Math.PI) / 3, base: false });
    k.cyl(r * 0.16, r * 0.16, 0.3, { rx: Math.PI / 2, z: -0.15, seg: 7 });
  });
/** Valve station: a manifold with red hand wheels, gauges and a ladder platform. vents: places for steam, in the prop's own space. */
export function valveStation({ seed = 1 } = {}) {
  const draw = lod => k => {
    const s = lod ? 7 : 14;
    k.paint('#9a9086', { gloss: -0.8 })[lod ? 'box' : 'block'](7.2, 0.3, 3.6, { b: 0.06, y: -0.1 });
    k.paint(SILVER, { gloss: 0.5 }).cyl(0.55, 0.55, 6.6, { rz: Math.PI / 2, x: 3.3, y: 1.3, z: -0.7, seg: s });
    for (const e of [-1, 1]) k.ball(0.55, { x: e * 3.3, y: 1.3, z: -0.7, seg: s, rows: 5, s: [0.5, 1, 1] });
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 2;
      k.paint(SILVER, { gloss: 0.5 }).tube(
        [
          [x, 1.3, -0.7],
          [x, 1.3, 0.5],
          [x, 1.1, 0.9],
          [x, 0.1, 0.95],
        ],
        0.24,
        { sides: lod ? 5 : 9, seg: lod ? 3 : 8, cap: false },
      );
      if (lod) {
        k.paint(red).cyl(0.34, 0.34, 0.06, { x, y: 2.15, z: 0.2, seg: 8 });
        continue;
      }
      k.paint('#3f6f8f', { gloss: 0.35 }).block(0.62, 0.7, 0.62, { b: 0.1, x, y: 0.95, z: 0.1 });
      k.paint('#8f959e', { gloss: 0.4 });
      for (const z of [-0.28, 0.5]) k.cyl(0.4, 0.4, 0.12, { rx: Math.PI / 2, x, y: 1.3, z, seg: 12 });
      k.cyl(0.07, 0.07, 0.6, { x, y: 1.6, z: 0.1, seg: 6 });
      wheelV(k, x, 2.2, 0.1, 0.36, red, { rx: Math.PI / 2 });
      k.paint(chalk).cyl(0.14, 0.14, 0.06, { rx: Math.PI / 2, x: x + 0.5, y: 1.95, z: -0.24, seg: 12 });
      k.paint(ink).box(0.02, 0.11, 0.01, { x: x + 0.5, y: 1.95, z: -0.17, rz: 0.5 });
      k.paint('#8f959e');
      bar(k, [x + 0.5, 1.8, -0.4], [x + 0.5, 1.95, -0.24], 0.025, 4);
    }
    if (lod) return;
    k.paint(yolk, { gloss: 0.3 });
    for (const x of [-3.5, 3.5]) for (const z of [-1.6, 1.6]) bar(k, [x, 0.2, z], [x, 1.25, z], 0.035, 5);
    for (const y of [0.75, 1.22]) {
      bar(k, [-3.5, y, -1.6], [3.5, y, -1.6], 0.03, 4);
      for (const x of [-3.5, 3.5]) bar(k, [x, y, -1.6], [x, y, 1.6], 0.03, 4);
    }
    k.print('warn:mvuke', 0.7, 0.84, { x: 2.9, y: 0.95, z: 1.65, glow: -0.5 });
    k.ground(0.8, 0.4);
  };
  return {
    ...prop([
      [draw(0), 70],
      [draw(1), 420],
    ]),
    vents: [new THREE.Vector3(-2, 2.4, 0.1), new THREE.Vector3(2.6, 1.9, -0.7)],
  };
}
/** Well head with its twin silencers, which breathe steam. vents: the tops of the silencers. */
export function wellhead() {
  const draw = lod => k => {
    const s = lod ? 8 : 16;
    k.paint('#8f867c', { gloss: -0.9 })[lod ? 'box' : 'block'](9, 0.4, 6, { b: 0.08, y: -0.15 });
    for (const x of [-1.5, 1.5]) {
      k.paint(SILVER, { gloss: -0.55 }).cyl(1.25, 1.35, 5.4, { x, y: 0.25, z: -0.8, seg: s, open: true });
      k.paint('#3a3d44').geo(new THREE.CircleGeometry(1.18, s), { rx: -Math.PI / 2, x, y: 5.3, z: -0.8 });
      k.paint('#8a8f98', { gloss: 0.3 });
      for (const y of [0.5, 2.0, 3.6, 5.5]) k.torus(1.3 - 0.02 * y, 0.07, { x, y, z: -0.8, rx: Math.PI / 2, seg: s, sides: 4 });
    }
    k.paint('#b5532c', { gloss: 0.3 }).cyl(0.32, 0.4, 1.7, { x: 0, z: 2.0, y: 0.2, seg: s / 2 });
    k.block(0.9, 0.7, 0.9, { b: 0.1, y: 1.6, z: 2.0 });
    k.paint(SILVER, { gloss: 0.5 }).tube(
      [
        [0, 2.0, 2.0],
        [0, 2.9, 1.7],
        [0, 3.1, 0.8],
        [0, 3.0, -0.4],
      ],
      0.3,
      { sides: s / 2, seg: 7 },
    );
    if (lod) return;
    wheelV(k, 0.72, 1.95, 2.0, 0.34, yolk, { ry: Math.PI / 2 });
    wheelV(k, 0, 2.75, 2.35, 0.3, red, { rx: -0.5 });
    k.paint(yolk, { gloss: 0.3 });
    for (let i = 0; i < 10; i++) {
      const a = [
          [-4.3, 2.8],
          [-1.5, 2.8],
          [1.5, 2.8],
          [4.3, 2.8],
          [4.3, 0],
          [4.3, -2.8],
          [1.5, -2.8],
          [-1.5, -2.8],
          [-4.3, -2.8],
          [-4.3, 0],
        ],
        p = a[i],
        q = a[(i + 1) % 10];
      bar(k, [p[0], 0.2, p[1]], [p[0], 1.3, p[1]], 0.035, 4);
      if (i !== 1) for (const y of [0.8, 1.28]) bar(k, [p[0], y, p[1]], [q[0], y, q[1]], 0.028, 4);
    }
    k.print('warn:hatari', 0.8, 0.96, { x: 3.3, y: 1.0, z: 2.86, glow: -0.5 });
    k.ground(1.2, 0.4);
  };
  return {
    ...prop([
      [draw(0), 90],
      [draw(1), 700],
    ]),
    vents: [new THREE.Vector3(-1.5, 5.6, -0.8), new THREE.Vector3(1.5, 5.6, -0.8)],
  };
}
/** Bank of cooling cells with big fan stacks. vents: the tops of the stacks, for steam. */
export function coolingTower({ cells = 4 } = {}) {
  const W = 9.5,
    H = 9,
    D = 11,
    X = i => (i - (cells - 1) / 2) * W;
  const draw = lod => k => {
    const s = lod ? 8 : 18;
    k.paint('#8f867c', { gloss: -0.9 }).box(cells * W + 2, 1.2, D + 2, { y: -0.4 });
    k.paint('#33434a', { gloss: 0.8 }).box(cells * W + 1.2, 0.1, D + 1.2, { y: 0.74 });
    k.paint('#cdc5b6', { gloss: -0.5 }).box(cells * W, H - 3.6, D, { y: 3.6 });
    for (let i = 0; i < cells; i++) {
      k.paint('#d8d1c4', { gloss: -0.5 }).lathe(
        [
          [3.7, H],
          [3.3, H + 1.2],
          [3.25, H + 2.6],
          [3.6, H + 3.8],
        ],
        { x: X(i), seg: s },
      );
      k.paint('#2c2f36').geo(new THREE.CircleGeometry(3.3, s), { rx: -Math.PI / 2, x: X(i), y: H + 1.5 });
      if (!lod) {
        k.paint('#ffb21a', { gloss: 0.3 }).torus(3.6, 0.1, { x: X(i), y: H + 3.8, rx: Math.PI / 2, seg: s, sides: 4 });
        k.paint('#8a919a');
        for (let b = 0; b < 5; b++) k.box(5.4, 0.08, 0.5, { x: X(i), y: H + 1.7, ry: (b * Math.PI) / 5, rx: 0.2 });
      }
    }
    k.paint('#5d6670', { gloss: 0.1 });
    for (const z of [-1, 1])
      for (let i = 0; i <= cells * (lod ? 1 : 2); i++)
        k.box(0.35, 3.2, 0.35, { x: (-cells * W) / 2 + 0.2 + (i * (cells * W - 0.4)) / (cells * (lod ? 1 : 2)), y: 0.6, z: z * (D / 2 - 0.2) });
    if (lod) return;
    k.paint('#a89f90', { gloss: -0.4 });
    for (const z of [-1, 1]) for (let j = 0; j < 5; j++) k.box(cells * W + 0.1, 0.12, 0.5, { y: 1.1 + j * 0.55, z: z * (D / 2 + 0.1), rx: z * 0.6 });
    k.paint(yolk, { gloss: 0.3 });
    for (const z of [-1, 1]) {
      for (let i = 0; i <= cells * 3; i++)
        bar(k, [(-cells * W) / 2 + (i * W) / 3, H, (z * D) / 2], [(-cells * W) / 2 + (i * W) / 3, H + 1.1, (z * D) / 2], 0.04, 3);
      for (const y of [0.6, 1.1]) bar(k, [(-cells * W) / 2, H + y, (z * D) / 2], [(cells * W) / 2, H + y, (z * D) / 2], 0.035, 4);
    }
    k.paint('#8f98a3', { gloss: 0.3 });
    for (let i = 0; i < 9; i++) k.box(1.4, 0.06, 0.5, { x: (cells * W) / 2 + 0.8, y: 0.9 + i, z: 3 - i * 0.7 });
    for (const x of [-1, 1]) bulb(k, (x * cells * W) / 2, H + 1.4, D / 2, 0.16, '#ffcf8a', -10);
    k.ground(2, 0.35);
  };
  return {
    ...prop([
      [draw(0), 160],
      [draw(1), 1600],
    ]),
    vents: Array.from({ length: cells }, (_, i) => new THREE.Vector3(X(i), H + 4, 0)),
  };
}
/** The turbine hall: a long silver shed with lit louvres, an orange stripe, a stack and the station's name board. */
export function turbineHall({ length = 44 } = {}) {
  const W = 17,
    H = 11;
  const draw = lod => k => {
    const h = length / 2;
    k.paint('#8f867c', { gloss: -0.9 }).box(length + 2, 0.8, W + 2, { y: -0.4, z: -W / 2 });
    k.paint('#b9bfc6', { gloss: -0.5 });
    const pr = [
        [0, 0],
        [0, H],
        [-2.2, H + 2.2],
        [-W / 2, H + 3.2],
        [-W + 2.2, H + 2.2],
        [-W, H],
        [-W, 0],
      ],
      pos = [];
    for (let i = 0; i < pr.length - 1; i++) {
      const [z0, y0] = pr[i],
        [z1, y1] = pr[i + 1];
      pos.push(-h, y0, z0, h, y0, z0, h, y1, z1, -h, y0, z0, h, y1, z1, -h, y1, z1);
    }
    k.raw(pos, { crease: 10 });
    for (const s of [1, -1])
      k.group({ x: s * h, ry: (s * Math.PI) / 2 }, () =>
        flat(
          k,
          pr
            .map(([z, y]) => [-z * s, y])
            .sort(() => 0)
            .slice()
            [s > 0 ? 'slice' : 'reverse'](0),
        ),
      );
    k.paint('#ff7a3a', { gloss: 0.2 }).box(length + 0.04, 1.1, 0.04, { y: H - 1.5, z: 0.02 });
    k.paint('#8a5a26', { glow: -7 }).box(length - 6, 1.5, 0.04, { y: H - 3.6, z: 0.02 });
    k.paint('#c46a2a', { glow: -5 }).box(5.6, 6, 0.05, { x: -h + 7, y: 0, z: 0.02 });
    if (lod) return;
    k.paint('#aab0b8', { gloss: 0.25 });
    for (let i = 0; i <= length / 2; i++) k.box(0.12, H, 0.1, { x: -h + i * 2, z: 0.03 });
    k.paint('#3a3f48');
    for (let i = 0; i < length - 6; i += 1.6) k.box(0.12, 1.5, 0.08, { x: -h + 3 + i, y: H - 3.6, z: 0.05 });
    k.paint('#5a6068').box(6.2, 0.4, 0.3, { x: -h + 7, y: 6, z: 0.1 });
    for (let i = 0; i < 4; i++) k.box(0.2, 6, 0.08, { x: -h + 4.6 + i * 1.6, z: 0.06 });
    k.print('warn:radi', 1.6, 1.92, { x: 2, y: 2.4, z: 0.09, glow: -0.5 }).print('warn:hatari', 1.6, 1.92, { x: 4.2, y: 2.4, z: 0.09, glow: -0.5 });
    k.paint('#8f98a3', { gloss: 0.4 });
    for (let i = 0; i < 5; i++) k.cyl(0.7, 0.8, 1.4, { x: -h + 6 + (i * (length - 12)) / 4, y: H + 3, z: -W / 2, seg: 10 });
    for (const x of [-h + 3, 0, h - 3]) {
      k.paint(DARK);
      bar(k, [x, H - 4.4, 0], [x, H - 4.2, 0.7], 0.05, 4);
      bulb(k, x, H - 4.4, 0.7, 0.18, '#ffcf8a', -11);
      k.lamplight(x, H - 4.6, 1.4, { r: 5, k: 0.9 });
    }
    k.ground(2.4, 0.35);
  };
  return prop([
    [draw(0), 160],
    [draw(1), 2000],
  ]);
}

// ---------------------------------------------------------------- Kilele: the summit
/** Climbers' hut: stone foot, steep roof, lit windows, firewood, a string of kanga pennants. vents: the chimney top. */
export function mountainHut({ seed = 1 } = {}) {
  const W = 7.2,
    D = 8.4,
    H = 6.4,
    r0 = rng(seed),
    door = r0.pick(['#c9502c', '#1f7f8a', '#e0a51e']);
  const draw = lod => k => {
    const r = rng(seed * 3);
    k.paint('#7d7a80', { gloss: -1 })[lod ? 'box' : 'block'](W - 0.6, 1.3, D, { b: 0.1, y: -0.5, z: -D / 2 });
    k.group({ y: 0.8 }, () => {
      const X = W / 2,
        e = 0.7,
        roofS = s => {
          const a = [s * (X + e), -0.55, e],
            b = [s * (X + e), -0.55, -D - e],
            c = [0, H, -D - e],
            d = [0, H, e];
          return s > 0 ? [...a, ...b, ...c, ...a, ...c, ...d] : [...b, ...a, ...d, ...b, ...d, ...c];
        };
      k.paint('#8a5a34', { gloss: -0.5 });
      const g = [
        [-X + 0.35, -0.2],
        [X - 0.35, -0.2],
        [0, H - 0.55],
      ];
      if (lod > 1) {
        flat(k, g, {});
      } else
        k.wall(
          g,
          [
            archPts(0, 0, 1.15, 2.15, 'flat'),
            archPts(-1.34, 0.75, 0.86, 1.05, 'flat'),
            archPts(1.34, 0.75, 0.86, 1.05, 'flat'),
            archPts(0, 3.1, 1.3, 1.1, 'flat'),
          ].map((p, i) => (i ? p : p.map(([x, y]) => [x, y - 0.1]))),
          { deep: 0.16 },
        );
      k.group({ z: -D, ry: Math.PI }, () => flat(k, g));
      k.paint('#54666e', { gloss: -0.5 });
      for (const s of [-1, 1]) k.raw(roofS(s), { crease: 1 });
      k.paint('#4a3020');
      for (const s of [-1, 1]) {
        const q = roofS(s);
        const t = [];
        for (let i = 0; i < q.length; i += 9) t.push(...q.slice(i, i + 3), ...q.slice(i + 6, i + 9), ...q.slice(i + 3, i + 6));
        k.raw(
          t.map((v, i) => (i % 3 === 1 ? v - 0.12 : v)),
          { crease: 1 },
        );
      }
      for (const z of [e, -D - e])
        for (const s of [-1, 1]) {
          k.paint('#efe4cf', { gloss: -0.2 });
          const a = [s * (X + e + 0.05), -0.6, z],
            b = [0, H + 0.06, z];
          bar(k, a, b, 0.1, 4);
        }
      if (lod > 1) {
        k.paint('#8a5a26', { glow: -8 });
        planeAt(k, 3.6, 1.2, { y: 1.3, z: 0.03 });
        return;
      }
      k.paint('#ffb45a', { glow: -6 });
      for (const x of [-1.34, 1.34]) planeAt(k, 0.86, 1.05, { x, y: 1.28, z: -0.14 });
      planeAt(k, 1.3, 1.1, { y: 3.65, z: -0.14 });
      k.panel('planks', [-0.575, -0.02, -0.12], [0.575, -0.02, -0.12], [0.575, 2.15, -0.12], [-0.575, 2.15, -0.12], { color: door });
      if (lod) return;
      k.paint('#f2e6cc');
      for (const [x, y, w, h] of [
        [-1.34, 0.75, 0.86, 1.05],
        [1.34, 0.75, 0.86, 1.05],
        [0, 3.1, 1.3, 1.1],
      ]) {
        k.box(0.05, h, 0.06, { x, y, z: -0.08 }).box(w, 0.05, 0.06, { x, y: y + h / 2, z: -0.08 });
        for (const s of [-1, 1]) k.box(0.09, h + 0.16, 0.07, { x: x + s * (w / 2 + 0.04), y: y - 0.08, z: 0.03 });
        k.box(w + 0.3, 0.1, 0.14, { x, y: y - 0.12, z: 0.06 });
      }
      for (let i = 1; i < 9; i++) {
        k.paint('#3f4f56', { gloss: -0.3 });
        for (const s of [-1, 1]) {
          const z = e - (i * (D + 2 * e)) / 9;
          bar(k, [s * (X + e), -0.52, z], [0, H + 0.04, z], 0.035, 3);
        }
      }
      k.paint('#6f6a70', { gloss: -1 }).block(1.0, 3.6, 1.0, { b: 0.06, x: 1.9, y: 2.2, z: -D * 0.62 });
      k.paint('#4a4650').block(1.2, 0.2, 1.2, { b: 0.04, x: 1.9, y: 5.8, z: -D * 0.62 });
      k.paint(DARK).cyl(0.2, 0.2, 0.5, { x: 1.9, y: 5.9, z: -D * 0.62, seg: 8 });
      k.paint(DARK);
      bar(k, [0, 2.75, 0], [0, 2.75, 0.42], 0.03, 4);
      bulb(k, 0, 2.6, 0.42, 0.13, '#ffcf8a', -11);
      k.lamplight(0, 2.6, 0.9, { r: 3.4, k: 1 });
    });
    if (lod) return;
    k.paint('#7a5230', { gloss: -0.6 });
    for (let i = 0; i < 3; i++) k.block(1.7, 0.16, 0.42, { b: 0.03, y: 0.02 + i * 0.26, z: 1.25 - i * 0.4 });
    k.paint('#6b5a4a', { gloss: -0.8 });
    k.box(2.2, 0.1, 0.7, { x: 2.5, y: 0.1, z: 0.75 });
    for (let i = 0; i < 17; i++)
      k.paint(r.pick(['#9a6a3c', '#8a5a34', '#a8784a']), { gloss: -0.3 }).cyl(0.12, 0.12, 0.62, {
        rx: Math.PI / 2,
        x: 1.6 + (i % 6) * 0.3 + ((i / 6) | 0) * 0.13,
        y: 0.32 + ((i / 6) | 0) * 0.22,
        z: 0.5,
        seg: 6,
      });
    k.group({ x: -4.4, z: 2.2, ry: 0.3 }, () => {
      k.paint(TIMBER, { gloss: -0.6 });
      for (const x of [-1.25, 1.25]) k.box(0.16, 2.3, 0.16, { x, z: -0.1 });
      const w = 2.8,
        h = w / aspectOf('sign:kilele');
      k.block(w + 0.1, h + 0.1, 0.08, { b: 0.02, y: 1.0, z: -0.02 });
      k.print('sign:kilele', w, h, { y: 1.05 + h / 2, z: 0.03, glow: -0.5 });
    });
    k.ground(1, 0.35);
  };
  const cloth = lod => k => {
    draw(lod)(k);
    if (lod < 2) for (const s of [-1, 1]) k.bunting([s * 0.1, 7.35, 0.8], [s * 6.2, 2.4, 3.4], { sag: 0.5, size: 0.4, start: s > 0 ? 2 : 0 });
    if (!lod)
      for (const s of [-1, 1]) {
        k.paint(TIMBER, { gloss: -0.6 });
        k.cyl(0.06, 0.08, 2.5, { x: s * 6.2, z: 3.4, seg: 6 });
      }
  };
  return {
    ...prop(
      [
        [cloth(0), 80],
        [cloth(1), 300],
        [cloth(2), 1600],
      ],
      { material: structMaterial({ cloth: true }) },
    ),
    vents: [new THREE.Vector3(1.9, 7.3, -D * 0.62)],
  };
}
/** Marker pole for a snow road: red and white bands, a reflector and a scrap of kanga in the wind. */
export function snowPole({ h = 2.6, print = null, seed = 0 } = {}) {
  const draw = lod => k => {
    for (let i = 0; i < 5; i++) k.paint(i % 2 ? chalk : red, { gloss: 0.2 }).cyl(0.05, 0.055, h / 5, { y: (i * h) / 5, seg: lod ? 4 : 7 });
    k.paint(yolk, { glow: -2.4 }).box(0.13, 0.2, 0.03, { y: h - 0.42, z: 0.05 });
    k.cloth(print || ['#e0221b', '#ffb21a', '#12b5ae'][seed % 3], 0.75, 0.36, {
      kind: 'flag',
      x: 0.04,
      y: h - 0.1,
      point: 0.7,
      seg: lod ? [2, 1] : [5, 2],
    });
  };
  return prop(
    [
      [draw(0), 60],
      [draw(1), 260],
    ],
    { material: structMaterial({ cloth: true }) },
  );
}
/** Rope between poles beside a drop. points: ground points, one per pole. Returns a mesh. */
export function ropeLine(points) {
  const k = new PaintKit();
  points.forEach((p, i) => {
    k.paint('#6b4a30', { gloss: -0.6 }).cyl(0.06, 0.08, 1.35, { x: p[0], y: p[1] - 0.1, z: p[2], seg: 7 });
    k.paint(red, { gloss: 0.2 }).cyl(0.066, 0.07, 0.2, { x: p[0], y: p[1] + 0.98, z: p[2], seg: 7, open: true });
    const q = points[i + 1];
    if (!q) return;
    k.paint('#e0b26a', { gloss: -0.2 });
    for (const [h, s] of [
      [1.08, 0.16],
      [0.62, 0.12],
    ])
      k.cable([p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]], s, 0.028, { seg: 5, sides: 4 });
  });
  return solid(k.build());
}
/** Weather station on a mast: spinning cups, a vane, a white louvred box and a red lamp. update(dt, t). */
export class WeatherStation {
  constructor() {
    const k = new PaintKit(),
      H = 7;
    mast(k, [0, 0, 0], [0, H, 0], 0.7, 0.4, 6, 0.035, '#d8dde2', '#c4cad0');
    k.paint(STEEL);
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      k.cable([0, H * 0.85, 0], [Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4], 0.08, 0.014);
      k.paint('#6f6a70')
        .box(0.3, 0.2, 0.3, { x: Math.cos(a) * 3.4, z: Math.sin(a) * 3.4 })
        .paint(STEEL);
    }
    k.paint(chalk, { gloss: 0.2 }).block(0.8, 0.9, 0.7, { b: 0.05, y: 1.5, z: 0.6 });
    k.paint('#b9c0c8');
    for (let i = 0; i < 7; i++) k.box(0.7, 0.03, 0.06, { y: 1.62 + i * 0.1, z: 0.96, rx: 0.6 });
    k.paint('#16263a', { gloss: 0.9 }).block(1.1, 0.75, 0.05, { b: 0.02, y: 3.0, z: 0.55, rx: -0.7 });
    k.paint(yolk, { gloss: 0.3 }).block(0.5, 0.6, 0.3, { b: 0.04, x: -0.4, y: 1.2, z: -0.3 });
    k.paint(STEEL, { gloss: 0.5 });
    bar(k, [-1, H, 0], [1, H, 0], 0.035, 5);
    bulb(k, 0, H + 0.25, 0, 0.11, '#ff3020', -12);
    k.ground(0.8, 0.3);
    this.group = new THREE.Group();
    this.group.add(solid(k.build()));
    const c = new PaintKit();
    c.paint(ink).cyl(0.03, 0.03, 0.4, { seg: 5 });
    for (let i = 0; i < 3; i++)
      c.group({ ry: (i * TAU) / 3, y: 0.38 }, () => {
        c.paint(STEEL).box(0.34, 0.02, 0.02, { x: 0.17 });
        c.paint(red, { gloss: 0.4 })
          .geo(new THREE.SphereGeometry(0.1, 8, 5, 0, TAU, 0, Math.PI / 2), { x: 0.36, rx: Math.PI / 2 })
          .geo(new THREE.SphereGeometry(0.095, 8, 5, 0, TAU, 0, Math.PI / 2).scale(-1, 1, 1), { x: 0.36, rx: Math.PI / 2 });
      });
    this.cups = solid(c.build());
    this.cups.position.set(-1, H, 0);
    const v = new PaintKit();
    v.paint(ink).cyl(0.03, 0.03, 0.4, { seg: 5 }).box(0.9, 0.03, 0.03, { y: 0.38 });
    v.paint(yolk, { gloss: 0.3 })
      .slab(
        [
          [0.2, -0.02],
          [0.62, -0.18],
          [0.62, 0.18],
        ],
        0.02,
        { y: 0.4 },
      )
      .slab(
        [
          [-0.62, 0],
          [-0.4, 0.1],
          [-0.4, -0.1],
        ],
        0.02,
        { y: 0.4 },
      );
    this.vane = solid(v.build());
    this.vane.position.set(1, H, 0);
    this.group.add(this.cups, this.vane);
  }
  update(dt, t) {
    this.cups.rotation.y += dt * (2 + 12 * G.uWind.value.z);
    this.vane.rotation.y = downwind() + 0.18 * Math.sin(t * 1.3) + 0.1 * Math.sin(t * 3.1);
  }
  dispose() {
    this.group.traverse(o => o.geometry?.dispose());
  }
}
