// Low and leafy: grasses, water plants, succulents, city planters, the giants of the high moor and the glowing meadow. Mostly blades, rosettes and stems.
import {
  Grow,
  V,
  toRng,
  NZ,
  lin,
  mix,
  mul,
  ramp,
  curve,
  place,
  aim,
  skylight,
  finish,
  floraMaterial,
  lerp,
  sat,
  smooth,
  clamp,
  TAU,
} from './flora_core.js';
import { clump, fallen } from './flora_trees.js';

const kind = (seed, r, n = 4) => (typeof seed === 'number' ? ((seed % n) + n) % n : r.int(0, n - 1));
const wash = (c, sky, dark, gain = 1.2) => {
  const k = Math.pow(sat(sky * gain), 1.1);
  return [c[0] * lerp(dark[0], 1, k), c[1] * lerp(dark[1], 1, k), c[2] * lerp(dark[2], 1, k)];
};
/** A stem that leaves o leaning toward az and bends over by bend radians on its way up. */
const arc = (o, az, lean, len, bend, n) => {
  const P = [o.clone()],
    q = o.clone(),
    cx = Math.cos(az),
    cz = Math.sin(az);
  for (let i = 0; i < n; i++) {
    const a = lean + bend * Math.pow((i + 0.5) / n, 1.3),
      l = len / n;
    q.x += cx * Math.sin(a) * l;
    q.z += cz * Math.sin(a) * l;
    q.y += Math.cos(a) * l;
    P.push(q.clone());
  }
  return P;
};
const across = az => V(Math.sin(az), 0, -Math.cos(az));

// ---- grass --------------------------------------------------------------------------------------------------------------
/** A fan of blades. c(t, v) paints from root to tip. Lit as a soft mound, not as separate cards. */
function tuft(m, o, jr, { n, len, w, lean = [0.05, 0.5], bend = [0.2, 0.9], seg = 2, c, flex = 0.34, az0 = 0, wide = 1 }) {
  for (let i = 0; i < n; i++) {
    const az = az0 + i * 2.39996 + jr.range(-0.5, 0.5),
      q = Math.sqrt((i + 0.5) / n),
      l = jr.range(...len) * lerp(1.06, 0.78, q),
      v = jr.range(-0.12, 0.12),
      P = arc(
        V(o.x + Math.cos(az) * q * 0.07 * wide, o.y, o.z + Math.sin(az) * q * 0.07 * wide),
        az,
        lerp(lean[0], lean[1], q),
        l,
        jr.range(...bend),
        seg,
      ),
      nn = V(Math.cos(az) * 0.5 * q, 1, Math.sin(az) * 0.5 * q).normalize(),
      W = jr.range(0.75, 1.2) * w;
    m.blade(P, t => W * (1 - t * 0.55), across(az + jr.range(-0.8, 0.8)), { color: t => c(t, v), flex: t => flex * l * t * t, nrm: () => nn });
  }
}
/** Spots for tufts over a patch: the centre first, then a loose spiral. */
const spots = (spread, r) => {
  if (!spread) return [V()];
  const n = Math.round(3 + spread * spread * 1.8);
  return Array.from({ length: n }, (_, i) => {
    const a = i * 2.39996 + r.range(-0.4, 0.4),
      d = i ? spread * Math.sqrt((i + 0.3) / n) * r.range(0.85, 1.1) : 0;
    return V(Math.cos(a) * d, 0, Math.sin(a) * d);
  });
};
/** Short growth between the tufts of a patch: one triangle a blade. */
function stubble(m, L, jr, R, c, tall = 0.26) {
  m.set({ leaf: 0.8, tint: 0.85 });
  for (let i = 0; i < [20, 9, 0][L]; i++) {
    const a = jr() * TAU,
      d = R * Math.sqrt(jr()) * 1.08,
      az = jr() * TAU,
      l = tall * jr.range(0.6, 1.3),
      v = jr.range(-0.1, 0.14),
      nn = V(Math.cos(az) * 0.3, 1, Math.sin(az) * 0.3).normalize(),
      o = V(Math.cos(a) * d, -0.02, Math.sin(a) * d);
    m.blade([o, o.clone().add(V(Math.cos(az) * l * 0.6, l, Math.sin(az) * l * 0.6))], () => [0.028, 0.055][L], across(az), {
      color: t => c(t, v),
      flex: t => 0.1 * l * t,
      nrm: () => nn,
    });
  }
}
const GRASS = {
  gold: ['#5f4424', '#c9a35c', '#f7e2ab'],
  straw: ['#6d5836', '#d2bd8a', '#faf0cd'],
  rust: ['#4f2817', '#ad623a', '#e9b27a'],
  green: ['#2f3d18', '#7d8b3c', '#cfca82'],
  ember: ['#0c090b', '#291a19', '#5a2a1a'],
};
/** Savanna grass. Seeds: 0 bushy tuft, 1 plumed, 2 tall red oat grass, 3 wiry spray. spread: metres; more than 0 makes a whole patch in one instance (best near the road).
 *  tone: 'gold' | 'straw' | 'rust' | 'green' | 'ember' (burnt, tips still glowing). */
export function dryGrass(seed = 0, { tone, spread = 0, size = 1 } = {}) {
  const r = toRng(seed),
    k = kind(seed, r),
    T = tone || 'gold',
    col = ramp(...GRASS[T]),
    K = [
      { n: 22, len: [0.42, 0.72], w: 0.021, lean: [0.05, 0.66], bend: [0.25, 0.95] },
      { n: 16, len: [0.6, 0.95], w: 0.019, lean: [0.03, 0.42], bend: [0.3, 0.95] },
      { n: 15, len: [0.95, 1.45], w: 0.02, lean: [0.02, 0.32], bend: [0.25, 0.75] },
      { n: 18, len: [0.4, 0.78], w: 0.015, lean: [0.1, 0.85], bend: [0.1, 0.45] },
    ][k],
    P = spots(spread * size, r),
    head = k === 2 ? ramp('#6a2a18', '#b8562f', '#e8a566') : ramp('#a07a44', '#ecd9a4', '#fff3d2'),
    hot = ramp('#ff3a08', '#ffa040');
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(41 + (typeof seed === 'number' ? seed : 1));
    if (spread) stubble(m, L, jr, spread * size, (t, v) => mul(col(sat(t * 0.8 + 0.08 + v)), lerp(0.5, 0.95, t)));
    for (const [i, o] of P.entries()) {
      if (L === 2 && i % 2 && P.length > 4) continue;
      const s = size * (i ? jr.range(0.62, 1.05) : 1),
        n = spread ? [9, 5, 3][L] : Math.max(3, Math.round(K.n * [1, 0.32, 0.2][L])),
        fat = [spread ? 1.25 : 1, spread ? 2.5 : 3.1, spread ? 7.6 : 5.6][L];
      m.set({ leaf: 0.85, tint: 0.85 });
      tuft(m, o, jr, {
        ...K,
        n,
        len: K.len.map(v => v * s * (L ? 1.02 : 1)),
        w: K.w * fat * Math.sqrt(size),
        seg: [k === 2 && !spread ? 3 : 2, 1, 1][L],
        az0: jr() * 6,
        wide: size * (spread ? 1.6 : 1),
        c: (t, v) => {
          const c = mul(col(sat(t * 0.92 + v)), lerp(0.5, 1.06, smooth(0, 0.5, t)));
          return T === 'ember' ? c : c;
        },
      });
      if (T === 'ember' && L < 2) {
        m.set({ glow: 1.8 });
        for (let j = 0; j < (L ? 1 : 3); j++) {
          const az = jr() * TAU,
            Q = arc(o, az, jr.range(0.1, 0.5), jr.range(...K.len) * s, 0.5, 2);
          m.blade([Q[1].clone().lerp(Q[2], 0.45), Q[2]], () => K.w * fat * 0.8, across(az), { color: t => hot(1 - t), flex: () => 0.15 });
        }
      } else if ((k === 1 || k === 2) && L < 2)
        for (let j = 0; j < (L ? (spread ? i % 2 : 2) : spread ? 1 + (i % 2) : k === 2 ? 5 : 6); j++) {
          const az = jr() * TAU,
            l = K.len[1] * s * jr.range(0.96, 1.16),
            Q = arc(V(o.x, 0, o.z), az, jr.range(0.02, 0.26), l, jr.range(0.2, 0.6), 3),
            d = Q[3].clone().sub(Q[2]).normalize(),
            N = V(0, 1, 0),
            S = across(az);
          m.set({ leaf: 0.85, tint: 0.5 });
          m.blade(L ? [Q[0], Q[3]] : spread ? [Q[0], Q[2], Q[3]] : Q, () => (L ? 0.026 : spread ? 0.017 : 0.0135), S, {
            color: t => col(0.3 + t * 0.4),
            flex: t => 0.34 * l * t * t,
            nrm: () => N,
            point: !!L,
          });
          const h = (k === 2 ? 0.22 : 0.2) * s,
            a = L ? 1.6 : 1;
          if (k === 2)
            for (let q = 0; q < (L ? 1 : spread ? 2 : 3); q++) {
              const e = d
                  .clone()
                  .add(V(jr.range(-0.5, 0.5), -0.35 - q * 0.2, jr.range(-0.5, 0.5)))
                  .normalize(),
                o2 = Q[3].clone().addScaledVector(d, -q * 0.06 * s);
              m.leafy(o2, e, V().crossVectors(e, N).normalize(), h * a, 0.06 * a * s, head(0.25), head(0.55 + jr() * 0.4), N, 0.34 * l, 0.1, 0.4);
            }
          else {
            m.leafy(Q[3].clone().addScaledVector(d, -0.06), d, S, h * a, 0.05 * a * s, head(0.4), head(1), N, 0.34 * l, 0.05, 0.35);
            if (!L && !spread)
              m.leafy(
                Q[3].clone().addScaledVector(d, -0.06),
                d,
                V().crossVectors(S, d).normalize(),
                h,
                0.05 * s,
                head(0.4),
                head(0.9),
                N,
                0.34 * l,
                0.05,
                0.35,
              );
          }
        }
    }
    return m;
  };
  return finish('dryGrass', [mesh(0), mesh(1), mesh(2)], [26, 75, 170], { trunk: 0, material: floraMaterial({ fade: [125, 168] }) });
}

