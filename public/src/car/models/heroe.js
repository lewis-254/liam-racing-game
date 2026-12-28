// Heroe, the flamingo. A pink long-tail streamliner: one drop of water from windscreen to tail, lying between two folded wings that end in black tips.
import {
  Net,
  fromTop,
  fromFront,
  oval,
  poly,
  flares,
  arches,
  recess,
  roundLamp,
  mirrors,
  pipe,
  plate,
  plateArt,
  wiper,
  diffuser,
  fuelCap,
  cabin,
  driver,
  egg,
  sweep,
  sheet,
  rim,
  fill,
  inset,
  lerp,
  light,
  sticker,
  LAMP,
} from './toolkit.js';

export const dims = { length: 4.98, width: 1.94, height: 1.14, wheelbase: 2.6, track: 1.56, z0: -2.26, z1: 2.72 };
const FZ = -1.3,
  RZ = 1.3,
  R = 0.34;
// seen from above: the gap between each wing and the tail
const NOTCH = poly([
  [-0.1, 1.8],
  [0.52, 1.8, 0.06],
  [0.665, 1.98, 0.2],
  [0.715, 2.3, 0.4],
  [0.79, 2.8],
  [-0.1, 2.8],
]);

export function build(k) {
  const hi = k.hi,
    size = hi ? 0.15 : 0.4,
    turn = hi ? 0.22 : 0.5,
    fine = hi ? 0.036 : 0.16;
  k.dims = { ...dims };
  k.wheels({
    style: { rim: 'disc', color: '#E8DFD2', caliper: '#17153B' },
    front: { r: R, w: 0.215, x: 0.8, z: FZ },
    rear: { r: R, w: 0.245, x: 0.745, z: RZ },
  });

  // ── lower body: a beak, two shoulders over the front wheels, and the wings ──
  const body = new Net({
    lines: ['sill', 'rocker', 'waist', 'edge', 'crown', 'inner', 'mid', 'centre'],
    wrap: 'front',
    crease: { edge: [0.5, 0.5, 0.5, 0.3, 0.12, 0.1, 0.2, 0.5, 0.6, 0.4, 0.2, 0.2, 0.5, 0.8, 1, 1] },
    warp: flares([{ z: FZ, y: R, r: 0.372, w: 0.22, to: 0.93, out: 0.004, lip: 0.014, min: 0.6, top: 0.8 }]),
    rows: [
      [
        -2.26,
        [0, 0.175, 0.17],
        [0, 0.235, 0.08],
        [0, 0.295, 0.025],
        [0, 0.35, 0],
        [0, 0.385, 0.02],
        [0, 0.415, 0.05],
        [0, 0.435, 0.085],
        [0, 0.445, 0.11],
      ],
      [
        -2.22,
        [0.22, 0.17, 0.16],
        [0.26, 0.235, 0.08],
        [0.29, 0.295, 0.025],
        [0.31, 0.352, 0],
        [0.27, 0.39, 0.03],
        [0.2, 0.42, 0.07],
        [0.1, 0.442, 0.1],
        [0, 0.45, 0.12],
      ],
      [
        -2.06,
        [0.5, 0.165, 0.1],
        [0.585, 0.235, 0.05],
        [0.635, 0.305, 0.015],
        [0.66, 0.385, 0],
        [0.58, 0.455, 0.05],
        [0.42, 0.465, 0.1],
        [0.22, 0.475, 0.13],
        [0, 0.48, 0.14],
      ],
      [-1.8, [0.7, 0.16], [0.795, 0.24], [0.85, 0.34], [0.875, 0.49], [0.76, 0.66, 0.03], [0.52, 0.535, 0.06], [0.27, 0.525, 0.06], [0, 0.53, 0.06]],
      [-1.5, [0.77, 0.16], [0.87, 0.25], [0.93, 0.38], [0.945, 0.66], [0.8, 0.845], [0.53, 0.6], [0.27, 0.575], [0, 0.58]],
      [-1.2, [0.79, 0.16], [0.89, 0.255], [0.945, 0.4], [0.96, 0.72], [0.81, 0.895], [0.55, 0.645], [0.27, 0.62], [0, 0.625]],
      [-0.85, [0.8, 0.16], [0.89, 0.255], [0.92, 0.42], [0.94, 0.69], [0.79, 0.84], [0.57, 0.675], [0.28, 0.665], [0, 0.665]],
      [-0.35, [0.805, 0.16], [0.88, 0.255], [0.865, 0.43], [0.915, 0.63], [0.785, 0.735], [0.6, 0.69], [0.3, 0.69], [0, 0.69]],
      [0.2, [0.81, 0.16], [0.882, 0.255], [0.86, 0.44], [0.918, 0.645], [0.8, 0.74], [0.62, 0.7], [0.3, 0.7], [0, 0.7]],
      [0.7, [0.82, 0.16], [0.9, 0.26], [0.905, 0.45], [0.95, 0.71], [0.82, 0.84], [0.63, 0.72], [0.3, 0.72], [0, 0.72]],
      [1.15, [0.83, 0.165], [0.905, 0.27], [0.94, 0.46], [0.965, 0.76], [0.83, 0.915], [0.64, 0.73], [0.3, 0.73], [0, 0.73]],
      [1.6, [0.81, 0.2], [0.88, 0.3], [0.925, 0.48], [0.955, 0.765], [0.83, 0.915], [0.66, 0.73], [0.3, 0.72], [0, 0.72]],
      [2.0, [0.765, 0.35], [0.83, 0.43], [0.88, 0.555], [0.92, 0.765], [0.82, 0.875], [0.69, 0.72], [0.3, 0.7], [0, 0.7]],
      [2.35, [0.75, 0.54], [0.79, 0.6], [0.83, 0.67], [0.87, 0.785], [0.8, 0.86], [0.72, 0.75], [0.3, 0.7], [0, 0.7]],
      [2.62, [0.775, 0.74], [0.785, 0.755], [0.8, 0.78], [0.822, 0.825], [0.8, 0.866], [0.77, 0.8], [0.3, 0.7], [0, 0.7]],
      [2.72, [0.785, 0.82], [0.79, 0.825], [0.795, 0.835], [0.806, 0.848], [0.797, 0.875], [0.785, 0.84], [0.3, 0.7], [0, 0.7]],
    ],
  });
  let skin = body.skin({ size, turn });
  skin = arches(k, skin, { gap: 0.034, flare: 0.2, front: { min: 0.655, inner: 0.668 }, rear: false });
  // the spat: a low eyelid over the back wheel
  const lid = oval(RZ + 0.02, 0.1, 0.375, 0.27, -0.05),
    spat = skin.cut((x, y, z) => Math.max(lid(z, y), 0.55 - x), fine * 2);
  skin = spat.out;
  for (const l of spat.loops) {
    k.mat('paint').skin(
      rim(
        l,
        [
          [0, 0],
          [0.004, 0.003],
          [0.014, 0.012],
        ],
        { dir: [-1, 0, 0] },
      ),
    );
    k.mat('black').skin(
      rim(
        l,
        [
          [0.014, 0.012],
          [0.01, 0.09],
        ],
        { dir: [-1, 0, 0] },
      ),
    );
  }
  skin = skin.cut(fromTop(NOTCH), fine * 2).out;
  // no body under the cabin
  const well = fromTop(
    poly([
      [-0.1, -0.8],
      [0.26, -0.76],
      [0.46, -0.5],
      [0.52, 0],
      [0.5, 0.6],
      [0.44, 1.4],
      [-0.1, 1.4],
    ]),
  );
  skin = skin.cut((x, y, z) => Math.max(well(x, y, z), 0.5 - y)).out;

  // ── the lamps: one slim slanting band a side, under a clear cover ──
  const slit = fromFront(
    poly([
      [0.33, 0.418, 0.012],
      [0.6, 0.455, 0.03],
      [0.752, 0.575, 0.015],
      [0.735, 0.612, 0.015],
      [0.585, 0.505, 0.04],
      [0.33, 0.448, 0.012],
    ]),
    -1.5,
  );
  const cover = skin.cut(slit).in,
    lamps = recess(k, skin, slit, { dir: [0, 0, 1], depth: 0.045, floor: 'gloss', edge: 'black', size: hi ? 0.05 : 0.09 });
  skin = lamps.skin;
  for (const [x, y, r] of hi
    ? [
        [0.44, 0.452, 0.017],
        [0.53, 0.466, 0.02],
        [0.625, 0.505, 0.024],
        [0.7, 0.562, 0.024],
      ]
    : [[0.6, 0.49, 0.03]]) {
    const p = lamps.floor.front(x, y);
    if (p) k.pair(() => roundLamp(k, { x: p[0], y: p[1], z: p[2] - 0.016, r, kind: 'head', ry: Math.PI, deep: 0.02 }));
  }
  // a thread of light ties them together
  const wire = [
    [0.37, 0.437],
    [0.46, 0.447],
    [0.57, 0.468],
    [0.66, 0.528],
    [0.728, 0.588],
  ]
    .map(([x, y]) => lamps.floor.front(x, y))
    .filter(Boolean)
    .map(p => [p[0], p[1], p[2] - 0.01]);
  if (hi && wire.length > 2) k.pair(() => k.mat('lensClear', { kind: 0 }).tube(wire, 0.0065, { sides: 5, seg: 14 }));
  if (hi) k.mat('glass').skin(cover.offset(-0.002));
  for (const s of [-1, 1]) k.lampAt('head', s * 0.62, 0.5, -2.06);
  // a small mouth under the beak
  const mouth = fromFront(
    poly([
      [-0.1, 0.205],
      [0.34, 0.208, 0.02],
      [0.3, 0.262, 0.02],
      [-0.1, 0.268],
    ]),
    -1.6,
  );
  if (hi) skin = recess(k, skin, mouth, { dir: [0, 0, 1], depth: 0.08, floor: 'mesh', edge: 'gloss', size: 0.08 }).skin;
  // the beak: a pale V with a dark tip, cut out of the metal so its edges run clean over every curve
  const beak = skin.cut((x, y, z) => z + 1.76 + 0.52 * Math.hypot(x, 0.06), fine),
    tip = beak.in.cut((x, y, z) => z + 2.03 + 0.34 * Math.hypot(x, 0.05), fine);
  k.mat('paint').skin(beak.out);
  k.mat('white', { color: '#FFF0E8', rough: 0.42, coat: 1 }).skin(tip.out);
  k.mat('gloss', { color: '#17131A' }).skin(tip.in);
  k.tally('body');

  // ── the wing's inner wall, from the edge of the notch down to its swept trailing edge ──
  const N = hi ? 16 : 6,
    sill = body.along('sill', { v: [11, 15], n: 80 }),
    up = [],
    low = [];
  for (let i = 0; i <= N; i++) {
    const z = lerp(1.812, 2.715, i / N);
    let edge = 0.66;
    for (let x = 0.5; x < 0.83; x += 0.004) if (NOTCH(x, z) < 0) edge = x;
    const p = skin.top(Math.min(edge + 0.006, 0.8), z) || [0.79, 0.85, z],
      q = sill.reduce((a, b) => (Math.abs(b[2] - z) < Math.abs(a[2] - z) ? b : a));
    up.push([p[0], p[1], z]);
    low.push([q[0], q[1], q[2]]);
  }
  const mid = up.map((p, i) => [lerp(p[0], low[i][0], 0.5) - 0.02 * (1 - i / N), lerp(p[1], low[i][1], 0.5), p[2]]);
  k.mat('paint', { view: 'side' }).skin(sheet([up, mid, low], { flip: true }));
  // the wheel well ends in a dark wall, or the road ahead would show between wing and tail
  k.mat('dark').skin(
    sheet([
      [
        [0, 0.15, 1.76],
        [0.8, 0.24, 1.76],
      ],
      [
        [0, 0.72, 1.79],
        [0.69, 0.715, 1.79],
      ],
    ]),
  );
  // a thread of light along each trailing edge
  const thread = low.filter((p, i) => i >= N * 0.44 && i % 2 === 0).map(p => [p[0] - 0.004, p[1] - 0.002, p[2] + 0.004]);
  k.pair(() => k.mat('lensRed', { kind: 0 }).tube(thread, [0.011, 0.008], { sides: hi ? 6 : 3, seg: hi ? 12 : 4 }));
  k.tally('wings');

  // ── the drop ──
  const top = new Net({
    lines: ['base', 'belt', 'cant', 'roof', 'centre'],
    wrap: 'front',
    crease: { cant: 0 },
    rows: [
      [0, [0, 0.58, -1.02], [0, 0.7, -0.92], [0, 1.08, -0.26], [0, 1.105, -0.2], [0, 1.11, -0.17]],
      [0, [0.26, 0.58, -1.0], [0.25, 0.705, -0.9], [0.2, 1.08, -0.25], [0.12, 1.11, -0.18], [0, 1.12, -0.14]],
      [0, [0.46, 0.58, -0.84], [0.44, 0.715, -0.74], [0.345, 1.075, -0.17], [0.2, 1.115, -0.08], [0, 1.125, -0.04]],
      [0, [0.575, 0.58, -0.52], [0.555, 0.735, -0.46], [0.41, 1.07, -0.03], [0.235, 1.12, 0.03], [0, 1.135, 0.04]],
      [0, [0.605, 0.58, 0], [0.585, 0.75, 0], [0.435, 1.06, 0.15], [0.24, 1.125, 0.17], [0, 1.135, 0.18]],
      [0, [0.6, 0.58, 0.45], [0.58, 0.75, 0.45], [0.435, 1.03, 0.47], [0.24, 1.095, 0.48], [0, 1.105, 0.48]],
      [0, [0.57, 0.58, 0.9], [0.555, 0.745, 0.9], [0.42, 0.945, 0.9], [0.235, 1.01, 0.9], [0, 1.022, 0.9]],
      [0, [0.53, 0.52, 1.35], [0.52, 0.69, 1.35], [0.4, 0.86, 1.35], [0.225, 0.92, 1.35], [0, 0.932, 1.35]],
      [0, [0.47, 0.44, 1.8], [0.47, 0.6, 1.8], [0.37, 0.765, 1.8], [0.21, 0.82, 1.8], [0, 0.832, 1.8]],
      [0, [0.4, 0.385, 2.2], [0.41, 0.53, 2.2], [0.325, 0.67, 2.2], [0.185, 0.72, 2.2], [0, 0.732, 2.2]],
      [0, [0.32, 0.365, 2.58], [0.335, 0.475, 2.58], [0.275, 0.585, 2.58], [0.16, 0.63, 2.58], [0, 0.641, 2.58]],
      [0, [0.295, 0.37, 2.66], [0.31, 0.47, 2.66], [0.255, 0.57, 2.66], [0.145, 0.612, 2.66], [0, 0.622, 2.66]],
    ],
  });
  let roof = top.skin({ size, turn });
  const whole = roof.clone();
  // one band of dark glass, wrapped round the front and drawn out to a point behind the doors
  const end = z => y => z - (0.98 - 1.1 * (y - 0.78)),
    band = (x, y, z, u) => Math.max(Math.max(1.12 - u, u - 1.94) * 0.33, end(z)(y) * 0.7);
  let c = roof.cut(band, fine * 2);
  roof = c.out;
  const visor = c.in;
  for (const l of c.loops)
    k.mat('paint').skin(
      rim(l, [
        [0, 0],
        [0.004, 0.012],
      ]),
    );
  const wind = visor.cut((x, y, z, u, v) => Math.max(Math.max(1.19 - u, u - 1.88) * 0.33, (v - 2.72 - (u - 1) * 0.12) * 0.34), fine * 2.4);
  const door = wind.out.cut(
    (x, y, z, u, v) => Math.max(Math.max(1.19 - u, u - 1.86) * 0.33, (2.92 + (u - 1) * 0.12 - v) * 0.4, (end(z)(y) + 0.07) * 0.7),
    fine * 2.4,
  );
  k.mat('gloss').skin(door.out);
  k.mat('glass').skin(wind.in.offset(-0.004)).skin(door.in.offset(-0.004));
  // the back window: a drop inside the drop
  c = roof.cut(
    fromTop(
      poly([
        [-0.1, 0.33],
        [0.2, 0.35, 0.08],
        [0.235, 0.52, 0.3],
        [0.13, 1.02, 0.5],
        [0.012, 1.36],
        [-0.1, 1.38],
      ]),
    ),
    fine * 1.6,
  );
  roof = c.out;
  for (const l of c.loops)
    k.mat('gloss').skin(
      rim(
        l,
        [
          [0, 0],
          [0.006, 0.004],
          [0.01, 0.012],
        ],
        { dir: [0, -1, 0] },
      ),
    );
  k.mat('glass').skin(c.in.offset(-0.006));
  k.mat('cabin', { color: '#141318' }).skin(
    sheet(
      [
        [
          [0, 0.66, 0.6],
          [0.5, 0.66, 0.6],
        ],
        [
          [0, 0.64, 1.42],
          [0.46, 0.64, 1.42],
        ],
      ],
      { flip: true },
    ),
  );
  // the long tail takes its paint from above, so the feathers on the wings do not land on it
  const behind = (x, y, z) => z > 1.42;
  k.mat('paint')
    .skin(roof.filter((...p) => !behind(...p)))
    .skin(roof.filter(behind), { view: 'top' });
  k.tally('drop');

  // ── the tail: a black end with one bar of light over the plate ──
  const edge = top.across(11, { n: hi ? 24 : 8 }).map(p => p.slice(0, 3)),
    lip = inset(edge, 0.014).map(p => [p[0], p[1], 2.664]);
  k.mat('paint').skin(sheet([edge, lip]));
  const panel = fill(lip, { depth: () => 2.664, nx: hi ? 6 : 3 }),
    bar = fromFront(
      poly([
        [-0.1, 0.492],
        [0.262, 0.492, 0.02],
        [0.222, 0.566, 0.025],
        [0.12, 0.59, 0.05],
        [-0.1, 0.592],
      ]),
    );
  const tail = recess(k, panel, bar, { depth: 0.035, floor: 'gloss', size: 0.06, edge: 'black' });
  k.mat('black').skin(tail.skin);
  k.mat('lensRed', { kind: 0 }).slab(
    [
      [-0.225, 0.507],
      [0.225, 0.507],
      [0.212, 0.532],
      [-0.212, 0.532],
    ],
    0.014,
    { z: 2.632, bevel: 0.003 },
  );
  k.mat('lensRed', { kind: 0, lamp: LAMP.brake }).slab(
    [
      [-0.195, 0.541],
      [0.195, 0.541],
      [0.165, 0.564],
      [-0.165, 0.564],
    ],
    0.014,
    { z: 2.632, bevel: 0.003 },
  );
  plate(k, { y: 0.434, z: 2.672, w: 0.38, h: 0.092, deep: 0.03 });
  for (const s of [-1, 1]) k.lampAt('tail', s * 0.19, 0.53, 2.67);
  for (const s of [-1, 1]) k.lampAt('tail', s * 0.775, 0.74, 2.63);
  for (const x of [-0.075, 0.075]) pipe(k, { x, y: 0.315, z: 2.6, r: 0.04, len: 0.22 });
  k.tally('tail');

  // ── black underskirt ──
  k.mat('black').skin(
    sweep(
      body.along('sill', { v: [0, 3.2], n: hi ? 20 : 8 }),
      [
        [-0.06, -0.07],
        [0.03, -0.066],
        [0.042, -0.055],
        [0.034, -0.044],
        [-0.02, -0.038],
        [-0.05, 0.01],
      ],
      { taper: [0, 0.3] },
    ),
  );
  k.skin(
    sweep(body.along('sill', { v: [5.95, 9.4], n: hi ? 12 : 5 }), [
      [-0.1, -0.075],
      [-0.01, -0.072],
      [0.022, -0.06],
      [0.034, -0.012],
      [0.028, 0.01],
      [0, 0.022],
    ]),
  );
  diffuser(k, { z0: 1.62, y0: 0.16, z1: 2.42, y1: 0.33, w: 0.66, bow: 0.14, blades: [0.2, 0.42] });
  k.mat('dark').skin(
    sheet(
      [
        [
          [0, 0.17, -2.0],
          [0.6, 0.17, -2.0],
        ],
        [
          [0, 0.15, -1.7],
          [0.72, 0.15, -1.7],
        ],
        [
          [0, 0.15, 1.6],
          [0.72, 0.15, 1.6],
        ],
      ],
      { flip: true },
    ),
  );
  k.tally('skirt');

  // ── fittings and cabin ──
  mirrors(k, { x: 0.775, y: 0.735, z: -0.4 });
  if (hi)
    wiper(
      k,
      [2.05, 1.6, 1.1, 0.7, 0.35].map((v, i) => top.point(1.21 + i * 0.025, v)),
    );
  fuelCap(k, whole.top(0.31, 1.1));
  cabin(k, {
    floor: 0.2,
    seatY: 0.28,
    seatZ: 0.12,
    seatX: 0.28,
    dashZ: -0.42,
    dashY: 0.66,
    dashW: 1.0,
    back: 0.58,
    half: 0.54,
    belt: 0.68,
    hoop: { z: 0.42, y: 1.01, w: 0.36, foot: 0.5 },
  });
  driver(k, { x: 0.28, y: 0.56, z: 0.12, wheel: [0.28, 0.64, -0.26], stripe: '#FF7E98' });
  egg(k, { x: -0.28, y: 0.745, z: 0.14 });
  k.tally('cabin');

  k.livery(d => paintFlamingo(d));
}

