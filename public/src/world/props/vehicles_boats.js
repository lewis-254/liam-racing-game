// Boats for the bay: dhows under sail and at anchor, outrigger canoes, a harbour buoy. Bow toward −Z, origin at the waterline.
// They rock by themselves (bob material); move them with Fleet, or plant() them where they lie.
import * as THREE from 'three';
import { structMaterial, prop, uvOf, KANGA_IDS, KANGA_COLORS, PAINT } from './signs.js';
import { figure, seated, SKIN } from './people.js';
import { rng, lerp, clamp, smooth, TAU } from '../../core/math.js';
const { ink, chalk, yolk, red, teal, coral } = PAINT,
  WOOD = '#6b4428',
  ROPE = '#c9ae7c',
  LAMP = '#ffcf8a';
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(),
  bar = (k, a, b, r = 0.03, sides = 5, o = {}) => k.tube([a, b], r, { sides, seg: 1, cap: false, straight: true, ...o });
const at = (a, x) => {
  let i = 0;
  while (i < a.length - 2 && x > a[i + 1][0]) i++;
  const p = a[i],
    q = a[i + 1],
    t = clamp((x - p[0]) / (q[0] - p[0]), 0, 1);
  return p.map((v, j) => lerp(v, q[j], t));
};

/** Planked hull. S: stations from stern to bow [u, half width, keel y, rail y]. rows: [height share 0..1, colour] upward. */
function hull(k, S, rows, { inner = null, deck = 0.5, wood = WOOD, crease = 34, fat = 0.6 } = {}) {
  const X = t => Math.pow(t, fat),
    Y = t => Math.pow(t, 1.65),
    R = [0, ...rows.map(r => r[0])],
    P = (s, t, side, k2 = 0) => [side * Math.max(0.012, s[1] * X(t) - k2), s[2] + (s[3] - s[2]) * Y(t), -s[0]],
    pos = [],
    col = [];
  const quad = (a, b, c, d, cc) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    col.push(cc, cc);
  };
  for (let i = 0; i < S.length - 1; i++)
    for (let j = 0; j < R.length - 1; j++)
      for (const s of [1, -1]) {
        const a = P(S[i], R[j], s),
          b = P(S[i + 1], R[j], s),
          c = P(S[i + 1], R[j + 1], s),
          d = P(S[i], R[j + 1], s),
          q = mix(rows[j][1], '#000', ((i * 7 + j * 3) % 5) * 0.035);
        s > 0 ? quad(a, b, c, d, q) : quad(b, a, d, c, q);
      }
  let from = k.P.length,
    n = 0;
  k.paint('#fff', { gloss: -0.25 }).raw(pos, { crease });
  k.faces(from, (x, y, z, c) => c.set(col[n++]));
  // transom, and the inside of the planks down to the deck
  const T = S[0],
    tr = [];
  for (let j = 0; j < R.length - 1; j++)
    tr.push(...P(T, R[j], -1), ...P(T, R[j], 1), ...P(T, R[j + 1], 1), ...P(T, R[j], -1), ...P(T, R[j + 1], 1), ...P(T, R[j + 1], -1));
  from = k.P.length;
  n = 0;
  k.raw(tr, { crease: 1 });
  k.faces(from, (x, y, z, c) => c.set(rows[(n++ / 2) | 0][1]));
  if (inner) {
    const q = [];
    for (let i = 0; i < S.length - 1; i++)
      for (const s of [1, -1]) {
        const a = P(S[i], deck, s, 0.07),
          b = P(S[i + 1], deck, s, 0.07),
          c = P(S[i + 1], 1, s, 0.07),
          d = P(S[i], 1, s, 0.07);
        s > 0 ? q.push(...b, ...a, ...d, ...b, ...d, ...c) : q.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    k.paint(inner, { gloss: -0.2 }).raw(q, { crease: 30, shade: (x, y, z, c) => c.multiplyScalar(0.72) });
  }
  const f = [];
  for (let i = 0; i < S.length - 1; i++) {
    const a = P(S[i], deck, -1),
      b = P(S[i], deck, 1),
      c = P(S[i + 1], deck, 1),
      d = P(S[i + 1], deck, -1);
    f.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  from = k.P.length;
  k.paint(mix(wood, '#d9b98a', 0.45), { gloss: -0.2 }).raw(f, { crease: 1 });
  k.faces(from, (x, y, z, c) => c.multiplyScalar(0.74 + 0.1 * Math.sin(z * 9)));
  return {
    rail: s => S.map(p => [s * (p[1] + 0.01), p[3] + 0.02, -p[0]]),
    deckY: u => {
      const p = at(S, u);
      return p[2] + (p[3] - p[2]) * Y(deck);
    },
    half: u => at(S, u)[1],
    railY: u => at(S, u)[3],
  };
}
/** Lateen sail between the yard's low end T, its peak P and the clew C, each [x, y, z]. Filled to +X by belly metres. */
function sail(k, T, P, C, { belly = 1.5, n = 9, m = 8, color = '#f3e8cf', stripes = null, emblem = false, ph = 0 } = {}) {
  const v = (t, q) => {
      const s = Math.sin(Math.PI * q),
        y = [0, 1, 2].map(i => T[i] + t * ((1 - q) * (P[i] - T[i]) + q * (C[i] - T[i]))),
        hollow = t * t * s * 0.07;
      for (const i of [1, 2]) y[i] += (T[i] - y[i]) * hollow;
      y[1] -= q * q * q * Math.sin(Math.PI * t) * 0.28;
      y[0] += belly * Math.pow(s, 0.85) * Math.pow(t, 0.75) * (1 - 0.4 * t * t) + 0.02;
      return y;
    },
    flap = (t, q) => 0.22 * Math.sin(Math.PI * q) * t;
  const pos = [],
    cl = [],
    ix = [],
    id = (i, j) => i * (m + 1) + j;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const t = Math.max(0.012, i / n),
        q = j / m;
      pos.push(...v(t, q));
      cl.push(3, flap(t, q), t * 6 + q * 2, ph);
    }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = id(i, j),
        b = id(i + 1, j),
        c = id(i + 1, j + 1),
        d = id(i, j + 1);
      ix.push(a, b, c, a, c, d);
    }
  const emit = (g, uv, o) => {
    g = g.toNonIndexed();
    const Q = g.attributes.q.array;
    g.deleteAttribute('q');
    const U = uv ? g.attributes.uv.array : null;
    if (uv) g.deleteAttribute('uv');
    k.emit(g, o, U || new Array(g.attributes.position.count * 2).fill(0).map((_, i) => WHITE[i % 2]), null, Q);
  };
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('q', new THREE.Float32BufferAttribute(cl, 4));
  g.setIndex(ix);
  g.computeVertexNormals();
  const from = k.P.length;
  k.paint(color, { gloss: -0.35 });
  emit(g, null, {});
  let f = 0;
  k.faces(from, (x, y, z, c) => {
    const i = (f++ / (2 * m)) | 0;
    if (stripes) {
      const s = stripes[(((i + 0.5) / n) * stripes.length) | 0];
      if (s) c.set(s);
    }
    c.multiplyScalar(i % 2 ? 1 : 0.955);
  });
  if (emblem) {
    const cu = lerp(T[2], lerp(P[2], C[2], 0.5), 0.7),
      cy = lerp(T[1], lerp(P[1], C[1], 0.5), 0.66),
      R = Math.hypot(P[1] - C[1], P[2] - C[2]) * 0.175,
      [u0, v0, u1, v1] = uvOf('emblem'),
      uv = [],
      pp = [],
      cc = [],
      xx = [],
      det = (P[2] - T[2]) * (C[1] - T[1]) - (P[1] - T[1]) * (C[2] - T[2]);
    const pt = (z, y, d) => {
      const dz = z - T[2],
        dy = y - T[1],
        a = (dz * (C[1] - T[1]) - dy * (C[2] - T[2])) / det,
        b = ((P[2] - T[2]) * dy - (P[1] - T[1]) * dz) / det,
        t = clamp(a + b, 0.02, 1),
        q = clamp(b / t, 0, 1),
        w = v(t, q);
      return { p: [w[0] + d, w[1], w[2]], c: [3, flap(t, q), t * 6 + q * 2, ph] };
    };
    for (const side of [1, -1]) {
      const base = pp.length / 3,
        seg = 20;
      for (let r = 0; r <= 4; r++)
        for (let a = 0; a < seg; a++) {
          const th = (a / seg) * TAU,
            x = (Math.cos(th) * r) / 4,
            y = (Math.sin(th) * r) / 4,
            w = pt(cu + x * R * -side, cy + y * R, side * 0.075);
          pp.push(...w.p);
          cc.push(...w.c);
          uv.push(lerp(u0, u1, 0.5 + x * 0.47), lerp(v0, v1, 0.5 + y * 0.47));
        }
      for (let r = 0; r < 4; r++)
        for (let a = 0; a < seg; a++) {
          const i = base + r * seg + a,
            j = base + r * seg + ((a + 1) % seg);
          xx.push(i, i + seg, j + seg, i, j + seg, j);
        }
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('q', new THREE.Float32BufferAttribute(cc, 4));
    g.setIndex(xx);
    g.computeVertexNormals();
    k.paint('#fff', { gloss: -0.2 });
    emit(g, true, {});
  }
  return k;
}
const w0 = uvOf('white'),
  WHITE = [(w0[0] + w0[2]) / 2, (w0[1] + w0[3]) / 2],
  FLOAT = () => structMaterial({ cloth: true, bob: true });
