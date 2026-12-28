// Things that carry people and loads: matatus, cars, tuk-tuks, boda-bodas, lorries and buses for the traffic; dhows and canoes for the bay; the ALFAJIRI train.
// Road vehicles point their nose at −Z with the origin on the ground between the wheels. Each is a prop { lods, dims: { length, width, height }, pools }.
// Body colour comes from the instance colour (see CAR_COLORS). For things that move use Fleet: it picks detail levels, writes matrices and lays the headlight pools.
import * as THREE from 'three';
import { prop, crease, uvOf, aspectOf, MATATU_IDS, KANGA_IDS, KANGA_COLORS, PAINT, LightPools, Batch } from './signs.js';
import { figure, seated, SKIN } from './people.js';
import { rng, lerp, clamp, smooth, TAU } from '../../core/math.js';
import { G } from '../../render/shared.js';
export { MATATU_IDS };
export * from './vehicles_boats.js';
export * from './vehicles_train.js';
const { ink, chalk, yolk, red, teal, coral } = PAINT,
  GLASS = '#1c2a36',
  TYRE = '#1b1a1e',
  CHROME = '#c9ced6',
  DARK = '#1f2128',
  HEAD = '#fff0cc',
  TAIL = '#d81e10';
/** Everyday paint for traffic: pass one as the instance colour. */
export const CAR_COLORS = [
  '#e8e6df',
  '#d9dbd8',
  '#b9bec4',
  '#2b2f38',
  '#8a1f2a',
  '#c23b2a',
  '#1f4f7a',
  '#3f7fa8',
  '#2f6b4f',
  '#c8a24a',
  '#7d8a93',
  '#efe0bd',
  '#4a3a63',
  '#d9772e',
  '#8fb7c4',
  '#f2efe6',
];
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(),
  bar = (k, a, b, r = 0.03, sides = 5) => k.tube([a, b], r, { sides, seg: 1, cap: false, straight: true });

// ---------------------------------------------------------------- body building
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3();
/** Wheel cut-out for the bottom edge of a side view, rear to front. */
const arch = (u, r, y0, n = 7) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / n);
    return [u + Math.cos(a) * r, y0 + Math.sin(a) * r];
  });
/** A body from its side view: outline [[forward, up], ...] with the nose to the right, anticlockwise from the bottom rear. Edges are chamfered by b.
 *  slim(y, u): width scale. art: { name, u0, u1, y0, y1 } wraps an atlas print over both flat sides. */
function hull(k, line, W, { b = 0.07, slim = null, art = null, deg = 50, floor = true } = {}) {
  const n = line.length,
    X = W / 2,
    inn = line.map((p, i) => {
      const a = line[(i + n - 1) % n],
        c = line[(i + 1) % n],
        x1 = p[0] - a[0],
        y1 = p[1] - a[1],
        x2 = c[0] - p[0],
        y2 = c[1] - p[1],
        l1 = Math.hypot(x1, y1) || 1,
        l2 = Math.hypot(x2, y2) || 1;
      let nx = -(y1 / l1 + y2 / l2),
        ny = x1 / l1 + x2 / l2;
      const l = Math.hypot(nx, ny) || 1,
        q = b / Math.max(0.5, l / 2);
      return [p[0] + (nx / l) * q, p[1] + (ny / l) * q];
    }),
    sc = p => (slim ? slim(p[1], p[0]) : 1),
    at = (p, s, inset) => [s * (X - inset) * sc(p), p[1], -p[0]],
    side = [],
    rest = [],
    T = THREE.ShapeUtils.triangulateShape(
      inn.map(p => new THREE.Vector2(p[0], p[1])),
      [],
    );
  for (const t of T) {
    let [p, q, r] = t.map(i => inn[i]);
    if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 0) [q, r] = [r, q];
    side.push(...at(p, 1, 0), ...at(q, 1, 0), ...at(r, 1, 0), ...at(p, -1, 0), ...at(r, -1, 0), ...at(q, -1, 0));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      p = line[i],
      q = line[j],
      P = inn[i],
      Q = inn[j];
    for (const s of [1, -1]) {
      const A = at(P, s, 0),
        B = at(Q, s, 0),
        C = at(q, s, b),
        D = at(p, s, b);
      rest.push(...(s > 0 ? [...A, ...D, ...C, ...A, ...C, ...B] : [...A, ...C, ...D, ...A, ...B, ...C]));
    }
    if (!floor && q[0] > p[0] && Math.abs(p[1] - q[1]) < 0.12 && p[1] < 1) continue;
    const A = at(p, 1, b),
      B = at(q, 1, b),
      C = at(q, -1, b),
      D = at(p, -1, b);
    rest.push(...A, ...C, ...B, ...A, ...D, ...C);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...side, ...rest], 3));
  const G2 = crease(g, deg),
    N = side.length / 3;
  if (!art) {
    k.geo(G2, { smooth: true });
    return k;
  }
  const cut = (a, i, c) => {
      const o = new THREE.BufferGeometry();
      for (const m of ['position', 'normal']) o.setAttribute(m, new THREE.BufferAttribute(a.attributes[m].array.slice(i * 3, c * 3), 3));
      return o;
    },
    S = cut(G2, 0, N),
    R = cut(G2, N, G2.attributes.position.count),
    [u0, v0, u1, v1] = uvOf(art.name),
    uv = [],
    pos = S.attributes.position.array;
  for (let i = 0; i < N; i++) {
    const right = pos[i * 3] > 0,
      f = clamp((-pos[i * 3 + 2] - art.u0) / (art.u1 - art.u0), 0.004, 0.996),
      t = clamp((pos[i * 3 + 1] - art.y0) / (art.y1 - art.y0), 0.004, 0.996);
    uv.push(lerp(u0, u1, right ? f : 1 - f), lerp(v0, v1, t));
  }
  k.geo(R, { smooth: true });
  const keep = { ...k.st };
  Object.assign(k.st, { color: new THREE.Color('#fff'), tint: 0, glow: art.glow || 0, gloss: art.gloss ?? 0.45 });
  k.emit(S, { smooth: true }, uv);
  k.st = keep;
  return k;
}
/** Tyre and cap. */
function wheel(k, x, u, r, w, { lod = 0, cap = CHROME, spokes = 5, s = Math.sign(x) || 1 } = {}) {
  if (lod) {
    k.paint(TYRE).cyl(r, r, w, { rz: Math.PI / 2, x: x + w / 2, y: r, z: -u, seg: 8 });
    k.paint(cap, { gloss: 0.5 }).geo(new THREE.CircleGeometry(r * 0.6, 6), { ry: (s * Math.PI) / 2, x: x + s * (w / 2 + 0.01), y: r, z: -u });
    return k;
  }
  k.group({ x, y: r, z: -u, ry: s > 0 ? 0 : Math.PI }, () => {
    k.paint(TYRE).lathe(
      [
        [r * 0.62, w * 0.5],
        [r * 0.92, w * 0.5],
        [r, w * 0.32],
        [r, -w * 0.32],
        [r * 0.92, -w * 0.5],
      ],
      { rz: -Math.PI / 2, seg: 16 },
    );
    k.paint('#2a2b31').geo(new THREE.CircleGeometry(r * 0.64, 14), { ry: Math.PI / 2, x: w * 0.34 });
    k.paint(cap, { gloss: 0.55 });
    if (spokes)
      for (let i = 0; i < spokes; i++)
        k.group({ rx: (i / spokes) * TAU }, () => k.box(0.03, r * 0.56, r * 0.2, { x: w * 0.4, y: r * 0.04, taper: [1, 0.72] }));
    else k.geo(new THREE.CircleGeometry(r * 0.6, 12), { ry: Math.PI / 2, x: w * 0.4 });
    k.cyl(r * 0.16, r * 0.2, 0.05, { rz: -Math.PI / 2, x: w * 0.38, seg: 8 });
  });
  return k;
}
/** Lamp lens that shows its colour by day and burns at night. Red ones answer to an item's brake, amber ones to its turn (see Batch). shape: 'round' or 'bar'. dir −1: nose, 1: tail. */
const lens = (k, x, y, u, w, h, color, g, dir, round = false) => {
  k.paint(color, { glow: -g, gloss: 0.5, sway: color === TAIL ? -1 : color === '#ff9a2a' ? (x < 0 ? -2 : -3) : 0 });
  const o = { x, y, z: -u, ry: dir < 0 ? Math.PI : 0 };
  return round ? k.geo(new THREE.CircleGeometry(w / 2, 12), o) : k.geo(new THREE.PlaneGeometry(w, h), o);
};
const glassSide = (k, W, y0, y1, u0, u1, slim, glow = 0, color = GLASS, out = 0.012) => {
  for (const s of [1, -1]) {
    const x = y => s * ((W / 2) * (slim ? slim(y, (u0 + u1) / 2) : 1) + out),
      a = [x(y0), y0, -u0],
      b = [x(y0), y0, -u1],
      c = [x(y1), y1, -u1],
      d = [x(y1), y1, -u0];
    k.paint(color, { gloss: 0.92, glow });
    k.raw(s > 0 ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...c, ...b, ...a, ...d, ...c], { crease: 1 });
  }
  return k;
};
/** Pane across the width between two points of the side view, facing out. */
const glassAcross = (k, W, p, q, slim, color = GLASS, glow = 0, inset = 0.12) => {
  const w = y => (W / 2 - inset) * (slim ? slim(y, p[0]) : 1),
    a = [w(p[1]), p[1], -p[0]],
    b = [-w(p[1]), p[1], -p[0]],
    c = [-w(q[1]), q[1], -q[0]],
    d = [w(q[1]), q[1], -q[0]];
  k.paint(color, { gloss: 0.92, glow });
  return k.raw([...a, ...b, ...c, ...a, ...c, ...d], { crease: 1 });
};
const strips = (k, W, list, y0, y1, slim, color = '#14161b') => {
  k.paint(color);
  for (const u of list)
    for (const s of [1, -1]) {
      const x = y => s * ((W / 2) * (slim ? slim(y, u) : 1) + 0.006);
      k.raw(
        s > 0
          ? [x(y0), y0, -u + 0.012, x(y0), y0, -u - 0.012, x(y1), y1, -u - 0.012, x(y0), y0, -u + 0.012, x(y1), y1, -u - 0.012, x(y1), y1, -u + 0.012]
          : [
              x(y0),
              y0,
              -u - 0.012,
              x(y0),
              y0,
              -u + 0.012,
              x(y1),
              y1,
              -u + 0.012,
              x(y0),
              y0,
              -u - 0.012,
              x(y1),
              y1,
              -u + 0.012,
              x(y1),
              y1,
              -u - 0.012,
            ],
        { crease: 1 },
      );
    }
  return k;
};
const done = (levels, dims, extra = {}) => {
  const p = prop(levels, extra);
  p.dims = { ...dims, w: dims.width, h: dims.height, d: dims.length };
  return p;
};
const BODY = { gloss: 0.72, tint: 1 },
  beams = (L, W) => [
    { x: 0, z: -L / 2 - 4.6, w: W * 1.7, l: 10.5, color: new THREE.Color('#ffe6b8'), power: 0.62 },
    { x: 0, z: L / 2 + 1.1, w: W * 1.1, l: 2.6, color: new THREE.Color('#ff2a14'), power: 0.22 },
  ];

