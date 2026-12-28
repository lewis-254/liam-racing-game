// Tembo, the elephant. A tall rally-raid truck: big round forehead, snorkel for a trunk, mirrors for ears, two ivory tusks on the bull bar and a tail that swings.
import {
  Net,
  LAMP,
  fromSide,
  fromTop,
  fromFront,
  poly,
  rect,
  flares,
  arches,
  recess,
  roundLamp,
  stripLamp,
  pipe,
  plate,
  plateArt,
  sticker,
  wiper,
  cabin,
  driver,
  egg,
  sweep,
  sheet,
  fillet,
  light,
  clamp,
} from './toolkit.js';
import { TallAtlas, treadWheels, lugs, spareTyre, pane, flanks, can, apart, moving } from './heavy.js';

export const dims = { length: 4.6, width: 2.16, height: 1.95, wheelbase: 2.76, track: 1.86, z0: -2.3, z1: 2.3 };
const FZ = -1.38,
  RZ = 1.38,
  R = 0.48,
  W = 0.33,
  TX = 0.93;
const IVORY = '#F3E8CF',
  CHALK = '#FFFDF6',
  INK = '#17153B',
  DUST = '#A9512B',
  LOUD = '#E0381B';
const SPARE = { x: 0.13, y: 1.1, r: 0.4 };

/** A rectangle with its corners clipped, for lenses and holes: as good as round at this size, and far cheaper. */
const square = (w, h, x = 0, y = 0, c = 0.01) =>
  [
    [c - w / 2, -h / 2],
    [w / 2 - c, -h / 2],
    [w / 2, c - h / 2],
    [w / 2, h / 2 - c],
    [w / 2 - c, h / 2],
    [c - w / 2, h / 2],
    [-w / 2, h / 2 - c],
    [-w / 2, c - h / 2],
  ].map(p => [p[0] + x, p[1] + y]);

export function build(k) {
  const hi = k.hi,
    size = hi ? 0.24 : 0.6,
    turn = hi ? 0.42 : 0.75;
  k.dims = { ...dims };
  k.atlas = new TallAtlas({ ...dims, width: 2.7, height: 2.32 }, { low: 0.06, scale: { rear: 1.4, front: 0.8 } });
  k.wheels({
    style: {
      rim: 'steel',
      color: '#E9E1CD',
      metal: 0,
      rough: 0.5,
      lip: '#d8d2c4',
      caliper: '#4a4846',
      lettering: 'MURRAM',
      size: 0.6,
      tread: 'tembo',
    },
    front: { r: R, w: W, x: TX, z: FZ },
    rear: { r: R, w: W, x: TX, z: RZ },
  });
  treadWheels(k, hi ? mudTread : paleRim, { deep: hi ? 0.03 : 0 });

  tub(k, size, turn);
  k.tally('tub');
  const top = house(k, size, turn);
  k.tally('house');
  nose(k);
  k.tally('nose');
  tail(k);
  k.tally('tail');
  sides(k, top);
  k.tally('sides');
  roofRack(k);
  k.tally('rack');
  k.mat('dark').skin(
    sheet(
      [
        [
          [0, 0.56, -2.0],
          [0.62, 0.56, -2.0],
        ],
        [
          [0, 0.5, -1.3],
          [0.6, 0.5, -1.3],
        ],
        [
          [0, 0.5, 1.4],
          [0.6, 0.5, 1.4],
        ],
        [
          [0, 0.58, 2.0],
          [0.7, 0.58, 2.0],
        ],
      ],
      { flip: true },
    ),
  );
  if (hi) {
    // axles and springs you can see from low behind
    k.mat('iron', { dirt: 0.8 })
      .cyl(0.05, 0.05, 1.5, { rz: Math.PI / 2, x: 0.75, y: R, z: RZ, seg: 8 })
      .ball(0.13, { x: 0.1, y: R, z: RZ, seg: 10 });
    k.link({ axle: 'rear', at: [0.62, 0.86, RZ - 0.1], hub: [-0.24, 0.02, -0.1], r: 0.055, coil: true, color: LOUD });
  }
  cabin(k, {
    floor: 0.56,
    seatY: 0.8,
    seatZ: 0.16,
    dashZ: -0.42,
    dashY: 1.19,
    dashW: 1.5,
    back: 1.9,
    half: 0.8,
    belt: 1.17,
    hoop: { z: 0.55, y: 1.74, w: 0.62, foot: 0.74 },
    bar: false,
  });
  driver(k, { x: 0.38, y: 1.17, z: 0.1, wheel: [0.38, 1.22, -0.26] });
  egg(k, { x: -0.38, y: 1.34, z: 0.12, s: 1.05 });
  k.tally('inside');
  k.livery(paintwork);
}

/** Two rows of big square shoulder blocks and a broken row down the middle. */
function mudTread(k, r, w, floor) {
  const h = w / 2,
    n = 16;
  for (const s of [-1, 1])
    lugs(k, {
      n,
      x0: s > 0 ? h * 0.34 : -h * 0.99,
      x1: s > 0 ? h * 0.99 : -h * 0.34,
      r0: floor - 0.01,
      r1: r,
      len: 0.6,
      skew: s * 0.07,
      phase: (s * Math.PI) / n / 2,
    });
  lugs(k, { n, x0: -h * 0.26, x1: h * 0.26, r0: floor - 0.01, r1: r, len: 0.52, skew: 0.2 });
}

