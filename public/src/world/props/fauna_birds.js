// Birds. The walkers (flamingo, ostrich) share the leg solver of the four-legged animals; the fliers have three wing joints and a short neck.
// Open and folded wings are separate parts: a bone scaled to zero hides one while the other shows.
import * as THREE from 'three';
import { Sculpt } from './fauna_sculpt.js';
import { Legs, gait, stand, reach, key, pulse, wave, DEG, lerp, smooth } from './fauna_gait.js';

const _c = new THREE.Color(),
  TAU = Math.PI * 2;
const shade = (v, c, k = 0.4) => c.multiplyScalar(1 - k * smooth(0.3, -0.9, v.ny));
/** wing height through one beat: 1 up, -1 down; the push takes a little longer than the return */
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
/** Beat the open wings. amp, base in degrees; lag between joints; fold on the way up. */
function flap(P, p, { amp = 40, base = 6, bend = 0.35, tip = 0.55, fold = 26, twist = 10, sweep = 0 } = {}) {
  for (const [S, s] of [
    ['R', 1],
    ['L', -1],
  ]) {
    const up = rise(p - 0.04);
    P.rot('w' + S + 0, -twist * 0.35 * Math.sin(TAU * p) * DEG, -s * (sweep + 6 * Math.sin(TAU * p)) * DEG, s * (base + amp * beat(p)) * DEG);
    P.rot(
      'w' + S + 1,
      (-twist * 0.4 * Math.sin(TAU * (p - 0.06)) + up * 6) * DEG,
      s * up * fold * 0.8 * DEG,
      s * (amp * bend * beat(p - 0.1) + 4) * DEG,
    );
    P.rot('w' + S + 2, (-twist * 0.6 * Math.sin(TAU * (p - 0.1)) + up * 14) * DEG, -s * up * fold * DEG, s * (amp * tip * beat(p - 0.19) + 3) * DEG);
  }
}
const wings = (P, open) => {
  for (const S of ['R', 'L']) {
    for (let i = 0; i < 3; i++) P.size('w' + S + i, open ? 1 : 1e-4);
    P.size('sp' + S, 1e-4).size('pl' + S, open ? 0.02 : 1);
  }
};
/** set the absolute direction of neck segments (degrees above the horizontal) from their directions in the drawing */
function bendNeck(P, n, rest, dir, headAbs = 0, yaw = 0) {
  let was = 0;
  for (let i = 0; i < n; i++) {
    const a = dir[i] - rest;
    P.rot('neck' + (i + 1), (a - was) * DEG, (yaw / n) * DEG, 0);
    was = a;
  }
  P.rot('head', (headAbs - was) * DEG, yaw * 0.3 * DEG, 0);
}
const mixDir = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// ---------------------------------------------------------------- flamingo (drawn for a neck of 80 cm; stands in 10 cm of water)
const NR = 58,
  NN = 6,
  NL = 0.8 / NN,
  neckAt = i => [0.165 + Math.cos(NR * DEG) * NL * i, 0.775 + Math.sin(NR * DEG) * NL * i],
  HEAD = neckAt(NN);
