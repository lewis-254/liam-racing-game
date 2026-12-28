// Jiji's skyline: ten tower designs, 42 to 190 m. Windows light themselves at night (see FACADES in signs.js). (Part of structures.js.)
import * as THREE from 'three';
import { structMaterial, prop, PAINT } from './signs.js';
import { bar, bulb, mix, planeAt } from './structures_coast.js';
import { rng, lerp, smooth, TAU } from '../../core/math.js';
const { chalk, yolk, red, teal, coral } = PAINT,
  DARK = '#23262e',
  STEEL = '#8f98a3',
  LED = { cyan: '#3fe0ff', pink: '#ff4fa8', gold: '#ffc04a', green: '#3affb0', violet: '#9a6bff', white: '#ffe9c8' };
/** Plans, anticlockwise from above, front edge on z. */
export const rect = (w, d, z = 0, c = 0, x = 0) =>
  (c
    ? [
        [-w / 2 + c, z],
        [w / 2 - c, z],
        [w / 2, z - c],
        [w / 2, z - d + c],
        [w / 2 - c, z - d],
        [-w / 2 + c, z - d],
        [-w / 2, z - d + c],
        [-w / 2, z - c],
      ]
    : [
        [-w / 2, z],
        [w / 2, z],
        [w / 2, z - d],
        [-w / 2, z - d],
      ]
  ).map(p => [p[0] + x, p[1]]);
export const disc = (r, n, x = 0, z = 0, a0 = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = a0 + (i / n) * TAU;
    return [x + Math.sin(a) * r, z + Math.cos(a) * r];
  });
const mid = p => p.reduce((a, b) => [a[0] + b[0] / p.length, a[1] + b[1] / p.length], [0, 0]);
export const grow = (p, by) => {
  const n = p.length;
  return p.map((b, i) => {
    const a = p[(i + n - 1) % n],
      c = p[(i + 1) % n],
      x1 = b[0] - a[0],
      y1 = b[1] - a[1],
      x2 = c[0] - b[0],
      y2 = c[1] - b[1],
      l1 = Math.hypot(x1, y1),
      l2 = Math.hypot(x2, y2),
      nx = -(y1 / l1 + y2 / l2),
      ny = x1 / l1 + x2 / l2,
      l = Math.hypot(nx, ny),
      q = by / Math.max(0.4, l / 2);
    return [b[0] + (nx / l) * q, b[1] + (ny / l) * q];
  });
};
/** Ledge round a plan. */
export function belt(k, plan, y, h, out) {
  const Q = grow(plan, out),
    n = plan.length,
    p = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      a = Q[i],
      b = Q[j],
      c = plan[i],
      d = plan[j];
    p.push(a[0], y, a[1], b[0], y, b[1], b[0], y + h, b[1], a[0], y, a[1], b[0], y + h, b[1], a[0], y + h, a[1]);
    p.push(a[0], y + h, a[1], b[0], y + h, b[1], d[0], y + h, d[1], a[0], y + h, a[1], d[0], y + h, d[1], c[0], y + h, c[1]);
    p.push(c[0], y, c[1], d[0], y, d[1], b[0], y, b[1], c[0], y, c[1], b[0], y, b[1], a[0], y, a[1]);
  }
  return k.raw(p, { crease: 24 });
}
/** Straight wall round a plan. */
export const wallRing = (k, plan, y0, y1, o = {}) => {
  const n = plan.length,
    p = [];
  for (let i = 0; i < n; i++) {
    const a = plan[i],
      b = plan[(i + 1) % n];
    p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]);
  }
  return k.raw(p, { crease: 24, ...o });
};
const led = (k, c, g = 3.2) => k.paint(c, { glow: g > 0 ? -g : g }),
  edges = (k, plan, y0, y1, c, w = 0.28, g = 3.4, top = 1, every = 1) => {
    const m = mid(plan);
    led(k, c, g);
    plan.forEach((p, i) => {
      if (i % every) return;
      const q = [m[0] + (p[0] - m[0]) * top, m[1] + (p[1] - m[1]) * top],
        o = 0.12;
      bar(
        k,
        [p[0] + (p[0] - m[0]) * o * 0.06, y0, p[1] + (p[1] - m[1]) * o * 0.06],
        [q[0] + (q[0] - m[0]) * o * 0.06, y1, q[1] + (q[1] - m[1]) * o * 0.06],
        w,
        4,
      );
    });
  };
