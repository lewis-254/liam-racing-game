// Birds of the air, drawn from one plan: a lofted body, a wing sheet with separate finger feathers, a tail, a bill. Lengths are in half wingspans (tip at 1);
// `scale` turns them into metres. Clips: flap, glide, hover, perch (feet at the origin), peck.
import * as THREE from 'three';
import { Sculpt } from './fauna_sculpt.js';
import { Rig } from './fauna_rig.js';
import { key, pulse, wave, DEG, lerp, smooth, clamp } from './fauna_gait.js';

const _c = new THREE.Color(),
  TAU = Math.PI * 2,
  mixc = (c, hex, k) => c.lerp(_c.set(hex), clamp(k, 0, 1));
const beat = p => {
  p -= Math.floor(p);
  return p < 0.56 ? Math.cos((Math.PI * p) / 0.56) : -Math.cos((Math.PI * (p - 0.56)) / 0.44);
};
const rise = p => {
  p -= Math.floor(p);
  if (p < 0.56) return 0;
  const s = Math.sin((Math.PI * (p - 0.56)) / 0.44);
  return s * s;
};
/** quick looks this way and that, held in between */
const glance = (p, list) => {
  const n = list.length,
    x = (p - Math.floor(p)) * n,
    i = Math.floor(x),
    f = x - i;
  return lerp(list[i], list[(i + 1) % n], smooth(0.86, 1, f));
};