/** White water where the hull meets the sea. */
const foam = (k, S, wide, trail = 0) => {
  k.paint('#e8f4f2', { glow: 0.05 });
  const L = S.filter(s => s[2] < 0.1),
    pt = (s, o, side) => [side * (at(S, s)[1] * Math.pow(clamp((0 - at(S, s)[2]) / (at(S, s)[3] - at(S, s)[2]), 0, 1), 0.36) + o), 0.035, -s],
    u0 = L[0][0],
    u1 = L.at(-1)[0] + 0.4,
    n = 7,
    q = [];
  for (const side of [1, -1])
    for (let i = 0; i < n; i++) {
      const a = lerp(u0, u1, i / n),
        b = lerp(u0, u1, (i + 1) / n),
        wa = wide * (0.5 + 0.5 * Math.sin(i * 2.4)),
        wb = wide * (0.5 + 0.5 * Math.sin((i + 1) * 2.4)),
        A = pt(a, -0.1, side),
        B = pt(b, -0.1, side),
        C = pt(b, wb + 0.05, side),
        D = pt(a, wa + 0.05, side);
      side > 0 ? q.push(...A, ...D, ...C, ...A, ...C, ...B) : q.push(...A, ...C, ...D, ...A, ...B, ...C);
    }
  if (trail)
    for (const side of [1, -1]) {
      const a = [side * 0.5, 0.03, -u0 - 0.1],
        b = [side * 1.2, 0.03, -u0 + trail],
        c = [side * 0.85, 0.03, -u0 + trail * 0.8];
      side > 0 ? q.push(...a, ...c, ...b) : q.push(...a, ...b, ...c);
    }
  return k.raw(q, { crease: 1 });
};