/** The dune. Seeds 0 to 2 are arching marram, 3 is goat's-foot creeper with its violet trumpets. */
export function beachGrass(seed = 0, { size = 1 } = {}) {
  const r = toRng(seed),
    k = kind(seed, r);
  if (k === 3) return creeper(r, size);
  const col = ramp('#6a6a3c', '#a9ad6a', '#e2dba4'),
    K = [
      { n: 24, len: [0.55, 0.95] },
      { n: 18, len: [0.7, 1.25] },
      { n: 15, len: [0.4, 0.7] },
    ][k],
    head = ramp('#b08d55', '#ead9a6', '#fff6da');
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(7 + k);
    m.set({ leaf: 0.85, tint: 0.6 });
    tuft(m, V(), jr, {
      n: [K.n, 9, 5][L],
      len: K.len.map(v => v * size),
      w: 0.025 * [1, 2, 3.8][L] * size,
      lean: [0.05, 0.7],
      bend: [0.5, 1.5],
      seg: [3, 2, 1][L],
      wide: 1.7 * size,
      flex: 0.3,
      c: (t, v) => mul(col(sat(t + v)), lerp(0.52, 1.05, smooth(0, 0.45, t))),
    });
    if (L < 2 && k < 2)
      for (let j = 0; j < (L ? 2 : 5); j++) {
        const az = jr() * TAU,
          l = K.len[1] * size * jr.range(1, 1.25),
          Q = arc(V(), az, jr.range(0.02, 0.25), l, 0.4, 3),
          d = Q[3].clone().sub(Q[2]).normalize(),
          S = across(az),
          N = V(0, 1, 0);
        m.blade(L ? [Q[0], Q[3]] : Q, () => (L ? 0.024 : 0.0125), S, {
          color: t => col(0.4 + t * 0.4),
          flex: t => 0.3 * l * t * t,
          nrm: () => N,
          point: !!L,
        });
        m.leafy(Q[3].addScaledVector(d, -0.1), d, S, 0.3 * size, 0.045 * (L ? 1.8 : 1), head(0.3), head(0.9), N, 0.3 * l, 0.04, 0.4);
      }
    return m;
  };
  return finish('beachGrass', [mesh(0), mesh(1), mesh(2)], [32, 75, 140], { trunk: 0, material: floraMaterial({ fade: [105, 138] }) });
}
function creeper(r, size) {
  const leaf = ramp('#2c4a22', '#5d8a3a', '#a2bd62'),
    vine = lin('#7a5236'),
    petal = ramp('#8a2f9a', '#c96fd8', '#f0c6f4'),
    runs = Array.from({ length: 6 }, (_, i) => {
      const P = [V()];
      let a = (i / 6) * TAU + r.range(-0.3, 0.3);
      for (let j = 0; j < 8; j++) {
        a += r.range(-0.35, 0.35);
        const l = r.range(0.17, 0.26) * size;
        P.push(P[j].clone().add(V(Math.cos(a) * l, 0, Math.sin(a) * l)));
      }
      return P;
    });
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(3);
    for (const [n, P] of runs.entries()) {
      if (!L) {
        m.set({ tint: 0.2 });
        m.blade(
          P.filter((_, i) => i % 2 === 0).map(p => p.clone().setY(0.015)),
          () => 0.012,
          V(P[1].z, 0, -P[1].x),
          { color: () => vine, nrm: () => V(0, 1, 0) },
        );
      }
      for (let j = 1; j < P.length; j++) {
        if (L && (j + n) % (L + 1)) continue;
        const s = jr.range(0.07, 0.105) * size * [1, 1.6, 2.3][L],
          a = jr() * TAU,
          y = jr.range(0.03, 0.09),
          N = V(jr.range(-0.4, 0.4), 1, jr.range(-0.4, 0.4)).normalize(),
          at = (f, w, h = 0) => V(P[j].x + (Math.cos(a) * f - Math.sin(a) * w) * s, y + h * s, P[j].z + (Math.sin(a) * f + Math.cos(a) * w) * s),
          v = jr.range(-0.15, 0.15);
        m.set({ leaf: 0.7, tint: 0.4, gloss: 0.25, flut: 0.008 }); // a round leaf with a cleft tip
        const c = m.v(at(0.1, 0), N, leaf(0.3 + v)),
          rim = (
            L
              ? [
                  [-1, 0],
                  [0.3, -1.05],
                  [1, 0],
                  [0.3, 1.05],
                ]
              : [
                  [-1, 0],
                  [-0.35, -0.95],
                  [0.75, -0.85],
                  [0.72, 0],
                  [0.75, 0.85],
                  [-0.35, 0.95],
                ]
          ).map(([f, w]) => m.v(at(f, w, 0.22), N, leaf(0.62 + v)));
        for (let i = 0; i < rim.length; i++) m.tri(c, rim[(i + 1) % rim.length], rim[i]);
      }
      if (L < 2)
        for (const j of n % 2 ? [5] : [3, 7]) {
          const o = P[j].clone().setY(0.05),
            u = V(jr.range(-0.4, 0.4), 1, jr.range(-0.4, 0.4)).normalize(),
            q = m.set({ leaf: 0.8, flut: 0.01 }) && m.v(o.clone().addScaledVector(u, 0.03), u, petal(0)),
            R = 0.062 * size * (L ? 1.5 : 1),
            rim = [0, 1, 2, 3, 4].map(i => {
              const a = (i / 5) * TAU;
              return m.v(
                o
                  .clone()
                  .addScaledVector(u, 0.1)
                  .add(V(Math.cos(a) * R, 0, Math.sin(a) * R)),
                u,
                petal(0.75),
              );
            });
          for (let i = 0; i < 5; i++) m.tri(q, rim[(i + 1) % 5], rim[i]);
        }
    }
    return m;
  };
  return finish('beachGrass', [mesh(0), mesh(1), mesh(2)], [28, 65, 120], { trunk: 0, material: floraMaterial({ fade: [90, 118] }) });
}

/** Lush lakeside grass, waist high. Seed 3 carries silver plumes. spread as in dryGrass. */
export function wetGrass(seed = 0, { spread = 0, size = 1 } = {}) {
  const r = toRng(seed),
    k = kind(seed, r),
    col = [
      ramp('#17301a', '#4a7a30', '#a4bf55'),
      ramp('#1a3420', '#3f7038', '#8fb458'),
      ramp('#223616', '#647f30', '#c6c868'),
      ramp('#1c3220', '#4b7a40', '#a9c074'),
    ][k],
    len = [
      [0.7, 1.1],
      [0.95, 1.5],
      [0.6, 0.95],
      [1, 1.5],
    ][k],
    P = spots(spread * size, r),
    plume = ramp('#8d7a5e', '#cbb692', '#f2e6cc');
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(19 + k);
    if (spread) stubble(m, L, jr, spread * size, (t, v) => mul(col(sat(t * 0.7 + 0.1 + v)), lerp(0.5, 0.95, t)), 0.3);
    for (const [i, o] of P.entries()) {
      if (L === 2 && i % 2 && P.length > 4) continue;
      const s = size * (i ? jr.range(0.7, 1.05) : 1);
      m.set({ leaf: 1, tint: 0.6 });
      tuft(m, o, jr, {
        n: spread ? [10, 4, 3][L] : [17, 6, 3][L],
        len: len.map(v => v * s),
        w: 0.027 * [1, 2.5, spread ? 6.6 : 5][L],
        lean: [0.04, 0.55],
        bend: [0.35, 1.35],
        seg: [3, 2, 1][L],
        az0: jr() * 6,
        wide: 1.7,
        flex: 0.3,
        c: (t, v) => mul(col(sat(t * 0.95 + v)), lerp(0.42, 1.06, smooth(0, 0.55, t))),
      });
      if (k === 3 && L < 2 && (!spread || i % 3 === 0))
        for (let j = 0; j < (L ? 1 : spread ? 2 : 3); j++) {
          const az = jr() * TAU,
            l = len[1] * s * jr.range(1.05, 1.3),
            Q = arc(o, az, 0.1, l, 0.5, 3),
            d = Q[3].clone().sub(Q[2]).normalize(),
            S = across(az),
            N = V(0, 1, 0);
          m.blade(L ? [Q[0], Q[3]] : Q, () => (L ? 0.028 : 0.0145), S, {
            color: t => col(0.4 + t * 0.4),
            flex: t => 0.3 * l * t * t,
            nrm: () => N,
            point: !!L,
          });
          for (let q = 0; q < (L ? 1 : 4); q++)
            m.leafy(
              Q[3].clone().addScaledVector(d, -0.26 + q * 0.09),
              d
                .clone()
                .addScaledVector(S, (q - 1.5) * 0.22)
                .normalize(),
              S,
              0.36 * s,
              L ? 0.085 : 0.05,
              plume(0.2),
              plume(0.85),
              N,
              0.3 * l,
              0.12,
              0.35,
            );
        }
    }
    return m;
  };
  return finish('wetGrass', [mesh(0), mesh(1), mesh(2)], [24, 72, 170], { trunk: 0, material: floraMaterial({ fade: [125, 168] }) });
}

/** Moorland tussock: a shaggy mop of fine grass draped over its own mound, on a skirt of last year's straw. */
export function tussock(seed = 0, { size = 1 } = {}) {
  const r = toRng(seed),
    k = kind(seed, r),
    H = [0.66, 0.86, 0.5, 0.74][k] * size,
    R = [0.42, 0.5, 0.46, 0.36][k] * size,
    col = [
      ramp('#3e3a1a', '#8f8a44', '#e2d68c'),
      ramp('#343c20', '#7d8a54', '#d3d6a2'),
      ramp('#48381a', '#a98a48', '#efd99a'),
      ramp('#30402c', '#74895e', '#c8d6a8'),
    ][k],
    straw = ramp('#33261a', '#86693f', '#cdb078'),
    id = r.range(0, 60);
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(23 + k);
    m.set({ tint: 0.5 });
    m.surf(
      2,
      [9, 6, 5][L],
      (u, v, o) => {
        const a = v * TAU,
          q = Math.sin(u * 1.6) * R * (0.72 + 0.2 * NZ.n2(Math.cos(a) * 1.6 + id, Math.sin(a) * 1.6));
        o.set(Math.cos(a) * q, Math.cos(u * 1.6) * H * [0.17, 0.26, 0.5][L], Math.sin(a) * q);
      },
      { closed: true, flip: true, color: u => mul(L ? col(0.3) : straw(0.12 + u * 0.2), 0.7) },
    );
    const lay = (n, y0, from, lean, bend, l, w, c, leaf) => {
      m.set({ leaf, tint: 0.55 });
      for (let i = 0; i < n; i++) {
        const az = i * 2.39996 + jr.range(-0.5, 0.5),
          q = lerp(from, 1, Math.sqrt((i + 0.5) / n)),
          v = jr.range(-0.18, 0.18),
          o = V(Math.cos(az) * R * 0.74 * q, y0 * (1 - q * q), Math.sin(az) * R * 0.74 * q),
          ln = l * jr.range(0.72, 1.2) * lerp(1.08, 0.86, q),
          nn = V(Math.cos(az) * (0.15 + q * 0.6), 1 - q * 0.3, Math.sin(az) * (0.15 + q * 0.6)).normalize();
        m.blade(
          arc(o, az + jr.range(-0.4, 0.4), lerp(lean[0], lean[1], q), ln, lerp(bend[0], bend[1], q) * jr.range(0.7, 1.3), [2, 2, 1][L]),
          t => w * [1.3, 2.7, 7][L] * (1 - t * 0.5),
          across(az + jr.range(-0.6, 0.6)),
          { color: t => c(sat(t * 0.95 + v), t), flex: t => 0.2 * ln * t * t, nrm: () => nn },
        );
      }
    };
    lay(
      [46, 19, 9][L],
      H * 0.15,
      0,
      [0.04, 0.85],
      [0.45, 1.75],
      H * 1.12,
      0.023 * size,
      (x, t) => mul(col(x), lerp(0.42, 1.06, smooth(0, 0.7, t))),
      0.85,
    );
    if (L < 2)
      lay([13, 6][L], H * 0.1, 0.55, [1.05, 1.5], [0.3, 0.7], H * 0.72, 0.026 * size, (x, t) => mul(straw(0.25 + x * 0.6), lerp(0.55, 1, t)), 0.5);
    return m;
  };
  return finish('tussock', [mesh(0), mesh(1), mesh(2)], [24, 72, 190], { trunk: 0, material: floraMaterial({ fade: [145, 188] }) });
}