// ---------------------------------------------------------------- matatus
const MAT = {
  kasi: ['#3a0f8a', '#20e3a2', '#c21fa0'],
  simba: ['#e8681c', '#ffd23a', '#ffb21a'],
  malaika: ['#1f5fb8', '#ff7ac0', '#0f9fb8'],
  tetemesha: ['#17141f', '#ff2f4e', '#3a3446'],
  bahari: ['#0a3566', '#5fd0ff', '#0f86b8'],
  moto: ['#5a0c0e', '#ff6a1f', '#ffc02e'],
};
/** Minibus with painted sides, party lights inside, an LED sign and a conductor hanging out of the door. id: one of MATATU_IDS. */
export function matatu(id = 'kasi') {
  const [base, halo, two] = MAT[id] || MAT.kasi,
    W = 2.14,
    y0 = 0.5,
    wr = 0.43,
    uf = 2.32,
    ur = -2.02,
    roof = 2.82,
    slim = y => 1 - 0.075 * smooth(1.6, roof, y),
    glow = '#' + new THREE.Color(halo).multiplyScalar(0.09).getHexString(),
    r0 = rng(MATATU_IDS.indexOf(id) + 3);
  const line = n => [
    [-3.55, y0 + 0.08],
    ...(n ? arch(ur, wr + 0.1, y0, n) : []),
    ...(n ? arch(uf, wr + 0.1, y0, n) : []),
    [3.42, y0 + 0.04],
    [3.56, y0 + 0.2],
    [3.6, 1.12],
    [3.5, 1.3],
    [3.06, 2.56],
    [2.72, roof],
    [-3.3, roof + 0.02],
    [-3.52, 2.68],
    [-3.6, 0.8],
  ];
  const draw = lod => k => {
    k.paint(base, { gloss: 0.6 });
    hull(k, line(lod ? (lod > 1 ? 0 : 3) : 8), W, {
      slim,
      b: 0.08,
      art: { name: 'mat:' + id, u0: -3.5, u1: 3.2, y0: 0.5, y1: 2.72, glow: -0.32 },
      floor: !lod,
    });
    // back: the print with the slogan and the number plate
    k.panel('matrear:' + id, [-W / 2 + 0.12, 0.74, 3.615], [W / 2 - 0.12, 0.74, 3.615], [W / 2 - 0.19, 2.62, 3.545], [-W / 2 + 0.19, 2.62, 3.545], {
      glow: -0.35,
    });
    for (const s of [-1, 1]) {
      lens(k, s * (W / 2 - 0.1), 1.35, -3.64, 0.1, lod ? 0.7 : 0.9, TAIL, 4.5, 1);
      if (lod < 2) lens(k, s * (W / 2 - (lod ? 0.15 : 0.12)), 0.84, -3.645, lod ? 0.22 : 0.16, lod ? 0.26 : 0.2, '#ff9a2a', 3, 1);
    }
    // glass and the light inside
    glassAcross(k, W, [3.545, 1.36], [3.115, 2.5], slim);
    if (lod > 1) {
      glassSide(k, W, 2.02, 2.5, -3.1, 2.9, slim, -14, glow);
      lens(k, 0, 0.86, 3.63, 1.7, 0.16, HEAD, 6, -1);
      return;
    }
    const n = 5,
      w = 1.02;
    for (let i = 0; i < n; i++) glassSide(k, W, 2.0, 2.52, -3.2 + i * 1.16, -3.2 + i * 1.16 + w, slim, -15, glow);
    glassSide(k, W, 1.62, 2.46, 2.62, 3.08, slim, -5, glow);
    k.print('led:' + id, 1.5, 0.235, { y: 2.33, z: -3.235, ry: Math.PI, rx: -0.33, glow: 1.6 });
    k.paint(halo, { glow: 2.6 });
    for (const s of [1, -1]) k.box(0.03, 0.045, 6.3, { x: s * (W / 2 - 0.02), y: y0 - 0.02 });
    for (const s of [-1, 1]) {
      lens(k, s * 0.74, 0.9, 3.625, 0.36, 0.36, HEAD, 9, -1, true);
      if (!lod) {
        k.paint(halo, { glow: 1.4 }).torus(0.215, 0.022, { x: s * 0.74, y: 0.9, z: -3.62, seg: 14, sides: 4 });
        lens(k, s * 0.3, 0.9, 3.615, 0.18, 0.18, '#ffd9a0', 5, -1, true);
      }
      for (const u of [uf, ur]) wheel(k, s * (W / 2 - 0.17), u, wr, 0.26, { lod, cap: halo, spokes: 6 });
    }
    if (lod) {
      k.paint(DARK).box(W * 0.97, 0.22, 0.3, { y: 0.46, z: -3.6 });
      return;
    }
    // front: grille, bull bar, mirrors; roof: rack, lamps, speakers
    k.paint(DARK, { gloss: 0.3 })
      .block(W * 0.98, 0.24, 0.34, { b: 0.06, y: 0.44, z: -3.58 })
      .block(W * 0.98, 0.24, 0.26, { b: 0.06, y: 0.44, z: 3.6 });
    k.block(1.1, 0.24, 0.06, { b: 0.02, y: 1.06, z: -3.6 });
    k.paint(CHROME, { gloss: 0.85 });
    for (const y of [0.66, 1.0])
      k.tube(
        [
          [-0.85, y - 0.08, -3.7],
          [-0.7, y, -3.84],
          [0.7, y, -3.84],
          [0.85, y - 0.08, -3.7],
        ],
        0.032,
        { sides: 5, seg: 6 },
      );
    for (const s of [-1, 1]) bar(k, [s * 0.45, 0.5, -3.82], [s * 0.45, 1.06, -3.84], 0.028, 5);
    k.print('chevron', 1.3, 0.1, { y: 0.56, z: 3.735, color: '#ffd9a0' });
    for (const s of [-1, 1]) {
      bar(k.paint(DARK), [s * 0.95, 1.75, -3.3], [s * 1.28, 1.95, -3.62], 0.02, 4);
      k.block(0.07, 0.42, 0.2, { b: 0.025, x: s * 1.29, y: 1.62, z: -3.62 });
      k.paint(DARK);
      bar(k, [s * 0.8, roof, -2.4], [s * 0.8, roof + 0.16, -2.4], 0.02, 4);
      bar(k, [s * 0.8, roof, 2.9], [s * 0.8, roof + 0.16, 2.9], 0.02, 4);
      bar(k, [s * 0.8, roof + 0.16, -2.4], [s * 0.8, roof + 0.16, 2.9], 0.022, 5);
    }
    for (let i = 0; i < 6; i++) bar(k, [-0.8, roof + 0.15, -2.2 + i], [0.8, roof + 0.15, -2.2 + i], 0.015, 3);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.36;
      k.paint(DARK).cyl(0.1, 0.08, 0.1, { x, y: roof + 0.12, z: -2.55, rx: -Math.PI / 2, seg: 8 });
      lens(k, x, roof + 0.12, 2.662, 0.17, 0.17, i % 2 ? HEAD : halo, 7, -1, true);
    }
    if (id === 'tetemesha' || id === 'kasi')
      for (const s of [-1, 1]) {
        k.paint('#101015').block(0.6, 0.42, 0.5, { b: 0.05, x: s * 0.4, y: roof + 0.16, z: 1.9 });
        for (const f of [0, Math.PI])
          k.group({ x: s * 0.4, y: roof + 0.37, z: 1.9, ry: f }, () => {
            k.paint('#4a4b57', { gloss: 0.5 }).cyl(0.16, 0.16, 0.02, { z: 0.25, rx: Math.PI / 2, seg: 10 });
            k.paint(halo, { glow: -1.5 }).cyl(0.06, 0.06, 0.03, { z: 0.255, rx: Math.PI / 2, seg: 8 });
          });
      }
    else {
      const bags = ['#c8a06a', '#7a4e2c', '#2f86c4', '#e0b13a', '#8a9a5a'];
      for (let i = 0; i < 4; i++)
        k.paint(bags[(i + r0.int(0, 4)) % 5], { jitter: 0.1 }).block(r0.range(0.5, 0.8), r0.range(0.24, 0.42), r0.range(0.4, 0.7), {
          b: 0.08,
          x: r0.range(-0.4, 0.4),
          y: roof + 0.17,
          z: 0.1 + i * 0.72,
          ry: r0.range(-0.3, 0.3),
        });
    }
    k.paint(base, { gloss: 0.6 }).slab(
      [
        [-0.95, 0],
        [0.95, 0],
        [0.9, 0.07],
        [-0.9, 0.07],
      ],
      0.5,
      { y: roof + 0.16, z: 3.12, rx: -0.16, bevel: 0.02 },
    );
    for (const s of [-1, 1]) bar(k, [s * 0.7, roof, 3.2], [s * 0.75, roof + 0.2, 3.3], 0.03, 4);
    lens(k, 0, roof + 0.24, -3.64, 1.1, 0.05, TAIL, 5, 1);
    // the open door and the conductor
    k.paint('#0d0b12').box(0.02, 1.62, 0.74, { x: -W / 2 - 0.008, y: 0.62, z: -2.62 + 0.62 });
    k.paint(halo, { glow: -0.9 }).box(0.022, 0.05, 0.74, { x: -W / 2 - 0.012, y: 2.2, z: -2 });
    k.paint(CHROME, { gloss: 0.6 });
    bar(k, [-W / 2 - 0.07, 1.0, -1.66], [-W / 2 - 0.07, 2.1, -1.66], 0.018, 5);
    figure(k, {
      lod: 1,
      x: -W / 2 - 0.16,
      y: 0.52,
      z: -1.92,
      ry: Math.PI + 0.5,
      s: 0.97,
      wear: ['trousers', 'short', 'cap'],
      top: two,
      bottom: '#24345c',
      accent: halo,
      skin: SKIN[r0.int(0, 5)],
      R: [1.5, 0.5, 0, 0.5],
      L: [1.9, 0.2, 0, 0.5],
      legL: [0.5, 0.2, 0.9],
      legR: [-0.06, 0.1, 0.05],
      roll: 0.22,
      head: [0.3, 0, 0],
    });
  };
  return done(
    [
      [draw(0), 48],
      [draw(1), 170],
      [draw(2), 700],
    ],
    { length: 7.2, width: W, height: 3.05 },
    { pools: [...beams(7.2, W), { x: 0, z: 0, w: 4.2, l: 9, color: new THREE.Color(halo), power: 0.75 }] },
  );
}
/** All six, in the order of MATATU_IDS. */
export const matatus = () => MATATU_IDS.map(matatu);

