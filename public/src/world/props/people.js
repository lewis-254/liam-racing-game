// Everyone who is not in a car. Crowd: hundreds of people in a handful of draw calls, moved in the vertex shader. They clap, wave, jump, film, hold umbrellas
// and follow the player's car with their heads. figure(): the same people posed by hand into any PaintKit (vendors, riders, the fisherman and his net).
// People face +Z with their feet on the origin; ry = atan2(dx, dz) turns them to look along (dx, dz).
import * as THREE from 'three';
import { PaintKit, structMaterial, prop, uvOf, KANGA_IDS, KANGA_COLORS, PAINT } from './signs.js';
import { rng, lerp, clamp, smooth, TAU } from '../../core/math.js';
import { G } from '../../render/shared.js';
import { quality } from '../../core/quality.js';

// ---------------------------------------------------------------- the body: one mesh that holds every garment, each part tagged with a bit
/** Things a person can wear or carry. */
export const WEAR = {
  trousers: 0,
  skirt: 1,
  shins: 2,
  short: 3,
  long: 4,
  hair: 5,
  afro: 6,
  bun: 7,
  scarf: 8,
  cap: 9,
  hat: 10,
  kofia: 11,
  umbrella: 12,
  phone: 13,
  flag: 14,
  banner: 15,
  kid: 16,
  shawl: 17,
  pack: 18,
  basket: 19,
  shorts: 20,
  vest: 21,
  helmet: 22,
};
const ALL = 23;
const M = {
  skin: 0,
  top: 1,
  bottom: 2,
  accent: 3,
  hair: 4,
  shoe: 5,
  print: 6,
  white: 7,
  black: 8,
  screen: 9,
  fan: 10,
  straw: 11,
  kid: 12,
  hivis: 13,
}; // colour slots
const LB = { body: 0, head: 1, armL: 2, armR: 3, legL: 4, legR: 5, kid: 6, kidL: 7, kidR: 8, upright: 9, over: 10, skirt: 11, cloth: 12 }; // how a part moves
const HIP = 0.9,
  KNEE = 0.48,
  SHO = 1.345,
  ARM = 0.29,
  SX = 0.184,
  NECK = 1.42;
const bendArm = y => 1 - smooth(SHO - ARM - 0.07, SHO - ARM + 0.07, y),
  bendLeg = y => 1 - smooth(KNEE - 0.08, KNEE + 0.08, y);
