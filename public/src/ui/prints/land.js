// The climb, sea to stars, as one long cloth: the elevation profile of the rally, with each world a length sewn to the next.
// Units: x runs along the road, y down. The sea is y = 860, the summit y = 262. Layers are Prints in each world's inks, so a world
// that is still closed can be printed in plain indigo.
import { Print, poly, rect, ell, ring, wedge, star, diamond, hex, curve, limb, along, xf, T } from './pen.js';
import { palm, acacia, baobab, elephant, flamingo, dhow, groundsel, sunbird, leaf } from './emblems.js';
import { korosho } from './borders.js';
import { rng } from '../../core/math.js';
const TAU = Math.PI * 2,
  PI = Math.PI,
  each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
export const FLOOR = 1330,
  LEFT = -900,
  RIGHT = 5750;

const GROUND = [
  [-900, 905],
  [200, 900],
  [380, 880],
  [460, 846],
  [620, 838],
  [820, 820],
  [1000, 798],
  [1150, 770],
  [1300, 762],
  [1480, 754],
  [1660, 744],
  [1780, 694],
  [1880, 634],
  [2000, 618],
  [2200, 608],
  [2370, 606],
  [2470, 650],
  [2570, 716],
  [2700, 724],
  [2960, 722],
  [3070, 692],
  [3180, 634],
  [3300, 614],
  [3470, 606],
  [3560, 604],
  [3760, 596],
  [3870, 562],
  [3990, 502],
  [4110, 432],
  [4230, 384],
  [4330, 322],
  [4410, 268],
  [4470, 262],
  [4540, 306],
  [4640, 400],
  [4780, 560],
  [4960, 760],
  [5200, 960],
  [5750, 1100],
];
const smooth = along(GROUND, 14);
export const ground = x => {
  let a = 0,
    b = smooth.length - 1;
  if (x <= smooth[0][0]) return smooth[0][1];
  if (x >= smooth[b][0]) return smooth[b][1];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    smooth[m][0] <= x ? (a = m) : (b = m);
  }
  const p = smooth[a],
    q = smooth[b];
  return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0] || 1);
};
export const WORLD_X = {
  pwani: [-900, 1010],
  nyika: [1010, 1770],
  jiji: [1770, 2460],
  ziwa: [2460, 3090],
  moto: [3090, 3830],
  kilele: [3830, 5750],
  nyota: [4560, 5750],
};
export const ORDER = ['nyota', 'kilele', 'pwani', 'nyika', 'jiji', 'ziwa', 'moto']; // painted back to front

/* ---- the road ---- */
const ROAD = [
  [-900, 846],
  [-300, 846],
  [60, 846],
  [300, 846],
  [440, 842],
  [560, 834],
  [690, 846],
  [860, 820],
  [960, 838],
  [1060, 800],
  [1160, 806],
  [1250, 768],
  [1400, 792],
  [1590, 752],
  [1690, 772],
  [1770, 724],
  [1880, 716],
  [1850, 668],
  [1940, 662],
  [1995, 624],
  [2130, 640],
  [2290, 614],
  [2400, 626],
  [2500, 676],
  [2470, 718],
  [2590, 748],
  [2710, 730],
  [2830, 752],
  [2970, 726],
  [3080, 736],
  [3170, 692],
  [3140, 660],
  [3250, 640],
  [3370, 618],
  [3480, 622],
  [3560, 566],
  [3640, 606],
  [3700, 602],
  [3810, 628],
  [3900, 580],
  [3860, 548],
  [3990, 546],
  [4060, 500],
  [4020, 470],
  [4090, 440],
  [4220, 430],
  [4290, 384],
  [4240, 356],
  [4350, 342],
  [4390, 306],
  [4350, 288],
  [4430, 268],
  [4540, 236],
  [4648, 246],
  [4716, 204],
  [4720, 136],
  [4664, 92],
  [4596, 108],
  [4570, 172],
  [4606, 232],
  [4690, 252],
  [4800, 214],
  [4890, 140],
  [4960, 76],
  [5120, 20],
  [5320, -60],
  [5560, -110],
  [5750, -120],
];
/** Road stops, by event id: [x, y]. */
export const STOPS = {
  'pwani-1': [560, 834],
  'pwani-2': [860, 820],
  'nyika-1': [1250, 768],
  'nyika-2': [1590, 752],
  'jiji-1': [1995, 624],
  'jiji-2': [2290, 614],
  'ziwa-1': [2710, 730],
  'ziwa-2': [2970, 726],
  'moto-1': [3370, 618],
  'moto-2': [3700, 602],
  'kilele-1': [4090, 440],
  'kilele-2': [4430, 268],
  'nyota-1': [4960, 76],
};
export const road = (() => {
  const P = along(ROAD, 16),
    L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = L.at(-1),
    at = s => {
      s = Math.max(0, Math.min(len, s));
      let a = 0,
        b = L.length - 1;
      while (b - a > 1) {
        const m = (a + b) >> 1;
        L[m] <= s ? (a = m) : (b = m);
      }
      const t = (s - L[a]) / (L[b] - L[a] || 1);
      return [P[a][0] + (P[b][0] - P[a][0]) * t, P[a][1] + (P[b][1] - P[a][1]) * t, Math.atan2(P[b][1] - P[a][1], P[b][0] - P[a][0])];
    };
  const stop = {};
  for (const id in STOPS) {
    let best = 0,
      d = 1e9;
    P.forEach((p, i) => {
      const q = Math.hypot(p[0] - STOPS[id][0], p[1] - STOPS[id][1]);
      if (q < d) {
        d = q;
        best = L[i];
      }
    });
    stop[id] = best;
  }
  return { pts: P, L, len, at, stop };
})();

