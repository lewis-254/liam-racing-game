// The four-legged animals, one after another: joints, drawn outlines, paint and gaits. See fauna_sculpt.js for how outlines become bodies.
import * as THREE from 'three';
import { Sculpt } from './fauna_sculpt.js';
import { quadRig, Legs, gait, stand, standing, reach, key, pulse, wave, DEG, lerp, smooth, clamp } from './fauna_gait.js';

const C = Object.fromEntries(
  Object.entries({ white: '#f4ead9', cream: '#ead9bd', black: '#1b1512', soft: '#3a2c25' }).map(([k, v]) => [k, new THREE.Color(v)]),
);
const _c = new THREE.Color(),
  _d = new THREE.Color();
/** shade under the belly, inside the legs and near the ground so that nothing looks inflated */
export const ao = (v, c, k = 1) => {
  const dn = smooth(0.25, -0.9, v.ny);
  c.multiplyScalar(1 - 0.42 * dn * k);
  return c;
};

// ---------------------------------------------------------------- plains zebra
const zebra = {
  look: { marking: 'zebra', fuzz: 0.6 },
  habits: { walk: 1.4, run: 13, trotAt: 2.4, runAt: 5, space: 2.1, half: 0.5 },
  J: {
    spine: [0.02, 1.04],
    pelvis: [-0.26, 1.08],
    chest: [0.2, 1.04],
    neck: [
      [0.56, 1.1],
      [0.76, 1.3],
      [0.92, 1.48],
    ],
    head: [1.03, 1.64],
    jaw: [1.1, 1.5],
    ear: [1.0, 1.735, 0.062],
    tail: [
      [-0.7, 1.17],
      [-0.785, 1.0],
      [-0.81, 0.8],
      [-0.81, 0.62],
    ],
    fore: [
      [0.4, 1.2, 0.12],
      [0.63, 0.92, 0.15],
      [0.42, 0.79, 0.15],
      [0.495, 0.42, 0.137],
      [0.493, 0.145, 0.135],
      [0.575, 0, 0.135],
    ],
    hind: [
      [-0.42, 1.02, 0.13],
      [-0.25, 0.765, 0.15],
      [-0.605, 0.5, 0.138],
      [-0.578, 0.145, 0.135],
      [-0.48, 0, 0.135],
    ],
  },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, this.paint || paintZebra),
      long = this.earLen ?? 1,
      mh = this.maneH ?? 1;
    S.mold = this.mold;
    S.loft(
      'trunk',
      'x',
      [
        [-0.74, 1.1, 0.98, 0.03, 0.5],
        [-0.72, 1.18, 0.9, 0.09, 0.55],
        [-0.66, 1.235, 0.83, 0.15, 0.55],
        [-0.55, 1.29, 0.79, 0.205, 0.56, 1.9, 2],
        [-0.42, 1.32, 0.77, 0.238, 0.55, 1.8, 2],
        [-0.27, 1.318, 0.752, 0.25, 0.5, 1.8, 2.1],
        [-0.1, 1.292, 0.715, 0.272, 0.45, 1.8, 2.2],
        [0.06, 1.28, 0.692, 0.28, 0.43, 1.8, 2.2],
        [0.2, 1.29, 0.69, 0.266, 0.42, 1.75, 2.2],
        [0.33, 1.322, 0.7, 0.238, 0.4, 1.6, 2.1],
        [0.45, 1.335, 0.725, 0.208, 0.4, 1.5, 2],
        [0.57, 1.3, 0.77, 0.175, 0.42, 1.6, 2],
        [0.67, 1.22, 0.85, 0.13, 0.45],
        [0.725, 1.12, 0.95, 0.06, 0.5],
      ],
      { bones: ['pelvis', 'spine', 'chest'], soft: 0.2 },
    );
    S.loft(
      'neck',
      'perp',
      [
        [0.44, 1.06, 0.235, 0.26, 0.16],
        [0.6, 1.14, 0.24, 0.24, 0.142, 1.6, 2],
        [0.75, 1.28, 0.2, 0.19, 0.112, 1.6, 2],
        [0.87, 1.42, 0.165, 0.15, 0.092, 1.6, 2],
        [0.965, 1.54, 0.135, 0.12, 0.082, 1.7, 2],
        [1.04, 1.63, 0.1, 0.09, 0.07],
      ],
      { bones: ['chest', 'neck1', 'neck2', 'neck3', 'head'], soft: 0.1 },
    );
    S.loft(
      'head',
      'perp',
      [
        [0.985, 1.715, 0.04, 0.06, 0.05],
        [1.03, 1.672, 0.082, 0.105, 0.082, 2, 2],
        [1.09, 1.605, 0.094, 0.148, 0.1, 2.6, 2],
        [1.155, 1.53, 0.09, 0.152, 0.098, 2.8, 2],
        [1.22, 1.457, 0.078, 0.116, 0.074, 2.8, 2.2],
        [1.28, 1.39, 0.066, 0.078, 0.055, 2.6, 2.2],
        [1.335, 1.33, 0.066, 0.068, 0.056, 2.3, 2.4],
        [1.38, 1.283, 0.066, 0.07, 0.06, 2.2, 2.6],
        [1.415, 1.246, 0.057, 0.063, 0.055, 2.2, 2.4],
        [1.438, 1.221, 0.038, 0.046, 0.042, 2.2, 2.4],
        [1.446, 1.212, 0.018, 0.026, 0.02],
      ],
      { bones: ['head'] },
    );
    S.loft(
      'fore',
      'y',
      [
        [1.24, 0.47, 0.31, 0.03, 0.085],
        [1.14, 0.57, 0.27, 0.06, 0.115],
        [1.02, 0.675, 0.26, 0.085, 0.14],
        [0.92, 0.715, 0.275, 0.096, 0.15],
        [0.83, 0.685, 0.295, 0.092, 0.152],
        [0.75, 0.62, 0.335, 0.078, 0.15],
        [0.67, 0.575, 0.375, 0.064, 0.145],
        [0.56, 0.553, 0.422, 0.05, 0.14],
        [0.475, 0.545, 0.442, 0.043, 0.137],
        [0.42, 0.553, 0.44, 0.047, 0.135],
        [0.37, 0.536, 0.452, 0.036, 0.135],
        [0.3, 0.524, 0.46, 0.029, 0.135],
        [0.21, 0.522, 0.458, 0.029, 0.135],
        [0.15, 0.534, 0.44, 0.037, 0.135],
        [0.105, 0.552, 0.462, 0.031, 0.135],
        [0.062, 0.572, 0.476, 0.036, 0.135, 2.4, 2.4],
        [0, 0.596, 0.478, 0.045, 0.135, 2.4, 2.4],
      ],
      { mirror: true, bones: ['f#0', 'f#1', 'f#2', 'f#3', 'f#4'], soft: [0, 0.07, 0.06, 0.045, 0.03] },
    );
    S.loft(
      'hind',
      'y',
      [
        [1.24, -0.3, -0.54, 0.05, 0.1],
        [1.13, -0.215, -0.67, 0.088, 0.13],
        [1.0, -0.17, -0.735, 0.108, 0.145],
        [0.88, -0.145, -0.735, 0.108, 0.15],
        [0.78, -0.165, -0.69, 0.094, 0.152],
        [0.69, -0.265, -0.645, 0.072, 0.148],
        [0.61, -0.37, -0.645, 0.056, 0.142],
        [0.55, -0.45, -0.688, 0.047, 0.138],
        [0.515, -0.495, -0.7, 0.046, 0.137],
        [0.46, -0.53, -0.683, 0.047, 0.136],
        [0.4, -0.546, -0.648, 0.037, 0.135],
        [0.3, -0.552, -0.624, 0.03, 0.135],
        [0.21, -0.546, -0.618, 0.03, 0.135],
        [0.15, -0.528, -0.632, 0.038, 0.135],
        [0.105, -0.505, -0.592, 0.032, 0.135],
        [0.062, -0.482, -0.576, 0.036, 0.135, 2.4, 2.4],
        [0, -0.46, -0.574, 0.044, 0.135, 2.4, 2.4],
      ],
      { mirror: true, bones: ['h#0', 'h#1', 'h#2', 'h#3'], soft: [0, 0.07, 0.05, 0.03] },
    );
    S.fuse('trunk', 'neck', 0.1).fuse('trunk', 'fore', 0.05).fuse('trunk', 'hind', 0.06).fuse('neck', 'head', 0.04).fuse('neck', 'fore', 0.05);
    S.brush([-0.3, 0.93, 0.25], [0.11, 0.13, 0.14], -0.022)
      .brush([0.62, 0.93, 0.16], 0.07, 0.012)
      .brush([0.3, 0.95, 0.24], [0.05, 0.2, 0.12], -0.012)
      .brush([-0.31, 1.2, 0.2], 0.07, 0.012);
    const R = [
        [26, 14],
        [13, 10],
        [6, 6],
      ][lod],
      n = [
        [14, 12],
        [6, 8],
        [2, 6],
      ][lod],
      h = [
        [14, 12],
        [7, 8],
        [3, 6],
      ][lod],
      L = [
        [30, 8],
        [[0, 2, 4, 6, 9, 11, 13, 16], 6],
        [[1, 4, 9, 16], 4],
      ][lod];
    S.skin('trunk', { rows: R[0], ring: R[1] })
      .skin('neck', { rows: n[0], ring: n[1] })
      .skin('head', { rows: h[0], ring: h[1] })
      .skin('fore', { rows: L[0], ring: L[1] })
      .skin('hind', { rows: L[0], ring: L[1] });
    // ears, mane, tail, eyes
    const e = zebra.J.ear,
      ear = (u, v) => {
        const w = 0.041 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v * 0.97 + 0.03, 0, 1), 0.72)), 0.8) + 0.003,
          a = (u - 0.5) * 2.8 + 0.55;
        return [
          e[0] + 0.028 * v - 0.04 * v * v + (Math.cos(a) - 0.75) * w * 0.95,
          e[1] - 0.05 + v * 0.2 * long,
          e[2] + 0.022 * v * long + Math.sin(a) * w * (1 + (long - 1) * 0.3),
        ];
      };
    if (lod < 2) S.sheet('ear', lod ? 2 : 4, lod ? 2 : 6, ear, { bones: 'ear#', mirror: true });
    const crest = [
        [0.44, 1.315],
        [0.56, 1.39],
        [0.7, 1.475],
        [0.83, 1.575],
        [0.93, 1.675],
        [1.0, 1.755],
        [1.055, 1.785],
      ],
      cv = new THREE.CatmullRomCurve3(crest.map(q => new THREE.Vector3(0, q[1], -q[0]))),
      P = new THREE.Vector3(),
      T = new THREE.Vector3();
    const mane = (u, v) => {
      cv.getPoint(v, P);
      cv.getTangent(v, T);
      const hgt = 0.105 * mh * Math.sin(Math.PI * Math.pow(v * 0.86 + 0.07, 0.62)) + 0.01,
        k = u * hgt - 0.025;
      return [-P.z - T.y * k, P.y - T.z * k, 0];
    };
    S.sheet('mane', 1, [12, 6, 2][lod], mane, { bones: ['chest', 'neck1', 'neck2', 'neck3', 'head'], thick: 0.011 });
    S.tube(
      'tail',
      [
        [-0.69, 1.19, 0],
        [-0.76, 1.08, 0],
        [-0.795, 0.9, 0],
        [-0.805, 0.72, 0],
        [-0.8, 0.5, 0],
      ],
      t => (t < 0.55 ? lerp(0.026, 0.014, t / 0.55) : lerp(0.014, 0.034, smooth(0.55, 0.8, t)) * (1 - smooth(0.86, 1, t) * 0.8)),
      { bones: ['tail1', 'tail2', 'tail3', 'tail4'], sides: lod ? 4 : 6, seg: [9, 5, 2][lod] },
    );
    if (lod < 2)
      S.ball('eye', [1.128, 1.602, 0.094], [0.025, 0.018, 0.011], { bones: 'head', seg: lod ? 5 : 8, rows: lod ? 4 : 6, mirror: true, gloss: 1 });
    if (!lod) S.ball('nostril', [1.398, 1.292, 0.05], [0.013, 0.019, 0.01], { bones: 'head', seg: 6, rows: 4, mirror: true, rot: -0.8 });
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig));
    standing(rig, L, { neckDown: [-58, -30, -14], headDown: -30, muzzle: [1.43, 1.2], up: [9, 5, 2], headUp: 6, split: 0.26, drop: 0.03 });
    rig.clip(
      'walk',
      { frames: 32, seconds: 1.12, stride: 1.62 },
      gait(L, {
        falls: 'walk',
        S: 1.62,
        dh: 0.63,
        df: 0.62,
        lift: [0.1, 0.09],
        fold: [50, 0],
        shift: [-0.07, 0.09],
        bob: [0.012, 0.1, 2],
        pitch: [0.8, 0.16, 2],
        roll: [1.6, 0.25],
        yaw: [2.2, 0.05],
        sway: [0.014, 0.32],
        narrow: [0.72, 0.75],
        neck: [
          [-9, 1.6, 0.1, 2],
          [-3, 1.5, 0.1, 2],
          [0, 0],
        ],
        head: [3, 1.8, 0.22, 2],
        tail: { sway: 7 },
      }),
    );
    rig.clip(
      'trot',
      { frames: 24, seconds: 0.66, stride: 2.35 },
      gait(L, {
        falls: 'trot',
        S: 2.35,
        dh: 0.42,
        df: 0.41,
        lift: [0.2, 0.17],
        fold: [82, 0],
        shift: [-0.03, 0.06],
        bob: [0.028, 0.36, 2],
        neck: [
          [-4, 1.5, 0.4, 2],
          [-2, 0],
          [0, 0],
        ],
        head: [2, 1.4, 0.1, 2],
        roll: [1, 0.2],
        yaw: [1.5, 0],
        narrow: [0.55, 0.6],
        tail: { sway: 9, up: [-14, -8, 0] },
      }),
    );
    rig.clip(
      'gallop',
      { frames: 32, seconds: 0.43, stride: 5.1 },
      gait(L, {
        falls: 'gallop',
        S: 5.1,
        dh: 0.22,
        df: 0.21,
        lift: [0.3, 0.26],
        fold: [102, 6],
        shift: [-0.02, 0.1],
        bob: [0.05, 0.85],
        pitch: [5.2, 0.04],
        flex: [9, 0.94, 2],
        neck: [
          [-22, 5, 0.9],
          [-9, 3, 0.92],
          [-2, 2, 0.95],
        ],
        head: [18, 5, 0.5],
        narrow: [0.4, 0.5],
        tail: { up: [-46, -18, -6, 0], sway: 6, bob: 8 },
        ear: [22, 14],
        drag: 0.2,
      }),
    );
  },
};
/** a = which part (0 body, 1 face, 2 tail, 3 plain), b = share of black; the stripes themselves are drawn per pixel, see MARKINGS.zebra */
function paintZebra(v, c) {
  const { f, y, part } = v,
    d = (f - 1.02) * 0.669 - (y - 1.69) * 0.743;
  c.copy(C.white);
  v.a = 0;
  v.b = 0.5 + 0.04 * smooth(-0.3, -0.6, f) + 0.05 * smooth(0.6, 0.9, y) * smooth(0.4, 0.2, Math.abs(f));
  if (part === 'mane') v.b = 0.5;
  else if (part === 'tail') {
    v.a = 2;
    v.b = v.t > 0.5 ? 1.4 : 0.42;
  } else if (part === 'head') {
    v.a = 1;
    v.b = lerp(0.5, 1.5, smooth(0.4, 0.455, d));
    c.lerp(C.cream, 0.4 * smooth(0.3, 0.4, d));
  } else if (part === 'ear') {
    v.a = 3;
    if (v.face < 0) c.copy(C.soft).lerp(C.cream, 0.5 * Math.abs(v.u - 0.5) * 2);
    else if (v.t > 0.72) c.copy(C.black);
  }
  if (part === 'eye' || part === 'nostril') {
    c.copy(C.black);
    v.a = 3;
  }
  if (y < 0.058 && (part === 'fore' || part === 'hind')) {
    c.set('#4a4038');
    v.a = 3;
  }
  if (part !== 'ear' && part !== 'eye') ao(v, c);
}