class Body {
  constructor() {
    this.P = [];
    this.N = [];
    this.U = [];
    this.R = [];
    this.T = [];
    this.I = [];
  }
  v(p, n, u, l, b, m, bit, s, w = 0) {
    const N = Math.hypot(...n) || 1;
    this.P.push(...p);
    this.N.push(n[0] / N, n[1] / N, n[2] / N);
    this.U.push(...u);
    this.R.push(l, b, m, bit);
    this.T.push(s, w);
    return this.P.length / 3 - 1;
  }
  /** Rings [y, rx, rz, cx, cz] from the bottom up. */
  rev(
    rings,
    n,
    { limb = 0, mat = 0, bit = ALL, x = 0, z = 0, bend = null, shade = null, top = true, bottom = true, stripe = null, turn = 0, wrap = false } = {},
  ) {
    if (wrap) turn = -Math.PI / 2;
    const R = rings.map(q => [q[0], q[1], q[2] ?? q[1], (q[3] || 0) + x, (q[4] || 0) + z]),
      m = R.length,
      y0 = R[0][0],
      y1 = R[m - 1][0],
      sh = shade || (y => lerp(0.84, 1, (y - y0) / (y1 - y0 || 1))),
      put = (j, i, mt) => {
        const [y, rx, rz, cx, cz] = R[j],
          a = turn + (i / n) * TAU,
          c = Math.cos(a),
          s = Math.sin(a),
          A = R[Math.max(0, j - 1)],
          B = R[Math.min(m - 1, j + 1)],
          t2 = [B[3] - A[3] + c * (B[1] - A[1]), B[0] - A[0], B[4] - A[4] + s * (B[2] - A[2])],
          t1 = [-s * rx, 0, c * rz];
        let nn = [t2[1] * t1[2] - t2[2] * t1[1], t2[2] * t1[0] - t2[0] * t1[2], t2[0] * t1[1] - t2[1] * t1[0]];
        if (rx < 1e-3) nn = [0, B[0] > A[0] && j ? 1 : -1, 0];
        return this.v(
          [cx + c * rx, y, cz + s * rz],
          nn,
          [clamp(wrap ? 1 - i / n : c * 0.5 + 0.5, 0.02, 0.98), clamp((y - y0) / (y1 - y0 || 1), 0.02, 0.98)],
          limb,
          bend ? bend(y) : 0,
          mt,
          bit,
          sh(y, c, s),
        );
      };
    if (stripe) {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m - 1; j++) {
          const mt = stripe[i % stripe.length],
            a = put(j, i, mt),
            b = put(j, i + 1, mt),
            c = put(j + 1, i + 1, mt),
            d = put(j + 1, i, mt);
          this.I.push(a, d, c, a, c, b);
        }
      return this;
    }
    const id = R.map((_, j) => Array.from({ length: n + 1 }, (_, i) => put(j, i, mat)));
    for (let j = 0; j < m - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = id[j][i],
          b = id[j][i + 1],
          c = id[j + 1][i + 1],
          d = id[j + 1][i];
        if (R[j][1] > 0.002) this.I.push(a, c, b);
        if (R[j + 1][1] > 0.002) this.I.push(a, d, c);
      }
    for (const [on, j, s] of [
      [bottom, 0, -1],
      [top, m - 1, 1],
    ])
      if (on && R[j][1] > 0.006) {
        const r = R[j],
          c = this.v([r[3], r[0], r[4]], [0, s, 0], [0.5, 0.5], limb, bend ? bend(r[0]) : 0, mat, bit, sh(r[0], 0, 0));
        for (let i = 0; i < n; i++) s > 0 ? this.I.push(c, id[j][i + 1], id[j][i]) : this.I.push(c, id[j][i], id[j][i + 1]);
      }
    return this;
  }
  /** Flat patch: corners bl br tr tl. wave: cloth ripple at each corner. */
  quad(
    a,
    b,
    c,
    d,
    {
      limb = 0,
      mat = 0,
      bit = ALL,
      bend = 0,
      shade = 1,
      uv = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      wave = [0, 0, 0, 0],
      two = false,
    } = {},
  ) {
    const u = b.map((v, i) => v - a[i]),
      w = d.map((v, i) => v - a[i]),
      n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      k = [a, b, c, d].map((p, i) => this.v(p, n, uv[i], limb, bend, mat, bit, shade, wave[i]));
    this.I.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    if (two) {
      const e = [a, b, c, d].map((p, i) =>
        this.v(
          p,
          n.map(q => -q),
          uv[i],
          limb,
          bend,
          two === true ? mat : two,
          bit,
          shade,
          wave[i],
        ),
      );
      this.I.push(e[0], e[2], e[1], e[0], e[3], e[2]);
    }
    return this;
  }
  box(x, y, z, w, h, d, o) {
    const X = w / 2,
      Y = h / 2,
      Z = d / 2,
      p = (a, b, c) => [x + a * X, y + b * Y, z + c * Z];
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), o);
    this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), o);
    this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), o);
    this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), o);
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), { ...o, ...(o.lid || {}) });
    return this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), o);
  }
}
/** The whole wardrobe at one level of detail (0 near, 1 middle, 2 far). */
function person(L) {
  const b = new Body(),
    S = [8, 6, 4][L],
    Q = [6, 4, 3][L],
    A3 = [6, 3, 3][L],
    W = WEAR,
    k = (r, one, two) => (L === 0 ? r : (L === 1 ? one : two).map(i => r[i])),
    tq = L === 2 ? Math.PI / 4 : 0;
  // head, neck and torso
  b.rev(
    k(
      [
        [1.38, 0.05, 0.058],
        [1.43, 0.058, 0.07, 0, 0.008],
        [1.468, 0.09, 0.108, 0, 0.014],
        [1.53, 0.12, 0.139, 0, 0.004],
        [1.6, 0.126, 0.146],
        [1.672, 0.109, 0.128],
        [1.72, 0.063, 0.076],
        [1.736, 0.002],
      ],
      [0, 3, 5, 7],
      [0, 4, 7],
    ),
    S,
    { limb: LB.head, mat: M.skin, turn: tq, shade: y => (y < 1.45 ? 0.72 : lerp(0.9, 1.04, (y - 1.45) / 0.27)), bottom: false },
  );
  b.rev(
    k(
      [
        [0.85, 0.175, 0.132],
        [0.97, 0.157, 0.117],
        [1.1, 0.141, 0.101],
        [1.23, 0.162, 0.108],
        [1.325, 0.176, 0.1],
        [1.378, 0.128, 0.08],
        [1.415, 0.058, 0.056],
      ],
      [0, 2, 4, 6],
      [0, 4, 6],
    ),
    S,
    { limb: LB.body, mat: M.top, turn: tq, shade: y => lerp(0.74, 1, smooth(0.8, 1.3, y)), bottom: !L },
  );
  if (!L) {
    for (const s of [-1, 1]) {
      b.quad(
        [s * 0.048 - 0.015, 1.55, 0.1405],
        [s * 0.048 + 0.015, 1.55, 0.1405],
        [s * 0.048 + 0.014, 1.587, 0.1395],
        [s * 0.048 - 0.014, 1.587, 0.1395],
        { limb: LB.head, mat: M.black },
      );
      b.quad(
        [s * 0.048 + 0.002, 1.57, 0.1425],
        [s * 0.048 + 0.01, 1.57, 0.1422],
        [s * 0.048 + 0.01, 1.581, 0.1418],
        [s * 0.048 + 0.002, 1.581, 0.142],
        { limb: LB.head, mat: M.white },
      );
    }
    b.quad([-0.02, 1.484, 0.1285], [0.02, 1.484, 0.1285], [0.036, 1.501, 0.1355], [-0.036, 1.501, 0.1355], { limb: LB.head, mat: M.white });
    b.quad([-0.02, 1.522, 0.14], [0.02, 1.522, 0.14], [0.013, 1.526, 0.166], [-0.013, 1.526, 0.166], { limb: LB.head, mat: M.skin, shade: 0.7 });
    b.quad([-0.013, 1.526, 0.166], [0.013, 1.526, 0.166], [0.005, 1.565, 0.146], [-0.005, 1.565, 0.146], { limb: LB.head, mat: M.skin, shade: 1.1 });
    for (const s of [-1, 1])
      b.quad([s * 0.013, 1.526, 0.166], [s * 0.02, 1.522, 0.14], [s * 0.006, 1.565, 0.144], [s * 0.005, 1.565, 0.146], {
        limb: LB.head,
        mat: M.skin,
        shade: 0.9,
        two: true,
      });
  }
  // arms, sleeves and legs
  for (const s of [-1, 1]) {
    const A = { limb: s > 0 ? LB.armL : LB.armR, x: s * SX, bend: bendArm },
      E = { limb: s > 0 ? LB.legL : LB.legR, x: s * 0.088, bend: bendLeg };
    b.rev(
      k(
        [
          [0.68, 0.012],
          [0.715, 0.034, 0.038],
          [0.775, 0.034, 0.04],
          [0.835, 0.026, 0.03],
          [0.95, 0.036],
          [1.05, 0.041],
          [1.14, 0.044],
          [1.25, 0.046],
        ],
        [0, 5, 7],
        [0, 4],
      ),
      A3,
      { ...A, mat: M.skin, top: false, shade: y => lerp(1.02, 0.86, (y - 0.68) / 0.55) },
    );
    if (L > 1) {
      b.rev(
        [
          [1.02, 0.05],
          [1.365, 0.055],
        ],
        3,
        { ...A, mat: M.top },
      );
    } else {
      b.rev(
        k(
          [
            [1.14, 0.066],
            [1.21, 0.063],
            [1.31, 0.06],
            [1.362, 0.043],
            [1.383, 0.012],
          ],
          [0, 3],
          [0, 3],
        ),
        A3,
        { ...A, mat: M.top, bit: W.short, bottom: !L, shade: y => lerp(0.86, 1.02, (y - 1.15) / 0.25) },
      );
      b.rev(
        k(
          [
            [0.845, 0.044],
            [0.95, 0.047],
            [1.03, 0.052],
            [1.09, 0.053],
            [1.2, 0.056],
            [1.31, 0.059],
            [1.362, 0.043],
            [1.383, 0.012],
          ],
          [0, 3, 6],
          [0, 3, 5, 7],
        ),
        A3,
        { ...A, mat: M.top, bit: W.long, bottom: !L, shade: y => lerp(0.84, 1.02, (y - 0.84) / 0.55) },
      );
    }
    b.rev(
      k(
        [
          [0.05, 0.056, 0.066],
          [0.26, 0.051, 0.059],
          [0.42, 0.053, 0.06],
          [0.53, 0.06, 0.066],
          [0.7, 0.069, 0.079],
          [0.89, 0.064, 0.08],
        ],
        [0, 3, 5],
        [0, 5],
      ),
      Q,
      { ...E, mat: M.bottom, bit: W.trousers, top: false, bottom: !L, shade: y => lerp(0.7, 0.95, y / 0.9) },
    );
    b.rev(
      k(
        [
          [0.07, 0.035, 0.04],
          [0.26, 0.05, 0.055],
          [0.42, 0.046, 0.05],
          [0.53, 0.052, 0.055],
          [0.66, 0.068, 0.07],
        ],
        [0, 2, 4],
        [0, 4],
      ),
      Q,
      { ...E, mat: M.skin, bit: W.shins, top: false, bottom: !L, shade: y => lerp(0.8, 1, y / 0.6) },
    );
    b.rev(
      k(
        [
          [0.5, 0.083, 0.092],
          [0.68, 0.076, 0.088],
          [0.89, 0.064, 0.08],
        ],
        [0, 2],
        [0, 2],
      ),
      Q,
      { ...E, mat: M.bottom, bit: W.shorts, top: false, bottom: !L, shade: y => lerp(0.78, 0.95, (y - 0.5) / 0.4) },
    );
    if (L < 2)
      b.rev(
        L
          ? [
              [0, 0.05, 0.118, 0, 0.045],
              [0.1, 0.038, 0.05, 0, -0.005],
            ]
          : [
              [0, 0.048, 0.118, 0, 0.045],
              [0.045, 0.052, 0.122, 0, 0.045],
              [0.085, 0.044, 0.08, 0, 0.02],
              [0.125, 0.036, 0.045, 0, -0.01],
            ],
        L ? 4 : 7,
        { ...E, mat: M.shoe, turn: L ? Math.PI / 4 : 0, shade: y => (y < 0.02 ? 0.62 : 1), top: false, bottom: !L, bend: () => 1 },
      );
  }
  b.rev(
    k(
      [
        [0.09, 0.205, 0.195],
        [0.2, 0.202, 0.185],
        [0.42, 0.193, 0.165],
        [0.62, 0.181, 0.147],
        [0.8, 0.164, 0.125],
        [0.88, 0.146, 0.108],
        [1.03, 0.12, 0.085],
      ],
      [0, 3, 6],
      [0, 6],
    ),
    S,
    {
      limb: LB.skirt,
      mat: M.print,
      bit: W.skirt,
      wrap: true,
      bottom: !L,
      bend: bendLeg,
      shade: (y, c, s) => lerp(0.72, 1, smooth(0.05, 0.95, y)) * (L ? 1 : 1 - 0.1 * Math.max(0, Math.cos(Math.atan2(s, c) * 6)) * (1 - y)),
      top: false,
    },
  );
  // cloth on the shoulders, head wraps, hats and hair
  b.rev(
    k(
      [
        [1.0, 0.232, 0.17, 0, 0.006],
        [1.1, 0.23, 0.162],
        [1.24, 0.226, 0.146],
        [1.35, 0.2, 0.118],
        [1.41, 0.1, 0.08],
      ],
      [0, 3, 4],
      [0, 3],
    ),
    S,
    { limb: LB.body, mat: M.print, bit: W.shawl, wrap: true, bottom: false, top: false, shade: y => lerp(0.8, 1.04, (y - 1) / 0.4) },
  );
  if (L < 2)
    b.rev(
      k(
        [
          [0.875, 0.176, 0.134],
          [1.1, 0.152, 0.113],
          [1.3, 0.184, 0.113],
          [1.37, 0.118, 0.09],
        ],
        [0, 2, 3],
      ),
      S,
      { limb: LB.body, mat: M.hivis, bit: W.vest, top: false, bottom: false },
    );
  b.rev(
    k(
      [
        [1.5, 0.104, 0.104, 0, -0.047],
        [1.56, 0.13, 0.144, 0, -0.031],
        [1.635, 0.132, 0.146, 0, -0.017],
        [1.702, 0.105, 0.122, 0, -0.01],
        [1.756, 0.03, 0.036, 0, -0.01],
      ],
      [0, 2, 4],
      [0, 2, 4],
    ),
    S,
    { limb: LB.head, mat: M.hair, bit: W.hair, turn: tq, bottom: !L, z: L ? -0.016 : 0 },
  );
  b.rev(
    k(
      [
        [1.47, 0.1, 0.1, 0, -0.07],
        [1.54, 0.168, 0.157, 0, -0.055],
        [1.645, 0.197, 0.184, 0, -0.04],
        [1.75, 0.17, 0.162, 0, -0.03],
        [1.825, 0.08, 0.08, 0, -0.03],
      ],
      [0, 2, 4],
      [0, 2, 4],
    ),
    S,
    { limb: LB.head, mat: M.hair, bit: W.afro, turn: tq, bottom: !L, z: L ? -0.012 : 0 },
  );
  if (L < 2)
    b.rev(
      k(
        [
          [1.712, 0.03],
          [1.748, 0.064],
          [1.803, 0.058],
          [1.84, 0.012],
        ],
        [0, 2, 3],
      ),
      L ? 4 : 7,
      { limb: LB.head, mat: M.hair, bit: W.bun, z: -0.045 },
    );
  b.rev(
    k(
      [
        [1.375, 0.1, 0.1, 0, -0.02],
        [1.465, 0.132, 0.135, 0, -0.028],
        [1.56, 0.144, 0.156, 0, -0.028],
        [1.655, 0.134, 0.149, 0, -0.016],
        [1.73, 0.09, 0.104, 0, -0.012],
        [1.78, 0.02, 0.024, 0, -0.03],
      ],
      [0, 2, 4, 5],
      [0, 2, 5],
    ),
    S,
    { limb: LB.head, mat: M.accent, bit: W.scarf, turn: tq, bottom: !L, shade: y => lerp(0.8, 1.05, (y - 1.38) / 0.38) },
  );
  if (L < 2)
    b.rev(
      k(
        [
          [1.2, 0.212, 0.148, 0, 0.004],
          [1.3, 0.2, 0.13],
          [1.41, 0.105, 0.1],
        ],
        [0, 2],
      ),
      S,
      { limb: LB.body, mat: M.accent, bit: W.scarf, top: false, bottom: false, shade: y => lerp(0.78, 1, (y - 1.2) / 0.2) },
    );
  b.rev(
    k(
      [
        [1.625, 0.135, 0.153],
        [1.71, 0.12, 0.137],
        [1.768, 0.062, 0.073],
        [1.782, 0.004],
      ],
      [0, 1, 3],
      [0, 2],
    ),
    S,
    { limb: LB.head, mat: M.accent, bit: W.cap, bottom: false, turn: tq },
  );
  if (!L)
    b.rev(
      [
        [1.628, 0.104, 0.1, 0, 0.136],
        [1.646, 0.104, 0.1, 0, 0.13],
      ],
      9,
      { limb: LB.head, mat: M.accent, bit: W.cap, shade: () => 0.82 },
    );
  else
    b.quad([-0.09, 1.64, 0.08], [-0.07, 1.632, 0.235], [0.07, 1.632, 0.235], [0.09, 1.64, 0.08], {
      limb: LB.head,
      mat: M.accent,
      bit: W.cap,
      shade: 0.82,
    });
  b.rev(
    [
      [1.648, 0.27, 0.28],
      [1.664, 0.268, 0.278],
    ]
      .slice(L ? 1 : 0)
      .concat(L ? [[1.72, 0.13, 0.14]] : []),
    [12, 7, 5][L],
    { limb: LB.head, mat: M.straw, bit: W.hat, bottom: !L, shade: (y, c) => (y < 1.65 ? 0.6 : 1) },
  );
  if (L < 2) {
    b.rev(
      k(
        [
          [1.66, 0.137, 0.154],
          [1.755, 0.12, 0.136],
          [1.805, 0.062, 0.073],
        ],
        [0, 1],
      ),
      S,
      { limb: LB.head, mat: M.straw, bit: W.hat, bottom: false },
    );
    if (!L)
      b.rev(
        [
          [1.662, 0.141, 0.158],
          [1.695, 0.136, 0.153],
        ],
        S,
        { limb: LB.head, mat: M.accent, bit: W.hat, top: false, bottom: false },
      );
  }
  b.rev(
    [
      [1.638, 0.132, 0.15],
      [1.765, 0.119, 0.136],
    ],
    S,
    { limb: LB.head, mat: M.white, bit: W.kofia, bottom: false, turn: tq },
  );
  b.rev(
    k(
      [
        [1.45, 0.1, 0.12, 0, -0.03],
        [1.52, 0.155, 0.175, 0, -0.012],
        [1.62, 0.165, 0.19, 0, -0.004],
        [1.72, 0.13, 0.15],
        [1.785, 0.05, 0.06],
      ],
      [0, 2, 3],
      [0, 2, 4],
    ),
    S,
    { limb: LB.head, mat: M.accent, bit: W.helmet },
  );
  // things in the hands
  if (L < 2)
    b.rev(
      [
        [-0.1, 0.012],
        [0.96, 0.012],
      ],
      3,
      { limb: LB.upright, mat: M.black, bit: W.umbrella },
    );
  b.rev(
    L
      ? [
          [0.62, 0.7],
          [0.98, 0.01],
        ]
      : [
          [0.62, 0.7],
          [0.79, 0.56],
          [0.92, 0.3],
          [0.985, 0.01],
        ],
    [10, 8, 6][L],
    { limb: LB.upright, bit: W.umbrella, stripe: [M.accent, M.white], shade: y => lerp(0.86, 1.05, (y - 0.62) / 0.36) },
  );
  if (!L) b.box(-SX, 0.672, 0.01, 0.16, 0.014, 0.08, { limb: LB.armR, bend: 1, mat: M.black, bit: W.phone, lid: { mat: M.screen } });
  else if (L < 2)
    b.quad([-SX - 0.08, 0.672, 0.05], [-SX + 0.08, 0.672, 0.05], [-SX + 0.08, 0.672, -0.03], [-SX - 0.08, 0.672, -0.03], {
      limb: LB.armR,
      bend: 1,
      mat: M.black,
      bit: W.phone,
    });
  if (L < 2)
    b.quad([-SX - 0.07, 0.65, -0.05], [-SX + 0.07, 0.65, -0.05], [-SX + 0.07, 0.65, 0.09], [-SX - 0.07, 0.65, 0.09], {
      limb: LB.armR,
      bend: 1,
      mat: 14,
      bit: W.phone,
    });
  if (L < 2)
    b.rev(
      [
        [0.12, 0.009],
        [0.78, 0.009],
      ],
      3,
      { limb: LB.armR, bend: () => 1, mat: M.straw, bit: W.flag, x: -SX },
    );
  {
    const n = [4, 2, 1][L],
      a = [-0.3, 0.3];
    for (let i = 0; i < n; i++) {
      const t0 = i / n,
        t1 = (i + 1) / n;
      b.quad(
        [-SX + a[0] * t0 * 1.35, 0.44, a[1] * t0 * 1.35],
        [-SX + a[0] * t1 * 1.35, 0.44, a[1] * t1 * 1.35],
        [-SX + a[0] * t1 * 1.35, 0.13, a[1] * t1 * 1.35],
        [-SX + a[0] * t0 * 1.35, 0.13, a[1] * t0 * 1.35],
        {
          limb: LB.cloth,
          bend: 1,
          mat: M.fan,
          bit: W.flag,
          uv: [
            [t0, 0],
            [t1, 0],
            [t1, 1],
            [t0, 1],
          ],
          wave: [t0, t1, t1, t0],
        },
      );
    }
  }
  {
    const w = 0.62,
      y = 2.04,
      h = 0.43;
    b.quad([-w, y, 0.1], [w, y, 0.1], [w, y + h, 0.1], [-w, y + h, 0.1], { limb: LB.over, mat: M.fan, bit: W.banner });
    b.quad([w, y, 0.09], [-w, y, 0.09], [-w, y + h, 0.09], [w, y + h, 0.09], { limb: LB.over, mat: M.straw, bit: W.banner });
  }
  // a child on the shoulders
  b.rev(
    k(
      [
        [1.48, 0.1, 0.085],
        [1.6, 0.1, 0.082],
        [1.73, 0.108, 0.078],
        [1.81, 0.112, 0.07],
        [1.86, 0.05, 0.045],
      ],
      [0, 3],
      [0, 3],
    ),
    S - 1 - (L > 1),
    { limb: LB.kid, mat: M.kid, bit: W.kid, z: -0.045, bottom: !L, shade: y => lerp(0.8, 1, (y - 1.48) / 0.3) },
  );
  b.rev(
    k(
      [
        [1.85, 0.045, 0.05],
        [1.89, 0.082, 0.094],
        [1.97, 0.108, 0.122],
        [2.05, 0.093, 0.106],
        [2.105, 0.02, 0.024],
      ],
      [0, 2, 4],
      [0, 2, 4],
    ),
    S - 1,
    { limb: LB.kid, mat: M.skin, bit: W.kid, z: -0.035, bottom: false },
  );
  if (L < 2)
    b.rev(
      k(
        [
          [1.92, 0.095, 0.105, 0, -0.02],
          [2.0, 0.113, 0.126, 0, -0.013],
          [2.075, 0.085, 0.095, 0, -0.01],
          [2.122, 0.02, 0.02, 0, -0.01],
        ],
        [0, 1, 3],
      ),
      S - 1,
      { limb: LB.kid, mat: M.hair, bit: W.kid, z: -0.035 },
    );
  if (!L)
    for (const s of [-1, 1])
      b.quad([s * 0.038 - 0.011, 1.965, 0.09], [s * 0.038 + 0.011, 1.965, 0.09], [s * 0.038 + 0.01, 1.993, 0.088], [s * 0.038 - 0.01, 1.993, 0.088], {
        limb: LB.kid,
        mat: M.black,
        bit: W.kid,
      });
  for (const s of [-1, 1]) {
    b.rev(
      k(
        [
          [1.5, 0.01],
          [1.525, 0.028],
          [1.605, 0.025],
          [1.705, 0.031],
          [1.805, 0.035],
          [1.84, 0.012],
        ],
        [0, 3, 5],
        [0, 4],
      ),
      [5, 3, 3][L],
      { limb: s > 0 ? LB.kidL : LB.kidR, mat: M.skin, bit: W.kid, x: s * 0.125, z: -0.045, bend: y => 1 - smooth(1.625, 1.725, y) },
    );
    if (L < 2) {
      b.rev(
        k(
          [
            [1.215, 0.03, 0.035],
            [1.4, 0.042, 0.045],
            [1.5, 0.046, 0.05],
            [1.53, 0.02],
          ],
          [0, 2],
        ),
        L ? 3 : 5,
        { limb: LB.kid, mat: M.skin, bit: W.kid, x: s * 0.125, z: 0.1 },
      );
      if (!L)
        b.rev(
          [
            [1.15, 0.034, 0.07, 0, 0.03],
            [1.2, 0.036, 0.055, 0, 0.015],
            [1.235, 0.03, 0.034],
          ],
          5,
          { limb: LB.kid, mat: M.accent, bit: W.kid, x: s * 0.125, z: 0.1 },
        );
    }
  }
  if (L < 2) {
    b.rev(
      [
        [0.98, 0.1, 0.05, 0, -0.15],
        [1.03, 0.135, 0.085, 0, -0.172],
        [1.24, 0.132, 0.085, 0, -0.172],
        [1.34, 0.08, 0.045, 0, -0.145],
      ],
      S - 2,
      { limb: LB.body, mat: M.accent, bit: W.pack, turn: Math.PI / 4 },
    );
    b.rev(
      [
        [1.728, 0.12],
        [1.8, 0.2],
        [1.875, 0.235],
        [1.878, 0.205],
      ],
      S + 1,
      { limb: LB.head, mat: M.straw, bit: W.basket, top: false },
    );
  }
  b.rev(
    [
      [1.84, 0.2],
      [1.94, 0.15],
      [1.99, 0.02],
    ],
    S,
    { limb: LB.head, mat: M.accent, bit: W.basket, bottom: L === 2 },
  );
  const g = { P: b.P, N: b.N, U: b.U, R: b.R, T: b.T, I: b.I };
  return g;
}
const BODY = [];
const bodyOf = L => (BODY[L] ||= person(L));

