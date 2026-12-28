// How four-legged animals move. Skeletons are drawn as joints in side view (f forward, y up, x right); hooves are planted with inverse kinematics,
// so nothing skates; trunk, neck, head, ears and tail ride on top with their own timing. Everything here runs once, at load, to bake clips.
import { Rig } from './fauna_rig.js';
import { TAU, DEG, clamp, lerp, sat, smooth } from '../../core/math.js';

const sin = p => Math.sin(p * TAU),
  cos = p => Math.cos(p * TAU),
  fr = p => p - Math.floor(p),
  ang = (f, y) => Math.atan2(y, f);
/** smooth keyframes: key(t, [[t0, v0], [t1, v1], ...]) */
export function key(t, K) {
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i],
    b = K[i + 1],
    u = sat((t - a[0]) / (b[0] - a[0]));
  return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u);
}
/** a single soft pulse centred on c in a looping clip */
export const pulse = (p, c, w) => {
  let d = Math.abs(fr(p - c + 0.5) - 0.5) / w;
  return d < 1 ? 0.5 + 0.5 * Math.cos(d * Math.PI) : 0;
};
export { sin as wave, fr as frac };

/** Two-legged animals simply leave out `fore`.
 *  J: { spine, pelvis, chest, neck: [[f,y]..], head, jaw, tail: [[f,y]..], ear: [f,y,x], fore: [scapula, shoulder, elbow, knee, fetlock, toe], hind: [hip, stifle, hock, fetlock, toe], more: [[name, parent, f, y, x]..] } */
export function quadRig(J) {
  const B = [],
    add = (n, p, [f, y, x = 0]) => B.push([n, p, x, y, -f]);
  add('spine', null, J.spine);
  add('pelvis', 'spine', J.pelvis);
  add('chest', 'spine', J.chest);
  J.neck.forEach((q, i) => add('neck' + (i + 1), i ? 'neck' + i : 'chest', q));
  add('head', J.neck.length ? 'neck' + J.neck.length : 'chest', J.head);
  if (J.jaw) add('jaw', 'head', J.jaw);
  if (J.ear) for (const s of [1, -1]) add(s > 0 ? 'earR' : 'earL', 'head', [J.ear[0], J.ear[1], J.ear[2] * s]);
  (J.tail || []).forEach((q, i) => add('tail' + (i + 1), i ? 'tail' + i : 'pelvis', q));
  for (const [s, S] of [
    [1, 'R'],
    [-1, 'L'],
  ]) {
    J.fore?.slice(0, 5).forEach((q, i) => add('f' + S + i, i ? 'f' + S + (i - 1) : 'chest', [q[0], q[1], q[2] * s]));
    J.hind.slice(0, 4).forEach((q, i) => add('h' + S + i, i ? 'h' + S + (i - 1) : 'pelvis', [q[0], q[1], q[2] * s]));
  }
  for (const [n, p, f, y, x] of J.more || []) add(n, p, [f, y, x]);
  const rig = new Rig(B);
  rig.J = J;
  return rig;
}