// ---------------------------------------------------------------- African elephant
/** A calf is not a small adult: short round body, big head carried low, short trunk that does not reach the ground, no tusks. */
const CALF = {
  row(part, plane, r) {
    r = r.slice();
    if (part === 'trunk') {
      r[0] *= 0.84;
      r[1] += 0.06 * Math.cos(r[0] * 0.9);
      r[2] -= 0.03;
      r[3] *= 0.98;
    } else if (plane === 'perp') {
      const q = CALF.pt(part, r);
      r[0] = q[0];
      r[1] = q[1];
      const k = part === 'neck' ? 1.02 : part === 'nose' ? 1.12 : 1.15;
      for (const i of [2, 3, 4]) r[i] *= k;
    } else {
      const k = part === 'fore' ? -0.17 : 0.17;
      r[1] += k;
      r[2] += k;
    }
    return r;
  },
  pt(part, p) {
    let [f, y, x] = p;
    if (part === 'tail') return [f * 0.84 - 0.02, y < 1.9 ? 1.9 - (1.9 - y) * 0.8 : y, x];
    if (part === 'neck') return [f * 0.87, y - 0.02, x];
    const low = Math.max(0, 1.72 - y),
      up = y + low;
    f = 1.17 + (f - 1.4) * 1.15;
    return [f, 2.4 + (up - 2.45) * 1.15 - low * 0.82, x * 1.15];
  },
};
const elephant = {
  look: { marking: 'elephant', fuzz: 0.35, rough: 0.95, tint: 0.5, uniforms: { uDust: '#a9552f' } },
  reach: [13, 55, 900],
  habits: {
    walk: 1.15,
    run: 4.6,
    trotAt: 2.2,
    runAt: 99,
    space: 4.6,
    file: true,
    half: 1.5,
    turn: 0.7,
    alarm: 75,
    flee: 0,
    size: [0.88, 1.08],
    weave: 0.5,
  },
  young: 'calf',
  youngShare: 0.28,
  tip: ['trunk6', 0, 0.115, -2.655],
  J: {
    spine: [0, 2.05],
    pelvis: [-0.6, 2.15],
    chest: [0.55, 2.1],
    neck: [[1.28, 2.4]],
    head: [1.66, 2.42],
    jaw: [1.86, 2.0],
    ear: [1.8, 2.45, 0.4],
    tail: [
      [-1.63, 2.28],
      [-1.76, 1.95],
      [-1.8, 1.55],
      [-1.8, 1.2],
    ],
    fore: [
      [0.86, 2.72, 0.34],
      [1.27, 2.0, 0.44],
      [0.88, 1.5, 0.45],
      [1.03, 0.6, 0.42],
      [1.03, 0.2, 0.42],
      [1.07, 0, 0.42],
    ],
    hind: [
      [-1.0, 2.1, 0.33],
      [-0.76, 1.2, 0.42],
      [-1.1, 0.46, 0.4],
      [-1.08, 0.18, 0.4],
      [-1.04, 0, 0.4],
    ],
    more: [
      ['trunk1', 'head', 2.47, 1.8, 0],
      ['trunk2', 'trunk1', 2.59, 1.46, 0],
      ['trunk3', 'trunk2', 2.635, 1.16, 0],
      ['trunk4', 'trunk3', 2.63, 0.88, 0],
      ['trunk5', 'trunk4', 2.6, 0.62, 0],
      ['trunk6', 'trunk5', 2.58, 0.4, 0],
      ['rimR', 'earR', 1.25, 2.4, 0.6],
      ['rimL', 'earL', 1.25, 2.4, -0.6],
    ],
  },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, paintElephant),
      o = { scale: 2.2, cap: 0.22 };
    S.mold = this.mold;
    S.loft(
      'trunk',
      'x',
      [
        [-1.76, 2.02, 1.82, 0.08],
        [-1.71, 2.2, 1.66, 0.24, 0.5],
        [-1.58, 2.44, 1.48, 0.41, 0.5],
        [-1.34, 2.72, 1.33, 0.53, 0.48, 1.8],
        [-1.05, 2.925, 1.3, 0.6, 0.46, 1.7],
        [-0.76, 2.985, 1.265, 0.66, 0.44, 1.65],
        [-0.4, 2.92, 1.24, 0.715, 0.41, 1.7],
        [-0.05, 2.87, 1.255, 0.735, 0.41, 1.75],
        [0.3, 2.905, 1.3, 0.71, 0.41, 1.7],
        [0.62, 3.02, 1.36, 0.65, 0.41, 1.6],
        [0.9, 3.07, 1.42, 0.59, 0.42, 1.6],
        [1.15, 3.0, 1.52, 0.51, 0.44, 1.7],
        [1.38, 2.86, 1.66, 0.41, 0.47],
        [1.55, 2.66, 1.86, 0.25, 0.5],
        [1.62, 2.46, 2.04, 0.1],
      ],
      { ...o, bones: ['pelvis', 'spine', 'chest'], soft: 0.45 },
    );
    S.loft(
      'neck',
      'perp',
      [
        [0.95, 2.3, 0.52, 0.6, 0.42],
        [1.25, 2.36, 0.52, 0.6, 0.43],
        [1.52, 2.42, 0.5, 0.56, 0.42],
        [1.8, 2.44, 0.42, 0.46, 0.38],
      ],
      { ...o, bones: ['chest', 'neck1', 'head'], soft: 0.2 },
    );
    S.loft(
      'head',
      'perp',
      [
        [1.4, 2.5, 0.36, 0.44, 0.33],
        [1.6, 2.535, 0.47, 0.52, 0.42],
        [1.83, 2.51, 0.505, 0.54, 0.455, 2.3, 2],
        [2.04, 2.41, 0.47, 0.5, 0.45, 2.4, 2],
        [2.22, 2.25, 0.385, 0.42, 0.39, 2.3, 2],
        [2.36, 2.06, 0.305, 0.32, 0.31, 2.1, 2],
        [2.45, 1.87, 0.25, 0.235, 0.25, 2, 2.4],
        [2.515, 1.67, 0.2, 0.175, 0.2, 2, 2.6],
        [2.555, 1.52, 0.168, 0.14, 0.163, 2, 2.6],
      ],
      { ...o, bones: ['head', 'trunk1'], soft: 0.12 },
    );
    S.loft(
      'nose',
      'perp',
      [
        [2.5, 1.72, 0.2, 0.175, 0.2, 2, 2.6],
        [2.575, 1.46, 0.178, 0.15, 0.172, 2, 2.8],
        [2.625, 1.2, 0.156, 0.132, 0.15, 2, 2.8],
        [2.64, 0.92, 0.136, 0.116, 0.131, 2, 2.8],
        [2.615, 0.66, 0.118, 0.1, 0.114, 2, 2.8],
        [2.585, 0.44, 0.102, 0.088, 0.1, 2, 2.6],
        [2.59, 0.27, 0.09, 0.078, 0.088, 2, 2.4],
        [2.625, 0.16, 0.08, 0.066, 0.075],
        [2.655, 0.115, 0.05, 0.045, 0.05],
      ],
      { ...o, bones: ['head', 'trunk1', 'trunk2', 'trunk3', 'trunk4', 'trunk5', 'trunk6'], soft: 0.1 },
    );
    S.loft(
      'chin',
      'perp',
      [
        [1.78, 2.1, 0.2, 0.22, 0.33],
        [1.98, 1.95, 0.2, 0.2, 0.25],
        [2.15, 1.82, 0.15, 0.13, 0.16],
        [2.29, 1.725, 0.09, 0.075, 0.085],
        [2.37, 1.68, 0.035, 0.035, 0.035],
      ],
      { ...o, bones: ['jaw'] },
    );
    S.loft(
      'fore',
      'y',
      [
        [2.78, 1.08, 0.66, 0.08, 0.3],
        [2.5, 1.3, 0.53, 0.18, 0.4],
        [2.15, 1.42, 0.52, 0.25, 0.455],
        [1.82, 1.4, 0.56, 0.265, 0.47],
        [1.52, 1.335, 0.635, 0.245, 0.46],
        [1.27, 1.285, 0.745, 0.218, 0.44],
        [1.0, 1.262, 0.795, 0.2, 0.43],
        [0.76, 1.252, 0.815, 0.193, 0.42],
        [0.58, 1.266, 0.8, 0.2, 0.42],
        [0.4, 1.248, 0.806, 0.194, 0.42],
        [0.22, 1.262, 0.785, 0.212, 0.42],
        [0.1, 1.288, 0.762, 0.234, 0.42, 2.3, 2.3],
        [0.03, 1.296, 0.758, 0.238, 0.42, 2.3, 2.3],
        [0, 1.27, 0.775, 0.225, 0.42, 2.3, 2.3],
      ],
      { ...o, mirror: true, bones: ['f#0', 'f#1', 'f#2', 'f#3', 'f#4'], soft: [0, 0.2, 0.2, 0.12, 0.06] },
    );
    S.loft(
      'hind',
      'y',
      [
        [2.76, -0.78, -1.24, 0.1, 0.26],
        [2.45, -0.56, -1.53, 0.23, 0.36],
        [2.08, -0.455, -1.72, 0.3, 0.41],
        [1.72, -0.455, -1.7, 0.305, 0.43],
        [1.42, -0.515, -1.62, 0.275, 0.43],
        [1.17, -0.6, -1.485, 0.238, 0.42],
        [0.92, -0.735, -1.385, 0.203, 0.41],
        [0.66, -0.84, -1.35, 0.18, 0.405],
        [0.46, -0.868, -1.372, 0.176, 0.4],
        [0.28, -0.855, -1.34, 0.186, 0.4],
        [0.12, -0.832, -1.318, 0.206, 0.4, 2.3, 2.3],
        [0.03, -0.822, -1.322, 0.212, 0.4, 2.3, 2.3],
        [0, -0.845, -1.305, 0.2, 0.4, 2.3, 2.3],
      ],
      { ...o, mirror: true, bones: ['h#0', 'h#1', 'h#2', 'h#3'], soft: [0, 0.22, 0.12, 0.06] },
    );
    S.fuse('trunk', 'neck', 0.3)
      .fuse('neck', 'head', 0.16)
      .fuse('trunk', 'fore', 0.16)
      .fuse('trunk', 'hind', 0.18)
      .fuse('head', 'chin', 0.1)
      .fuse('neck', 'fore', 0.16)
      .fuse('neck', 'chin', 0.12);
    S.brush([2.0, 2.66, 0.4], [0.16, 0.17, 0.16], -0.055)
      .brush([2.17, 2.42, 0.36], [0.17, 0.12, 0.14], 0.03)
      .brush([2.38, 1.98, 0.24], [0.15, 0.2, 0.13], 0.045)
      .brush([-0.55, 2.1, 0.72], [0.26, 0.5, 0.3], -0.05)
      .brush([0.5, 2.2, 0.7], [0.14, 0.6, 0.25], -0.035)
      .brush([1.72, 2.42, 0.42], [0.12, 0.4, 0.2], -0.04)
      .brush([-1.0, 2.86, 0.32], [0.25, 0.2, 0.22], 0.035);
    const R = [
        [28, 18],
        [13, 12],
        [6, 7],
      ][lod],
      n = [
        [5, 14],
        [3, 8],
        [1, 6],
      ][lod],
      h = [
        [18, 16],
        [8, 10],
        [4, 6],
      ][lod],
      L = [
        [24, 12],
        [[0, 2, 4, 6, 8, 10, 11, 13], 8],
        [[1, 4, 8, 12], 5],
      ][lod],
      N = [
        [26, 10],
        [10, 7],
        [4, 4],
      ][lod];
    S.skin('trunk', { rows: R[0], ring: R[1] })
      .skin('neck', { rows: n[0], ring: n[1] })
      .skin('head', { rows: h[0], ring: h[1], cap: lod > 1 })
      .skin('nose', { rows: N[0], ring: N[1] })
      .skin('fore', { rows: L[0], ring: L[1] })
      .skin('hind', { rows: lod === 1 ? [0, 2, 3, 5, 7, 8, 10, 12] : L[0], ring: L[1] });
    if (lod < 2) S.skin('chin', { rows: lod ? 3 : 7, ring: lod ? 6 : 10 });
    // ears shaped like the continent, a fold along the top edge
    const rim = new THREE.CatmullRomCurve3(
        [
          [1.74, 2.9],
          [1.5, 3.0],
          [1.15, 3.0],
          [0.82, 2.86],
          [0.64, 2.54],
          [0.7, 2.17],
          [0.92, 1.83],
          [1.22, 1.54],
          [1.44, 1.38],
          [1.65, 1.47],
          [1.86, 1.84],
        ].map(q => new THREE.Vector3(q[0], q[1], 0)),
      ),
      root = new THREE.CatmullRomCurve3(
        [
          [1.87, 2.8, 0.3],
          [1.83, 2.6, 0.37],
          [1.87, 2.3, 0.385],
          [1.95, 2.04, 0.32],
        ].map(q => new THREE.Vector3(...q)),
      ),
      A = new THREE.Vector3(),
      B = new THREE.Vector3();
    const ear = (u, v) => {
      rim.getPoint(v, A);
      root.getPoint(v, B);
      const k = Math.pow(u, 0.9),
        out = lerp(0.42, 0.76, Math.sin(Math.PI * Math.pow(v, 0.85)));
      return [
        lerp(B.x, A.x, k),
        lerp(B.y, A.y, k) + 0.018 * Math.sin(v * 21) * k * k,
        lerp(B.z, out, Math.pow(k, 0.6)) +
          Math.sin(Math.PI * k) * 0.035 +
          0.02 * Math.sin(v * 24 + k * 3) * k * k -
          0.09 * smooth(0.8, 1, u) * smooth(0.5, 0.15, v) * smooth(0, 0.1, v),
      ];
    };
    S.sheet('ear', [8, 4, 2][lod], [20, 9, 5][lod], ear, { bones: ['ear#', 'rim#'], mirror: true, thick: 0.012, across: true });
    if (lod < 2 && !this.mold)
      S.tube(
        'tusk',
        [
          [2.33, 1.95, 0.19],
          [2.5, 1.7, 0.25],
          [2.76, 1.46, 0.3],
          [3.03, 1.42, 0.3],
          [3.24, 1.53, 0.27],
          [3.33, 1.64, 0.245],
        ],
        t => 0.078 * (1 - t * 0.72) * (1 - smooth(0.93, 1, t) * 0.5),
        { bones: 'head', sides: lod ? 5 : 8, seg: lod ? 5 : 12, mirror: true, gloss: 0.55, group: 1 },
      );
    S.tube(
      'tail',
      [
        [-1.6, 2.32, 0],
        [-1.72, 2.08, 0],
        [-1.79, 1.7, 0],
        [-1.8, 1.3, 0],
        [-1.79, 0.92, 0],
      ],
      t => (t < 0.72 ? lerp(0.062, 0.026, t / 0.72) : lerp(0.026, 0.05, smooth(0.72, 0.84, t)) * (1 - 0.85 * smooth(0.88, 1, t))),
      { bones: ['tail1', 'tail2', 'tail3', 'tail4'], sides: lod ? 4 : 6, seg: [10, 5, 2][lod], squash: 0.6 },
    );
    if (lod < 2)
      S.ball('eye', [2.165, 2.28, 0.385], [0.042, 0.034, 0.022], { bones: 'head', seg: lod ? 5 : 8, rows: lod ? 4 : 6, mirror: true, gloss: 1 });
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig, { recip: false, ks: 0.22 }));
    const T = (P, a, yaw = 0, ph = 0) =>
      a.forEach((v, i) => P.rot('trunk' + (i + 1), v * DEG, yaw * (0.5 + i * 0.16) * Math.sin(ph - i * 0.45) * DEG));
    const E = (P, open, flap = 0, lag = 0) => {
      for (const [n, s] of [
        ['R', 1],
        ['L', -1],
      ]) {
        P.rot('ear' + n, 0, s * (open + flap) * DEG, 0);
        P.rot('rim' + n, 0, s * (lag - open * 0.12) * DEG, 0);
      }
    };
    const fan = (p, f, amp) => [amp * (0.5 + 0.5 * wave(p * f)), amp * 0.55 * wave(p * f - 0.2)];
    const base = { roll0: 7, roll1: -34, rollB: -46, sink: 0, drag: 0.5 };
    rig.clip(
      'walk',
      { frames: 40, seconds: 2.1, stride: 2.5 },
      gait(
        L,
        {
          ...base,
          falls: 'amble',
          S: 2.5,
          dh: 0.66,
          df: 0.66,
          lift: [0.17, 0.13],
          fold: [58, -16],
          shift: [-0.12, 0.1],
          bob: [0.022, 0.12, 2],
          pitch: [0.7, 0.1, 2],
          roll: [2, 0.3],
          yaw: [2.4, 0.05],
          sway: [0.045, 0.33],
          narrow: [0.72, 0.74],
          neck: [[-2, 1.6, 0.12, 2]],
          head: [0, 1.8, 0.2, 2],
          tail: { sway: 9 },
        },
        (p, P) => {
          const f = fan(p, 1, 15);
          E(P, 5, f[0], f[1]);
          T(P, [3 + 5 * wave(p * 2), 2 + 4 * wave(p * 2 - 0.1), 1 + 3 * wave(p * 2 - 0.2), 2, 6, 14], 8, p * 6.283);
        },
      ),
    );
    rig.clip(
      'trot',
      { frames: 32, seconds: 0.92, stride: 3.4 },
      gait(
        L,
        {
          ...base,
          falls: 'amble',
          S: 3.4,
          dh: 0.5,
          df: 0.48,
          lift: [0.3, 0.22],
          fold: [74, -26],
          shift: [-0.1, 0.12],
          bob: [0.045, 0.3, 2],
          pitch: [1.4, 0.05, 2],
          roll: [2.4, 0.28],
          yaw: [3, 0.02],
          sway: [0.05, 0.3],
          narrow: [0.6, 0.62],
          neck: [[5, 2, 0.1, 2]],
          head: [4, 2.4, 0.25, 2],
          tail: { up: [-34, -26, 14, 10], sway: 6 },
          ear: [0, 0],
        },
        (p, P) => {
          const f = fan(p, 2, 10);
          E(P, 26, f[0], f[1]);
          T(P, [34, 20, -8, -22, -34, -40], 5, p * 6.283);
        },
      ),
    );
    const P0 = (P, feet) =>
      stand(
        L,
        P,
        feet || [
          [0.08, 0],
          [-0.08, 0],
          [0.07, 0],
          [-0.07, 0],
        ],
      );
    const sway = (P, p, k = 1) => {
      P.off('spine', 0.03 * wave(p) * k, 0.008 * wave(p * 2 + 0.1), 0).rot('spine', 0, 0, 1 * DEG * wave(p) * k);
      for (let i = 1; i < 5; i++) P.rot('tail' + i, 0, (6 + i * 3) * DEG * wave(p * 4 - i * 0.12));
    };
    rig.clip('idle', { frames: 96, seconds: 10 }, (p, P) => {
      sway(P, p);
      const f = fan(p, 5, 24);
      E(P, 3, f[0], f[1]);
      P.rot('neck1', -2 * DEG, 5 * DEG * wave(p));
      P.rot('head', 1.5 * wave(p * 2) * DEG, 6 * DEG * wave(p + 0.06));
      T(P, [2 + 4 * wave(p * 2), 2 + 3 * wave(p * 2 - 0.1), 2, 4, 12 + 10 * wave(p * 3), 26 + 16 * wave(p * 3 - 0.1)], 9, p * 6.283 * 2);
      P0(P);
    });
    // feeding: sweep the grass, curl a bunch, swing it up and under into the mouth
    rig.clip('graze', { frames: 120, seconds: 9 }, (p, P) => {
      sway(P, p, 0.7);
      const f = fan(p, 4, 22);
      E(P, 3, f[0], f[1]);
      const q = (p * 2) % 1,
        up = key(q, [
          [0, 0],
          [0.42, 0],
          [0.62, 1],
          [0.8, 1],
          [1, 0],
        ]),
        grab = key(q, [
          [0, 0],
          [0.22, 0],
          [0.4, 1],
          [0.8, 1],
          [0.86, 0],
          [1, 0],
        ]),
        dn = [6 + 10 * (1 - grab) * wave(q * 2), 4, -2 - 4 * grab, -4 - 10 * grab, -4 - 42 * grab, 6 - 60 * grab],
        mo = [-6, -28, -41, -48, -50, -49];
      P.rot('neck1', (-6 + 5 * up) * DEG).rot('head', (-3 + 4 * up) * DEG, 4 * DEG * wave(p));
      P.rot('jaw', -(up * 9 + (1 - up) * 4 * Math.pow(0.5 + 0.5 * wave(p * 12), 2)) * DEG);
      T(
        P,
        dn.map((v, i) => lerp(v, mo[i], up)),
        7 * (1 - up),
        p * 6.283 * 2,
      );
      P0(P, [
        [0.1, 0],
        [-0.1, 0],
        [0.16, 0],
        [-0.12, 0],
      ]);
    });
    rig.clip('look', { frames: 24, seconds: 1, loop: false }, (p, P) => {
      const y = (0.5 - p) * 200 * DEG;
      P.rot('chest', 0, y * 0.08)
        .rot('neck1', 6 * DEG, y * 0.22)
        .rot('head', 4 * DEG, y * 0.3);
      E(P, 52, 0, 6);
      T(P, [14, 10, 0, -10, -24, -30], 0, 0);
      P0(P);
    });
    // drinking: draw it up, curl the trunk under, tip the head back and let it run in
    rig.clip('drink', { frames: 128, seconds: 11 }, (p, P) => {
      sway(P, p, 0.6);
      const f = fan(p, 4, 18);
      E(P, 3, f[0], f[1]);
      const up = key(p, [
          [0, 0],
          [0.44, 0],
          [0.6, 1],
          [0.84, 1],
          [1, 0],
        ]),
        sip = key(p, [
          [0, 0],
          [0.06, 1],
          [0.42, 1],
          [0.48, 0],
          [1, 0],
        ]),
        pour = key(p, [
          [0, 0],
          [0.58, 0],
          [0.66, 1],
          [0.82, 1],
          [0.9, 0],
          [1, 0],
        ]),
        g = wave(p * 7) * sip;
      P.off('spine', 0, -0.05 * (1 - up), -0.06 * (1 - up))
        .rot('spine', -1.6 * (1 - up) * DEG)
        .rot('neck1', (-13 + 19 * up + 5 * pour) * DEG)
        .rot('head', (-5 + 7 * up + 9 * pour) * DEG, 3 * DEG * wave(p));
      P.rot('jaw', -(3 + 15 * pour + 2 * up) * DEG);
      const dn = [17, -2, -3 + g * 1.4, -4 + g * 1.8, -6 - g * 2, 4 - g * 2],
        mo = [-10, -29, -40, -46, -48, -47];
      T(
        P,
        dn.map((v, i) => lerp(v, mo[i], up)),
        3 * (1 - up),
        p * 6.283 * 2,
      );
      P0(P, [
        [0.2, 0.02],
        [-0.06, 0.02],
        [0.12, 0],
        [-0.12, 0],
      ]);
    });
    // dust bath: gather it with the tip, then throw it up and back over the shoulders; ears out, a shake of the head as it settles
    rig.clip('dust', { frames: 128, seconds: 7.5, toss: [0.5, 0.6] }, (p, P) => {
      sway(P, p, 0.7);
      const get = key(p, [
          [0, 0],
          [0.1, 1],
          [0.34, 1],
          [0.4, 0],
          [1, 0],
        ]),
        curl = key(p, [
          [0, 0],
          [0.12, 0.2],
          [0.34, 1],
          [0.47, 1],
          [0.53, 0],
          [1, 0],
        ]),
        up = key(p, [
          [0, 0],
          [0.38, 0],
          [0.545, 1],
          [0.66, 1],
          [0.84, 0],
          [1, 0],
        ]),
        over = key(p, [
          [0, 0],
          [0.46, 0],
          [0.57, 1],
          [0.64, 0.86],
          [0.74, 0],
          [1, 0],
        ]),
        shake = key(p, [
          [0, 0],
          [0.7, 0],
          [0.76, 1],
          [0.88, 0.6],
          [0.97, 0],
          [1, 0],
        ]),
        w = wave(p * 9),
        s = wave(p * 5) * get;
      P.off('spine', 0, 0.015 * up, -0.05 * up)
        .rot('spine', 1.4 * up * DEG, 0, 0.9 * DEG * wave(p * 9) * shake)
        .rot('neck1', (-7 + 18 * up) * DEG, 3 * DEG * s)
        .rot('head', (-3 + 15 * up) * DEG, (5 * s + 0 * w) * DEG, 7 * w * shake * DEG);
      E(P, 6 + 34 * up + 16 * shake, 9 * w * shake + 3 * wave(p * 3), 14 * wave(p * 9 - 0.16) * shake);
      P.rot('jaw', -7 * up * DEG);
      const dn = [8 + 6 * s, 3 + 4 * s, 0, -4 - 8 * curl, -8 - 46 * curl, 2 - 66 * curl],
        hi = [58 + 14 * over, 34 + 12 * over, 26 + 16 * over, 20 + 24 * over, 12 + 34 * over - 60 * curl, 8 + 40 * over - 70 * curl];
      T(
        P,
        dn.map((v, i) => lerp(v, hi[i], up)),
        9 * get + 3 * shake,
        p * 6.283 * 5,
      );
      P0(P, [
        [0.12, 0],
        [-0.08, 0],
        [0.1, 0],
        [-0.12, 0],
      ]);
    });
    // trumpet: head thrown up, ears wide, trunk like a horn
    rig.clip('trumpet', { frames: 64, seconds: 3.6 }, (p, P) => {
      const u = key(p, [
          [0, 0],
          [0.18, 1],
          [0.72, 1],
          [1, 0],
        ]),
        v = Math.pow(u, 1.5),
        w = wave(p * 9) * u;
      P.off('spine', 0, 0.02 * u, -0.08 * u)
        .rot('spine', 2.5 * u * DEG)
        .rot('neck1', 13 * u * DEG)
        .rot('head', (12 * u + w * 1.2) * DEG, 8 * DEG * wave(p * 1) * u);
      E(P, 8 + 54 * u, w * 5, w * 8);
      P.rot('jaw', -14 * v * DEG);
      T(
        P,
        [62 * u, 34 * u, 22 * u + w * 3, 14 * u, 16 * u + w * 6, 24 * u + w * 10].map((q, i) => q + (1 - u) * 4),
        4 * u,
        p * 30,
      );
      for (let i = 1; i < 5; i++) P.rot('tail' + i, -16 * u * DEG * (i < 3 ? 1 : 0.2));
      P0(P, [
        [0.05, 0],
        [-0.05, 0],
        [0.14, 0],
        [-0.1, 0],
      ]);
    });
  },
};
/** a = 0 skin, 1 plain, b = dust (settles on backs and brows), mark = nearness to a toe */
function paintElephant(v, c) {
  const { part, y, ny } = v;
  c.set('#85786d');
  v.a = 0;
  v.b = clamp(0.2 + 0.45 * smooth(-0.1, 0.9, ny) + 0.28 * smooth(1.9, 2.9, y) + 0.12 * smooth(0.9, 0.2, y), 0, 1);
  ao(v, c, 0.9);
  if (part === 'ear') {
    v.b = v.face > 0 ? 0.3 : 0.12;
    c.set(v.face > 0 ? '#86766b' : '#9a7a6d');
    if (v.u > 0.8) c.lerp(_c.set('#b08a80'), (v.u - 0.8) * 1.2);
    c.multiplyScalar(lerp(0.72, 1, smooth(0, 0.3, v.u)));
  }
  if (part === 'tusk') {
    c.set('#efe2c6').lerp(_c.set('#a98a62'), smooth(0.3, 0, v.t) * 0.8);
    v.a = 1;
  }
  if (part === 'eye') {
    c.set('#20130c');
    v.a = 1;
  }
  if (part === 'tail' && v.t > 0.74) {
    c.set('#2b2320');
    v.a = 1;
  }
  if (part === 'fore' || part === 'hind') {
    c.multiplyScalar(lerp(0.74, 1, smooth(0, 0.5, y)));
    v.mark = smooth(0.2, 0.1, y);
  }
}

