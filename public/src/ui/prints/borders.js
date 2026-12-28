// The pindo: one border per world, plus its corner block and the small motif repeated over the field.
// A tile is 100 units deep. y = 0 is the outside hem, y = 100 meets the field. x runs along the edge and repeats every tile.w.
import { Print, poly, rect, ell, ring, wedge, star, diamond, hex, curve, limb } from './pen.js';
const TAU = Math.PI * 2;
const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

/** A cashew, the korosho: the oldest border form on the coast. Point up, belly at 0,0, about 60 tall. */
export const korosho = (g = 1) =>
  curve([
    [-2, 30 * g],
    [-17 * g, 22 * g],
    [-23 * g, 4 * g],
    [-18 * g, -14 * g],
    [-4 * g, -26 * g],
    [8 * g, -36 * g],
    [22 * g, -36 * g, 1],
    [15 * g, -25 * g],
    [13 * g, -12 * g],
    [19 * g, 2 * g],
    [18 * g, 18 * g],
    [9 * g, 28 * g],
  ]);
/** One golden feather, tip up, quill at the bottom. h long, about h*.36 wide. */
export function feather(p, x, y, h, r, blade, cut, { flip = 1, notch = true } = {}) {
  return p.at(
    x,
    y,
    h / 100,
    r,
    () => {
      p.ink(
        blade,
        curve([
          [0, 0, 1],
          [-3, -14],
          [-16, -26],
          [-20, -48],
          [-14, -74],
          [2, -100, 1],
          [15, -76],
          [18, -52],
          [14, -28],
          [4, -14],
        ]),
      );
      p.ink(
        cut,
        limb(
          [
            [0, 14],
            [1, -20],
            [0, -55],
            [1, -84],
          ],
          [3.4, 3.4, 2.4, 0.6],
          { cap: 'flat' },
        ),
        notch
          ? [
              poly([
                [-21, -44],
                [-4, -37],
                [-19, -52],
              ]),
              poly([
                [19, -58],
                [3, -47],
                [18, -66],
              ]),
              poly([
                [-17, -66],
                [-2, -58],
                [-13, -75],
              ]),
            ]
          : [],
      );
    },
    flip,
  );
}

const SETS = {};

/* Pwani: running waves, scallops, cowries. */
{
  const p = new Print(96, 100),
    W = 96;
  p.ink('ink', rect(0, 0, W, 100)).ink('paper', rect(0, 6, W, 3));
  const wave = curve([
    [-4, 71, 1],
    [14, 64],
    [29, 50],
    [41, 33],
    [54, 21],
    [69, 17],
    [83, 22],
    [90, 35],
    [87, 48],
    [76, 54],
    [65, 49],
    [62, 39, 1],
    [68, 44],
    [76, 46],
    [82, 41],
    [82, 34],
    [77, 28],
    [68, 27],
    [59, 32],
    [53, 43],
    [54, 56],
    [63, 66],
    [84, 71, 1],
  ]);
  p.ink('a', wave)
    .ink('b', ell(24, 30, 7.5))
    .ink(
      'paper',
      ell(24, 30, 2.6),
      limb(
        [
          [17, 69],
          [33, 57],
          [44, 41],
          [55, 29],
        ],
        [0, 3.2, 3.2, 0],
        { cap: 'flat' },
      ),
    );
  p.ink('paper', rect(0, 71, W, 3)).ink('b', rect(0, 74, W, 20));
  each(4, i => p.ink('paper', wedge(12 + i * 24, 94, 10.4, Math.PI, TAU)).ink('ink', wedge(12 + i * 24, 94, 5, Math.PI, TAU)));
  p.ink('paper', rect(0, 94, W, 2.4));
  const c = new Print(100, 100);
  c.ink('ink', rect(0, 0, 100, 100))
    .ink('b', rect(6, 6, 88, 88))
    .ink('paper', star(50, 50, 16, 42, 31))
    .ink('ink', ell(50, 50, 28))
    .ink('a', ell(50, 50, 24));
  c.ink(
    'paper',
    curve([
      [50, 33],
      [61, 38],
      [65, 50],
      [61, 62],
      [50, 67],
      [39, 62],
      [35, 50],
      [39, 38],
    ]),
  ).ink(
    'ink',
    limb(
      [
        [50, 36],
        [47, 50],
        [50, 64],
      ],
      [1.5, 5.5, 1.5],
      { cap: 'flat' },
    ),
    each(5, i => [rect(40.5, 40 + i * 4.6, 5.5, 1.7), rect(53.5, 40 + i * 4.6, 5.5, 1.7)]),
  );
  const m = new Print(92, 62);
  const fish = (x, y, fl) =>
    m.at(
      x,
      y,
      1,
      0,
      () => {
        m.ink(
          'paper',
          curve([
            [-11, 0, 1],
            [-3, -5.4],
            [6, -4.6],
            [12, 0, 1],
            [6, 4.6],
            [-3, 5.4],
          ]),
          poly([
            [-9, 0],
            [-17, -6],
            [-15, 0],
            [-17, 6],
          ]),
        ).ink(
          'ink',
          ell(7, -0.8, 1.3),
          limb(
            [
              [1.5, -4.6],
              [3, 0],
              [1.5, 4.6],
            ],
            1.3,
            { cap: 'flat' },
          ),
        );
      },
      fl,
    );
  fish(23, 15.5, 1);
  fish(69, 46.5, -1);
  m.ink('ink', ell(69, 15.5, 1.7), ell(23, 46.5, 1.7));
  SETS.pwani = { tile: p, corner: c, field: m, ground: 'a' };
}

