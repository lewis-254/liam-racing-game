// Kifaru, the rhino. A muscle coupe as wide as the road allows: slab nose behind a bull bar, two horns on the bonnet, armour plates that overlap at the folds, haunches over enormous rear tyres.
import {
  Net,
  RIMS,
  fromSide,
  fromTop,
  fromFront,
  poly,
  fillet,
  flares,
  arches,
  recess,
  rim,
  sheet,
  sweep,
  fill,
  inset,
  smooth,
  light,
  roundLamp,
  stripLamp,
  pipe,
  plate,
  plateArt,
  sticker,
  diffuser,
  towLoop,
  wiper,
  cabin,
  driver,
  egg,
} from './toolkit.js';

export const dims = { length: 4.7, width: 2.08, height: 1.34, wheelbase: 2.82, track: 1.8, z0: -2.35, z1: 2.35 };
const FZ = -1.41,
  RZ = 1.41,
  FR = 0.37,
  RR = 0.43;
const HIDE = { rough: 0.56, coat: 0.45 }; // satin, not candy: thick skin

// five slabs of dark metal with small windows between them, bolted round a polished lip
RIMS.slab = R => ({
  n: 5,
  hub: R * 0.3,
  nuts: 5,
  face: r => 0.03 + 0.03 * Math.cos(Math.min(1, r / R) * 2.6),
  hole: poly(
    [
      [R * 0.46, 0, 0.015],
      [R * 0.64, -R * 0.2, 0.018],
      [R * 0.86, -R * 0.27, 0.02],
      [R * 0.88, 0, 0.2],
      [R * 0.86, R * 0.27, 0.02],
      [R * 0.64, R * 0.2, 0.018],
    ],
    0.015,
  ),
});

// the tail: upright, gently bowed, tucked in toward the bottom
const tailZ = (x, y) => 2.29 - 0.07 * (Math.abs(x) / 0.95) ** 2.4 - Math.max(0, 0.95 - y) * 0.12;
const tail = (x, y) => [x, y, tailZ(x, y) - 2.28];
const BAND = [
  [-0.1, 0.69],
  [0.86, 0.69, 0.03],
  [0.905, 0.73, 0.04],
  [0.895, 0.835, 0.04],
  [0.84, 0.855, 0.03],
  [-0.1, 0.86],
];

// one side of an armour fold: a row that leans with height, so the plate's edge slants like a rhino's shoulder
const fold = (z, lean, row) => [[z, ...row.map(([x, y]) => [x, y, lean * (y - 0.32)])]];

const SLOT = [
  [-0.1, 0.545],
  [0.66, 0.545, 0.04],
  [0.835, 0.6, 0.04],
  [0.845, 0.69, 0.04],
  [0.7, 0.715, 0.04],
  [-0.1, 0.72],
];
const whole = half => [
  ...half.slice(1, -1),
  ...half
    .slice(1, -1)
    .reverse()
    .map(([x, ...q]) => [-x, ...q]),
]; // both sides of an outline that starts and ends on the centre line