// ---------------------------------------------------------------- cars
const CARS = {
  hatch: {
    L: 3.8,
    W: 1.66,
    y0: 0.26,
    belt: 0.9,
    roof: 1.47,
    r: 0.29,
    uf: 1.22,
    ur: -1.18,
    hood: 0.74,
    cowl: 0.98,
    rf: 0.42,
    rr: -1.3,
    base: -1.62,
    deck: -1.66,
  },
  saloon: {
    L: 4.45,
    W: 1.72,
    y0: 0.26,
    belt: 0.9,
    roof: 1.42,
    r: 0.31,
    uf: 1.36,
    ur: -1.3,
    hood: 0.74,
    cowl: 0.95,
    rf: 0.3,
    rr: -0.72,
    base: -1.4,
    deck: -1.42,
  },
  estate: {
    L: 4.55,
    W: 1.72,
    y0: 0.27,
    belt: 0.92,
    roof: 1.5,
    r: 0.31,
    uf: 1.4,
    ur: -1.32,
    hood: 0.76,
    cowl: 1.0,
    rf: 0.38,
    rr: -1.78,
    base: -2.08,
    deck: -2.12,
    rack: true,
  },
  jeep: {
    L: 4.35,
    W: 1.84,
    y0: 0.46,
    belt: 1.12,
    roof: 1.86,
    r: 0.39,
    uf: 1.32,
    ur: -1.28,
    hood: 1.02,
    cowl: 0.92,
    rf: 0.62,
    rr: -1.82,
    base: -1.98,
    deck: -2.02,
    rack: true,
    spare: true,
  },
  pickup: {
    L: 4.95,
    W: 1.8,
    y0: 0.42,
    belt: 1.02,
    roof: 1.72,
    r: 0.37,
    uf: 1.52,
    ur: -1.42,
    hood: 0.94,
    cowl: 1.05,
    rf: 0.62,
    rr: -0.34,
    base: -0.5,
    deck: -0.52,
    bed: true,
  },
};
/** City car. style: hatch saloon estate jeep pickup. opts: taxi, safari (khaki, open roof), load (pickup), seed. */
export function car(style = 'hatch', { taxi = false, safari = false, load = true, seed = 1 } = {}) {
  const C = CARS[style],
    { L, W, y0, belt, roof, r, uf, ur, hood, cowl, rf, rr, base, deck } = C,
    F = L / 2,
    R = -L / 2,
    slim = y => 1 - 0.2 * smooth(belt - 0.05, roof, y) - 0.03 * smooth(belt, y0, y),
    P = safari ? { gloss: 0.1 } : BODY,
    paint = safari ? '#b8a06a' : '#fff';
  const lower = n => [
      [R + 0.1, y0 + 0.12],
      ...(n ? arch(ur, r + 0.06, y0, n) : []),
      ...(n ? arch(uf, r + 0.06, y0, n) : []),
      [F - 0.12, y0 + 0.05],
      [F - 0.01, y0 + 0.2],
      [F - 0.02, hood - 0.1],
      [F - 0.2, hood + 0.02],
      [cowl, belt],
      [deck, belt + 0.02],
      [R + 0.07, belt + (C.bed ? 0.02 : -0.02)],
      [R, belt - 0.14],
      [R + 0.01, y0 + 0.3],
    ],
    cab = [
      [base, belt - 0.06],
      [cowl + 0.04, belt - 0.06],
      [rf, roof - 0.06],
      [rf - 0.18, roof],
      [rr + 0.14, roof + 0.01],
      [rr, roof - 0.05],
    ];
  const draw = lod => k => {
    const q = rng(seed * 77);
    k.paint(paint, P);
    hull(k, lower(lod ? (lod > 1 ? 0 : 3) : 7), W, { slim, b: lod ? 0.05 : 0.09, floor: !lod });
    k.paint(GLASS, { gloss: 0.92 });
    hull(k, cab, W * 0.9, { slim, b: 0.05, floor: false });
    k.paint(paint, P);
    hull(
      k,
      [
        [rr - 0.02, roof - 0.055],
        [rf + 0.02, roof - 0.075],
        [rf - 0.17, roof + 0.02],
        [rr + 0.14, roof + 0.03],
      ],
      W * 0.9 + 0.03,
      { slim, b: 0.04 },
    );
    lens(k, 0, hood - 0.13, F + 0.004, W - 0.22, 0.11, HEAD, lod > 1 ? 7 : 0, -1);
    if (lod > 1) {
      for (const s of [-1, 1]) lens(k, s * (W / 2 - 0.22), belt - 0.22, R - 0.004, 0.3, 0.14, TAIL, 5, 1);
      if (taxi) k.paint(yolk).box(W * 1.01, 0.1, L * 0.7, { y: belt - 0.24 });
      return;
    }
    for (const s of [-1, 1]) {
      const x = s * (W / 2 - 0.24);
      if (C.bed || style === 'jeep') {
        k.paint(DARK).cyl(0.16, 0.16, 0.03, { x, y: hood - 0.13, z: -F - 0.008, rx: Math.PI / 2, seg: 12 });
        lens(k, x, hood - 0.13, F + 0.03, 0.25, 0.25, HEAD, 9, -1, true);
      } else lens(k, x, hood - 0.13, F + 0.012, 0.34, 0.15, HEAD, 9, -1);
      lens(k, x, belt - 0.22, R - 0.008, 0.3, 0.16, TAIL, 5, 1);
      if (!lod) {
        lens(k, s * (W / 2 - 0.05), hood - 0.13, F - 0.02, 0.08, 0.13, '#ff9a2a', 2.5, -1);
      }
      lens(k, x - s * 0.22, belt - 0.22, R - 0.01, lod ? 0.16 : 0.12, 0.16, '#ff9a2a', 1.4, 1);
      for (const u of [uf, ur])
        wheel(k, s * (W / 2 - 0.11), u, r, 0.2, { lod, cap: C.bed || safari ? '#d8d2c2' : CHROME, spokes: C.bed || safari ? 0 : 5 });
    }
    k.paint(DARK, { gloss: 0.1 })[lod ? 'box' : 'block'](W * 0.96, 0.17, 0.2, { b: 0.05, y: y0 + 0.1, z: -F + 0.02 });
    k[lod ? 'box' : 'block'](W * 0.96, 0.17, 0.2, { b: 0.05, y: y0 + 0.16, z: -R - 0.02 });
    if (taxi) {
      k.paint(yolk);
      for (const s of [-1, 1]) k.box(0.012, 0.12, L * 0.62, { x: s * (W / 2 + 0.004), y: belt - 0.3, z: 0.1 });
      k.paint(ink).block(0.72, 0.06, 0.2, { b: 0.015, y: roof + 0.03, z: 0.1 });
      for (const f of [0, Math.PI]) k.group({ y: roof + 0.19, z: 0.1, ry: f }, () => k.print('led:teksi', 0.68, 0.16, { z: 0.06, glow: 1.6 }));
    }
    if (lod) {
      if (C.bed) k.paint('#c9b58a').box(W * 0.8, 0.35, 1.6, { y: belt - 0.05, z: 1.5 });
      return;
    }
    // pillars, seams, mirrors, plates
    k.paint(paint, P);
    for (const s of [-1, 1]) {
      const X = y => s * W * 0.45 * slim(y);
      for (const [u0, u1] of [
        [cowl + 0.03, rf + 0.01],
        [base + 0.02, rr + 0.01],
      ])
        bar(k, [X(belt) + s * 0.005, belt - 0.03, -u0], [X(roof - 0.05) + s * 0.005, roof - 0.05, -u1], 0.035, 4);
      const m = [lerp(cowl, base, style === 'pickup' ? 0.52 : 0.42), ...(style === 'estate' || style === 'jeep' ? [lerp(cowl, base, 0.74)] : [])];
      for (const u of m) bar(k, [X(belt) + s * 0.004, belt - 0.03, -u], [X(roof - 0.05) + s * 0.004, roof - 0.05, -u + 0.04], 0.032, 4);
      k.block(0.1, 0.13, 0.16, { b: 0.03, x: s * (W / 2 + 0.05), y: belt, z: -cowl + 0.22 });
    }
    k.paint(DARK).box(W * 0.46, 0.13, 0.02, { y: hood - 0.2, z: -F - 0.004 });
    const doors = [
      lerp(cowl, base, 0.06),
      lerp(cowl, base, style === 'pickup' ? 0.97 : 0.45),
      ...(style === 'saloon' || style === 'estate' || style === 'jeep' ? [lerp(cowl, base, 0.84)] : []),
    ];
    strips(k, W, doors, y0 + 0.12, belt - 0.04, slim);
    k.paint(CHROME, { gloss: 0.7 });
    for (const u of doors.slice(0, -1))
      for (const s of [-1, 1])
        k.box(0.03, 0.035, 0.14, { x: s * ((W / 2) * slim(belt - 0.14) + 0.005), y: belt - 0.16, z: -u + (doors[1] < u ? 0.7 : 0) });
    for (const [z, c, ry] of [
      [-F - 0.09, '#f2efe4', Math.PI],
      [-R + 0.09, yolk, 0],
    ])
      k.paint(c).geo(new THREE.PlaneGeometry(0.46, 0.11), { y: y0 + 0.2, z, ry });
    if (C.rack && !safari) {
      k.paint(DARK);
      for (const s of [-1, 1]) bar(k, [s * W * 0.32, roof + 0.07, -rf + 0.3], [s * W * 0.32, roof + 0.07, -rr - 0.1], 0.018, 4);
      if (q.chance(0.6)) k.paint(q.pick(['#8a5a34', '#3c7ac8', '#c8a06a'])).block(W * 0.5, 0.24, 0.9, { b: 0.08, y: roof + 0.06, z: 0.55 });
    }
    if (C.spare)
      k.group({ y: belt - 0.2 - r, z: F + 0.1, ry: -Math.PI / 2 }, () => wheel(k, 0, 0, r * 0.92, 0.2, { spokes: 0, s: 1, cap: '#d8d2c2' }));
    if (C.bed) {
      k.paint('#3a3530').box(W * 0.84, 0.03, F * 0.72 + 0.3, { y: belt + 0.012, z: lerp(-base, -R, 0.52) });
      if (load) {
        const w = q.pick(['sacks', 'cans', 'sofa', 'green']);
        for (let i = 0; i < 9; i++) {
          const x = ((i % 3) - 1) * 0.48,
            z = 1.0 + ((i / 3) | 0) * 0.52;
          if (w === 'sacks')
            k.paint(q.pick(['#d9c7a0', '#cdb98c', '#e4d6b4']), { jitter: 0.08 }).block(0.46, 0.3, 0.6, {
              b: 0.13,
              x,
              y: belt + 0.02 + (i % 2) * 0.1,
              z,
              ry: q.range(-0.2, 0.2),
            });
          else if (w === 'cans') k.paint(yolk, { gloss: 0.25, jitter: 0.1 }).block(0.3, 0.44, 0.4, { b: 0.06, x, y: belt + 0.02, z });
          else if (w === 'green') {
            k.paint(q.pick(['#5f8f34', '#76a63e', '#4c7a2c']), { jitter: 0.14 }).ball(0.3, { x, y: belt + 0.2, z, ico: 1, s: [1, 0.8, 1] });
          }
        }
        if (w === 'sofa') {
          k.paint('#b23a5a')
            .block(1.4, 0.3, 0.66, { b: 0.1, y: belt + 0.02, z: 1.5 })
            .block(1.4, 0.6, 0.22, { b: 0.08, y: belt + 0.2, z: 1.85 });
          for (const s of [-1, 1]) k.block(0.22, 0.46, 0.7, { b: 0.08, x: s * 0.66, y: belt + 0.04, z: 1.5 });
        }
      }
    }
    if (safari) {
      k.paint(paint, P).block(W * 0.74, 0.06, 1.7, { b: 0.02, y: roof + 0.52, z: 0.55 });
      k.paint(DARK);
      for (const s of [-1, 1]) for (const z of [-0.2, 1.3]) bar(k, [s * W * 0.33, roof, z], [s * W * 0.33, roof + 0.52, z], 0.02, 4);
      for (const [x, z, t] of [
        [-0.35, 0.2, '#e8dcc0'],
        [0.3, 0.5, '#8fd0e8'],
      ])
        figure(k, {
          lod: 1,
          x,
          z,
          y: roof - 1.02,
          ry: Math.PI + x,
          wear: ['short', 'hat'],
          top: t,
          accent: '#7a4e2c',
          skin: SKIN[7 - (z > 0.4 ? 0 : 4)],
          R: x > 0 ? [0.1, 1.2, 0.8, 0.8] : [2.5, 0.2, 0, 0.3],
        });
    }
  };
  return done(
    [
      [draw(0), 42],
      [draw(1), 140],
      [draw(2), 560],
    ],
    { length: L, width: W, height: roof + 0.05 },
    { pools: beams(L, W) },
  );
}
/** The little shared taxi van: yellow band, short nose. */
export function van({ seed = 1 } = {}) {
  const W = 1.76,
    y0 = 0.34,
    r = 0.33,
    uf = 1.55,
    ur = -1.35,
    roof = 2.18,
    slim = y => 1 - 0.1 * smooth(1.2, roof, y),
    line = n => [
      [-2.34, y0 + 0.1],
      ...(n ? arch(ur, r + 0.06, y0, n) : []),
      ...(n ? arch(uf, r + 0.06, y0, n) : []),
      [2.32, y0 + 0.04],
      [2.45, y0 + 0.22],
      [2.42, 0.96],
      [2.22, 1.14],
      [1.5, 2.06],
      [1.24, roof],
      [-2.12, roof + 0.02],
      [-2.32, 2.02],
      [-2.42, 0.8],
    ];
  const draw = lod => k => {
    k.paint('#fff', BODY);
    hull(k, line(lod ? (lod > 1 ? 0 : 3) : 7), W, { slim, b: 0.08, floor: !lod });
    k.paint(yolk, { gloss: 0.5 });
    for (const s of [1, -1]) k.box(0.012, 0.16, 4.55, { x: s * (W / 2 + 0.004), y: 1.0, z: 0.02 });
    glassAcross(k, W, [2.2, 1.17], [1.52, 2.02], slim);
    glassAcross(k, W, [-2.36, 2.0], [-2.4, 1.3], slim);
    if (lod > 1) {
      glassSide(k, W, 1.32, 1.9, -2.1, 1.4, slim);
      lens(k, 0, 0.82, 2.46, 1.5, 0.14, HEAD, 6, -1);
      for (const s of [-1, 1]) lens(k, s * 0.72, 0.95, -2.43, 0.16, 0.4, TAIL, 5, 1);
      return;
    }
    for (const [a, b] of [
      [-2.12, -1.2],
      [-1.12, -0.2],
      [-0.12, 0.72],
    ])
      glassSide(k, W, 1.32, 1.92, a, b, slim, -3.4, '#3a2c1c');
    glassSide(k, W, 1.3, 1.88, 0.82, 1.46, slim);
    for (const s of [-1, 1]) {
      lens(k, s * 0.66, 0.82, 2.455, 0.34, 0.2, HEAD, 9, -1);
      lens(k, s * 0.76, 0.98, -2.43, 0.15, 0.42, TAIL, 5, 1);
      lens(k, s * 0.76, 0.69, -2.43, 0.15, 0.14, '#ff9a2a', 2, 1);
      for (const u of [uf, ur]) wheel(k, s * (W / 2 - 0.11), u, r, 0.2, { lod, spokes: 0 });
    }
    k.paint(DARK)[lod ? 'box' : 'block'](W * 0.97, 0.2, 0.22, { b: 0.05, y: y0 + 0.06, z: -2.4 });
    k[lod ? 'box' : 'block'](W * 0.97, 0.2, 0.2, { b: 0.05, y: y0 + 0.06, z: 2.38 });
    if (lod) return;
    k.paint(DARK).box(1, 0.1, 0.02, { y: 1.02, z: -2.42 });
    strips(k, W, [0.78, 1.56, -0.16], y0 + 0.1, 1.28, slim);
    for (const s of [-1, 1]) {
      bar(k.paint(DARK), [s * 0.84, 1.3, -1.9], [s * 1.0, 1.36, -1.98], 0.018, 4);
      k.block(0.05, 0.24, 0.16, { b: 0.02, x: s * 1.02, y: 1.26, z: -2 });
      bar(k, [s * 0.62, roof + 0.1, -1], [s * 0.62, roof + 0.1, 1.8], 0.018, 4);
    }
    for (let i = 0; i < 4; i++) bar(k, [-0.62, roof + 0.1, -0.9 + i * 0.85], [0.62, roof + 0.1, -0.9 + i * 0.85], 0.013, 3);
    const q = rng(seed);
    if (q.chance(0.7)) {
      k.paint(q.pick(['#8a5a34', '#c8a06a', '#2f86c4']), { jitter: 0.1 }).block(0.9, 0.3, 0.8, { b: 0.1, y: roof + 0.1, z: 0.3 });
      k.paint(q.pick(['#e0b13a', '#7a2f8f', '#5f8f34'])).block(0.6, 0.36, 0.6, { b: 0.1, x: 0.1, y: roof + 0.1, z: 1.15 });
    }
    k.paint(yolk).geo(new THREE.PlaneGeometry(0.46, 0.11), { y: 0.72, z: 2.44 });
    k.paint('#f2efe4').geo(new THREE.PlaneGeometry(0.46, 0.11), { y: 0.52, z: -2.53, ry: Math.PI });
  };
  return done(
    [
      [draw(0), 44],
      [draw(1), 150],
      [draw(2), 600],
    ],
    { length: 4.95, width: W, height: 2.25 },
    { pools: beams(4.95, W) },
  );
}
/** Bus. kind: 'city' (lit windows, LED sign), 'shule' (yellow school bus) or 'mbali' (long distance, luggage on the roof). */
export function bus(kind = 'city', { seed = 1 } = {}) {
  const L = kind === 'shule' ? 9.4 : 11.2,
    F = L / 2,
    W = 2.5,
    y0 = 0.42,
    r = 0.5,
    uf = F - 2.5,
    ur = -F + 3,
    roof = 3.08,
    slim = y => 1 - 0.05 * smooth(1.8, roof, y),
    base = kind === 'shule' ? yolk : '#fff',
    P = { gloss: 0.6, tint: kind === 'shule' ? 0 : 1 },
    band = kind === 'shule' ? ink : kind === 'mbali' ? null : '#1b8a63';
  const line = n => [
    [-F + 0.06, y0 + 0.1],
    ...(n ? arch(ur, r + 0.08, y0, n) : []),
    ...(n ? arch(uf, r + 0.08, y0, n) : []),
    [F - 0.14, y0],
    [F, y0 + 0.25],
    [F, 1.2],
    [F - 0.36, 2.86],
    [F - 0.66, roof],
    [-F + 0.3, roof],
    [-F + 0.06, roof - 0.24],
    [-F, 0.9],
  ];
  const draw = lod => k => {
    k.paint(base, P);
    hull(k, line(lod ? (lod > 1 ? 0 : 3) : 8), W, { slim, b: 0.1, floor: !lod });
    if (band) {
      k.paint(band, { gloss: 0.5 });
      for (const s of [1, -1]) k.box(0.012, 0.42, L - 0.5, { x: s * (W / 2 + 0.004), y: 0.98, z: 0 });
    } else for (const s of [1, -1]) k.print('kikoi', L - 0.6, 0.62, { x: s * (W / 2 + 0.012), y: 1.16, ry: (s * Math.PI) / 2 });
    glassAcross(k, W, [F - 0.02, 1.28], [F - 0.33, 2.72], slim);
    if (lod > 1) {
      glassSide(k, W, 1.72, 2.56, -F + 0.5, F - 0.7, slim, -9, '#3a3222');
      for (const s of [-1, 1]) lens(k, s * 0.95, 1.2, -F - 0.01, 0.2, 0.5, TAIL, 5, 1);
      lens(k, 0, 0.86, F + 0.02, 2, 0.18, HEAD, 6, -1);
      return;
    }
    const n = Math.round((L - 1.9) / 1.35),
      w = (L - 1.9) / n;
    for (let i = 0; i < n; i++) glassSide(k, W, 1.7, 2.58, -F + 0.5 + i * w, -F + 0.5 + (i + 1) * w - 0.1, slim, -9.5, i % 3 ? '#3a3222' : '#2e3038');
    glassSide(k, W, 1.4, 2.6, F - 1.3, F - 0.55, slim, -2, '#2a2c30');
    glassAcross(k, W, [-F - 0.012, 2.56], [-F - 0.004, 1.75], slim, '#2a2a30', -4, 0.35);
    k.print(kind === 'shule' ? 'led:shule' : 'led:basi', 1.75, 0.27, {
      y: 2.86,
      z: -F + 0.27,
      ry: Math.PI,
      rx: -0.42,
      glow: kind === 'shule' ? -0.8 : 1.5,
    });
    for (const s of [-1, 1]) {
      lens(k, s * 0.92, 0.86, F + 0.015, 0.36, 0.24, HEAD, 9, -1);
      lens(k, s * 1.02, 1.15, -F - 0.015, 0.18, 0.62, TAIL, 5, 1);
      lens(k, s * 1.02, 0.72, -F - 0.012, 0.18, 0.14, '#ff9a2a', 3, 1);
      for (const u of [uf, ur]) wheel(k, s * (W / 2 - 0.18), u, r, 0.3, { lod, spokes: 0 });
    }
    if (kind === 'shule') k.panel('led:shule', [-0.9, 1.1, F + 0.02], [0.9, 1.1, F + 0.02], [0.9, 1.42, F + 0.02], [-0.9, 1.42, F + 0.02], {});
    if (kind === 'mbali') {
      const q = rng(seed * 5);
      k.paint(DARK);
      for (const s of [-1, 1]) bar(k, [s, roof + 0.28, -F + 2], [s, roof + 0.28, F - 0.7], 0.025, 4);
      const cols = ['#c8a06a', '#2f86c4', '#e0301f', '#8a9a5a', '#e0b13a', '#7a4e2c', '#5d6f8c'];
      for (let i = 0; i < (lod ? 5 : 13); i++)
        k.paint(q.pick(cols), { jitter: 0.12 })[lod ? 'box' : 'block'](q.range(0.5, 1.0), q.range(0.3, 0.66), q.range(0.5, 0.95), {
          b: 0.1,
          x: q.range(-0.55, 0.55),
          y: roof,
          z: lerp(-F + 2.4, F - 1.2, i / (lod ? 4 : 12)),
          ry: q.range(-0.3, 0.3),
        });
    }
    k.paint(DARK)[lod ? 'box' : 'block'](W * 0.97, 0.28, 0.22, { b: 0.06, y: 0.4, z: -F });
    k[lod ? 'box' : 'block'](W * 0.97, 0.28, 0.2, { b: 0.06, y: 0.4, z: F });
    if (lod) return;
    for (let i = 0; i < 5; i++) k.paint(DARK).box(1.4, 0.05, 0.02, { y: 0.74 + i * 0.1, z: F + 0.012 });
    for (const s of [-1, 1]) {
      bar(k.paint(DARK), [s * 1.1, 2.7, -F + 0.3], [s * 1.4, 2.5, -F - 0.12], 0.025, 4);
      k.block(0.07, 0.5, 0.22, { b: 0.025, x: s * 1.42, y: 2.02, z: -F - 0.13 });
    }
    strips(k, W, [F - 0.42, F - 1.36], 0.55, 2.62, slim);
    k.paint(DARK).box(1.7, 0.22, 2.6, { y: roof - 0.02, z: 0.4 });
  };
  return done(
    [
      [draw(0), 60],
      [draw(1), 190],
      [draw(2), 800],
    ],
    { length: L, width: W, height: 3.1 },
    { pools: beams(L, W) },
  );
}
/** Lorry. load: 'kasuku' (painted canvas top), 'maji' (water tanker) or 'ndizi' (a mountain of bananas). */
export function lorry(load = 'kasuku', { seed = 1 } = {}) {
  const W = 2.38,
    r = 0.5,
    F = 4.1,
    cabP = { gloss: 0.55, tint: 1 },
    slim = y => 1 - 0.06 * smooth(1.6, 2.7, y),
    cab = n => [
      [1.72, 0.72],
      ...(n ? arch(2.85, r + 0.1, 0.62, n) : []),
      [3.8, 0.58],
      [3.98, 0.74],
      [4.02, 1.4],
      [3.92, 1.6],
      [3.68, 2.5],
      [3.44, 2.72],
      [2.1, 2.76],
      [1.76, 2.66],
    ];
  const draw = lod => k => {
    const q = rng(seed * 9 + 1);
    k.paint('#fff', cabP);
    hull(k, cab(lod ? (lod > 1 ? 0 : 3) : 7), W, { slim, b: 0.09, floor: !lod });
    glassAcross(k, W, [3.93, 1.62], [3.7, 2.44], slim);
    glassSide(k, W, 1.6, 2.42, 2.3, 3.5, slim);
    if (lod < 2)
      k.print('kanga:' + KANGA_IDS[(seed * 3) % KANGA_IDS.length], W - 0.4, 0.2, { y: 2.6, z: -3.62, ry: Math.PI, rx: -0.6, crop: [0, 0, 1, 0.16] });
    k.paint('#2b2c33').box(1.0, 0.22, 7.6, { y: 0.62, z: 0.25 });
    const z0 = -1.5,
      z1 = 4.05,
      zl = (z0 + z1) / 2,
      l = z1 - z0;
    if (load === 'maji') {
      k.paint('#e7eef0', { gloss: 0.6 });
      k.cyl(1.05, 1.05, l, { rx: Math.PI / 2, y: 2.0, z: z0, seg: lod ? 9 : 20 });
      for (const s of [-1, 1])
        k.print('truck:maji', 3.9, 1.16, {
          x: s * 1.058,
          y: 2.02,
          z: zl,
          ry: (s * Math.PI) / 2,
          seg: [1, lod ? 1 : 4],
          curve: (v, a, b) => {
            const t = (b - 0.5) * 1.14;
            v.y = Math.sin(t) * 1.06;
            v.z = Math.cos(t) * 1.06 - 1.055;
          },
        });
      k.paint('#17768c', { gloss: 0.5 });
      if (!lod) for (const z of [z0 + 0.3, z1 - 0.3]) k.torus(1.06, 0.04, { y: 2.0, z, seg: 20, sides: 4 });
      k.paint('#8f98a3', { gloss: 0.5 }).box(0.8, 0.16, l * 0.8, { y: 3.0, z: zl });
    } else {
      k.paint(load === 'ndizi' ? '#a5402a' : '#7c5a38', { gloss: -0.2 });
      k.box(W, 0.16, l, { y: 0.98, z: zl });
      const h = load === 'ndizi' ? 1.0 : 0.62;
      for (const s of [-1, 1]) {
        k.box(0.07, h, l, { x: s * (W / 2 - 0.03), y: 1.12, z: zl });
        if (!lod) {
          k.paint('#3a2a1c');
          for (let i = 0; i < 7; i++) k.box(0.05, h + 0.04, 0.08, { x: s * (W / 2 + 0.02), y: 1.12, z: lerp(z0 + 0.1, z1 - 0.1, i / 6) });
          k.paint(load === 'ndizi' ? '#a5402a' : '#7c5a38', { gloss: -0.2 });
        }
      }
      k.box(W, h, 0.07, { y: 1.12, z: z1 - 0.03 }).box(W, 1.5, 0.07, { y: 1.12, z: z0 + 0.03 });
      if (load === 'kasuku') {
        const pts = [
          [-1.17, 1.7],
          [-1.19, 2.7],
          [-0.98, 3.06],
          [-0.5, 3.26],
          [0.5, 3.26],
          [0.98, 3.06],
          [1.19, 2.7],
          [1.17, 1.7],
        ];
        k.paint('#d9c9a2', { gloss: -0.6 }).sweep(
          pts,
          Array.from({ length: lod ? 2 : 9 }, (_, i, a) => {
            const t = lod ? i : i / 8;
            return [0, lod ? 0 : i % 2 ? -0.045 : 0.03, lerp(z1, z0, t)];
          }),
          { caps: true, crease: 40 },
        );
        for (const s of [-1, 1]) k.print('truck:kasuku', 4.6, 0.98, { x: s * 1.205, y: 2.2, z: zl, ry: (s * Math.PI) / 2 });
        if (!lod) {
          k.paint('#efe6d2');
          for (let i = 0; i < 8; i++)
            for (const s of [-1, 1])
              bar(k, [s * 1.21, 1.72, lerp(z0 + 0.3, z1 - 0.3, i / 7)], [s * 1.23, 1.4, lerp(z0 + 0.3, z1 - 0.3, i / 7)], 0.012, 3);
        }
      }
      if (load === 'ndizi') {
        for (const s of [-1, 1]) k.print('truck:ndizi', 4.4, 0.92, { x: s * (W / 2 + 0.05), y: 1.62, z: zl, ry: (s * Math.PI) / 2 });
        const m = lod ? 5 : 32;
        for (let i = 0; i < m; i++) {
          const x = q.range(-0.9, 0.9),
            z = q.range(z0 + 0.4, z1 - 0.4),
            y = 1.95 + (1 - (x / 1.1) ** 2) * 0.55 * (1 - (Math.abs(z - zl) / l) * 0.8);
          if (lod) {
            k.paint('#6f9a2e').block(W * 0.9, 1.1, l / 5, { b: 0.3, y: 1.6, z: z0 + ((i + 0.5) * l) / 5 });
            continue;
          }
          const c = q.pick(['#7aa632', '#8ab53a', '#5f8f2c', '#c9c23a']);
          k.group({ x, y, z, ry: q() * TAU, rx: q.range(-0.6, 0.6) }, () => {
            for (let j = 0; j < 3; j++)
              k.paint(c, { jitter: 0.2, gloss: 0.1 }).tube(
                [
                  [0, 0, 0],
                  [0.18, 0.11, 0.02],
                  [0.4, 0.06, 0],
                ],
                [0.11, 0.035],
                { ry: j * 2.1, seg: 2, sides: 3, cap: false },
              );
          });
        }
      }
    }
    for (const s of [-1, 1]) {
      lens(k, s * 0.88, 0.95, F - 0.06, 0.34, 0.24, HEAD, 9, -1);
      lens(k, s * 0.98, 0.84, -4.12, 0.3, 0.14, TAIL, 5, 1);
      if (lod < 2) {
        wheel(k, s * (W / 2 - 0.18), 2.85, r, 0.3, { lod, spokes: 0, cap: '#d9b23a' });
        for (const u of [-2.0, -3.1]) wheel(k, s * (W / 2 - 0.24), u, r, 0.42, { lod, spokes: 0, cap: '#d9b23a' });
      }
    }
    if (lod) return;
    k.paint(DARK, { gloss: 0.1 }).block(W, 0.32, 0.3, { b: 0.07, y: 0.44, z: -4.0 });
    k.block(W * 0.96, 0.2, 0.1, { b: 0.03, y: 0.66, z: 4.1 });
    for (let i = 0; i < 4; i++) k.box(1.3, 0.06, 0.03, { y: 1.12 + i * 0.11, z: -4.03 });
    for (const s of [-1, 1]) {
      k.box(0.42, 0.5, 0.03, { x: s * 0.86, y: 0.22, z: 3.86 });
      bar(k, [s * 1.1, 2.3, -3.6], [s * 1.4, 2.26, -3.86], 0.02, 4);
      k.block(0.06, 0.5, 0.2, { b: 0.02, x: s * 1.41, y: 1.8, z: -3.87 });
    }
    k.paint(CHROME, { gloss: 0.7 }).cyl(0.07, 0.07, 2.3, { x: 1.02, y: 0.9, z: -1.66, seg: 7 });
    k.print('chevron', 1.6, 0.14, { y: 0.76, z: 4.156, color: '#ffd9a0' });
    for (let i = 0; i < 3; i++) lens(k, (i - 1) * 0.5, 2.82, 3.5, 0.14, 0.08, '#ff9a2a', 5, -1);
  };
  return done(
    [
      [draw(0), 60],
      [draw(1), 190],
      [draw(2), 750],
    ],
    { length: 8.3, width: W, height: 3.3 },
    { pools: beams(8.3, W) },
  );
}
/** Three-wheeler with a canopy, a driver and, sometimes, a passenger. Instance colour paints the body. */
export function tukTuk({ seed = 1 } = {}) {
  const W = 1.26,
    roof = 1.74;
  const draw = lod => k => {
    const q = rng(seed * 21);
    k.paint('#fff', BODY);
    hull(
      k,
      [
        [-1.28, 0.42],
        ...(lod ? [] : arch(-0.82, 0.28, 0.36, 5)),
        [-0.5, 0.32],
        [0.5, 0.3],
        [0.72, 0.36],
        [1.02, 0.5],
        [1.14, 0.74],
        [1.08, 1.02],
        [0.86, 1.08],
        [0.7, 0.62],
        [0.0, 0.56],
        [-0.14, 0.92],
        [-1.24, 0.96],
      ],
      W,
      { b: 0.06, slim: (y, u) => 1 - 0.52 * smooth(0.45, 1.15, u) },
    );
    if (lod < 2) k.print('tuk', 0.96, 0.42, { y: 0.72, z: 1.292 });
    for (const s of [-1, 1]) if (lod < 2) k.print('tuk', 0.86, 0.36, { x: s * (W / 2 + 0.008), y: 0.74, z: 0.78, ry: (s * Math.PI) / 2 });
    k.paint(ink, { gloss: 0.1 });
    hull(
      k,
      [
        [-1.3, roof - 0.24],
        [0.62, roof - 0.16],
        [0.82, roof - 0.1],
        [0.6, roof - 0.02],
        [-1.1, roof + 0.03],
        [-1.3, roof - 0.06],
      ],
      W + 0.04,
      { b: 0.07 },
    );
    lens(k, 0, 0.84, 1.152, 0.22, 0.22, HEAD, 9, -1, true);
    for (const s of [-1, 1]) {
      lens(k, s * 0.5, 0.52, -1.3, 0.16, 0.1, TAIL, 5, 1);
      if (lod < 2) lens(k, s * 0.5, 0.66, -1.3, 0.16, 0.12, '#ff9a2a', 2, 1);
    }
    if (lod > 1) {
      k.paint('#1b1a1e').box(W * 0.9, 0.72, 1.6, { y: 0.9, z: 0.3 });
      return;
    }
    // windscreen frame, posts, fringe
    glassAcross(k, 0.98, [0.9, 1.08], [0.66, 1.62], null, '#8fb4c0', 0, 0.06);
    k.paint(DARK);
    for (const s of [-1, 1]) {
      bar(k, [s * 0.46, 1.04, -0.9], [s * 0.55, roof - 0.1, -0.66], 0.02, 4);
      bar(k, [s * 0.58, 0.94, 0.18], [s * 0.58, roof - 0.1, 0.16], 0.02, 4);
      bar(k, [s * 0.58, 0.9, 1.2], [s * 0.58, roof - 0.12, 1.22], 0.02, 4);
      wheel(k, s * (W / 2 - 0.1), -0.82, 0.235, 0.13, { lod, spokes: 0 });
    }
    wheel(k, 0, 0.86, 0.235, 0.13, { lod, spokes: 0, s: 1 });
    k.paint('#15141a').geo(new THREE.PlaneGeometry(W - 0.16, 0.72), { y: 1.28, z: 1.2 });
    if (!lod) {
      const cs = [red, yolk, teal, chalk];
      for (const s of [-1, 1])
        for (let i = 0; i < 12; i++) {
          k.paint(cs[i % 4], { sway: 0.05 });
          const z = -0.6 + i * 0.155,
            x = s * (W / 2 + 0.012),
            y = roof - 0.2;
          k.raw(s > 0 ? [x, y, z + 0.155, x, y - 0.13, z + 0.078, x, y, z] : [x, y, z, x, y - 0.13, z + 0.078, x, y, z + 0.155], { crease: 1 });
        }
      k.paint(DARK);
      bar(k, [-0.36, 0.98, -0.62], [0.36, 0.98, -0.62], 0.018, 5);
      k.block(0.5, 0.1, 0.4, { b: 0.03, y: 0.6, z: -0.12 });
      k.paint('#7a2b34').block(1.0, 0.16, 0.5, { b: 0.05, y: 0.72, z: 0.72 }).block(1.0, 0.5, 0.12, { b: 0.05, y: 0.84, z: 1.06 });
    }
    figure(k, {
      lod: lod ? 2 : 1,
      z: -0.06,
      ry: Math.PI,
      wear: ['trousers', 'short', 'cap'],
      top: q.pick(['#8fd0e8', '#f4efe4', '#5fae8a']),
      accent: '#2b2f38',
      skin: SKIN[q.int(0, 5)],
      ...seated(0.44),
      y: -0.2,
      L: [0.25, 0.95, 0.1, 0.5],
      R: [0.25, 0.95, 0.1, 0.5],
    });
    if (!lod && q.chance(0.7)) {
      const kg = q.pick(KANGA_IDS);
      figure(k, {
        lod: 1,
        x: 0.22,
        z: 0.66,
        ry: Math.PI - 0.5,
        wear: ['skirt', 'short', 'scarf'],
        top: '#f4efe4',
        accent: KANGA_COLORS[kg][0],
        print: 'kanga:' + kg,
        skin: SKIN[q.int(0, 5)],
        ...seated(0.44),
        y: -0.08,
        skirt: [1.4, 0, 1.3],
      });
    }
  };
  return done(
    [
      [draw(0), 40],
      [draw(1), 120],
      [draw(2), 420],
    ],
    { length: 2.6, width: W, height: roof + 0.05 },
    { pools: [{ x: 0, z: -4, w: 2.2, l: 6.5, color: new THREE.Color('#ffe0a8'), power: 0.5 }] },
  );
}
/** Motorbike taxi. load: 'solo', 'pair' (passenger with an umbrella hat of a load), 'eggs' (a tower of trays) or 'milk'. */
export function boda(load = 'pair', { seed = 1 } = {}) {
  const draw = lod => k => {
    const q = rng(seed * 13 + 4),
      skin = SKIN[q.int(0, 6)];
    const wh = u => {
      if (lod > 1) return k.paint(TYRE).cyl(0.3, 0.3, 0.1, { rz: Math.PI / 2, x: 0.05, y: 0.3, z: -u, seg: 6 });
      k.paint(TYRE).torus(0.26, 0.05, { y: 0.31, z: -u, ry: Math.PI / 2, seg: lod ? 10 : 16, sides: lod ? 4 : 6 });
      k.paint('#9aa1ab', { gloss: 0.5 });
      if (!lod) for (let i = 0; i < 4; i++) k.group({ y: 0.31, z: -u, rx: (i * Math.PI) / 4 }, () => k.box(0.015, 0.48, 0.015, { y: -0.24 }));
      k.cyl(0.07, 0.07, 0.1, { rz: Math.PI / 2, x: 0.05, y: 0.31, z: -u, seg: 7 });
    };
    wh(0.66);
    wh(-0.62);
    k.paint('#fff', BODY);
    if (lod) k.box(0.22, 0.24, 0.5, { y: 0.72, z: -0.2 });
    else {
      k.block(0.28, 0.26, 0.52, { b: 0.09, y: 0.7, z: -0.2, taper: [0.8, 0.86] });
      k.block(0.13, 0.05, 0.46, { b: 0.02, y: 0.62, z: -0.7, rx: 0.12 });
      k.block(0.2, 0.16, 0.3, { b: 0.05, y: 0.6, z: 0.58 });
    }
    k.paint('#17161b').block(0.26, 0.1, 0.84, { b: 0.04, y: 0.8, z: 0.4 });
    if (lod < 2) {
      k.paint('#3a3c45', { gloss: 0.4 }).block(0.26, 0.34, 0.36, { b: 0.06, y: 0.34, z: -0.06 });
      k.paint('#8f98a3', { gloss: 0.6 });
      for (const s of [-1, 1]) {
        bar(k, [s * 0.07, 0.31, -0.66], [s * 0.1, 1.0, -0.42], 0.022, 4);
        bar(k, [s * 0.1, 1.02, -0.42], [s * 0.36, 1.08, -0.26], 0.016, 4);
        bar(k, [s * 0.12, 0.3, 0.62], [s * 0.1, 0.74, 0.44], 0.02, 4);
      }
      k.tube(
        [
          [0.12, 0.36, -0.2],
          [0.16, 0.24, 0.1],
          [0.17, 0.3, 0.8],
        ],
        0.04,
        { sides: 5, seg: 4 },
      );
      lens(k, 0, 0.94, 0.58, 0.19, 0.19, HEAD, 9, -1, true);
      lens(k, 0, 0.76, -0.84, 0.14, 0.08, TAIL, 6, 1);
      if (!lod) k.paint(DARK).cyl(0.11, 0.08, 0.12, { y: 0.94, z: -0.58, rx: Math.PI / 2, seg: 9 });
    } else {
      lens(k, 0, 0.94, 0.6, 0.22, 0.2, HEAD, 7, -1);
      lens(k, 0, 0.78, -0.84, 0.2, 0.12, TAIL, 6, 1);
    }
    figure(k, {
      lod: Math.max(lod, lod ? 2 : 1),
      z: 0.1,
      ry: Math.PI,
      y: -0.02,
      wear: ['trousers', 'long', 'vest', 'helmet'],
      top: q.pick(['#24345c', '#5d6f8c', '#8a1f2a']),
      bottom: '#33333d',
      accent: q.pick(['#e0301f', '#ffb21a', '#f4efe4', '#12b5ae']),
      skin,
      legL: [1.02, 0.2, 1.1],
      legR: [1.02, 0.2, 1.1],
      L: [0.3, 0.92, 0.12, 0.55],
      R: [0.3, 0.92, 0.12, 0.55],
      lean: 0.14,
    });
    if (load === 'pair') {
      const kg = q.pick(KANGA_IDS);
      figure(k, {
        lod: Math.max(lod, lod ? 2 : 1),
        z: 0.52,
        ry: Math.PI,
        y: 0.02,
        wear: ['skirt', 'short', 'scarf'],
        print: 'kanga:' + kg,
        top: '#f4efe4',
        accent: KANGA_COLORS[kg][0],
        skin: SKIN[q.int(0, 6)],
        skirt: [1.1, 0, 1.0],
        legL: [1.1, 0.2, 1.1],
        legR: [1.1, 0.2, 1.1],
        L: [0.3, 0.8, 0.4, 0.8],
        R: [0.3, 0.8, 0.4, 0.8],
      });
    }
    if (load === 'eggs') {
      for (let i = 0; i < (lod ? 1 : 7); i++)
        k.paint(i % 2 ? '#d8cdb8' : '#c3b69c')[lod ? 'box' : 'block'](0.62, lod ? 0.98 : 0.12, 0.52, { b: 0.02, y: 0.92 + i * 0.14, z: 0.72 });
      if (!lod) {
        k.paint('#c2451e');
        for (const x of [-0.2, 0.2]) k.box(0.03, 1.02, 0.55, { x, y: 0.9, z: 0.72 });
      }
    }
    if (load === 'milk')
      for (const s of [-1, 1])
        k.paint('#b9bec4', { gloss: 0.6 }).lathe(
          [
            [0.14, 0.3],
            [0.15, 0.32],
            [0.15, 0.66],
            [0.08, 0.76],
            [0.09, 0.82],
            [0, 0.83],
          ],
          { x: s * 0.3, z: 0.56, seg: lod ? 6 : 10 },
        );
  };
  return done(
    [
      [draw(0), 38],
      [draw(1), 110],
      [draw(2), 380],
    ],
    { length: 1.95, width: 0.8, height: 1.75 },
    { pools: [{ x: 0, z: -3.6, w: 1.6, l: 6, color: new THREE.Color('#fff0cc'), power: 0.45 }] },
  );
}
/** Mkokoteni: a loaded handcart with the man who pulls it. */
export function handcart({ load = 'cans', seed = 1 } = {}) {
  const draw = lod => k => {
    const q = rng(seed * 3 + 8);
    k.paint('#8a6a44', { gloss: -0.4 });
    k.box(1.15, 0.08, 2.2, { y: 0.72, z: 0.5 });
    for (const s of [-1, 1]) {
      bar(k, [s * 0.5, 0.74, -0.5], [s * 0.32, 0.98, -1.9], 0.035, 4);
      wheel(k, s * 0.68, -0.55, 0.36, 0.1, { lod, spokes: 0, cap: '#b04a2a' });
      if (!lod) k.box(0.05, 0.3, 2.1, { x: s * 0.56, y: 0.8, z: 0.5 });
    }
    bar(k, [-0.34, 0.98, -1.88], [0.34, 0.98, -1.88], 0.03, 4);
    for (let j = 0; j < (lod ? 1 : 2); j++)
      for (let i = 0; i < (lod ? 4 : 12 - j * 5); i++) {
        const x = ((i % 3) - 1) * 0.36,
          z = -0.3 + ((i / 3) | 0) * 0.5;
        if (load === 'cans')
          k.paint(yolk, { gloss: 0.25, jitter: 0.12 })[lod ? 'box' : 'block'](0.27, 0.42, 0.36, { b: 0.05, x, y: 0.8 + j * 0.43, z });
        else
          k.paint(q.pick(['#5f8f34', '#f58f1e', '#d8301f', '#d9c7a0']), { jitter: 0.12 })[lod ? 'box' : 'block'](0.34, 0.36, 0.46, {
            b: 0.12,
            x,
            y: 0.8 + j * 0.34,
            z,
          });
      }
    figure(k, {
      lod: Math.min(2, lod + (lod ? 1 : 0)),
      z: -2.0,
      ry: Math.PI,
      wear: ['shorts', 'shins', 'short', 'cap'],
      top: '#c8a06a',
      bottom: '#5d6f8c',
      accent: '#2f7d3b',
      skin: SKIN[2],
      lean: 0.3,
      legL: [0.5, 0.05, 0.25],
      legR: [-0.35, 0.05, 0.5],
      y: -0.05,
      L: [0.35, -0.3, 0, 0.5],
      R: [0.35, -0.3, 0, 0.5],
      head: [0, -0.2, 0],
    });
  };
  return done(
    [
      [draw(0), 45],
      [draw(1), 130],
      [draw(2), 350],
    ],
    { length: 3.9, width: 1.5, height: 1.8 },
    { pools: [] },
  );
}