/** Far away the rim is one pale dish, so the wheel still reads. */
const paleRim = (k, r, w) =>
  k.mat('white', { color: '#D9D1BD' }).lathe(
    [
      [r * 0.56, 0.012],
      [r * 0.42, 0.022],
      [r * 0.16, 0.016],
    ],
    { rz: -Math.PI / 2, x: w / 2 - 0.02, seg: 10 },
  );

/** The lower body: upright nose, wheel arches like shoulders, everything well rounded. */
function tub(k, size, turn) {
  const end = (z, ...y) => [z, ...y.map((v, i) => [0, v, i === 0 ? 0.03 : 0])];
  const net = new Net({
    lines: ['sill', 'waist', 'edge', 'crown', 'deck', 'centre'],
    wrap: 'both',
    crease: { edge: 0.45 },
    warp: flares([
      { z: FZ, y: R, r: 0.54, w: 0.22, to: 1.095, out: 0.006, lip: 0.05, min: 0.6 },
      { z: RZ, y: R, r: 0.54, w: 0.22, to: 1.1, out: 0.006, lip: 0.05, min: 0.6 },
    ]),
    rows: [
      end(-2.13, 0.68, 0.86, 1.04, 1.1, 1.13, 1.14),
      [-2.115, [0.6, 0.67], [0.66, 0.86], [0.66, 1.05], [0.56, 1.13], [0.34, 1.16], [0, 1.17]],
      [-1.98, [0.8, 0.64], [0.88, 0.86], [0.87, 1.09], [0.75, 1.175], [0.44, 1.2], [0, 1.21]],
      [-1.38, [0.84, 0.58], [0.94, 0.86], [0.935, 1.14], [0.79, 1.215], [0.47, 1.235], [0, 1.25]],
      [-0.8, [0.84, 0.52], [0.94, 0.86], [0.93, 1.16], [0.79, 1.23], [0.47, 1.25], [0, 1.265]],
      [0.0, [0.84, 0.52], [0.935, 0.86], [0.925, 1.165], [0.79, 1.215], [0.47, 1.22], [0, 1.22]],
      [0.75, [0.84, 0.52], [0.935, 0.86], [0.925, 1.165], [0.79, 1.215], [0.47, 1.22], [0, 1.22]],
      [1.38, [0.84, 0.58], [0.94, 0.86], [0.93, 1.17], [0.79, 1.215], [0.47, 1.22], [0, 1.22]],
      [1.9, [0.82, 0.64], [0.925, 0.86], [0.915, 1.16], [0.79, 1.21], [0.47, 1.22], [0, 1.22]],
      [2.045, [0.66, 0.67], [0.72, 0.86], [0.71, 1.13], [0.62, 1.2], [0.4, 1.21], [0, 1.21]],
      end(2.06, 0.68, 0.86, 1.1, 1.17, 1.19, 1.2),
    ],
  });
  let skin = arches(k, net.skin({ size, turn }), {
    gap: 0.05,
    lift: 0.035,
    lip: 'black',
    flare: 0.07,
    min: 0.6,
    inner: 0.6,
    front: { fine: 0.12 },
    rear: { fine: 0.12 },
  });
  skin = skin.cut(fromTop(rect(0, 0.62, 1.44, 2.3, 0.1))).out; // no deck under the cabin
  // grille: one friendly black mouth that holds the eyes
  k.tally('tub: arches');
  const g = recess(
    k,
    skin,
    fromFront(
      poly([
        [-0.1, 0.78],
        [0.66, 0.78, 0.05],
        [0.735, 0.94, 0.1],
        [0.7, 1.075, 0.06],
        [-0.1, 1.085],
      ]),
      -1.5,
    ),
    { dir: [0, 0, 1], depth: 0.07, floor: 'mesh', size: k.hi ? 0.12 : 0.08 },
  );
  skin = g.skin;
  k.tally('tub: grille');
  if (k.hi) for (const y of [0.845, 0.925, 1.005]) k.mat('black').box(0.92, 0.022, 0.03, { y, z: -2.075, base: false, bevel: 0.006 });
  // the flares are one bolted-on piece of matt plastic each
  const flare = skin.cut((x, y, z) => Math.max(Math.min(...[FZ, RZ].map(c => Math.hypot(z - c, y - R - 0.02))) - 0.632, 0.7 - x));
  skin = flare.out;
  k.mat('black', { color: '#2B2826', rough: 0.75, coat: 0 }).skin(flare.in);
  flanks(k, skin, { reach: 1.96, nose: 1.12, tail: 1.17 });
  k.body = skin;
}