export function build(k) {
  const hi = k.hi,
    size = hi ? 0.19 : 0.5,
    turn = hi ? 0.3 : 0.6;
  k.dims = { ...dims };
  k.wheels({
    style: { rim: 'slab', color: '#4a4d55', rough: 0.4, size: 0.62, caliper: '#FFB21A' },
    front: { r: FR, w: 0.29, x: 0.84, z: FZ },
    rear: { r: RR, w: 0.42, x: 0.82, z: RZ },
  });

  // ── body: three plates of armour, each tucked under the next ──
  const body = new Net({
    lines: ['sill', 'rocker', 'waist', 'shoulder', 'crown', 'deck', 'centre'],
    wrap: 'front',
    crease: { shoulder: 0.8, crown: 0.45 },
    rowCrease: { 6: 0.9, 7: 0.9, 9: 0.9, 10: 0.9, 13: 0.9, 14: 0.9 },
    warp: flares([
      { z: FZ, y: FR, r: FR + 0.038, w: 0.2, to: 1.0, out: 0.004, lip: 0.022, min: 0.62 },
      { z: RZ, y: RR, r: RR + 0.038, w: 0.24, to: 1.04, out: 0.004, lip: 0.024, min: 0.62 },
    ]),
    rows: [
      [-2.27, [0, 0.27, 0.07], [0, 0.36, 0.01], [0, 0.54, 0], [0, 0.765, 0], [0, 0.815, 0.03], [0, 0.83, 0.07], [0, 0.835, 0.11]],
      [-2.26, [0.48, 0.26, 0.07], [0.52, 0.36, 0.01], [0.54, 0.54], [0.54, 0.77], [0.46, 0.822, 0.04], [0.27, 0.838, 0.08], [0, 0.845, 0.12]],
      [-2.18, [0.8, 0.25, 0.06], [0.88, 0.35, 0.01], [0.905, 0.54], [0.895, 0.78], [0.75, 0.838, 0.05], [0.44, 0.848, 0.1], [0, 0.855, 0.14]],
      [-2.0, [0.86, 0.24], [0.945, 0.34], [0.975, 0.54], [0.965, 0.805], [0.8, 0.868], [0.46, 0.868], [0, 0.872]],
      [-1.41, [0.88, 0.23], [0.965, 0.33], [0.995, 0.54], [0.985, 0.865], [0.82, 0.935], [0.47, 0.905], [0, 0.905]],
      [-1.05, [0.88, 0.22], [0.96, 0.32], [0.985, 0.53], [0.985, 0.862, 0.05], [0.82, 0.935, 0.06], [0.47, 0.928, 0.05], [0, 0.928, 0.05]],
      ...fold(-0.84, 0.26, [
        [0.9, 0.22],
        [0.985, 0.32],
        [1.0, 0.53],
        [1.0, 0.858],
        [0.84, 0.935],
        [0.48, 0.94],
        [0, 0.942],
      ]),
      ...fold(-0.8, 0.26, [
        [0.84, 0.22],
        [0.89, 0.32],
        [0.9, 0.52],
        [0.925, 0.815],
        [0.775, 0.9],
        [0.47, 0.915],
        [0, 0.918],
      ]),
      [-0.1, [0.84, 0.22], [0.885, 0.32], [0.88, 0.52], [0.925, 0.828], [0.775, 0.908], [0.5, 0.93], [0, 0.93]],
      ...fold(0.68, -0.26, [
        [0.84, 0.22],
        [0.885, 0.32],
        [0.885, 0.52],
        [0.935, 0.85],
        [0.785, 0.93],
        [0.52, 0.95],
        [0, 0.95],
      ]),
      ...fold(0.72, -0.26, [
        [0.9, 0.22],
        [0.99, 0.32],
        [1.005, 0.52],
        [1.01, 0.905],
        [0.85, 0.99],
        [0.54, 0.975],
        [0, 0.97],
      ]),
      [1.05, [0.9, 0.23], [0.995, 0.33], [1.012, 0.54], [1.03, 0.955], [0.87, 1.035], [0.55, 0.998], [0, 0.985]],
      [1.41, [0.91, 0.26], [1.0, 0.36], [1.03, 0.57], [1.043, 0.98], [0.88, 1.052], [0.55, 1.005], [0, 0.99]],
      [1.66, [0.91, 0.4], [0.99, 0.47], [1.022, 0.62], [1.04, 0.972], [0.88, 1.046], [0.55, 1.0], [0, 0.986]],
      [1.7, [0.91, 0.42], [0.985, 0.48], [1.018, 0.63], [1.016, 0.948], [0.86, 1.018], [0.55, 0.98], [0, 0.97]],
      [1.95, [0.9, 0.52], [0.975, 0.56], [1.005, 0.66], [1.02, 0.945], [0.86, 1.01], [0.55, 0.985], [0, 0.978]],
      [2.28, tail(0.83, 0.56), tail(0.905, 0.59), tail(0.95, 0.68), tail(0.968, 0.94), tail(0.84, 1.035), tail(0.55, 1.058), tail(0, 1.062)],
    ],
  });
  k.tally('0');
  let skin = arches(k, body.skin({ size, turn }), {
    gap: 0.036,
    flare: 0.2,
    front: { min: 0.66, inner: 0.66, fine: 0.12 },
    rear: { min: 0.57, inner: 0.57, fine: 0.12 },
  });
  k.tally('arches');
  const cabinF = poly(
    [
      [-0.1, -0.42],
      [0.3, -0.38],
      [0.54, -0.22],
      [0.68, 0.04],
      [0.7, 0.4],
      [0.7, 1.0],
      [0.6, 1.42],
      [-0.1, 1.42],
    ],
    0.03,
  );
  skin = skin.cut((x, y, z) => Math.max(cabinF(x, z), 0.62 - y)).out;
  // the face: one deep slot under a heavy brow, small eyes in its corners
  let r = null,
    slot = skin;
  if (hi) {
    r = recess(k, skin, fromFront(poly(SLOT), -1.7), { dir: [0, 0, 1], depth: 0.1, floor: 'mesh', size: 0.08 });
    skin = r.skin;
    slot = r.floor;
  } // far away it is only painted
  if (hi)
    skin = recess(
      k,
      skin,
      fromFront(
        poly([
          [-0.1, 0.315],
          [0.52, 0.315, 0.03],
          [0.6, 0.455, 0.03],
          [-0.1, 0.455],
        ]),
        -1.7,
      ),
      { dir: [0, 0, 1], depth: 0.07, floor: 'mesh', size: 0.1 },
    ).skin;
  if (hi) k.mat('dark').box(0.16, 0.44, 0.02, { y: 0.3, z: -2.12 }); // the skin comes to a point on the centre line; this closes the slit behind it
  // hot air leaves through slots behind the front wheel
  if (hi) {
    skin = recess(
      k,
      skin,
      fromSide(
        poly(
          [
            [-0.66, 0.55],
            [-0.4, 0.55],
            [-0.35, 0.77],
            [-0.61, 0.77],
          ],
          0.025,
        ),
      ),
      { dir: [-1, 0, 0], depth: 0.05, floor: 'dark', size: 0.055 },
    ).skin;
    k.pair(() => {
      for (let i = 0; i < 4; i++)
        k.mat('paint', HIDE).box(0.01, 0.245, 0.04, { x: 0.872 + 0.004 * i, y: 0.66, z: -0.595 + i * 0.062, rx: 0.23, ry: -0.55, base: false });
    });
  }
  k.mat('paint', HIDE).skin(skin);
  k.tally('body');

  roofAndGlass(k, size, turn);
  k.tally('roof');
  horns(k);
  k.tally('horns');

  // ── tail ──
  const edge = body.across(16, { n: hi ? 26 : 8 }).map(p => p.slice(0, 3)),
    lip = inset(edge, 0.014).map(p => [p[0], p[1], tailZ(p[0], p[1]) + 0.008]);
  k.mat('paint', HIDE).skin(sheet([edge, lip]));
  let face = fill(lip, { depth: (x, y) => tailZ(x, y) + 0.008, nx: hi ? 5 : 2 });
  r = recess(k, face, fromFront(poly(BAND)), {
    depth: 0.05,
    floor: 'paint',
    floorOpts: { coat: 0.2, rough: 0.6 },
    size: hi ? 0.11 : 0.4,
    view: 'side',
  });
  face = r.skin;
  k.mat('paint', HIDE).skin(face, { view: 'rear' });
  lampBand(k);
  k.tally('tail');

  // ── below the tail: the body stops high, so the tyres show; a heavy block hangs between them ──
  const block = fillet(
    [
      [-0.5, 0.335],
      [0.5, 0.335],
      [0.585, 0.4],
      [0.6, 0.565],
      [-0.6, 0.565],
      [-0.585, 0.4],
    ],
    0.025,
  );
  k.mat('black', { rough: 0.5 }).slab(block, 0.2, { z: 2.075, bevel: hi ? 0.016 : 0 });
  k.mat('dark').skin(
    sheet(
      [
        [1.7, 0.62],
        [2.2, 0.575],
      ].map(([z, y]) => [
        [0, y, z],
        [0.93, y, z],
      ]),
    ),
  );
  plate(k, { y: 0.478, z: 2.305, w: 0.44, h: 0.108 });
  if (hi) diffuser(k, { z0: 1.75, y0: 0.2, z1: 2.22, y1: 0.33, w: 0.54, blades: [0.14, 0.3, 0.46], depth: 0.08 });
  for (const y of [0.408, 0.512]) k.pair(() => pipe(k, { x: 0.405, y, z: 2.335, r: 0.046, len: 0.16 }));
  if (hi) k.pair(() => towLoop(k, { x: 0.53, y: 0.4, z: 2.31 }));
  k.mat('black').skin(
    sweep(
      body.along('sill', { v: [0, 3.2], n: hi ? 18 : 7 }),
      [
        [-0.06, -0.07],
        [0.05, -0.065],
        [0.065, -0.05],
        [0.055, -0.03],
        [-0.04, 0.02],
      ],
      { taper: [0, 0.3] },
    ),
  );
  k.mat('dark').skin(
    sheet(
      [
        [
          [0, 0.2, -2.1],
          [0.66, 0.2, -2.1],
        ],
        [
          [0, 0.17, -1.7],
          [0.72, 0.17, -1.7],
        ],
        [
          [0, 0.17, 1.8],
          [0.72, 0.17, 1.8],
        ],
      ],
      { flip: true },
    ),
  );
  k.tally('under');

  bullBar(k);
  sidePipes(k);
  k.tally('bars');

  // eyes: small, round, deep in their corners
  k.pair(() => {
    const p = slot.front(0.715, 0.632) || [0.715, 0.632, -2.1];
    roundLamp(k, { x: 0.715, y: 0.632, z: p[2] - (hi ? 0.075 : 0.01), r: 0.074, kind: 'head', ry: Math.PI, bezel: 'chrome' });
  });
  for (const s of [-1, 1]) k.lampAt('head', s * 0.715, 0.632, -2.22);

  ears(k);
  if (hi) boltRows(k, skin);
  k.tally('fittings');
  cabin(k, {
    floor: 0.24,
    seatY: 0.44,
    seatZ: 0.3,
    seatX: 0.36,
    dashZ: -0.3,
    dashY: 0.86,
    dashW: 1.22,
    back: 0.62,
    half: 0.66,
    belt: 0.9,
    hoop: { z: 0.68, y: 1.235, w: 0.47, foot: 0.7 },
    driverBack: 0.46,
    eggBack: 0.24,
  });
  driver(k, { x: 0.36, y: 0.765, z: 0.28, wheel: [0.36, 0.84, -0.1] });
  egg(k, { x: -0.36, y: 0.965, z: 0.32, s: 1.08 });
  k.tally('crew');
  k.livery(d => paintwork(d, hi));
}