function flier(o) {
  const L = o.L,
    R = o.R,
    hd = o.head,
    nk = o.neck ?? hd * 0.92,
    hy = o.headY ?? R * 0.12,
    leg = o.leg ?? R * 1.1,
    W = o.wing,
    x0 = 0.05;
  const P0 = {
    neck: [L * 0.24, hy * 0.4],
    head: [L * 0.36, hy],
    tail: [-L * 0.44, R * 0.12],
    sh: [L * 0.16, R * 0.42, Math.max(0.03, R * 0.55)],
    el: [W.el?.[0] ?? 0.14, R * 0.42, 0.34],
    wr: [W.wr?.[0] ?? 0.13, R * 0.42, 0.6],
    leg: [-L * 0.04, -R * 0.55, R * 0.38],
  };
  return {
    height: 1,
    lods: 3,
    scale: o.scale,
    flier: true,
    reach: o.reach || [14, 48, 1500],
    look: { marking: 'none', fuzz: 0.55, rough: o.rough ?? 0.82, key: 'bird' + (o.rough ?? ''), ...o.look },
    habits: { beat: o.beat, speed: o.speed, sail: o.sail ?? 0.6, mode: o.mode },
    variants: o.variants,
    rig() {
      const B = [
        ['spine', null, 0, 0, 0],
        ['neck1', 'spine', 0, P0.neck[1], -P0.neck[0]],
        ['head', 'neck1', 0, P0.head[1], -P0.head[0]],
        ['tail1', 'spine', 0, P0.tail[1], -P0.tail[0]],
      ];
      for (const [S, s] of [
        ['R', 1],
        ['L', -1],
      ])
        B.push(
          ['w' + S + 0, 'spine', P0.sh[2] * s, P0.sh[1], -P0.sh[0]],
          ['w' + S + 1, 'w' + S + 0, P0.el[2] * s, P0.el[1], -P0.el[0]],
          ['w' + S + 2, 'w' + S + 1, P0.wr[2] * s, P0.wr[1], -P0.wr[0]],
          ['fo' + S, 'spine', P0.sh[2] * s, P0.sh[1], -P0.sh[0]],
          ['lg' + S, 'spine', P0.leg[2] * s, P0.leg[1], -P0.leg[0]],
        );
      return new Rig(B);
    },
    sculpt(rig, lod) {
      const S = new Sculpt(rig, lod, (v, c) => {
          v.L = L;
          v.R = R;
          c.set('#888');
          o.paint(v, c);
          if (v.part !== 'eye' && v.part !== 'wing' && v.part !== 'prim') c.multiplyScalar(1 - 0.32 * smooth(0.3, -0.9, v.ny));
        }),
        n = lod === 0,
        far = lod === 2,
        T = (f, y, r, w = 1) => [f * L, y + r, y - r, r * w];
      S.scale = L;
      S.loft(
        'body',
        'x',
        [
          T(-0.5, R * 0.1, R * 0.16),
          T(-0.4, R * 0.06, R * 0.46),
          T(-0.2, 0, R * 0.9, 1.02),
          T(0, -R * 0.04, R, 1.04),
          T(0.15, 0, R * 0.86, 1.06),
          T(0.27, hy * 0.55, nk, 1.05),
          T(0.35, hy, hd, 0.95),
          T(0.42, hy, hd * 0.9, 0.9),
          T(0.48, hy - hd * 0.1, hd * 0.5, 0.85),
          T(0.5, hy - hd * 0.12, hd * 0.25, 0.9),
        ],
        { bones: ['tail1', 'spine', 'neck1', 'head'], soft: [0.05 * L, 0.05 * L, 0.07 * L, 0.05 * L], cap: 0.02, scale: L },
      );
      S.skin('body', { rows: far ? [0, 2, 4, 6, 9] : n ? 18 : 8, ring: far ? 4 : n ? 11 : 6, cap: !far });
      const b0 = [L * 0.47, hy - hd * 0.12, 0],
        bl = o.bill[0];
      S.tube(
        'bill',
        o.bill[1] === 'curve'
          ? [b0, [b0[0] + bl * 0.4, b0[1] + bl * 0.02, 0], [b0[0] + bl * 0.78, b0[1] - bl * 0.1, 0], [b0[0] + bl, b0[1] - bl * 0.3, 0]]
          : o.bill[1] === 'hook'
            ? [b0, [b0[0] + bl * 0.62, b0[1] + bl * 0.05, 0], [b0[0] + bl * 0.95, b0[1] - bl * 0.1, 0], [b0[0] + bl * 0.96, b0[1] - bl * 0.42, 0]]
            : [b0, [b0[0] + bl * 0.6, b0[1], 0], [b0[0] + bl, b0[1] - bl * 0.06, 0]],
        t => (o.bill[2] ?? hd * 0.42) * lerp(1, 0.22, Math.pow(t, 1.3)),
        { bones: 'head', sides: n ? 6 : 3, seg: far ? 1 : n ? 6 : 2, squash: 0.7, gloss: 0.3 },
      );
      if (n) S.ball('eye', [L * 0.395, hy + hd * 0.22, hd * 0.78], hd * (o.eye ?? 0.2), { bones: 'head', seg: 6, rows: 4, mirror: true, gloss: 1 });
      if (o.extra && !far) o.extra(S, { L, R, hd, hy, n });
      // tail: u across, v along; `cut` bends the end into a fork (+) or a wedge (-)
      const tl = o.tail;
      S.sheet(
        'tail',
        far ? 2 : n ? 6 : 4,
        far ? 1 : 3,
        (u, v) => {
          const a = (u - 0.5) * 2,
            w = lerp(tl.w0 ?? R * 0.32, tl.w, Math.pow(v, tl.p ?? 0.8)),
            end = tl.l * (1 + (tl.cut || 0) * Math.abs(a) ** (tl.q ?? 1.4));
          return [
            -L * 0.43 - end * v,
            R * 0.16 - 0.1 * tl.l * v * v - Math.abs(a) * w * 0.1 + (n ? 0.006 * (((u * 6 + 0.5) | 0) % 2) * v : 0),
            a * w,
          ];
        },
        { bones: 'tail1', thick: 0.002 },
      );
      const lead = v => key(v, W.lead),
        trail = v => key(v, W.trail) - (n && !W.smooth && ((v * 13 + 0.5) | 0) % 2 ? 0.012 : 0),
        x1 = W.x1,
        Y = P0.sh[1];
      S.sheet(
        'wing',
        far ? 1 : n ? 5 : 2,
        far ? 3 : n ? 13 : 6,
        (u, v) => {
          const a = lead(v),
            b = trail(v);
          return [lerp(a, b, u), Y + (W.camber ?? 0.035) * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - v * 0.6), lerp(x0, x1, v)];
        },
        { bones: ['w#0', 'w#1', 'w#2'], mirror: true, thick: 0.003, soft: 0.3 },
      );
      const F = W.fingers;
      if (F && !far)
        for (let k = 0; k < F.n; k++) {
          const q = k / (F.n - 1),
            a = lerp(F.a[0], F.a[1], q) * DEG,
            l = lerp(F.l[0], F.l[1], q),
            f0 = lerp(F.f[0], F.f[1], q),
            xs = lerp(F.x[0], F.x[1], q);
          S.sheet(
            'prim',
            1,
            n ? 4 : 1,
            (u, v) => {
              const w = F.w * (n ? Math.sin(Math.PI * Math.min(0.96, 0.3 + v * 0.66)) : 1 - 0.6 * v),
                e = (u - 0.5) * 2 * w,
                b = a + v * 0.1;
              return [
                f0 - Math.sin(b) * l * v + Math.cos(b) * e,
                Y + 0.002 - 0.0025 * k + (F.up ?? 0.05) * v * v * (1 - q * 0.5),
                xs + Math.cos(b) * l * v + Math.sin(b) * e,
              ];
            },
            { bones: 'w#2', mirror: true, thick: 0.0015 },
          );
        }
      // folded wing and legs, for sitting still
      const fl = o.fold ?? { to: -L * 0.5 - o.tail.l * 0.55, r: R * 0.6 };
      S.tube(
        'fold',
        [
          [L * 0.2, R * 0.28, R * 0.74],
          [L * 0.02, R * 0.26, R * 0.93],
          [-L * 0.26, R * 0.18, R * 0.62],
          [fl.to, R * 0.02, R * 0.16],
        ],
        t => fl.r * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.012 + 0.3 * Math.sqrt(t) + t * 0.675)), 0.8),
        { bones: 'fo#', sides: far ? 3 : n ? 8 : 4, seg: far ? 2 : n ? 9 : 4, squash: 0.42, mirror: true },
      );
      const lp = P0.leg,
        foot = lp[1] - leg;
      S.tube(
        'leg',
        [
          [lp[0], lp[1] + R * 0.2, lp[2]],
          [lp[0] - R * 0.1, lp[1] - leg * 0.4, lp[2]],
          [lp[0] + R * 0.04, foot + R * 0.05, lp[2]],
        ],
        t => lerp(R * 0.16, R * 0.045, smooth(0, 0.5, t)),
        { bones: 'lg#', sides: n ? 5 : 3, seg: far ? 1 : 3, mirror: true, thin: 0.4 },
      );
      if (n)
        for (const a of [-0.45, 0, 0.45, 3.1])
          S.tube(
            'leg',
            [
              [lp[0] + R * 0.04, foot + R * 0.05, lp[2]],
              [lp[0] + R * 0.04 + Math.cos(a) * R * 0.42, foot + R * 0.01, lp[2] + Math.sin(a) * R * 0.42],
            ],
            R * 0.035,
            { bones: 'lg#', sides: 3, seg: 1, mirror: true },
          );
      return S;
    },
    clips(rig) {
      const g = { up: 6, elbow: 0, hand: 0, sweep: 0, twist: 0, ...o.glide },
        f = { amp: 42, base: 8, bend: 0.35, tip: 0.5, fold: 24, twist: 10, bob: 0.05, ...o.flap },
        stand = o.perch ?? 34,
        foot = -(P0.leg[1] - leg);
      const show = (P, open, legs = 0) => {
        for (const S of ['R', 'L']) {
          for (let i = 0; i < 3; i++) P.size('w' + S + i, open ? 1 : 1e-4);
          P.size('fo' + S, open ? 1e-4 : 1).size('lg' + S, legs || !open ? 1 : 1e-4);
        }
      };
      const wing = (P, a, b, c, y0 = 0, y1 = 0, y2 = 0, t0 = 0, t1 = 0, t2 = 0) => {
        for (const [S, s] of [
          ['R', 1],
          ['L', -1],
        ])
          P.rot('w' + S + 0, t0 * DEG, -s * y0 * DEG, s * a * DEG)
            .rot('w' + S + 1, t1 * DEG, -s * y1 * DEG, s * b * DEG)
            .rot('w' + S + 2, t2 * DEG, -s * y2 * DEG, s * c * DEG);
      };
      rig.clip('flap', { frames: 24, seconds: 1 / o.beat }, (p, P) => {
        show(P, 1);
        const b = beat(p),
          u = rise(p - 0.04);
        P.off('spine', 0, -f.bob * Math.cos(TAU * (p - 0.1)), 0)
          .rot('spine', 2 * Math.cos(TAU * (p - 0.15)) * DEG)
          .rot('head', -2 * Math.cos(TAU * (p - 0.15)) * DEG)
          .rot('tail1', (3 + 4 * Math.cos(TAU * (p - 0.3))) * DEG);
        wing(
          P,
          f.base + f.amp * b,
          f.amp * f.bend * beat(p - 0.1) + 3,
          f.amp * f.tip * beat(p - 0.19) + 2,
          g.sweep + 5 * Math.sin(TAU * p),
          -u * f.fold * 0.8 + g.elbow,
          u * f.fold * 1.25 + g.hand,
          -f.twist * 0.4 * Math.sin(TAU * p),
          -f.twist * 0.4 * Math.sin(TAU * (p - 0.06)) + u * 6,
          -f.twist * 0.7 * Math.sin(TAU * (p - 0.1)) + u * 14,
        );
        P.fk();
      });
      rig.clip('glide', { frames: 64, seconds: 7 }, (p, P) => {
        show(P, 1);
        const a = wave(p * 2) * 1.6 + wave(p * 5 + 0.2) * 0.7,
          d = wave(p * 3 + 0.4);
        P.rot('spine', 0.8 * wave(p * 2 + 0.1) * DEG, 0, 1.4 * d * DEG)
          .rot('head', -4 * DEG, 9 * wave(p + 0.2) * DEG)
          .rot('tail1', (2 + 2 * wave(p * 3)) * DEG, 0, (o.tail.steer ?? 8) * wave(p * 2 + 0.3) * DEG);
        wing(P, g.up + a, (g.mid ?? 0) + a * 0.5, (g.tips ?? 4) + a * 0.9 + 1.2 * wave(p * 9), g.sweep, g.elbow, g.hand, g.twist, 0, 0);
        P.fk();
      });
      if (o.hover)
        rig.clip('hover', { frames: 12, seconds: 1 / o.beat }, (p, P) => {
          show(P, 1);
          const s = Math.sin(TAU * p),
            c = Math.cos(TAU * p);
          P.off('spine', 0, 0.01 * c, 0)
            .rot('spine', 52 * DEG)
            .rot('neck1', -20 * DEG)
            .rot('head', -26 * DEG)
            .rot('tail1', (-16 + 4 * wave(p)) * DEG);
          for (const [S, k] of [
            ['R', 1],
            ['L', -1],
          ])
            P.rot('w' + S + 0, -52 * DEG + 30 * c * DEG, k * 58 * s * DEG, k * 8 * DEG)
              .rot('w' + S + 1, 0, k * 6 * s * DEG, k * 4 * DEG)
              .rot('w' + S + 2, 14 * c * DEG, k * 12 * Math.sin(TAU * (p - 0.1)) * DEG, 0);
          P.fk();
        });
      const sit = (P, pitch, look, nod, y = 0) => {
        show(P, 0);
        P.off('spine', 0, foot * 0.92 + y, 0)
          .rot('spine', pitch * DEG)
          .rot('neck1', (-pitch * 0.35 + nod * 0.5) * DEG, look * 0.4 * DEG)
          .rot('head', (-pitch * 0.6 + nod) * DEG, look * DEG, look * 0.12 * DEG)
          .rot('tail1', -pitch * 0.25 * DEG);
        for (const S of ['R', 'L']) P.rot('lg' + S, -pitch * DEG);
      };
      rig.clip('perch', { frames: 128, seconds: o.calm ?? 9 }, (p, P) => {
        sit(
          P,
          stand + 1.2 * wave(p * 3),
          glance(p, [0, 48, 30, -20, -62, -35, 10, 66]) * (o.turn ?? 1),
          glance(p + 0.06, [0, -10, 4, 0, 12, -6, 2, 0]) + pulse(p, 0.4, 0.03) * 24,
        );
        P.rot('tail1', (-stand * 0.25 + 14 * pulse(p, 0.22, 0.012) + 12 * pulse(p, 0.7, 0.012)) * DEG);
        P.fk();
      });
      rig.clip('peck', { frames: 64, seconds: 3.4 }, (p, P) => {
        const d = key(p, [
            [0, 0],
            [0.1, 1],
            [0.16, 0.7],
            [0.2, 1],
            [0.26, 0.75],
            [0.3, 1],
            [0.42, 0],
            [1, 0],
          ]),
          look = (1 - d) * glance(p, [0, 0, 0, 50, -40, 30, 0, 0]);
        sit(P, lerp(stand * 0.6, -34, d), look, -26 * d);
        P.fk();
      });
      rig.clips.idle = rig.clips.perch;
      rig.clips.fly = rig.clips.flap;
    },
  };
}