const calfJ = J => {
  const o = {},
    body = ([f, y]) => [f * 0.84, y];
  for (const k of ['spine', 'pelvis', 'chest']) o[k] = body(J[k]);
  o.neck = J.neck.map(q => CALF.pt('neck', q).slice(0, 2));
  o.head = CALF.pt('head', J.head).slice(0, 2);
  o.jaw = CALF.pt('chin', J.jaw).slice(0, 2);
  o.ear = CALF.pt('ear', J.ear);
  o.tail = J.tail.map(q => CALF.pt('tail', q).slice(0, 2));
  o.fore = J.fore.map(q => [q[0] - 0.17, q[1], q[2]]);
  o.hind = J.hind.map(q => [q[0] + 0.17, q[1], q[2]]);
  o.more = J.more.map(m => {
    const q = CALF.pt(m[0], [m[2], m[3], m[4]]);
    return [m[0], m[1], ...q];
  });
  return o;
};
const calf = {
  ...elephant,
  mold: CALF,
  J: calfJ(elephant.J),
  scale: 0.44,
  young: null,
  tip: ['trunk6', 0, 0.16, -2.53],
  habits: { ...elephant.habits, walk: 1.0 },
};

// ---------------------------------------------------------------- giraffe
const giraffe = {
  look: { marking: 'giraffe', fuzz: 0.5 },
  reach: [8, 38, 700],
  habits: { walk: 1.7, run: 10, trotAt: 3, runAt: 6.5, space: 4.2, half: 0.6, turn: 0.8, alarm: 70, flee: 16, size: [0.86, 1.08], weave: 0.6 },
  J: {
    spine: [0.05, 2.3],
    pelvis: [-0.35, 2.25],
    chest: [0.38, 2.35],
    neck: [
      [0.66, 2.62],
      [0.98, 3.2],
      [1.24, 3.82],
    ],
    head: [1.56, 4.58],
    jaw: [1.66, 4.5],
    ear: [1.545, 4.67, 0.085],
    tail: [
      [-0.82, 2.3],
      [-0.925, 2.02],
      [-0.955, 1.68],
      [-0.955, 1.35],
    ],
    fore: [
      [0.46, 2.7, 0.15],
      [0.78, 2.2, 0.2],
      [0.55, 1.88, 0.2],
      [0.625, 0.97, 0.18],
      [0.612, 0.25, 0.18],
      [0.72, 0, 0.18],
    ],
    hind: [
      [-0.55, 2.15, 0.16],
      [-0.36, 1.62, 0.2],
      [-0.745, 0.98, 0.182],
      [-0.725, 0.25, 0.18],
      [-0.61, 0, 0.18],
    ],
  },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, paintGiraffe),
      o = { scale: 1.5, cap: 0.14 };
    S.loft(
      'trunk',
      'x',
      [
        [-0.85, 2.26, 2.12, 0.04, 0.5],
        [-0.82, 2.335, 2.0, 0.12, 0.55],
        [-0.75, 2.405, 1.92, 0.19, 0.55],
        [-0.62, 2.475, 1.87, 0.255, 0.55, 1.8],
        [-0.45, 2.535, 1.83, 0.285, 0.52, 1.7],
        [-0.25, 2.595, 1.78, 0.3, 0.48, 1.7],
        [0, 2.675, 1.735, 0.325, 0.44, 1.7],
        [0.22, 2.775, 1.72, 0.33, 0.43, 1.6],
        [0.42, 2.88, 1.735, 0.312, 0.43, 1.45],
        [0.58, 2.945, 1.78, 0.275, 0.43, 1.4],
        [0.74, 2.92, 1.87, 0.23, 0.45, 1.5],
        [0.88, 2.8, 2.02, 0.165, 0.5],
        [0.965, 2.62, 2.22, 0.07, 0.5],
      ],
      { ...o, bones: ['pelvis', 'spine', 'chest'], soft: 0.3 },
    );
    S.loft(
      'neck',
      'perp',
      [
        [0.46, 2.4, 0.4, 0.42, 0.24],
        [0.68, 2.66, 0.35, 0.37, 0.215, 1.7, 2],
        [0.88, 2.98, 0.27, 0.275, 0.18, 1.7, 2],
        [1.04, 3.32, 0.215, 0.21, 0.152, 1.7, 2],
        [1.19, 3.68, 0.182, 0.172, 0.13, 1.8, 2],
        [1.33, 4.04, 0.158, 0.148, 0.115, 1.8, 2],
        [1.45, 4.36, 0.138, 0.128, 0.102, 1.9, 2],
        [1.55, 4.6, 0.105, 0.1, 0.088],
      ],
      { ...o, bones: ['chest', 'neck1', 'neck2', 'neck3', 'head'], soft: 0.24 },
    );
    S.loft(
      'head',
      'perp',
      [
        [1.5, 4.68, 0.05, 0.07, 0.06],
        [1.55, 4.655, 0.1, 0.115, 0.094],
        [1.62, 4.615, 0.118, 0.138, 0.112, 2.3, 2],
        [1.71, 4.57, 0.104, 0.148, 0.115, 2.4, 2],
        [1.82, 4.513, 0.086, 0.112, 0.09, 2.6, 2],
        [1.93, 4.455, 0.068, 0.078, 0.066, 2.6, 2.2],
        [2.03, 4.403, 0.062, 0.066, 0.057, 2.4, 2.2],
        [2.12, 4.356, 0.063, 0.066, 0.062, 2.2, 2.4],
        [2.18, 4.325, 0.05, 0.058, 0.052],
        [2.205, 4.31, 0.02, 0.028, 0.025],
      ],
      { bones: ['head'], cap: 0.06 },
    );
    S.loft(
      'fore',
      'y',
      [
        [2.74, 0.64, 0.38, 0.05, 0.12],
        [2.52, 0.79, 0.325, 0.105, 0.165],
        [2.3, 0.885, 0.34, 0.135, 0.192],
        [2.1, 0.87, 0.375, 0.138, 0.204],
        [1.93, 0.8, 0.405, 0.12, 0.2],
        [1.75, 0.745, 0.465, 0.098, 0.195],
        [1.55, 0.71, 0.51, 0.082, 0.19],
        [1.3, 0.692, 0.535, 0.069, 0.185],
        [1.1, 0.692, 0.545, 0.067, 0.182],
        [0.98, 0.71, 0.537, 0.073, 0.18],
        [0.88, 0.69, 0.55, 0.063, 0.18],
        [0.7, 0.662, 0.563, 0.049, 0.18],
        [0.42, 0.655, 0.565, 0.046, 0.18],
        [0.26, 0.672, 0.55, 0.057, 0.18],
        [0.17, 0.69, 0.578, 0.052, 0.18],
        [0.095, 0.728, 0.588, 0.064, 0.18, 2.4, 2.4],
        [0, 0.765, 0.588, 0.08, 0.18, 2.4, 2.4],
      ],
      { ...o, mirror: true, bones: ['f#0', 'f#1', 'f#2', 'f#3', 'f#4'], soft: [0, 0.14, 0.12, 0.08, 0.05] },
    );
    S.loft(
      'hind',
      'y',
      [
        [2.44, -0.3, -0.62, 0.05, 0.11],
        [2.26, -0.22, -0.8, 0.11, 0.165],
        [2.06, -0.185, -0.885, 0.14, 0.19],
        [1.86, -0.195, -0.88, 0.137, 0.2],
        [1.67, -0.265, -0.835, 0.118, 0.2],
        [1.48, -0.4, -0.8, 0.094, 0.195],
        [1.3, -0.52, -0.785, 0.074, 0.19],
        [1.15, -0.605, -0.822, 0.065, 0.185],
        [1.07, -0.638, -0.852, 0.064, 0.183],
        [0.96, -0.668, -0.838, 0.065, 0.182],
        [0.84, -0.68, -0.795, 0.052, 0.18],
        [0.62, -0.682, -0.776, 0.045, 0.18],
        [0.4, -0.678, -0.772, 0.044, 0.18],
        [0.26, -0.662, -0.787, 0.055, 0.18],
        [0.17, -0.64, -0.758, 0.05, 0.18],
        [0.095, -0.603, -0.75, 0.062, 0.18, 2.4, 2.4],
        [0, -0.57, -0.75, 0.076, 0.18, 2.4, 2.4],
      ],
      { ...o, mirror: true, bones: ['h#0', 'h#1', 'h#2', 'h#3'], soft: [0, 0.15, 0.09, 0.05] },
    );
    S.fuse('trunk', 'neck', 0.22).fuse('trunk', 'fore', 0.09).fuse('trunk', 'hind', 0.1).fuse('neck', 'head', 0.05).fuse('neck', 'fore', 0.1);
    S.brush([-0.42, 2.05, 0.3], [0.15, 0.22, 0.16], -0.03)
      .brush([0.38, 2.3, 0.3], [0.07, 0.4, 0.14], -0.018)
      .brush([1.7, 4.69, 0.06], [0.07, 0.05, 0.05], 0.018)
      .brush([1.68, 4.7, 0], [0.06, 0.06, 0.05], 0.022);
    const R = [
        [24, 14],
        [12, 10],
        [5, 6],
      ][lod],
      n = [
        [18, 12],
        [9, 8],
        [4, 6],
      ][lod],
      h = [
        [16, 12],
        [7, 8],
        [3, 6],
      ][lod],
      L = [
        [30, 8],
        [[0, 2, 4, 6, 9, 11, 13, 16], 6],
        [[1, 4, 9, 16], 4],
      ][lod];
    S.skin('trunk', { rows: R[0], ring: R[1] })
      .skin('neck', { rows: n[0], ring: n[1] })
      .skin('head', { rows: h[0], ring: h[1] })
      .skin('fore', { rows: L[0], ring: L[1] })
      .skin('hind', { rows: L[0], ring: L[1] });
    const e = rig.J.ear;
    if (lod < 2)
      S.sheet(
        'ear',
        lod ? 2 : 4,
        lod ? 2 : 6,
        (u, v) => {
          const w = 0.045 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v * 0.97 + 0.03, 0, 1), 0.7)), 0.85) + 0.003,
            a = (u - 0.5) * 2.7;
          return [e[0] - 0.05 * v - 0.01 + (Math.cos(a) - 0.7) * w * 0.8, e[1] + 0.015 * v + Math.sin(a) * w, e[2] - 0.025 + 0.235 * v];
        },
        { bones: 'ear#', mirror: true },
      );
    S.tube(
      'horn',
      [
        [1.6, 4.7, 0.045],
        [1.575, 4.8, 0.056],
        [1.545, 4.9, 0.066],
        [1.53, 4.945, 0.07],
      ],
      t => (t < 0.7 ? lerp(0.032, 0.02, t / 0.7) : 0.02 + 0.013 * Math.sin(((t - 0.7) / 0.3) * 2.6)),
      { bones: 'head', sides: [7, 5, 3][lod], seg: [8, 4, 1][lod], mirror: true },
    );
    const cv = new THREE.CatmullRomCurve3(
        [
          [0.54, 2.93],
          [0.72, 3.03],
          [0.8, 3.2],
          [0.94, 3.5],
          [1.1, 3.88],
          [1.25, 4.24],
          [1.38, 4.56],
          [1.45, 4.71],
        ].map(q => new THREE.Vector3(0, q[1], -q[0])),
      ),
      P = new THREE.Vector3(),
      T = new THREE.Vector3();
    S.sheet(
      'mane',
      1,
      [16, 8, 3][lod],
      (u, v) => {
        cv.getPoint(v, P);
        cv.getTangent(v, T);
        const k = u * 0.085 * Math.pow(Math.sin(Math.PI * clamp(v * 0.94 + 0.05, 0, 1)), 0.4) - 0.03;
        return [-P.z - T.y * k, P.y - T.z * k, 0];
      },
      { bones: ['chest', 'neck1', 'neck2', 'neck3', 'head'], thick: 0.013 },
    );
    S.tube(
      'tail',
      [
        [-0.8, 2.33, 0],
        [-0.89, 2.15, 0],
        [-0.945, 1.85, 0],
        [-0.955, 1.5, 0],
        [-0.95, 1.18, 0],
        [-0.945, 0.85, 0],
      ],
      t => (t < 0.6 ? lerp(0.036, 0.013, t / 0.6) : lerp(0.013, 0.042, smooth(0.6, 0.8, t)) * (1 - smooth(0.85, 1, t) * 0.8)),
      { bones: ['tail1', 'tail2', 'tail3', 'tail4'], sides: lod ? 4 : 6, seg: [11, 5, 2][lod] },
    );
    if (lod < 2)
      S.ball('eye', [1.705, 4.612, 0.108], [0.03, 0.024, 0.016], { bones: 'head', seg: lod ? 5 : 8, rows: lod ? 4 : 6, mirror: true, gloss: 1 });
    if (!lod) S.ball('nostril', [2.135, 4.385, 0.05], [0.02, 0.012, 0.012], { bones: 'head', seg: 6, rows: 4, mirror: true, rot: -0.5 });
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig, { ks: 0.25 }));
    standing(rig, L, {
      neckDown: [-6, 6, 10],
      headDown: 22,
      muzzle: [2.2, 4.3],
      mouthAt: 4.4,
      up: [6, 3, 2],
      headUp: -2,
      split: 0.1,
      drop: 0,
      idleNeck: [-7, -3, 0],
      turnShare: [0.6, 1, 1.2],
      lean: 0,
    });
    // acacia browsing: neck stretched up and out, short tugs, head tilted into the branch
    const sw = (p, P) => {
      for (let i = 1; i < 5; i++) P.rot('tail' + i, 0, (5 + i * 5) * DEG * wave(p * 6 - i * 0.13) * (0.3 + 0.7 * wave(p) ** 2));
    };
    rig.clip('graze', { frames: 120, seconds: 12 }, (p, P) => {
      const a = key(p, [
          [0, 0],
          [0.1, 1],
          [0.42, 1],
          [0.52, 0.2],
          [0.62, 1.25],
          [0.9, 1.25],
          [1, 0],
        ]),
        tug = Math.pow(0.5 + 0.5 * wave(p * 14), 3) * smooth(0.5, 1, a),
        y = (12 * wave(p) + 8 * wave(p * 2 + 0.1)) * DEG;
      P.rot('neck1', (-9 + 10 * a) * DEG, y * 0.3)
        .rot('neck2', (-3 + 5 * a) * DEG, y * 0.3)
        .rot('neck3', 5 * a * DEG, y * 0.3)
        .rot('head', (-2 + 24 * a - tug * 7) * DEG, y * 0.4 + tug * 0.05, tug * 4 * DEG);
      P.rot('jaw', -5 * DEG * Math.pow(0.5 + 0.5 * wave(p * 22), 2));
      const f = pulse(p, 0.3, 0.02) - pulse(p, 0.7, 0.02);
      P.rot('earR', 0, 0, 18 * f * DEG).rot('earL', 0, 0, 18 * f * DEG);
      sw(p, P);
      stand(L, P, [
        [0.06, 0],
        [-0.06, 0],
        [0.1, 0],
        [-0.08, 0],
      ]);
    });
    rig.clip(
      'walk',
      { frames: 40, seconds: 1.95, stride: 3.2 },
      gait(L, {
        falls: [0, 0.5, 0.13, 0.63],
        S: 3.2,
        dh: 0.67,
        df: 0.67,
        lift: [0.17, 0.14],
        fold: [46, 0],
        shift: [-0.12, 0.14],
        bob: [0.02, 0.08, 2],
        pitch: [0.8, 0.14, 2],
        roll: [2.6, 0.28],
        yaw: [2.2, 0.05],
        sway: [0.05, 0.32],
        narrow: [0.7, 0.74],
        neck: [
          [-9, 3, 0.16, 2],
          [-3, 1.4, 0.2, 2],
          [0, 1, 0.24, 2],
        ],
        head: [4, 3.6, 0.4, 2],
        roll0: 3,
        roll1: -40,
        rollB: -92,
        tail: { sway: 8 },
      }),
    );
    rig.clip(
      'trot',
      { frames: 36, seconds: 0.9, stride: 4.4 },
      gait(L, {
        falls: [0, 0.12, 0.42, 0.56],
        S: 4.4,
        dh: 0.4,
        df: 0.4,
        lift: [0.38, 0.3],
        fold: [74, 0],
        shift: [-0.08, 0.2],
        bob: [0.06, 0.84],
        pitch: [3.4, 0.1],
        flex: [4, 0.95, 0],
        neck: [
          [-13, 7, 0.92],
          [-5, 2, 0.95],
          [0, 0],
        ],
        head: [8, 6, 0.42],
        narrow: [0.62, 0.95],
        tail: { up: [-20, -16, -8, 10], sway: 8 },
      }),
    );
    // the slow rocking gallop: hind feet swing wide and land outside the front ones, neck pumping
    rig.clip(
      'gallop',
      { frames: 40, seconds: 0.66, stride: 6.6 },
      gait(L, {
        falls: [0, 0.07, 0.43, 0.55],
        S: 6.6,
        dh: 0.29,
        df: 0.28,
        lift: [0.5, 0.4],
        fold: [92, 4],
        shift: [-0.1, 0.26],
        bob: [0.1, 0.84],
        pitch: [5, 0.08],
        flex: [6, 0.95, 0],
        neck: [
          [-19, 10, 0.93],
          [-7, 3, 0.97],
          [-1, 2, 1],
        ],
        head: [13, 8, 0.43],
        narrow: [0.5, 1.35],
        drag: 0.22,
        tail: { up: [-46, -40, -24, 20], sway: 10, bob: 10 },
        ear: [0, 18],
      }),
    );
  },
};
/** a: 0 patches, 1 plain. b: how full the patches are (they thin out down the legs and on the face) */
function paintGiraffe(v, c) {
  const { f, y, part } = v;
  c.set('#ecd8b0');
  v.a = 0;
  v.b = smooth(0.72, 1.35, y);
  if (part === 'fore' || part === 'hind') c.lerp(_c.set('#f0e2c4'), smooth(1.2, 0.4, y));
  const hd = smooth(0.1, 0.8, v.mix.head || 0);
  if (hd > 0 && part !== 'trunk') {
    const d = (f - 1.52) * 0.885 - (y - 4.66) * 0.465;
    v.b = lerp(v.b, 0.8 * smooth(0.2, 0.02, d), hd);
    _d.set('#dcbd90')
      .lerp(_c.set('#b98a5c'), smooth(0.1, 0.8, v.ny) * 0.6)
      .lerp(_c.set('#8f7768'), smooth(0.42, 0.62, d) * 0.75);
    c.lerp(_d, hd);
  }
  if (part === 'mane') {
    v.a = 1;
    c.set('#8a4a24').lerp(_c.set('#5d2f18'), v.u);
  }
  if (part === 'horn') {
    v.a = 1;
    c.set('#c89a68');
    if (v.t > 0.72) c.set('#2a1b14');
  }
  if (part === 'ear') {
    v.a = 1;
    c.set(v.face > 0 ? '#e9d6b4' : '#f3e6cf');
    if (v.face < 0) c.lerp(_c.set('#7a5a45'), 0.5 * smooth(0.5, 0.2, Math.abs(v.u - 0.5) * 2));
  }
  if (part === 'tail') {
    v.a = 1;
    c.set(v.t > 0.6 ? '#221712' : '#cfa877');
  }
  if (part === 'eye' || part === 'nostril') {
    v.a = 1;
    c.set('#170e09');
  }
  if (y < 0.09 && (part === 'fore' || part === 'hind')) {
    v.a = 1;
    c.set('#5a4a3c');
  }
  if (part !== 'eye' && part !== 'ear') ao(v, c);
}