// ---------------------------------------------------------------- colours and prints
export const SKIN = ['#4c2d20', '#5f3a29', '#734934', '#885a41', '#9d6b4c', '#42281d', '#b5825d', '#d8a987'];
export const CLOTH = [
  '#e0301f',
  '#ffb21a',
  '#12b5ae',
  '#ff6a4d',
  '#0f5876',
  '#6a4be0',
  '#2f7d3b',
  '#c2451e',
  '#f4efe4',
  '#24345c',
  '#ee74a8',
  '#8fd0e8',
  '#f5d547',
  '#7a2f8f',
  '#3c7ac8',
  '#d9d2c0',
  '#33333d',
  '#9aa64a',
  '#f08a2c',
  '#b23a5a',
  '#5fae8a',
  '#c8a06a',
  '#5d6f8c',
  '#fffdf6',
];
const HAIR = ['#17110f', '#1f1613', '#2c1f19', '#a39c93'],
  REST = ['#f4efe4', '#1b1a1f', '#ff7a14', '#d9b36a'],
  PAL = [...SKIN, ...CLOTH, ...HAIR, ...REST],
  DULL = [9, 16, 22, 4, 15, 21, 14, 7],
  BRIGHT = [0, 1, 2, 3, 5, 6, 10, 11, 12, 13, 14, 18, 19, 20, 8, 23];