/* Nyika: saw-teeth over guinea-fowl spots. Kanga is the Swahili word for guinea fowl. */
{
  const W = 76,
    p = new Print(W, 100);
  p.ink('b', rect(0, 0, W, 100)).ink('ink', rect(0, 0, W, 8));
  p.ink(
    'ink',
    poly([
      [2, 8],
      [W - 2, 8],
      [W / 2, 64],
    ]),
  )
    .ink(
      'a',
      poly([
        [16, 13],
        [W - 16, 13],
        [W / 2, 47],
      ]),
    )
    .ink(
      'paper',
      poly([
        [27, 13],
        [W - 27, 13],
        [W / 2, 29],
      ]),
    );
  p.ink(
    'a',
    poly([
      [-24, 71],
      [24, 71],
      [0, 33],
    ]),
    poly([
      [W - 24, 71],
      [W + 24, 71],
      [W, 33],
    ]),
  ).ink(
    'ink',
    poly([
      [-12, 71],
      [12, 71],
      [0, 51],
    ]),
    poly([
      [W - 12, 71],
      [W + 12, 71],
      [W, 51],
    ]),
  );
  p.ink('ink', rect(0, 71, W, 24));
  each(4, i => p.ink('paper', ell(9.5 + i * 19, 78, 3.1), ell(19 + i * 19, 88, 3.1)));
  p.ink('b', rect(0, 95, W, 5));
  const c = new Print(100, 100);
  c.ink('ink', rect(0, 0, 100, 100))
    .ink('a', diamond(50, 50, 88))
    .ink('b', diamond(50, 50, 66))
    .ink('ink', diamond(50, 50, 46))
    .ink('paper', diamond(50, 50, 24))
    .ink('a', diamond(50, 50, 10));
  [
    [16, 16],
    [84, 16],
    [16, 84],
    [84, 84],
  ].forEach(([x, y]) => c.ink('b', diamond(x, y, 18)).ink('ink', ell(x, y, 2.6)));
  const m = new Print(64, 54);
  const thorn = (x, y) =>
    m
      .ink(
        'b',
        poly([
          [x - 7, y + 5],
          [x, y - 7],
          [x + 7, y + 5],
          [x, y + 1.5],
        ]),
      )
      .ink('paper', ell(x, y + 7.6, 1.7));
  thorn(16, 13.5);
  thorn(48, 40.5);
  m.ink('ink', ell(48, 13.5, 1.7), ell(16, 40.5, 1.7));
  SETS.nyika = { tile: p, corner: c, field: m, ground: 'a' };
}