// A low glasshouse with a hard brow: windscreen and side windows in one dark band, and a fastback rear window between thick pillars.
function roofAndGlass(k, size, turn) {
  const hi = k.hi,
    fine = hi ? 0.055 : 0.21,
    top = new Net({
      lines: ['base', 'belt', 'cant', 'roof', 'centre'],
      wrap: 'front',
      crease: { cant: 0.8 },
      rows: [
        [0, [0, 0.86, -0.62], [0, 0.93, -0.52], [0, 1.268, -0.02], [0, 1.29, 0.02], [0, 1.297, 0.05]],
        [0, [0.36, 0.86, -0.58], [0.34, 0.93, -0.485], [0.3, 1.266, -0.005], [0.18, 1.297, 0.05], [0, 1.306, 0.09]],
        [0, [0.66, 0.87, -0.42], [0.625, 0.94, -0.34], [0.49, 1.26, 0.07], [0.28, 1.305, 0.13], [0, 1.316, 0.17]],
        [0, [0.775, 0.88, -0.12], [0.745, 0.95, -0.09], [0.57, 1.255, 0.19], [0.32, 1.312, 0.23], [0, 1.325, 0.26]],
        [0, [0.79, 0.9, 0.3], [0.76, 0.965, 0.3], [0.59, 1.252, 0.4], [0.33, 1.318, 0.42], [0, 1.332, 0.43]],
        [0, [0.79, 0.93, 0.7], [0.755, 0.985, 0.7], [0.59, 1.24, 0.7], [0.33, 1.304, 0.7], [0, 1.318, 0.7]],
        [0, [0.78, 0.96, 1.1], [0.75, 1.0, 1.1], [0.6, 1.165, 1.06], [0.33, 1.215, 1.06], [0, 1.225, 1.06]],
        [0, [0.74, 0.97, 1.5], [0.71, 1.01, 1.5], [0.61, 1.07, 1.5], [0.33, 1.095, 1.5], [0, 1.1, 1.5]],
        [0, [0.7, 0.95, 1.88], [0.68, 0.965, 1.88], [0.6, 0.985, 1.88], [0.33, 0.995, 1.88], [0, 0.995, 1.88]],
      ],
    });
  let roof = top.skin({ size, turn });
  const outer = poly([
      [-1.6, 0.965, 0.01],
      [0.7, 0.995, 0.02],
      [0.545, 1.222, 0.03],
      [-0.4, 1.248, 0.02],
    ]),
    inner = poly([
      [-1.2, 0.985, 0.01],
      [0.655, 1.01, 0.02],
      [0.52, 1.206, 0.02],
      [-0.4, 1.232, 0.02],
    ]);
  const c = roof.cut(
    (x, y, z, u, v) => (v < 2.2 ? Math.max(0.945 + 0.02 * smooth(0, 0.7, x) - y, (u - 1.93) * 0.3) : Math.max(outer(z, y), v - 5.6, u - 1.94)),
    fine * 2,
  );
  roof = c.out;
  for (const l of c.loops)
    k.mat('paint').skin(
      rim(l, [
        [0, 0],
        [0.004, 0.014],
      ]),
    );
  // rear window, sunk between the pillars
  const r = recess(
    k,
    roof,
    fromTop(
      poly([
        [-0.1, 0.82],
        [0.44, 0.82, 0.05],
        [0.5, 1.44, 0.06],
        [-0.1, 1.46],
      ]),
    ),
    { dir: [0, -1, 0], depth: 0.022, floor: 'glass', size: 0.06 },
  );
  roof = r.skin;
  k.mat('paint', HIDE).skin(roof);
  const wind = c.in.cut(
    (x, y, z, u, v) => Math.max(0.965 + 0.02 * smooth(0, 0.7, x) - y, (u - 1.88) * 0.3, (v - 2.62 - (u - 1) * 0.1) * 0.34),
    fine * 2.4,
  );
  const door = wind.out.cut((x, y, z, u, v) => Math.max(inner(z, y), (2.82 + (u - 1) * 0.1 - v) * 0.4), fine * 2.4);
  k.mat('gloss').skin(door.out);
  for (const l of [...wind.loops, ...door.loops])
    k.mat('gloss', { coat: 0.2 }).skin(
      rim(l, [
        [0, 0],
        [0.002, 0.004],
      ]),
    );
  k.mat('glass').skin(wind.in.offset(-0.004)).skin(door.in.offset(-0.004));
  k.mat('cabin', { color: '#141318' }).skin(
    sheet(
      [
        [
          [0, 0.93, 0.8],
          [0.62, 0.93, 0.8],
        ],
        [
          [0, 0.95, 1.55],
          [0.6, 0.95, 1.55],
        ],
      ],
      { flip: true },
    ),
  ); // shelf under the rear window
  if (hi)
    wiper(
      k,
      [2.05, 1.6, 1.1, 0.7, 0.35].map((v, i) => top.point(1.085 + i * 0.032, v)),
    );
}