// ---------------------------------------------------------------- traffic
/** All the traffic in one draw call, plus one for its light on the road at night.
 *  const f = new Fleet(); scene.add(f.group); const c = f.add(matatu('kasi'), { x, y, z, ry, color }); c.x += 1; c.brake = 1; c.turn = -1; f.update(cameras) once a frame. */
export class Fleet extends Batch {
  constructor({ pools = 120, ...o } = {}) {
    super({ moving: true, name: 'traffic', ...o });
    this.lights = new LightPools(pools);
    this.group.add(this.lights.mesh);
    this.H = new THREE.Euler(0, 0, 0, 'YXZ');
    this.lit = false;
  }
  put(it) {
    super.put(it);
    if (!this.lit || it.lod < 0 || it.d > 240 || !it.prop.pools) return;
    if (it.q) this.H.setFromQuaternion(it.q, 'YXZ');
    else this.H.set(it.rx, it.ry, it.rz, 'YXZ');
    for (const p of it.prop.pools) {
      this.V.set(p.x, 0.06, p.z).applyMatrix4(this.M);
      this.lights.put(this.V.x, this.V.y, this.V.z, this.H.y, this.H.x, this.H.z, p.w * it.s, p.l * it.s, p.color, p.power);
    }
  }
  update(cams) {
    this.lit = G.uNight.value > 0.04;
    this.lights.begin();
    super.update(cams);
    this.lights.done();
  }
  dispose() {
    super.dispose();
    this.lights.dispose();
  }
}
const KIND = {
  matatu: () => matatus(),
  car: () => [car('hatch'), car('saloon'), car('saloon', { taxi: true }), car('estate'), car('jeep'), car('pickup', { seed: 2 }), van()],
  tuktuk: () => [1, 3, 4].map(seed => tukTuk({ seed })),
  boda: () => ['solo', 'pair', 'eggs', 'milk'].map((l, i) => boda(l, { seed: i + 1 })),
  lorry: () => ['kasuku', 'maji', 'ndizi'].map(l => lorry(l)),
  bus: () => ['city', 'mbali', 'shule'].map(l => bus(l)),
};
/** Every version of one kind of traffic (matatu car tuktuk boda lorry bus): { props for a Fleet, half: [half width, half length] of the biggest, variants: [{ geometry, material, tint }] for plain instancing }. */
export function traffic(kind) {
  const list = KIND[kind]();
  return {
    props: list,
    half: [Math.max(...list.map(p => p.dims.width)) / 2, Math.max(...list.map(p => p.dims.length)) / 2],
    variants: list.map(p => ({ geometry: p.lods[0].geometry, material: p.lods[0].material, tint: kind !== 'matatu', prop: p })),
  };
}