const beacon = (k, x, y, z, r = 0.5) => k.paint('#ff2a1c', { glow: -16, sway: -4 }).ball(r, { x, y, z, ico: 0 });
export const wall = (color, o = {}) => [color, { gloss: -0.45, tint: 1, ...o }];
/** Roof clutter: lift room, tanks, ducts, dishes, an aerial. */
export function roofKit(k, x, y, z, w, d, lod, r, { mast = 0, tanks = 2 } = {}) {
  k.paint('#8d8880', { gloss: -0.4 }).box(w * 0.34, 3, d * 0.4, { x: x - w * 0.16, y, z });
  if (lod) return;
  k.paint('#6d6962').box(w * 0.36, 0.16, d * 0.43, { x: x - w * 0.16, y: y + 3, z });
  for (let i = 0; i < 4; i++) {
    const u = r.range(-0.4, 0.4) * w,
      v = r.range(-0.4, 0.4) * d;
    k.paint(r.pick(['#a7abb0', '#8f959c', '#b8b2a6']), { gloss: 0.2 }).block(r.range(1, 2), r.range(0.7, 1.2), r.range(1, 1.8), {
      b: 0.08,
      x: x + u,
      y,
      z: z + v,
    });
  }
  for (let i = 0; i < tanks; i++) tank(k, x + w * 0.22 + (i % 2) * 2.1, y, z - d * 0.2 + (i >> 1) * 2.2, 1, r);
  if (mast) {
    k.paint('#c9584a');
    bar(k, [x, y + 3, z], [x, y + 3 + mast, z], 0.14, 5);
    k.paint(chalk);
    for (let i = 1; i < 4; i++) bar(k, [x - 0.8, y + 3 + (mast * i) / 4.4, z], [x + 0.8, y + 3 + (mast * i) / 4.4, z], 0.04, 3);
    beacon(k, x, y + 3.3 + mast, z, 0.4);
  }
}
/** Black ribbed water tank on a little stand. */
export const tank = (k, x, y, z, s = 1, r = null, lod = 0) =>
  k.group({ x, y, z, s }, () => {
    k.paint('#6d6962').box(1.5, 0.5, 1.5, {});
    k.paint(r && r.chance(0.25) ? '#2f6f9a' : '#23272e', { gloss: 0.3 }).lathe(
      lod
        ? [
            [0.75, 0.5],
            [0.75, 1.9],
            [0, 2.3],
          ]
        : [
            [0.74, 0.5],
            [0.78, 0.7],
            [0.74, 0.8],
            [0.78, 1.05],
            [0.74, 1.15],
            [0.78, 1.4],
            [0.74, 1.5],
            [0.72, 1.85],
            [0.3, 2.15],
            [0.26, 2.25],
            [0, 2.25],
          ],
      { seg: lod ? 6 : 10 },
    );
  });
/** Balcony: slab edge, rail and underside, ten triangles. */
export const balcony = (k, x, y, w, d, h, slab, rail, z = 0) => {
  const a = x - w / 2,
    b = x + w / 2,
    c = z + d,
    m = y + 0.16,
    t = y + h;
  k.paint(slab, { gloss: -0.5, tint: 1 }).raw(
    [a, y, c, b, y, c, b, m, c, a, y, c, b, m, c, a, m, c, a, y, z, b, y, z, b, y, c, a, y, z, b, y, c, a, y, c],
    { crease: 1 },
  );
  return k
    .paint(rail, { gloss: 0.1 })
    .raw(
      [
        a,
        m,
        c,
        b,
        m,
        c,
        b,
        t,
        c,
        a,
        m,
        c,
        b,
        t,
        c,
        a,
        t,
        c,
        b,
        y,
        c,
        b,
        y,
        z,
        b,
        t,
        z,
        b,
        y,
        c,
        b,
        t,
        z,
        b,
        t,
        c,
        a,
        y,
        z,
        a,
        y,
        c,
        a,
        t,
        c,
        a,
        y,
        z,
        a,
        t,
        c,
        a,
        t,
        z,
      ],
      { crease: 1 },
    );
};
const base = (k, plan, h, lod, r, color, o = {}) => {
  k.paint(...wall(color)).tower(plan, 0, h, 'shop', { seed: r.int(1, 90), storey: h, ...o });
  k.paint(mix(color, '#000', 0.25), { gloss: -0.4 });
  if (lod < 2) belt(k, plan, h - 0.35, 0.5, 0.35);
};
const SHOPS = [
  'mama-pima',
  'kasi-fm',
  'duka-usiku',
  'salon-zuri',
  'mbogamboga',
  'hoteli-jirani',
  'fundi-simu',
  'kahawa-tamu',
  'kinyozi',
  'samaki',
  'vitambaa',
  'viatu',
  'picha',
  'vitabu',
  'dawa',
  'osha',
  'mandazi',
];