// The scoop: a broad bulge with an open mouth. Its upper lip rears up into the big horn, and the small one follows.
function horns(k) {
  const hi = k.hi,
    bulge = new Net({
      lines: ['foot', 'side', 'top', 'centre'],
      crease: { top: 0.5 },
      rows: [
        [-1.86, [0.27, 0.83], [0.265, 0.925], [0.21, 0.955], [0, 0.968]],
        [-1.7, [0.31, 0.84], [0.295, 0.945], [0.23, 0.985], [0, 1.0]],
        [-1.2, [0.32, 0.86], [0.295, 0.955], [0.22, 0.99], [0, 1.0]],
        [-0.8, [0.29, 0.88], [0.265, 0.945], [0.19, 0.968], [0, 0.975]],
        [-0.46, [0.22, 0.87], [0.2, 0.905], [0.14, 0.92], [0, 0.925]],
      ],
    });
  const skin = bulge.skin({ size: hi ? 0.12 : 0.4, turn: hi ? 0.24 : 0.5 });
  k.mat('paint', HIDE).skin(skin, { view: 'top' });
  k.mat('black').skin(
    sheet([
      bulge.across(0, { n: 14 }).map(p => p.slice(0, 3)),
      bulge.across(0, { n: 14 }).map(p => [p[0] * 0.9, 0.83 + (p[1] - 0.83) * 0.82, p[2] + 0.03]),
    ]),
  );
  k.mat('mesh').skin(
    sheet(
      [
        [
          [0, 0.82, -1.8],
          [0.26, 0.82, -1.8],
        ],
        [
          [0, 0.95, -1.8],
          [0.24, 0.92, -1.8],
        ],
      ],
      { flip: true },
    ),
  );
  // a horn is a stack of ovals: [z of the middle, y, half length, half width], with a few growth rings near the root
  const horn = (z0, y0, h, a0, b0, hook, rings) => {
    const n = hi ? 8 : 3,
      m = hi ? Math.round(rings * 2.2) : 4,
      rows = [];
    for (let j = 0; j <= m; j++) {
      const t = j / m,
        q = (1 - t) ** 0.8 + 0.012,
        groove = hi && t < 0.55 ? 1 - 0.035 * Math.max(0, Math.cos(t * rings * 6.283)) ** 2 : 1;
      const mid = z0 - hook * Math.sin(t * 2.3) + hook * 1.1 * t ** 3;
      rows.push(
        Array.from({ length: n + 1 }, (_, i) => {
          const w = (i / n) * Math.PI;
          return [Math.sin(w) * b0 * q * groove, y0 + h * t, mid - Math.cos(w) * a0 * q * groove];
        }),
      );
    }
    k.mat('white', { color: '#DCCDAE', rough: 0.5, coat: 0.35 }).skin(sheet(rows, { flip: true }));
  };
  horn(-1.44, 0.955, 0.4, 0.215, 0.15, 0.15, 9);
  horn(-0.99, 0.965, 0.185, 0.125, 0.092, 0.05, 6);
}