/** Leg solver. Works in the leg's own plane, tilted sideways to reach feet that land in or out. */
export class Legs {
  constructor(rig, { recip = true, ks = 0.35 } = {}) {
    const J = rig.J;
    this.rig = rig;
    this.recip = recip;
    this.ks = ks;
    this.F = J.fore;
    this.H = J.hind;
    const d = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    this.f = J.fore?.slice(1).map((q, i) => d(J.fore[i], q));
    this.h = J.hind.slice(1).map((q, i) => d(J.hind[i], q));
    this.miss = 0;
  }
  put(P, id, th, al, x, y, z) {
    const a = id * 4,
      b = id * 3,
      sa = Math.sin(al / 2),
      ca = Math.cos(al / 2),
      st = Math.sin(th / 2),
      ct = Math.cos(th / 2);
    P.Q[a] = ca * st;
    P.Q[a + 1] = sa * st;
    P.Q[a + 2] = sa * ct;
    P.Q[a + 3] = ca * ct;
    P.P[b] = x;
    P.P[b + 1] = y;
    P.P[b + 2] = z;
  }
  /** Walk down the chain placing bones: th = absolute rotations, seg = rest segments */
  chain(P, first, O, seg, th, al, side) {
    let [x, y, z] = O;
    const sa = Math.sin(al),
      ca = Math.cos(al);
    for (let i = 0; i < th.length; i++) {
      this.put(P, first + i, th[i], al, x, y, z);
      const s = seg[i],
        c = Math.cos(th[i]),
        n = Math.sin(th[i]),
        f = s[0] * c - s[1] * n,
        v = s[0] * n + s[1] * c,
        lx = s[2] * side;
      x += lx * ca - v * sa;
      y += lx * sa + v * ca;
      z -= f;
    }
    return [x, y, z];
  }
  aim(P, bone, joint, side, toe, dx0) {
    const O = P.point(bone, joint[2] * side, joint[1], -joint[0]),
      dx = toe[2] - O[0],
      dy = toe[1] - O[1],
      al = Math.atan2(dx, -dy) - Math.atan2(dx0, -this.restDy);
    return [O, al, toe[0] + O[2], -Math.sqrt(Math.max(1e-6, dx * dx + dy * dy - dx0 * dx0))];
  }
  two(D, w, a, b, bend) {
    const L = Math.hypot(D[0], D[1]),
      m = clamp(L, Math.abs(a - b) + 1e-3, a + b - 1e-3);
    if (L > m) this.miss = Math.max(this.miss, L - m);
    return w + bend * Math.acos(clamp((a * a + m * m - b * b) / (2 * a * m), -1, 1));
  }
  /** toe: [f, y, x] world, roll: rotation of the pastern from rest, kink: knee fold (radians) */
  fore(P, side, toe, roll = 0, kink = 0) {
    const F = this.F,
      s = this.f,
      first = this.rig.id(side > 0 ? 'fR0' : 'fL0'),
      ci = this.rig.id('chest');
    this.restDy = F[5][1] - F[0][1];
    const [O, al, tf, ty] = this.aim(P, 'chest', F[0], side, toe, (F[5][2] - F[0][2]) * side);
    const pitch = 2 * Math.atan2(P.Q[ci * 4], P.Q[ci * 4 + 3]);
    const lam = Math.atan2(tf, -ty) - Math.atan2(F[5][0] - F[0][0], F[0][1] - F[5][1]),
      t0 = pitch * 0.8 + this.ks * lam;
    const R = (v, t) => {
      const c = Math.cos(t),
        n = Math.sin(t);
      return [v[0] * c - v[1] * n, v[0] * n + v[1] * c];
    };
    const S = R(s[0], t0),
      p = R(s[4], roll),
      T = [tf - p[0] - S[0], ty - p[1] - S[1]],
      w = ang(T[0], T[1]),
      a = Math.hypot(s[1][0], s[1][1]);
    let k = kink,
      c,
      b,
      t1;
    for (let i = 0; i < 12; i++) {
      c = R(s[3], -k);
      b = Math.hypot(s[2][0] + c[0], s[2][1] + c[1]);
      if (a + b - 1e-3 > Math.hypot(T[0], T[1]) || k <= 0) break;
      k *= 0.85;
      if (k < 0.02) k = 0;
    }
    t1 = this.two(T, w, a, b, -1);
    const E = [a * Math.cos(t1), a * Math.sin(t1)],
      t2 = ang(T[0] - E[0], T[1] - E[1]) - ang(s[2][0] + c[0], s[2][1] + c[1]),
      h = t1 - ang(s[1][0], s[1][1]);
    return this.chain(P, first, O, s, [t0, h, t2, t2 - k, roll], al, side);
  }
  /** Rest on the wrist: knee = [f, y, x] of the carpus, the cannon folded back along the ground. */
  kneel(P, side, knee) {
    const F = this.F,
      s = this.f,
      first = this.rig.id(side > 0 ? 'fR0' : 'fL0');
    this.restDy = F[3][1] - F[0][1];
    const [O, al, tf, ty] = this.aim(P, 'chest', F[0], side, knee, (F[3][2] - F[0][2]) * side);
    const lam = Math.atan2(tf, -ty) - Math.atan2(F[3][0] - F[0][0], F[0][1] - F[3][1]),
      t0 = this.ks * lam,
      c = Math.cos(t0),
      n = Math.sin(t0),
      T = [tf - (s[0][0] * c - s[0][1] * n), ty - (s[0][0] * n + s[0][1] * c)],
      a = Math.hypot(s[1][0], s[1][1]),
      b = Math.hypot(s[2][0], s[2][1]),
      t1 = this.two(T, ang(T[0], T[1]), a, b, -1),
      t2 = ang(T[0] - a * Math.cos(t1), T[1] - a * Math.sin(t1)) - ang(s[2][0], s[2][1]);
    return this.chain(P, first, O, s, [t0, t1 - ang(s[1][0], s[1][1]), t2, -88 * DEG, -100 * DEG], al, side);
  }
  hind(P, side, toe, roll = 0, kink = 0) {
    const H = this.H,
      s = this.h,
      first = this.rig.id(side > 0 ? 'hR0' : 'hL0');
    this.restDy = H[4][1] - H[0][1];
    const [O, al, tf, ty] = this.aim(P, 'pelvis', H[0], side, toe, (H[4][2] - H[0][2]) * side);
    const R = (v, t) => {
      const c = Math.cos(t),
        n = Math.sin(t);
      return [v[0] * c - v[1] * n, v[0] * n + v[1] * c];
    };
    const p = R(s[3], roll),
      T = [tf - p[0], ty - p[1]],
      w = ang(T[0], T[1]);
    if (this.recip) {
      const c = R(s[2], -kink),
        W = [s[0][0] + c[0], s[0][1] + c[1]],
        a = Math.hypot(W[0], W[1]),
        b = Math.hypot(s[1][0], s[1][1]),
        t1 = this.two(T, w, a, b, 1),
        t = t1 - ang(W[0], W[1]),
        E = [a * Math.cos(t1), a * Math.sin(t1)],
        u = ang(T[0] - E[0], T[1] - E[1]) - ang(s[1][0], s[1][1]);
      return this.chain(P, first, O, s, [t, u, t - kink, roll], al, side);
    }
    let k = kink,
      c,
      b;
    const a = Math.hypot(s[0][0], s[0][1]);
    for (let i = 0; i < 12; i++) {
      c = R(s[2], k);
      b = Math.hypot(s[1][0] + c[0], s[1][1] + c[1]);
      if (a + b - 1e-3 > Math.hypot(T[0], T[1]) || k <= 0) break;
      k *= 0.85;
    }
    const t1 = this.two(T, w, a, b, 1),
      E = [a * Math.cos(t1), a * Math.sin(t1)],
      t2 = ang(T[0] - E[0], T[1] - E[1]) - ang(s[1][0] + c[0], s[1][1] + c[1]);
    return this.chain(P, first, O, s, [t1 - ang(s[0][0], s[0][1]), t2, t2 + k, roll], al, side);
  }
}