const under = v => v.face < 0;
export const FLIERS = {
  // broad planks with seven deep fingers, pale lining, bare dark neck in a cream ruff
  vulture: flier({
    scale: 1.12,
    L: 0.62,
    R: 0.095,
    head: 0.036,
    neck: 0.034,
    headY: 0.012,
    bill: [0.055, 'hook'],
    beat: 2.1,
    speed: 11,
    sail: 0.96,
    mode: 'soar',
    leg: 0.13,
    perch: 58,
    calm: 14,
    turn: 0.7,
    tail: { l: 0.17, w: 0.13, cut: -0.1 },
    glide: { up: 8, tips: 7, mid: 1 },
    flap: { amp: 36, fold: 20 },
    wing: {
      x1: 0.8,
      lead: [
        [0, 0.15],
        [0.25, 0.185],
        [0.5, 0.19],
        [0.78, 0.15],
        [1, 0.07],
      ],
      trail: [
        [0, -0.17],
        [0.3, -0.2],
        [0.6, -0.17],
        [0.85, -0.13],
        [1, -0.08],
      ],
      fingers: { n: 7, a: [4, 64], l: [0.3, 0.23], f: [0.07, -0.1], x: [0.72, 0.58], w: 0.024, up: 0.07 },
    },
    variants: r => {
      const k = r.range(0.82, 1.12);
      return { col: [k, k * 0.98, k * 0.94] };
    },
    paint(v, c) {
      const { part, t, u } = v;
      if (part === 'body') {
        c.set('#5c4630');
        mixc(c, '#8a6f4e', smooth(0.1, -0.7, v.ny) * 0.7);
        if (t > 0.6) mixc(c, '#dccba8', smooth(0.6, 0.64, t));
        if (t > 0.7) mixc(c, '#3a302c', smooth(0.7, 0.73, t));
      } else if (part === 'wing') {
        under(v) ? c.set('#c2ab86').lerp(_c.set('#2b221c'), smooth(0.36, 0.46, u)) : c.set('#6d5439').lerp(_c.set('#2a211b'), smooth(0.5, 0.62, u));
        if (t > 0.8) mixc(c, '#241c17', smooth(0.8, 0.95, t));
      } else if (part === 'prim') c.set('#201915');
      else if (part === 'tail') c.set('#2a211b');
      else if (part === 'fold') c.set('#6d5439').lerp(_c.set('#2a211b'), smooth(0.45, 0.75, t));
      else if (part === 'bill') c.set('#2b2726');
      else if (part === 'leg') c.set('#3d3835');
      else if (part === 'eye') c.set('#140f0c');
    },
  }),
  // bent wings and a forked tail that never stops steering
  kite: flier({
    scale: 0.74,
    L: 0.58,
    R: 0.088,
    head: 0.052,
    headY: 0.012,
    bill: [0.05, 'hook'],
    beat: 2.9,
    speed: 9.5,
    sail: 0.82,
    mode: 'soar',
    perch: 52,
    tail: { l: 0.3, w: 0.125, w0: 0.05, cut: 0.26, q: 1.6, steer: 22 },
    glide: { up: 7, mid: -4, tips: -5, sweep: -2 },
    flap: { amp: 40 },
    wing: {
      x1: 0.84,
      lead: [
        [0, 0.12],
        [0.3, 0.17],
        [0.5, 0.185],
        [0.75, 0.1],
        [1, -0.04],
      ],
      trail: [
        [0, -0.14],
        [0.35, -0.14],
        [0.6, -0.11],
        [0.85, -0.14],
        [1, -0.13],
      ],
      fingers: { n: 5, a: [22, 66], l: [0.2, 0.16], f: [-0.03, -0.11], x: [0.8, 0.66], w: 0.02, up: 0.03 },
    },
    variants: r => {
      const k = r.range(0.9, 1.12);
      return { col: [k, k, k] };
    },
    paint(v, c) {
      const { part, t, u } = v;
      if (part === 'body') {
        c.set('#6f492c');
        mixc(c, '#a8703c', smooth(0.2, -0.6, v.ny) * 0.6);
        if (t > 0.68) mixc(c, '#9a8468', smooth(0.68, 0.76, t));
      } else if (part === 'wing') {
        if (under(v)) {
          c.set('#7d5232');
          mixc(c, '#3a2b22', smooth(0.5, 0.66, u));
          mixc(c, '#bba48a', smooth(0.55, 0.62, t) * smooth(0.8, 0.74, t) * smooth(0.3, 0.5, u));
        } else {
          c.set('#5e412c');
          mixc(c, '#9b7a55', smooth(0.18, 0.34, u) * smooth(0.62, 0.46, u) * smooth(0.75, 0.5, t));
          mixc(c, '#33261f', smooth(0.6, 0.75, u));
        }
        if (t > 0.8) mixc(c, '#1f1815', smooth(0.8, 0.92, t));
      } else if (part === 'prim') c.set('#1c1613');
      else if (part === 'tail') c.set('#8a5c36').lerp(_c.set('#5b3d27'), 0.5 * smooth(0.2, 0.9, t));
      else if (part === 'fold') c.set('#664630').lerp(_c.set('#2a201a'), smooth(0.4, 0.8, t));
      else if (part === 'bill') c.set('#efbf35').lerp(_c.set('#4a3a2a'), smooth(0.7, 1, t));
      else if (part === 'leg') c.set('#e2ad34');
      else if (part === 'eye') c.set('#2a1a10');
    },
  }),
  // the bone-eater of the high cliffs: long pointed wings, diamond tail, rust-washed belly, black mask and beard
  lammergeier: flier({
    scale: 1.36,
    L: 0.6,
    R: 0.085,
    head: 0.042,
    headY: 0.01,
    bill: [0.045, 'hook'],
    beat: 1.7,
    speed: 15,
    sail: 0.97,
    mode: 'soar',
    perch: 50,
    calm: 13,
    tail: { l: 0.36, w: 0.085, w0: 0.05, cut: -0.55, p: 0.55, q: 1.1 },
    glide: { up: 3, mid: -2, tips: -4, sweep: 0 },
    flap: { amp: 34, fold: 18 },
    wing: {
      x1: 0.88,
      lead: [
        [0, 0.1],
        [0.3, 0.135],
        [0.52, 0.15],
        [0.74, 0.09],
        [1, -0.06],
      ],
      trail: [
        [0, -0.12],
        [0.3, -0.12],
        [0.55, -0.11],
        [0.8, -0.13],
        [1, -0.13],
      ],
      fingers: { n: 6, a: [24, 66], l: [0.17, 0.15], f: [-0.05, -0.12], x: [0.84, 0.66], w: 0.019, up: 0.035 },
    },
    extra(S, { L, R, hd, hy }) {
      S.tube(
        'beard',
        [
          [L * 0.47, hy - hd * 0.3, 0],
          [L * 0.49, hy - hd * 1.35, 0],
        ],
        [hd * 0.2, hd * 0.04],
        { bones: 'head', sides: 4, seg: 1 },
      );
    },
    paint(v, c) {
      const { part, t, u } = v;
      if (part === 'body') {
        c.set('#3b3a3d');
        mixc(c, '#cf8a45', smooth(0.25, -0.25, v.ny));
        if (t > 0.56) mixc(c, '#e0a660', smooth(0.56, 0.66, t));
        if (t > 0.72) {
          mixc(c, '#efe0c2', smooth(0.72, 0.8, t));
          mixc(c, '#17130f', smooth(0.82, 0.85, t) * smooth(0.34, 0.16, Math.abs(v.ny - 0.22 + (t - 0.85) * 2.4)));
        }
      } else if (part === 'wing') {
        under(v)
          ? c.set('#4b4440').lerp(_c.set('#6a625c'), smooth(0.4, 0.6, u) * 0.7)
          : c.set('#3c3d42').lerp(_c.set('#5b5c61'), 0.55 * smooth(0.3, 0.5, u) * smooth(0.7, 0.5, u));
        if (t > 0.8) mixc(c, '#26252a', smooth(0.8, 0.95, t));
      } else if (part === 'prim' || part === 'tail') c.set('#2b2a2e');
      else if (part === 'fold') c.set('#3c3d42').lerp(_c.set('#232226'), smooth(0.4, 0.8, t));
      else if (part === 'beard') c.set('#15110e');
      else if (part === 'bill') c.set('#4a4642');
      else if (part === 'leg') c.set('#d99a55');
      else if (part === 'eye') c.set('#e8d79a');
    },
  }),
  // superb starling: glossy blue-green, white bar, orange waistcoat
  starling: flier({
    scale: 0.175,
    L: 0.98,
    R: 0.17,
    head: 0.11,
    headY: 0.035,
    bill: [0.12, 'cone', 0.032],
    eye: 0.2,
    beat: 8.5,
    speed: 11,
    sail: 0.22,
    mode: 'stream',
    perch: 30,
    calm: 6,
    rough: 0.42,
    leg: 0.2,
    tail: { l: 0.3, w: 0.12, cut: -0.08 },
    glide: { up: 6, tips: 2, sweep: 4 },
    flap: { amp: 50, base: 10, fold: 36, bob: 0.07 },
    wing: {
      x1: 1,
      smooth: true,
      lead: [
        [0, 0.2],
        [0.3, 0.25],
        [0.5, 0.22],
        [0.75, 0.08],
        [1, -0.16],
      ],
      trail: [
        [0, -0.22],
        [0.3, -0.2],
        [0.6, -0.2],
        [0.85, -0.23],
        [1, -0.22],
      ],
    },
    paint(v, c) {
      const { part, t, u, f, ny, L } = v;
      if (part === 'body') {
        c.set('#14708c');
        mixc(c, '#1c4d8f', smooth(0.2, 0.8, t));
        mixc(c, '#c4591f', smooth(-0.05, -0.35, ny) * smooth(0.62, 0.56, t));
        mixc(c, '#f5f1e6', smooth(-0.05, -0.3, ny) * smooth(0.55, 0.57, t) * smooth(0.63, 0.61, t));
        mixc(c, '#1b3f86', smooth(-0.05, -0.3, ny) * smooth(0.62, 0.64, t));
        mixc(c, '#0e1420', smooth(0.76, 0.83, t));
        v.gloss = 0.35;
      } else if (part === 'wing') {
        under(v) ? c.set('#e9e2d4').lerp(_c.set('#4c4a50'), smooth(0.3, 0.5, u)) : c.set('#177a92').lerp(_c.set('#123f63'), smooth(0.4, 0.8, u));
        if (!under(v)) v.gloss = 0.35;
      } else if (part === 'tail' || part === 'fold') {
        c.set('#15708a').lerp(_c.set('#113a5e'), smooth(0.3, 0.9, t));
        v.gloss = 0.35;
      } else if (part === 'bill' || part === 'leg') c.set('#17171b');
      else if (part === 'eye') c.set('#f6efcf');
    },
  }),
  gull: flier({
    scale: 0.58,
    L: 0.74,
    R: 0.098,
    head: 0.064,
    headY: 0.02,
    bill: [0.1, 'hook', 0.024],
    eye: 0.14,
    beat: 2.7,
    speed: 8.5,
    sail: 0.62,
    mode: 'wheel',
    perch: 15,
    leg: 0.13,
    tail: { l: 0.15, w: 0.12, cut: -0.12 },
    glide: { up: 15, mid: -11, tips: -9, sweep: -6, hand: 8 },
    flap: { amp: 36, base: 10, bend: 0.5, tip: 0.7, fold: 26 },
    wing: {
      x1: 1,
      smooth: true,
      camber: 0.03,
      lead: [
        [0, 0.08],
        [0.3, 0.15],
        [0.48, 0.175],
        [0.75, 0.06],
        [1, -0.14],
      ],
      trail: [
        [0, -0.11],
        [0.35, -0.075],
        [0.6, -0.045],
        [0.85, -0.12],
        [1, -0.165],
      ],
    },
    paint(v, c) {
      const { part, t, u } = v;
      if (part === 'body') {
        c.set('#f6f4ee');
        mixc(c, '#8f98a0', smooth(0.25, 0.6, v.ny) * smooth(0.2, 0.3, t) * smooth(0.62, 0.55, t));
      } else if (part === 'wing') {
        under(v) ? c.set('#eeece6') : c.set('#949da5').lerp(_c.set('#f3f1ea'), smooth(0.88, 0.95, u));
        mixc(c, '#17181c', smooth(0.77, 0.83, t));
        mixc(c, '#f3f1ea', smooth(0.93, 0.95, t) * smooth(0.98, 0.96, t));
      } else if (part === 'tail') c.set('#f6f4ee');
      else if (part === 'fold') {
        c.set('#949da5');
        mixc(c, '#17181c', smooth(0.68, 0.74, t));
      } else if (part === 'bill') {
        c.set('#f0b72e');
        mixc(c, '#d8361f', smooth(0.6, 0.7, t) * smooth(0.9, 0.8, t));
      } else if (part === 'leg') c.set('#e6b04a');
      else if (part === 'eye') c.set('#1a1410');
    },
  }),
  // pied crow: white waistcoat and collar
  crow: flier({
    scale: 0.46,
    L: 0.78,
    R: 0.115,
    head: 0.072,
    headY: 0.022,
    bill: [0.13, 'cone', 0.04],
    eye: 0.13,
    beat: 3.6,
    speed: 8,
    sail: 0.35,
    mode: 'wheel',
    perch: 20,
    calm: 7,
    leg: 0.16,
    rough: 0.5,
    tail: { l: 0.26, w: 0.12, cut: -0.14 },
    glide: { up: 6, tips: 5 },
    flap: { amp: 40, fold: 26 },
    wing: {
      x1: 0.85,
      lead: [
        [0, 0.14],
        [0.3, 0.19],
        [0.5, 0.2],
        [0.78, 0.14],
        [1, 0.02],
      ],
      trail: [
        [0, -0.17],
        [0.3, -0.2],
        [0.6, -0.17],
        [0.85, -0.14],
        [1, -0.1],
      ],
      fingers: { n: 5, a: [14, 64], l: [0.21, 0.17], f: [0.03, -0.09], x: [0.79, 0.62], w: 0.023, up: 0.04 },
    },
    paint(v, c) {
      const { part, t, ny } = v;
      c.set('#15161b');
      v.gloss = 0.22;
      if (part === 'body') {
        const w = smooth(0.5, 0.53, t) * smooth(0.735, 0.7, t),
          b = smooth(0.36, 0.42, t) * smooth(0.735, 0.7, t) * smooth(0.0, -0.35, ny);
        mixc(c, '#f5f2ea', Math.max(w * smooth(0.9, 0.4, ny * (t < 0.6 ? 1 : 0)), b));
        v.gloss *= 1 - w;
      } else if (part === 'eye') {
        c.set('#0b0b0d');
        v.gloss = 1;
      }
    },
  }),
  // scarlet-tufted sunbird, thumb-sized, two long tail wires
  tinybird: flier({
    scale: 0.078,
    L: 1.05,
    R: 0.16,
    head: 0.11,
    headY: 0.03,
    bill: [0.4, 'curve', 0.024],
    eye: 0.2,
    beat: 18,
    speed: 7,
    sail: 0.1,
    mode: 'flit',
    perch: 38,
    calm: 4,
    rough: 0.3,
    leg: 0.14,
    hover: true,
    fold: { to: -0.62, r: 0.085 },
    tail: { l: 0.34, w: 0.07, cut: -0.1 },
    glide: { up: 8 },
    flap: { amp: 58, base: 12, fold: 30, bob: 0.05 },
    look: { fuzz: 0.4 },
    wing: {
      x1: 1,
      smooth: true,
      lead: [
        [0, 0.16],
        [0.3, 0.22],
        [0.55, 0.2],
        [0.8, 0.08],
        [1, -0.1],
      ],
      trail: [
        [0, -0.18],
        [0.3, -0.18],
        [0.6, -0.18],
        [0.85, -0.2],
        [1, -0.17],
      ],
    },
    extra(S, { L, R, n }) {
      S.tube(
        'wire',
        [
          [-L * 0.45, R * 0.15, 0.012],
          [-L * 0.9, R * 0.05, 0.02],
          [-L * 1.5, -R * 0.15, 0.035],
        ],
        [0.016, 0.007],
        { bones: 'tail1', mirror: true, sides: 3, seg: 5, thin: 0.5 },
      );
      S.ball('tuft', [L * 0.12, R * 0.02, R * 0.88], [0.075, 0.05, 0.04], { bones: 'spine', mirror: true, seg: n ? 7 : 4, rows: n ? 5 : 3 });
    },
    paint(v, c) {
      const { part, t, ny } = v;
      if (part === 'body') {
        c.set('#0f8a4c');
        mixc(c, '#1fb58a', smooth(0.2, 0.8, ny) * 0.7);
        mixc(c, '#0b5f86', smooth(0.3, 0.05, t));
        mixc(c, '#0c4a35', smooth(-0.2, -0.8, ny) * 0.6);
        v.gloss = 0.55;
      } else if (part === 'tuft') c.set('#f0281a');
      else if (part === 'wing' || part === 'tail' || part === 'fold' || part === 'wire') {
        c.set('#1c2226');
        if (part !== 'wing') mixc(c, '#0f6a52', 0.35);
        v.gloss = 0.3;
      } else if (part === 'eye' || part === 'bill' || part === 'leg') c.set('#101114');
    },
  }),
};