/** The cabin: a high domed forehead, upright glass, thick pillars. */
function house(k, size, turn) {
  const net = new Net({
    lines: ['base', 'belt', 'cant', 'roof', 'centre'],
    wrap: 'both',
    crease: { cant: 0.3 },
    rows: [
      [0, [0, 1.2, -0.98], [0, 1.27, -0.94], [0, 1.77, -0.56], [0, 1.845, -0.46], [0, 1.865, -0.36]],
      [0, [0.56, 1.2, -0.94], [0.56, 1.27, -0.9], [0.5, 1.765, -0.53], [0.36, 1.845, -0.42], [0, 1.873, -0.3]],
      [0, [0.83, 1.19, -0.7], [0.82, 1.27, -0.67], [0.74, 1.755, -0.36], [0.5, 1.85, -0.24], [0, 1.885, -0.12]],
      [0, [0.875, 1.17, 0.1], [0.868, 1.27, 0.1], [0.775, 1.75, 0.15], [0.53, 1.85, 0.15], [0, 1.88, 0.15]],
      [0, [0.875, 1.17, 1.1], [0.868, 1.27, 1.1], [0.775, 1.735, 1.1], [0.53, 1.83, 1.1], [0, 1.855, 1.1]],
      [0, [0.855, 1.17, 1.86], [0.845, 1.27, 1.85], [0.755, 1.715, 1.74], [0.52, 1.805, 1.68], [0, 1.83, 1.66]],
      [0, [0.64, 1.17, 2.03], [0.63, 1.27, 2.02], [0.57, 1.7, 1.9], [0.4, 1.785, 1.83], [0, 1.808, 1.8]],
      [0, [0, 1.17, 2.05], [0, 1.27, 2.04], [0, 1.7, 1.92], [0, 1.78, 1.85], [0, 1.8, 1.82]],
    ],
  });
  const whole = net.skin({ size, turn });
  let roof = whole;
  roof = pane(
    k,
    roof,
    fromFront(
      poly([
        [-0.1, 1.285],
        [0.6, 1.285, 0.06],
        [0.735, 1.32, 0.05],
        [0.665, 1.69, 0.07],
        [0.5, 1.725, 0.1],
        [-0.1, 1.735],
      ]),
      -0.18,
    ),
  );
  roof = pane(
    k,
    roof,
    fromSide(
      poly([
        [-0.44, 1.275, 0.06],
        [0.56, 1.275, 0.06],
        [0.54, 1.7, 0.06],
        [-0.13, 1.7, 0.08],
      ]),
    ),
  );
  roof = pane(
    k,
    roof,
    fromSide(
      poly([
        [0.72, 1.31, 0.07],
        [1.62, 1.31, 0.1],
        [1.5, 1.68, 0.1],
        [0.71, 1.69, 0.07],
      ]),
    ),
  );
  roof = pane(
    k,
    roof,
    (x, y, z) =>
      Math.max(
        poly([
          [-0.1, 1.3],
          [0.6, 1.3, 0.07],
          [0.53, 1.63, 0.08],
          [-0.1, 1.63],
        ])(x, y),
        1.72 - z,
      ),
    { size: 0.08 },
  );
  k.tally('house: windows');
  k.mat('paint').skin(roof);
  k.tally('house: shell');
  if (k.hi)
    k.mat('cabin', { color: '#2a2622' }).skin(
      net
        .skin({ size: 0.7, turn: 0.8 })
        .filter((x, y) => y > 1.7)
        .offset(-0.03)
        .flip(),
    ); // headlining
  // rubber where cabin meets body
  k.mat('black').skin(
    sweep(net.along('base', { v: [0, 7], n: k.hi ? 18 : 8 }), [
      [-0.02, -0.01],
      [0.016, 0.0],
      [0.014, 0.028],
      [-0.02, 0.03],
    ]),
  );
  if (k.hi)
    for (const s of [-1, 1])
      wiper(
        k,
        [
          [s * 0.1 + 0.25, 1.27, -0.93],
          [s * 0.1 + 0.1, 1.42, -0.82],
          [s * 0.1 - 0.06, 1.55, -0.71],
        ],
        { lift: 0.02 },
      );
  return whole;
}

/** Eyes with heavy lids, the bull bar and its two ivory tusks, a winch between them. */
function nose(k) {
  const hi = k.hi;
  k.pair(() => {
    roundLamp(k, { x: 0.565, y: 0.935, z: -2.085, r: 0.108, kind: 'head', ry: Math.PI, bezel: 'chrome' });
    if (!hi) return;
    // a heavy, kind eyelid: part of a ball that hangs over the top of the lamp
    const lid = (t, f, q) => [0.565 + Math.cos(t) * q, 0.935 + Math.sin(t) * Math.cos(f) * q, -2.085 - Math.sin(t) * Math.sin(f) * q * 0.85];
    const row = (f, q) => Array.from({ length: 9 }, (_, i) => lid((i / 8) * Math.PI, f, q));
    k.mat('paint', { view: 'front' }).skin(sheet([-0.3, 0.1, 0.5, 0.85].map(f => row(f, 0.136)).concat([row(0.85, 0.12)]), { flip: true }), {
      mirror: false,
    });
    stripLampFront(k, 0.8, 0.86);
  });
  for (const s of [-1, 1]) k.lampAt('head', s * 0.565, 0.935, -2.15);
  k.tally('nose: eyes');
  // bumper beam, skid plate, winch
  k.mat('black').box(1.36, 0.17, 0.16, { y: 0.56, z: -2.19, bevel: hi ? 0.03 : 0 });
  k.pair(() => k.box(0.4, 0.16, 0.15, { x: 0.8, y: 0.565, z: -2.09, ry: -0.52, bevel: hi ? 0.03 : 0 }));
  k.mat('steel', { dirt: 0.5 }).skin(
    sheet(
      [
        [
          [0, 0.58, -2.24],
          [0.5, 0.58, -2.24],
        ],
        [
          [0, 0.42, -1.95],
          [0.46, 0.42, -1.95],
        ],
        [
          [0, 0.4, -1.6],
          [0.42, 0.4, -1.6],
        ],
      ],
      { flip: true },
    ),
  );
  // tusks: they sprout beside the grille, sweep forward and curl up round the lamps
  k.mat('white', { color: IVORY, rough: 0.35, coat: 0.8 }).pair(() =>
    k.tube(
      [
        [0.36, 0.7, -2.18],
        [0.42, 0.665, -2.3],
        [0.56, 0.66, -2.375],
        [0.72, 0.72, -2.385],
        [0.83, 0.86, -2.35],
        [0.865, 1.02, -2.29],
      ],
      t => 0.044 * (1 - t * 0.72) + 0.004,
      { sides: hi ? 7 : 4, seg: hi ? 12 : 4 },
    ),
  );
  if (!hi) return;
  k.mat('steel').cyl(0.055, 0.055, 0.3, { x: 0.15, y: 0.765, z: -2.18, rz: Math.PI / 2, seg: 12 });
  k.mat('black').pair(() => k.box(0.07, 0.13, 0.14, { x: 0.185, y: 0.7, z: -2.18, bevel: 0.015 }));
  k.mat('cloth', { color: LOUD, inside: 0 }).pair(() => k.torus(0.036, 0.01, { x: 0.56, y: 0.53, z: -2.275, sides: 5, seg: 12, ry: Math.PI / 2 }));
  k.mat('gold').torus(0.026, 0.009, { y: 0.6, z: -2.29, sides: 5, seg: 10, ry: 0.5 });
}
const stripLampFront = (k, x, y) =>
  k.group({ x, y, z: -2.02, ry: Math.PI - 0.62 }, () => {
    k.mat('black').box(0.15, 0.085, 0.05, { base: false, bevel: 0.008 });
    stripLamp(k, square(0.12, 0.056), { z: 0.024, kind: 'amber' });
  });