// ---- water's edge -------------------------------------------------------------------------------------------------------
/** Bulrushes: tall straight blades and velvet-brown heads. Stand them in the shallows. */
export function reeds(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    H = [2.3, 1.9, 2.8, 2.1][k],
    R = [0.5, 0.62, 0.45, 0.7][k],
    col = ramp('#1f3a22', '#5c7d38', '#b6bd64'),
    head = ramp('#2e170d', '#5f3520', '#93603c'),
    n = [22, 20, 24, 22][k];
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(31 + k),
      N = [n, 9, 5][L];
    for (let i = 0; i < N; i++) {
      const az = i * 2.39996,
        q = Math.sqrt((i + 0.5) / N),
        o = V(Math.cos(az) * R * q, -0.3, Math.sin(az) * R * q),
        l = H * jr.range(0.72, 1.06) + 0.3,
        v = jr.range(-0.12, 0.12),
        nn = V(Math.cos(az) * 0.7, 0.7, Math.sin(az) * 0.7).normalize();
      m.set({ leaf: 0.9, tint: 0.5 });
      m.blade(
        arc(o, az + jr.range(-1, 1), jr.range(0.02, 0.16), l, jr.range(0.1, 0.85) * (i % 4 === 0 ? 1.8 : 1), [4, 2, 1][L]),
        t => 0.021 * [1, 2.8, 6.4][L] * (1 - t * 0.5),
        across(az + jr.range(-1.2, 1.2)),
        { color: t => mul(col(sat(t * 0.95 + v)), lerp(0.4, 1.05, smooth(0, 0.4, t))), flex: t => 0.16 * l * t * t, nrm: () => nn },
      );
      if (i < [7, 4, 2][L]) {
        const c = V(Math.cos(az + 1) * R * q * 0.8, -0.3, Math.sin(az + 1) * R * q * 0.8),
          h = H * jr.range(0.86, 1.12),
          tip = c.clone().add(V(jr.range(-0.14, 0.14), h + 0.3, jr.range(-0.14, 0.14))),
          base = c.clone().lerp(tip, 0.84);
        m.set({ tint: 0.2 });
        m.limb([c, base], [0.011, 0.009], { sides: 3, color: () => col(0.45), flex: t => 0.16 * h * t * t });
        m.set({ tint: 0.15 });
        if (L < 2)
          m.limb(
            [base, base.clone().lerp(tip, 0.12), base.clone().lerp(tip, 0.75), tip.clone().lerp(base, 0.1)],
            t => (t < 0.05 ? 0.012 : t > 0.95 ? 0.014 : 0.032),
            { sides: L ? 3 : 6, color: (u, a, p, nn2) => head(0.45 + nn2.y * 0.2 + nn2.x * 0.2), cap: 0.02, flex: () => 0.16 * h * 0.85 },
          );
        else m.limb([base, tip], 0.05, { sides: 3, color: () => head(0.4), flex: () => 0.3 });
        if (!L) m.spike(tip.clone().lerp(base, 0.1), V(0, 1, 0), 0.16, 0.006, col(0.7), col(0.9), 0.16 * h);
      }
    }
    return m;
  };
  return finish('reeds', [mesh(0), mesh(1), mesh(2)], [38, 105, 250], { trunk: 0 });
}

/** Papyrus: a clump of smooth stems, each holding up a mop of fine green rays. */
export function papyrus(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    H = [3.1, 2.5, 3.8, 2.8][k],
    R = [0.6, 0.75, 0.6, 0.9][k],
    n = [12, 11, 13, 14][k],
    stem = ramp('#1c3a20', '#4a7a35', '#8fae4c'),
    ray = ramp('#3d6a2c', '#86a83f', '#dcd27a');
  const S = Array.from({ length: n }, (_, i) => {
    const az = i * 2.39996 + r.range(-0.3, 0.3),
      q = Math.sqrt((i + 0.4) / n),
      h = H * r.range(0.72, 1.08) * lerp(1.05, 0.85, q);
    return {
      az,
      P: arc(V(Math.cos(az) * R * q * 0.6, -0.3, Math.sin(az) * R * q * 0.6), az, q * 0.2, h + 0.3, r.range(0.06, 0.4) * (0.4 + q), 4),
      s: r.range(0.52, 0.76) * (H / 3),
      h,
    };
  });
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(53 + k);
    for (const [i, { az, P, s, h }] of S.entries()) {
      if (L === 2 && i % 2) continue;
      m.set({ tint: 0.3, gloss: 0.25, leaf: 0.25 });
      const Q = L === 2 ? [P[0], P[4]] : L ? [P[0], P[2], P[4]] : P;
      L
        ? m.blade(Q, () => 0.02 * (L + 0.4), across(az), {
            color: t => stem(0.15 + t * 0.7),
            point: false,
            flex: t => 0.17 * h * t * t,
            nrm: () => V(Math.cos(az) * 0.6, 0.6, Math.sin(az) * 0.6).normalize(),
          })
        : m.limb(Q, [0.03, 0.016], { sides: 3, color: (u, v, p, nn) => stem(0.12 + u * 0.6 + nn.y * 0.15), flex: t => 0.17 * h * t * t });
      const top = P[4],
        up = P[4].clone().sub(P[3]).normalize(),
        N = [30, 11, 5][L],
        fx = 0.17 * h,
        side = V()
          .crossVectors(up, V(0.3, 0.1, 1))
          .normalize(),
        fwd = V().crossVectors(side, up);
      m.set({ leaf: 1, tint: 0.4, flut: 0.03 });
      for (let j = 0; j < N; j++) {
        const a = j * 2.39996 + i,
          q = Math.sqrt((j + 0.5) / N),
          t0 = lerp(0.12, 1.45, q),
          l = s * jr.range(0.85, 1.15),
          d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(fwd, Math.sin(a)),
          dir = up.clone().multiplyScalar(Math.cos(t0)).addScaledVector(d, Math.sin(t0)).normalize(),
          nn = up
            .clone()
            .multiplyScalar(0.75)
            .addScaledVector(d, 0.7 * q)
            .normalize(),
          mid = top.clone().addScaledVector(dir, l * 0.55),
          end = top
            .clone()
            .addScaledVector(dir, l)
            .add(V(0, -l * 0.42 * q, 0))
            .addScaledVector(d, l * 0.08),
          sd = V().crossVectors(dir, up).normalize(),
          c = t => mul(ray(sat(t * 0.85 + 0.08 + jr.range(-0.05, 0.05))), lerp(0.62, 1.08, t));
        if (sd.lengthSq() < 0.1) sd.copy(side);
        L < 2
          ? m.blade([top, mid, end], t => (t < 0.1 ? 0.006 : 0.0135) * [1, 2.6][L], sd, { color: c, flex: t => fx + 0.05 * t, nrm: () => nn })
          : m.tri(
              m.v(top, nn, c(0.1), fx),
              m.v(end.clone().addScaledVector(sd, s * 0.34), nn, c(0.7), fx),
              m.v(end.clone().addScaledVector(sd, -s * 0.34), nn, c(0.9), fx),
            );
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p) => mul(wash(c, sky, [0.45, 0.55, 0.5], 1.35), 0.5 + 0.5 * smooth(-0.1, H * 0.55, p.y)), { leafy: 0.3, res: 18 });
  return finish('papyrus', lods, [40, 115, 400], { trunk: 0 });
}