/* Jiji: a chain, and windows with the lights on. */
{
  const W = 104,
    p = new Print(W, 100);
  p.ink('ink', rect(0, 0, W, 100)).ink('b', rect(0, 5, W, 4));
  const link = (x, y, w, h, t) => {
    const r = h / 2,
      o = (q, rev) => {
        const a = w / 2 - r,
          d = q;
        const s = [
          [x - a, y - d],
          [x + a, y - d],
          [x + a + d * 0.86, y - d * 0.5],
          [x + a + d, y],
          [x + a + d * 0.86, y + d * 0.5],
          [x + a, y + d],
          [x - a, y + d],
          [x - a - d * 0.86, y + d * 0.5],
          [x - a - d, y],
          [x - a - d * 0.86, y - d * 0.5],
        ];
        return curve(s, { k: 0.34, rev });
      };
    return o(r) + o(r - t, true);
  };
  p.ink('b', link(W / 2, 40, 74, 42, 11))
    .ink('c', link(0, 40, 50, 30, 8.5), link(W, 40, 50, 30, 8.5))
    .ink('b', rect(W / 2 - 34, 25, 11, 13), rect(W / 2 + 23, 42, 11, 13));
  p.ink('a', diamond(W / 2, 40, 18, 11)).ink('paper', ell(W / 2, 40, 2.4));
  p.ink('b', rect(0, 69, W, 3));
  const lit = 'bpbccpbacbpcabbp';
  each(8, i =>
    each(2, j => {
      const k = lit[(i * 3 + j * 5) % 16];
      p.ink(k === 'p' ? 'paper' : k === 'a' ? 'a' : k, rect(3 + i * 13, 76 + j * 10, 8.6, 7));
    }),
  );
  p.ink('b', rect(0, 96, W, 4));
  const c = new Print(100, 100);
  c.ink('ink', rect(0, 0, 100, 100))
    .ink('b', ring(50, 50, 42, 33))
    .ink(
      'c',
      each(8, i => {
        const a = (i * TAU) / 8;
        return limb(
          [
            [50 + Math.cos(a) * 12, 50 + Math.sin(a) * 12],
            [50 + Math.cos(a) * 30, 50 + Math.sin(a) * 30],
          ],
          [4, 9],
          { cap: 'flat' },
        );
      }),
    )
    .ink('b', ell(50, 50, 13))
    .ink('ink', ell(50, 50, 5))
    .ink(
      'a',
      [
        [11, 11],
        [89, 11],
        [11, 89],
        [89, 89],
      ].map(([x, y]) => ell(x, y, 6)),
    );
  const m = new Print(64, 64);
  const bolt = (x, y) =>
    poly([
      [x + 2, y - 11],
      [x - 7, y + 2],
      [x - 1, y + 2],
      [x - 3, y + 11],
      [x + 7, y - 3],
      [x + 1, y - 3],
    ]);
  m.ink('b', bolt(16, 16))
    .ink('ink', rect(44, 44, 8, 8))
    .ink('c', rect(46, 46, 4, 4));
  SETS.jiji = { tile: p, corner: c, field: m, ground: 'a' };
}

/* Ziwa: big cashews, one up and one down, over ripples. */
{
  const W = 124,
    p = new Print(W, 100);
  p.ink('ink', rect(0, 0, W, 100)).ink('paper', rect(0, 5, W, 3));
  const nut = (x, y, r, body, cut, dot, fl) =>
    p.at(
      x,
      y,
      0.86,
      r,
      () => {
        p.ink(body, korosho())
          .ink(
            cut,
            limb(
              [
                [-1, 22],
                [-13, 12],
                [-14, -3],
                [-6, -15],
                [6, -25],
              ],
              [3, 3.4, 3.4, 3, 0.4],
              { cap: 'flat' },
            ),
          )
          .ink(dot, ell(3, 11, 6.4))
          .ink(cut, ell(3, 11, 2.6))
          .ink(dot, ell(3, -3, 3), ell(6, -13, 2));
      },
      fl,
    );
  nut(29, 41, 0, 'a', 'ink', 'paper', 1);
  nut(91, 40, Math.PI, 'b', 'ink', 'paper', 1);
  [
    [60, 17, 3.4],
    [60, 64, 3.4],
    [122, 17, 3.4],
    [-2, 17, 3.4],
    [122, 64, 3.4],
    [-2, 64, 3.4],
  ].forEach(([x, y, r]) => p.ink('a', ell(x, y, r)));
  p.ink('paper', rect(0, 72, W, 22)).ink('a', rect(0, 94, W, 6));
  each(2, i => {
    const x = i * 62;
    const rip = (y, w, k) =>
      p.ink(
        k,
        curve(
          [
            [x, y],
            [x + 15.5, y - 4.5],
            [x + 31, y],
            [x + 46.5, y + 4.5],
            [x + 62, y],
          ],
          { closed: false },
        ) +
          'L' +
          `${x + 62} ${y + w}` +
          curve(
            [
              [x + 62, y + w],
              [x + 46.5, y + 4.5 + w],
              [x + 31, y + w],
              [x + 15.5, y - 4.5 + w],
              [x, y + w],
            ],
            { closed: false },
          ).replace(/^M/, 'L') +
          'Z',
      );
    rip(77.5, 3, 'a');
    rip(84.5, 3, 'ink');
  });
  const c = new Print(100, 100);
  c.ink('ink', rect(0, 0, 100, 100)).ink('b', ell(50, 50, 43));
  const petal = (n, r0, r1, w, k, o = 0) =>
    c.ink(
      k,
      each(n, i => {
        const a = o + (i * TAU) / n,
          s = Math.sin(a),
          q = Math.cos(a);
        const P = (u, v) => [50 + q * u - s * v, 50 + s * u + q * v];
        return curve([[...P(r0, 0), 1], P(r0 + (r1 - r0) * 0.5, w), [...P(r1, 0), 1], P(r0 + (r1 - r0) * 0.5, -w)]);
      }),
    );
  petal(8, 6, 40, 8.6, 'a');
  petal(8, 6, 32, 6, 'paper', TAU / 16);
  c.ink('ink', ell(50, 50, 9)).ink('a', ell(50, 50, 4.4));
  [
    [10, 10],
    [90, 10],
    [10, 90],
    [90, 90],
  ].forEach(([x, y]) => c.ink('a', ell(x, y, 4)));
  const m = new Print(80, 58);
  const rp = (x, y) =>
    m
      .ink(
        'a',
        curve([
          [x - 13, y, 1],
          [x - 6, y - 4],
          [x, y - 1],
          [x + 6, y - 4],
          [x + 13, y, 1],
          [x + 6, y - 0.5],
          [x, y + 2.5],
          [x - 6, y - 0.5],
        ]),
      )
      .ink('ink', ell(x, y - 6.4, 1.5));
  rp(20, 16);
  rp(60, 45);
  SETS.ziwa = { tile: p, corner: c, field: m, ground: 'b' };
}