// One red line from haunch to haunch, and three heavy blocks a side hanging from it.
function lampBand(k) {
  const z = (x, y) => tailZ(x, y) - 0.038;
  for (const [x0, x1] of [
    [0.3, 0.47],
    [0.49, 0.66],
    [0.68, 0.862],
  ])
    k.pair(() => {
      const x = (x0 + x1) / 2,
        w = (x1 - x0) / 2,
        slope = -(tailZ(x1, 0.76) - tailZ(x0, 0.76)) / (x1 - x0);
      k.group({ x, y: 0.755, z: z(x, 0.755), ry: Math.atan(slope), rx: 0.1 }, () =>
        stripLamp(
          k,
          fillet(
            [
              [-w, -0.045],
              [w, -0.045],
              [w, 0.045],
              [-w, 0.045],
            ],
            0.012,
          ),
          { depth: 0.02 },
        ),
      );
    });
  const line = Array.from({ length: 9 }, (_, i) => -0.87 + i * 0.2175),
    edge = y => line.map(x => [x, y, z(x, y) + 0.018]);
  k.mat('lensRed', { kind: 0 }).skin(sheet([edge(0.812), edge(0.842)]), { mirror: false });
  for (const s of [-1, 1]) k.lampAt('tail', s * 0.77, 0.755, 2.24).lampAt('tail', s * 0.4, 0.755, 2.27);
}