/** Footfall orders, as the moment each hoof lands (share of the stride): hind left, hind right, fore left, fore right. */
export const FALLS = {
  walk: [0, 0.5, 0.25, 0.75],
  amble: [0, 0.5, 0.19, 0.69],
  pace: [0, 0.5, 0.1, 0.6],
  trot: [0, 0.5, 0.5, 0],
  canter: [0, 0.3, 0.3, 0.62],
  gallop: [0, 0.1, 0.36, 0.49],
  rotary: [0, 0.1, 0.52, 0.42],
  bound: [0, 0.03, 0.4, 0.43],
  pronk: [0, 0.02, 0.03, 0.01],
};

/** One foot through the stride. p: phase since it landed. Returns [forward offset, height, pastern roll, fold 0..1]. pv: rest vector from fetlock to toe. */
function step(p, g, duty, lift, pv, hind) {
  const S = g.S,
    reach = (S * duty) / 2,
    r0 = (g.roll0 ?? 4) * DEG,
    r1 = (g.roll1 ?? -46) * DEG,
    rb = (g.rollB ?? -112) * DEG;
  const at = (f, r) => {
    const c = Math.cos(r),
      n = Math.sin(r);
    return [f - (pv[0] * c - pv[1] * n), -(pv[0] * n + pv[1] * c)];
  };
  if (p < duty) {
    const t = p / duty;
    return [
      reach * (1 - 2 * t),
      0,
      key(t, [
        [0, r0],
        [0.12, 0],
        [0.45, (g.sink ?? 7) * DEG],
        [0.72, 0],
        [1, r1],
      ]),
      0,
      true,
    ];
  }
  const s = (p - duty) / (1 - duty),
    A = at(-reach, r1),
    B = at(reach, r0),
    m = -S * (1 - duty) * (g.drag ?? 0.32),
    a = s * s,
    b = a * s,
    h = [2 * b - 3 * a + 1, b - 2 * a + s, 3 * a - 2 * b, b - a];
  const roll = key(s, [
    [0, r1],
    [0.24, rb],
    [0.55, rb * 0.62],
    [0.88, -6 * DEG],
    [1, r0],
  ]);
  const pk = hind ? 0.36 : 0.4,
    al = (pk / (1 - pk)) * 1.7,
    bump = Math.pow(s / pk, al) * Math.pow((1 - s) / (1 - pk), 1.7);
  const f = A[0] * h[0] + m * h[1] + B[0] * h[2] + m * h[3],
    y = A[1] * h[0] + B[1] * h[2] + lift * bump,
    c = Math.cos(roll),
    n = Math.sin(roll);
  return [f + pv[0] * c - pv[1] * n, y + pv[0] * n + pv[1] * c, roll, Math.pow(Math.sin(Math.PI * Math.pow(s, 0.86)), 1.4), false];
}