const CURVE = {
  rest: [22, 70, 122, 134, 100, 48],
  tall: [40, 74, 92, 95, 92, 84],
  feed: [2, -38, -72, -94, -106, -112],
  fly: [4, -4, -9, -7, -2, 2],
  sleep: [62, 112, 162, 196, 212, 196],
  run: [36, 40, 44, 42, 34, 22],
};
export const flamingo = {
  height: 1.45,
  lods: 4,
  look: { marking: 'two', fuzz: 0.75, fuzzColor: '#ffd2c8', rough: 0.8, uniforms: { uMark: '#140d10' } },
  reach: [18, 62, 1200],
  habits: { walk: 0.5, run: 5, trotAt: 1.2, runAt: 2, space: 0.8, half: 0.2, turn: 3, alarm: 40, flee: 0 },
  J: {
    spine: [0, 0.74],
    pelvis: [-0.03, 0.74],
    chest: [0.03, 0.75],
    neck: [0, 1, 2, 3, 4, 5].map(neckAt),
    head: HEAD,
    tail: [[-0.25, 0.76]],
    hind: [
      [-0.02, 0.7, 0.05],
      [0.05, 0.6, 0.055],
      [-0.045, 0.335, 0.05],
      [0, 0.035, 0.05],
      [0.075, 0, 0.05],
    ],
    more: [1, -1].flatMap(s => {
      const S = s > 0 ? 'R' : 'L';
      return [
        ['w' + S + 0, 'chest', 0.09, 0.8, 0.07 * s],
        ['w' + S + 1, 'w' + S + 0, 0.13, 0.8, 0.3 * s],
        ['w' + S + 2, 'w' + S + 1, 0.1, 0.8, 0.52 * s],
        ['sp' + S, 'spine', 0, 0, 0.04 * s],
        ['pl' + S, 'pelvis', -0.12, 0.8, 0.05 * s],
      ];
    }),
  },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, paintFlamingo),
      n = lod === 0,
      far = lod >= 2,
      dot = lod === 3;
    S.loft(
      'trunk',
      'x',
      [
        [-0.37, 0.735, 0.715, 0.01],
        [-0.31, 0.778, 0.695, 0.034],
        [-0.2, 0.842, 0.655, 0.072],
        [-0.07, 0.882, 0.622, 0.096],
        [0.05, 0.878, 0.606, 0.1],
        [0.14, 0.848, 0.622, 0.086],
        [0.205, 0.81, 0.668, 0.056],
        [0.24, 0.77, 0.715, 0.018],
      ],
      { bones: ['pelvis', 'spine', 'chest'], soft: 0.08, cap: 0.03, scale: 0.3 },
    );
    S.skin('trunk', { rows: dot ? [0, 4, 7] : far ? [0, 3, 5, 7] : n ? 12 : 6, ring: far ? 4 : n ? 10 : 6, cap: n });
    const nk = [[0.12, 0.735], ...[0, 1, 2, 3, 4, 5, 6].map(neckAt), [neckAt(6)[0] + 0.02, neckAt(6)[1] + 0.018]],
      nb = ['chest', 'neck1', 'neck2', 'neck3', 'neck4', 'neck5', 'neck6', 'head'];
    S.tube(
      'neck',
      nk.map(p => [p[0], p[1], 0]),
      t => lerp(0.056, 0.024, Math.pow(t, 0.55)),
      { bones: nb, sides: far ? 3 : n ? 7 : 4, seg: dot ? 2 : far ? 5 : n ? 20 : 10, thin: far ? 0.8 : 0.3, soft: 'spline' },
    );
    const [hf, hy] = HEAD;
    if (n) S.ball('head', [hf + 0.022, hy + 0.008, 0], [0.046, 0.034, 0.027], { bones: 'head', seg: 9, rows: 7, rot: -0.3 });
    S.tube(
      'bill',
      [
        [hf + 0.03, hy + 0.006, 0],
        [hf + 0.075, hy - 0.008, 0],
        [hf + 0.112, hy - 0.042, 0],
        [hf + 0.118, hy - 0.092, 0],
      ],
      t => lerp(0.024, 0.01, t * t),
      { bones: 'head', sides: far ? 3 : n ? 7 : 4, seg: far ? 1 : n ? 9 : 3, squash: 0.8, gloss: 0.2 },
    );
    if (n) S.ball('eye', [hf + 0.032, hy + 0.018, 0.0235], 0.0055, { bones: 'head', seg: 5, rows: 4, mirror: true, gloss: 1 });
    // legs: a pale knob at the ankle, webbed feet
    const L = rig.J.hind;
    if (!far) {
      S.tube(
        'thigh',
        [
          [L[0][0], L[0][1] + 0.02, L[0][2]],
          [L[1][0] - 0.02, L[1][1] - 0.02, L[1][2]],
          [(L[1][0] + L[2][0]) / 2, (L[1][1] + L[2][1]) / 2, L[1][2]],
          [L[2][0], L[2][1], L[2][2]],
        ],
        t => lerp(0.034, 0.0085, smooth(0, 0.5, t)) + 0.005 * smooth(0.9, 1, t),
        { bones: ['h#0', 'h#1'], sides: n ? 6 : 3, seg: n ? 8 : 4, mirror: true, thin: 0.8, soft: 0.25 },
      );
      S.tube(
        'shin',
        [
          [L[2][0], L[2][1] + 0.005, L[2][2]],
          [(L[2][0] + L[3][0]) / 2, (L[2][1] + L[3][1]) / 2, L[3][2]],
          [L[3][0], L[3][1], L[3][2]],
        ],
        t => 0.0082 + 0.0055 * smooth(0.12, 0, t),
        { bones: 'h#2', sides: n ? 6 : 3, seg: n ? 6 : 1, mirror: true, thin: 0.8 },
      );
    } else
      S.tube(
        'shin',
        [
          [0, 0.66, 0.05],
          [-0.045, 0.335, 0.05],
          [0, 0.0, 0.05],
        ],
        0.011,
        { bones: ['h#1', 'h#2'], sides: 3, seg: dot ? 1 : 2, mirror: true, thin: 1, soft: 0.1 },
      );
    // long soft plumes hang over the folded wing tips
    if (n)
      for (const [f0, y0, x0, f1, y1, x1, w] of [
        [-0.08, 0.862, 0.036, -0.42, 0.7, 0.034, 0.05],
        [-0.05, 0.835, 0.07, -0.395, 0.676, 0.05, 0.05],
        [-0.03, 0.8, 0.088, -0.355, 0.655, 0.064, 0.046],
        [-0.12, 0.872, 0.01, -0.43, 0.722, 0.008, 0.044],
      ])
        S.sheet(
          'plume',
          2,
          4,
          (u, v) => {
            const k = Math.sin(Math.PI * Math.min(0.98, 0.18 + v * 0.8)) * w,
              a = (u - 0.5) * 2;
            return [
              lerp(f0, f1, v) + a * k * 0.25,
              lerp(y0, y1, v) + 0.026 * Math.sin(Math.PI * v) + a * k * 0.7,
              lerp(x0, x1, v) + 0.012 * Math.sin(Math.PI * v) - 0.01 * a * a,
            ];
          },
          { bones: 'pl#', mirror: true, thick: 0.002 },
        );
    if (n)
      S.sheet('foot', 2, 2, (u, v) => [L[3][0] + v * 0.085 - 0.01, 0.024 - v * 0.018, L[3][2] + (u - 0.5) * 0.09 * v], {
        bones: 'h#3',
        mirror: true,
      });
    // a crown of water thrown up by each running step; the bone keeps it hidden the rest of the time
    if (!far)
      for (let k = 0; k < (n ? 7 : 4); k++) {
        const a = (k / (n ? 7 : 4)) * TAU + 0.3,
          c = Math.cos(a),
          q = Math.sin(a),
          h = 0.13 + 0.06 * Math.sin(k * 2.4);
        S.sheet(
          'splash',
          1,
          1,
          (u, v) => [
            c * (0.03 + v * 0.09) - q * (u - 0.5) * 0.05 * (1 - v * 0.7),
            v * h,
            0.04 + q * (0.03 + v * 0.09) + c * (u - 0.5) * 0.05 * (1 - v * 0.7),
          ],
          { bones: 'sp#', mirror: true },
        );
      }
    // wings: coral coverts, black flight feathers, pointed tip
    const lead = v =>
        key(v, [
          [0, 0.13],
          [0.38, 0.175],
          [0.62, 0.12],
          [1, -0.09],
        ]),
      trail = v =>
        key(v, [
          [0, -0.17],
          [0.3, -0.15],
          [0.6, -0.16],
          [0.85, -0.16],
          [1, -0.11],
        ]) - (n && ((v * 12 + 0.5) | 0) % 2 ? 0.014 : 0);
    if (n)
      for (let k = 0; k < 7; k++) {
        const q = k / 6,
          a = lerp(14, 78, q) * DEG,
          l = lerp(0.27, 0.2, q),
          f0 = lerp(0.0, -0.11, q),
          x0 = lerp(0.62, 0.52, q);
        S.sheet(
          'prim',
          1,
          3,
          (u, v) => {
            const w = 0.03 * Math.sin(Math.PI * Math.min(0.97, 0.28 + v * 0.7)),
              e = (u - 0.5) * 2 * w,
              b = a + v * 0.12;
            return [
              f0 - Math.sin(b) * l * v + Math.cos(b) * e,
              0.796 - 0.012 * x0 - 0.002 * k + 0.01 * v * v,
              x0 + Math.cos(b) * l * v + Math.sin(b) * e,
            ];
          },
          { bones: 'w#2', mirror: true, thick: 0.0015 },
        );
      }
    S.sheet(
      'wing',
      far ? 1 : n ? 5 : 2,
      dot ? 1 : far ? 2 : n ? 12 : 4,
      (u, v) => {
        const a = lead(v),
          b = trail(v);
        return [lerp(a, b, u), 0.8 + 0.022 * Math.sin(Math.PI * u) * (1 - v * 0.6) - 0.012 * v, 0.055 + v * 0.75];
      },
      { bones: ['w#0', 'w#1', 'w#2'], mirror: true, thick: 0.003, soft: 0.3 },
    );
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig, { recip: false }));
    const neck = (P, d, h, yaw) => bendNeck(P, NN, NR, d, h, yaw);
    rig.clip('feed', { frames: 96, seconds: 8 }, (p, P) => {
      wings(P, 0);
      const sw = wave(p * 2),
        up = pulse(p, 0.86, 0.05),
        st = (p * 3) % 1;
      P.off('spine', 0, -0.012 * Math.sin(TAU * p * 6), 0).rot('spine', -7 * (1 - up) * DEG, 3 * sw * DEG, 0);
      neck(P, mixDir(CURVE.feed, CURVE.rest, up * 0.9), lerp(-165 + 6 * wave(p * 8), 0, up), 26 * sw * (1 - up));
      P.rot('tail1', 8 * pulse(p, 0.5, 0.03) * DEG);
      const s = (k, q) => {
        const a = (st + q) % 1;
        return [lerp(0.05, -0.05, a < 0.7 ? a / 0.7 : 1 - (a - 0.7) / 0.3), 0, a > 0.7 ? 0.05 * Math.sin((Math.PI * (a - 0.7)) / 0.3) : 0];
      };
      stand(L, P, [s(0, 0), s(1, 0.5)]);
    });
    rig.clip('stand', { frames: 96, seconds: 9 }, (p, P) => {
      wings(P, 0);
      const yaw = 40 * wave(p) + 18 * wave(p * 2 + 0.3),
        pr = pulse(p, 0.7, 0.12);
      P.rot('spine', 1.5 * wave(p * 2) * DEG);
      neck(
        P,
        CURVE.rest.map((v, i) => v + 3 * wave(p * 2 + i * 0.08) + (i > 2 ? pr * 12 : 0)),
        -6 + 8 * wave(p * 3) - pr * 30,
        yaw,
      );
      stand(L, P, [
        [0.02, 0],
        [-0.03, 0],
      ]);
    });
    // one leg drawn up, head laid on the back
    rig.clip('sleep', { frames: 48, seconds: 6 }, (p, P) => {
      wings(P, 0);
      P.off('spine', 0.02, 0.006 * wave(p), 0).rot('spine', (4 + 0.7 * wave(p)) * DEG, 0, 2 * DEG * wave(p));
      neck(P, CURVE.sleep, 176, 10);
      stand(L, P, [
        [0.02, -0.035],
        [0, 0],
      ]);
      L.hind(P, 1, [0.07, 0.5, 0.045], -95 * DEG, 132 * DEG);
    });
    // the group march: necks stretched tall, heads flicking left and right, quick even steps
    rig.clip(
      'march',
      { frames: 40, seconds: 0.9, stride: 0.62 },
      gait(
        L,
        {
          falls: [0, 0.5],
          S: 0.62,
          dh: 0.62,
          df: 0.6,
          lift: [0, 0.12],
          roll0: 0,
          roll1: -34,
          rollB: -80,
          fold: [0, 26],
          bob: [0.012, 0.1, 2],
          roll: [2, 0.25],
          yaw: [3, 0],
          narrow: [1, 0.55],
        },
        (p, P) => {
          wings(P, 0);
          neck(
            P,
            CURVE.tall.map((v, i) => v + 2.5 * wave(p * 2 - i * 0.1)),
            4,
            46 * Math.tanh(2.2 * wave(p)),
          );
        },
      ),
    );
    // running on the water: wings beating, body tipped forward, neck reaching out
    const splash = (P, p) => {
        [-1, 1].forEach((s, i) => {
          const q = (p * 1 - i * 0.5 + 9) % 1,
            id = rig.id(s > 0 ? 'spR' : 'spL'),
            k = q < 0.12 ? q / 0.12 : Math.max(0, 1 - (q - 0.12) / 0.42);
          P.Q[id * 4] = P.Q[id * 4 + 1] = P.Q[id * 4 + 2] = 0;
          P.Q[id * 4 + 3] = 1;
          P.P[id * 3] = 0.04 * s;
          P.P[id * 3 + 1] = 0;
          P.P[id * 3 + 2] = -(0.3 - 2 * q);
          P.S[id] = Math.max(1e-4, k * (0.8 + 0.5 * q));
        });
      },
      runs = gait(
        L,
        {
          falls: [0, 0.5],
          S: 2,
          dh: 0.3,
          df: 0.3,
          lift: [0, 0.22],
          roll0: 4,
          roll1: -60,
          rollB: -110,
          fold: [0, 40],
          bob: [0.02, 0.1, 2],
          narrow: [1, 0.5],
        },
        (p, P) => {
          wings(P, 1);
          P.rot('spine', 10 * DEG);
          neck(
            P,
            CURVE.run.map((v, i) => v + 3 * wave(p * 2 - i * 0.07)),
            -4,
          );
          flap(P, p * 2, { amp: 46, base: 18, fold: 34 });
        },
      );
    rig.clip('run', { frames: 32, seconds: 0.4, stride: 2 }, (p, P, c) => {
      runs(p, P, c);
      splash(P, p);
    });
    // full flight: neck and legs in one line, a slight droop, slow deep beats
    const trail = (P, k = 0) => {
      for (const S of ['R', 'L'])
        P.rot('h' + S + 0, -44 * DEG)
          .rot('h' + S + 1, (-30 + k) * DEG)
          .rot('h' + S + 2, (-28 + k * 0.5) * DEG)
          .rot('h' + S + 3, -76 * DEG);
    };
    rig.clip('fly', { frames: 32, seconds: 0.36, stride: 0 }, (p, P) => {
      wings(P, 1);
      const b = Math.cos(TAU * (p - 0.1));
      P.off('spine', 0, -0.022 * b, 0).rot('spine', 1.5 * b * DEG);
      neck(
        P,
        CURVE.fly.map((v, i) => v + 2.4 * Math.cos(TAU * (p - 0.2 - i * 0.05))),
        -2,
      );
      trail(P, 3 * b);
      flap(P, p, { amp: 38, base: 6, fold: 22 });
      P.fk();
    });
    rig.clip('glide', { frames: 24, seconds: 1.6 }, (p, P) => {
      wings(P, 1);
      neck(P, CURVE.fly, -2);
      trail(P);
      for (const [S, s] of [
        ['R', 1],
        ['L', -1],
      ])
        P.rot('w' + S + 0, 0, 0, s * (9 + 1.2 * wave(p)) * DEG)
          .rot('w' + S + 1, 0, 0, -s * 3 * DEG)
          .rot('w' + S + 2, 0, -s * 4 * DEG, -s * (4 - 1.5 * wave(p - 0.1)) * DEG);
      P.fk();
    });
    // names the herd code expects
    rig.clips.idle = rig.clips.stand;
    rig.clips.graze = rig.clips.feed;
    rig.clips.walk = rig.clips.march;
    rig.clips.trot = rig.clips.gallop = rig.clips.run;
    rig.clip('look', { frames: 24, seconds: 1, loop: false }, (p, P) => {
      wings(P, 0);
      neck(P, CURVE.tall, 0, (0.5 - p) * 150);
      stand(L, P, [
        [0, 0],
        [0, 0],
      ]);
    });
  },
};
/** mark: metres inside the black. Body from white rose to coral over the folded wing. */
function paintFlamingo(v, c) {
  const { part, f, y, t } = v;
  v.mark = -0.05;
  c.set('#f7cfc6');
  if (part === 'trunk') {
    const w = smooth(0.1, -0.04, f) * smooth(0.66, 0.74, y) * smooth(-0.35, 0.3, Math.abs(v.nx) + v.ny * 0.4);
    c.lerp(_c.set('#ee6a72'), w * 0.85);
    c.lerp(_c.set('#fbe3da'), smooth(0.02, 0.2, f) * 0.6);
    v.mark = Math.max(-0.325 - f, (-0.07 - f) * 0.16 - Math.abs(y - 0.692 + (-0.07 - f) * 0.02));
  }
  if (part === 'plume') {
    c.set('#f0707a').lerp(_c.set('#fbd0c6'), smooth(0.35, 1, t) * 0.8 + 0.25 * Math.abs(v.u - 0.5));
  }
  if (part === 'neck') c.lerp(_c.set('#f3a7a3'), smooth(0.35, 1, t));
  if (part === 'head') c.set('#f3a9a4');
  if (part === 'bill') {
    c.set(t < 0.16 ? '#f0b7a6' : '#e58d86');
    v.mark = (t - 0.52) * 0.16;
  }
  if (part === 'thigh' || part === 'shin' || part === 'foot') {
    c.set('#e8646b');
    if (part === 'thigh') c.lerp(_c.set('#f7cfc6'), smooth(0.3, 0, t));
    if ((part === 'shin' && t < 0.1) || (part === 'thigh' && t > 0.92)) c.set('#d1434f');
  }
  if (part === 'eye') {
    c.set('#f3d24a');
  }
  if (part === 'prim') {
    v.mark = 0.05;
    return;
  }
  if (part === 'splash') {
    c.set('#f6f7fa');
    return;
  }
  if (part === 'wing') {
    const u = v.u,
      chord = 0.3;
    c.set('#f0596a').lerp(_c.set('#f7a7a0'), smooth(0.1, 0.5, u) * 0.55);
    if (v.face < 0) c.lerp(_c.set('#f28b8d'), 0.5);
    v.mark = Math.max((u - 0.5) * chord, (t - 0.8) * 0.75 + (u - 0.3) * 0.12);
  }
  if (part !== 'eye') shade(v, c, 0.34);
}