/* ---- strata: rows that follow the hill, each printed with the world's own small motif ---- */
const MOTIF = {
  scallop: (p, x, y, r, h, k, k2) =>
    p.at(x, y, 1, r, () => p.ink(k, wedge(0, h * 0.5, h * 0.62, -PI, 0)).ink(k2, wedge(0, h * 0.5, h * 0.28, -PI, 0))),
  tri: (p, x, y, r, h, k, k2) =>
    p.at(x, y, 1, r, () =>
      p
        .ink(
          k,
          poly([
            [-h * 0.5, h * 0.5],
            [0, -h * 0.42],
            [h * 0.5, h * 0.5],
          ]),
        )
        .ink(
          k2,
          poly([
            [-h * 0.2, h * 0.5],
            [0, h * 0.08],
            [h * 0.2, h * 0.5],
          ]),
        ),
    ),
  dots: (p, x, y, r, h, k) => p.at(x, y, 1, r, () => p.ink(k, ell(-h * 0.22, -h * 0.17, h * 0.1), ell(h * 0.22, h * 0.17, h * 0.1))),
  fish: (p, x, y, r, h, k, k2) =>
    p.at(x, y, h / 24, r, () =>
      p
        .ink(
          k,
          curve([
            [-13, 0, 1],
            [-3, -6.4],
            [7, -5.4],
            [14, 0, 1],
            [7, 5.4],
            [-3, 6.4],
          ]),
          poly([
            [-10, 0],
            [-19, -7],
            [-17, 0],
            [-19, 7],
          ]),
        )
        .ink(k2, ell(8, -1, 1.5)),
    ),
  window: (p, x, y, r, h, k, k2, i) =>
    p.at(x, y, 1, r, () => {
      const c = [k, k2, 'paper', k][i % 4];
      p.ink(c, rect(-h * 0.26, -h * 0.34, h * 0.22, h * 0.26), rect(h * 0.06, h * 0.06, h * 0.22, h * 0.26));
      p.ink([k2, k, k, 'paper'][i % 4], rect(h * 0.06, -h * 0.34, h * 0.22, h * 0.26), rect(-h * 0.26, h * 0.06, h * 0.22, h * 0.26));
    }),
  link: (p, x, y, r, h, k, k2, i) =>
    p.at(x, y, 1, r, () =>
      i % 2 ? p.ink(k, ring(0, 0, h * 0.36, h * 0.22)) : p.ink(k2, ell(0, 0, h * 0.42, h * 0.15), ell(0, 0, h * 0.3, h * 0.05, true)),
    ),
  nut: (p, x, y, r, h, k, k2, i) =>
    p.at(
      x,
      y,
      h / 86,
      r + (i % 2 ? PI : 0),
      () =>
        p
          .ink(i % 2 ? k2 : k, korosho())
          .ink('ink', ell(3, 10, 6.5))
          .ink('paper', ell(3, 10, 2.6)),
      1,
    ),
  ripple: (p, x, y, r, h, k, _, i, s) =>
    p.at(x, y, 1, r, () =>
      p.ink(
        k,
        limb(
          [
            [-s * 0.5, 0],
            [-s * 0.25, -h * 0.17],
            [0, 0],
            [s * 0.25, h * 0.17],
            [s * 0.5, 0],
          ],
          h * 0.1,
        ),
      ),
    ),
  hex: (p, x, y, r, h, k, k2) => p.at(x, y, 1, r, () => p.ink(k, hex(0, 0, h * 0.46)).ink(k2, hex(0, 0, h * 0.24))),
  flame: (p, x, y, r, h, k, k2) =>
    p.at(x, y, 1, r, () => {
      const f = (s, c) =>
        p.ink(
          c,
          curve([
            [-h * 0.3 * s, h * 0.5, 1],
            [-h * 0.36 * s, h * 0.5 - h * 0.34 * s],
            [-h * 0.06 * s, h * 0.5 - h * 0.6 * s],
            [-h * 0.04 * s, h * 0.5 - h * 0.98 * s, 1],
            [h * 0.26 * s, h * 0.5 - h * 0.62 * s],
            [h * 0.36 * s, h * 0.5 - h * 0.26 * s],
            [h * 0.3 * s, h * 0.5, 1],
          ]),
        );
      f(1, k);
      f(0.5, k2);
    }),
  gem: (p, x, y, r, h, k, k2) => p.at(x, y, 1, r, () => p.ink(k, diamond(0, 0, h * 0.62, h * 0.8)).ink(k2, diamond(0, 0, h * 0.26, h * 0.34))),
  flake: (p, x, y, r, h, k) =>
    p.ink(
      k,
      each(3, i => {
        const a = (i * PI) / 3,
          c = Math.cos(a) * h * 0.3,
          s = Math.sin(a) * h * 0.3;
        return limb(
          [
            [x - c, y - s],
            [x + c, y + s],
          ],
          h * 0.085,
          { cap: 'flat' },
        );
      }),
    ),
  star: (p, x, y, r, h, k, k2) => p.ink(k, star(x, y, 4, h * 0.4, h * 0.12)).ink(k2, ell(x, y, h * 0.06)),
};
const ROWS = {
  // [thickness, ground ink, motif, motif ink, second ink, spacing]
  pwani: [
    [24, 'paper'],
    [44, 'b', 'scallop', 'paper', 'ink', 56],
    [12, 'paper'],
    [54, 'ink', 'fish', 'a', 'ink', 76],
    [14, 'a'],
    [46, 'paper', 'tri', 'b', 'paper', 46],
    [16, 'ink'],
    [60, 'a', 'fish', 'paper', 'ink', 92],
    [18, 'b'],
    [70, 'ink', 'scallop', 'a', 'b', 86],
    [200, 'ink'],
  ],
  nyika: [
    [22, 'a'],
    [14, 'b'],
    [50, 'ink', 'tri', 'b', 'a', 52],
    [14, 'a'],
    [34, 'ink', 'dots', 'paper', '', 26],
    [16, 'b'],
    [62, 'a', 'tri', 'ink', 'b', 64],
    [14, 'b'],
    [40, 'ink', 'dots', 'paper', '', 30],
    [70, 'b', 'gem', 'a', 'ink', 58],
    [18, 'ink'],
    [240, 'a'],
  ],
  jiji: [
    [20, 'ink'],
    [10, 'b'],
    [48, 'ink', 'window', 'b', 'c', 34],
    [12, 'a'],
    [56, 'ink', 'link', 'b', 'c', 36],
    [12, 'b'],
    [46, 'a', 'window', 'ink', 'c', 40],
    [14, 'ink'],
    [60, 'a', 'gem', 'b', 'ink', 62],
    [12, 'c'],
    [56, 'ink', 'window', 'b', 'a', 42],
    [300, 'ink'],
  ],
  ziwa: [
    [18, 'c'],
    [22, 'a'],
    [66, 'ink', 'nut', 'a', 'b', 58],
    [12, 'c'],
    [36, 'b', 'ripple', 'ink', '', 60],
    [14, 'a'],
    [60, 'c', 'ripple', 'a', '', 98],
    [16, 'ink'],
    [74, 'a', 'nut', 'c', 'ink', 74],
    [14, 'b'],
    [300, 'ink'],
  ],
  moto: [
    [18, 'ink'],
    [44, 'b', 'hex', 'ink', 'a', 42],
    [10, 'c'],
    [66, 'ink', 'flame', 'a', 'c', 44],
    [12, 'a'],
    [38, 'b', 'dots', 'c', '', 32],
    [14, 'c'],
    [70, 'a', 'flame', 'ink', 'c', 58],
    [14, 'ink'],
    [60, 'b', 'hex', 'a', 'ink', 58],
    [300, 'ink'],
  ],
  kilele: [
    [20, 'paper'],
    [22, 'b'],
    [46, 'a', 'flake', 'b', '', 44],
    [12, 'c'],
    [60, 'ink', 'gem', 'b', 'a', 48],
    [14, 'b'],
    [56, 'a', 'tri', 'b', 'c', 60],
    [12, 'paper'],
    [44, 'ink', 'dots', 'c', '', 34],
    [70, 'a', 'flake', 'c', '', 66],
    [16, 'b'],
    [66, 'ink', 'gem', 'c', 'ink', 62],
    [14, 'a'],
    [80, 'a', 'flake', 'b', '', 74],
    [400, 'ink'],
  ],
};
/** A sewn edge between two cloths. */
const seam = (x, y) => x + Math.sin(y * 0.011 + x) * 16;
function strata(p, w) {
  const [x0, x1] = WORLD_X[w],
    step = 12,
    xs = [];
  for (let x = x0; x < x1; x += step) xs.push(x);
  xs.push(x1);
  const edge = (d, flip) => {
    const a = xs.map(x => [x === x0 ? seam(x0, ground(x0) + d) : x === x1 ? seam(x1, ground(x1) + d) : x, Math.min(FLOOR, ground(x) + d)]);
    return flip ? a.reverse() : a;
  };
  let d = 0;
  for (const [t, k, m, mk, mk2, sp] of ROWS[w]) {
    const b = d + t + (t >= 200 ? 600 : 0);
    const L = [],
      R = [];
    for (let q = d + 14; q < b - 2; q += 26) {
      R.push([seam(x1, ground(x1) + q), Math.min(FLOOR, ground(x1) + q)]);
      L.unshift([seam(x0, ground(x0) + q), Math.min(FLOOR, ground(x0) + q)]);
    }
    p.ink(k, poly([...edge(d), ...R, ...edge(b, true), ...L]));
    if (m) {
      const n = Math.max(1, Math.round((x1 - x0) / sp)),
        s = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + (i + 0.5) * s,
          y = ground(x) + d + t / 2;
        const mx = seam(x0, y),
          Mx = seam(x1, y);
        if (y > FLOOR || (m !== 'ripple' && (x - sp * 0.5 < mx - 3 || (x + sp * 0.5 > Mx + 3 && x1 < 5000)))) continue;
        MOTIF[m](p, x, y, Math.atan2(ground(x + 8) - ground(x - 8), 16), t, mk, mk2, i, s);
      }
    }
    d += t;
    if (d > 900) break;
  }
}