/** Floating pads, some with a flower standing on them. Seeds: pink, white, blue, and a wide raft. Set y to the water level. */
export function lilyPads(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    R = [1.5, 1.2, 1.4, 2.4][k],
    n = [11, 8, 10, 19][k],
    pad = ramp('#1c3a22', '#3f6d2e', '#8aa646'),
    wine = lin('#6e2a34'),
    P = [
      ['#a3285e', '#ef6fa2', '#ffd9e6'],
      ['#c9b7a4', '#fff3e6', '#ffffff'],
      ['#3a3f9e', '#7f8ff0', '#d8dcff'],
      ['#b0306a', '#f58ab4', '#ffe6ee'],
    ][k],
    petal = ramp(...P),
    gold = ramp('#c06a08', '#ffc233', '#fff0a0'),
    D = [];
  for (let i = 0; i < n * 6 && D.length < n; i++) {
    const a = i * 2.39996,
      d = R * Math.sqrt((i + 0.2) / (n * 2.2)) * r.range(0.85, 1.15),
      s = r.range(0.17, 0.34) * (i ? 1 : 1.15),
      p = { x: Math.cos(a) * d, z: Math.sin(a) * d, s, a: r() * TAU, v: r.range(-0.14, 0.16) };
    if (D.every(q => Math.hypot(q.x - p.x, q.z - p.z) > (q.s + s) * 0.86)) D.push(p);
  }
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(61 + k);
    for (const [i, d] of D.entries()) {
      if (L === 2 && i % 2) continue;
      const sd = [12, 7, 5][L],
        up = V(0, 1, 0),
        y = 0.012 + (i % 5) * 0.004;
      m.set({ leaf: 0.3, tint: 0.35, gloss: 0.62 });
      const c = m.v(V(d.x, y, d.z), up, pad(0.35 + d.v), 0.012);
      let last = null;
      for (let j = 0; j <= sd; j++) {
        const a = d.a + 0.16 + (j / sd) * (TAU - 0.32),
          e = 1 + 0.05 * Math.sin(a * 5 + i),
          v = m.v(
            V(d.x + Math.cos(a) * d.s * e, y + (L ? 0.012 : 0.02 + 0.014 * Math.sin(a * 3 + i)), d.z + Math.sin(a) * d.s * e),
            V(Math.cos(a) * -0.22, 1, Math.sin(a) * -0.22).normalize(),
            mix(pad(0.62 + d.v), wine, i % 4 === 1 ? 0.5 : 0.12),
            0.012,
          );
        if (last !== null) m.tri(c, v, last);
        last = v;
      }
      if (L === 2 && i % 4 === 0) {
        m.set({ leaf: 0.85, tint: 0.1 });
        m.spike(V(d.x + Math.cos(d.a) * d.s * 0.5, y + 0.2, d.z + Math.sin(d.a) * d.s * 0.5), V(0, -1, 0), 0.2, 0.17, petal(0.8), petal(0.2), 0.012);
      }
      if (L < 2 && i % 4 === 0) {
        const o = V(d.x + Math.cos(d.a) * d.s * 0.5, y + 0.05, d.z + Math.sin(d.a) * d.s * 0.5),
          rings = L
            ? [[6, 0.75, 0.14, 0.85]]
            : [
                [8, 1.22, 0.15, 0.6],
                [7, 0.82, 0.145, 0.82],
                [5, 0.42, 0.12, 1],
              ];
        m.set({ leaf: 0.85, tint: 0.1 });
        for (const [cnt, tilt, len, b] of rings)
          for (let j = 0; j < cnt; j++) {
            const a = (j / cnt) * TAU + tilt * 3,
              w = V(Math.cos(a), 0, Math.sin(a)),
              e = w.clone().multiplyScalar(Math.sin(tilt)).setY(Math.cos(tilt)),
              sN = V(-w.z, 0, w.x),
              nn = V(-w.x * 0.5, 0.9, -w.z * 0.5).normalize(),
              sz = 1.15 * (L ? 1.35 : 1);
            m.leafy(o.clone().addScaledVector(w, 0.012), e, sN, len * sz, 0.062 * sz, petal(0.15), petal(b), nn, 0.012, 0, 0.56);
          }
        m.set({ glow: 0.12, tint: 0 });
        m.ball(o.clone().setY(o.y + 0.035), 0.03 * (L ? 1.4 : 1), nn => gold(0.45 + nn.y * 0.5), { flex: 0.012 });
      }
    }
    return m;
  };
  return finish('lilyPads', [mesh(0), mesh(1), mesh(2)], [26, 80, 190], { trunk: 0, material: floraMaterial({ fade: [150, 188] }) });
}

// ---- succulents ---------------------------------------------------------------------------------------------------------
/** Stiff banded swords. Also the filling of several planters. */
function swords(m, L, jr, { n, H, R, o = V(), c = ['#1d3324', '#5d8262', '#a9c08c'], edge = '#d9cf7a' }) {
  const col = ramp(...c),
    rim = lin(edge);
  for (let i = 0; i < [n, Math.round(n * 0.5), 5][L]; i++) {
    const az = i * 2.39996,
      q = Math.sqrt((i + 0.4) / [n, n * 0.5, 5][L]),
      l = H * jr.range(0.68, 1.08) * lerp(1.05, 0.8, q),
      P = arc(V(o.x + Math.cos(az) * R * q, o.y, o.z + Math.sin(az) * R * q), az, q * 0.26, l, jr.range(-0.06, 0.2), [6, 2, 1][L]),
      id = jr() * 9;
    m.set({ leaf: 0.25, tint: 0.35, gloss: 0.4 });
    m.blade(
      P,
      t => 0.038 * H ** 0.5 * [1, 2.3, 6][L] * (t < 0.1 ? 0.75 : 1) * Math.sqrt(1 - Math.pow(t, 3.2) * 0.92),
      across(az + jr.range(-0.9, 0.9)),
      {
        keel: L ? 0 : 0.42,
        color: (t, s) => {
          const b = L ? 0.5 : 0.38 + (Math.round(t * 6) % 2 ? 0.3 : -0.16) + 0.1 * Math.sin(id + t * 9);
          return mul(s && !L ? mix(col(b + 0.15), rim, 0.62) : L ? mix(col(b + 0.1), rim, 0.3) : col(b), lerp(0.5, 1.05, smooth(0, 0.35, t)));
        },
        flex: t => 0.02 * t * t,
      },
    );
  }
}
/** Mother-in-law's tongue, wild clump. */
export function sansevieria(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    H = [0.95, 0.7, 1.25, 0.8][k],
    n = [17, 14, 15, 20][k],
    R = [0.26, 0.24, 0.24, 0.4][k],
    pale = ramp('#8a9a6a', '#e6e6c4', '#ffffff');
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(71 + k);
    swords(m, L, jr, { n, H, R, c: k === 3 ? ['#243826', '#6b8a78', '#b9cdb4'] : undefined });
    if (k === 2 && L < 2) {
      const t = V(0.05, H * 1.08, 0.04);
      m.set({ tint: 0.1 });
      m.limb([V(0, 0, 0), t], [0.012, 0.008], { sides: 3, color: () => pale(0.2), flex: u => 0.05 * u * u });
      m.set({ leaf: 0.7 });
      for (let i = 0; i < (L ? 8 : 30); i++) {
        const a = i * 2.39996,
          y = H * lerp(0.55, 1.08, i / (L ? 8 : 30)),
          d = V(Math.cos(a), 0.5, Math.sin(a)).normalize();
        m.leafy(
          V((0.05 * y) / H, y, (0.04 * y) / H),
          d,
          V(-Math.sin(a), 0, Math.cos(a)),
          0.085 * (L ? 1.6 : 1),
          0.03 * (L ? 1.8 : 1),
          pale(0.4),
          pale(0.9),
          V(d.x * 0.5, 0.8, d.z * 0.5).normalize(),
          0.04,
        );
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p) => mul(wash(c, sky, [0.4, 0.48, 0.5], 1.4), 0.55 + 0.45 * smooth(-0.02, H * 0.35, p.y)), { leafy: 0.7, res: 16 });
  return finish('sansevieria', lods, [35, 85, 170], { trunk: 0, material: floraMaterial({ fade: [140, 168] }) });
}