/* Moto: basalt columns end-on, with fire coming up between them. */
{
  const W = 82,
    p = new Print(W, 100);
  p.ink('ink', rect(0, 0, W, 100));
  const tongue = (x, y, h, w, k) =>
    p.ink(
      k,
      curve([
        [x - w * 0.5, y, 1],
        [x - w * 0.56, y - h * 0.3],
        [x - w * 0.1, y - h * 0.62],
        [x - w * 0.06, y - h, 1],
        [x + w * 0.28, y - h * 0.7],
        [x + w * 0.24, y - h * 0.52],
        [x + w * 0.5, y - h * 0.62, 1],
        [x + w * 0.56, y - h * 0.24],
        [x + w * 0.5, y, 1],
      ]),
    );
  p.ink('b', hex(W / 2, 4, 24), hex(0, 4, 14), hex(W, 4, 14)).ink('c', ring(W / 2, 4, 10, 6.5));
  tongue(W / 2, 71, 48, 40, 'a');
  tongue(W / 2 - 1, 71, 32, 24, 'c');
  tongue(W / 2 - 1, 71, 15, 11, 'ink');
  tongue(0, 71, 30, 20, 'a');
  tongue(W, 71, 30, 20, 'a');
  tongue(0, 71, 15, 9, 'c');
  tongue(W, 71, 15, 9, 'c');
  p.ink('c', rect(0, 71, W, 24));
  each(4, i =>
    p
      .ink(
        'ink',
        poly([
          [i * 20.5, 71],
          [i * 20.5 + 20.5, 71],
          [i * 20.5 + 10.25, 87],
        ]),
      )
      .ink('a', diamond(i * 20.5 + 20.5, 88, 9, 9)),
  );
  p.ink('ink', rect(0, 95, W, 5));
  const c = new Print(100, 100);
  c.ink('ink', rect(0, 0, 100, 100))
    .ink('a', hex(50, 50, 45))
    .ink('ink', hex(50, 50, 37))
    .ink('c', star(50, 50, 6, 33, 15, Math.PI / 6))
    .ink('a', star(50, 50, 6, 22, 10, Math.PI / 6))
    .ink('ink', hex(50, 50, 8));
  [
    [8, 8],
    [92, 8],
    [8, 92],
    [92, 92],
  ].forEach(([x, y]) => c.ink('b', hex(x, y, 9)));
  const m = new Print(66, 64);
  const spark = (x, y, s, k) =>
    m.ink(
      k,
      curve([
        [x, y - 9 * s, 1],
        [x + 4.4 * s, y + 1 * s],
        [x, y + 6.5 * s],
        [x - 4.4 * s, y + 1 * s],
      ]),
    );
  spark(16.5, 16, 1.15, 'ink');
  spark(49.5, 48, 1.15, 'ink');
  m.ink('c', ell(16.5, 18, 2.2), ell(49.5, 50, 2.2));
  m.ink('ink', hex(49.5, 16, 2.6), hex(16.5, 48, 2.6));
  SETS.moto = { tile: p, corner: c, field: m, ground: 'a' };
}

