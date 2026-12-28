// Palms and their kind: ringed trunks, feather fronds with split drooping leaflets, fan leaves, banana paddles.
import { Grow, V, toRng, NZ, lin, mix, mul, ramp, curve, skylight, finish, floraMaterial, lerp, sat, smooth, clamp, TAU } from './flora_core.js';

/** One feather frond from `at`. az heading, lift radians above level at the root, bow radians it bends over by the tip, n leaflets a side, leaf length of the longest, hang 0..1 how much they droop.
 *  L 0: real split leaflets. L 1: saw-edged ribbon. L 2: bare ribbon. tone(t along, k 0 root..1 leaflet tip, i) paints. */
export function frond(
  m,
  at,
  {
    az,
    lift,
    len,
    bow,
    n = 16,
    leaf = 0.8,
    hang = 0.6,
    tone,
    flex = 0.1,
    sway = 0.5,
    L = 0,
    r,
    vee = 0.1,
    back = 0.45,
    width = 0.05,
    rib,
    twist = 0,
    bald = 0.06,
    slim = 0.74,
  },
) {
  const N = [7, 5, 3][L],
    P = [at.clone()],
    T = [],
    side = V(-Math.sin(az), 0, Math.cos(az));
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      e = lift - bow * Math.pow(t, 1.2),
      a = az + twist * t;
    T.push(V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)));
    if (i < N) P.push(P[i].clone().addScaledVector(T[i], len / N));
  }
  const pos = t => {
      const f = clamp(t, 0, 1) * N,
        i = Math.min(N - 1, f | 0);
      return P[i].clone().lerp(P[i + 1], f - i);
    },
    tan = t => {
      const f = clamp(t, 0, 1) * N,
        i = Math.min(N - 1, f | 0);
      return T[i]
        .clone()
        .lerp(T[i + 1], f - i)
        .normalize();
    };
  const prof = t => Math.pow(Math.sin(Math.PI * (t * 0.84 + 0.1)), 0.7),
    fx = t => flex + sway * Math.pow(t, 1.7),
    wob = r ? r.range(-0.12, 0.12) : 0;
  if (L === 2) {
    for (const s of [1, -1]) {
      let last = null;
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          U = V().crossVectors(side, T[i]),
          nn = V()
            .copy(U)
            .multiplyScalar(0.7)
            .addScaledVector(side, s * 0.6)
            .normalize(),
          w = leaf * prof(t) * 0.82,
          a = m.v(P[i], nn, tone(t, 0.2, i), fx(t));
        if (i === N) {
          s > 0 ? m.tri(last[0], last[1], a) : m.tri(last[0], a, last[1]);
          break;
        }
        const b = m.v(
          P[i]
            .clone()
            .addScaledVector(side, s * w)
            .addScaledVector(T[i], w * 0.4)
            .add(V(0, -w * hang, 0)),
          nn,
          tone(t, 0.9, i),
          fx(t) + 0.05,
        );
        if (last) s > 0 ? m.quad(last[0], last[1], b, a) : m.quad(last[0], a, b, last[1]);
        last = [a, b];
      }
    }
    return;
  }
  if (!L || rib) {
    const c = i => (rib ? rib(i / N) : tone(i / N, 0, 0));
    let last = null;
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        U = V().crossVectors(side, T[i]).normalize(),
        w = width * (1 - t * 0.8),
        a = m.v(P[i].clone().addScaledVector(side, w).addScaledVector(U, 0.015), U, c(i), fx(t)),
        b = m.v(P[i].clone().addScaledVector(side, -w).addScaledVector(U, 0.015), U, c(i), fx(t));
      if (last) m.quad(last[0], a, b, last[1]);
      last = [a, b];
    }
  }
  const K = L ? Math.max(5, Math.round(n * 0.5)) : n;
  for (const s of [1, -1])
    for (let i = 0; i < K; i++) {
      const t = bald + ((1 - bald) * (i + 0.5)) / K,
        h = (((1 - bald) * 0.5) / K) * (L ? 1.4 : slim),
        p = pos(t),
        tt = tan(t),
        U = V().crossVectors(side, tt).normalize(),
        jit = r ? r.range(-1, 1) : 0,
        l = leaf * prof(t) * (1 + jit * 0.1) * (L ? 1.12 : 1),
        fw = back + t * 0.5 + jit * 0.06,
        d = V()
          .copy(side)
          .multiplyScalar(s)
          .addScaledVector(tt, fw)
          .addScaledVector(U, vee + wob * s)
          .normalize();
      const A = pos(t - h),
        B = pos(t + h),
        mid = p
          .clone()
          .addScaledVector(d, l * 0.52)
          .add(V(0, -hang * 0.16 * l, 0))
          .addScaledVector(tt, l * 0.05),
        tip = p
          .clone()
          .addScaledVector(d, l * (1 - hang * 0.22))
          .add(V(0, -hang * l * 0.82, 0));
      const n0 = U.clone()
          .multiplyScalar(0.85)
          .addScaledVector(side, s * 0.4)
          .normalize(),
        n1 = U.clone()
          .multiplyScalar(0.45)
          .addScaledVector(side, s * 0.85)
          .normalize(),
        f = fx(t);
      const a = m.v(A, n0, tone(t, 0.1, i), f),
        b = m.v(B, n0, tone(t, 0.1, i), f);
      if (L) {
        const e = m.v(tip, n1, tone(t, 0.9, i), f + 0.06);
        s > 0 ? m.tri(a, e, b) : m.tri(a, b, e);
        continue;
      }
      const c = m.v(mid, n1, tone(t, 0.55, i), f + 0.04),
        e = m.v(tip, n1, tone(t, 1, i), f + 0.1);
      s > 0 ? (m.tri(a, c, b), m.tri(a, e, c)) : (m.tri(a, b, c), m.tri(a, c, e));
    }
}
const rings = (a, b, c) => {
  const t = ramp(a, b, c);
  return (u, v, p, n) => t(0.45 + (Math.round(u * 100) % 2 ? 0.1 : -0.1) + n.y * 0.1 + NZ.n3(p.x * 3, p.y * 2.3, p.z * 3) * 0.3);
};
const wash = (c, sky, dark, gain = 1.15, g = 1) => {
  const k = Math.pow(sat(sky * gain), 1.1);
  return [c[0] * lerp(dark[0], 1, k) * g, c[1] * lerp(dark[1], 1, k) * g, c[2] * lerp(dark[2], 1, k) * g];
};