/** One aloe head: fat keeled leaves curling up from o. */
function aloeHead(m, L, jr, { o, R, n, az0 = 0, dead = 0, root = null }) {
  const skin = ramp('#2f4a3c', '#6a8a62', '#a9bd84'),
    tip = lin('#b8573a'),
    dry = ramp('#3a2a20', '#7a5a42', '#a98a68');
  for (let i = 0; i < [n, Math.round(n * 0.55), 7][L]; i++) {
    const N = [n, Math.round(n * 0.55), 7][L],
      az = az0 + i * 2.39996,
      q = (i + 0.5) / N,
      l = R * jr.range(0.88, 1.1) * lerp(0.72, 1, Math.sin(q * 2.2)),
      P = arc(
        o.clone().add(V(Math.cos(az) * 0.05 * R, -0.05 * q * R, Math.sin(az) * 0.05 * R)),
        az,
        lerp(0.12, 1.5, q),
        l,
        lerp(-0.1, -0.75, q),
        [4, 2, 1][L],
      ),
      v = jr.range(-0.08, 0.08);
    m.set({ leaf: 0.15, tint: 0.35, gloss: 0.42 });
    m.blade(P, t => 0.085 * R * [1, 1.8, 3.2][L] * (1 - Math.pow(t, 1.5) * 0.8), across(az), {
      keel: L ? 0 : 0.5,
      color: (t, s) =>
        mix(
          mul(skin(0.38 + v + t * 0.3 + Math.abs(s) * 0.2 - q * 0.12), lerp(0.55, 1.05, smooth(0, 0.4, t))),
          tip,
          smooth(0.72, 1, t) * [0.7, 0.7, 0.3][L] + (s ? 0.14 : 0),
        ),
      flex: t => 0.015 * t,
    });
  }
  if (dead) {
    m.set({ tint: 0.3 });
    for (let i = 0; i < [dead, dead >> 1, 0][L]; i++) {
      const az = i * 2.39996,
        l = R * jr.range(0.55, 0.9),
        y = -R * 0.05 - (i / dead) * R * 0.8,
        d = V(Math.cos(az) * 0.4, -0.9, Math.sin(az) * 0.4).normalize(),
        cx = root ? lerp(o.x, root.x, -y / o.y) : o.x,
        cz = root ? lerp(o.z, root.z, -y / o.y) : o.z;
      m.leafy(
        V(cx + Math.cos(az) * 0.1, o.y + y, cz + Math.sin(az) * 0.1),
        d,
        V(-Math.sin(az), 0, Math.cos(az)),
        l * 0.75,
        0.13 * R,
        dry(0.25),
        dry(0.75),
        V(Math.cos(az), 0.25, Math.sin(az)).normalize(),
        0.01,
        0,
        0.3,
      );
    }
  }
}
/** One flower torch: red below, gold where the buds are still opening. */
function torch(m, L, jr, a, b, len, w) {
  const fire = ramp('#ffd23c', '#ff9a1f', '#f2501c', '#b81f1a'),
    stalk = ramp('#4a3a2a', '#86654a'),
    d = b.clone().sub(a).normalize(),
    q = b.clone().addScaledVector(d, -len);
  m.set({ tint: 0.15 });
  if (L > 1) {
    m.blade([a, q], () => 0.03, V(1, 0, 0), { color: () => stalk(0.5), flex: t => 0.06 * t });
    m.set({ tint: 0.1, glow: 0.06 });
    m.limb([q, b], [w * 1.1, w * 0.5], { sides: 3, color: u => mul(fire(1 - u * 0.9), 0.8), cap: 0.05, flex: () => 0.06 });
    return;
  }
  m.limb(L ? [a, q] : curve([a, a.clone().lerp(q, 0.5), q], 3), [0.02, 0.014], { sides: L ? 3 : 4, color: u => stalk(u), flex: t => 0.06 * t });
  m.set({ tint: 0.1, gloss: 0.2, glow: 0.06 });
  m.limb(
    [q, q.clone().addScaledVector(d, len * 0.22), q.clone().addScaledVector(d, len * 0.6), b],
    t => w * (t < 0.1 ? 0.5 : t > 0.9 ? 0.22 : 1.05 - t * 0.35),
    { sides: L ? 4 : 6, color: (u, v) => mul(fire(sat(1.05 - u) + Math.sin(v * TAU * 3) * 0.06), 0.8), cap: 0.03, flex: () => 0.06 },
  );
  m.set({ leaf: 0.6, tint: 0.1, glow: 0.05 });
  const N = L ? 9 : 34;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N,
      az = i * 2.39996,
      R = w * (1.05 - t * 0.5),
      o = q
        .clone()
        .addScaledVector(d, len * t)
        .add(V(Math.cos(az) * R * 0.7, 0, Math.sin(az) * R * 0.7)),
      e = V(Math.cos(az) * 0.75, lerp(-1, 0.55, t), Math.sin(az) * 0.75).normalize();
    m.leafy(
      o,
      e,
      V(-Math.sin(az), 0, Math.cos(az)),
      w * lerp(1.7, 0.8, t) * (L ? 1.4 : 1),
      w * 0.5 * (L ? 1.7 : 1),
      fire(sat(0.95 - t)),
      fire(sat(0.8 - t)),
      V(Math.cos(az), 0.3, Math.sin(az)).normalize(),
      0.06,
      0,
      0.6,
    );
  }
}
/** Aloe in flower. Seeds 0 to 2 grow on the ground, 3 is a tree aloe on a shaggy stem. */
export function aloe(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    T = [null, null, null, V(0.12, 2.3, 0.06)][k],
    R = [0.72, 0.55, 0.85, 0.95][k],
    n = [22, 18, 26, 28][k],
    heads =
      k === 1
        ? [
            [0, 0, 1],
            [0.75, 0.35, 0.72],
            [-0.45, 0.7, 0.62],
          ]
        : [[0, 0, 1]],
    spikes = [3, 2, 5, 4][k],
    bark = ramp('#33261e', '#6b5444', '#9a8068');
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(83 + k);
    if (T) {
      m.set({ tint: 0.3 });
      m.limb(
        L > 1 ? [V(0, -0.2, 0), T] : curve([V(0, -0.2, 0), V(-0.05, 1, 0.06), T], 4),
        t => 0.13 * (1 - t * 0.25) * (1 + 0.6 * Math.exp(-t * 9)),
        { sides: [7, 5, 3][L], color: (u, v, p) => bark(0.4 + NZ.n3(p.x * 9, p.y * 5, p.z * 9) * 0.6) },
      );
    }
    for (const [x, z, s] of heads) {
      const o = T ? T.clone() : V(x, 0.05, z);
      aloeHead(m, L, jr, { o, R: R * s, n: Math.round(n * (s < 1 ? 0.8 : 1)), az0: x * 9, dead: T ? 34 : 0, root: T && V(-0.05, 0, 0.06) });
      for (let i = 0; i < (s < 1 ? 1 : L > 1 ? Math.min(2, spikes) : spikes); i++) {
        const a = i * 2.39996 + x * 5 + 0.6,
          h = R * s * (T ? 1.15 : jr.range(1.25, 1.75)) * (i ? 0.88 : 1.08),
          sp = (i ? 0.32 : 0.06) * R;
        torch(m, L, jr, o.clone(), o.clone().add(V(Math.cos(a) * sp, h, Math.sin(a) * sp)), h * 0.42, 0.042 * (0.6 + R * 0.55) * (L > 1 ? 1.5 : 1));
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(
    lods,
    (c, sky, p, nn, lf, g) => (g > 0.03 ? c : mul(wash(c, sky, [0.36, 0.42, 0.5], 1.4), 0.55 + 0.45 * smooth(-0.02, T ? 1.2 : 0.28, p.y))),
    { leafy: 1, res: 20 },
  );
  return finish('aloe', lods, T ? [48, 125, 420] : [38, 95, 240], { trunk: T ? 0.2 : 0 });
}

// ---- the city ---------------------------------------------------------------------------------------------------------
/** Street planters. Seeds: 0 long concrete box of swords and flowers, 1 stone bowl spilling bougainvillea, 2 painted tub with a dracaena, 3 low box of cannas. paint: colour of the painted bands. */
export function planter(seed = 0, { paint } = {}) {
  const r = toRng(seed),
    k = kind(seed, r),
    stone = ramp('#6d655e', '#a89e92', '#d6cbbb'),
    soil = lin('#2c211b'),
    P = [paint || ['#f2b035', '#e4572e', '#12b5ae', '#f7f1e3'][k], ['#1f6f6b', '#1c2230', '#f7f1e3', '#c22a2a'][k]].map(lin),
    leaf = ramp('#1f3f22', '#3f7034', '#8fae52'),
    H = [0.62, 0.7, 0.66, 0.5][k];
  const box = (m, w, h, d, e, band) => {
    const q = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ],
      at = (i, s, y) => V(q[i][0] * w * s, y, q[i][1] * d * s + 0);
    if (e > 1) {
      const up = V(0, 1, 0),
        T = [0, 1, 2, 3].map(i => m.v(at(i, 1, h - 0.03), up, leaf(0.3)));
      m.quad(T[0], T[3], T[2], T[1]);
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        nn = V(q[i][0] + q[j][0], 0, q[i][1] + q[j][1]).normalize();
      if (e > 1) {
        const c = band ? mix(stone(0.6), P[0], 0.4) : stone(0.6),
          v = (n, s, y, k) => m.v(at(n, s, y), nn, mul(c, k));
        m.quad(v(i, 0.94, 0, 0.6), v(i, 1.04, h, 1), v(j, 1.04, h, 1), v(j, 0.94, 0, 0.6));
        continue;
      }
      const lv = [
          [0, 0.9],
          [0.07, 0.92],
          [0.07, 0.96],
          [0.62, 1],
          [0.62, 1],
          [0.86, 1.02],
          [0.86, 1.06],
          [1, 1.06],
        ],
        ring = lv.map(([y, s], a) => {
          const c = a > 3 && a < 6 && band ? P[(i + 0) % 1] : stone(0.35 + y * 0.4),
            dk = lerp(0.55, 1, smooth(0, 0.35, y));
          return [m.v(at(i, s, y * h), nn, mul(c, dk)), m.v(at(j, s, y * h), nn, mul(c, dk))];
        });
      for (let a = 0; a < lv.length - 1; a++) m.quad(ring[a][0], ring[a + 1][0], ring[a + 1][1], ring[a][1]);
      const n2 = V(0, 1, 0),
        a0 = m.v(at(i, 1.06, h), n2, stone(0.95)),
        b0 = m.v(at(j, 1.06, h), n2, stone(0.95)),
        a1 = m.v(at(i, 0.9, h), n2, stone(0.8)),
        b1 = m.v(at(j, 0.9, h), n2, stone(0.8));
      m.quad(a0, a1, b1, b0);
      const s0 = m.v(at(i, 0.9, h - 0.07), n2, soil),
        s1 = m.v(at(j, 0.9, h - 0.07), n2, soil),
        c = m.v(V(0, h - 0.06, 0), n2, soil);
      m.tri(s0, c, s1);
      if (band && !e) {
        const N = Math.max(2, Math.round((i % 2 ? d : w) * 5));
        for (let z = 0; z < N; z++) {
          const f = (z + 0.5) / N,
            o = at(i, 1.012, h * 0.74).lerp(at(j, 1.012, h * 0.74), f),
            t = at(j, 1, 0)
              .sub(at(i, 1, 0))
              .normalize(),
            s = h * 0.1;
          const v = [V(0, s, 0), t.clone().multiplyScalar(s), V(0, -s, 0), t.clone().multiplyScalar(-s)].map(p =>
            m.v(p.add(o).addScaledVector(nn, 0.004), nn, P[1]),
          );
          m.quad(v[0], v[3], v[2], v[1]);
        }
      }
    }
  };
  const flowers = (m, L, jr, n, w, d, y, tones, R = 0.07) => {
    for (let i = 0; i < (L ? n >> 1 : n); i++) {
      const x = jr.range(-w, w),
        z = jr.range(-d, d),
        h = y + jr.range(0.1, 0.24),
        u = V(x * 0.5, 1, z * 1.4).normalize(),
        c = ramp(...tones[i % tones.length]);
      m.set({ leaf: 0.8, tint: 0, flut: 0.012 });
      const o = m.v(V(x, h, z), u, c(0), 0.02),
        N = 5,
        s = R * (L ? 1.5 : 1);
      for (let j = 0; j < N; j++) {
        const a = (j / N) * TAU + i,
          e = b => V(x + Math.cos(b) * s, h + 0.02, z + Math.sin(b) * s);
        m.tri(o, m.v(e(a + 0.52), u, c(1), 0.02), m.v(e(a - 0.52), u, c(0.7), 0.02));
      }
    }
  };
  const bush = (m, L, jr, n, w, d, y, h, tone, s = 0.15, spill = 0) => {
    m.set({ leaf: 1, tint: 0.3, flut: 0.02 });
    for (let i = 0; i < Math.round(n * [1, 0.34, 0.12][L]); i++) {
      const a = i * 2.39996,
        q = Math.sqrt((i + 0.5) / Math.round(n * [1, 0.34, 0.12][L])),
        x = Math.cos(a) * w * q,
        z = Math.sin(a) * d * q,
        u = V(Math.cos(a) * q * 1.1, 1.05 - q * 0.6, Math.sin(a) * q * 1.1).normalize(),
        e = u
          .clone()
          .add(V(jr.range(-0.6, 0.6), jr.range(-0.7, 0.3) - spill * q, jr.range(-0.6, 0.6)))
          .normalize(),
        v = jr.range(-0.12, 0.14),
        k2 = [1, 1.7, 2.8][L];
      m.leafy(
        V(x, y + h * (1 - q * q), z),
        e,
        V().crossVectors(u, e).normalize(),
        s * jr.range(0.8, 1.25) * k2,
        s * 0.55 * k2,
        tone(sat(0.3 + v), i),
        tone(sat(0.62 + v), i),
        u,
        0.03,
        0.1,
        0.55,
      );
    }
  };
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(97 + k);
    m.set({ tint: 0.1 });
    if (k === 0) {
      box(m, 1.1, H, 0.32, L, 1);
      for (const x of [-0.72, 0, 0.72]) swords(m, L, jr, { n: 9, H: 0.85, R: 0.17, o: V(x, H - 0.08, 0) });
      bush(m, L, jr, 46, 0.98, 0.25, H - 0.1, 0.16, leaf, 0.13);
      if (L < 2)
        flowers(m, L, jr, 22, 0.95, 0.24, H - 0.05, [
          ['#ffb41f', '#ff7a4a', '#ffb288'],
          ['#ffd84a', '#f7c531', '#fff0a8'],
        ]);
    }
    if (k === 1) {
      const prof = [
        [0.0, 0.34],
        [0.05, 0.36],
        [0.1, 0.24],
        [0.18, 0.24],
        [0.3, 0.5],
        [0.55, 0.74],
        [0.63, 0.78],
        [0.66, 0.86],
        [0.7, 0.86],
        [0.7, 0.74],
        [0.62, 0.7],
      ].filter((_, i) => L < 2 || [0, 2, 5, 9].includes(i));
      const sd = [16, 9, 6][L];
      m.surf(
        prof.length - 1,
        sd,
        (u, v, o) => {
          const p = prof[Math.round(u * (prof.length - 1))],
            a = v * TAU;
          o.set(Math.cos(a) * p[1], p[0], Math.sin(a) * p[1]);
        },
        { closed: true, color: (u, v, p) => mul(stone(0.4 + p.y * 0.6), lerp(0.55, 1, smooth(0, 0.3, p.y))) },
      );
      const bl = ramp('#5c0a3c', '#d11a6e', '#ff8fb8');
      for (let i = 0; i < (L > 1 ? 5 : 8); i++) {
        const a = i * 2.39996,
          q = i ? 0.52 : 0;
        m.set({ leaf: 1, tint: 0.2, flut: 0.02 });
        clump(m, {
          c: V(Math.cos(a) * q, i ? 0.74 + (i % 3) * 0.05 : 0.98, Math.sin(a) * q),
          r: (i ? 0.36 : 0.42) * (L > 1 ? 1.2 : 1),
          up: V(Math.cos(a) * q, 0.9, Math.sin(a) * q).normalize(),
          flat: 0.8,
          n: [25, 9, 3][L],
          heart: 0.62,
          len: [
            [0.6, 0.9],
            [0.9, 1.2],
            [1.3, 1.6],
          ][L],
          w: [
            [0.36, 0.54],
            [0.6, 0.8],
            [1, 1.3],
          ][L],
          rough: 0.5,
          wide: 0.62,
          core: t => bl(t * 0.6),
          tone: (t, n) => (n % 9 === 4 ? leaf(t) : bl(t)),
          j: jr,
        });
      }
      if (L < 2)
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * TAU + jr.range(-0.3, 0.3),
            n = L ? 2 : [7, 3, 5, 2, 8, 4, 2, 6, 3, 5, 2][i],
            o = V(Math.cos(a), 0, Math.sin(a)),
            sd = V(-o.z, 0, o.x),
            curl = jr.range(-0.5, 0.5);
          for (let q = 0; q < n * 2; q++) {
            const y = 0.73 - (q >> 1) * (L ? 0.16 : 0.07) + jr.range(-0.025, 0.025),
              R = lerp(0.87, 0.8, sat((0.72 - y) * 2)) + jr.range(0, 0.05),
              sw = (q % 2 ? 1 : -1) * jr.range(0.6, 1.4),
              off = curl * (0.72 - y) * (0.72 - y) * 1.6 + jr.range(-0.03, 0.03);
            m.leafy(
              V(o.x * R + sd.x * off, y, o.z * R + sd.z * off),
              o
                .clone()
                .multiplyScalar(jr.range(0.15, 0.6))
                .addScaledVector(sd, sw * 0.45)
                .setY(jr.range(-1, -0.6))
                .normalize(),
              sd
                .clone()
                .addScaledVector(o, -sw * 0.35)
                .normalize(),
              0.17 * (L ? 1.7 : 1),
              0.11 * (L ? 1.7 : 1),
              q % 7 === 3 ? leaf(0.4) : bl(0.35),
              q % 7 === 3 ? leaf(0.7) : bl(0.62 + jr() * 0.3),
              o.clone().setY(0.4).normalize(),
              0.02 + q * 0.008,
              0,
              0.6,
            );
          }
        }
    }
    if (k === 2) {
      box(m, 0.4, H, 0.4, L, 1);
      const wood = ramp('#5a4a3c', '#96826a'),
        D = ramp('#1a3324', '#3c6a40', '#b8c86a');
      for (const [x, z, h] of [
        [-0.08, 0.06, 1.5],
        [0.1, -0.05, 1.05],
        [0.02, 0.1, 0.62],
      ]) {
        const T = V(x * 2.2, H + h, z * 2.2);
        m.set({ tint: 0.1 });
        m.limb([V(x, H - 0.1, z), T], [0.032, 0.024], { sides: L ? 3 : 5, color: u => wood(0.2 + u * 0.7), flex: t => 0.05 * t });
        for (let i = 0; i < [26, 11, 5][L]; i++) {
          const N = [26, 11, 5][L],
            az = i * 2.39996 + h,
            q = (i + 0.5) / N,
            l = jr.range(0.48, 0.66),
            v = jr.range(-0.1, 0.1);
          m.set({ leaf: 0.7, tint: 0.2, gloss: 0.3 });
          m.blade(
            arc(T.clone().add(V(0, -0.05 * q, 0)), az, lerp(0.1, 1.15, q), l, lerp(0.4, 1.3, q), [3, 2, 1][L]),
            t => 0.028 * [1, 1.7, 3][L] * (1 - t * 0.6),
            across(az),
            { color: (t, s) => mul(D(0.35 + t * 0.3 + v + Math.abs(s) * 0.2), lerp(0.6, 1.05, t)), flex: t => 0.05 + 0.08 * t * t },
          );
        }
      }
      bush(m, L, jr, 34, 0.34, 0.34, H - 0.08, 0.12, leaf, 0.12, 0.4);
    }
    if (k === 3) {
      box(m, 0.95, H, 0.34, L, 0);
      const cn = ramp('#17351f', '#3f7038', '#94ae55'),
        red = [
          ['#ffd23c', '#e8371f', '#ff7a4a'],
          ['#ffe27a', '#ffb01f', '#ffd76a'],
        ];
      for (let i = 0; i < [9, 7, 4][L]; i++) {
        const x = lerp(-0.8, 0.8, (i + 0.5) / [9, 7, 4][L]),
          z = jr.range(-0.14, 0.14),
          h = jr.range(0.85, 1.25),
          T = V(x + jr.range(-0.08, 0.08), H + h, z + jr.range(-0.06, 0.06)),
          B = V(x, H - 0.08, z);
        m.set({ tint: 0.1, leaf: 0.3 });
        m.limb([B, T], [0.018, 0.012], { sides: 3, color: u => cn(0.3 + u * 0.4), flex: t => 0.08 * t });
        for (let j = 0; j < [6, 4, 3][L]; j++) {
          const a = j * 2.6 + i,
            y = lerp(0.08, 0.72, j / 6),
            o = B.clone().lerp(T, y),
            e = V(Math.cos(a) * 0.7, 0.75, Math.sin(a) * 0.7).normalize(),
            v = jr.range(-0.1, 0.1);
          m.set({ leaf: 0.8, tint: 0.25, gloss: 0.2, flut: 0.02 });
          m.leafy(
            o,
            e,
            V(-Math.sin(a), 0, Math.cos(a)),
            0.46 * (L > 1 ? 1.3 : 1),
            0.19 * (L > 1 ? 1.5 : 1),
            cn(0.25 + v),
            cn(0.68 + v),
            V(Math.cos(a) * -0.3, 0.95, Math.sin(a) * -0.3).normalize(),
            0.05,
            0.22,
            0.5,
          );
        }
        const c = ramp(...red[i % 3 ? 0 : 1]);
        m.set({ leaf: 0.85, tint: 0, flut: 0.02 });
        for (let j = 0; j < [8, 4, 2][L]; j++) {
          const a = j * 2.39996,
            e = V(Math.cos(a) * 0.8, jr.range(0.1, 0.9), Math.sin(a) * 0.8).normalize();
          m.leafy(
            T.clone().add(V(0, -0.03 * j, 0)),
            e,
            V()
              .crossVectors(e, V(0.1, 1, 0.2))
              .normalize(),
            0.17 * (L ? 1.5 : 1),
            0.11 * (L ? 1.7 : 1),
            c(0.2),
            c(0.75),
            V(e.x * 0.5, 0.8, e.z * 0.5).normalize(),
            0.09,
            0.1,
            0.6,
          );
        }
      }
      bush(m, L, jr, 40, 0.85, 0.27, H - 0.1, 0.1, leaf, 0.13);
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p, nn, lf) => (lf > 0.1 ? wash(c, sky, [0.42, 0.5, 0.5], 1.35) : mul(wash(c, sky, [0.55, 0.52, 0.58], 1.35), 1)), {
    leafy: 0.7,
    res: 22,
  });
  return finish('planter', lods, [45, 115, 260], { trunk: [1.1, 0.8, 0.45, 0.95][k] });
}