/* Kilele: peaks with snow on, sun between them, ice below. */
{
  const W = 92,
    p = new Print(W, 100);
  p.ink('b', rect(0, 0, W, 100)).ink('ink', rect(0, 0, W, 7));
  p.ink('c', wedge(0, 71, 25, -Math.PI, 0), wedge(W, 71, 25, -Math.PI, 0));
  p.ink('b', wedge(0, 71, 16, -Math.PI, 0), wedge(W, 71, 16, -Math.PI, 0));
  p.ink('c', wedge(0, 71, 9, -Math.PI, 0), wedge(W, 71, 9, -Math.PI, 0));
  p.ink(
    'a',
    poly([
      [4, 71],
      [W / 2 - 7, 17],
      [W / 2 + 1, 26],
      [W / 2 + 8, 14],
      [W - 4, 71],
    ]),
  )
    .ink(
      'paper',
      poly([
        [W / 2 - 7, 17],
        [W / 2 + 1, 26],
        [W / 2 + 8, 14],
        [W / 2 + 20, 32],
        [W / 2 + 13, 37],
        [W / 2 + 8, 31],
        [W / 2 + 2, 42],
        [W / 2 - 4, 34],
        [W / 2 - 10, 41],
        [W / 2 - 17, 33],
      ]),
    )
    .ink(
      'b',
      poly([
        [W / 2 + 2, 71],
        [W / 2 + 12, 46],
        [W / 2 + 19, 71],
      ]),
      poly([
        [W / 2 - 22, 71],
        [W / 2 - 13, 52],
        [W / 2 - 6, 71],
      ]),
    );
  p.ink('ink', rect(0, 71, W, 24));
  each(4, i =>
    p
      .ink('b', diamond(11.5 + i * 23, 83, 15, 17))
      .ink('ink', diamond(11.5 + i * 23, 83, 6, 7))
      .ink('c', ell(i * 23, 83, 2.6)),
  );
  p.ink('c', rect(0, 95, W, 5));
  const c = new Print(100, 100);
  c.ink('ink', rect(0, 0, 100, 100)).ink('a', rect(6, 6, 88, 88));
  c.ink(
    'b',
    each(6, i => {
      const a = (i * TAU) / 6,
        s = Math.sin(a),
        q = Math.cos(a);
      const P = (u, v) => [50 + q * u - s * v, 50 + s * u + q * v];
      return [
        poly([P(0, -3), P(40, -3), P(44, 0), P(40, 3), P(0, 3)]),
        poly([P(20, 0), P(31, 12), P(35, 9), P(26, 0), P(35, -9), P(31, -12)]),
        poly([P(9, 0), P(17, 9), P(20, 6), P(14, 0), P(20, -6), P(17, -9)]),
      ];
    }),
  )
    .ink('c', hex(50, 50, 8, Math.PI / 6))
    .ink(
      'c',
      [
        [14, 14],
        [86, 14],
        [14, 86],
        [86, 86],
      ].map(([x, y]) => diamond(x, y, 11)),
    );
  const m = new Print(68, 60);
  const fl = (x, y) =>
    m.ink(
      'b',
      each(3, i => {
        const a = (i * Math.PI) / 3;
        return limb(
          [
            [x - Math.cos(a) * 6.4, y - Math.sin(a) * 6.4],
            [x + Math.cos(a) * 6.4, y + Math.sin(a) * 6.4],
          ],
          1.9,
          { cap: 'flat' },
        );
      }),
    );
  fl(17, 15);
  fl(51, 45);
  m.ink('c', diamond(51, 15, 5), diamond(17, 45, 5));
  SETS.kilele = { tile: p, corner: c, field: m, ground: 'a' };
}