/** Coconut palm, leaning out from its root and turning up to the light. Four characters by seed. */
export function coconutPalm(seed = 0, { height } = {}) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    H = height ?? [9.4, 12.4, 7.2, 10.8][k] * r.range(0.96, 1.04),
    lean = [3.3, 1.7, 4.3, 0.8][k],
    la = r.range(0, TAU),
    dir = V(Math.cos(la), 0, Math.sin(la)),
    side = V(-dir.z, 0, dir.x),
    kink = r.range(-0.35, 0.35);
  const P = curve(
      [
        V(0, -0.5, 0),
        V()
          .copy(dir)
          .multiplyScalar(lean * 0.15)
          .setY(0.6),
        V()
          .copy(dir)
          .multiplyScalar(lean * 0.62)
          .addScaledVector(side, kink)
          .setY(H * 0.38),
        V()
          .copy(dir)
          .multiplyScalar(lean * 0.93)
          .addScaledVector(side, kink * 0.8)
          .setY(H * 0.75),
        V().copy(dir).multiplyScalar(lean).setY(H),
      ],
      18,
    ),
    top = P.at(-1),
    N = [21, 23, 19, 22][k],
    bark = rings('#5d5147', '#978775', '#c8b9a2');
  const leaf = ramp('#2a4420', '#4a6a2a', '#7a8f3a', '#b3a64c'),
    dry = ramp('#6b4a26', '#a97c3f', '#d3ab62'),
    rib = lin('#b7a54a'),
    sway = y => 0.16 * Math.pow(sat(y / H), 2);
  const mesh = L => {
    const m = new Grow((x, y) => sway(y)),
      q = toRng(700 + k);
    m.set({ tint: 0.3 });
    const T = L === 2 ? [P[0], P[7], P[18]] : L ? [P[0], P[2], P[6], P[10], P[14], P[18]] : P;
    m.limb(T, t => (lerp(0.17, 0.115, t) + 0.2 * Math.exp(-t * 13)) * (L ? 1 : Math.round(t * 18) % 2 ? 1.07 : 0.97) * (L === 2 ? 1.25 : 1), {
      sides: [7, 5, 3][L],
      color: bark,
      cap: 0.05,
    });
    m.set({ leaf: 1, tint: 0.55, gloss: 0.12, flut: 0.05 });
    const F = L === 2 ? 10 : L ? 18 : N;
    for (let i = 0; i < F; i++) {
      const q0 = (i + 0.5) / F,
        old = q0 > 0.9 && L < 2,
        az = i * 2.39996 + q.range(-0.2, 0.2),
        t = NZ.n2(i * 3.1, k) * 0.25;
      frond(m, top.clone().add(V(Math.cos(az) * 0.08, 0.1 - q0 * 0.22, Math.sin(az) * 0.08)), {
        az,
        lift: lerp(1.32, -0.35, Math.pow(q0, 0.8)) + q.range(-0.08, 0.08) - (L > 1 ? 0.12 : 0),
        len: lerp(3.3, 4.7, Math.sin(Math.PI * sat(q0 * 0.9 + 0.1))) * (H / 10) ** 0.25 * q.range(0.92, 1.06),
        bow: old ? 0.9 : lerp(0.75, 1.55, q0) * q.range(0.88, 1.1) + (L > 1 ? 0.3 : 0),
        n: 18,
        leaf: 1.02,
        hang: lerp(0.4, 0.95, q0),
        twist: q.range(-0.25, 0.25),
        L,
        r: q,
        bald: 0.1,
        tone: (u, e, j) => (old ? dry(0.25 + e * 0.5 + t) : leaf(0.2 + e * 0.3 + (1 - q0) * 0.14 + u * 0.12 + t + NZ.n2(j * 1.7, i) * 0.12)),
        rib: L ? null : u => (old ? dry(0.6) : mix(rib, leaf(0.5), u * 0.5)),
        flex: 0.02,
        sway: 0.5,
      });
    }
    if (L < 2) {
      m.set({ gloss: 0.3, tint: 0.2 });
      const nut = ['#7f8f35', '#c9862c', '#8a9a3c', '#6f4a2a'].map(lin);
      for (let i = 0; i < (L ? 2 : 7); i++) {
        const a = i * 2.4 + la,
          d = 0.24 + (i % 2) * 0.08;
        m.ball(
          top.clone().add(V(Math.cos(a) * d, -0.18 - (i % 3) * 0.13, Math.sin(a) * d)),
          L ? 0.26 : 0.145,
          n => mul(nut[(i * 3 + k) % 4], 0.75 + n.y * 0.35),
          { s: [1, 1.2, 1] },
        );
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(
    lods,
    (c, sky, p, n, lf) =>
      lf > 0.2 ? wash(c, sky, [0.36, 0.44, 0.42], 1.25) : wash(c, sky, [0.46, 0.42, 0.48], 1.35, 0.6 + 0.4 * smooth(-0.1, 1, p.y)),
    { leafy: 0.4 },
  );
  return finish('coconutPalm', lods, [70, 190, 1300], { trunk: 0.32, crown: top });
}

/** Royal palm for city streets: pale column, green shaft, tidy plume. */
export function cityPalm(seed = 0) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    H = [8.2, 9.4, 7, 10.4][k] * r.range(0.97, 1.03),
    la = r.range(0, TAU),
    top = V(Math.cos(la) * 0.15, H, Math.sin(la) * 0.15),
    P = curve([V(0, -0.3, 0), V(0, H * 0.5, 0), top], 9),
    bark = rings('#5f5a5c', '#928b8a', '#c2bab4'),
    leaf = ramp('#1f4526', '#3f6f33', '#78943f', '#aeb150');
  const mesh = L => {
    const m = new Grow((x, y) => 0.1 * Math.pow(sat(y / H), 2)),
      q = toRng(300 + k);
    m.set({ tint: 0.2 });
    m.limb(
      L === 2 ? [P[0], P[9]] : L ? [P[0], P[2], P[5], P[9]] : P,
      t => (0.2 + 0.055 * Math.sin(t * Math.PI * 0.95) + 0.13 * Math.exp(-t * 16)) * lerp(1, 0.82, t),
      { sides: [9, 5, 3][L], color: bark },
    );
    m.set({ tint: 0.2, gloss: 0.35 });
    const g = ramp('#4c6b30', '#86a24a');
    m.limb([top.clone().add(V(0, -0.05, 0)), top.clone().add(V(0, 0.5, 0)), top.clone().add(V(0, 1.15, 0))], t => lerp(0.215, 0.1, t * t), {
      sides: [8, 5, 3][L],
      color: (u, v, p, n) => g(0.3 + u * 0.5 + n.y * 0.2),
    });
    const c0 = top.clone().add(V(0, 1.08, 0));
    m.set({ leaf: 1, tint: 0.4, gloss: 0.12, flut: 0.045 });
    const F = L === 2 ? 9 : L ? 14 : 16;
    for (let i = 0; i < F; i++) {
      const q0 = (i + 0.5) / F,
        az = i * 2.39996 + q.range(-0.12, 0.12),
        t = NZ.n2(i * 3.1, k + 5) * 0.2;
      frond(m, c0.clone().add(V(0, -q0 * 0.2, 0)), {
        az,
        lift: lerp(1.38, 0.3, q0),
        len: lerp(2.7, 3.3, q0) * q.range(0.95, 1.05),
        bow: lerp(0.8, 1.75, q0),
        n: 16,
        leaf: 0.78,
        hang: lerp(0.35, 0.75, q0),
        vee: 0.25,
        L,
        r: q,
        tone: (u, e, j) => leaf(0.2 + e * 0.3 + (1 - q0) * 0.15 + t + NZ.n2(j * 1.7, i) * 0.12),
        rib: L ? null : () => g(0.7),
        flex: 0.02,
        sway: 0.38,
      });
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(
    lods,
    (c, sky, p, n, lf) =>
      lf > 0.2 ? wash(c, sky, [0.34, 0.42, 0.46], 1.25) : wash(c, sky, [0.5, 0.46, 0.54], 1.35, 0.62 + 0.38 * smooth(-0.1, 0.9, p.y)),
    { leafy: 0.4 },
  );
  return finish('cityPalm', lods, [70, 190, 1200], { trunk: 0.34, crown: c0of(top) });
}
const c0of = t => t.clone().add(V(0, 1.08, 0));

/** One stiff fan leaf: stalk plus pleated blades that part at the tips. */
function fan(m, at, dir, { stalk = 0.7, R = 0.8, n = 8, open = 2.1, tone, flex = 0.04, L = 0, r }) {
  const S = V().crossVectors(V(0, 1, 0), dir);
  if (S.lengthSq() < 0.01) S.set(1, 0, 0);
  S.normalize();
  const U = V().crossVectors(dir, S).normalize(),
    c = at
      .clone()
      .addScaledVector(dir, stalk)
      .add(V(0, -0.06 * stalk, 0));
  if (!L) {
    const w = 0.028,
      a = m.v(at.clone().addScaledVector(S, w), U, tone(0, 0), 0),
      b = m.v(at.clone().addScaledVector(S, -w), U, tone(0, 0), 0),
      e = m.v(c.clone().addScaledVector(S, w), U, tone(0.2, 0), flex),
      f = m.v(c.clone().addScaledVector(S, -w), U, tone(0.2, 0), flex);
    m.quad(a, e, f, b);
  }
  const N = L ? 4 : n,
    o = m.v(c, U, tone(0.15, 0), flex);
  let last = null;
  for (let i = 0; i < N; i++) {
    const mid = ((i + 0.5) / N - 0.5) * open,
      h = (open / N) * 0.52,
      l = R * (1 - (0.22 * Math.abs(mid)) / (open / 2)) * (r ? r.range(0.9, 1.08) : 1),
      at2 = (a, k, dy) =>
        c
          .clone()
          .addScaledVector(dir, Math.cos(a) * l * k)
          .addScaledVector(S, Math.sin(a) * l * k)
          .addScaledVector(U, dy),
      nn = s =>
        U.clone()
          .addScaledVector(S, Math.sin(mid) * 0.4 + s * 0.5)
          .addScaledVector(dir, Math.cos(mid) * 0.15)
          .normalize();
    const a = m.v(at2(mid - h, 0.62, 0.03), nn(-1), tone(0.6, i), flex + 0.02),
      b = m.v(at2(mid + h, 0.62, 0.03), nn(1), tone(0.6, i), flex + 0.02),
      t = m.v(at2(mid, 1, -0.12 * R).add(V(0, -0.14 * R, 0)), nn(0), tone(1, i), flex + 0.07);
    m.tri(o, b, a);
    m.tri(a, b, t);
  }
}
/** Doum palm: the palm that forks. */
export function doumPalm(seed = 0) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    H = [8.4, 6.6, 9.6, 7.6][k] * r.range(0.96, 1.04),
    a0 = r.range(0, TAU),
    limbs = [],
    heads = [];
  const bark = rings('#3f3630', '#6d6156', '#998b7b');
  const fork = (p, d, l, rad, lvl) => {
    const e = p.clone().addScaledVector(d, l),
      c = p
        .clone()
        .lerp(e, 0.5)
        .add(V(d.x * -0.12 * l, 0.05 * l, d.z * -0.12 * l));
    limbs.push({ P: curve([p, c, e], 4), rad, lvl });
    if (lvl >= [2, 1, 2, 2][k] || (lvl === 1 && k !== 0 && r() < 0.3)) {
      heads.push({ p: e, d });
      return;
    }
    const a = lvl ? r.range(0, TAU) : a0,
      w = r.range(0.42, 0.62) / (1 + lvl * 0.25);
    for (const s of [0, Math.PI]) {
      const q = d.clone().add(V(Math.cos(a + s) * w, 0, Math.sin(a + s) * w));
      q.y = Math.max(q.y, 0.7);
      fork(e, q.normalize(), l * r.range(0.55, 0.78), rad * 0.86, lvl + 1);
    }
  };
  fork(V(0, -0.3, 0), V(r.range(-0.08, 0.08), 1, r.range(-0.08, 0.08)).normalize(), H * [0.42, 0.5, 0.38, 0.46][k], 0.23, 0);
  const leaf = ramp('#3d5130', '#6c7f4c', '#9ba56a', '#c9c188'),
    dry = ramp('#6a4e2c', '#a8824c'),
    hy = Math.max(...heads.map(h => h.p.y));
  const mesh = L => {
    const m = new Grow((x, y) => 0.1 * Math.pow(sat(y / hy), 2)),
      q = toRng(90 + k);
    m.set({ tint: 0.3 });
    for (const l of limbs)
      m.limb(
        L ? [l.P[0], l.P[4]] : l.P,
        t => l.rad * lerp(1, 0.84, t) * (1 + (l.lvl ? 0 : 0.5 * Math.exp(-t * 9))) * (L ? 1 : Math.round(t * 4) % 2 ? 1.05 : 0.98),
        { sides: [7, 4, 3][L], color: bark, cap: L > 1 ? -1 : 0.06 },
      );
    m.set({ leaf: 1, tint: 0.5, gloss: 0.1, flut: 0.03 });
    const F = Math.round([17, 11, 0][L] * (heads.length > 3 ? 0.85 : 1));
    for (const [hi, h] of heads.entries()) {
      if (L === 2) {
        const N = Math.min(11, Math.floor((118 - limbs.length * 6) / heads.length / 2));
        for (let i = 0; i < N; i++) {
          const q0 = (i + 0.5) / N,
            az = i * 2.39996 + hi,
            e = lerp(1.3, -0.7, q0),
            d = V(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)),
            s = V(-Math.sin(az), 0, Math.cos(az));
          m.leafy(
            h.p.clone().addScaledVector(d, 0.1),
            d,
            s,
            1.5,
            0.95,
            leaf(0.2),
            q0 > 0.86 ? dry(0.6) : leaf(0.62),
            V(d.x * 0.5, 0.8, d.z * 0.5).normalize(),
            0.05,
            0.16,
            0.62,
          );
        }
        continue;
      }
      for (let i = 0; i < F; i++) {
        const q0 = (i + 0.5) / F,
          az = i * 2.39996 + hi,
          e = lerp(1.35, -0.75, Math.pow(q0, 0.85)),
          old = q0 > 0.86,
          d = V(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)),
          t = NZ.n2(i * 2.7, hi) * 0.22;
        fan(m, h.p.clone().add(V(0, 0.05, 0)), d, {
          stalk: q.range(0.55, 0.8),
          R: q.range(0.72, 0.9) * (L ? 1.15 : 1),
          n: 7,
          L,
          r: q,
          tone: (u, j) => (old ? dry(0.2 + u * 0.6) : leaf(0.12 + u * 0.42 + (1 - q0) * 0.2 + t)),
          flex: 0.03,
        });
      }
      if (!L) {
        m.set({ gloss: 0.3 });
        for (let i = 0; i < 4; i++) {
          const a = i * 2.1 + hi;
          m.ball(h.p.clone().add(V(Math.cos(a) * 0.3, -0.24 - (i % 2) * 0.16, Math.sin(a) * 0.3)), 0.085, mul(lin('#b5652a'), 0.8 + (i % 2) * 0.3));
        }
        m.set({ leaf: 1, tint: 0.5, gloss: 0.1, flut: 0.03 });
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(
    lods,
    (c, sky, p, n, lf) =>
      lf > 0.2 ? wash(c, sky, [0.36, 0.42, 0.42], 1.3) : wash(c, sky, [0.44, 0.4, 0.46], 1.35, 0.6 + 0.4 * smooth(-0.1, 1, p.y)),
    { leafy: 0.4 },
  );
  return finish('doumPalm', lods, [70, 190, 1100], { trunk: 0.34 });
}

/** Banana plant: a clump of stems, great paddles torn by the wind, one hand of fruit. */
export function bananaPlant(seed = 0) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    stems = [],
    n = [2, 3, 1, 3][k];
  for (let i = 0; i < n; i++) {
    const a = r.range(0, TAU),
      d = i ? r.range(0.45, 0.8) : 0;
    stems.push({ x: Math.cos(a + i * 2.1) * d, z: Math.sin(a + i * 2.1) * d, h: [2.7, 2.2, 3, 2.4][k] * (i ? r.range(0.45, 0.8) : 1), a });
  }
  const leaf = ramp('#24551f', '#4d8a2a', '#8fb53a', '#d3cd62'),
    stem = ramp('#4c5a24', '#8d9a48', '#c4ba70'),
    dry = ramp('#5f4526', '#a37c44');
  const mesh = L => {
    const m = new Grow(),
      q = toRng(40 + k);
    for (const [si, s] of stems.entries()) {
      const top = V(s.x + Math.cos(s.a) * 0.12 * s.h, s.h, s.z + Math.sin(s.a) * 0.12 * s.h),
        rad = 0.06 + s.h * 0.045;
      m.set({ tint: 0.2, gloss: 0.15 });
      m.limb(
        L === 2 ? [V(s.x, -0.1, s.z), top] : curve([V(s.x, -0.1, s.z), V(s.x, s.h * 0.5, s.z), top], L ? 2 : 5),
        t => rad * lerp(1.15, 0.55, t),
        {
          sides: [7, 4, 3][L],
          color: (u, v, p) =>
            mix(stem(0.35 + u * 0.35 + NZ.n3(p.x * 5, p.y * 1.5, p.z * 5) * 0.4), dry(0.4), sat(0.5 - u * 1.3 + NZ.n2(p.y * 3, v * 5) * 0.5)),
          flex: t => 0.06 * t * t,
        },
      );
      m.set({ leaf: 1, tint: 0.4, gloss: 0.3, flut: 0.05 });
      const F = L === 2 ? (si ? 3 : 5) : si ? 6 : 8;
      for (let i = 0; i < F; i++) {
        const q0 = (i + 0.3) / F,
          az = s.a + i * 2.39996,
          len = s.h * 0.78 * lerp(0.8, 1.05, Math.sin(q0 * 3)),
          lift = lerp(1.35, 0.2, q0),
          bow = lerp(0.7, 1.9, q0),
          W = len * [0.17, 0.17, 0.25][L],
          old = !si && i === F - 1;
        paddle(m, top, {
          az,
          lift,
          bow,
          len,
          W,
          L,
          r: q,
          tone: (u, e, j) => (old ? dry(0.3 + e * 0.5) : leaf(0.3 + u * 0.15 + (1 - q0) * 0.16 + (j % 2 ? 0.05 : -0.05) + e * 0.1)),
          rib: old ? dry(0.7) : lin('#c9cf78'),
        });
      }
      if (!si && L < 2) {
        m.set({ tint: 0.1, gloss: 0.3 });
        const a = s.a + 2,
          b = top.clone(),
          c = b.clone().add(V(Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45)),
          e = c.clone().add(V(Math.cos(a) * 0.15, -0.95, Math.sin(a) * 0.15));
        m.limb(curve([b, c, e], L ? 2 : 5), 0.032, { sides: 4, color: () => stem(0.4) });
        const g = lin('#a5b83a'),
          y = lin('#e6c84a');
        if (!L)
          for (let h = 0; h < 4; h++)
            for (let j = 0; j < 6; j++) {
              const an = (j / 6) * TAU + h * 0.5,
                o = c.clone().lerp(e, 0.16 + h * 0.17),
                d = V(Math.cos(an), 0.55, Math.sin(an)).normalize();
              m.leafy(
                o,
                d,
                V(-Math.sin(an), 0, Math.cos(an)),
                0.26 - h * 0.02,
                0.085,
                mix(g, y, h / 5),
                mix(g, y, 0.3),
                V(Math.cos(an), 0.4, Math.sin(an)).normalize(),
                0.02,
              );
            }
        m.ball(e.clone().add(V(0, -0.08, 0)), 0.09, n => mul(lin('#7a2450'), 0.8 + n.y * 0.3), { s: [1, 1.7, 1] });
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p, n, lf) => wash(c, sky, [0.34, 0.46, 0.4], 1.25, 0.72 + 0.28 * smooth(0, 0.8, p.y)), { leafy: 0.5 });
  return finish('bananaPlant', lods, [55, 140, 500], { trunk: 0.25 });
}
/** A broad paddle leaf with a pale rib and wind-torn edges. */
export function paddle(m, at, { az, lift, bow, len, W, L = 0, r, tone, rib, flex = 0.06, sway = 0.3, fold = 0.35, tear = 1 }) {
  const N = [8, 4, 2][L],
    P = [at.clone()],
    T = [],
    side = V(-Math.sin(az), 0, Math.cos(az));
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      e = lift - bow * Math.pow(t, 1.35);
    T.push(V(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)));
    if (i < N) P.push(P[i].clone().addScaledVector(T[i], len / N));
  }
  const w = t => W * Math.pow(Math.sin(Math.PI * clamp(((t - 0.1) / 0.9) * 0.93 + 0.05, 0, 1)), 0.55) * (t < 0.1 ? 0.12 : 1),
    fx = t => flex + sway * t * t,
    U = i => V().crossVectors(side, T[i]).normalize();
  for (const s of [1, -1])
    for (let i = 0; i < N; i++) {
      const t0 = i / N,
        t1 = (i + 1) / N,
        u0 = U(i),
        u1 = U(i + 1),
        n0 = u0
          .clone()
          .addScaledVector(side, s * 0.35)
          .normalize(),
        n1 = u1
          .clone()
          .addScaledVector(side, s * 0.35)
          .normalize(),
        g = L || !tear ? 0 : r.range(0.02, 0.16) * tear * (i > 1 ? 1 : 0),
        sag = r ? r.range(-0.12, 0.1) * tear : 0;
      const e = (i0, t, u, k) =>
        P[i0]
          .clone()
          .addScaledVector(side, s * w(t))
          .addScaledVector(u, w(t) * (fold + sag))
          .addScaledVector(T[i0], k);
      const a = m.v(P[i], n0, i ? tone(t0, 0.1, i) : rib, fx(t0)),
        b = m.v(P[i + 1], n1, tone(t1, 0.1, i), fx(t1)),
        c = m.v(e(i, t0, u0, (g * len) / N), n0, tone(t0, 1, i), fx(t0) + 0.03),
        d = m.v(e(i + 1, t1, u1, ((-g * len) / N) * 0.6), n1, tone(t1, 1, i), fx(t1) + 0.03);
      s > 0 ? m.quad(a, c, d, b) : m.quad(a, b, d, c);
    }
  if (L === 2) return;
  let last = null;
  for (let i = 0; i <= N; i++) {
    const u = U(i),
      q = 0.012 + (0.022 * (1 - i / N) * len) / 2,
      a = m.v(P[i].clone().addScaledVector(side, q).addScaledVector(u, 0.006), u, rib, fx(i / N)),
      b = m.v(P[i].clone().addScaledVector(side, -q).addScaledVector(u, 0.006), u, rib, fx(i / N));
    if (last) m.quad(last[0], a, b, last[1]);
    last = [a, b];
  }
}