// ---------------------------------------------------------------- impala, and Thomson's gazelle from the same drawing
const impala = {
  look: { marking: 'bands', fuzz: 0.7, uniforms: { uTop: '#a4582c', uMid: '#d29c66', uLow: '#f5e9d2', uMark: '#17100c' } },
  reach: [17, 75, 1500],
  habits: { walk: 1.1, run: 13, trotAt: 2, runAt: 4.4, space: 1.9, half: 0.35, turn: 3, alarm: 60, flee: 30, leap: 0.34, size: [0.93, 1.05] },
  variants: (r, i) => ({ hide: i % 9 === 0 ? 0 : 1, s: i % 9 === 0 ? 1.06 : 0.95 }),
  J: {
    spine: [0.02, 0.76],
    pelvis: [-0.18, 0.79],
    chest: [0.16, 0.76],
    neck: [
      [0.4, 0.84],
      [0.505, 0.96],
      [0.585, 1.08],
    ],
    head: [0.645, 1.22],
    jaw: [0.68, 1.19],
    ear: [0.63, 1.28, 0.04],
    tail: [
      [-0.505, 0.82],
      [-0.56, 0.75],
      [-0.58, 0.65],
    ],
    fore: [
      [0.26, 0.83, 0.06],
      [0.42, 0.665, 0.082],
      [0.275, 0.55, 0.086],
      [0.327, 0.295, 0.075],
      [0.322, 0.1, 0.075],
      [0.376, 0, 0.075],
    ],
    hind: [
      [-0.3, 0.765, 0.07],
      [-0.185, 0.565, 0.09],
      [-0.462, 0.355, 0.078],
      [-0.446, 0.105, 0.075],
      [-0.38, 0, 0.075],
    ],
  },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, paintImpala.bind(this)),
      o = { scale: 0.7, cap: 0.06 };
    S.loft(
      'trunk',
      'x',
      [
        [-0.535, 0.785, 0.71, 0.02, 0.5],
        [-0.518, 0.835, 0.665, 0.055, 0.55],
        [-0.46, 0.89, 0.62, 0.1, 0.55],
        [-0.36, 0.928, 0.592, 0.13, 0.54, 1.9],
        [-0.22, 0.925, 0.574, 0.14, 0.5, 1.8],
        [-0.05, 0.902, 0.545, 0.15, 0.46, 1.8],
        [0.1, 0.897, 0.53, 0.148, 0.44, 1.8],
        [0.22, 0.912, 0.534, 0.133, 0.43, 1.6],
        [0.32, 0.92, 0.55, 0.112, 0.43, 1.5],
        [0.41, 0.9, 0.588, 0.09, 0.45, 1.6],
        [0.48, 0.852, 0.645, 0.064, 0.5],
        [0.515, 0.79, 0.705, 0.026, 0.5],
      ],
      { ...o, bones: ['pelvis', 'spine', 'chest'], soft: 0.14 },
    );
    S.loft(
      'neck',
      'perp',
      [
        [0.29, 0.74, 0.15, 0.16, 0.085],
        [0.41, 0.835, 0.13, 0.135, 0.072, 1.7, 2],
        [0.5, 0.94, 0.092, 0.096, 0.055, 1.8, 2],
        [0.565, 1.04, 0.072, 0.07, 0.045],
        [0.615, 1.14, 0.062, 0.056, 0.041],
        [0.655, 1.22, 0.046, 0.042, 0.036],
      ],
      { ...o, bones: ['chest', 'neck1', 'neck2', 'neck3', 'head'], soft: 0.07 },
    );
    S.loft(
      'head',
      'perp',
      [
        [0.622, 1.28, 0.022, 0.034, 0.028],
        [0.652, 1.26, 0.044, 0.054, 0.045],
        [0.697, 1.228, 0.046, 0.063, 0.05, 2.3, 2],
        [0.738, 1.197, 0.037, 0.05, 0.038, 2.4, 2],
        [0.778, 1.167, 0.028, 0.034, 0.027, 2.3, 2],
        [0.815, 1.139, 0.026, 0.029, 0.0245, 2.2, 2.2],
        [0.838, 1.122, 0.019, 0.021, 0.019],
        [0.846, 1.116, 0.008, 0.01, 0.009],
      ],
      { bones: ['head'], scale: 0.5, cap: 0.03 },
    );
    S.loft(
      'fore',
      'y',
      [
        [0.87, 0.33, 0.2, 0.024, 0.05],
        [0.78, 0.43, 0.178, 0.043, 0.073],
        [0.69, 0.475, 0.18, 0.054, 0.083],
        [0.61, 0.452, 0.196, 0.052, 0.087],
        [0.55, 0.407, 0.222, 0.043, 0.086],
        [0.48, 0.373, 0.26, 0.032, 0.081],
        [0.4, 0.355, 0.286, 0.0245, 0.078],
        [0.335, 0.353, 0.297, 0.0215, 0.076],
        [0.295, 0.359, 0.295, 0.0235, 0.075],
        [0.25, 0.346, 0.302, 0.017, 0.075],
        [0.17, 0.342, 0.306, 0.014, 0.075],
        [0.105, 0.346, 0.302, 0.0168, 0.075],
        [0.075, 0.355, 0.309, 0.0152, 0.075],
        [0.042, 0.372, 0.319, 0.0175, 0.075, 2.3, 2.3],
        [0, 0.392, 0.322, 0.021, 0.075, 2.3, 2.3],
      ],
      { ...o, mirror: true, bones: ['f#0', 'f#1', 'f#2', 'f#3', 'f#4'], soft: [0, 0.05, 0.04, 0.03, 0.018], scale: 0.4 },
    );
    S.loft(
      'hind',
      'y',
      [
        [0.88, -0.21, -0.38, 0.035, 0.055],
        [0.79, -0.155, -0.5, 0.06, 0.078],
        [0.7, -0.138, -0.543, 0.069, 0.087],
        [0.61, -0.148, -0.535, 0.065, 0.09],
        [0.53, -0.2, -0.502, 0.052, 0.088],
        [0.46, -0.282, -0.487, 0.038, 0.084],
        [0.4, -0.348, -0.503, 0.029, 0.08],
        [0.367, -0.385, -0.527, 0.0262, 0.078],
        [0.335, -0.41, -0.527, 0.026, 0.077],
        [0.29, -0.425, -0.501, 0.02, 0.076],
        [0.2, -0.425, -0.469, 0.0155, 0.075],
        [0.11, -0.42, -0.469, 0.0185, 0.075],
        [0.08, -0.405, -0.453, 0.0162, 0.075],
        [0.042, -0.386, -0.441, 0.018, 0.075, 2.3, 2.3],
        [0, -0.364, -0.436, 0.0215, 0.075, 2.3, 2.3],
      ],
      { ...o, mirror: true, bones: ['h#0', 'h#1', 'h#2', 'h#3'], soft: [0, 0.055, 0.035, 0.018], scale: 0.4 },
    );
    S.fuse('trunk', 'neck', 0.07).fuse('trunk', 'fore', 0.035).fuse('trunk', 'hind', 0.045).fuse('neck', 'head', 0.02).fuse('neck', 'fore', 0.03);
    S.brush([-0.22, 0.68, 0.13], [0.08, 0.1, 0.07], -0.016).brush([-0.3, 0.87, 0.1], 0.05, 0.008);
    const R = [
        [22, 12],
        [11, 8],
        [5, 6],
      ][lod],
      n = [
        [14, 10],
        [6, 7],
        [2, 5],
      ][lod],
      h = [
        [12, 10],
        [6, 7],
        [2, 5],
      ][lod],
      L = [
        [26, 7],
        [[0, 2, 4, 6, 8, 10, 12, 14], 5],
        [[1, 4, 8, 14], 4],
      ][lod];
    S.skin('trunk', { rows: R[0], ring: R[1] })
      .skin('neck', { rows: n[0], ring: n[1] })
      .skin('head', { rows: h[0], ring: h[1] })
      .skin('fore', { rows: L[0], ring: L[1], thin: 0.7 })
      .skin('hind', { rows: L[0], ring: L[1], thin: 0.7 });
    const e = rig.J.ear;
    if (lod < 2)
      S.sheet(
        'ear',
        2,
        lod ? 2 : 5,
        (u, v) => {
          const w = 0.03 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v * 0.97 + 0.03, 0, 1), 0.8)), 0.85) + 0.002,
            a = (u - 0.5) * 2.6;
          return [
            e[0] - 0.035 * v + (Math.cos(a) - 0.75) * w * 0.8,
            e[1] - 0.02 + 0.125 * v + Math.sin(a) * w * 0.5,
            e[2] - 0.01 + 0.085 * v + Math.sin(a) * w * -0.7,
          ];
        },
        { bones: 'ear#', mirror: true },
      );
    S.tube('horn', this.horns, t => 0.0175 * Math.pow(1 - t, 0.75) * (1 + (lod ? 0 : 0.09 * Math.sin(t * 95) * (1 - t))) + 0.002, {
      bones: 'head',
      sides: [6, 4, 3][lod],
      seg: [34, 8, 4][lod],
      mirror: true,
      group: 1,
      thin: 0.6,
    });
    S.tube(
      'tail',
      [
        [-0.5, 0.835, 0],
        [-0.545, 0.775, 0],
        [-0.572, 0.68, 0],
        [-0.575, 0.57, 0],
      ],
      t => (t < 0.5 ? 0.017 : 0.021) * (1 - smooth(0.8, 1, t) * 0.75),
      { bones: ['tail1', 'tail2', 'tail3'], sides: 4, seg: [6, 3, 1][lod] },
    );
    if (lod < 2)
      S.ball('eye', [0.7, 1.248, 0.046], [0.0145, 0.0125, 0.007], { bones: 'head', seg: lod ? 4 : 7, rows: lod ? 3 : 5, mirror: true, gloss: 1 });
    return S;
  },
  horns: [
    [0.665, 1.295, 0.024],
    [0.645, 1.36, 0.042],
    [0.6, 1.45, 0.092],
    [0.562, 1.55, 0.118],
    [0.558, 1.65, 0.108],
    [0.585, 1.745, 0.088],
  ],
  clips(rig) {
    const L = (this.legs = new Legs(rig, { ks: 0.32 }));
    standing(rig, L, { neckDown: [-62, -34, -16], headDown: -34, muzzle: [0.845, 1.112], up: [7, 3, 2], split: 0.16, drop: 0.015, tailUp: -6 });
    rig.clip(
      'walk',
      { frames: 32, seconds: 0.95, stride: 1.12 },
      gait(L, {
        falls: 'walk',
        S: 1.12,
        dh: 0.62,
        df: 0.61,
        lift: [0.075, 0.07],
        fold: [52, 0],
        shift: [-0.05, 0.07],
        bob: [0.008, 0.1, 2],
        roll: [1.4, 0.25],
        yaw: [2, 0.05],
        narrow: [0.6, 0.62],
        neck: [
          [-7, 2.4, 0.1, 2],
          [-3, 1.5, 0.1, 2],
          [0, 0],
        ],
        head: [3, 2.6, 0.24, 2],
        tail: { sway: 14 },
      }),
    );
    rig.clip(
      'trot',
      { frames: 24, seconds: 0.52, stride: 1.75 },
      gait(L, {
        falls: 'trot',
        S: 1.75,
        dh: 0.4,
        df: 0.39,
        lift: [0.17, 0.14],
        fold: [88, 0],
        shift: [-0.02, 0.04],
        bob: [0.026, 0.36, 2],
        neck: [
          [2, 1.4, 0.4, 2],
          [0, 0],
          [0, 0],
        ],
        head: [0, 0],
        narrow: [0.45, 0.5],
        tail: { up: [-40, -20, 0], sway: 8 },
      }),
    );
    rig.clip(
      'gallop',
      { frames: 32, seconds: 0.35, stride: 4.4 },
      gait(L, {
        falls: 'rotary',
        S: 4.4,
        dh: 0.165,
        df: 0.16,
        lift: [0.25, 0.24],
        fold: [112, 14],
        shift: [-0.02, 0.07],
        bob: [0.05, 0.8, 1],
        pitch: [7, 0.02],
        flex: [15, 0.93, 3],
        neck: [
          [-18, 6, 0.9],
          [-6, 4, 0.92],
          [0, 2, 0.95],
        ],
        head: [12, 6, 0.5],
        narrow: [0.35, 0.45],
        tail: { up: [-60, -24, -6], sway: 6 },
        ear: [0, 26],
        drag: 0.16,
      }),
    );
    // the leap: both hind feet drive, forelegs fold, a second of flight, down on the front feet
    const air = p => {
      const u = (p - 0.17) / 0.56;
      return u > 0 && u < 1 ? 4 * u * (1 - u) * 1.05 : 0;
    };
    rig.clip(
      'leap',
      { frames: 40, seconds: 0.66, stride: 7.4 },
      gait(L, {
        falls: [0, 0.02, 0.73, 0.77],
        S: 7.4,
        dh: 0.16,
        df: 0.125,
        lift: [0.2, 0.1],
        fold: [118, 10],
        shift: [0.0, 0.04],
        air,
        pitch: [13, 0.22],
        flex: [12, 0.98, 0],
        neck: [
          [-2, 8, 0.3],
          [2, 4, 0.3],
          [0, 0],
        ],
        head: [2, 9, 0.75],
        narrow: [0.35, 0.45],
        tail: { up: [-78, -20, 0] },
        ear: [0, 22],
        drag: 0.1,
      }),
    );
  },
};
/** a: 1 plain. b: height band (belly, flank, back). mark: dark stripes on the rump, tufts above the hind hooves */
function paintImpala(v, c) {
  const { f, y, part, x, mix } = v,
    ax = Math.abs(x),
    leg = (mix.fore || 0) + (mix.hind || 0);
  c.set('#ffffff');
  v.a = 0;
  v.mark = -0.05;
  const belly = 0.575 + 0.03 * smooth(0.3, 0.5, f) + 0.05 * smooth(-0.1, -0.3, f),
    back = 0.792 + 0.03 * smooth(-0.2, -0.5, f) + 0.05 * smooth(0.1, 0.4, f);
  // body: by height. legs: tan outside, pale inside. neck: by how far a point faces back or toward the throat. They blend exactly as the shapes do.
  let b = y < back ? lerp(0.33, 0.66, (y - belly) / (back - belly)) : Math.min(0.95, 0.66 + (y - back) * 2);
  const inside = smooth(-0.1, -0.5, v.nx * Math.sign(x || 1));
  b = lerp(b, lerp(Math.max(b, 0.46), 0.2, inside * smooth(0.66, 0.56, y)), smooth(0.15, 0.7, leg));
  if (y < 0.5) b = lerp(b, lerp(0.5, 0.2, inside), smooth(0.5, 0.42, y));
  const nb = v.nz * 0.85 + v.ny * 0.5,
    nk = lerp(lerp(0.46, 0.86, smooth(-0.1, 0.55, nb)), 0.18, smooth(-0.62, -0.86, nb));
  b = lerp(b, nk, smooth(0.25, 0.85, (mix.neck || 0) + (mix.head || 0)));
  if (part === 'trunk' || part === 'hind')
    v.mark = 0.008 - Math.abs(ax - 0.045 - (y - 0.7) * 0.05) - Math.max(0, f + 0.47) * 2 - Math.max(0, 0.58 - y);
  if (part === 'head') {
    b = lerp(b, lerp(0.45, 0.85, smooth(-0.1, 0.5, v.ny)), smooth(0.63, 0.66, f));
    if (v.ny < -0.35) b = 0.15;
    if (Math.hypot(f - 0.7, y - 1.268) < 0.022) b = 0.1;
    if (f > 0.81) b = 0.2;
    if (f > 0.838) v.mark = 0.01;
  }
  if (part === 'hind' && y < 0.15 && y > 0.06 && v.nz > 0.2) v.mark = 0.01;
  if (part === 'horn') {
    v.a = 1;
    c.set('#3a2f28').lerp(_c.set('#14100d'), v.t);
  }
  if (part === 'ear') {
    v.a = 1;
    c.set(v.face > 0 ? '#c08a58' : '#f3e4cf');
    if (v.t > 0.78) c.set('#1a120e');
  }
  if (part === 'tail') {
    v.a = 1;
    c.set(v.nz < 0 || v.t > 0.8 ? '#f6ead6' : '#2a1a12');
  }
  if (part === 'eye') {
    v.a = 1;
    c.set('#120b07');
  }
  if ((part === 'fore' || part === 'hind') && y < 0.04) {
    v.a = 1;
    c.set('#1d1613');
  }
  v.b = b;
  if (part !== 'eye') ao(v, c, 0.8);
}
const gazelle = {
  ...impala,
  look: { marking: 'gazelle', fuzz: 0.7, uniforms: { uTop: '#ab6430', uMid: '#cf9558', uLow: '#f7eedb', uMark: '#17100c' } },
  scale: 0.76,
  habits: { ...impala.habits, run: 14, leap: 0.18, size: [0.92, 1.05] },
  variants: (r, i) => ({ hide: 0, s: i % 3 ? 0.95 : 1.03 }),
  horns: [
    [0.665, 1.295, 0.022],
    [0.64, 1.375, 0.03],
    [0.6, 1.46, 0.042],
    [0.575, 1.54, 0.052],
    [0.578, 1.605, 0.055],
  ],
};