/** What the player looks at all race: spare wheel with a face on it, ladder, square lamps, flaps, a tail. */
function tail(k) {
  const hi = k.hi,
    bev = v => (hi ? v : 0);
  // lamp towers at the corners
  k.pair(() =>
    k.group({ x: 0.775, y: 0.93, z: 2.035, ry: 0.2 }, () => {
      k.mat('black').box(0.2, 0.47, 0.09, { base: false, bevel: bev(0.018) });
      const lens = (y, h, kind, lamp) => stripLamp(k, square(0.15, h, 0, y), { z: 0.046, kind, lamp, depth: 0.01 });
      lens(0.125, 0.165, 'tail', LAMP.tail);
      lens(-0.035, 0.125, 'tail', LAMP.brake);
      if (hi) lens(-0.16, 0.095, 'amber');
    }),
  );
  for (const s of [-1, 1]) k.lampAt('tail', s * 0.78, 1.03, 2.1);
  // spare wheel on its swinging carrier, in a hard cover that carries the elephant
  const { x, y, r } = SPARE;
  if (hi)
    k.mat('black')
      .box(0.6, 0.07, 0.05, { x: x + 0.16, y: y - 0.05, z: 2.075, base: false, bevel: 0.012 })
      .box(0.1, 0.56, 0.05, { x, y, z: 2.08, base: false, bevel: 0.012 });
  k.group({ x, y, z: 2.2 }, () =>
    spareTyre(k, {
      R: r,
      w: 0.22,
      middle: (_, q) =>
        k.mat('paint', { view: 'rear', dirt: 0.3 }).lathe(
          [
            [q * 0.8, 0.07],
            [q * 0.8, 0.105],
            [q * 0.77, 0.122],
            [q * 0.45, 0.138],
            [0, 0.142],
          ],
          { seg: hi ? 28 : 12, rx: Math.PI / 2 },
        ),
    }),
  );
  // ladder up to the rack
  k.mat('steel', { color: '#b9bcc0', dirt: 0.3 });
  for (const lx of [-0.63, -0.4])
    k.tube(
      [
        [lx, 0.72, 2.1],
        [lx, 1.24, 2.12],
        [lx, 1.72, 1.99],
        [lx, 1.95, 1.9],
        [lx, 1.955, 1.76],
      ],
      0.017,
      { sides: hi ? 6 : 3, seg: hi ? 9 : 4 },
    );
  for (const [ry, rz] of [
    [0.8, 2.105],
    [0.98, 2.115],
    [1.16, 2.12],
    [1.34, 2.095],
    [1.52, 2.045],
    [1.7, 1.995],
  ])
    k.tube(
      [
        [-0.63, ry, rz],
        [-0.4, ry, rz],
      ],
      0.014,
      { sides: hi ? 5 : 3, seg: 1 },
    );
  k.tally('tail: wheel, ladder');
  // bumper: a square steel step with the plate let into it
  k.mat('black').box(1.5, 0.17, 0.17, { y: 0.53, z: 2.14, bevel: bev(0.028) });
  k.pair(() => k.box(0.34, 0.165, 0.15, { x: 0.855, y: 0.532, z: 2.07, ry: 0.42, bevel: bev(0.028) }));
  plate(k, { x: 0.13, y: 0.615, z: 2.236, w: 0.46, h: 0.115, deep: 0.02 });
  if (hi) {
    k.mat('steel').box(1.3, 0.008, 0.12, { y: 0.7, z: 2.14 });
    k.mat('cloth', { color: LOUD, inside: 0 }).pair(() => k.torus(0.038, 0.011, { x: 0.56, y: 0.575, z: 2.245, sides: 5, seg: 12, ry: Math.PI / 2 }));
  }
  k.tally('tail: bumper');
  for (const px of [-0.5, 0.5]) pipe(k, { x: px, y: 0.47, z: 2.2, r: 0.046, len: 0.3 });
  k.tally('tail: pipes');
  // big red flaps, front and back
  k.mat('paint', { view: 'rear', rough: 0.8, coat: 0, dirt: 0.8 }).pair(() => k.box(0.27, 0.34, 0.014, { x: 0.855, y: 0.17, z: 2.0, rx: -0.06 }));
  k.mat('rubber', { color: LOUD, dirt: 1 }).pair(() => k.box(0.3, 0.3, 0.014, { x: 0.9, y: 0.2, z: -0.78, rx: -0.06 }));
  // the tail itself, a rope with a tuft, and it swings
  const rope = q => {
    q.mat('cloth', { color: '#5a5148', inside: 0 }).tube(
      [
        [0, 0, 0],
        [0.01, -0.05, 0.05],
        [0, -0.22, 0.07],
        [-0.012, -0.36, 0.06],
      ],
      [0.02, 0.012],
      { sides: hi ? 6 : 3, seg: hi ? 8 : 3 },
    );
    q.mat('cloth', { color: INK, inside: 0 }).ball(0.034, { x: -0.014, y: -0.42, z: 0.058, s: [1, 2.1, 1], seg: 8, rows: 6 });
  };
  if (hi)
    moving(k, apart(k, rope), (m, s, time) => {
      m.position.set(-0.27, 0.7, 2.235);
      m.rotation.set(0.1 + Math.sin(time * 3.1) * 0.07, 0, Math.sin(time * 2.3) * 0.3);
    });
  else k.group({ x: -0.27, y: 0.7, z: 2.235 }, () => rope(k));
}