/** Fallen petals for a road edge or a pavement: one loose drift, about size metres across. tone: 'jacaranda' | 'flame' | 'bougainvillea'. */
export function petals(seed = 0, { tone = 'jacaranda', size = 2.6 } = {}) {
  const r = toRng(seed),
    c = ramp(
      ...{ jacaranda: ['#4f35a8', '#8a62de', '#cdb2ff'], flame: ['#b81f08', '#ff5a14', '#ffb347'], bougainvillea: ['#8a1450', '#e23a80', '#ff9cc4'] }[
        tone
      ],
    ),
    id = r.range(0, 90),
    A = r() * TAU,
    sq = r.range(0.4, 0.75);
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(3);
    m.set({ leaf: 0.4, tint: 0.2 });
    for (let i = 0; i < [170, 60, 20][L]; i++) {
      const a = jr() * TAU,
        d = Math.pow(jr(), 0.75) * size,
        x0 = Math.cos(a) * d,
        z0 = Math.sin(a) * d * sq,
        x = x0 * Math.cos(A) - z0 * Math.sin(A),
        z = x0 * Math.sin(A) + z0 * Math.cos(A);
      fallen(
        m,
        x,
        z,
        jr.range(0.042, 0.08) * [1, 1.6, 2.7][L] * (1.25 - (d / size) * 0.5),
        c(sat(0.5 + NZ.n2(x * 2 + id, z * 2) * 0.6 + jr.range(-0.25, 0.35))),
        jr,
      );
    }
    return m;
  };
  return finish('petals', [mesh(0), mesh(1), mesh(2)], [30, 65, 120], { trunk: 0, height: 0.05, material: floraMaterial({ fade: [90, 118] }) });
}