// ---------------------------------------------------------------- Cape buffalo
const buffalo = {
  look: { marking: 'dust', fuzz: 0.45, rough: 0.8, uniforms: { uDust: '#8a4d33' } },
  reach: [13, 58, 1000],
  habits: { walk: 1.1, run: 9, trotAt: 2.4, runAt: 4.6, space: 2.7, half: 0.8, turn: 1.4, alarm: 70, flee: 18, size: [0.92, 1.07] },
  J: {
    spine: [0.05, 1.15],
    pelvis: [-0.38, 1.2],
    chest: [0.36, 1.18],
    neck: [
      [0.88, 1.22],
      [1.16, 1.27],
    ],
    head: [1.4, 1.33],
    jaw: [1.48, 1.18],
    ear: [1.36, 1.36, 0.13],
    tail: [
      [-0.99, 1.3],
      [-1.07, 1.1],
      [-1.09, 0.88],
      [-1.09, 0.7],
    ],
    fore: [
      [0.56, 1.38, 0.17],
      [0.86, 1.05, 0.24],
      [0.55, 0.87, 0.25],
      [0.606, 0.45, 0.23],
      [0.6, 0.165, 0.23],
      [0.712, 0, 0.23],
    ],
    hind: [
      [-0.62, 1.17, 0.18],
      [-0.4, 0.8, 0.25],
      [-0.83, 0.49, 0.23],
      [-0.82, 0.165, 0.23],
      [-0.7, 0, 0.23],
    ],
  },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, paintBuffalo),
      o = { scale: 1.3, cap: 0.12 };
    S.mold = {
      row: (part, plane, r) => {
        if (plane !== 'y') return r;
        r = r.slice();
        const k = lerp(1.2, 1.04, smooth(0.5, 1, r[0])),
          m = (r[1] + r[2]) / 2;
        r[1] = m + (r[1] - m) * k;
        r[2] = m + (r[2] - m) * k;
        r[3] *= k;
        return r;
      },
      pt: (_, p) => p,
    };
    S.loft(
      'trunk',
      'x',
      [
        [-1.03, 1.24, 1.1, 0.04, 0.5],
        [-1.0, 1.32, 1.0, 0.14, 0.52],
        [-0.9, 1.4, 0.92, 0.25, 0.53],
        [-0.72, 1.462, 0.86, 0.335, 0.52, 1.8],
        [-0.5, 1.48, 0.82, 0.365, 0.5, 1.7],
        [-0.2, 1.462, 0.765, 0.4, 0.46, 1.7],
        [0.1, 1.478, 0.735, 0.415, 0.44, 1.7],
        [0.4, 1.55, 0.73, 0.4, 0.43, 1.6],
        [0.62, 1.585, 0.75, 0.355, 0.43, 1.5],
        [0.82, 1.545, 0.79, 0.295, 0.44, 1.6],
        [0.98, 1.44, 0.87, 0.21, 0.47],
        [1.07, 1.3, 0.98, 0.09, 0.5],
      ],
      { ...o, bones: ['pelvis', 'spine', 'chest'], soft: 0.25 },
    );
    S.loft(
      'neck',
      'perp',
      [
        [0.7, 1.15, 0.36, 0.37, 0.26],
        [0.95, 1.2, 0.305, 0.335, 0.225, 1.8, 2],
        [1.18, 1.265, 0.235, 0.265, 0.185, 1.9, 2],
        [1.38, 1.32, 0.165, 0.19, 0.145],
      ],
      { ...o, bones: ['chest', 'neck1', 'neck2', 'head'], soft: 0.13 },
    );
    S.loft(
      'head',
      'perp',
      [
        [1.34, 1.42, 0.07, 0.13, 0.1],
        [1.41, 1.357, 0.115, 0.195, 0.152, 2.4, 2],
        [1.51, 1.268, 0.1, 0.19, 0.152, 2.6, 2],
        [1.61, 1.18, 0.09, 0.142, 0.118, 2.6, 2.2],
        [1.7, 1.1, 0.086, 0.11, 0.102, 2.5, 2.4],
        [1.772, 1.037, 0.086, 0.104, 0.11, 2.4, 2.4],
        [1.82, 0.995, 0.068, 0.084, 0.095, 2.4, 2.4],
        [1.838, 0.979, 0.03, 0.04, 0.05],
      ],
      { ...o, bones: ['head'], cap: 0.07, scale: 0.9 },
    );
    S.loft(
      'fore',
      'y',
      [
        [1.43, 0.7, 0.42, 0.05, 0.15],
        [1.28, 0.86, 0.34, 0.12, 0.215],
        [1.1, 0.935, 0.335, 0.152, 0.245],
        [0.95, 0.885, 0.365, 0.143, 0.257],
        [0.83, 0.785, 0.418, 0.118, 0.25],
        [0.72, 0.712, 0.478, 0.093, 0.24],
        [0.6, 0.682, 0.52, 0.078, 0.235],
        [0.5, 0.674, 0.536, 0.073, 0.23],
        [0.43, 0.688, 0.53, 0.077, 0.23],
        [0.36, 0.666, 0.54, 0.06, 0.23],
        [0.25, 0.65, 0.55, 0.053, 0.23],
        [0.17, 0.667, 0.535, 0.063, 0.23],
        [0.12, 0.686, 0.55, 0.056, 0.23],
        [0.07, 0.718, 0.56, 0.067, 0.23, 2.4, 2.4],
        [0, 0.748, 0.562, 0.08, 0.23, 2.4, 2.4],
      ],
      { ...o, mirror: true, bones: ['f#0', 'f#1', 'f#2', 'f#3', 'f#4'], soft: [0, 0.09, 0.08, 0.05, 0.035], scale: 0.9 },
    );
    S.loft(
      'hind',
      'y',
      [
        [1.39, -0.44, -0.76, 0.06, 0.14],
        [1.25, -0.33, -0.95, 0.14, 0.205],
        [1.08, -0.285, -1.03, 0.168, 0.24],
        [0.93, -0.295, -1.01, 0.158, 0.25],
        [0.8, -0.38, -0.935, 0.127, 0.25],
        [0.68, -0.52, -0.905, 0.096, 0.24],
        [0.58, -0.64, -0.925, 0.078, 0.235],
        [0.52, -0.7, -0.955, 0.072, 0.23],
        [0.46, -0.745, -0.945, 0.072, 0.23],
        [0.39, -0.765, -0.902, 0.06, 0.23],
        [0.26, -0.77, -0.876, 0.052, 0.23],
        [0.17, -0.755, -0.887, 0.062, 0.23],
        [0.12, -0.73, -0.852, 0.056, 0.23],
        [0.07, -0.692, -0.832, 0.066, 0.23, 2.4, 2.4],
        [0, -0.662, -0.832, 0.078, 0.23, 2.4, 2.4],
      ],
      { ...o, mirror: true, bones: ['h#0', 'h#1', 'h#2', 'h#3'], soft: [0, 0.1, 0.06, 0.035], scale: 0.9 },
    );
    S.fuse('trunk', 'neck', 0.18).fuse('trunk', 'fore', 0.08).fuse('trunk', 'hind', 0.09).fuse('neck', 'head', 0.08).fuse('neck', 'fore', 0.1);
    S.brush([-0.42, 1.05, 0.36], [0.16, 0.2, 0.18], -0.035).brush([-0.62, 1.4, 0.22], 0.11, 0.02).brush([0.36, 1.1, 0.38], [0.08, 0.3, 0.16], -0.022);
    const R = [
        [22, 14],
        [11, 10],
        [5, 6],
      ][lod],
      n = [
        [8, 12],
        [4, 8],
        [1, 6],
      ][lod],
      h = [
        [14, 12],
        [6, 8],
        [3, 6],
      ][lod],
      L = [
        [26, 8],
        [[0, 2, 4, 6, 8, 10, 12, 14], 6],
        [[1, 4, 8, 14], 4],
      ][lod];
    S.skin('trunk', { rows: R[0], ring: R[1] })
      .skin('neck', { rows: n[0], ring: n[1] })
      .skin('head', { rows: h[0], ring: h[1] })
      .skin('fore', { rows: L[0], ring: L[1] })
      .skin('hind', { rows: L[0], ring: L[1] });
    S.tube(
      'horn',
      [
        [1.475, 1.45, -0.03],
        [1.465, 1.478, 0.07],
        [1.41, 1.44, 0.22],
        [1.34, 1.33, 0.38],
        [1.3, 1.31, 0.52],
        [1.305, 1.42, 0.615],
        [1.335, 1.565, 0.6],
        [1.36, 1.655, 0.53],
      ],
      t => (t < 0.16 ? lerp(0.092, 0.108, smooth(0, 0.12, t)) : lerp(0.108, 0.012, Math.pow((t - 0.16) / 0.84, 0.75))),
      { bones: 'head', sides: [9, 6, 4][lod], seg: [20, 9, 5][lod], mirror: true, squash: 0.85, gloss: 0.25 },
    );
    if (lod < 2)
      S.sheet(
        'ear',
        lod ? 2 : 4,
        lod ? 2 : 6,
        (u, v) => {
          const w = 0.075 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v * 0.95 + 0.05, 0, 1), 0.85)), 0.8) + 0.004,
            a = (u - 0.5) * 2.2;
          return [
            1.4 - 0.07 * v + (Math.cos(a) - 0.7) * w * 0.8 - Math.sin(a) * w * 0.35,
            1.31 - 0.16 * v * v - 0.06 * v + Math.sin(a) * w,
            0.12 + 0.25 * v,
          ];
        },
        { bones: 'ear#', mirror: true, thick: 0.004 },
      );
    S.tube(
      'tail',
      [
        [-0.98, 1.32, 0],
        [-1.05, 1.16, 0],
        [-1.09, 0.92, 0],
        [-1.09, 0.66, 0],
        [-1.085, 0.46, 0],
      ],
      t => (t < 0.65 ? lerp(0.036, 0.018, t / 0.65) : lerp(0.018, 0.045, smooth(0.65, 0.8, t)) * (1 - smooth(0.86, 1, t) * 0.8)),
      { bones: ['tail1', 'tail2', 'tail3', 'tail4'], sides: lod ? 4 : 6, seg: [9, 4, 2][lod] },
    );
    if (lod < 2)
      S.ball('eye', [1.52, 1.31, 0.135], [0.024, 0.02, 0.014], { bones: 'head', seg: lod ? 5 : 8, rows: lod ? 4 : 6, mirror: true, gloss: 1 });
    if (!lod) S.ball('nostril', [1.812, 1.035, 0.05], [0.016, 0.026, 0.02], { bones: 'head', seg: 6, rows: 4, mirror: true, gloss: 0.6 });
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig, { ks: 0.3 }));
    standing(rig, L, {
      neckDown: [-42, -30],
      headDown: -28,
      muzzle: [1.84, 0.95],
      up: [8, 6],
      headUp: 8,
      split: 0.2,
      drop: 0.03,
      idleNeck: [-2, -1],
    });
    rig.clip(
      'walk',
      { frames: 32, seconds: 1.3, stride: 1.62 },
      gait(L, {
        falls: 'walk',
        S: 1.62,
        dh: 0.65,
        df: 0.65,
        lift: [0.09, 0.08],
        fold: [46, 0],
        shift: [-0.08, 0.08],
        bob: [0.012, 0.1, 2],
        pitch: [0.7, 0.16, 2],
        roll: [2, 0.25],
        yaw: [2.2, 0.05],
        sway: [0.022, 0.32],
        narrow: [0.74, 0.76],
        neck: [
          [-5, 1.6, 0.1, 2],
          [-2, 1, 0.1, 2],
        ],
        head: [2, 2, 0.24, 2],
        tail: { sway: 9 },
      }),
    );
    rig.clip(
      'trot',
      { frames: 24, seconds: 0.72, stride: 2.4 },
      gait(L, {
        falls: 'trot',
        S: 2.4,
        dh: 0.44,
        df: 0.43,
        lift: [0.16, 0.14],
        fold: [72, 0],
        shift: [-0.04, 0.05],
        bob: [0.03, 0.36, 2],
        neck: [
          [3, 1.5, 0.4, 2],
          [2, 0],
        ],
        head: [2, 0],
        roll: [1.2, 0.2],
        narrow: [0.6, 0.64],
        tail: { up: [-16, -8, 0, 0], sway: 8 },
      }),
    );
    rig.clip(
      'gallop',
      { frames: 32, seconds: 0.5, stride: 4.3 },
      gait(L, {
        falls: 'gallop',
        S: 4.3,
        dh: 0.26,
        df: 0.25,
        lift: [0.25, 0.22],
        fold: [94, 4],
        shift: [-0.04, 0.1],
        bob: [0.075, 0.84],
        pitch: [6, 0.05],
        flex: [7, 0.94, 0],
        neck: [
          [-2, 6, 0.92],
          [0, 3, 0.95],
        ],
        head: [6, 6, 0.45],
        narrow: [0.5, 0.6],
        tail: { up: [-52, -24, 0, 10], sway: 9 },
        ear: [0, 8],
      }),
    );
  },
};
function paintBuffalo(v, c) {
  const { part, y, ny } = v;
  c.set('#302825');
  v.a = 0;
  v.b = -0.02 + 0.42 * smooth(0.35, 0.98, ny) * smooth(0.9, 1.4, y) + 0.3 * smooth(0.42, 0.06, y);
  if (part === 'head') {
    v.b *= 0.6;
    const d = (v.f - 1.34) * 0.75 - (y - 1.42) * 0.66;
    c.lerp(_c.set('#17110f'), smooth(0.42, 0.56, d));
  }
  if (part === 'horn') {
    v.a = 1;
    c.set('#8d7a66').lerp(_c.set('#2b2320'), smooth(0.12, 0.8, v.t));
  }
  if (part === 'ear') {
    v.b = 0.05;
    c.set(v.face > 0 ? '#3a2e29' : '#4a3a32');
  }
  if (part === 'tail' && v.t > 0.62) {
    v.a = 1;
    c.set('#191311');
  }
  if (part === 'eye' || part === 'nostril') {
    v.a = 1;
    c.set('#0c0806');
  }
  if ((part === 'fore' || part === 'hind') && y < 0.075) {
    v.a = 1;
    c.set('#241c18');
  }
  if (part !== 'eye') ao(v, c);
}

export const QUADS = { zebra, elephant, calf, giraffe, impala, gazelle, buffalo };
export function buildQuad(kind) {
  const sp = QUADS[kind];
  const rig = quadRig(sp.J);
  sp.clips(rig);
  rig.bake();
  return { rig, sp };
}