/** Make a clip function for a gait. g: { falls, S stride metres, dh dv duty hind/fore, lift: [fore, hind], fold: [fore, hind] degrees, shift: [fore, hind], bob, pitch: [deg, phase], flex: [deg, phase], roll, yaw, sway, narrow, neck: [[base, amp, phase, freq]..], head: [...], tail } */
export function gait(legs, g, extra) {
  const J = legs.rig.J,
    F = J.fore,
    H = J.hind,
    falls = Array.isArray(g.falls) ? g.falls : FALLS[g.falls],
    pvF = F && [F[5][0] - F[4][0], F[5][1] - F[4][1]],
    pvH = [H[4][0] - H[3][0], H[4][1] - H[3][1]],
    osc = (a, p) => (a ? ((a[0] || 0) + (a[1] || 0) * cos((p - (a[2] || 0)) * (a[3] || 1))) * DEG : 0);
  return (p, P, c) => {
    const pt = osc(g.pitch && [0, ...g.pitch], p),
      fx = osc(g.flex && [g.flex[2] || 0, g.flex[0], g.flex[1]], p),
      y = (g.y || 0) + (g.bob ? g.bob[0] * cos((p - g.bob[1]) * (g.bob[2] || 1)) : 0) + (g.air ? g.air(p) : 0),
      rl = osc(g.roll && [0, ...g.roll], p),
      yw = osc(g.yaw && [0, ...g.yaw], p),
      sw = g.sway ? g.sway[0] * cos(p - g.sway[1]) : 0;
    P.off('spine', sw, y, 0)
      .rot('spine', pt, 0, rl * 0.5)
      .rot('pelvis', fx, yw, rl * 0.5)
      .rot('chest', -fx * 0.7, -yw * 0.8, -rl * 0.7);
    J.neck.forEach((_, i) => {
      const n = g.neck?.[i];
      P.rot('neck' + (i + 1), osc(n, p) - (i ? 0 : pt * 0.6 - fx * 0.5), 0, 0);
    });
    P.rot('head', osc(g.head, p), 0, 0);
    const T = g.tail || {};
    (J.tail || []).forEach((_, i) =>
      P.rot('tail' + (i + 1), ((T.up?.[i] || 0) + (T.bob || 0) * cos(p * (T.f || 1) - 0.12 * i)) * DEG, (T.sway || 0) * sin(p - 0.16 * i) * DEG),
    );
    const E = g.ear || [0, 0];
    for (const s of ['R', 'L']) P.rot('ear' + s, E[0] * DEG, (s === 'R' ? 1 : -1) * E[1] * DEG);
    extra?.(p, P, c);
    P.fk();
    const mid = g.shift || [0, 0],
      nar = g.narrow || [1, 1],
      fly = g.air ? g.air(p) : 0;
    for (const [i, side] of [
      [0, -1],
      [1, 1],
    ]) {
      const a = step(fr(p - falls[i]), g, g.dh, (g.lift || [0.1, 0.1])[1], pvH, true);
      legs.hind(
        P,
        side,
        [H[4][0] + mid[1] + a[0], Math.max(0, a[1]) + (a[4] ? 0 : fly), H[4][2] * nar[1] * side],
        a[2],
        a[3] * (g.fold?.[1] || 0) * DEG,
      );
      if (!F) continue;
      const b = step(fr(p - falls[i + 2]), g, g.df, (g.lift || [0.1, 0.1])[0], pvF, false);
      legs.fore(
        P,
        side,
        [F[5][0] + mid[0] + b[0], Math.max(0, b[1]) + (b[4] ? 0 : fly), F[5][2] * nar[0] * side],
        b[2],
        b[3] * (g.fold?.[0] ?? 60) * DEG,
      );
    }
  };
}