// ---- the high moor ------------------------------------------------------------------------------------------------------
/** Giant groundsel: a shaggy pillar that forks like a candelabra, every arm ending in a great cabbage of leaves. */
export function giantGroundsel(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    H = [4.6, 3.4, 5.8, 2.4][k] * r.range(0.96, 1.04),
    depth = [2, 1, 2, 0][k],
    ways = [[3, 2], [3], [2, 2], []][k],
    arms = [],
    ends = [],
    leaf = ramp('#1f3a2a', '#4d7746', '#9dba74'),
    silver = lin('#c9d6b4'),
    heart = lin('#d6dc8a'),
    dead = ramp('#2a2320', '#5d4f42', '#9a8870'),
    bloom = ramp('#8a6410', '#f0b81c', '#fff08a');
  const fork = (p, d, l, w, lvl) => {
    const up = V(0, 1, 0),
      e = p
        .clone()
        .addScaledVector(d, l * 0.55)
        .addScaledVector(up, l * (lvl ? 0.5 : 0.45));
    const P = curve(
      [
        p,
        p
          .clone()
          .addScaledVector(d, l * 0.42)
          .add(V(0, l * (lvl ? 0.06 : 0.4), 0)),
        e,
      ],
      4,
    );
    arms.push({ P, w, lvl });
    if (lvl === depth) {
      ends.push({ p: e, d: e.clone().sub(P[3]).normalize(), s: r.range(0.88, 1.12) });
      return;
    }
    const n = ways[lvl],
      a0 = r() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU + r.range(-0.25, 0.25),
        q = V(Math.cos(a) * 0.95, r.range(0.2, 0.5), Math.sin(a) * 0.95).normalize();
      fork(e.clone().add(V(0, -0.05, 0)), q, l * r.range(0.52, 0.72), w * 0.74, lvl + 1);
    }
  };
  fork(V(0, -0.2, 0), V(r.range(-0.1, 0.1), 1, r.range(-0.1, 0.1)).normalize(), H * [0.5, 0.58, 0.56, 0.72][k], 0.17 * (H / 4.6) + 0.06, 0);
  const top = Math.max(...ends.map(e => e.p.y));
  const mesh = L => {
    const m = new Grow((x, y) => 0.05 * Math.pow(sat(y / top), 2)),
      jr = toRng(101 + k);
    m.set({ tint: 0.2 });
    for (const a of arms) {
      const P = L === 2 ? [a.P[0], a.P[4]] : L ? [a.P[0], a.P[2], a.P[4]] : a.P,
        len = a.P[0].distanceTo(a.P[4]);
      m.limb(P, t => a.w * lerp(1.1, 0.92, t) * (L ? 1.25 : 1), {
        sides: [6, 5, 3][L],
        color: (u, v, p, nn) => dead(0.3 + NZ.n3(p.x * 6, p.y * 5, p.z * 6) * 0.5 + nn.y * 0.1),
      });
      if (L === 2) continue;
      const rings = Math.round(len / (L ? 0.5 : 0.23)),
        per = L ? 5 : Math.round(6 + a.w * 14); // last year's leaves, hanging on
      for (let i = 0; i < rings; i++) {
        const t = ((i + 0.6) / rings) * 0.97,
          f = t * 4,
          j = Math.min(3, f | 0),
          o = a.P[j].clone().lerp(a.P[j + 1], f - j),
          T = a.P[j + 1].clone().sub(a.P[j]).normalize(),
          s = V()
            .crossVectors(T, V(0.2, 0.1, 1))
            .normalize(),
          b = V().crossVectors(T, s);
        for (let q = 0; q < per; q++) {
          const an = (q / per) * TAU + i * 1.7 + jr.range(-0.2, 0.2),
            w = s.clone().multiplyScalar(Math.cos(an)).addScaledVector(b, Math.sin(an)),
            e = V(0, -1, 0).addScaledVector(w, jr.range(0.28, 0.6)).normalize(),
            v = jr.range(-0.18, 0.18),
            sd = V().crossVectors(w, e).normalize();
          m.leafy(
            o.clone().addScaledVector(w, a.w * 0.85),
            e,
            sd,
            jr.range(0.26, 0.42) * (L ? 1.5 : 1),
            0.13 * (L ? 1.7 : 1),
            dead(0.3 + v),
            dead(0.68 + v + t * 0.15),
            w
              .clone()
              .add(V(0, 0.25, 0))
              .normalize(),
            0.008,
            0,
            0.55,
          );
        }
      }
    }
    for (const [i, { p, d, s }] of ends.entries()) {
      const S = s * 1.32 * lerp(0.95, 1.36, sat((H - 2.4) / 3.4)),
        u = d
          .clone()
          .add(V(0, 0.8, 0))
          .normalize(),
        a1 = V()
          .crossVectors(u, V(0.3, 0.1, 1))
          .normalize(),
        b1 = V().crossVectors(u, a1),
        N = [30, 13, 0][L];
      if (L === 2) {
        m.set({ leaf: 0.75, tint: 0.25 });
        const n = 5,
          at = j => {
            const a = (j / n) * TAU + i,
              w = a1.clone().multiplyScalar(Math.cos(a)).addScaledVector(b1, Math.sin(a));
            return w;
          },
          o = m.v(p.clone().addScaledVector(u, -0.08 * S), u, leaf(0.3));
        for (let j = 0; j < n; j++) {
          const l = [j - 0.6, j + 0.6].map(q =>
              m.v(
                p
                  .clone()
                  .addScaledVector(at(q), S * 0.46)
                  .addScaledVector(u, S * 0.1),
                at(q).multiplyScalar(0.5).add(u).normalize(),
                leaf(0.45),
              ),
            ),
            t = at(j),
            h = j % 2 ? 0.3 : 0.6;
          m.tri(o, l[0], l[1]);
          m.tri(
            l[0],
            m.v(
              p
                .clone()
                .addScaledVector(t, S * (1.02 - h * 0.55))
                .addScaledVector(u, S * h),
              t.multiplyScalar(0.5).add(u).normalize(),
              mix(leaf(0.75), silver, 0.25),
            ),
            l[1],
          );
        }
      }
      for (let j = 0; j < N; j++) {
        const q = (j + 0.5) / N,
          a = j * 2.39996 + i,
          w = a1.clone().multiplyScalar(Math.cos(a)).addScaledVector(b1, Math.sin(a)),
          th = lerp(0.12, 1.95, Math.pow(q, 0.8)),
          l = S * lerp(0.34, 0.74, Math.sin(Math.min(1, q * 1.25) * 1.57)) * jr.range(0.92, 1.08),
          e = u.clone().multiplyScalar(Math.cos(th)).addScaledVector(w, Math.sin(th)),
          e2 = u
            .clone()
            .multiplyScalar(Math.cos(th - 0.45))
            .addScaledVector(w, Math.sin(th - 0.45)),
          o = p
            .clone()
            .addScaledVector(u, 0.1 * (1 - q) - 0.04)
            .addScaledVector(w, 0.05),
          v = jr.range(-0.09, 0.09),
          old = q > 0.86,
          c = t => (old ? dead(0.28 + v + t * 0.26) : mix(mix(leaf(0.3 + v + t * 0.42), silver, 0.16 + t * 0.1), heart, sat(1 - q * 4.5) * 0.75));
        m.set({ leaf: 0.75, tint: 0.25, gloss: 0.18, flut: 0.01 });
        m.blade(
          [
            o,
            o.clone().addScaledVector(e, l * 0.55),
            o
              .clone()
              .addScaledVector(e, l * 0.55)
              .addScaledVector(e2, l * 0.45),
          ],
          t => S * [1, 1.35][L] * (t < 0.1 ? 0.035 : 0.098),
          V().crossVectors(u, w).normalize(),
          {
            keel: L ? 0 : 0.22,
            color: (t, side) => mul(c(t), side === 0 && !L ? 1.12 : lerp(0.72, 1, t)),
            flex: t => 0.02 * t,
            nrm: L
              ? () =>
                  u
                    .clone()
                    .multiplyScalar(0.7)
                    .addScaledVector(w, 0.6 * q)
                    .normalize()
              : undefined,
          },
        );
      }
      if ((k === 2 || k === 1) && i === 0) {
        const t2 = p.clone().addScaledVector(u, 0.95 * S);
        m.set({ tint: 0.1 });
        m.limb([p, t2], [0.035, 0.015], { sides: 3, color: () => leaf(0.5) });
        m.set({ leaf: 0.7, glow: 0.03 });
        const M = [52, 18, 5][L];
        for (let j = 0; j < M; j++) {
          const t = (j + 0.5) / M,
            a = j * 2.39996,
            w = V(Math.cos(a), 0.35, Math.sin(a)).normalize(),
            R = 0.2 * S * (1 - t * 0.75);
          m.leafy(
            p.clone().lerp(t2, 0.28 + t * 0.74),
            w,
            V(-Math.sin(a), 0, Math.cos(a)),
            R * (L > 1 ? 2 : 1.15),
            0.08 * [1, 1.7, 3.4][L],
            bloom(0.2 + t * 0.2),
            bloom(0.6 + jr() * 0.35),
            V(w.x * 0.6, 0.8, w.z * 0.6).normalize(),
            0.02,
            0.15,
            0.6,
          );
        }
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)],
    warm = lin('#dfe3ae');
  skylight(
    lods,
    (c, sky, p, nn, lf) =>
      lf > 0.6
        ? mix(wash(c, sky, [0.34, 0.42, 0.48], 1.25), warm, sat((sky - 0.7) * 2) * sat(nn.y) * 0.2)
        : mul(wash(c, sky, [0.42, 0.38, 0.46], 1.35), 0.6 + 0.4 * smooth(-0.1, 1.2, p.y)),
    { leafy: 0.9, res: 30 },
  );
  return finish('giantGroundsel', lods, [60, 180, 1000], { trunk: 0.32 });
}