// The bar he pushes things with.
function bullBar(k) {
  const hi = k.hi,
    T = (pts, r, seg) => k.tube(pts, r, { sides: hi ? 7 : 4, seg: hi ? seg : Math.ceil(seg / 4) });
  k.mat('black', { rough: 0.42, coat: 0.4 });
  k.pair(() => {
    T(
      [
        [0, 0.905, -2.335],
        [0.3, 0.905, -2.33],
        [0.385, 0.87, -2.33],
        [0.41, 0.78, -2.335],
        [0.4, 0.42, -2.335],
        [0.385, 0.31, -2.27],
        [0.38, 0.27, -2.1],
      ],
      0.032,
      17,
    );
    T(
      [
        [0.405, 0.525, -2.335],
        [0.7, 0.525, -2.315],
        [0.9, 0.52, -2.225],
        [0.985, 0.51, -2.08],
        [0.985, 0.49, -1.98],
      ],
      0.026,
      10,
    );
    T(
      [
        [0.4, 0.365, -2.335],
        [0.7, 0.365, -2.31],
        [0.89, 0.38, -2.215],
        [0.965, 0.42, -2.08],
        [0.985, 0.49, -1.98],
      ],
      0.026,
      10,
    );
  });
  T(
    [
      [-0.4, 0.525, -2.335],
      [0.4, 0.525, -2.335],
    ],
    0.026,
    1,
  );
  // skid plate with holes, bolted across the chin
  const holes = hi
    ? [-0.24, -0.08, 0.08, 0.24].map(x =>
        fillet(
          [
            [x - 0.05, -0.02],
            [x + 0.05, -0.02],
            [x + 0.05, 0.02],
            [x - 0.05, 0.02],
          ],
          0.018,
        ),
      )
    : [];
  k.mat('alloy', { color: '#a9adb5', rough: 0.45 }).group({ y: 0.325, z: -2.335, rx: -0.42 }, () =>
    k.slab(
      fillet(
        [
          [-0.36, -0.085],
          [0.36, -0.085],
          [0.4, 0.075],
          [-0.4, 0.075],
        ],
        0.02,
      ),
      0.012,
      { holes },
    ),
  );
  if (hi) k.pair(() => towLoop(k, { x: 0.62, y: 0.4, z: -2.3 }));
}