const PRINTS = ['white', ...KANGA_IDS.map(k => 'kanga:' + k), 'flag:rally', 'flag:teal', 'fan:twende', 'fan:name', 'fan:haraka', 'fan:mbio'];
const rects = PRINTS.map(n => {
  const [a, b, c, d] = uvOf(n);
  return n === 'white' ? new THREE.Vector4((a + c) / 2, (b + d) / 2, 0, 0) : new THREE.Vector4(a, b, c - a, d - b);
});
const shared = { uPal: { value: PAL.map(c => new THREE.Color(c)) }, uRect: { value: rects } };

// ---------------------------------------------------------------- the same people in motion, in the vertex shader
const N1 = v => v.toFixed(4),
  PARS = /* glsl */ `
attribute vec4 aRig,aWho,aAct;attribute vec2 aTone;uniform vec3 uPal[${PAL.length}];uniform vec4 uRect[${PRINTS.length}];uniform float uExc;uniform vec3 uPlayer;
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 rY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void arm(inout vec3 p,inout vec3 n,vec3 v,float sx,vec4 a,float b,float len){vec3 e=v-vec3(0.,len,0.);mat3 E=rX(-a.w*b);p=e+E*(p-e);n=E*n;mat3 R=rZ(sx*a.x)*rX(-a.y)*rY(-sx*a.z);p=v+R*(p-v);n=R*n;}
void leg(inout vec3 p,inout vec3 n,vec3 v,float sx,float swing,float spread,float knee,float b){vec3 e=v-vec3(0.,${N1(HIP - KNEE)},0.);mat3 E=rX(knee*b);p=e+E*(p-e);n=E*n;mat3 R=rZ(sx*spread)*rX(-swing);p=v+R*(p-v);n=R*n;}
void person(inout vec3 p,inout vec3 n,mat3 m,vec3 ip){
 int mask=int(aAct.z),lb=int(aRig.x+.5),act=int(aAct.x+.5),mt=int(aRig.z+.5);if(((mask>>int(aRig.w+.5))&1)==0){p=vec3(0.);return;}
 float b=aRig.y,ph=aAct.y,h=fract(ph*.618034),t=uTime;vec3 d=(uPlayer-ip)*m/max(dot(m[0],m[0]),1e-4);float dl=length(d),an=atan(d.x,d.z);
 float e=clamp(uExc*(.65+.5*h)+.8*smoothstep(80.,16.,dl),0.,1.),go=smoothstep(.12,.42,e+.22*sin(t*.31+ph*3.1));if(act==0)go=0.;
 float look=clamp(an,-1.3,1.3)*smoothstep(3.1,2.3,abs(an))*smoothstep(130.,60.,dl)+.35*sin(t*.4+ph*5.)*smoothstep(60.,130.,dl);
 float br=sin(t*1.7+ph),ws=sin(t*.8+ph*2.);vec4 L=vec4(.12+.02*br,.05,.12,.24+.2*h),R=vec4(.12+.02*br,.02,.12,.24+.25*fract(h*7.));if(h>.82)L=vec4(.78,-.25,1.1,1.75);
 float y=0.,z=0.,x=.018*ws,lean=.02+.02*br,roll=.03*ws,tw=look*.35,sit=0.,kn=.05,hop=0.,sw=0.,kL=0.,kR=0.,head=0.,turn=0.,path=0.;
 if(act==1){float c=sin(t*(8.+5.*h)+ph);vec4 A=vec4(.2,1.0,.62+.2*c,1.35);L=mix(L,A,go);R=mix(R,A,go);hop=.25*e;}
 else if(act==2){float c=sin(t*(6.+2.*h)+ph);R=mix(R,vec4(2.5+.2*c,.15,0.,.4+.4*c),go);L=mix(L,vec4(2.4-.2*c,.15,0.,.5-.3*c),go*step(.7,h)*step(.5,e));hop=.35*e;}
 else if(act==3){float c=sin(t*(5.+2.*h)+ph);L=mix(L,vec4(2.5+.22*c,.1,0.,.5+.4*c),go);R=mix(R,vec4(2.5+.22*c,.1,0.,.5+.4*c),go);hop=e;}
 else if(act==4){vec4 A=vec4(.05,1.18,.86,.8);L=mix(L,A,.75+.25*go);R=mix(R,A,.75+.25*go);tw=look*.6;}
 else if(act==5){float c=sin(t*(4.+1.5*h)+ph);R=mix(vec4(.15,1.1,0.,1.1),vec4(2.35+.38*c,.2,0.,.2+.2*c),.35+.65*go);L=mix(L,vec4(2.5,.1,0.,.4),go*step(.6,h));hop=.5*e;}
 else if(act==6){R=vec4(.42,.62,-.05,1.7);L=mix(L,vec4(2.4+.25*sin(t*6.+ph),.1,0.,.5),go*step(.4,h));}
 else if(act==7){L=R=vec4(.18,.3,.05,2.55);hop=.2*e;roll*=.6;}
 else if(act==8){L=R=vec4(2.78,.18,0.,.12+.1*sin(t*4.+ph));hop=.45*e;}
 else if(act==9){sit=1.-smoothstep(.5,.8,e)*step(.25,h);float c=sin(t*(8.+5.*h)+ph);vec4 A=mix(vec4(.2,1.,.62+.2*c,1.35),vec4(2.45+.2*c,.1,0.,.4),step(.55,e));L=mix(vec4(.1,.62,.3,.75),A,go);R=mix(vec4(.1,.62,.3,.75),A,go);hop=e*(1.-sit);}
 else if(act==11){R=vec4(2.45,.2,0.,.78);}
 float jt=t*(5.4+1.6*h)+ph,s=sin(jt);y+=hop*.3*max(s,0.);kn+=hop*(.75*max(-s,0.)+.55*max(s,0.));lean+=hop*.1*max(-s,0.);
 if(act==10||act==11){float rg=floor(aAct.w/1024.);if(rg>0.){float v=1.05+.5*h,T=2.*rg/v,u=fract(t/T+h),f=.3/T,w=t*v*4.9+ph;sw=.52*sin(w);kL=.85*max(cos(w),0.);kR=.85*max(-cos(w),0.);L.y-=.5*sin(w);L.w=.45;if(act==10){R.y+=.5*sin(w);R.w=.45;L.x=.12;L.z=.12;}
  y+=.025*abs(cos(w))-.02;lean+=.05;tw=-.1*sin(w);look*=.25;x=0.;roll=0.;turn=3.14159*(smoothstep(.5-f,.5+f,u)-smoothstep(1.-2.*f,1.,u));path=(u<.5?u*4.-1.:3.-u*4.)*rg*.5;}}
 float drop=${N1(HIP - 0.04)}*(1.-cos(kn*.5));y-=drop;y-=.43*sit;z-=.24*sit;
 if(lb==2)arm(p,n,vec3(${N1(SX)},${N1(SHO)},0.),1.,L,b,${N1(ARM)});
 else if(lb==3||lb==12){arm(p,n,vec3(${N1(-SX)},${N1(SHO)},0.),-1.,R,b,${N1(ARM)});if(lb==12){float q=aTone.y*5.-t*13.+ph;p+=n*.075*aTone.y*sin(q);n=normalize(n+vec3(.5,0.,.5)*aTone.y*cos(q)*.7);}}
 else if(lb==7||lb==8){float q=lb==7?1.:-1.,c=sin(t*(5.5+h)+ph+q);arm(p,n,vec3(q*.125,1.82,-.045),q,mix(vec4(.25,1.1,.6,1.1),vec4(2.5+.25*c,.1,0.,.4+.3*c),go),b,.145);}
 else if(lb==9){vec3 k=vec3(${N1(-SX)},.745,.02),j=vec3(0.,1.,0.);arm(k,j,vec3(${N1(-SX)},${N1(SHO)},0.),-1.,R,1.,${N1(ARM)});mat3 W=rZ(.1+.05*sin(t*1.3+ph))*rX(.1);p=k+W*p;n=W*n;}
 else if(lb==1){mat3 H=rY(look*.65)*rX(head+.05*br*(1.-e));vec3 k=vec3(0.,${N1(NECK)},0.);p=k+H*(p-k);n=H*n;}
 else if(lb==4)leg(p,n,vec3(.088,${N1(HIP)},0.),1.,kn*.5+sit*1.47+sw,.05,kn+sit*1.47+kL,b);
 else if(lb==5)leg(p,n,vec3(-.088,${N1(HIP)},0.),-1.,kn*.5+sit*1.47-sw,.05,kn+sit*1.47+kR,b);
 else if(lb==11){float q=1.-p.y;leg(p,n,vec3(0.,${N1(HIP)},0.),0.,kn*.25+sit*1.47,0.,kn*.5+sit*1.47,b);p.xz+=vec2(sin(t*2.1+ph)*.02+ws*.02,sw*.16)*q*(1.-sit);}
 if(mt==14){float f=fract(t*(.13+.12*h)+h*9.);if(f>.028||dl>140.||e<.3)p=vec3(0.,1.4,0.);}
 if(lb<4||lb==6||lb==7||lb==8||lb==9||lb==10||lb==12){mat3 T=rY(tw)*rX(lean)*rZ(roll);vec3 k=vec3(0.,${N1(HIP)},0.);p=k+T*(p-k);n=T*n;}
 p+=vec3(x,y,z);if(path!=0.||turn!=0.){mat3 Y=rY(turn);p=Y*p;n=Y*n;p.z+=path;}
}
`;
const COLOR = /* glsl */ `{int mt=int(aRig.z+.5),fn=int(mod(aAct.w,1024.)/32.),pr=int(mod(aAct.w,32.)+.5);float h=fract(aAct.y*.618034);vec4 rc=uRect[0];vec3 c=vec3(1.);vec2 fx=vec2(0.);
 if(mt==0)c=uPal[int(aWho.x+.5)];else if(mt==1)c=uPal[int(aWho.y+.5)];else if(mt==2)c=uPal[int(aWho.z+.5)];else if(mt==3)c=uPal[int(aWho.w+.5)];
 else if(mt==4)c=uPal[32+int(min(3.,floor(h*3.4)))];else if(mt==5)c=uPal[h>.62?36:37];else if(mt==6){if(pr>0)rc=uRect[pr];else c=uPal[int(aWho.z+.5)];}
 else if(mt==7)c=uPal[36];else if(mt==8)c=uPal[37];else if(mt==9){c=vec3(.75,.88,1.);fx.x=-2.6;}else if(mt==10)rc=uRect[fn];else if(mt==11)c=uPal[39];
 else if(mt==12)c=uPal[8+int(mod(aWho.y+aWho.w*3.,24.))];else if(mt==13){c=uPal[38];fx.x=.12;}else if(mt==14)fx.x=30.;
 vColor=vec4(c*aTone.x,1.);vAt=rc.xy+uv*rc.zw;vFx=vec4(fx.x,0.,fx.y,0.);}`;