/** Giant lobelia: a furry silver-blue column standing over a rosette. Seeds 0 and 2 are the woolly kind, 1 and 3 show their blue flowers. */
export function giantLobelia(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    H = [2.6, 2, 3.3, 1.5][k] * r.range(0.95, 1.05),
    R = [0.23, 0.21, 0.25, 0.2][k],
    fur = [
      ramp('#233a3c', '#5f8380', '#c4dccb'),
      ramp('#1f3330', '#4a7466', '#a4c4a0'),
      ramp('#2a3a46', '#6d8b98', '#d9e8ea'),
      ramp('#22352c', '#547a58', '#b0c894'),
    ][k],
    blue = ramp('#2a2f9a', '#5a6cf0', '#b9c6ff'),
    leaf = ramp('#1c3626', '#48764a', '#9cba72'),
    lean = r.range(-0.1, 0.1),
    at = t => V(lean * t * t * H, 0.12 + H * t, lean * 0.5 * t * H),
    wide = t => R * (0.62 + 0.5 * smooth(0, 0.22, t)) * Math.pow(1 - Math.pow(t, 5), 0.5) + 0.015,
    wool = k % 2 === 0;
  const mesh = L => {
    const m = new Grow((x, y) => 0.1 * Math.pow(sat(y / H), 2)),
      jr = toRng(113 + k);
    m.set({ tint: 0.2 });
    const rows = [9, 5, 3][L];
    m.surf(
      rows,
      [9, 6, 4][L],
      (u, v, o) => {
        const p = at(u),
          a = v * TAU,
          q = wide(u) * (L === 2 ? 1.65 : 0.8);
        o.set(p.x + Math.cos(a) * q, p.y, p.z + Math.sin(a) * q);
      },
      {
        closed: true,
        color: (u, v, p) => (L === 2 ? (wool ? fur(0.42 + u * 0.3) : mix(fur(0.55 + u * 0.3), blue(0.7), 0.35 * (1 - u))) : fur(0.3 + u * 0.15)),
      },
    );
    if (L < 2) {
      const N = L ? 84 : wool ? 330 : 250;
      for (let i = 0; i < N; i++) {
        const t = ((i + 0.5) / N) * 0.99,
          a = i * 2.39996,
          p = at(t),
          w = V(Math.cos(a), 0, Math.sin(a)),
          q = wide(t),
          up = wool ? lerp(-0.95, 1.1, Math.pow(t, 1.4)) : lerp(0.35, 1.6, t),
          e = w
            .clone()
            .multiplyScalar(wool ? 0.8 : 0.62)
            .setY(up)
            .normalize(),
          s = V(-Math.sin(a), 0, Math.cos(a)),
          l = (wool ? jr.range(0.24, 0.38) : jr.range(0.2, 0.29)) * (L ? 1.5 : 1) * (R / 0.22),
          v = jr.range(-0.16, 0.16),
          nn = w
            .clone()
            .setY(0.3 + t * 0.5)
            .normalize();
        m.set({ leaf: 0.75, tint: 0.2, flut: 0.012 });
        m.leafy(
          p.clone().addScaledVector(w, q * 0.74),
          e,
          s,
          l,
          (wool ? 0.062 : 0.115) * (L ? 1.9 : 1) * (R / 0.22),
          fur(0.26 + v),
          fur(0.84 + v),
          nn,
          0,
          wool ? 0.28 * (1 - t) : -0.12,
          wool ? 0.3 : 0.5,
        );
        if (!wool && (L ? i % 5 === 0 : i % 2 === 0) && t < 0.88) {
          m.set({ leaf: 0.8, glow: 0.12 });
          m.leafy(
            p
              .clone()
              .addScaledVector(w, q * 1.12)
              .add(V(0, 0.04, 0)),
            V(w.x, 0.5, w.z).normalize(),
            s,
            0.13 * (L ? 1.4 : 1),
            0.07 * (L ? 1.6 : 1),
            blue(0.35),
            blue(0.5 + jr() * 0.45),
            nn,
            0,
            0.35,
            0.62,
          );
        }
      }
    }
    const M = [30, 13, 6][L];
    for (let i = 0; i < M; i++) {
      const az = i * 2.39996,
        q = (i + 0.5) / M,
        l = lerp(0.4, 0.66, q) * jr.range(0.9, 1.1) * (R / 0.23),
        v = jr.range(-0.1, 0.1);
      m.set({ leaf: 0.7, tint: 0.3, gloss: 0.2, flut: 0.01 });
      m.blade(
        arc(V(Math.cos(az) * R * 0.5, 0.2 - q * 0.15, Math.sin(az) * R * 0.5), az, lerp(0.45, 1.35, q), l, lerp(0.1, 0.5, q), [3, 2, 1][L]),
        t => 0.042 * [1, 1.5, 2.6][L] * (t < 0.1 ? 0.6 : 1.1 - t * 0.55),
        across(az),
        { keel: L ? 0 : 0.25, color: (t, s) => mul(leaf(0.34 + v + t * 0.4), s === 0 && !L ? 1.15 : lerp(0.65, 1, t)), flex: t => 0.02 * t },
      );
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)],
    warm = lin('#e6efdd');
  skylight(lods, (c, sky, p, nn, lf, g) => (g > 0.05 ? c : mix(wash(c, sky, [0.32, 0.42, 0.52], 1.3), warm, sat((sky - 0.7) * 2) * 0.14)), {
    leafy: 0.8,
    res: 24,
  });
  return finish('giantLobelia', lods, [44, 140, 600], { trunk: R });
}

// ---- the sky meadow -------------------------------------------------------------------------------------------------------
const STAR = [
  ['#fff6d8', '#ffc23a', '#ff8a2a'],
  ['#fff0f8', '#ff7ab8', '#d0408a'],
  ['#f0ffff', '#6ad8ff', '#3a78f0'],
  ['#ffffff', '#d8c8ff', '#8f7af0'],
];
/** Star-flowers: five-pointed blooms holding their own light. Seeds: gold, rose, blue, white. */
export function starFlowers(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    n = [8, 9, 7, 10][k],
    H = [0.85, 0.7, 1.05, 0.6][k],
    glow = ramp(...STAR[k]),
    green = ramp('#161a48', '#2f4a86', '#5f9ab0'),
    S = Array.from({ length: n }, (_, i) => {
      const a = i * 2.39996 + r.range(-0.3, 0.3),
        q = Math.sqrt((i + 0.3) / n);
      return {
        a,
        P: arc(
          V(Math.cos(a) * q * 0.3, 0, Math.sin(a) * q * 0.3),
          a,
          0.06 + q * 0.22,
          H * r.range(0.6, 1.1) * lerp(1.1, 0.75, q),
          r.range(0.2, 0.6),
          3,
        ),
        s: r.range(0.1, 0.16) * lerp(1.15, 0.85, q),
        t: r() * TAU,
      };
    });
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(127 + k);
    m.set({ leaf: 0.5, tint: 0.2, glow: 0.1 });
    tuft(m, V(), jr, {
      n: [16, 7, 4][L],
      len: [(0.26 * H) / 0.85, (0.52 * H) / 0.85],
      w: 0.016 * [1, 2, 6.4][L],
      lean: [0.2, 0.95],
      bend: [0.3, 1],
      seg: [2, 1, 1][L],
      wide: 3,
      c: (t, v) => green(sat(t * 0.9 + v)),
    });
    for (const [i, { a, P, s, t }] of S.entries()) {
      if (L === 2 && i % 2) continue;
      m.set({ leaf: 0.4, glow: 0.12 });
      if (L < 2)
        m.blade(L ? [P[0], P[3]] : P, () => 0.006 * (L ? 2 : 1), across(a), {
          color: u => green(0.2 + u * 0.6),
          flex: u => 0.22 * H * u * u,
          point: false,
        });
      const up = P[3]
          .clone()
          .sub(P[2])
          .normalize()
          .add(V(0, 0.35, 0))
          .normalize(),
        x = V()
          .crossVectors(up, V(0.2, 0.1, 1))
          .normalize(),
        y = V().crossVectors(up, x),
        o = P[3],
        fx = 0.22 * H,
        z = s * [1, 1.08, 1.45][L],
        at = (b, d, h) =>
          o
            .clone()
            .addScaledVector(x, Math.cos(b) * d)
            .addScaledVector(y, Math.sin(b) * d)
            .addScaledVector(up, h);
      m.set({ glow: 1.7, leaf: 0.3 }); // five long petals round a bright heart
      const c = m.v(at(0, 0, z * 0.12), up, glow(0), fx),
        hub = m.v(at(0, 0, -z * 0.55), up.clone().negate(), glow(0.9), fx);
      for (let j = 0; j < 5; j++) {
        const b = t + (j / 5) * TAU,
          e = m.v(at(b, z, z * 0.22), up, glow(0.95), fx),
          i0 = m.v(at(b - 0.628, z * 0.4, 0), up, glow(0.45), fx),
          i1 = m.v(at(b + 0.628, z * 0.4, 0), up, glow(0.45), fx);
        m.tri(c, i0, e);
        m.tri(c, e, i1);
        if (!L) m.tri(hub, i1, i0);
      }
    }
    return m;
  };
  return finish('starFlowers', [mesh(0), mesh(1), mesh(2)], [36, 95, 240], { trunk: 0, material: floraMaterial({ fade: [190, 238] }) });
}

/** Light reeds: slender blades that brighten toward the tip, each with a bead of light. */
export function lightReeds(seed = 0) {
  const r = toRng(seed),
    k = kind(seed, r),
    H = [2, 1.5, 2.6, 1.8][k],
    R = [0.4, 0.5, 0.36, 0.6][k],
    n = [15, 13, 17, 16][k],
    tone = [
      ramp('#0d1240', '#1f4f9a', '#4fd0ff', '#e2ffff'),
      ramp('#1a0d44', '#6a2a9a', '#ff6ac0', '#ffe6f4'),
      ramp('#141040', '#7a4a2a', '#ffb030', '#fff4cc'),
      ramp('#0c1a40', '#1f7a7a', '#5affc4', '#eafff4'),
    ][k];
  const mesh = L => {
    const m = new Grow(),
      jr = toRng(131 + k),
      N = [n, 7, 4][L];
    for (let i = 0; i < N; i++) {
      const az = i * 2.39996,
        q = Math.sqrt((i + 0.4) / N),
        l = H * jr.range(0.62, 1.08),
        P = arc(V(Math.cos(az) * R * q, -0.05, Math.sin(az) * R * q), az, q * 0.2, l, jr.range(0.15, 0.75), [5, 2, 1][L]),
        fx = 0.26 * l,
        W = 0.017 * [1, 2.7, 5.6][L];
      const b = m.n;
      m.set({ leaf: 0.3, tint: 0.15, glow: 1 });
      m.blade(P, t => W * (1 - t * 0.6), across(az + jr.range(-0.8, 0.8)), {
        color: t => tone(Math.pow(t, 1.5)),
        flex: t => fx * t * t,
        nrm: () => V(Math.cos(az) * 0.6, 0.7, Math.sin(az) * 0.6).normalize(),
      });
      for (let v = b; v < m.n; v++) m.F[v * 4] = 0.06 + [1.5, 1.5, 1.05][L] * Math.pow(sat(m.P[v * 3 + 1] / l), 2.4);
      if (L < 2 && i % 3 !== 1) {
        m.set({ glow: 2.2 });
        m.ball(
          P.at(-1)
            .clone()
            .add(V(0, -0.01, 0)),
          0.034 * (L ? 1.5 : 1),
          () => tone(0.86),
          { s: [1, 1.6, 1], flex: fx },
        );
      }
    }
    return m;
  };
  return finish('lightReeds', [mesh(0), mesh(1), mesh(2)], [45, 120, 380], { trunk: 0 });
}