// Four headers drop out of the wing into one fat pipe along the sill.
function sidePipes(k) {
  const hi = k.hi;
  k.pair(() => {
    k.mat('chrome', { rough: 0.18 });
    if (hi)
      for (let i = 0; i < 4; i++) {
        const z = -0.74 + i * 0.085;
        k.tube(
          [
            [0.9, 0.5 - i * 0.012, z],
            [0.965, 0.47 - i * 0.012, z + 0.02],
            [0.985, 0.36, z + 0.07],
            [0.965, 0.27, z + 0.17],
          ],
          0.026,
          { sides: 6, seg: 7 },
        );
      }
    k.tube(
      [
        [0.965, 0.245, -0.7],
        [0.968, 0.235, -0.55],
        [0.968, 0.235, 0.3],
        [0.975, 0.235, 0.62],
      ],
      t => (t < 0.06 ? 0.035 + t * 0.5 : 0.064),
      { sides: hi ? 12 : 5, seg: hi ? 9 : 3 },
    );
    k.mat('dark').cyl(0.048, 0.048, 0.01, { x: 0.975, y: 0.235, z: 0.614, rx: Math.PI / 2, seg: hi ? 14 : 6 });
    if (hi) {
      k.mat('black');
      for (const z of [-0.3, 0.08, 0.46]) k.torus(0.066, 0.008, { x: 0.968, y: 0.235, z, sides: 4, seg: 10 });
    }
  });
}

// Door mirrors, cupped and upright like a rhino's ears.
function ears(k) {
  const hi = k.hi,
    leaf = [
      [-0.045, -0.07, 0.02],
      [0.045, -0.07, 0.02],
      [0.078, 0.02, 0.06],
      [0.03, 0.125, 0.03],
      [-0.045, 0.085, 0.05],
      [-0.072, 0, 0.05],
    ];
  k.pair(() => {
    k.mat('black').tube(
      [
        [0.775, 0.9, -0.22],
        [0.86, 0.955, -0.215],
        [0.915, 1.0, -0.21],
      ],
      [0.02, 0.014],
      { sides: 6, seg: 4 },
    );
    k.group({ x: 0.93, y: 1.055, z: -0.22, rz: -0.26, ry: -0.14 }, () => {
      k.mat('paint', { view: 'side' }).slab(fillet(leaf, 0.03, 0.45), 0.03, { bevel: hi ? 0.018 : 0, z: -0.02 });
      k.mat('black').slab(
        fillet(
          leaf.map(([x, y, r]) => [x * 0.98, y * 0.98, r]),
          0.03,
          0.45,
        ),
        0.004,
        { z: 0.026 },
      );
      if (hi)
        k.mat('chrome').slab(
          fillet(
            leaf.map(([x, y, r]) => [x * 0.82, y * 0.84, r * 0.8]),
            0.03,
            0.45,
          ),
          0.003,
          { z: 0.03 },
        );
    });
  });
}