const T = {
  // ribbed cylinder under a saucer, with a cone-roofed hall at its foot
  mnara: {
    h: 116,
    draw: (k, h, lod, r) => {
      const X = -9,
        Z = -19,
        n = lod > 1 ? 8 : lod ? 16 : 24,
        col = '#c39a78',
        R = 9.6;
      base(k, disc(16.5, lod > 1 ? 7 : lod ? 12 : 24, X, Z), 6, lod, r, '#a98468', { bay: 4.3 });
      k.paint(...wall(col)).tower(disc(R, n, X, Z), 6, h - 17, 'fins', { seed: 4, bay: (TAU * R) / 24, crease: 40, roof: false });
      if (lod < 2) {
        k.paint('#d8b592', { gloss: -0.45 });
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          k.box(0.55, h - 22, 0.85, { x: X + Math.sin(a) * (R + 0.25), y: 6, z: Z + Math.cos(a) * (R + 0.25), ry: a });
        }
      }
      const s = lod > 1 ? 8 : lod ? 16 : 32,
        far = lod > 1;
      k.paint('#d8b592', { gloss: -0.4, glow: -0.5 }).lathe(
        [
          [R, h - 18],
          [16.6, h - 11.4],
        ],
        { x: X, z: Z, seg: s },
      );
      k.paint('#8a6a50').tower(disc(16.8, s, X, Z), h - 11.4, h - 8, 'curtain', { seed: 9, storey: 3.4, bay: 3.2, crease: 40, roof: false });
      k.paint('#d8b592', { gloss: -0.4 });
      if (!far)
        k.lathe(
          [
            [16.9, h - 11.6],
            [17.4, h - 11.3],
            [17.4, h - 11.0],
            [16.8, h - 10.9],
          ],
          { x: X, z: Z, seg: s },
        );
      k.lathe(
        far
          ? [
              [17.4, h - 8],
              [7.2, h - 5.2],
            ]
          : [
              [17.4, h - 8],
              [17.4, h - 7.4],
              [11, h - 5.4],
              [7.4, h - 5.2],
            ],
        { x: X, z: Z, seg: s },
      );
      led(k, LED.gold, 5).lathe(
        far
          ? [
              [17.2, h - 8.3],
              [17.5, h - 7.4],
            ]
          : [
              [17.45, h - 7.95],
              [17.5, h - 7.7],
              [17.45, h - 7.45],
            ],
        { x: X, z: Z, seg: s },
      );
      k.paint(...wall('#b48c6a')).tower(disc(7.2, far ? 5 : lod ? 8 : 16, X, Z), h - 5.4, h, 'strip', { seed: 3, storey: 2.7, crease: 40 });
      k.paint(red);
      bar(k, [X, h, Z], [X, h + 22, Z], 0.35, lod ? 3 : 6);
      if (lod < 2) {
        k.paint(chalk);
        for (let i = 0; i < 3; i++) k.cyl(0.42, 0.42, 2.4, { x: X, y: h + 3 + i * 7, z: Z, seg: 6, open: true });
      }
      beacon(k, X, h + 22.6, Z, 0.7);
      // the hall
      const x = 17,
        z = -15.5,
        m = lod > 1 ? 8 : lod ? 14 : 28;
      if (!far) k.paint('#6b4a38').cyl(9.8, 9.8, 5, { x, z, seg: lod ? 10 : 20 });
      k.paint('#ffb45a', { glow: -4.5 }).cyl(9.9, 9.9, far ? 4.8 : 2.6, { x, y: 0.4, z, seg: far ? 6 : lod ? 10 : 20, open: true });
      if (!lod) {
        k.paint('#d8b592', { gloss: -0.4 });
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * TAU;
          k.box(0.5, 5, 0.6, { x: x + Math.sin(a) * 10.2, z: z + Math.cos(a) * 10.2, ry: a });
        }
      }
      const pos = [];
      for (let i = 0; i < m * 2; i++) {
        const a = (i / m / 2) * TAU,
          b = ((i + 1) / m / 2) * TAU,
          q = i % 2 ? 11.4 : 13,
          w = i % 2 ? 13 : 11.4;
        pos.push(x + Math.sin(a) * q, 4.8, z + Math.cos(a) * q, x + Math.sin(b) * w, 4.8, z + Math.cos(b) * w, x, 20, z);
      }
      k.paint('#b5573a', { gloss: -0.4 }).raw(pos, { crease: 5, shade: (a, y, c, q) => q.multiplyScalar(0.82 + 0.3 * smooth(4, 19, y)) });
      if (!far) k.paint('#5a3a2c').geo(new THREE.CircleGeometry(12.2, 16), { rx: Math.PI / 2, x, y: 4.85, z });
      k.paint(yolk, { gloss: 0.5 });
      bar(k, [x, 19, z], [x, 23.5, z], 0.16, 4);
      bulb(k, x, 23.6, z, 0.3, LED.gold, -8);
    },
  },
  // two glass towers joined by a bridge
  mapacha: {
    h: 132,
    draw: (k, h, lod, r) => {
      base(k, rect(46, 22), 8, lod, r, '#3a4654');
      for (const [x, H, c, s] of [
        [-13, h, LED.cyan, 1],
        [13, h - 26, LED.pink, -1],
      ]) {
        const P = rect(16, 16, -3, lod > 1 ? 0 : 1.6, x);
        k.paint(...wall('#7fa6b4', { gloss: 0.3 })).tower(P, 8, H, 'curtain', { seed: x + 40, roof: false });
        if (lod < 2) edges(k, P, 8, H, c, 0.2, 4, 1, lod ? 4 : 2);
        const p = P.map(([a, b]) => [a, b]),
          top = a => H + 1 + 9 * (((a - x) * s) / 16 + 0.5),
          pos = [];
        for (let i = 0; i < p.length; i++) {
          const a = p[i],
            b = p[(i + 1) % p.length];
          pos.push(a[0], H, a[1], b[0], H, b[1], b[0], top(b[0]), b[1], a[0], H, a[1], b[0], top(b[0]), b[1], a[0], top(a[0]), a[1]);
        }
        k.paint('#33505e', { gloss: 0.8 }).raw(pos, { crease: 20 });
        const c0 = mid(p);
        pos.length = 0;
        for (let i = 0; i < p.length; i++) {
          const a = p[i],
            b = p[(i + 1) % p.length];
          pos.push(a[0], top(a[0]), a[1], b[0], top(b[0]), b[1], c0[0], top(c0[0]), c0[1]);
        }
        k.paint('#5a7480', { gloss: 0.7 }).raw(pos, { crease: 2 });
        if (lod < 2) {
          led(k, c, 5);
          for (let i = 0; i < p.length; i++) {
            const a = p[i],
              b = p[(i + 1) % p.length];
            bar(k, [a[0], top(a[0]), a[1]], [b[0], top(b[0]), b[1]], 0.16, 4);
          }
        }
        beacon(k, x + 7.4 * s, H + 11, -10, 0.55);
      }
      const y = h * 0.52;
      k.paint(...wall('#8fb0bc', { gloss: 0.3 })).tower(rect(12, 6, -8), y, y + 7.2, 'strip', { seed: 7 });
      led(k, LED.white, 5).box(12, 0.2, 6.2, { y: y - 0.2, z: -11 });
      if (lod) return;
      k.paint('#20303a');
      for (const s of [-1, 1]) {
        bar(k, [s * 5.8, y - 7, -11], [0, y, -11], 0.3, 5);
      }
      k.print('neon:kasi', 9, 0, { x: -13, y: h - 6, z: -2.86, glow: 3.4 });
      roofKit(k, 13, h - 25 + 5, -11, 9, 9, 1, r);
    },
  },
  // long block of flats with a painted gable
  umoja: {
    h: 45,
    draw: (k, h, lod, r) => {
      const W = 36,
        D = 13,
        n = Math.round((h - 4.4) / 3),
        col = r.pick(['#e6cba4', '#dcb8a0', '#c9d2c0', '#d9c6c0']),
        kg = r.pick(['jua', 'bahari', 'pink', 'mango', 'nyota', 'coral']);
      base(k, rect(W, D), 4.4, lod, r, '#8a7a6a');
      k.paint(...wall(col, { gloss: -0.7 })).tower(rect(W, D), 4.4, 4.4 + n * 3, 'flats', { seed: r.int(1, 90), bay: 4, storey: 3 });
      const top = 4.4 + n * 3;
      if (lod < 2)
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const y0 = 4.6 + (i * (top - 5)) / 3,
              y1 = y0 + (top - 5) / 3 - 0.3,
              a = [s * (W / 2 + 0.03), y0, s * 1 * (D / 2 - 0.7) - D / 2],
              b = [s * (W / 2 + 0.03), y0, -s * (D / 2 - 0.7) - D / 2];
            k.panel('kanga:' + kg, a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], { gloss: -0.6 });
          }
      if (lod > 1) {
        k.paint('#8d8880').box(6, 3, 5, { y: top, z: -6 });
        return;
      }
      // balconies, and what hangs on them
      const rail = [teal, coral, '#e0a93a', '#5a7f9a'][r.int(0, 3)];
      for (let f = 0; f < n; f++) {
        const y = 4.4 + f * 3;
        if (lod) {
          k.paint(mix(col, '#000', 0.18), { tint: 1 }).box(W - 2, 1.05, 1.2, { y: y - 0.1, z: 0.55 });
          continue;
        }
        for (let b = 0; b < 9; b++) {
          if ((b + f * 2) % 9 === 4) continue;
          const x = -W / 2 + 2 + b * 4;
          balcony(k, x - 0.25, y - 0.08, 3.1, 1.24, 1.1, mix(col, '#fff', 0.2), rail);
          if (r.chance(0.34)) {
            const q = r.int(1, 3);
            for (let j = 0; j < q; j++) {
              k.paint(r.pick([chalk, red, yolk, teal, '#5a7fc8', '#e07a9a', '#8a5ac0']), { sway: 0.03 });
              planeAt(k, 0.62, r.range(0.6, 1.1), { x: x - 1.1 + j * 0.8, y: y + 0.72, z: 1.27 });
            }
          }
        }
      }
      k.paint(mix(col, '#000', 0.3), { gloss: -0.4 });
      belt(k, rect(W, D), top - 0.1, 0.9, 0.2);
      if (!lod) for (let i = 0; i < 6; i++) tank(k, -W / 2 + 4 + i * 5.6 + r.range(-0.6, 0.6), top, -D * 0.62 + r.range(-1, 1), 1, r);
      k.paint('#8d8880', { gloss: -0.4 }).box(5, 3.2, 4.4, { x: 2, y: top, z: -D / 2 });
      if (!lod) {
        k.paint(STEEL);
        for (let i = 0; i < 5; i++) {
          const x = r.range(-W / 2 + 2, W / 2 - 2);
          bar(k, [x, top, -2], [x, top + 2.6, -2], 0.04, 3);
          for (let j = 0; j < 3; j++) bar(k, [x - 0.6 + j * 0.1, top + 1.7 + j * 0.35, -2], [x + 0.6 - j * 0.1, top + 1.7 + j * 0.35, -2], 0.025, 3);
        }
      }
    },
  },
  // stepped deco tower with a gold crown
  taji: {
    h: 98,
    draw: (k, h, lod, r) => {
      const col = r.pick(['#e8d3bd', '#d9c0b0', '#cfd0c4']),
        S = [
          [28, 24, 8, h * 0.42],
          [21, 18, h * 0.42, h * 0.72],
          [14.5, 12.5, h * 0.72, h * 0.9],
        ];
      base(k, rect(28, 24), 8, lod, r, mix(col, '#5a4636', 0.45));
      S.forEach(([w, d, a, b], i) => {
        const z = -(24 - d) / 2,
          P = rect(w, d, z, lod > 1 ? 0 : 1.2);
        k.paint(...wall(col)).tower(P, a, b, 'fins', { seed: 11 + i });
        if (lod > 1) return;
        k.paint('#d9a441', { gloss: 0.6, glow: -0.8 });
        belt(k, P, b - 0.8, 1.2, 0.45);
        if (lod) return;
        k.paint(mix(col, '#fff', 0.3), { gloss: -0.4, tint: 1 });
        for (const x of [-w / 2 + 1.2, -w / 6, w / 6, w / 2 - 1.2])
          for (const s of [0, 1]) k.box(0.9, b - a + 1.6, 0.6, { x, y: a, z: s ? z - d - 0.2 : z + 0.2 });
        led(k, LED.gold, 6);
        for (const x of [-w / 3, 0, w / 3]) k.box(0.4, 0.3, 0.4, { x, y: b + 0.1, z: z + 0.3 });
      });
      const z = -12,
        y = h * 0.9;
      k.paint('#c8922e', { gloss: 0.75, glow: -0.9 });
      [
        [9, 3],
        [6.6, 3],
        [4.2, 3.2],
      ].forEach(([w, q], i) => k.box(w, q, w * 0.86, { y: y + i * 3, z }));
      k.lathe(
        [
          [1.7, y + 9.2],
          [1.0, y + 12],
          [0.35, y + 14],
          [0.1, y + 22],
        ],
        { z, seg: lod ? 4 : 8 },
      );
      beacon(k, 0, y + 22.3, z, 0.45);
      if (lod < 2) {
        led(k, '#ffb84a', 7);
        for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(0.5, 5, 0.5, { x: s * 4.6, y: y + 0.2, z: z + q * 3.9 });
      }
    },
  },
  // slim glass needle with light running up its edges
  sindano: {
    h: 168,
    draw: (k, h, lod, r) => {
      const P = rect(20, 20, -2, lod > 1 ? 0 : 4.6),
        m = -12;
      base(k, rect(26, 24), 7.6, lod, r, '#39424e');
      const Q = P.map(([x, z]) => [x, z - m]),
        S = lod > 1 ? 1 : 3;
      let t0 = 1;
      for (let i = 0; i < S; i++) {
        const a = lerp(7.6, h - 14, i / S),
          b = lerp(7.6, h - 14, (i + 1) / S),
          t1 = lerp(1, 0.74, (i + 1) / S),
          q = Q.map(([x, z]) => [x * t0, z * t0]);
        k.group({ z: m }, () => {
          k.paint(...wall('#6f8fa8', { gloss: 0.4 })).tower(q, a, b, 'curtain', { seed: 21 + i * 5, taper: t1 / t0, roof: i === S - 1 });
          if (lod < 2) {
            edges(k, q, a, b, LED.violet, 0.2, 5, t1 / t0, lod ? 2 : 1);
            led(k, LED.cyan, 4);
            belt(
              k,
              q.map(([x, z]) => [(x * t1) / t0, (z * t1) / t0]),
              b - 0.3,
              0.4,
              0.2,
            );
          }
        });
        t0 = t1;
      }
      if (lod > 1) {
        k.paint('#8fa8bc');
        bar(k, [0, h - 14, m], [0, h + 20, m], 0.8, 3);
        beacon(k, 0, h + 20.5, m, 0.9);
        return;
      }
      k.group({ z: m }, () => {
        const q = Q.map(([x, z]) => [x * 0.74, z * 0.74]);
        k.paint('#a9bccb', { gloss: 0.6 });
        q.forEach((p, i) => {
          bar(k, [p[0], h - 14, p[1]], [p[0] * 0.2, h + 2, p[1] * 0.2], 0.22, 4);
          if (lod) return;
          const n = q[(i + 1) % q.length];
          for (const t of [0.33, 0.66])
            bar(
              k,
              [lerp(p[0], p[0] * 0.2, t), lerp(h - 14, h + 2, t), lerp(p[1], p[1] * 0.2, t)],
              [lerp(n[0], n[0] * 0.2, t), lerp(h - 14, h + 2, t), lerp(n[1], n[1] * 0.2, t)],
              0.12,
              3,
            );
        });
        led(k, LED.white, 9).cyl(1.6, 2.2, 9, { y: h - 13, seg: 6 });
        k.paint('#c9d6e0', { gloss: 0.6 }).cyl(0.12, 0.55, 24, { y: h, seg: 5 });
        beacon(k, 0, h + 24.4, 0, 0.6);
      });
    },
  },
  // concrete office grid carrying a billboard
  benki: {
    h: 64,
    draw: (k, h, lod, r) => {
      const W = 27,
        D = 21,
        col = r.pick(['#b8ab9a', '#a9a59c', '#bda896']);
      base(k, rect(W, D), 7, lod, r, mix(col, '#3a3430', 0.5));
      const P = rect(W - 2, D - 2, -1);
      k.paint(...wall(col, { gloss: -0.7 })).tower(P, 7, h, 'grid', { seed: r.int(1, 90) });
      if (lod > 1) {
        k.paint('#ffd9a0', { glow: -1.2 }).box(16, 8, 0.5, { y: h + 2, z: -3 });
        return;
      }
      k.paint(mix(col, '#fff', 0.25), { gloss: -0.6, tint: 1 });
      if (!lod) {
        for (let y = 10.4; y < h - 1; y += 6.8) belt(k, P, y - 0.25, 0.5, 0.5);
        for (const x of [-8.4, 0, 8.4]) for (const z of [-0.75, -D + 0.75]) k.box(0.7, h - 7, 0.9, { x, y: 7, z });
      }
      belt(k, P, h - 0.2, 1.4, 0.3);
      k.group({ y: h + 1, z: -2.4 }, () => {
        k.paint('#33363e');
        for (const x of [-7, -2.4, 2.4, 7]) {
          bar(k, [x, -1, -2.6], [x, 9.4, -0.3], 0.14, 3);
          bar(k, [x, -1, -0.25], [x, 9.4, -0.25], 0.16, 3);
        }
        k.box(18.6, 0.3, 1.1, { y: 0.7, z: 0.3 });
        k.paint('#1d1f26').box(18.4, 9.4, 0.3, { y: 1.2, z: -0.18 });
        k.print('bill:' + ['rally', 'chai', 'eclipse', 'ukwaju', 'kasi'][r.int(0, 4)], 18, 9, { y: 5.9, z: 0, glow: -1.25 });
        if (!lod)
          for (const x of [-6, -2, 2, 6]) {
            k.paint(DARK);
            bar(k, [x, 0.9, 0.4], [x, 0.5, 1.8], 0.06, 3);
            k.paint('#fff0cc', { glow: -9 }).box(0.9, 0.16, 0.4, { x, y: 0.5, z: 1.8 });
          }
      });
      roofKit(k, 0, h + 1, -D + 6, W - 6, 8, lod, r, { mast: 9 });
      if (!lod) {
        k.print('neon:' + r.pick(['kahawa', 'muziki', 'kasi']), 6, 0, { x: 5, y: h - 5, z: -0.05 + 0.1, glow: 3.2 });
      }
    },
  },
  // rounded corner, ribbon windows, planted terraces
  kona: {
    h: 58,
    draw: (k, h, lod, r) => {
      const W = 26,
        D = 24,
        R = 11,
        n = lod > 1 ? 3 : lod ? 5 : 7,
        c0 = r.pick(['#e9dcc8', '#dccbbd', '#cfd8d6']),
        P = (w, d, q, z0) => [
          [-w / 2, z0],
          ...Array.from({ length: n + 1 }, (_, i) => {
            const a = ((i / n) * Math.PI) / 2;
            return [w / 2 - q + Math.sin(a) * q, z0 - q + Math.cos(a) * q];
          }),
          [w / 2, z0 - d],
          [-w / 2, z0 - d],
        ];
      const S = [
        [W, D, R, 0, 0, 5.4],
        [W, D, R, 0, 5.4, h * 0.62],
        [W - 4, D - 4, R - 2.4, -2, h * 0.62, h * 0.85],
        [W - 9, D - 9, R - 5, -4.5, h * 0.85, h],
      ];
      S.forEach(([w, d, q, z, a, b], i) => {
        const p = P(w, d, q, z);
        k.paint(...wall(i ? c0 : mix(c0, '#3a3040', 0.5))).tower(p, a, b, i ? 'strip' : 'shop', { seed: 31 + i, storey: i ? 3.6 : 5.4 });
        if (lod > 1) return;
        k.paint(mix(c0, '#fff', 0.4), { gloss: -0.4, tint: 1 });
        belt(k, p, b - 0.3, 1.2, 0.5);
        if (lod || !i) {
          led(k, LED.green, 3.6);
          belt(k, p, b - 0.55, 0.16, 0.55);
          return;
        }
        const st = (b - a) / Math.round((b - a) / 3.6);
        for (let y = a + st; y < b - 1; y += st) belt(k, p, y - 0.16, 0.32, 0.55);
        led(k, [LED.green, LED.cyan, LED.gold][i % 3], 4);
        belt(k, p, b - 0.6, 0.16, 0.56);
        const g = grow(p, -0.7);
        k.paint('#3f7a3a', { jitter: 0.25, sway: 0.03 });
        for (let j = 0; j < g.length; j += 1) {
          const e = g[j],
            f = g[(j + 1) % g.length],
            l = Math.hypot(f[0] - e[0], f[1] - e[1]),
            m = Math.max(1, Math.round(l / 3.5));
          if (i === 3) break;
          for (let v = 0; v < m; v++) {
            const t = (v + 0.5) / m;
            k.paint(r.pick(['#3f7a3a', '#5a8f3f', '#2f6a45', '#7a9a3f'])).ball(r.range(0.7, 1.1), {
              x: lerp(e[0], f[0], t),
              y: b + 1.1,
              z: lerp(e[1], f[1], t),
              ico: 0,
              s: [1.2, 0.8, 1.2],
            });
          }
        }
      });
      roofKit(k, -2, h + 0.9, -12, 12, 9, lod, r, { mast: 6, tanks: 1 });
      beacon(k, 3, h + 2, -6, 0.35);
      if (!lod) k.print('neon:' + r.pick(['disko', 'nyota', 'palm', 'chapo']), 4.4, 0, { x: -7, y: 10, z: 0.12, glow: 3 });
    },
  },
  // twisted golden glass
  dhahabu: {
    h: 122,
    draw: (k, h, lod, r) => {
      base(k, rect(27, 27, 0, 3), 8, lod, r, '#4a3a2c');
      const n = lod > 1 ? 3 : lod ? 6 : 9,
        z = -13.5,
        turn = Math.PI * 0.5;
      for (let i = 0; i < n; i++) {
        const a = lerp(8, h - 8, i / n),
          b = lerp(8, h - 8, (i + 1) / n),
          q = lerp(12.6, 9.4, Math.pow(i / n, 1.3)),
          P = Array.from({ length: 8 }, (_, j) => {
            const t = (j / 8) * TAU + TAU / 16 + (i / n) * turn,
              rr = q * (j % 2 ? 1 : 0.93);
            return [Math.sin(t) * rr, z + Math.cos(t) * rr];
          });
        k.paint(...wall('#c99a4a', { gloss: 0.5 })).tower(P, a, b, 'gold', { seed: 41 + i, roof: i === n - 1 || lod < 2, crease: 5 });
        if (lod < 2) {
          k.paint('#e6bb62', { gloss: 0.7, glow: -1.5 });
          belt(k, P, b - 0.35, 0.5, 0.3);
        }
      }
      if (lod < 2)
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + turn,
            p = [Math.sin(a) * 8.6, h - 8, z + Math.cos(a) * 8.6];
          k.paint('#e6bb62', { gloss: 0.7, glow: -1.6 });
          k.tube([p, [p[0] * 0.86, h + 1, z + (p[2] - z) * 0.86], [0, h + 11, z]], lod ? 0.25 : [0.32, 0.16], {
            sides: 4,
            seg: lod ? 2 : 5,
            cap: false,
          });
        }
      led(k, LED.gold, 10).ball(lod ? 2 : 2.2, { y: h - 3.4, z, ico: lod ? 0 : 1 });
      beacon(k, 0, h + 11.4, z, 0.5);
    },
  },
  // hotel with a tall neon and a roof garden
  hoteli: {
    h: 50,
    draw: (k, h, lod, r) => {
      const W = 22,
        D = 16,
        col = r.pick(['#e88f72', '#d98a9a', '#e8b06a']),
        P = rect(W, D);
      base(k, P, 5.6, lod, r, '#5a4038');
      k.paint(...wall(col, { gloss: -0.6 })).tower(P, 5.6, h, 'punch', { seed: r.int(1, 90) });
      if (lod > 1) {
        led(k, LED.pink, 4).box(0.6, 15, 3, { x: W / 2 + 0.4, y: h - 22, z: 1.6 });
        return;
      }
      k.paint(chalk, { gloss: -0.3 });
      belt(k, P, h - 0.1, 1.1, 0.6);
      belt(k, P, 5.5, 0.6, 0.5);
      if (!lod) {
        for (let i = 0; i < 8; i++) k.box(0.34, h - 6, 0.4, { x: -W / 2 + 0.1 + (i * (W - 0.2)) / 7, y: 5.6, z: 0.12 });
        for (let f = 1; f < 13; f++)
          for (const s of [0, 3, 6]) {
            const x = -W / 2 + 0.1 + ((s + 0.5) * (W - 0.2)) / 7;
            k.paint(chalk, { gloss: -0.3 }).box(2.6, 0.14, 1.0, { x, y: 5.6 + f * 3.2 + 0.3, z: 0.5 });
            k.paint('#3a3440', { gloss: 0.3 }).box(2.6, 0.8, 0.05, { x, y: 5.75 + f * 3.2 + 0.3, z: 0.98 });
          }
      }
      k.group({ x: W / 2 + 0.6, y: h - 13, z: 2 }, () => {
        k.paint('#17141f').box(0.5, 17, 3.4, { base: false });
        for (const s of [-1, 1]) k.print('neon:hoteli', 3.0, 16.4, { x: s * 0.27, ry: (s * Math.PI) / 2, glow: 3.6 });
        led(k, LED.pink, 6);
        for (const q of [-1, 1]) k.box(0.56, 17.2, 0.14, { z: q * 1.72, base: false });
        k.paint(DARK);
        for (const y of [-6, 6]) k.box(1, 0.3, 1, { x: -0.3, y, z: -2 });
      });
      k.paint('#17141f').box(9, 0.4, 4.4, { y: 4.1, z: 2 });
      led(k, LED.gold, 6).box(8.6, 0.1, 4, { y: 4.02, z: 2 });
      if (lod) {
        k.paint(teal).cone(3, 1.4, { y: h + 3, z: -5, seg: 6 });
        return;
      }
      for (const s of [-1, 1]) {
        k.paint('#d9a441', { gloss: 0.6 });
        bar(k, [s * 4.2, 0, 3.9], [s * 4.2, 4.2, 3.9], 0.14, 6);
      }
      for (let i = 0; i < 5; i++) {
        const x = -8 + i * 4,
          z = -4 - (i % 2) * 3;
        k.paint(STEEL);
        bar(k, [x, h, z], [x, h + 2.9, z], 0.06, 4);
        k.paint([teal, coral, yolk][i % 3], { gloss: 0.1 }).cone(1.7, 0.8, { x, y: h + 2.5, z, seg: 8 });
      }
      led(k, LED.white, 6);
      for (let i = 0; i < 18; i++) {
        const t = i / 17;
        k.ball(0.13, { x: lerp(-W / 2 + 0.6, W / 2 - 0.6, t), y: h + 3.6 - Math.sin(t * Math.PI * 3) ** 2 * 0.7, z: -1, ico: 0 });
      }
      roofKit(k, 3, h, -D + 4, 10, 5, 0, r, { mast: 0 });
    },
  },
  // two slabs under a pair of giant tusks
  pembe: {
    h: 138,
    draw: (k, h, lod, r) => {
      const z = -13;
      base(k, rect(34, 26), 9, lod, r, '#4a4038');
      for (const s of [-1, 1]) {
        const P = rect(12.5, 19, -3.5, lod > 1 ? 0 : 1.4, s * 8.6);
        k.paint(...wall('#cbb79a')).tower(P, 9, h - 10 + (s > 0 ? 0 : -8), 'grid', { seed: 51 + s });
        if (lod < 2) {
          k.paint('#e6d8c0', { gloss: -0.4, tint: 1 });
          belt(k, P, h - 10.2 + (s > 0 ? 0 : -8), 1.4, 0.5);
          if (!lod) for (let y = 24; y < h - 20; y += 17) belt(k, P, y, 0.8, 0.5);
        }
      }
      k.paint('#22303c').tower(rect(5, 16, -5), 9, h - 5, 'curtain', { seed: 58, bay: 2.5 });
      led(k, LED.gold, 4);
      if (lod < 2) for (const s of [-1, 1]) k.box(0.25, h - 16, 0.3, { x: s * 2.45, y: 9, z: -4.9 });
      k.paint('#f7ecd2', { gloss: 0.35, glow: -0.62 });
      for (const s of [-1, 1])
        k.tube(
          [
            [s * 12, h - 9 + (s > 0 ? 0 : -8), z],
            [s * 14.5, h + 4, z + 1],
            [s * 11, h + 17, z + 1.5],
            [s * 2.5, h + 26, z + 1],
          ],
          t => lerp(1.75, 0.25, Math.pow(t, 1.25)),
          { sides: lod > 1 ? 4 : lod ? 6 : 10, seg: lod > 1 ? 4 : lod ? 6 : 14 },
        );
      led(k, LED.white, 9);
      if (lod < 2) for (const s of [-1, 1]) k.box(1.4, 0.4, 1.4, { x: s * 10.2, y: h - 8.6 + (s > 0 ? 0 : -8), z: z + 4.5 });
      beacon(k, 0, h - 4, z, 0.6);
    },
  },
};
export const TOWER_IDS = Object.keys(T);
/** A tower. id: one of TOWER_IDS. h: height in metres (each has its own natural height). seed: colours, lit rooms, roof clutter. Instance colour tints the walls. */
export function tower({ id = 'mnara', h, seed = 1 } = {}) {
  const t = T[id],
    H = h || t.h,
    M = structMaterial({ facade: true }),
    p = prop(
      [0, 1, 2].map(lod => [
        k => {
          t.draw(k, H, lod, rng(seed * 977 + 13));
          if (lod < 2) k.ground(6, 0.3);
        },
        [150, 470, 6000][lod],
      ]),
      { material: M },
    );
  p.id = id;
  return p;
}
/** One of each. */
export const towers = ({ seed = 1 } = {}) => TOWER_IDS.map((id, i) => tower({ id, seed: seed + i }));
export { LED, SHOPS, beacon, led, edges };