/** Trunk, ears, steps. */
function sides(k, top) {
  const hi = k.hi;
  // the trunk: out of the wing, up the pillar, over the roof, tip lifted. Ribs like wrinkles.
  const ribs = t => (0.084 - 0.032 * t) * (1 + (hi && t < 0.93 ? 0.075 * Math.sin(t * 2 * Math.PI * 19) : 0)) * (t > 0.93 ? 1 + (t - 0.93) * 5 : 1);
  k.mat('second', { rough: 0.5, coat: 0.6 }).tube(
    [
      [0.86, 1.02, -1.1],
      [0.955, 1.13, -1.06],
      [0.965, 1.26, -0.92],
      [0.93, 1.48, -0.74],
      [0.885, 1.74, -0.53],
      [0.865, 1.93, -0.43],
      [0.86, 2.09, -0.47],
      [0.86, 2.17, -0.6],
      [0.86, 2.2, -0.74],
    ],
    ribs,
    { sides: hi ? 8 : 4, seg: hi ? 56 : 7 },
  );
  k.mat('dark').cyl(0.052, 0.052, 0.012, { x: 0.86, y: 2.203, z: -0.748, rx: -Math.PI / 2 + 0.18, seg: hi ? 12 : 6 });
  // the ears: big square mirrors with a lobe, lined in the second colour
  const ear = fillet(
    [
      [-0.055, -0.13, 0.05],
      [0.02, -0.225, 0.05],
      [0.12, -0.2, 0.06],
      [0.215, 0.02, 0.07],
      [0.225, 0.15, 0.07],
      [0.12, 0.2, 0.08],
      [-0.045, 0.165, 0.05],
    ],
    0,
    hi ? 0.45 : 1.2,
  );
  const glass = ear.map(([a, b]) => [0.075 + (a - 0.075) * 0.76, 0.0 + (b - 0.0) * 0.76]);
  k.pair(() => {
    if (hi)
      k.mat('black', { shade: false })
        .tube(
          [
            [0.88, 1.3, -0.58],
            [1.02, 1.36, -0.6],
          ],
          0.017,
          { sides: 5, seg: 1 },
        )
        .tube(
          [
            [0.86, 1.52, -0.52],
            [1.02, 1.5, -0.59],
          ],
          0.014,
          { sides: 5, seg: 1 },
        );
  });
  const EAR = { x: 1.02, y: 1.47, z: -0.6 },
    both = [1, -1];
  const draw = q =>
    q.group({ s: [1.25, 1.2, 1] }, () => {
      q.mat('paint').slab(ear, 0.05, { z: -0.05, bevel: hi ? 0.014 : 0 });
      q.mat('chrome', { rough: 0.05, color: '#a9c3d4' }).slab(glass, 0.004, { z: 0.013 });
    });
  if (!hi) k.pair(() => k.group({ ...EAR, ry: -0.16 }, () => draw(k)));
  else
    for (const side of both) {
      // drawn where the right ear hangs, so it finds its paint, then moved to its hinge; in the air they flap
      const g = apart(k, q => q.group(EAR, () => draw(q))).translate(-EAR.x, -EAR.y, -EAR.z);
      moving(k, g, (m, s, time, car) => {
        const air = clamp((car.U.uAir?.value || 0) * 2.5, 0, 1);
        m.scale.x = side;
        m.position.set(side * EAR.x, EAR.y, EAR.z);
        m.rotation.y = side * (-0.16 + Math.sin(time * 2.1) * 0.03 + air * (0.25 + Math.sin(time * 17) * 0.42));
      });
    }
  // rock slider with a step
  k.mat('black').pair(() => {
    k.tube(
      [
        [0.9, 0.47, -0.8],
        [1.0, 0.455, -0.7],
        [1.0, 0.455, 0.7],
        [0.9, 0.47, 0.8],
      ],
      0.036,
      { straight: true, sides: hi ? 8 : 4, seg: 3 },
    );
    k.box(0.1, 0.1, 1.62, { x: 0.87, y: 0.455, z: 0, bevel: hi ? 0.02 : 0 });
  });
  if (!hi) return;
  // door handles, bonnet catches, hinges, a wing vent
  k.mat('black').pair(() => {
    k.box(0.024, 0.03, 0.15, { x: 0.945, y: 1.085, z: 0.42, bevel: 0.008 });
    for (const y of [0.72, 1.02]) k.box(0.03, 0.05, 0.07, { x: 0.945, y, z: -0.66, bevel: 0.008 });
    for (const z of [-1.75, -1.02]) {
      const p = k.body.top(0.7, z);
      if (p) k.box(0.05, 0.03, 0.09, { x: 0.7, y: p[1] - 0.004, z, bevel: 0.008 });
    }
  });
}