const DHOW = [
    [-4.9, 0.95, -0.12, 1.66],
    [-4.0, 1.28, -0.42, 1.4],
    [-2.6, 1.5, -0.5, 1.18],
    [-0.8, 1.6, -0.54, 1.08],
    [1.2, 1.45, -0.52, 1.12],
    [2.9, 1.05, -0.42, 1.3],
    [4.1, 0.62, -0.12, 1.54],
    [5.0, 0.27, 0.56, 1.8],
    [5.7, 0.03, 1.58, 2.04],
  ],
  FAR = [0, 2, 4, 6, 8].map(i => DHOW[i]),
  LIVERY = [
    ['#1f5f7a', yolk],
    ['#8a1f2a', chalk],
    ['#1b6b58', yolk],
    ['#24345c', coral],
    ['#c2451e', chalk],
    ['#3a2a63', yolk],
  ];
/** Wooden sailing boat. state: 'sail' (under way, crew aboard) or 'moored' (sail rolled on the yard, awning up). size: 1 is 10.5 m; 1.5 makes a big trader with a cargo. */
export function dhow({ seed = 1, state = 'sail', size = 1 } = {}) {
  const r0 = rng(seed * 61 + 7),
    [band, line] = LIVERY[seed % LIVERY.length],
    cloth = r0.pick(['#f3e8cf', '#efe0bf', '#f7f0df', '#e9d5ad', '#e2b48a']),
    marked = seed % 3 === 0,
    stripes = seed % 3 === 1 ? [null, null, null, null, null, r0.pick([red, teal, '#e08a2a', '#24345c']), null] : null,
    big = size > 1.25,
    shade = r0.pick(['#d9a05a', '#7fa8a0', '#c98a6a']);
  const T = [0.22, 2.1, -4.9],
    P = [0.3, 11.6, 2.7],
    C = [0.3, 1.95, 3.9],
    TOP = [0, 6.8, -1.9],
    pole = q => T.map((v, i) => lerp(v, P[i], q));
  const draw = lod => k =>
    k.group({ s: size }, () => {
      const q = rng(seed * 61 + 9),
        S = lod > 1 ? FAR : DHOW,
        rows =
          lod > 1
            ? [
                [0.7, mix(WOOD, '#000', 0.25)],
                [1, band],
              ]
            : [
                [0.42, '#5a2a22'],
                [0.6, mix(WOOD, '#2a1a10', 0.35)],
                [0.8, WOOD],
                [0.86, line],
                [0.97, band],
                [1, line],
              ],
        H = hull(k, S, rows, { inner: lod ? null : mix(WOOD, '#c89a68', 0.4), deck: lod > 1 ? 0.96 : 0.62 });
      if (lod < 2) {
        k.paint(mix(WOOD, '#d9b07a', 0.35), { gloss: 0.15 });
        for (const s of [1, -1]) k.tube(H.rail(s), 0.055, { sides: 4, seg: lod ? 5 : 14, cap: false });
      }
      // name on the bow and stern, eye on the bow
      if (lod < 2) {
        for (const s of [1, -1]) {
          const a = [s * (H.half(3.5) + 0.02), H.railY(3.5) - 0.46, -3.5],
            b = [s * (H.half(1.7) + 0.035), H.railY(1.7) - 0.42, -1.7],
            c = [s * (H.half(1.7) + 0.05), H.railY(1.7) - 0.08, -1.7],
            d = [s * (H.half(3.5) + 0.035), H.railY(3.5) - 0.1, -3.5];
          s > 0 ? k.panel('dhow:' + (seed % 6), b, a, d, c) : k.panel('dhow:' + (seed % 6), a, b, c, d);
          if (!lod)
            k.paint(chalk)
              .geo(new THREE.CircleGeometry(0.13, 12), {
                ry: s * (Math.PI / 2 - 0.42) + (s > 0 ? 0 : 0),
                x: s * (H.half(4.35) + 0.03),
                y: H.railY(4.35) - 0.28,
                z: -4.35,
              })
              .paint(ink)
              .geo(new THREE.CircleGeometry(0.07, 10), {
                ry: s * (Math.PI / 2 - 0.42),
                x: s * (H.half(4.35) + 0.042),
                y: H.railY(4.35) - 0.28,
                z: -4.355,
              });
        }
        k.print('dhow:' + (seed % 6), 1.35, 0.32, { y: 1.18, z: 4.92 });
      }
      foam(k, S, state === 'sail' ? 0.34 : 0.14, state === 'sail' && lod < 2 ? 5 : 0);
      // mast, yard, stays
      k.paint('#8a5f38', { gloss: 0.1 });
      bar(k, [0, 0.2, -0.6], TOP, 0.12, lod ? 4 : 7);
      const dy = H.deckY(-3);
      if (state === 'sail') {
        k.tube(
          [T.map((v, i) => v + (i === 1 ? -0.25 : i === 2 ? -0.15 : 0)), pole(0.4), P.map((v, i) => v + (i === 1 ? 0.5 : i === 2 ? 0.15 : 0))].map(
            (p, i) => (i === 1 ? [p[0], p[1] + 0.3, p[2] - 0.2] : p),
          ),
          t => 0.085 - 0.045 * Math.abs(t - 0.35),
          { sides: lod ? 3 : 6, seg: lod ? 2 : 7, cap: false },
        );
        sail(k, T, P, C, {
          belly: 1.55,
          n: lod ? 6 : 10,
          m: lod ? (lod > 1 ? 2 : 5) : 8,
          color: cloth,
          stripes,
          emblem: marked && lod < 2,
          ph: seed * 1.7,
        });
        if (lod < 2) {
          k.paint(ROPE);
          k.cable(C, [0.5, dy + 0.7, 4.3], 0.1, 0.02);
          k.cable(TOP, [1.45, 1.15, 1.6], 0.15, 0.018);
          k.cable(TOP, [-1.45, 1.15, 1.6], 0.15, 0.018);
          k.cable(T, [0, 1.9, -5.5], 0.02, 0.025);
        }
      } else {
        const a = [0.2, 3.0, -4.2],
          b = [0.25, 4.5, 4.9],
          m = q2 => a.map((v, i) => lerp(v, b[i], q2));
        k.tube([a, m(0.5), b], 0.07, { sides: lod ? 3 : 6, seg: 3, cap: false });
        k.paint(cloth, { gloss: -0.4, jitter: 0.04 }).tube(
          Array.from({ length: 9 }, (_, i) => {
            const p = m(0.08 + i * 0.105);
            return [p[0] + Math.sin(i * 2.2) * 0.03, p[1] - 0.2 - Math.sin((i / 8) * Math.PI) * 0.12, p[2]];
          }),
          t => 0.1 + 0.13 * Math.sin(Math.PI * clamp(t, 0.04, 0.96)) * (1 + 0.22 * Math.sin(t * 46)),
          { sides: lod ? 4 : 7, seg: lod ? 4 : 18 },
        );
        if (!lod) {
          k.paint(ROPE);
          for (let i = 0; i < 6; i++) {
            const p = m(0.16 + i * 0.14);
            k.torus(0.21, 0.018, { x: p[0], y: p[1] - 0.16, z: p[2], sides: 3, seg: 8 });
          }
          k.cable(TOP, m(0.2), 0.05, 0.02);
          k.cable(TOP, m(0.8), 0.05, 0.02);
          k.cable([0, 1.9, -5.5], [0.3, -0.4, -11], 0.6, 0.03);
        }
        if (lod < 2) {
          k.cloth(shade, 2.5, 3.0, {
            kind: 'taut',
            amp: 0.22,
            rx: -Math.PI / 2,
            y: 2.5,
            z: 2.0,
            seg: lod ? [2, 2] : [5, 6],
            curve: (v, s) => {
              v.z += 0.34 * Math.sin(Math.PI * s);
            },
          });
          k.paint('#8a5f38');
          for (const s of [-1, 1]) for (const z of [0.5, 3.5]) bar(k, [s * 1.2, dy + 0.3, z], [s * 1.25, 2.5, z], 0.03, 4);
        }
      }
      if (lod > 1) return;
      // thwarts, tiller, cargo
      k.paint(mix(WOOD, '#d9b07a', 0.3), { gloss: -0.2 });
      for (const u of lod ? [-3.6] : [-3.6, -1.7, 2.6]) k.box(H.half(u) * 1.9, 0.07, 0.34, { y: H.railY(u) - 0.32, z: -u });
      bar(k, [0, 1.72, 4.95], [0, 1.95, 3.5], 0.035, 4);
      k.box(0.07, 1.7, 0.5, { y: -0.5, z: 5.1, rx: -0.12 });
      if (!lod) {
        k.paint(ROPE, { gloss: -0.3 });
        for (let i = 0; i < 3; i++)
          k.torus(0.24 - i * 0.05, 0.035, { x: -0.4, y: H.deckY(3.2) + 0.06 + i * 0.06, z: -3.2, rx: Math.PI / 2, sides: 4, seg: 10 });
        for (let i = 0; i < 5; i++)
          k.paint(q.pick(['#c89a5a', '#d9c7a0', '#8a5f38', yolk, '#5f8f34']), { jitter: 0.15 }).block(
            q.range(0.34, 0.55),
            q.range(0.3, 0.5),
            q.range(0.34, 0.6),
            { b: 0.1, x: q.range(-0.6, 0.6), y: H.deckY(-0.2) - 0.02, z: q.range(-0.5, 1.3), ry: q() * 3 },
          );
      }
      if (big) {
        k.paint('#a9875a', { gloss: -0.6 }).group({ y: 1.0, z: 1.2 }, () => {
          for (let i = 0; i < (lod ? 3 : 11); i++)
            bar(
              k.paint(i % 2 ? '#7a5636' : '#8f6a44'),
              [((i % 5) - 2) * 0.22, 0.34 + ((i / 5) | 0) * 0.17, -1.5],
              [((i % 5) - 2) * 0.22 + 0.05, 0.34 + ((i / 5) | 0) * 0.17, 1.7],
              0.08,
              4,
              { cap: true },
            );
        });
      }
      k.paint(LAMP, { glow: -9 }).ball(0.1, { x: -0.7, y: 2.15, z: 4.4, seg: 6 }).ball(0.1, { x: -0.34, y: 2.2, z: -0.55, seg: 6 });
      if (state === 'sail') k.lamplight(-0.4, 2.3, -0.2, { r: 3.2, k: 1, both: true });
      k.paint(ink);
      bar(k, [-0.7, 1.4, 4.5], [-0.7, 2.5, 4.5], 0.02, 3);
      k.lamplight(-0.2, 2.3, 3.4, { r: 3.2, k: 0.8, both: true });
      k.paint(LAMP, { glow: -7 }).ball(0.08, { x: TOP[0], y: TOP[1] + 0.1, z: TOP[2], seg: 5 });
      // crew
      const n = lod ? 2 : 1,
        kan = () => KANGA_IDS[q.int(0, KANGA_IDS.length - 1)],
        skin = () => SKIN[q.int(0, 5)],
        a = kan();
      figure(k, {
        lod: n,
        x: 0.5,
        z: 4.0,
        ry: Math.PI - 0.3,
        wear: ['skirt', 'short', 'kofia'],
        top: chalk,
        accent: KANGA_COLORS[a][0],
        print: 'kanga:' + a,
        skin: skin(),
        ...seated(0.45),
        y: H.deckY(-4) + 0.02,
        L: [0.6, 0.5, 0, 0.5],
        R: [1.0, 0.3, 0.3, 0.4],
        skirt: [1.4, 0, 1.3],
      });
      if (state === 'sail') {
        figure(k, {
          lod: n,
          x: -1.42,
          y: 0.72,
          z: 0.9,
          ry: Math.PI / 2,
          wear: ['shorts', 'shins', 'short'],
          top: q.pick(['#e0301f', '#1fb2aa', '#f4efe4']),
          bottom: '#2b3a55',
          skin: skin(),
          ...seated(0.44),
          lean: -0.5,
          L: [1.2, 0.2, 0, 0.4],
          R: [1.3, 0.2, 0, 0.4],
        });
        if (!lod)
          figure(k, {
            lod: n,
            x: 0.15,
            y: H.deckY(3.4) + 0.02,
            z: -3.4,
            ry: Math.PI,
            wear: ['shorts', 'shins', 'vest', 'cap'],
            top: '#e8dcc0',
            accent: yolk,
            bottom: '#7a2b34',
            skin: skin(),
            L: [2.7, 0.3, 0, 0.3],
            R: [0.2, 0.3, 0, 0.3],
          });
      } else if (!lod)
        figure(k, {
          lod: n,
          x: -0.35,
          y: H.deckY(0.8) + 0.02,
          z: -1.5,
          ry: -0.6,
          wear: ['trousers', 'short', 'cap'],
          top: q.pick(['#e08a2a', '#1fb2aa', '#f4efe4']),
          bottom: '#3a4560',
          accent: chalk,
          skin: skin(),
          L: [0.9, 0.5, 0.2, 0.9],
          R: [0.7, 0.4, 0.2, 1],
        });
    });
  const p = prop(
    [
      [draw(0), 70 * size],
      [draw(1), 260 * size],
      [draw(2), 2400],
    ],
    { material: FLOAT() },
  );
  p.dims = { length: 10.8 * size, width: 3.3 * size, height: 12.2 * size, w: 3.3 * size, h: 12.2 * size, d: 10.8 * size };
  p.tint = false;
  return p;
}
/** Ngalawa: a dugout with an outrigger on each side, a patched sail and one fisherman. state: 'sail' or 'moored'. */
export function ngalawa({ seed = 1, state = 'sail' } = {}) {
  const r0 = rng(seed * 17 + 5),
    col = r0.pick(['#1f6f8a', '#c2451e', '#e0a51e', '#2f7d5b', '#8a1f2a', '#efe6d2']),
    S = [
      [-3.2, 0.2, 0.02, 0.66],
      [-2.3, 0.34, -0.18, 0.5],
      [-0.6, 0.4, -0.22, 0.44],
      [1.2, 0.38, -0.2, 0.48],
      [2.5, 0.24, -0.04, 0.62],
      [3.4, 0.03, 0.42, 0.84],
    ],
    T = [0.12, 0.95, -2.7],
    P = [0.16, 5.6, 1.5],
    C = [0.16, 0.9, 2.3],
    TOP = [0, 3.6, -0.8];
  const draw = lod => k => {
    const q = rng(seed * 17 + 6);
    hull(
      k,
      lod > 1 ? [S[0], S[2], S[5]] : S,
      [
        [0.7, mix(WOOD, '#1a0f08', 0.3)],
        [0.92, col],
        [1, chalk],
      ],
      { inner: lod ? null : '#8a6a48', deck: lod ? 0.9 : 0.5, fat: 0.5 },
    );
    foam(k, S, 0.12, 0);
    k.paint('#8f6a44', { gloss: -0.2 });
    for (const s of [1, -1]) {
      if (lod < 2)
        for (const u of [-1.4, 1.1])
          k.tube(
            [
              [0, 0.58, -u],
              [s * 0.9, 0.74, -u],
              [s * 1.7, 0.4, -u],
              [s * 1.95, 0.1, -u],
            ],
            0.035,
            { sides: 4, seg: lod ? 3 : 7, cap: false },
          );
      k.slab(
        [
          [-1.9, -0.05],
          [1.9, -0.05],
          [2.3, 0.12],
          [1.8, 0.1],
          [-1.8, 0.1],
          [-2.1, 0.06],
        ],
        0.1,
        { ry: Math.PI / 2, x: s * 1.92, y: 0.03, z: 0 },
      );
    }
    k.paint('#8a5f38');
    bar(k, [0, 0.1, -0.4], TOP, 0.05, lod ? 3 : 5);
    if (state === 'sail') {
      bar(k, T, P, 0.035, 4);
      sail(k, T, P, C, {
        belly: 0.75,
        n: 7,
        m: lod ? 2 : 6,
        color: '#efe2c2',
        stripes: [null, null, null, seed % 2 ? '#d98a4a' : '#8fb0a8', null, null, seed % 2 ? null : '#d9b08a'],
        ph: seed,
      });
      k.paint(ROPE);
      if (!lod) k.cable(C, [0.2, 0.7, 2.9], 0.05, 0.012);
    } else {
      k.paint('#e9dcbc', { gloss: -0.3 }).tube(
        [
          [0.1, 0.95, -2.4],
          [0.12, 1.05, 0],
          [0.1, 1.15, 2.6],
        ],
        t => 0.06 + 0.07 * Math.sin(Math.PI * t),
        { sides: 5, seg: lod ? 3 : 8 },
      );
    }
    if (lod > 1) return;
    figure(k, {
      lod: lod + 1,
      y: state === 'sail' ? 0.06 : 0.02,
      z: 1.5,
      ry: Math.PI,
      wear: ['shorts', 'shins', 'short', 'cap'],
      top: q.pick(['#e0301f', '#1fb2aa', '#f4efe4', '#e0a51e']),
      bottom: '#3a4560',
      accent: chalk,
      skin: SKIN[q.int(0, 4)],
      ...(state === 'sail'
        ? { ...seated(0.4), L: [1.1, 0.3, 0, 0.5], R: [0.9, 0.4, 0, 0.6] }
        : { L: [1.2, 0.5, 0.3, 0.7], R: [0.9, 0.5, 0.2, 0.8], lean: 0.2 }),
    });
    if (!lod) {
      k.paint('#d9b98a', { gloss: -0.4 }).cyl(0.2, 0.15, 0.26, { y: 0.12, z: 0.3, seg: 8 });
      k.paint('#c9ced6', { gloss: 0.6 });
      for (let i = 0; i < 4; i++)
        k.ball(0.07, { x: ((i % 2) - 0.5) * 0.14, y: 0.38, z: 0.24 + (i >> 1) * 0.12, seg: 5, rows: 3, s: [0.6, 0.5, 1.6] });
      if (state !== 'sail') bar(k.paint('#a9875a'), [0.3, 0.9, 1.2], [0.9, -0.3, 0.5], 0.02, 4);
    }
  };
  const p = prop(
    [
      [draw(0), 45],
      [draw(1), 160],
      [draw(2), 1200],
    ],
    { material: FLOAT() },
  );
  p.dims = { length: 6.7, width: 4.2, height: 5.7, w: 4.2, h: 5.7, d: 6.7 };
  p.tint = false;
  return p;
}
/** Channel buoy with a lamp: marks a race course on the water. color: any. */
export function buoy({ color = red } = {}) {
  const draw = lod => k => {
    k.paint(color, { gloss: 0.4 }).lathe(
      [
        [0.0, -0.4],
        [0.5, -0.3],
        [0.62, 0.05],
        [0.56, 0.3],
        [0.3, 0.42],
        [0.2, 0.9],
        [0.12, 1.5],
      ],
      { seg: lod ? 7 : 14 },
    );
    k.paint(chalk, { gloss: 0.3 }).cyl(0.255, 0.29, 0.3, { y: 0.58, seg: lod ? 7 : 14, open: true });
    k.paint(ink).cyl(0.1, 0.1, 0.1, { y: 1.5, seg: 6 });
    k.paint('#ffd9a0', { glow: -8 }).ball(0.12, { y: 1.68, seg: 6 });
    foam(
      k,
      [
        [-0.6, 0.3, -0.3, 0.2],
        [0, 0.55, -0.3, 0.2],
        [0.6, 0.3, -0.3, 0.2],
      ],
      0.08,
    );
  };
  const p = prop(
    [
      [draw(0), 60],
      [draw(1), 500],
    ],
    { material: FLOAT() },
  );
  p.tint = false;
  return p;
}