const ext = exc => ({
  key: 'crowd2',
  pars: PARS,
  color: COLOR,
  move: 'person(mvd,objectNormal,mm,ipos);',
  uniforms: { ...shared, uExc: exc, uPlayer: G.uPlayer },
});
// people with nothing in their hands skip the triangles of all the extras
const EXTRA = ['umbrella', 'kid', 'banner', 'shawl', 'pack', 'basket', 'hat', 'vest', 'helmet'].reduce((m, k) => m | (1 << WEAR[k]), 0);
const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // draws nothing itself, only casts the simple shadow
const crowdGeo = [];
const baseGeo = L => {
  if (crowdGeo[L]) return crowdGeo[L];
  const b = bodyOf(L),
    f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
  return (crowdGeo[L] = {
    position: f(b.P, 3),
    normal: f(b.N, 3),
    uv: f(b.U, 2),
    aRig: f(b.R, 4),
    aTone: f(b.T, 2),
    index: [
      new THREE.BufferAttribute(new Uint16Array(b.I.filter((_, i) => !((EXTRA >> b.R[b.I[i - (i % 3)] * 4 + 3]) & 1))), 1),
      new THREE.BufferAttribute(new Uint16Array(b.I), 1),
    ],
  });
};

// ---------------------------------------------------------------- who they are
export const ACT = { idle: 0, clap: 1, wave: 2, cheer: 3, phone: 4, flag: 5, umbrella: 6, kid: 7, banner: 8, sit: 9, walk: 10, carry: 11 };
const bits = (...w) => w.reduce((m, k) => m | (1 << WEAR[k]), 1 << ALL);
/** Pick clothes and something to do. kind: man kanzu kanga dress youth child marshal vendor (or null for a mix). action: see ACT (or null). */
export function dress(r, kind = null, action = null) {
  const seated = action === 'sit';
  kind ||=
    r() < 0.3
      ? 'man'
      : r() < 0.16
        ? 'kanzu'
        : r() < 0.42 && !seated
          ? 'kanga'
          : r() < 0.3 && !seated
            ? 'dress'
            : r() < 0.62
              ? 'youth'
              : r() < 0.5
                ? 'child'
                : 'man';
  const skin = r() < 0.93 ? r.int(0, 6) : 7,
    C = a => 8 + r.pick(a);
  let mask,
    top = C(BRIGHT),
    bottom = C(DULL),
    accent = C(BRIGHT),
    print = 0,
    fan = 11 + r.int(0, 1),
    s = r.range(0.94, 1.06),
    head;
  if (kind === 'man' || kind === 'vendor') {
    mask = bits('trousers', r.chance(0.35) ? 'long' : 'short');
    head = r.pick(['hair', 'hair', 'cap', 'hat', null, 'hair']);
    if (r.chance(0.4)) top = 8 + r.pick([8, 23, 11, 15, 22]);
  } else if (kind === 'kanzu') {
    mask = bits('skirt', 'long');
    head = 'kofia';
    top = bottom = 8 + r.pick([8, 23, 15, 8]);
  } else if (kind === 'kanga') {
    mask = bits('skirt', 'short');
    print = 1 + r.int(0, KANGA_IDS.length - 1);
    head = r.pick(['scarf', 'scarf', 'afro', 'bun', 'hair']);
    if (r.chance(0.35)) mask |= 1 << WEAR.shawl;
    const kc = KANGA_COLORS[KANGA_IDS[print - 1]];
    let best = 0,
      bd = 9;
    for (let i = 0; i < CLOTH.length; i++) {
      const a = new THREE.Color(CLOTH[i]),
        b = new THREE.Color(kc[r.chance(0.5) ? 0 : 1]),
        d = Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    accent = 8 + best;
    s *= 0.95;
  } else if (kind === 'dress') {
    mask = bits('skirt', r.chance(0.4) ? 'long' : 'short');
    bottom = top;
    head = r.pick(['bun', 'afro', 'hair', 'scarf']);
    s *= 0.95;
  } else if (kind === 'youth') {
    mask = bits('shorts', 'shins', 'short');
    head = r.pick(['cap', 'afro', 'hair', 'hair', 'cap']);
    bottom = C([...DULL, 8, 0, 2, 14]);
    s *= 0.98;
  } else if (kind === 'child') {
    mask = r.chance(0.6) ? bits('shorts', 'shins', 'short') : bits('trousers', 'short');
    head = r.pick(['hair', 'hair', 'bun', 'cap']);
    s = r.range(0.6, 0.8);
    bottom = C([...DULL, 0, 2, 14]);
  } else {
    mask = bits('trousers', 'long', 'vest');
    head = 'cap';
    top = 8 + 9;
    bottom = 8 + 16;
    accent = 8 + 18;
    action ||= 'flag';
    fan = 11;
  }
  if (head) mask |= 1 << WEAR[head];
  if (head === 'bun') mask |= 1 << WEAR.hair;
  const small = kind === 'child',
    q = r();
  action ||= small
    ? r.pick(['cheer', 'cheer', 'wave', 'clap', 'flag'])
    : q < 0.2
      ? 'clap'
      : q < 0.4
        ? 'wave'
        : q < 0.62
          ? 'cheer'
          : q < 0.74
            ? 'phone'
            : q < 0.86
              ? 'flag'
              : q < 0.91
                ? 'umbrella'
                : q < 0.955
                  ? 'kid'
                  : 'banner';
  if (['phone', 'flag', 'umbrella', 'kid', 'banner'].includes(action)) mask |= 1 << WEAR[action];
  if (action === 'banner') fan = 13 + r.int(0, 3);
  if (action === 'carry') mask = (mask | (1 << WEAR.basket)) & ~((1 << WEAR.hat) | (1 << WEAR.cap));
  if (action === 'flag' && r.chance(0.25)) fan = 1 + r.int(0, KANGA_IDS.length - 1);
  if (!small && action !== 'carry' && kind !== 'marshal' && kind !== 'kanzu' && r.chance(0.12)) mask |= 1 << WEAR.pack;
  return { who: [skin, top, bottom, accent], mask, print, fan, action, s };
}

/** On small machines people become simpler sooner, and only those close by throw a shadow (metres). */
const SPARE = { low: 0.6, medium: 0.75 },
  CAST = { low: 12, medium: 18 };
/** A crowd (up to seven draw calls: three distances, with and without extras, and one for all the shadows). cast: metres within which they throw shadows. items: [{ x, y, z, ry, s?, kind?, action?, range? }]; what you leave out is chosen by seed. action 'walk' or 'carry' with range (metres) strolls to and fro along their own facing.
 *  scene.add(crowd.group); each frame crowd.update(dt, cameras). excitement(0..1) sets the mood; people within about 80 m of the player join in by themselves. */
export class Crowd {
  constructor({ items, seed = 1, reach = 320, near = 13, mid = 34, thin = true, cast = CAST[quality.tier] || 30, name = 'crowd' }) {
    const keep = thin ? Math.min(1, 0.4 + 0.6 * quality.foliage) : 1;
    items = items.filter((it, i) => it.action === 'walk' || (i * 0.618034) % 1 < keep);
    this.items = items;
    const n = (this.n = items.length),
      r = rng(seed * 6151 + 3);
    this.M = new Float32Array(n * 16);
    this.W = new Float32Array(n * 4);
    this.A = new Float32Array(n * 4);
    this.X = new Float32Array(n * 3);
    const nearer = SPARE[quality.tier] || 1;
    this.dist = [near * nearer, mid * nearer, reach];
    this.cast = cast;
    this.exc = { value: 0.15 };
    this.want = 0.15;
    this.wait = 0;
    this.at = new THREE.Vector4(1e9, 0, 0, 0);
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      p = new THREE.Vector3(),
      v = new THREE.Vector3();
    items.forEach((it, i) => {
      const d = dress(r, it.kind, it.action),
        s = (it.s ?? 1) * d.s;
      m.compose(p.set(it.x, it.y || 0, it.z), q.setFromAxisAngle(up, it.ry || 0), v.set(s * r.range(0.95, 1.07), s, s)).toArray(this.M, i * 16);
      this.W.set(it.who || d.who, i * 4);
      this.A.set([ACT[d.action] ?? 0, r() * 97, d.mask, d.print + 32 * d.fan + 1024 * Math.round(Math.min(60, it.range || 0))], i * 4);
      this.X.set([it.x, it.y || 0, it.z], i * 3);
    });
    this.group = new THREE.Group();
    this.group.name = name;
    const mat = (this.material = structMaterial({ ext: ext(this.exc), double: true, fresh: true }));
    this.meshes = [0, 1, 2, 3, 4, 5, 5].map((q, i) => {
      const L = q >> 1,
        ghost = i === 6,
        g = new THREE.BufferGeometry(),
        b = baseGeo(L);
      for (const k of ['position', 'normal', 'uv', 'aRig', 'aTone']) g.setAttribute(k, b[k]);
      g.setIndex(b.index[q & 1]);
      g.setAttribute('aWho', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 4), 4));
      g.setAttribute('aAct', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 4), 4));
      const o = new THREE.InstancedMesh(g, ghost ? GHOST : mat, Math.max(1, n));
      o.count = 0;
      o.frustumCulled = false;
      o.castShadow = ghost;
      o.receiveShadow = L < 2;
      o.customDepthMaterial = mat.userData.depth;
      o.layers.set(L < 2 || ghost ? 2 : 3);
      if (ghost) {
        o.onBeforeRender = () => {
          o.count = 0;
        };
        o.onAfterRender = () => {
          o.count = this.cnt[6];
        };
      }
      for (const a of [g.attributes.aWho, g.attributes.aAct, o.instanceMatrix]) a.setUsage(THREE.DynamicDrawUsage);
      this.group.add(o);
      return o;
    });
    this.cnt = [0, 0, 0, 0, 0, 0, 0];
    this.fr = new THREE.Frustum();
    this.pm = new THREE.Matrix4();
    this.sp = new THREE.Sphere(new THREE.Vector3(), 3);
  }
  put(L, i) {
    const o = this.meshes[L],
      k = this.cnt[L]++,
      m = o.instanceMatrix.array,
      w = o.geometry.attributes.aWho.array,
      a = o.geometry.attributes.aAct.array;
    for (let j = 0; j < 16; j++) m[k * 16 + j] = this.M[i * 16 + j];
    for (let j = 0; j < 4; j++) {
      w[k * 4 + j] = this.W[i * 4 + j];
      a[k * 4 + j] = this.A[i * 4 + j];
    }
  }
  excitement(v) {
    this.want = clamp(v, 0, 1);
    return this;
  }
  update(dt, cams) {
    this.exc.value += (this.want - this.exc.value) * Math.min(1, dt * 1.6);
    const list = Array.isArray(cams) ? cams : [cams],
      c0 = list[0],
      e = c0.matrixWorld.elements;
    if (
      (this.wait -= dt) > 0 &&
      list.length === 1 &&
      Math.abs(e[12] - this.at.x) + Math.abs(e[14] - this.at.y) < 2.5 &&
      Math.abs(e[8] - this.at.z) + Math.abs(e[10] - this.at.w) < 0.05
    )
      return;
    this.wait = 0.5;
    this.at.set(e[12], e[14], e[8], e[10]);
    const { cnt, dist } = this,
      reach = dist[2] * Math.min(1.2, 0.5 + 0.5 * quality.foliage);
    cnt.fill(0);
    for (let i = 0; i < this.n; i++) {
      const x = this.X[i * 3],
        y = this.X[i * 3 + 1],
        z = this.X[i * 3 + 2];
      let best = 1e9;
      for (let j = 0; j < list.length; j++) {
        const m = list[j].matrixWorld.elements,
          dx = x - m[12],
          dy = y - m[13],
          dz = z - m[14],
          d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > reach || d >= best) continue;
        if (d > 5 && -(dx * m[8] + dy * m[9] + dz * m[10]) < d * 0.18) continue;
        best = d;
      }
      if (best > reach) continue;
      const L = (best < dist[0] ? 0 : best < dist[1] ? 2 : 4) + (this.A[i * 4 + 2] & EXTRA ? 1 : 0);
      this.put(L, i);
      if (best < this.cast) this.put(6, i);
    }
    for (let L = 0; L < 7; L++) {
      const o = this.meshes[L],
        n = cnt[L];
      o.count = n;
      o.visible = n > 0;
      if (!n) continue;
      for (const a of [o.instanceMatrix, o.geometry.attributes.aWho, o.geometry.attributes.aAct]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
  dispose() {
    for (const o of this.meshes) {
      o.dispose();
      o.geometry.dispose();
    }
    this.material.dispose();
    this.material.userData.depth?.dispose();
    this.group.removeFromParent();
  } // the geometry too: the world cannot find it once the group is gone, and the body it shares is simply sent again when the next crowd is drawn
}
/** Fill a strip with standing places: along from [x,z] to [x,z], rows deep, all looking the way `look` points ([dx,dz]). Returns items for Crowd. */
export function rowsOf(a, b, { rows = 3, gap = 0.72, deep = 0.8, look = null, y = 0, seed = 1, fill = 0.9, kind, action } = {}) {
  const r = rng(seed * 331 + 7),
    L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
    n = look || [t[1], -t[0]],
    q = Math.hypot(...n),
    ry = Math.atan2(n[0], n[1]),
    out = [];
  for (let j = 0; j < rows; j++)
    for (let u = gap * (0.3 + 0.5 * (j % 2)); u < L; u += gap)
      if (r() < fill * (1 - j * 0.06)) {
        const du = u + r.range(-0.18, 0.18),
          dv = j * deep + r.range(-0.2, 0.2),
          x = a[0] + t[0] * du - (n[0] / q) * dv,
          z = a[1] + t[1] * du - (n[1] / q) * dv;
        out.push({
          x,
          y: typeof y === 'function' ? y(x, z) : y,
          z,
          ry: ry + r.range(-0.35, 0.35),
          kind: kind ?? (j === 0 && r.chance(0.3) ? 'child' : undefined),
          action,
        });
      }
  return out;
}

// ---------------------------------------------------------------- posed by hand
const _p = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _k = new THREE.Vector3(),
  _e = new THREE.Vector3(),
  X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1),
  _q = new THREE.Quaternion();