/** Roof rack: tube basket, slatted floor, and everything a kind neighbour would bring. */
function roofRack(k) {
  const hi = k.hi,
    x = 0.7,
    z0 = -0.3,
    z1 = 1.8,
    y0 = 1.915,
    y1 = 2.03,
    sides = hi ? 4 : 3,
    T = (p, r = 0.017) => k.tube(p, r, { straight: true, sides, seg: p.length - 1 });
  const loop = y => [
    [x, y, z0 + 0.06],
    [x, y, z1 - 0.06],
    [x - 0.06, y, z1],
    [-x + 0.06, y, z1],
    [-x, y, z1 - 0.06],
    [-x, y, z0 + 0.06],
    [-x + 0.06, y, z0],
    [x - 0.06, y, z0],
    [x, y, z0 + 0.06],
  ];
  k.mat('black');
  T(loop(y0), 0.02);
  if (hi) T(loop(y1), 0.015);
  if (hi) {
    for (const s of [-1, 1])
      for (const z of [z0 + 0.1, 0.35, 0.95, z1 - 0.1]) {
        T(
          [
            [s * x, y0, z],
            [s * x, y1, z],
          ],
          0.012,
        );
        T(
          [
            [s * x, y0, z],
            [s * (x + 0.035), 1.77, z],
          ],
          0.016,
        );
      }
    for (const s of [-1, 0, 1])
      T(
        [
          [s * 0.5, y0, z1],
          [s * 0.5, y1, z1],
        ],
        0.012,
      );
  }
  k.mat('white', { color: '#9a6b3f', rough: 0.8, coat: 0.1 });
  if (hi) for (let i = 0; i < 9; i++) k.box(1.38, 0.016, 0.13, { y: y0 - 0.012, z: z0 + 0.16 + i * 0.222 });
  else k.box(1.38, 0.02, 2.0, { y: y0 - 0.01, z: (z0 + z1) / 2 });
  k.tally('rack tubes');
  // second spare, lying flat
  k.group({ x: -0.22, y: y0 + 0.125, z: 0.42, rx: -Math.PI / 2 }, () =>
    spareTyre(k, {
      R: 0.42,
      w: 0.22,
      middle: (_, q) => {
        k.mat('white', { color: '#E9E1CD' }).lathe(
          [
            [q * 0.62, 0.02],
            [q * 0.58, 0.075],
            [q * 0.5, 0.03],
            [q * 0.3, 0.02],
            [q * 0.24, 0.06],
            [0, 0.065],
          ],
          { seg: hi ? 20 : 8, rx: Math.PI / 2 },
        );
        if (hi) {
          k.mat('cloth', { color: LOUD, inside: 0 });
          for (const a of [0.6, -0.6]) k.box(0.035, 0.86, 0.006, { rz: a, z: 0.122, base: false });
        }
      },
    }),
  );
  // cans in a row along the back edge: water, fuel, water
  const back = { y: y0 + 0.005, z: z1 - 0.115, d: 0.16, w: 0.33, h: 0.36 };
  can(k, { ...back, x: -0.5, o: { view: 'rear' } });
  can(k, { ...back, x: -0.13, finish: 'white', o: { color: LOUD } });
  can(k, { ...back, x: 0.24, o: { view: 'rear' } });
  k.tally('rack spare, cans');
  // bedroll across the front, strapped down
  k.mat('cloth', { color: '#6E7F4A', inside: 0 }).cyl(0.12, 0.12, 1.1, { x: 0.55, y: y0 + 0.115, z: -0.1, rz: Math.PI / 2, seg: hi ? 14 : 6 });
  if (hi) {
    k.mat('cloth', { color: '#FFB21A', inside: 0 });
    for (const x1 of [-0.3, 0.0, 0.3]) k.cyl(0.124, 0.124, 0.035, { x: x1 + 0.02, y: y0 + 0.115, z: -0.1, rz: Math.PI / 2, seg: 14, open: true });
  }
  // crate with a lid, and a shovel along the edge
  k.mat('white', { color: '#C98F4A', rough: 0.8, coat: 0.1 }).box(0.36, 0.22, 0.52, { x: 0.44, y: y0 + 0.005, z: 0.46, bevel: hi ? 0.012 : 0 });
  if (hi) {
    k.mat('black').box(0.37, 0.02, 0.53, { x: 0.44, y: y0 + 0.19, z: 0.46, bevel: 0.006 });
    k.mat('white', { color: '#B98552', rough: 0.7 }).tube(
      [
        [0.625, y1 + 0.03, -0.1],
        [0.625, y1 + 0.03, 1.15],
      ],
      0.014,
      { sides: 6, seg: 1 },
    );
    k.mat('steel').box(0.15, 0.012, 0.24, { x: 0.615, y: y1 + 0.024, z: 1.26, rx: 0.1, bevel: 0.004 });
  }
  k.tally('rack load');
  // sand ladders on the flanks of the rack, the loudest colour on the truck
  k.mat('white', { color: '#FF7A1C', rough: 0.5, coat: 0.4 }).pair(() =>
    k.slab(
      fillet(
        [
          [0.0, 0],
          [1.22, 0],
          [1.22, 0.24],
          [0.0, 0.24],
        ],
        0.05,
        hi ? 0.5 : 2,
      ),
      0.022,
      {
        x: x + 0.022,
        y: 1.8,
        z: 1.62,
        ry: Math.PI / 2,
        holes: hi ? [0, 1, 2, 3, 4].map(i => square(0.16, 0.1, 0.17 + i * 0.22, 0.12, 0.03).reverse()) : [],
      },
    ),
  );
  // four round lamps on the brow, two square working lamps at the back
  for (const lx of [-0.45, -0.15, 0.15, 0.45])
    k.group({ x: lx, y: y0 + 0.06, z: z0 - 0.075, ry: Math.PI }, () => {
      const seg = hi ? 12 : 7,
        rx = Math.PI / 2;
      k.mat('black').lathe(
        hi
          ? [
              [0, -0.08],
              [0.085, -0.06],
              [0.104, 0.0],
              [0.098, 0.016],
              [0.088, 0.0],
            ]
          : [
              [0, -0.06],
              [0.104, 0],
            ],
        { seg, rx },
      );
      k.mat('lensClear', { lamp: LAMP.pod }).lathe(
        [
          [0.09, 0.002],
          [0.05, 0.014],
          [0, 0.018],
        ],
        { seg, rx, lens: 0.14 },
      );
    });
  if (hi)
    k.pair(() =>
      k.group({ x: 0.6, y: y0 + 0.055, z: z1 + 0.03 }, () => {
        k.mat('black').box(0.13, 0.1, 0.06, { base: false, bevel: 0.012 });
        stripLamp(k, square(0.1, 0.07), { z: 0.028, kind: 'amber' });
      }),
    );
}