function paintFlamingo(d) {
  const dark = d.main[0] === '#' && [1, 3, 5].every(i => parseInt(d.main.slice(i, i + 2), 16) < 96); // black tips would vanish on a dark car
  const chalk = '#FFFDF6',
    ink = '#17131A',
    pale = '#FFF0E8',
    tip = dark ? d.second : ink,
    deep = '#D2163F',
    trim = light(d.main) ? '#17153B' : chalk;
  d.side(b => {
    // folded wing: deep pink coverts, then black flight feathers that close to a solid tip
    for (const [z, y, w] of [
      [0.62, 0.7, 0.06],
      [0.74, 0.615, 0.06],
      [0.92, 0.535, 0.055],
      [1.22, 0.5, 0.05],
    ]) {
      b.strand(
        [
          [z, y, 0.004],
          [z + 0.35, y + 0.02, w],
          [z + 0.9, y + 0.045, w * 0.9],
          [2.75, 0.84, 0.03],
        ],
        deep,
        { alpha: 0.55 },
      );
    }
    for (const [z, y, w] of [
      [1.18, 0.745, 0.05],
      [1.3, 0.665, 0.055],
      [1.48, 0.59, 0.055],
      [1.72, 0.53, 0.05],
    ]) {
      b.strand(
        [
          [z, y, 0.004],
          [z + 0.3, y + 0.02, w],
          [lerp(z, 2.6, 0.62), lerp(y, 0.8, 0.55), w * 1.15],
          [2.78, 0.85, 0.06],
        ],
        tip,
      );
    }
    b.poly(
      [
        [2.3, 0.3],
        [2.24, 0.66],
        [2.36, 0.8],
        [2.3, 1.0],
        [2.9, 1.0],
        [2.9, 0.3],
      ],
      tip,
    );
    flamingo(b, light(d.main) ? d.second : chalk, ink);
    b.circle(-0.02, 0.44, 0.15, trim).circle(-0.02, 0.44, 0.142, chalk).text(d.number, -0.02, 0.44, 0.16, '#17153B');
    sticker(b, 'kasi', 0.42, 0.6, 0.046, trim);
    sticker(b, 'murram', 0.42, 0.54, 0.036);
    b.gap([
      [-0.62, 0.18],
      [-0.66, 0.45],
      [-0.62, 0.72],
    ]).gap([
      [0.6, 0.18],
      [0.64, 0.45],
      [0.56, 0.74],
    ]);
  });
  d.top(b => {
    for (const s of [-1, 1]) {
      for (const [x, z, w] of [
        [0.72, 1.42, 0.05],
        [0.79, 1.2, 0.05],
        [0.86, 1.34, 0.05],
        [0.92, 1.56, 0.05],
      ]) {
        b.strand(
          [
            [s * x, z, 0.004],
            [s * x, z + 0.35, w],
            [s * lerp(x, 0.8, 0.5), 2.3, w * 1.1],
            [s * 0.8, 2.8, 0.05],
          ],
          tip,
        );
      }
      b.poly(
        [
          [s * 0.55, 2.36],
          [s * 0.8, 2.24],
          [s, 2.32],
          [s, 2.9],
          [s * 0.55, 2.9],
        ],
        tip,
      );
    }
    b.text(d.number, 0, 1.86, 0.3, trim, { squash: 0.62 });
    b.gap([
      [-0.46, -1.05],
      [-0.44, -1.66, 0.1],
      [0.44, -1.66, 0.1],
      [0.46, -1.05],
    ]);
  });
  d.rear(b => {
    for (const s of [-1, 1])
      b.poly(
        [
          [s * 0.6, 0.4],
          [s, 0.4],
          [s, 1],
          [s * 0.6, 1],
        ],
        tip,
      );
    plateArt(b, d, { y: 0.434, w: 0.38, h: 0.092 });
  });
}