// ---------------------------------------------------------------- ostrich (Masai): the cock black with white plumes and pink skin, the hen grey-brown
const ON = 5,
  ORD = 74,
  OL = 0.98 / ON,
  oNeck = i => [0.4 + Math.cos(ORD * DEG) * OL * i, 1.38 + Math.sin(ORD * DEG) * OL * i],
  OH = oNeck(ON);
const OC = { rest: [44, 78, 96, 96, 84], tall: [58, 84, 94, 94, 90], down: [-22, -50, -66, -72, -74], run: [46, 72, 88, 92, 84] };
export const ostrich = {
  look: { marking: 'none', fuzz: 0.8, rough: 0.92, key: 'ostrich' },
  reach: [16, 62, 1200],
  habits: { walk: 1.5, run: 15, trotAt: 2.8, runAt: 6, space: 2.6, half: 0.5, alarm: 75, flee: 26, turn: 2.6, size: [0.94, 1.05] },
  variants: r => (r() < 0.42 ? { hide: 2, col: [1, 1, 1] } : { hide: 1, col: [1, 1, 1] }),
  J: {
    spine: [0, 1.32],
    pelvis: [-0.1, 1.3],
    chest: [0.14, 1.32],
    neck: [0, 1, 2, 3, 4].map(oNeck),
    head: OH,
    jaw: [OH[0] + 0.03, OH[1] - 0.012],
    tail: [[-0.5, 1.4]],
    hind: [
      [-0.03, 1.2, 0.12],
      [0.13, 1.03, 0.155],
      [-0.12, 0.6, 0.125],
      [0.005, 0.095, 0.115],
      [0.15, 0, 0.115],
    ],
    more: [1, -1].map(s => ['wing' + (s > 0 ? 'R' : 'L'), 'chest', 0.1, 1.46, 0.21 * s]),
  },
  sculpt(rig, lod) {
    let sex = 'cock';
    const S = new Sculpt(rig, lod, (v, c) => {
        v.sex = sex;
        paintOstrich(v, c);
      }),
      n = !lod,
      far = lod === 2,
      nb = ['chest', 'neck1', 'neck2', 'neck3', 'neck4', 'neck5', 'head'];
    S.loft(
      'trunk',
      'x',
      [
        [-0.6, 1.4, 1.34, 0.02],
        [-0.54, 1.48, 1.22, 0.1],
        [-0.42, 1.575, 1.1, 0.19],
        [-0.24, 1.635, 1.03, 0.255],
        [-0.02, 1.64, 1.02, 0.28],
        [0.16, 1.6, 1.06, 0.255],
        [0.3, 1.53, 1.13, 0.185],
        [0.4, 1.45, 1.22, 0.1],
        [0.44, 1.39, 1.3, 0.04],
      ],
      { bones: ['pelvis', 'spine', 'chest'], soft: 0.14, cap: 0.08 },
    );
    for (const [g, x] of [
      [1, 'cock'],
      [2, 'hen'],
    ]) {
      sex = x;
      S.skin('trunk', { rows: far ? [0, 2, 4, 6, 8] : n ? 14 : 8, ring: far ? 6 : n ? 12 : 8, group: g });
    }
    sex = 'cock';
    S.tube(
      'neck',
      [[0.28, 1.3], ...[0, 1, 2, 3, 4, 5].map(oNeck), [oNeck(5)[0] + 0.015, oNeck(5)[1] + 0.02]].map(p => [p[0], p[1], 0]),
      t => lerp(0.105, 0.031, Math.pow(t, 0.42)),
      { bones: nb, sides: far ? 4 : n ? 9 : 5, seg: far ? 5 : n ? 22 : 10, soft: 'spline', thin: far ? 0.5 : 0.2 },
    );
    const [hf, hy] = OH;
    S.ball('head', [hf + 0.025, hy + 0.018, 0], [0.082, 0.05, 0.044], {
      bones: 'head',
      seg: far ? 4 : n ? 11 : 6,
      rows: far ? 3 : n ? 8 : 4,
      rot: -0.12,
    });
    S.tube(
      'bill',
      [
        [hf + 0.075, hy + 0.012, 0],
        [hf + 0.13, hy + 0.002, 0],
        [hf + 0.172, hy - 0.012, 0],
      ],
      [0.032, 0.012],
      { bones: 'head', sides: far ? 3 : n ? 8 : 4, seg: far ? 1 : n ? 5 : 2, squash: 1.5, gloss: 0.1 },
    );
    if (!far) S.ball('eye', [hf + 0.04, hy + 0.03, 0.04], 0.0135, { bones: 'head', seg: n ? 8 : 5, rows: n ? 6 : 3, mirror: true, gloss: 1 });
    // legs: bare muscled thigh, long shank, two toes
    const L = rig.J.hind;
    S.tube(
      'thigh',
      [
        [L[0][0] - 0.02, L[0][1] + 0.06, L[0][2] - 0.01],
        [L[1][0], L[1][1], L[1][2]],
        [L[1][0] * 0.55 + L[2][0] * 0.45, L[1][1] * 0.55 + L[2][1] * 0.45, L[1][2] - 0.01],
        [L[2][0], L[2][1], L[2][2]],
      ],
      t => (lerp(0.135, 0.031, Math.pow(smooth(0, 0.92, t), 0.85)) + 0.008 * smooth(0.9, 1, t)) * (0.45 + 0.55 * smooth(-0.02, 0.13, t)),
      { bones: ['h#0', 'h#1'], sides: far ? 4 : n ? 10 : 6, seg: far ? 3 : n ? 14 : 6, mirror: true, soft: 0.22 },
    );
    S.tube(
      'shin',
      [
        [L[2][0], L[2][1] + 0.01, L[2][2]],
        [L[2][0] + 0.02, L[2][1] - 0.06, L[2][2]],
        [(L[2][0] + L[3][0]) / 2, (L[2][1] + L[3][1]) / 2, L[3][2]],
        [L[3][0] - 0.01, L[3][1] + 0.05, L[3][2]],
        [L[3][0], L[3][1] - 0.02, L[3][2]],
      ],
      t => 0.024 + 0.014 * smooth(0.14, 0, t) + 0.01 * smooth(0.82, 1, t),
      { bones: 'h#2', sides: far ? 3 : n ? 8 : 5, seg: far ? 1 : n ? 10 : 4, mirror: true, thin: 0.3 },
    );
    if (!far) {
      S.tube(
        'toe',
        [
          [L[3][0] - 0.02, L[3][1] - 0.01, L[3][2]],
          [L[3][0] + 0.07, 0.055, L[3][2]],
          [L[4][0] + 0.05, 0.022, L[4][2]],
        ],
        [0.04, 0.018],
        { bones: 'h#3', sides: n ? 7 : 4, seg: n ? 6 : 2, mirror: true },
      );
      if (n)
        S.tube(
          'toe',
          [
            [L[3][0], L[3][1] - 0.01, L[3][2] + 0.015],
            [L[3][0] + 0.07, 0.02, L[3][2] + 0.055],
          ],
          [0.026, 0.013],
          { bones: 'h#3', sides: 5, seg: 3, mirror: true },
        );
    }
    // loose plumage: tiers of soft plumes that grow from the skin and hang over each other; the cock's lowest are white (group 1 cock, 2 hen)
    for (const [g, x] of [
      [1, 'cock'],
      [2, 'hen'],
    ]) {
      sex = x;
      const tiers = far ? [0.6, 0.3] : n ? [0.86, 0.7, 0.54, 0.4, 0.27] : [0.8, 0.55, 0.32],
        A = far ? [0.5, 1.5] : n ? [0.13, 0.42, 0.72, 1.02, 1.32, 1.62, 1.9] : [0.25, 0.8, 1.35, 1.85],
        W = far ? 0.5 : n ? 0.235 : 0.36,
        nv = far ? 1 : n ? 3 : 2;
      tiers.forEach((t0, i) =>
        A.forEach((th, j) => {
          const low = j >= A.length - 2,
            sway = Math.sin(i * 5.3 + j * 7.1),
            len = 0.27 + 0.05 * sway + (low ? 0.05 : 0),
            memo = [];
          const at = (u, v) => {
            const k = Math.round(u * 1e4) * 20011 + Math.round(v * 1e4);
            if (memo[k]) return memo[k];
            const w = W * Math.sin(Math.PI * Math.min(0.95, 0.3 + v * 0.64)),
              a = Math.PI / 2 - th - (i % 2) * W * 0.22 - (u - 0.5) * 2 * w * 0.62 - 0.16 * v * v,
              t = t0 - v * len,
              q = S.surface('trunk', Math.max(0.05, t), a),
              h = 0.014 + 0.055 * v + 0.02 * Math.sin(Math.PI * v) - Math.abs(u - 0.5) * 0.03,
              over = Math.max(0, 0.05 - t);
            return (memo[k] = [-(q.p[2] + q.n[2] * h) - over * 0.9, q.p[1] + q.n[1] * h - 0.05 * v * v - over * 0.35, q.p[0] + q.n[0] * h]);
          };
          S.sheet(x === 'cock' && low && t0 < 0.6 ? 'white' : 'plume', 1, nv, at, {
            bones: j >= A.length / 2 - 0.5 ? 'wing#' : ['chest', 'spine', 'pelvis'],
            mirror: true,
            thick: 0.004,
            group: g,
          });
        }),
      );
      // bushy tail
      const T = far ? 3 : n ? 13 : 6;
      for (let i = 0; i < T; i++) {
        const q = i / (T - 1),
          row = i % 2,
          a = (q - 0.5) * 2.5;
        S.sheet(
          'tail',
          1,
          far ? 1 : n ? 4 : 2,
          (u, v) => {
            const e = (u - 0.5) * 2 * (far ? 0.13 : n ? 0.055 : 0.085) * Math.sin(Math.PI * Math.min(0.93, 0.3 + v * 0.66)),
              k = 0.05 + (0.13 + 0.05 * row) * Math.sin(Math.PI * Math.min(0.62, v * 0.62));
            return [
              -0.5 - (0.33 - 0.07 * row) * v + 0.06 * Math.abs(a) * v,
              1.395 + Math.cos(a) * k + 0.06 * Math.sin(v * 2.6) - 0.16 * v * v - e * Math.sin(a),
              Math.sin(a) * k * 1.15 + e * Math.cos(a),
            ];
          },
          { bones: 'tail1', thick: 0.004, group: g },
        );
      }
    }
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig, { recip: false })),
      neck = (P, d, h, yaw = 0) => bendNeck(P, ON, ORD, d, h, yaw),
      wing = (P, out, droop = 0) => {
        for (const [S, s] of [
          ['R', 1],
          ['L', -1],
        ])
          P.rot('wing' + S, droop * DEG, -s * out * 0.4 * DEG, s * out * DEG);
      };
    const bill = [OH[0] + 0.17, OH[1] - 0.015];
    let kd = 0;
    const low = (k, P, yaw = 0, nod = 0) => {
      P.rot('spine', -21 * Math.min(1, k) * DEG).off('spine', 0, -0.11 * Math.min(1, k), 0);
      neck(P, mixDir(OC.rest, OC.down, k), lerp(0, -58, Math.min(1, k)) + nod, yaw);
    };
    rig.clip('graze', { frames: 110, seconds: 11 }, (p, P) => {
      if (!kd) {
        kd = Math.min(1.08, reach(P, low, 'head', bill, 0.025));
        P.reset();
      }
      const up = pulse(p, 0.8, 0.09),
        peck = Math.pow(0.5 + 0.5 * wave(p * 13), 3) * (1 - up);
      low(kd * (1 - up), P, 24 * wave(p * 2) * (1 - up) + 50 * up * wave(p * 5), -7 * peck);
      wing(P, 3 + 2 * wave(p * 3));
      P.rot('tail1', (4 + 3 * wave(p * 5)) * DEG, 5 * wave(p * 4) * DEG);
      stand(L, P, [
        [0.08, -0.02],
        [-0.1, -0.02],
      ]);
    });
    rig.clip('idle', { frames: 96, seconds: 10 }, (p, P) => {
      P.off('spine', 0, 0.006 * wave(p * 3), 0);
      neck(
        P,
        OC.rest.map((v, i) => v + 4 * wave(p * 2 + i * 0.1)),
        2 + 6 * wave(p * 3),
        60 * Math.tanh(2 * wave(p)) + 15 * wave(p * 3),
      );
      wing(P, 2 + 2.5 * wave(p * 2) + 14 * pulse(p, 0.6, 0.05));
      P.rot('tail1', 3 * wave(p * 4) * DEG);
      stand(L, P, [
        [0.04, 0],
        [-0.06, 0],
      ]);
    });
    rig.clip('look', { frames: 24, seconds: 1, loop: false }, (p, P) => {
      neck(P, OC.tall, 4, (0.5 - p) * 170);
      wing(P, 6);
      P.rot('tail1', 12 * DEG);
      stand(L, P, [
        [0.02, 0],
        [-0.03, 0],
      ]);
    });
    rig.clip(
      'walk',
      { frames: 32, seconds: 1.05, stride: 1.75 },
      gait(
        L,
        {
          falls: [0, 0.5],
          S: 1.75,
          dh: 0.6,
          df: 0.6,
          lift: [0, 0.2],
          roll0: 8,
          roll1: -46,
          rollB: -74,
          fold: [0, 40],
          bob: [0.018, 0.1, 2],
          roll: [2.4, 0.25],
          yaw: [3, 0],
          narrow: [1, 0.55],
          tail: { sway: 5 },
        },
        (p, P) => {
          neck(
            P,
            OC.rest.map((v, i) => v + (i < 2 ? 5 : -4) * wave(p * 2 + 0.05 - i * 0.03)),
            0,
          );
          wing(P, 3 + 1.5 * wave(p * 2));
        },
      ),
    );
    rig.clip(
      'trot',
      { frames: 28, seconds: 0.62, stride: 3.0 },
      gait(
        L,
        {
          falls: [0, 0.5],
          S: 3.0,
          dh: 0.4,
          df: 0.4,
          lift: [0, 0.32],
          roll0: 10,
          roll1: -58,
          rollB: -96,
          fold: [0, 62],
          bob: [0.035, 0.2, 2],
          pitch: [1.5, 0, 2],
          roll: [2, 0.25],
          yaw: [3, 0],
          narrow: [1, 0.4],
          tail: { up: [10], sway: 5 },
        },
        (p, P) => {
          neck(
            P,
            OC.run.map((v, i) => v + 3 * wave(p * 2 - i * 0.05)),
            0,
          );
          wing(P, 12 + 4 * wave(p * 2));
        },
      ),
    );
    rig.clip(
      'gallop',
      { frames: 32, seconds: 0.46, stride: 5.6 },
      gait(
        L,
        {
          falls: [0, 0.5],
          S: 5.6,
          dh: 0.24,
          df: 0.24,
          lift: [0, 0.42],
          roll0: 12,
          roll1: -64,
          rollB: -112,
          fold: [0, 84],
          bob: [0.05, 0.3, 2],
          pitch: [2.4, 0.1, 2],
          roll: [2.4, 0.25],
          yaw: [4, 0],
          narrow: [1, 0.3],
          tail: { up: [16], sway: 6, bob: 4 },
          drag: 0.2,
        },
        (p, P) => {
          P.rot('spine', -3 * DEG);
          neck(
            P,
            OC.run.map((v, i) => v + 2.5 * wave(p * 2 - i * 0.05)),
            0,
          );
          wing(P, 26 + 9 * wave(p * 2 + 0.1), -8);
        },
      ),
    );
  },
};
function paintOstrich(v, c) {
  const { part, t, y, f, u } = v,
    cock = v.sex === 'cock';
  c.set('#d99a8c');
  if (part === 'trunk') {
    c.set(cock ? '#231f1e' : '#6f5f51');
    c.lerp(_c.set('#b98f80'), smooth(1.1, 1.02, y) * 0.8 + smooth(0.36, 0.43, f) * 0.7);
  }
  if (part === 'neck') {
    c.set(cock ? '#dc9c8e' : '#b99a8c').lerp(_c.set(cock ? '#3a3230' : '#8b7868'), smooth(0.13, 0.04, t));
    if (cock && t > 0.1 && t < 0.16) c.lerp(_c.set('#efe6da'), 0.8);
  }
  if (part === 'head') {
    c.set('#cf9d90');
    c.lerp(_c.set('#6b5850'), 0.5 * smooth(0.2, 0.9, v.ny));
  }
  if (part === 'bill') c.set('#c98d72').lerp(_c.set('#8a6552'), t * 0.5);
  if (part === 'eye') {
    c.set('#1b110c');
    return;
  }
  if (part === 'thigh') c.set('#dc9b8c').lerp(_c.set('#c98a7a'), t);
  if (part === 'shin') {
    c.set('#cf9586').lerp(_c.set('#b8705f'), 0.6 * smooth(-0.2, 0.8, -v.nz));
  }
  if (part === 'toe') c.set('#8d6a5c');
  if (part === 'plume') {
    cock ? c.set('#171414').lerp(_c.set('#3a3432'), smooth(0.45, 1, t) * 0.8) : c.set('#5d4e42').lerp(_c.set('#a3917d'), smooth(0.4, 1, t));
    c.multiplyScalar(v.face < 0 ? 0.6 : 1 - 0.3 * Math.abs(u - 0.5));
    return;
  }
  if (part === 'white') {
    c.set('#bdb2a2').lerp(_c.set('#fffaf0'), smooth(0.1, 0.7, t));
    return;
  }
  if (part === 'tail') {
    cock ? c.set('#cdb694').lerp(_c.set('#fff7ea'), smooth(0.1, 0.8, t)) : c.set('#7a6858').lerp(_c.set('#b8a690'), t);
    c.multiplyScalar(v.face < 0 ? 0.75 : 1);
    return;
  }
  shade(v, c, 0.42);
}

export const BIRDS = { flamingo, ostrich };