/* Nyota: eight-point stars, feathers, a string of beads. */
{
  const W = 118,
    p = new Print(W, 100);
  p.ink('ink', rect(0, 0, W, 100)).ink('b', rect(0, 5, W, 3));
  p.ink('b', star(W / 2, 40, 8, 29, 14.5))
    .ink('ink', star(W / 2, 40, 8, 17, 9, Math.PI / 8))
    .ink('c', ell(W / 2, 40, 6.4))
    .ink('paper', ell(W / 2, 40, 2.4));
  for (const x of [0, W]) {
    feather(p, x - 1, 66, 52, -0.42, 'c', 'ink');
    feather(p, x + 1, 66, 52, 0.42, 'c', 'ink', { flip: -1 });
    feather(p, x, 68, 56, 0, 'b', 'ink');
  }
  p.ink('b', rect(0, 71, W, 3));
  each(6, i => p.ink(i % 2 ? 'c' : 'b', ell(W / 12 + (i * W) / 6, 85, 7.4)).ink('ink', ell(W / 12 + (i * W) / 6, 85, 3)));
  p.ink('b', rect(0, 96, W, 4));
  const c = new Print(100, 100);
  c.ink('ink', rect(0, 0, 100, 100))
    .ink('c', star(50, 50, 12, 45, 27))
    .ink('b', star(50, 50, 12, 38, 24, Math.PI / 12))
    .ink('ink', ell(50, 50, 20))
    .ink('b', star(50, 50, 8, 17, 8))
    .ink('ink', ell(50, 50, 3));
  const m = new Print(84, 72);
  m.ink('b', star(21, 18, 4, 9, 2.6), star(63, 54, 4, 9, 2.6))
    .ink('c', star(63, 18, 4, 5, 1.6), star(21, 54, 4, 5, 1.6))
    .ink('paper', ell(42, 36, 1.3), ell(0, 0, 1.3), ell(84, 0, 1.3), ell(0, 72, 1.3), ell(84, 72, 1.3));
  SETS.nyota = { tile: p, corner: c, field: m, ground: 'a' };
}

/* Farasi: our own cloth, after the kisutu, the red, black and white wedding kanga that every family has. */
{
  const W = 88,
    p = new Print(W, 100);
  p.ink('ink', rect(0, 0, W, 100))
    .ink('paper', rect(0, 6, W, 3))
    .ink('a', rect(0, 12, W, 56));
  const ros = (x, y, s) =>
    p.at(x, y, s, 0, () => {
      p.ink(
        'paper',
        each(8, i => {
          const a = (i * TAU) / 8;
          return ell(Math.cos(a) * 17, Math.sin(a) * 17, 6.6);
        }),
        ell(0, 0, 14),
      )
        .ink('ink', ell(0, 0, 10))
        .ink('b', star(0, 0, 8, 8.4, 4.4));
    });
  ros(W / 2, 40, 1);
  p.ink('ink', diamond(0, 40, 26, 44), diamond(W, 40, 26, 44))
    .ink('paper', diamond(0, 40, 12, 22), diamond(W, 40, 12, 22))
    .ink('a', diamond(0, 40, 5, 9), diamond(W, 40, 5, 9))
    .ink(
      'paper',
      [
        [20, 18],
        [W - 20, 18],
        [20, 62],
        [W - 20, 62],
      ].map(([x, y]) => ell(x, y, 2.6)),
    );
  p.ink('paper', rect(0, 71, W, 24));
  each(4, i =>
    p
      .ink(
        'ink',
        poly([
          [i * 22, 95],
          [i * 22 + 11, 75],
          [i * 22 + 22, 95],
        ]),
      )
      .ink('a', ell(i * 22 + 11, 89, 2.8)),
  );
  p.ink('ink', rect(0, 95, W, 5));
  const c = new Print(100, 100);
  c.ink('ink', rect(0, 0, 100, 100))
    .ink('a', rect(7, 7, 86, 86))
    .ink(
      'paper',
      each(12, i => {
        const a = (i * TAU) / 12;
        return ell(50 + Math.cos(a) * 31, 50 + Math.sin(a) * 31, 8.6);
      }),
      ell(50, 50, 30),
    )
    .ink('ink', ell(50, 50, 24))
    .ink('b', star(50, 50, 12, 21, 12))
    .ink('a', ell(50, 50, 7));
  const m = new Print(64, 60);
  const x4 = (x, y) =>
    m
      .ink(
        'ink',
        [0, 1, 2, 3].map(i => {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          return ell(x + Math.cos(a) * 4.4, y + Math.sin(a) * 4.4, 2.5);
        }),
      )
      .ink('b', ell(x, y, 1.9));
  x4(16, 15);
  x4(48, 45);
  m.ink('ink', ell(48, 15, 1.4), ell(16, 45, 1.4));
  SETS.farasi = { tile: p, corner: c, field: m, ground: 'a' };
}

export const PINDO = SETS;