/** Everything painted on. */
function paintwork(d) {
  const trim = light(d.main) ? INK : CHALK,
    on2 = light(d.second) ? INK : CHALK;
  // red dust thrown up from the wheels, thicker toward the ground
  const dust = (b, w, top = 1.06) => {
    for (let i = 0; i < 16; i++) {
      const y = top - i * 0.034;
      b.poly(
        [
          [-w, 0],
          [w, 0],
          [w, y],
          [-w, y],
        ],
        DUST,
        { alpha: 0.03 + i * 0.008 },
      );
    }
  };
  d.side(b => {
    elephant(b, d, trim, on2);
    b.circle(-0.5, 0.84, 0.172, trim)
      .circle(-0.5, 0.84, 0.16, CHALK)
      .text(d.number, -0.5, 0.84, 0.2, INK, { font: "'Barlow Condensed'", weight: '800 italic', squash: 1.2 });
    dust(b, 2.5);
    sticker(b, 'kasi', 1.745, 1.41, 0.045, trim);
    sticker(b, 'murram', 1.755, 1.335, 0.04);
    // a black sill
    b.poly(
      [
        [-1.4, 0],
        [1.4, 0],
        [1.4, 0.6],
        [-1.4, 0.6],
      ],
      '#2B2826',
    );
    b.gap([
      [-0.72, 0.53],
      [-0.75, 1.16],
    ]);
    b.gap([
      [-0.72, 0.55],
      [0.6, 0.55, 0.05],
      [0.63, 1.16],
    ]);
    b.gap([
      [0.63, 1.16],
      [0.62, 1.75],
    ]);
  });
  d.top(b => {
    b.poly(
      [
        [-0.6, -2.3],
        [0.6, -2.3],
        [0.5, -0.8],
        [-0.5, -0.8],
      ],
      d.second,
    );
    b.poly(
      [
        [-0.04, -2.3],
        [0.04, -2.3],
        [0.04, -0.8],
        [-0.04, -0.8],
      ],
      d.main,
    );
    b.gap([
      [-0.72, -0.95],
      [-0.74, -1.95, 0.1],
      [0.74, -1.95, 0.1],
      [0.72, -0.95],
    ]);
  });
  d.front(b => {
    b.poly(
      [
        [-0.62, 1.1],
        [0.62, 1.1],
        [0.6, 1.3],
        [-0.6, 1.3],
      ],
      d.second,
    ).poly(
      [
        [-0.04, 1.1],
        [0.04, 1.1],
        [0.04, 1.3],
        [-0.04, 1.3],
      ],
      d.main,
    );
    b.text('TEMBO', 0, 1.795, 0.055, trim, { squash: 1.3 });
    dust(b, 1.2);
  });
  d.rear(b => {
    b.poly(
      [
        [-1.1, 1.165],
        [1.1, 1.165],
        [1.1, 1.2],
        [-1.1, 1.2],
      ],
      d.second,
    );
    dust(b, 1.2, 1.0);
    b.gap([
      [-0.66, 0.7],
      [-0.66, 1.16],
    ]);
    b.gap([
      [0.66, 0.7],
      [0.66, 1.16],
    ]);
    b.text('TEMBO', 0, 1.682, 0.05, trim, { squash: 1.5 });
    for (const s of [-1, 1])
      b.poly(
        [
          [s * 0.98, 1.1],
          [s * 1.35, 1.1],
          [s * 1.35, 1.8],
          [s * 0.98, 1.8],
        ],
        '#E79A8D',
      ); // the ears are pink inside
    face(b, d);
    plateArt(b, d, { x: 0.13, y: 0.615 });
    for (const s of [-1, 1]) {
      b.poly(
        [
          [s * 0.855 - 0.2, 0],
          [s * 0.855 + 0.2, 0],
          [s * 0.855 + 0.2, 0.53],
          [s * 0.855 - 0.2, 0.53],
        ],
        LOUD,
      );
      b.text('POLE', s * 0.855, 0.3, 0.085, CHALK, { fit: 0.21 });
    }
    // water cans on the roof
    for (const x of [-0.5, 0.24]) {
      b.poly(
        [
          [x - 0.2, 1.9],
          [x + 0.2, 1.9],
          [x + 0.2, 2.33],
          [x - 0.2, 2.33],
        ],
        d.second,
      );
      b.text('MAJI', x, 2.085, 0.085, on2, { font: "'Barlow Condensed'", weight: '700', squash: 1.25, fit: 0.21 });
    }
  });
}