// Our own mark: a flamingo asleep on one leg, looking where the car is going.
function flamingo(b, col, ink) {
  const s = 0.42,
    P = (x, y, w) => [-0.44 - x * s, 0.185 + y * s, ...(w === undefined ? [] : [w * s])];
  b.line([P(-0.02, 0.5), P(-0.03, 0.26), P(-0.01, 0.01)], col, 0.014).line([P(0.06, 0.5), P(0.13, 0.33), P(-0.08, 0.3)], col, 0.012);
  b.blob([P(0.22, 0.6), P(0.1, 0.69), P(-0.1, 0.66), P(-0.36, 0.46, 0), P(-0.12, 0.46), P(0.1, 0.46)], col);
  b.blob([P(-0.1, 0.6), P(-0.38, 0.44, 0), P(-0.16, 0.49)], ink);
  b.strand(
    [
      P(0.12, 0.56, 0.1),
      P(0.27, 0.62, 0.085),
      P(0.31, 0.73, 0.065),
      P(0.2, 0.81, 0.055),
      P(0.15, 0.91, 0.055),
      P(0.23, 0.985, 0.065),
      P(0.32, 0.965, 0.08),
    ],
    col,
  );
  b.strand([P(0.32, 0.965, 0.075), P(0.39, 0.92, 0.055), P(0.405, 0.85, 0.012)], col);
  b.strand([P(0.385, 0.925, 0.052), P(0.408, 0.885, 0.045), P(0.4, 0.83, 0.004)], ink);
  b.circle(...P(0.285, 0.975), 0.005, ink);
}