const turnV = (ax, a) => {
  if (!a) return;
  _q.setFromAxisAngle(ax, a);
  _p.sub(_k).applyQuaternion(_q).add(_k);
  _n.applyQuaternion(_q);
};
const limb = (v, sx, [ab = 0, fl = 0, tw = 0, el = 0], b, len) => {
    _k.set(v[0], v[1] - len, v[2]);
    turnV(X, -el * b);
    _k.set(...v);
    turnV(Y, -sx * tw);
    turnV(X, -fl);
    turnV(Z, sx * ab);
  },
  shank = (v, sx, [sw = 0, sp = 0.05, kn = 0], b) => {
    _k.set(v[0], v[1] - (HIP - KNEE), v[2]);
    turnV(X, kn * b);
    _k.set(...v);
    turnV(X, -sw);
    turnV(Z, sx * sp);
  };
/** Draw one person into a PaintKit at the current group. o: { wear: [names from WEAR], skin, top, bottom, accent, hair, shoe, kidTop (css colours), print: 'kanga:jua', fan: 'fan:twende', lod: 0..2, s,
 *  L, R: [abduct, forward, twist inward, elbow], legL, legR: [forward, spread, knee], lean, roll, twist, head: [turn, nod, tilt], x, y, z, ry }  (radians). The figure faces +Z. */