/* ---- landmarks ---- */
const bird = (x, y, s) => [
  limb(
    [
      [x - 9 * s, y],
      [x - 4 * s, y - 6 * s],
      [x, y],
    ],
    [0.4, 2.4 * s, 0.5],
  ),
  limb(
    [
      [x, y],
      [x + 5 * s, y - 6 * s],
      [x + 11 * s, y - 1 * s],
    ],
    [0.5, 2.4 * s, 0.4],
  ),
];
function giraffe(p, x, y, s, k, cut, fl = 1) {
  p.at(
    x,
    y,
    s,
    0,
    () => {
      p.ink(
        k,
        curve([
          [-26, -58],
          [-14, -64],
          [6, -70],
          [16, -78],
          [30, -120],
          [36, -146],
          [42, -156],
          [52, -154],
          [66, -146],
          [67, -141],
          [54, -140],
          [46, -138],
          [40, -112],
          [32, -78],
          [27, -56],
          [25, -40],
          [24, 0, 1],
          [18, 0, 1],
          [16, -36],
          [12, -46],
          [-8, -44],
          [-14, -40],
          [-15, 0, 1],
          [-21, 0, 1],
          [-23, -34],
          [-28, -46],
        ]),
        limb(
          [
            [42, -154],
            [40, -164],
          ],
          2.4,
        ),
        limb(
          [
            [47, -155],
            [47, -165],
          ],
          2.4,
        ),
        limb(
          [
            [-26, -57],
            [-33, -46],
            [-32, -32],
          ],
          [2.6, 1.8, 3],
        ),
      );
      p.ink(
        cut,
        [
          [-14, -55, 4.5],
          [-4, -58, 5],
          [6, -56, 4.6],
          [14, -64, 5],
          [22, -72, 4],
          [25, -88, 3.8],
          [29, -101, 3.6],
          [33, -116, 3.4],
          [36, -130, 3],
          [18, -52, 3.6],
          [-20, -50, 3],
        ].map(([a, b, r]) =>
          poly([
            [a - r, b - r * 0.5],
            [a, b - r],
            [a + r, b - r * 0.3],
            [a + r * 0.7, b + r * 0.8],
            [a - r * 0.6, b + r * 0.7],
          ]),
        ),
      );
    },
    fl,
  );
}
const cloths = (p, x0, y0, x1, y1, list) => {
  const n = list.length,
    sag = 16,
    at = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * PI) * sag];
  p.ink('ink', limb([at(0), at(0.25), at(0.5), at(0.75), at(1)], 1.6));
  list.forEach(([k, m], i) => {
    const a = at((i + 0.14) / n),
      b = at((i + 0.86) / n),
      h = 26;
    p.ink(k, poly([a, b, [b[0] - 1, b[1] + h], [a[0] + 2, a[1] + h + 2]])).ink(
      m,
      ell((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + h * 0.5, 4.6),
      poly([
        [a[0] + 1, a[1] + h - 3],
        [b[0] - 1, b[1] + h - 5],
        [b[0] - 1, b[1] + h - 2],
        [a[0] + 1, a[1] + h],
      ]),
    );
  });
};
const LANDMARKS = {
  pwani(p) {
    // the sea first
    p.ink(
      'a',
      curve([
        [-900, 806, 1],
        [300, 806, 1],
        [430, 806, 1],
        [436, 870, 1],
        [-900, 870, 1],
      ]),
    ).ink(
      'paper',
      [
        [-820, 818, 120],
        [-640, 826, 70],
        [-420, 816, 150],
        [-120, 824, 90],
        [40, 815, 130],
        [250, 822, 80],
        [330, 814, 60],
      ].map(([x, y, w]) => ell(x, y, w * 0.5, 1.7)),
    );
    p.ink('ink', rect(-900, 866, 1330, 464));
    const wav = (y, r, k, off, x1 = 420) =>
      p.ink(
        k,
        each(Math.ceil((x1 + 900) / (r * 2)), i => {
          const x = -900 + off + i * r * 2;
          return curve([
            [x, y, 1],
            [x + r * 0.9, y - r * 0.62],
            [x + r * 2, y, 1],
            [x + r * 1.15, y - r * 0.14],
          ]);
        }),
      );
    wav(872, 22, 'a', 0, 400);
    wav(894, 18, 'paper', 10, 380);
    wav(918, 26, 'a', -6);
    wav(950, 22, 'a', 14);
    wav(984, 30, 'b', 0);
    wav(1022, 26, 'a', 8);
    wav(1062, 34, 'a', -10);
    wav(1110, 28, 'paper', 0);
    wav(1160, 38, 'a', 12);
    wav(1212, 32, 'a', 0);
    wav(1262, 40, 'b', 6);
    p.at(-250, 762, 0.98, 0, () => dhow(p));
    p.at(120, 788, 0.5, 0, () => dhow(p, { sail: 'b', stripe: 'paper', line: 'ink', flag: 'a' }));
    p.at(-560, 782, 0.62, 0, () => dhow(p, { sail: 'a', stripe: 'paper', line: 'b', flag: 'b' }));
    // causeway on arches
    p.ink('paper', rect(-900, 850, 1360, 18))
      .ink(
        'paper',
        each(26, i => {
          const x = -880 + i * 52;
          return poly([
            [x, 866],
            [x + 14, 866],
            [x + 12, 894],
            [x + 2, 894],
          ]);
        }),
      )
      .ink('b', rect(-900, 864, 1360, 4));
    // the old town
    const box = (x, y, w, h2, k = 'paper') => p.ink('ink', rect(x - 2.4, y - h2 - 2.4, w + 4.8, h2 + 8)).ink(k, rect(x, y - h2, w, h2 + 4));
    const arch = (x, y, w, h2, k = 'ink') =>
      p.ink(
        k,
        curve([
          [x, y, 1],
          [x, y - h2 * 0.6],
          [x + w / 2, y - h2, 1],
          [x + w, y - h2 * 0.6],
          [x + w, y, 1],
        ]),
      );
    const cren = (x, y, w, k = 'paper') =>
      p
        .ink(
          'ink',
          each(Math.round(w / 13), i =>
            poly([
              [x + i * 13 - 2, y],
              [x + i * 13 + 4, y - 12],
              [x + i * 13 + 10.5, y],
            ]),
          ),
        )
        .ink(
          k,
          each(Math.round(w / 13), i =>
            poly([
              [x + i * 13 + 0.6, y + 2],
              [x + i * 13 + 4.2, y - 7],
              [x + i * 13 + 7.8, y + 2],
            ]),
          ),
        );
    box(640, 842, 44, 96);
    cren(640, 744, 44);
    arch(654, 806, 16, 30, 'a');
    box(688, 840, 60, 62);
    arch(700, 838, 16, 34, 'b');
    arch(724, 814, 12, 20);
    box(752, 836, 52, 118, 'b');
    cren(752, 716, 52, 'b');
    arch(764, 774, 12, 26, 'paper');
    arch(784, 774, 12, 26, 'paper');
    arch(768, 832, 20, 38, 'ink');
    box(808, 834, 58, 74);
    arch(818, 804, 12, 22, 'a');
    arch(840, 804, 12, 22, 'a');
    box(870, 832, 36, 100);
    cren(870, 730, 36);
    arch(880, 792, 14, 28, 'ink');
    // the fort gate the road goes through
    box(440, 850, 30, 128);
    box(520, 846, 30, 128);
    box(466, 772, 58, 48);
    cren(436, 720, 38);
    cren(516, 716, 38);
    cren(466, 722, 58);
    p.ink('b', rect(442, 756, 26, 6), rect(522, 752, 26, 6), rect(468, 762, 54, 5));
    p.ink('ink', star(495, 744, 8, 10, 5));
    arch(449, 812, 10, 20);
    arch(530, 808, 10, 20);
    cloths(p, 550, 742, 640, 756, [
      ['b', 'paper'],
      ['a', 'ink'],
      ['paper', 'b'],
    ]);
    cloths(p, 684, 762, 752, 740, [
      ['a', 'paper'],
      ['b', 'ink'],
    ]);
    cloths(p, 804, 740, 870, 748, [
      ['paper', 'a'],
      ['b', 'paper'],
    ]);
    palm(p, 604, 838, 1.02, 'ink', 'a', 1, 'b');
    palm(p, 410, 862, 0.86, 'ink', 'a', -1, 'b');
    palm(p, 930, 814, 1.16, 'ink', 'a', 1, 'b');
    palm(p, 966, 808, 0.8, 'ink', 'a', -1, 'b');
    p.ink('ink', bird(300, 640, 1.5), bird(340, 610, 1.1), bird(-60, 590, 1.6), bird(-90, 622, 1));
  },
  nyika(p) {
    // a viaduct with the noon train on it
    const vy = 596;
    p.ink(
      'ink',
      each(8, i => {
        const x = 1030 + i * 96;
        return poly([
          [x, vy + 10],
          [x + 15, vy + 10],
          [x + 19, ground(x) + 8],
          [x - 4, ground(x) + 8],
        ]);
      }),
      rect(985, vy, 862, 13),
    ).ink('a', rect(985, vy + 4, 862, 3));
    p.ink(
      'ink',
      poly([
        [962, vy - 34],
        [1034, vy - 34],
        [1034, vy - 22],
        [1028, vy - 22],
        [1028, 806],
        [968, 806],
        [968, vy - 22],
        [962, vy - 22],
      ]),
      poly([
        [956, 752],
        [1040, 752],
        [1046, 808],
        [950, 808],
      ]),
      rect(996, vy - 78, 3, 46),
    )
      .ink(
        'b',
        poly([
          [999, vy - 77],
          [1027, vy - 70],
          [999, vy - 60],
        ]),
      )
      .ink(
        'a',
        curve([
          [982, 744, 1],
          [982, 700],
          [998, 684, 1],
          [1014, 700],
          [1014, 744, 1],
        ]),
        rect(975, vy + 20, 46, 5),
      )
      .ink(
        'b',
        each(3, i => rect(977 + i * 16, vy - 12, 9, 18)),
      );
    const car = (x, k, loco) => {
      p.ink(
        'ink',
        loco
          ? curve([
              [x, vy - 1, 1],
              [x, vy - 40, 1],
              [x + 66, vy - 40, 1],
              [x + 96, vy - 24],
              [x + 100, vy - 1, 1],
            ])
          : rect(x, vy - 38, 94, 37),
      ).ink(
        k,
        loco
          ? curve([
              [x + 4, vy - 7, 1],
              [x + 4, vy - 36, 1],
              [x + 64, vy - 36, 1],
              [x + 90, vy - 22],
              [x + 95, vy - 7, 1],
            ])
          : rect(x + 4, vy - 34, 86, 27),
      );
      p.ink(
        'ink',
        loco
          ? poly([
              [x + 60, vy - 31],
              [x + 70, vy - 31],
              [x + 85, vy - 20],
              [x + 60, vy - 20],
            ])
          : each(6, i => rect(x + 10 + i * 13, vy - 28, 8, 10)),
      ).ink('paper', rect(x + 4, vy - 13, loco ? 88 : 86, 3));
    };
    [1090, 1188, 1286, 1384].forEach((x, i) => car(x, i % 2 ? 'b' : 'a'));
    car(1482, 'b', true);
    p.at(1440, 706, 1.02, 0, () => baobab(p, 'ink', 'ink', 'b'));
    acacia(p, 1106, 784, 1.12, 'ink');
    acacia(p, 1168, 772, 0.66, 'ink', -1);
    acacia(p, 1700, 738, 1.02, 'ink', -1);
    acacia(p, 1330, 762, 0.56, 'ink');
    elephant(p, 1330, 765, 0.86, 'a', 'ink', -1);
    elephant(p, 1262, 767, 0.56, 'a', 'ink', -1);
    elephant(p, 1215, 769, 0.42, 'a', 'ink', -1);
    giraffe(p, 1558, 752, 0.72, 'b', 'a', 1);
    giraffe(p, 1630, 748, 0.56, 'b', 'a', -1);
    p.ink(
      'ink',
      each(9, i =>
        poly([
          [1356 + i * 9, 762],
          [1359 + i * 9, 744 - (i % 3) * 5],
          [1362 + i * 9, 762],
        ]),
      ),
    );
    p.ink('ink', bird(1250, 470, 1.4), bird(1290, 492, 1), bird(1215, 500, 0.9));
  },
  jiji(p) {
    const T0 = [
      [1806, 178, 42],
      [1850, 176, 40],
      [1896, 134, 36],
      [1938, 236, 44],
      [2070, 190, 40],
      [2116, 266, 46],
      [2168, 150, 38],
      [2212, 214, 44],
      [2330, 172, 38],
      [2374, 128, 40],
      [2418, 150, 42],
    ];
    const r = rng(9);
    const block = ([x, h2, w], i) => {
      const y = Math.max(ground(x), ground(x + w)) + 10,
        k = i % 3 === 1 ? 'a' : 'ink';
      p.ink(
        k,
        i % 4 === 3
          ? poly([
              [x, y],
              [x, y - h2],
              [x + w * 0.5, y - h2 - 22],
              [x + w, y - h2],
              [x + w, y],
            ])
          : rect(x, y - h2, w, h2),
      );
      if (i % 4 === 1) p.ink(k, rect(x + w * 0.44, y - h2 - 34, 3, 34));
      for (let q = 0; q < h2 / 15 - 2; q++)
        for (let c = 0; c < 3; c++)
          if (r() > 0.3)
            p.ink(['b', 'c', 'paper', 'b', 'b'][Math.floor(r() * 5)], rect(x + 6 + (c * (w - 9)) / 3, y - h2 + 9 + q * 15, (w - 9) / 3 - 4, 8));
    };
    T0.forEach(block);
    // the round tower with the saucer
    p.ink(
      'ink',
      rect(2014, 366, 30, 262),
      poly([
        [1996, 352],
        [2062, 352],
        [2050, 372],
        [2008, 372],
      ]),
      rect(1990, 342, 78, 12),
      rect(2002, 330, 54, 12),
      rect(2026, 278, 5, 54),
    )
      .ink(
        'b',
        each(7, i => rect(1996 + i * 10, 345, 6, 5)),
      )
      .ink(
        'c',
        each(15, i => rect(2020, 384 + i * 15, 18, 5)),
      );
    // an expressway on pillars
    const ey = 540;
    p.ink(
      'ink',
      each(5, i => rect(1908 + i * 96, ey + 8, 12, Math.max(10, ground(1908 + i * 96) - ey))),
      rect(1820, ey, 620, 13),
    ).ink('b', rect(1820, ey + 3, 620, 3));
    const mat = (x, k, f) =>
      p.at(
        x,
        ey,
        0.5,
        0,
        () => {
          p.ink(
            'ink',
            curve([
              [-54, -4, 1],
              [-55, -50, 1],
              [34, -50],
              [46, -30],
              [56, -22],
              [57, -4, 1],
            ]),
          )
            .ink(
              k,
              curve([
                [-50, -9, 1],
                [-51, -46, 1],
                [33, -46],
                [43, -28],
                [52, -20],
                [53, -9, 1],
              ]),
            )
            .ink(
              'ink',
              each(3, i => rect(-46 + i * 25, -41, 20, 14)),
              poly([
                [30, -41],
                [36, -41],
                [44, -27],
                [30, -27],
              ]),
            )
            .ink('paper', rect(-51, -20, 104, 4))
            .ink('ink', ell(-32, -5, 8), ell(34, -5, 8));
        },
        f,
      );
    mat(1880, 'c', 1);
    mat(2140, 'b', 1);
    mat(2360, 'a', -1);
    block(T0[0], 0);
    block(T0[10], 10);
    const jac = (x, s) => {
      const y = ground(x) + 3;
      p.ink(
        'ink',
        limb(
          [
            [x, y],
            [x + 2 * s, y - 26 * s],
            [x - 4 * s, y - 44 * s],
          ],
          [7 * s, 5 * s, 3 * s],
          { cap: 'flat' },
        ),
        limb(
          [
            [x + 1, y - 22 * s],
            [x + 12 * s, y - 42 * s],
          ],
          [4 * s, 2.4 * s],
        ),
      );
      p.ink(
        '#A48BFF',
        curve([
          [x - 36 * s, y - 48 * s],
          [x - 26 * s, y - 68 * s],
          [x - 4 * s, y - 80 * s],
          [x + 20 * s, y - 72 * s],
          [x + 36 * s, y - 54 * s],
          [x + 22 * s, y - 42 * s],
          [x, y - 46 * s],
          [x - 20 * s, y - 40 * s],
        ]),
      ).ink('#7A5BE0', ell(x - 12 * s, y - 60 * s, 7 * s), ell(x + 14 * s, y - 58 * s, 6 * s), ell(x + 2 * s, y - 70 * s, 5 * s));
    };
    jac(1908, 0.95);
    jac(2084, 0.78);
    jac(2196, 1.02);
    jac(2410, 0.84);
  },
  ziwa(p) {
    // the lake lies in the dip and holds the sky
    p.ink(
      'b',
      poly([
        [2520, 702],
        [3060, 702],
        [3040, 742],
        [2560, 742],
      ]),
    ).ink(
      'c',
      [
        [2570, 712, 60],
        [2690, 718, 80],
        [2840, 711, 90],
        [2960, 720, 60],
        [2760, 730, 70],
        [2900, 734, 50],
      ].map(([x, y, w]) => ell(x, y, w * 0.5, 1.8)),
    );
    const fever = (x, s, f = 1) => {
      const y = 708;
      p.at(
        x,
        y,
        s,
        0,
        () => {
          p.ink(
            '#C9D65B',
            limb(
              [
                [0, 0],
                [2, -40],
                [-8, -84],
                [-26, -112],
              ],
              [9, 7, 5, 2],
              { cap: 'flat' },
            ),
            limb(
              [
                [0, -36],
                [14, -72],
                [34, -100],
              ],
              [6, 4, 2],
              { cap: 'flat' },
            ),
            limb(
              [
                [-4, -74],
                [4, -98],
                [6, -120],
              ],
              [4, 3, 1.6],
            ),
          );
          p.ink(
            'ink',
            curve([
              [-58, -106],
              [-44, -122],
              [-20, -126],
              [-4, -136],
              [20, -134],
              [40, -120],
              [58, -112],
              [48, -98],
              [26, -102],
              [8, -108],
              [-14, -104],
              [-38, -98],
            ]),
          ).ink('#C9D65B', ell(-26, -114, 10, 3), ell(6, -122, 12, 3.4), ell(32, -112, 9, 3));
        },
        f,
      );
    };
    fever(2546, 1.1);
    fever(2612, 0.8, -1);
    fever(3036, 1.2, -1);
    const gey = (x, h2, s) => {
      const y = 706,
        P = [
          [0, -1, 17],
          [-17, -0.9, 13],
          [17, -0.93, 14],
          [-9, -0.78, 13],
          [10, -0.76, 13],
          [-27, -0.78, 8],
          [28, -0.8, 9],
          [0, -0.62, 10],
        ],
        puff = (dx, k) => P.map(([a, b, r]) => ell(x + a * s + dx, y + b * h2, r * s * k));
      p.ink(
        'b',
        limb(
          [
            [x + 3 * s, y],
            [x + 3.4 * s, y - h2 * 0.5],
            [x + 3 * s, y - h2 * 0.8],
          ],
          [9 * s, 9 * s, 17 * s],
        ),
        puff(5 * s, 1.02),
      ).ink(
        'paper',
        limb(
          [
            [x, y],
            [x, y - h2 * 0.5],
            [x - 1, y - h2 * 0.8],
          ],
          [7 * s, 6 * s, 13 * s],
        ),
        puff(-1, 0.94),
        [
          [-31, -0.56, 3],
          [31, -0.58, 3.6],
          [-24, -0.4, 2.4],
          [25, -0.36, 2.6],
          [-15, -0.24, 2],
          [16, -0.2, 2],
          [-38, -0.68, 2.6],
          [40, -0.7, 2.4],
        ].map(([a, b, r]) => ell(x + a * s, y + b * h2, r * s)),
        ell(x, y, 22 * s, 3.4 * s),
      );
    };
    gey(2858, 186, 1.2);
    gey(2908, 92, 0.72);
    r2.forEach(([x, y, s, f, k]) => flamingo(p, x, y, s, f, k, 'c', 'ink', k));
    p.ink(
      'a',
      each(16, i => {
        const a = i / 16,
          x = 2640 + a * 330 + Math.sin(i * 2.1) * 18,
          y = 520 - Math.sin(a * PI) * 70 + Math.cos(i * 1.7) * 16,
          s = 0.8 + (i % 3) * 0.22;
        return [
          limb(
            [
              [x - 14 * s, y + 3],
              [x - 6 * s, y - 7 * s],
              [x + 1, y],
            ],
            [0.4, 3.2 * s, 1],
          ),
          limb(
            [
              [x + 1, y],
              [x + 8 * s, y - 8 * s],
              [x + 17 * s, y - 3 * s],
            ],
            [1, 3.2 * s, 0.4],
          ),
          limb(
            [
              [x - 1, y],
              [x + 13 * s, y + 1.6],
            ],
            [2, 0.8],
          ),
        ];
      }),
    );
  },
  moto(p) {
    const col = (x, w, top, k) => {
      const y = ground(x + w / 2) + 14;
      p.ink(
        'ink',
        poly([
          [x - 1, top + 5],
          [x + w * 0.28, top],
          [x + w * 0.72, top],
          [x + w + 1, top + 5],
          [x + w + 1, y],
          [x - 1, y],
        ]),
      )
        .ink(
          k,
          poly([
            [x + 2, top + 6],
            [x + w * 0.32, top + 3],
            [x + w * 0.68, top + 3],
            [x + w - 2, top + 6],
            [x + w * 0.68, top + 9],
            [x + w * 0.32, top + 9],
          ]),
        )
        .ink('b', rect(x + w * 0.26, top + 14, 2.6, Math.max(0, y - top - 22)), rect(x + w * 0.62, top + 14, 2, Math.max(0, y - top - 30)));
    };
    const H = [
      [3110, 486],
      [3134, 442],
      [3158, 470],
      [3182, 398],
      [3206, 428],
      [3230, 366],
      [3254, 402],
      [3278, 470],
      [3470, 520],
      [3494, 470],
      [3518, 500],
      [3586, 486],
      [3610, 430],
      [3634, 460],
      [3730, 372],
      [3754, 410],
      [3778, 350],
      [3802, 392],
    ];
    H.forEach(([x, t], i) => col(x, 24, t, i % 3 ? 'a' : 'c'));
    const bolt = (x, y, s) =>
      p.ink(
        'c',
        poly([
          [x, y],
          [x + 30 * s, y - 4 * s],
          [x + 12 * s, y + 44 * s],
          [x + 34 * s, y + 42 * s],
          [x - 16 * s, y + 128 * s],
          [x - 2 * s, y + 66 * s],
          [x - 22 * s, y + 68 * s],
        ]),
      );
    bolt(3400, 230, 1.15);
    bolt(3672, 196, 0.9);
    // steam pipes arch over the road
    const pipe = (dx, dy, w, k) =>
      p.ink(
        k,
        limb(
          [
            [3130 + dx, 676 + dy],
            [3190 + dx, 610 + dy],
            [3262 + dx, 594 + dy],
            [3296 + dx, 592 + dy],
            [3303 + dx, 584 + dy],
            [3303 + dx, 512 + dy],
            [3311 + dx, 504 + dy],
            [3446 + dx, 504 + dy],
            [3454 + dx, 512 + dy],
            [3454 + dx, 578 + dy],
            [3462 + dx, 586 + dy],
            [3520 + dx, 582 + dy],
          ],
          w,
          { cap: 'flat', seg: 1 },
        ),
      );
    p.ink(
      'ink',
      [3206, 3262, 3490].map(x =>
        poly([
          [x - 4, ground(x) - 24],
          [x + 4, ground(x) - 24],
          [x + 9, ground(x) + 6],
          [x - 9, ground(x) + 6],
        ]),
      ),
    );
    pipe(14, -13, 13, 'ink');
    pipe(14, -13, 8, 'c');
    pipe(0, 0, 16, 'ink');
    pipe(0, 0, 11, 'paper');
    p.ink(
      'ink',
      [
        [3295, 548, 16, 5],
        [3446, 548, 16, 5],
        [3376, 496, 5, 16],
        [3240, 588, 5, 17],
      ].map(q => rect(...q)),
    );
    const st = (x, y, s) =>
      p.ink(
        'paper',
        [
          [0, 0, 8],
          [9, -17, 12],
          [-3, -38, 16],
          [16, -60, 13],
          [2, -80, 9],
        ].map(([a, b2, q]) => ell(x + a * s, y + b2 * s, q * s)),
      );
    st(3424, 486, 0.8);
  },
  kilele(p) {
    const A = [
      [3960, 470],
      [4060, 372],
      [4110, 392],
      [4200, 262],
      [4236, 280],
      [4290, 158],
      [4312, 172],
      [4346, 70],
      [4366, 60],
      [4384, 96],
      [4402, 90],
      [4430, 26],
      [4456, 20],
      [4482, 82],
      [4508, 132],
      [4530, 122],
      [4568, 214],
      [4600, 226],
      [4680, 380],
      [4800, 540],
      [4960, 740],
      [5040, 850],
    ];
    p.ink('a', poly([...A, [5040, 1000], [3960, 900]]));
    p.ink(
      'ink',
      poly([
        [4456, 20],
        [4482, 82],
        [4508, 132],
        [4530, 122],
        [4568, 214],
        [4600, 226],
        [4680, 380],
        [4800, 540],
        [4960, 740],
        [5040, 850],
        [5040, 1000],
        [4600, 900],
        [4560, 500],
        [4520, 420],
        [4530, 330],
        [4486, 260],
        [4500, 170],
        [4470, 110],
      ]),
      poly([
        [4366, 60],
        [4384, 96],
        [4402, 90],
        [4396, 170],
        [4420, 230],
        [4390, 300],
        [4400, 380],
        [4330, 420],
        [4350, 300],
        [4330, 240],
        [4356, 160],
      ]),
      poly([
        [4200, 262],
        [4236, 280],
        [4226, 340],
        [4250, 400],
        [4190, 460],
        [4200, 360],
        [4182, 320],
      ]),
    );
    p.ink(
      'paper',
      poly([
        [4346, 70],
        [4366, 60],
        [4364, 130],
        [4344, 160],
        [4350, 210],
        [4322, 250],
        [4318, 210],
        [4304, 236],
        [4290, 158],
        [4312, 172],
      ]),
      poly([
        [4402, 90],
        [4430, 26],
        [4456, 20],
        [4462, 80],
        [4444, 120],
        [4458, 170],
        [4432, 220],
        [4426, 170],
        [4408, 196],
      ]),
      poly([
        [4200, 262],
        [4236, 280],
        [4232, 320],
        [4216, 340],
        [4206, 320],
        [4190, 360],
        [4180, 330],
        [4160, 350],
        [4154, 326],
      ]),
      poly([
        [4530, 122],
        [4568, 214],
        [4552, 222],
        [4544, 260],
        [4528, 220],
        [4512, 236],
        [4510, 170],
        [4500, 140],
      ]),
    );
    p.ink(
      'b',
      poly([
        [4396, 170],
        [4420, 230],
        [4404, 270],
        [4424, 320],
        [4400, 380],
        [4390, 300],
        [4376, 250],
      ]),
    );
    p.ink(
      'paper',
      [
        [3930, 566, 90],
        [4010, 540, 60],
        [4130, 470, 70],
      ].map(([x, y, w]) => ell(x, y - 60, w, 6)),
    );
    [
      [3880, 0.86, 1],
      [3946, 1.2, -1],
      [4004, 0.7, 1],
      [4176, 0.8, -1],
      [4150, 1.04, 1],
      [4270, 0.6, 1],
    ].forEach(([x, s, f]) => groundsel(p, x, ground(x) + 6, s * 1.05, 'ink', 'b', 'c', f));
  },
  nyota(p) {
    const r = rng(5); // a sea of cloud, the road of light, and the animals in the stars
    const cloud = (y, k, amp, off) =>
      p.ink(
        k,
        poly([
          ...each(75, i => {
            const x = 4560 + i * 16;
            return [x, y - Math.abs(Math.sin((x + off) * 0.019)) * amp - Math.abs(Math.sin((x + off) * 0.0071)) * amp * 0.8];
          }),
          [5750, FLOOR],
          [4560, FLOOR],
        ]),
      );
    cloud(720, '#6E62C6', 60, 0);
    cloud(800, '#8F86DD', 54, 120);
    cloud(890, '#B9B2F0', 60, 40);
    cloud(990, '#E7E3FF', 58, 200);
    p.ink(
      'paper',
      each(90, i => {
        const x = 4400 + r() * 1350,
          y = -560 + r() * 900,
          q = r();
        return q > 0.86 ? star(x, y, 4, 9 + r() * 6, 2.2) : ell(x, y, 1 + r() * 1.7);
      }),
    ).ink(
      'b',
      each(16, () => star(4500 + r() * 1200, -520 + r() * 620, 4, 7 + r() * 8, 2)),
    );
    const con = (pts, links, x, y, s) => {
      const Q = pts.map(([a, b2]) => [x + a * s, y + b2 * s]);
      p.ink(
        'c',
        links.map(([a, b2]) => limb([Q[a], Q[b2]], 1.6, { cap: 'flat' })),
      );
      p.ink(
        'b',
        Q.map((q, i) => star(q[0], q[1], 4, i % 3 ? 7 : 11, i % 3 ? 2.2 : 3)),
      );
    };
    con(
      [
        [0, 40],
        [10, 6],
        [44, -4],
        [84, 0],
        [104, 22],
        [102, 70],
        [84, 70],
        [82, 44],
        [40, 44],
        [36, 70],
        [18, 70],
        [16, 44],
        [-14, 22],
        [-22, 60],
        [-10, 78],
      ],
      [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 6],
        [6, 7],
        [7, 8],
        [8, 9],
        [9, 10],
        [10, 11],
        [11, 0],
        [1, 12],
        [12, 13],
        [13, 14],
        [12, 0],
      ],
      4980,
      -240,
      1.7,
    );
    con(
      [
        [0, 0],
        [16, -6],
        [22, 22],
        [30, 70],
        [70, 74],
        [84, 96],
        [82, 140],
        [66, 96],
        [36, 96],
        [30, 140],
      ],
      [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 6],
        [4, 7],
        [7, 8],
        [8, 9],
        [3, 8],
      ],
      5330,
      -390,
      1.5,
    );
    p.at(4790, -170, 1.25, 0.08, () => sunbird(p));
  },
};
const r2 = [
  [2652, 722, 0.62, 1, 'a'],
  [2690, 726, 0.5, 1, 'a'],
  [2790, 722, 0.56, -1, 'a'],
  [2822, 728, 0.66, -1, 'a'],
  [2934, 724, 0.52, 1, 'a'],
  [2992, 728, 0.6, -1, 'a'],
  [2744, 716, 0.4, 1, 'a'],
  [2580, 726, 0.54, 1, 'a'],
];