/** Standing still with all four feet planted. feet: optional [f, x] offsets for hindL, hindR, foreL, foreR. up: lifted heel per foot (resting leg). */
export function stand(legs, P, feet = [], rolls = []) {
  const F = legs.F,
    H = legs.H;
  P.fk();
  [-1, 1].forEach((s, i) => {
    const h = feet[i] || [0, 0],
      f = feet[i + 2] || [0, 0];
    legs.hind(P, s, [H[4][0] + h[0], h[2] || 0, H[4][2] * s + h[1] * s], (rolls[i] || 0) * DEG);
    if (F) legs.fore(P, s, [F[5][0] + f[0], f[2] || 0, F[5][2] * s + f[1] * s], (rolls[i + 2] || 0) * DEG);
  });
}

/** Find how far to bend so that a point on a bone reaches height y. fn(k) poses the animal with bend k in 0..1. */
export function reach(P, fn, bone, pt, y) {
  let a = 0,
    b = 1.6;
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    P.reset();
    fn(m, P);
    P.fk();
    P.point(bone, pt[2] || 0, pt[1], -pt[0])[1] > y ? (a = m) : (b = m);
  }
  return (a + b) / 2;
}
export { clamp, lerp, smooth, DEG, TAU };

/** Shared standing behaviours. cfg (degrees unless noted): neckDown [n1, n2, ..] bend that takes the muzzle to the grass, headDown absolute head tilt when grazing,
 *  muzzle [f, y] in the modelling pose, up [n1, n2, ..] neck lift when alert, split metres between front feet when grazing, drop metres the chest sinks. */