// Bolts down the edge of each plate, where it overlaps the next.
function boltRows(k, skin) {
  k.mat('steel', { rough: 0.5 });
  for (const [at, lean] of [
    [-0.875, 0.26],
    [0.765, -0.26],
  ])
    for (const y of [0.44, 0.53, 0.62, 0.71, 0.8]) {
      const z = at + lean * (y - 0.32),
        p = skin.side(z, y);
      if (p) k.pair(() => k.cyl(0.009, 0.011, 0.008, { x: p[0] - 0.001, y: p[1], z: p[2], rz: -Math.PI / 2, seg: 6 }));
    }
}

// Grey hide with dark folds, a broad stripe that runs from the horn to the tail, and a number like a stencil on a crate.
function paintwork(d, hi) {
  const ink = '#17153B',
    chalk = '#FFFDF6',
    trim = light(d.main) ? ink : chalk,
    hot = '#FFB21A',
    line = d.second.toUpperCase() === hot ? chalk : hot;
  const across = (b, y0, y1) => {
    b.poly(
      [
        [-0.3, y0],
        [0.3, y0],
        [0.3, y1],
        [-0.3, y1],
      ],
      d.second,
    );
    for (const s of [-1, 1])
      b.poly(
        [
          [s * 0.325, y0],
          [s * 0.345, y0],
          [s * 0.345, y1],
          [s * 0.325, y1],
        ],
        line,
      );
  };
  d.top(b => {
    across(b, -2.4, 2.4);
    b.gap([
      [-0.7, -0.62],
      [-0.62, -1.95, 0.1],
      [0.62, -1.95, 0.1],
      [0.7, -0.62],
    ]);
    b.gap([
      [-0.6, 1.6],
      [-0.66, 2.1, 0.06],
      [0.66, 2.1, 0.06],
      [0.6, 1.6],
    ]);
  });
  d.front(b => {
    across(b, 0.72, 1.0);
    b.poly(
      [
        [-1.1, 0.1],
        [1.1, 0.1],
        [1.1, 0.4],
        [-1.1, 0.4],
      ],
      d.second,
    );
    if (!hi) b.poly(whole(SLOT), '#0d0c0f');
  });
  d.rear(b => {
    b.poly(whole(BAND), '#131215');
    across(b, 0.863, 1.2);
    plateArt(b, d, { y: 0.478, w: 0.44, h: 0.108 });
    b.text('KIFARU', 0, 0.752, 0.062, '#cfc8b8', { squash: 1.5 });
  });
  d.side(b => {
    // the hide darkens where one plate slides under the next
    const slant = (z, lean, w) => [
      [z + lean * -0.12, 0.2],
      [z + lean * 0.6, 0.92],
      [z + lean * 0.6 + w, 0.92],
      [z + lean * -0.12 + w, 0.2],
    ];
    b.shade(slant(-0.8, 0.26, 0.05), 0.55, 0.05);
    b.shade(slant(0.63, -0.26, 0.05), 0.55, 0.05);
    b.poly(
      [
        [-2.4, 0.1],
        [-2.4, 0.4],
        [2.4, 0.4],
        [2.4, 0.1],
      ],
      d.second,
    );
    b.text(d.number, 0.06, 0.6, 0.27, trim, { squash: 1.05 });
    b.gap([
      [-0.4, 0.25],
      [-0.43, 0.55],
      [-0.36, 0.84],
    ]);
    b.gap([
      [0.5, 0.25],
      [0.5, 0.5],
      [0.46, 0.86],
    ]);
    sticker(b, 'murram', 1.98, 0.8, 0.045);
    sticker(b, 'kasi', 1.98, 0.72, 0.045, trim);
  });
}