/** On the spare wheel: Tembo looking back at you, kindly. */
function face(b, d) {
  const { x, y, r } = SPARE,
    s = r * 0.8,
    P = (a, c, ...m) => [x + a * s, y + c * s, ...m],
    skin = '#8E97A6',
    dark = '#5F6878';
  b.circle(x, y, s * 1.03, d.second);
  for (const q of [-1, 1]) {
    b.blob(
      [P(q * 0.22, 0.52), P(q * 0.55, 0.72), P(q * 0.86, 0.44), P(q * 0.88, 0.02), P(q * 0.62, -0.42), P(q * 0.4, -0.3), P(q * 0.26, 0.0)],
      skin,
    );
    b.blob([P(q * 0.34, 0.42), P(q * 0.58, 0.56), P(q * 0.76, 0.36), P(q * 0.77, 0.04), P(q * 0.6, -0.27), P(q * 0.42, -0.16)], '#E79A8D');
  }
  b.blob(
    [
      P(0, 0.74),
      P(0.3, 0.62),
      P(0.42, 0.3),
      P(0.34, -0.04),
      P(0.17, -0.24),
      P(0.15, -0.5),
      P(0.28, -0.66),
      P(0.42, -0.6),
      P(0.47, -0.72),
      P(0.3, -0.84),
      P(0.06, -0.76),
      P(-0.09, -0.52),
      P(-0.16, -0.22),
      P(-0.34, -0.04),
      P(-0.42, 0.3),
      P(-0.3, 0.62),
    ],
    skin,
  );
  for (const [c, w] of [
    [-0.16, 0.13],
    [-0.29, 0.11],
    [-0.42, 0.1],
    [-0.55, 0.1],
  ])
    b.line([P(-w + 0.03, c), P(0.02, c - 0.02), P(w + 0.02, c + 0.01)], dark, 0.01);
  for (const q of [-1, 1]) {
    b.strand([P(q * 0.2, -0.1, 0.038), P(q * 0.3, -0.3, 0.034), P(q * 0.46, -0.42, 0.012), P(q * 0.54, -0.4, 0.002)], CHALK);
    b.circle(...P(q * 0.21, 0.24), 0.03, CHALK)
      .circle(...P(q * 0.2, 0.23), 0.019, INK)
      .circle(...P(q * 0.18, 0.255), 0.006, CHALK);
    b.strand([P(q * 0.1, 0.37, 0.004), P(q * 0.21, 0.43, 0.014), P(q * 0.33, 0.35, 0.004)], dark);
  }
}

/** On the door: an elephant at full stretch, holding up its own number like a ball. */
function elephant(b, d, trim, on2) {
  const s = 0.6,
    P = (z, y, ...m) => [-0.12 + z * s, 0.56 + y * s, ...m];
  // brow, trunk reaching under the number, chest running back into the rear arch
  b.blob(
    [
      P(1.75, 0.98),
      P(1.2, 0.99),
      P(0.62, 0.98),
      P(0.36, 0.86),
      P(0.22, 0.62),
      P(0.1, 0.34),
      P(-0.18, 0.1),
      P(-0.62, 0.02),
      P(-0.98, 0.16),
      P(-1.1, 0.42),
      P(-1.04, 0.66),
      P(-0.95, 0.64),
      P(-0.97, 0.42),
      P(-0.86, 0.22),
      P(-0.6, 0.135),
      P(-0.26, 0.23),
      P(-0.02, 0.44),
      P(0.06, 0.3),
      P(0.22, 0.06),
      P(0.42, -0.04),
      P(0.9, -0.06),
      P(1.75, -0.1),
    ],
    d.second,
  );
  b.blob([P(0.62, 0.9), P(0.92, 0.97), P(1.26, 0.84), P(1.32, 0.52), P(1.12, 0.2), P(0.92, 0.06), P(0.78, 0.24), P(0.6, 0.44)], d.main);
  b.blob([P(0.7, 0.82), P(0.94, 0.88), P(1.18, 0.76), P(1.22, 0.52), P(1.06, 0.28), P(0.93, 0.2), P(0.84, 0.34), P(0.7, 0.5)], d.second);
  b.strand([P(0.2, 0.3, 0.04), P(0.02, 0.14, 0.036), P(-0.2, 0.02, 0.02), P(-0.42, 0.0, 0.003)], IVORY);
  b.circle(...P(0.4, 0.66), 0.02, on2);
  b.strand([P(0.3, 0.73, 0.003), P(0.4, 0.765, 0.012), P(0.52, 0.71, 0.003)], on2);
}