export function standing(rig, legs, cfg) {
  const J = rig.J,
    nn = J.neck.length,
    neck = (P, b, k, yaw = 0) => {
      let s = 0;
      for (let i = 0; i < nn; i++) {
        const a = (b[i] || 0) * k;
        s += a;
        P.rot('neck' + (i + 1), a * DEG, yaw / (nn + 1), 0);
      }
      return s;
    };
  const tails = (J.tail || []).length,
    ears = (P, r, l, pr = 0, pl = 0) => {
      P.rot('earR', pr * DEG, r * DEG, 0);
      P.rot('earL', pl * DEG, l * DEG, 0);
    };
  const swish = (p, P, n = 3, amp = 1, base = 0) => {
    const e = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * sin(p * 2 + 0.1), 2);
    for (let i = 0; i < tails; i++) P.rot('tail' + (i + 1), base * DEG * (i ? 0.4 : 1), amp * e * (10 + 7 * i) * DEG * sin(p * n * 4 - i * 0.13));
  };
  const split = cfg.split ?? 0.14,
    drop = cfg.drop ?? 0.02,
    rest = cfg.rest ?? 1;
  const down = (k, P, yaw = 0, nod = 0) => {
    P.off('spine', 0, -drop * Math.min(1, k), 0).rot('spine', -(cfg.lean ?? 1.5) * DEG * Math.min(1, k));
    const s = neck(P, cfg.neckDown, k, yaw);
    P.rot('head', ((cfg.headDown ?? -26) * Math.min(1, k) - s + nod) * DEG, yaw / (nn + 1));
  };
  const P0 = new (class {})(); // measured once below
  let kDown = 1;
  const measure = P => {
    if (P0.done) return;
    P0.done = 1;
    kDown = reach(P, down, 'head', cfg.muzzle, cfg.mouthAt ?? 0.03);
    P.reset();
  };
  rig.clip('graze', { frames: 120, seconds: 13 }, (p, P) => {
    measure(P);
    const up = key(p, [
        [0, 0],
        [0.7, 0],
        [0.75, 1],
        [0.9, 1],
        [0.96, 0],
        [1, 0],
      ]),
      k = kDown * (1 - up * 0.93),
      bite = (1 - up) * (Math.pow(0.5 + 0.5 * sin(p * 13), 3) * 5 - 2),
      yaw = ((1 - up) * 14 * sin(p * 2) + up * 26 * sin(p * 3 + 0.2)) * DEG;
    down(k, P, yaw, bite);
    if (up > 0.5) P.rot('jaw', -3 * DEG * Math.pow(0.5 + 0.5 * sin(p * 16), 2));
    ears(P, 14 * pulse(p, 0.2, 0.02) + 20 * pulse(p, 0.55, 0.02) - up * 12, -18 * pulse(p, 0.36, 0.02) - 15 * pulse(p, 0.62, 0.015) + up * 12);
    swish(p, P, 4);
    stand(legs, P, [
      [0.02, 0],
      [-0.05, 0],
      [-split * 0.5, 0],
      [split * 0.5, 0],
    ]);
  });
  rig.clip('idle', { frames: 96, seconds: 11 }, (p, P) => {
    const a = cfg.idleNeck || cfg.neckDown.map(v => v * 0.16),
      yaw = (12 * sin(p) + 7 * sin(p * 2 + 0.3)) * DEG;
    P.off('spine', 0.008 * sin(p), -0.004 * rest + 0.003 * sin(p * 4), 0).rot('pelvis', 0, 0, 1.6 * DEG * rest);
    const s = neck(P, a, 1 + 0.12 * sin(p * 2 + 0.4), yaw);
    P.rot('head', (-s * 0.55 + 2 * sin(p * 3)) * DEG, yaw * 0.3, 2 * DEG * sin(p + 0.2));
    ears(P, 22 * pulse(p, 0.13, 0.02) + 26 * pulse(p, 0.66, 0.018), -20 * pulse(p, 0.3, 0.02) - 26 * pulse(p, 0.69, 0.018), 0, 0);
    swish(p, P, 3, 1.1);
    stand(
      legs,
      P,
      [
        [0.05 * rest, 0, 0.012 * rest],
        [-0.04, 0],
        [0.03, 0],
        [-0.03, 0],
      ],
      [-26 * rest, 0, 0, 0],
    );
  });
  // not a movement but a dial: phase 0 looks hard left, .5 ahead, 1 hard right. The herd turns it to follow the car.
  rig.clip('look', { frames: 24, seconds: 1, loop: false }, (p, P) => {
    const yaw = (0.5 - p) * (cfg.turn ?? 200) * DEG,
      n = nn + 1.2,
      u = cfg.up || [8, 4];
    for (let i = 0; i < nn; i++) P.rot('neck' + (i + 1), (u[i] || 0) * DEG, (yaw / n) * (cfg.turnShare?.[i] ?? 1), 0);
    P.rot('head', ((cfg.headUp ?? 0) - u.reduce((a, b) => a + b, 0) * 0.75) * DEG, (yaw / n) * 1.2, 0);
    P.rot('chest', 0, yaw * 0.05);
    ears(P, -16, 16, -6, -6);
    for (let i = 0; i < tails; i++) P.rot('tail' + (i + 1), (cfg.tailUp ?? -4) * DEG);
    stand(legs, P, [
      [-0.02, 0],
      [0.03, 0],
      [0.02, 0],
      [-0.02, 0],
    ]);
  });
}