const made = {};
/** Everything printed for one world: { print, box: [x, y, w, h] }. */
export function land(w) {
  if (made[w]) return made[w];
  const p = new Print();
  if (w === 'nyota') LANDMARKS.nyota(p);
  else if (w === 'pwani') {
    LANDMARKS.pwani(p);
    const q = new Print();
    strataFrom(q, 'pwani', 420);
    p.put(q);
  } else {
    LANDMARKS[w](p);
    strata(p, w);
    if (w === 'moto') lava(p);
  }
  const X = WORLD_X[w],
    pad = { pwani: [0, 30], nyika: [66, 84], jiji: [30, 20], ziwa: [30, 40], moto: [30, 30], kilele: [30, 0], nyota: [0, 0] }[w],
    top = { pwani: 540, nyika: 440, jiji: 270, ziwa: 420, moto: 180, kilele: 10, nyota: -560 }[w];
  const x = X[0] - pad[0],
    r = { kilele: 5330, nyota: 5750 }[w] || X[1] + pad[1],
    fl = { kilele: 1060, nyota: 800 }[w] || FLOOR,
    l = w === 'nyota' ? 4400 : x;
  return (made[w] = { print: p, box: [l, top, r - l, fl - top] });
}
function strataFrom(p, w, from) {
  const o = WORLD_X[w];
  WORLD_X[w] = [from, o[1]];
  strata(p, w);
  WORLD_X[w] = o;
}
function lava(p) {
  const L = [
      [3532, 598, 1],
      [3547, 650],
      [3533, 706],
      [3546, 768],
      [3530, 836],
      [3548, 908],
      [3532, 980],
      [3546, 1060],
      [3530, 1150],
      [3540, 1330, 1],
    ],
    R = [
      [3592, 598, 1],
      [3581, 652],
      [3597, 708],
      [3577, 770],
      [3594, 838],
      [3574, 910],
      [3592, 982],
      [3574, 1062],
      [3590, 1152],
      [3584, 1330, 1],
    ];
  const inset = (A, d) => A.map(([x, y, c]) => [x + d, y, c]);
  p.ink('ink', curve([...inset(L, -7), ...inset(R, 7).reverse()]))
    .ink('a', curve([...L, ...R.slice().reverse()]))
    .ink(
      'c',
      curve([...inset(L, 15), ...inset(R, -15).reverse()]),
      [
        [3566, 690, 7],
        [3560, 800, 5],
        [3562, 960, 6],
      ].map(([x, y, r]) => ell(x, y, r)),
    );
}
/** Cross-stitches along the seam at the start of a world. */
export const stitches = w => {
  const x0 = WORLD_X[w][0],
    d = [];
  for (let y = ground(x0) + 16; y < FLOOR; y += 24) {
    const x = seam(x0, y);
    d.push(
      limb(
        [
          [x - 9, y - 5],
          [x + 9, y + 5],
        ],
        3.4,
      ),
      limb(
        [
          [x - 9, y + 5],
          [x + 9, y - 5],
        ],
        3.4,
      ),
    );
  }
  return d.join('');
};
/** Plain indigo, for cloth that has not been printed yet. */
export const RAW = {
  a: '#2B2866',
  b: '#3A3780',
  c: '#3A3780',
  ink: '#201D50',
  paper: '#46438F',
  '#A48BFF': '#35327A',
  '#7A5BE0': '#2B2866',
  '#C9D65B': '#3A3780',
  '#6E62C6': '#241F5C',
  '#8F86DD': '#2A2668',
  '#B9B2F0': '#312D76',
  '#E7E3FF': '#383484',
};