export function figure(k, o = {}) {
  const b = bodyOf(o.lod || 0),
    set = new Set([ALL, ...(o.wear || ['trousers', 'short', 'hair']).map(w => WEAR[w])]),
    L = o.L || [0.12, 0.05, 0.12, 0.3],
    R = o.R || [0.12, 0.02, 0.12, 0.3],
    lL = o.legL || [0.02, 0.05, 0.05],
    lR = o.legR || [0.02, 0.05, 0.05],
    [ht = 0, hn = 0, hl = 0] = o.head || [],
    pos = [],
    nor = [],
    uv = [],
    col = [],
    fx = [],
    c = new THREE.Color(),
    C = {
      skin: SKIN[2],
      top: '#12b5ae',
      bottom: '#24345c',
      accent: '#ffb21a',
      hair: HAIR[0],
      shoe: '#1b1a1f',
      kidTop: '#ff6a4d',
      straw: '#d9b36a',
      ...o,
    },
    W = rects[0],
    find = n => rects[Math.max(0, PRINTS.indexOf(n))];
  const cols = [
    C.skin,
    C.top,
    C.bottom,
    C.accent,
    C.hair,
    C.shoe,
    o.print ? '#fff' : C.bottom,
    '#f4efe4',
    '#1b1a1f',
    '#bfe0ff',
    '#fff',
    C.straw,
    C.kidTop,
    '#ff7a14',
    '#fff',
  ];
  for (let i = 0; i < b.I.length; i += 3) {
    if (!set.has(b.R[b.I[i] * 4 + 3]) || b.R[b.I[i] * 4 + 2] === 14) continue;
    for (let j = 0; j < 3; j++) {
      const v = b.I[i + j],
        lb = b.R[v * 4],
        w = b.R[v * 4 + 1],
        mt = b.R[v * 4 + 2];
      _p.fromArray(b.P, v * 3);
      _n.fromArray(b.N, v * 3);
      if (lb === 2) limb([SX, SHO, 0], 1, L, w, ARM);
      else if (lb === 3 || lb === 12) limb([-SX, SHO, 0], -1, R, w, ARM);
      else if (lb === 7 || lb === 8)
        limb([lb === 7 ? 0.125 : -0.125, 1.82, -0.045], lb === 7 ? 1 : -1, (lb === 7 ? o.kidL : o.kidR) || [2.5, 0.1, 0, 0.5], w, 0.145);
      else if (lb === 1) {
        _k.set(0, NECK, 0);
        turnV(Z, hl);
        turnV(X, hn);
        turnV(Y, ht);
      } else if (lb === 4) shank([0.088, HIP, 0], 1, lL, w);
      else if (lb === 5) shank([-0.088, HIP, 0], -1, lR, w);
      else if (lb === 11) shank([0, HIP, 0], 0, o.skirt || [(lL[0] + lR[0]) / 2, 0, (lL[2] + lR[2]) / 2], w);
      else if (lb === 9) {
        const px = _p.x,
          py = _p.y,
          pz = _p.z,
          nx = _n.x,
          ny = _n.y,
          nz = _n.z;
        _p.set(-SX, 0.745, 0.02);
        limb([-SX, SHO, 0], -1, R, 1, ARM);
        _e.copy(_p);
        _p.set(px, py, pz);
        _n.set(nx, ny, nz);
        _k.set(0, 0, 0);
        turnV(Z, o.tiltUmbrella || 0.08);
        _p.add(_e);
      }
      if (lb < 4 || (lb > 5 && lb !== 11)) {
        _k.set(0, HIP, 0);
        turnV(Z, o.roll || 0);
        turnV(X, o.lean || 0);
        turnV(Y, o.twist || 0);
      }
      pos.push(_p.x, _p.y, _p.z);
      nor.push(_n.x, _n.y, _n.z);
      const rc = mt === 6 && o.print ? find(o.print) : mt === 10 ? find(o.fan || 'flag:rally') : W;
      uv.push(rc.x + b.U[v * 2] * rc.z, rc.y + b.U[v * 2 + 1] * rc.w);
      c.set(cols[mt]).multiplyScalar(b.T[v * 2]);
      col.push(c.r, c.g, c.b);
      fx.push(mt === 9 ? -2.6 : mt === 13 ? 0.12 : 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const n0 = k.P.length / 3;
  k.group({ x: o.x || 0, y: o.y || 0, z: o.z || 0, ry: o.ry || 0, s: o.s || 1 }, () => {
    k.paint('#fff');
    k.emit(g, {}, uv);
  });
  for (let i = 0; i < col.length; i++) k.C[n0 * 3 + i] = col[i];
  for (let i = 0; i < fx.length; i++) k.F[(n0 + i) * 4] = fx[i];
  return k;
}
const placed = (k, o, fn) =>
  k.group({ x: o.x || 0, y: o.y || 0, z: o.z || 0, ry: o.ry || 0, s: o.s || 1 }, () =>
    k.group({ y: HIP, ry: o.twist || 0, rx: o.lean || 0, rz: o.roll || 0 }, fn),
  );
/** Draw something fixed to the head of a figure() posed with the same o. Coordinates of a person standing at the origin: eyes at y 1.57, crown 1.74, face towards +Z. */
export const onHead = (k, o, fn) =>
  placed(k, o, () => {
    const [ry = 0, rx = 0, rz = 0] = o.head || [];
    k.group({ y: NECK - HIP, ry, rx, rz }, () => k.group({ y: -NECK }, fn));
  });
/** Where a hand of that figure is: [x, y, z]. side: 1 their left, -1 their right. */
export const handAt = (o, side) => {
  const k = new PaintKit(),
    [ab = 0, fl = 0, tw = 0, el = 0] = (side > 0 ? o.L : o.R) || [];
  let p;
  placed(k, o, () =>
    k.group({ x: side * SX, y: SHO - HIP, rz: side * ab }, () =>
      k.group({ rx: -fl }, () =>
        k.group({ ry: -side * tw }, () =>
          k.group({ y: -ARM, rx: -el }, () =>
            k.group({ y: 0.725 - SHO + ARM }, () => {
              p = new THREE.Vector3().setFromMatrixPosition(k.stack.at(-1)).toArray();
            }),
          ),
        ),
      ),
    ),
  );
  return p;
};
/** Hips to sit at height h above the feet: spread into figure(). */
export const seated = (h = 0.45, o = {}) => {
  const a = Math.acos(clamp((h - KNEE + 0.02) / (HIP - KNEE), -1, 1)),
    f = o.reach ?? 0;
  return { y: h - HIP + 0.02, legL: [a, o.spread ?? 0.1, a - f], legR: [a - 0.06, o.spread ?? 0.1, a - 0.06 - f], ...o };
};
const posed = (draw, o = {}) =>
  prop(
    [
      [
        k => {
          draw(k, 0);
          k.ground(0.6, 0.25);
        },
        45,
      ],
      [
        k => {
          draw(k, 1);
          k.ground(0.6, 0.25);
        },
        140,
      ],
      [k => draw(k, 2), 420],
    ],
    { material: structMaterial({ double: true, ...o }) },
  );
/** Rally marshal with a real flag. Same size and facing as everyone else. */
export function marshal({ flag = 'flag:rally', seed = 1 } = {}) {
  const r = rng(seed + 5),
    s = r.int(0, 6);
  return posed(
    (k, lod) => {
      figure(k, {
        lod,
        wear: ['trousers', 'long', 'vest', 'cap'],
        skin: SKIN[s],
        top: '#24345c',
        bottom: '#33333d',
        accent: '#f08a2c',
        L: [0.55, -0.2, 0.9, 1.5],
        R: [1.9, 0.5, 0, 0.25],
        head: [-0.2, 0, 0],
        twist: 0.1,
        legL: [0.05, 0.1, 0.05],
        legR: [-0.03, 0.12, 0.05],
      });
      if (lod > 1) return;
      k.group({ x: -0.72, y: 1.62, z: 0.28, rz: 0.35 }, () => {
        k.paint('#e9e2d2').cyl(0.013, 0.013, 1.15, { y: -0.18, seg: 4 });
        k.cloth(flag, 0.95, 0.62, { kind: 'flag', x: 0.01, y: 0.64, seg: lod ? [3, 1] : [9, 4], phase: 1 });
      });
    },
    { cloth: true },
  );
}
/** Fisherman on an upturned crate mending his net. */
export function fisherman({ seed = 1 } = {}) {
  return posed((k, lod) => {
    const r = rng(seed);
    figure(k, {
      lod,
      wear: ['shorts', 'shins', 'short', 'hat'],
      skin: SKIN[1],
      top: '#8fd0e8',
      bottom: '#5d6f8c',
      accent: '#c2451e',
      ...seated(0.42, { spread: 0.28 }),
      L: [0.25, 0.85, 0.35, 1.0],
      R: [0.3, 1.15, 0.45, 1.15],
      lean: 0.3,
      head: [0.05, 0.42, 0.06],
    });
    k.paint('#a37d4e', { gloss: -0.3 });
    if (lod < 2) for (let i = 0; i < 4; i++) k.box(0.52, 0.085, 0.4, { y: 0.02 + i * 0.1, z: -0.06 });
    k.paint('#5b3d22').box(0.5, 0.4, 0.38, { z: -0.06 });
    // net: a drape over the knees, spreading into a heap
    const N = lod ? 5 : 12,
      Mz = lod ? 4 : 11,
      at = (i, j) => {
        const u = i / N - 0.5,
          v = j / Mz,
          sp = lerp(0.55, 1.5, v);
        return [
          u * sp + 0.06 * Math.sin(j * 1.3),
          0.04 + 0.56 * Math.pow(1 - v, 2.2) * (1 - 2.2 * u * u) + 0.1 * Math.abs(Math.sin(i * 1.9 + j * 1.1)) * (v > 0.3 ? 1 : 0.3),
          0.42 + v * 1.15 + 0.05 * Math.sin(i * 2.1),
        ];
      },
      tri = [];
    for (let j = 0; j < Mz; j++)
      for (let i = 0; i < N; i++) {
        const a = at(i, j),
          b = at(i + 1, j),
          c = at(i + 1, j + 1),
          d = at(i, j + 1);
        if ((i + j) % 2 === 0 || lod) tri.push(...a, ...d, ...c, ...a, ...c, ...b);
      }
    k.paint('#1f8f86', { gloss: -0.2 }).raw(tri, { crease: 70 });
    if (lod) return;
    k.paint('#8fe0d2');
    for (let j = 0; j < Mz; j += 1)
      for (let i = j % 2; i < N; i += 2) k.tube([at(i, j), at(i + 1, j + 1)], 0.006, { sides: 3, seg: 1, cap: false, straight: true });
    for (let i = 0; i <= N; i += 1.5) {
      const q = at(Math.floor(i), Mz);
      k.paint('#ff7a2e', { gloss: 0.4 }).ball(0.045, { x: q[0], y: q[1] + 0.03, z: q[2] + 0.02, seg: 6, rows: 4, s: [1.3, 1, 1] });
    }
    k.paint('#b98a4e', { gloss: -0.3 }).lathe(
      [
        [0.17, 0],
        [0.24, 0.22],
        [0.25, 0.24],
        [0.22, 0.2],
      ],
      { x: 0.62, z: 0.1, seg: 9 },
    );
    for (let i = 0; i < 5; i++)
      k.paint(r.pick(['#9fb8c6', '#c9d6dc'])).ball(0.055, {
        x: 0.62 + r.range(-0.1, 0.1),
        y: 0.22,
        z: 0.1 + r.range(-0.1, 0.1),
        s: [1.9, 0.6, 0.8],
        ry: r() * 3,
        seg: 6,
        rows: 4,
      });
  });
}
/** Market trader on a stool under a big striped umbrella, with basins of fruit. */
export function vendor({ seed = 1 } = {}) {
  return posed((k, lod) => {
    const r = rng(seed * 11 + 2),
      pr = KANGA_IDS[(seed * 3) % KANGA_IDS.length],
      kc = KANGA_COLORS[pr],
      c1 = r.pick(['#e0301f', '#12b5ae', '#ff6a4d', '#ffb21a', '#3c7ac8']);
    figure(k, {
      lod,
      wear: ['skirt', 'short', 'scarf'],
      skin: SKIN[r.int(0, 5)],
      top: r.pick(['#fffdf6', kc[0]]),
      accent: kc[0],
      print: 'kanga:' + pr,
      ...seated(0.44, { spread: 0.2 }),
      skirt: [1.25, 0, 1.2],
      L: [0.2, 0.7, 0.3, 0.8],
      R: [0.5, 1.2, 0.1, 0.5],
      lean: 0.08,
      twist: -0.12,
      head: [-0.3, 0.08, 0.05],
    });
    k.paint('#7a4e2c').cyl(0.2, 0.22, 0.44, { seg: lod ? 5 : 9, z: -0.02 });
    const n = lod ? 6 : 10,
      R1 = 1.35,
      y = 2.12;
    k.paint('#e9e2d2').cyl(0.022, 0.026, 2.5, { x: -0.62, z: -0.12, seg: lod ? 3 : 6 });
    if (!lod) k.paint('#8a8d96').cyl(0.24, 0.28, 0.1, { x: -0.62, z: -0.12, seg: 8 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        b = ((i + 1) / n) * TAU,
        m = (a + b) / 2,
        P = (q, h, z) => [-0.62 + Math.cos(q) * z, h, -0.12 + Math.sin(q) * z];
      k.paint(i % 2 ? '#fffaf0' : c1);
      k.raw(
        [...P(a, y, R1), ...P(b, y, R1), ...P(0, y + 0.46, 0.01)].slice(0, 9).reduce((o, v, j, q) => {
          if (j % 9 === 0) o.push(...q.slice(0, 3), ...q.slice(6, 9), ...q.slice(3, 6));
          return o;
        }, []),
        { crease: 60 },
      );
      if (!lod) k.raw([...P(a, y, R1), ...P(b, y, R1), ...P(m, y - 0.16, R1 * 1.01)], { crease: 5 });
    }
    if (lod > 1) return;
    for (let i = 0; i < 4; i++) {
      const x = -0.5 + i * 0.42,
        z = 0.72 + (i % 2) * 0.12,
        f = r.pick(['#f58f1e', '#d8301f', '#f7c52b', '#7fae2e', '#c25a8a']);
      k.paint(['#2f86c4', '#e86aa0', '#12b5ae', '#f4efe4'][i], { gloss: 0.35 }).lathe(
        [
          [0.12, 0],
          [0.19, 0.13],
          [0.2, 0.14],
          [0.17, 0.11],
        ],
        { x, z, y: 0.26, seg: lod ? 6 : 10 },
      );
      for (let j = 0; j < (lod ? 1 : 6); j++)
        k.paint(f, { gloss: 0.2, jitter: 0.15 }).ball(lod ? 0.14 : 0.062, {
          x: x + (lod ? 0 : Math.cos(j * 1.05) * 0.09 * (j ? 1 : 0)),
          y: 0.4 + (j ? 0 : lod ? -0.04 : 0.05),
          z: z + (lod ? 0 : Math.sin(j * 1.05) * 0.09 * (j ? 1 : 0)),
          ico: 0,
        });
    }
    k.paint('#a37d4e', { gloss: -0.3 }).box(1.75, 0.24, 0.5, { x: 0.13, z: 0.78 });
  });
}
/** Child sitting on a wall, arms in the air. The origin is on top of the wall, legs hang down over +Z. */
export function kidOnWall({ seed = 1 } = {}) {
  const r0 = rng(seed + 40),
    o = {
      top: r0.pick(['#ffb21a', '#ff6a4d', '#12b5ae', '#f5d547', '#ee74a8']),
      bottom: r0.pick(['#24345c', '#5d6f8c', '#c2451e']),
      skin: SKIN[r0.int(0, 6)],
      head: r0.pick(['hair', 'cap', 'afro', 'bun']),
    };
  return posed((k, lod) =>
    figure(k, {
      lod,
      s: 0.74,
      wear: ['shorts', 'shins', 'short', o.head === 'bun' ? 'hair' : o.head, ...(o.head === 'bun' ? ['bun'] : [])],
      skin: o.skin,
      top: o.top,
      bottom: o.bottom,
      accent: '#e0301f',
      y: -HIP * 0.74 + 0.07,
      z: -0.1,
      legL: [1.5, 0.12, 1.35],
      legR: [1.42, 0.12, 1.0],
      L: [2.45, 0.2, 0, 0.35],
      R: [2.6, 0.1, 0, 0.15],
      lean: -0.08,
      head: [0.1, -0.12, 0.08],
    }),
  );
}
/** Two elders on a stone bench over a game of bao. The bench is not included: seats at 0.46 m, facing +Z. */
export function baoPlayers({ seed = 1 } = {}) {
  return posed((k, lod) => {
    const r = rng(seed + 9);
    for (const s of [-1, 1])
      figure(k, {
        lod,
        x: s * 0.55,
        ry: -s * 0.95,
        wear: ['skirt', 'long', 'kofia'],
        skin: SKIN[r.int(0, 5)],
        top: s < 0 ? '#f4efe4' : '#e6dcc2',
        bottom: s < 0 ? '#f4efe4' : '#e6dcc2',
        hair: HAIR[3],
        ...seated(0.47),
        skirt: [1.35, 0, 1.3],
        L: s < 0 ? [0.3, 0.9, 0.4, 0.9] : [0.35, 0.55, 0.2, 1.5],
        R: s < 0 ? [0.3, 0.5, 0.2, 1.3] : [0.2, 1.0, 0.5, 0.7],
        lean: 0.2,
        head: [0, 0.38, 0],
      });
    if (lod > 1) return;
    k.paint('#6b3f22', { gloss: 0.2 }).block(0.3, 0.06, 0.62, { b: 0.02, y: 0.5, z: 0.28, ry: Math.PI / 2 });
    k.paint('#2a160c');
    if (!lod) for (let i = 0; i < 16; i++) k.cyl(0.022, 0.022, 0.004, { x: -0.24 + (i % 8) * 0.068, y: 0.561, z: 0.23 + (i >> 3) * 0.1, seg: 6 });
    k.paint('#e8c46a', { gloss: 0.7 }).cyl(0.04, 0.055, 0.13, { x: 0.02, y: 0.47, z: 0.02, seg: 7 });
  });
}
