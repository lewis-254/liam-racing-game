// Nganya, the matatu. A race-built minibus and a party: bubble-letter graffiti, a talking LED board, a wall of speakers under the raised tailgate, and a hen on the roof who loves the bass.
import {
  Net,
  LAMP,
  fromSide,
  fromFront,
  poly,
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
  diffuser,
  cabin,
  driver,
  egg,
  sweep,
  sheet,
  fillet,
  light,
} from './toolkit.js';
import { TallAtlas, pane, flanks, apart, moving } from './heavy.js';

export const dims = { length: 4.8, width: 2.04, height: 2.1, wheelbase: 2.88, track: 1.74, z0: -2.4, z1: 2.4 };
const FZ = -1.44,
  RZ = 1.44,
  R = 0.41;
const INK = '#17103A',
  CHALK = '#FFFDF6',
  PINK = '#FF3D8B',
  SUN = '#FFC82E',
  FIRE = '#FF6B1A';
const PARTY = [SUN, PINK, '#35F0C0', '#FF8A2B', '#5AC8FF', '#B8FF4A'];
// the rear board says these in turn; each waits on a part of the paint sheet that the speakers hide
const WORDS = ['NGANYA', 'TWENDE!', 'KARIBU!'],
  SIGN = { y: 1.69, w: 1.24, h: 0.25 },
  stash = i => 1.36 - i * 0.27;
const BOARD = { y: 2.09, z: -1.23, w: 1.24, h: 0.24 };
const BEAT = 2.0; // beats a second, when there is no music to follow
const beats = (s, time) => (s.beat ? s.beat.beat + s.beat.phase : time * BEAT);
const tailZ = y => 2.325 - Math.max(0, y - 1.05) * 0.17;

export function build(k) {
  const hi = k.hi,
    size = hi ? 0.17 : 0.6,
    turn = hi ? 0.3 : 0.75;
  k.dims = { ...dims };
  k.atlas = new TallAtlas(
    { ...dims, length: 5.1, width: 2.1, height: 2.26, z0: -2.45, z1: 2.65 },
    { low: 0.16, scale: { rear: 1.55, front: 0.9, top: 0.55 } },
  );
  k.wheels({
    style: { rim: 'petal', color: '#FFCF5A', metal: 0.45, rough: 0.25, lip: '#f2f4f8', caliper: PINK, lettering: 'KASI', size: 0.73 },
    front: { r: R, w: 0.25, x: 0.87, z: FZ },
    rear: { r: R, w: 0.29, x: 0.875, z: RZ },
  });
  shell(k, size, turn);
  k.tally('shell');
  face(k);
  k.tally('face');
  party(k);
  k.tally('party');
  tail(k);
  k.tally('tail');
  roof(k);
  k.tally('roof');
  sides(k);
  k.tally('sides');
  inside(k);
  k.tally('inside');
  k.underglow('#24F0B4', 1.5);
  k.livery(paintwork);
}

/** One smooth box from bumper to bumper, with a short friendly nose. */
function shell(k, size, turn) {
  const net = new Net({
    lines: ['sill', 'waist', 'belt', 'cowl', 'cant', 'roof', 'centre'],
    wrap: 'both',
    crease: { belt: 0.35, cant: 0.2 },
    warp: flares([
      { z: FZ, y: R, r: 0.46, w: 0.17, to: 1.01, out: 0.004, lip: 0.03, min: 0.6 },
      { z: RZ, y: R, r: 0.46, w: 0.22, to: 1.035, out: 0.004, lip: 0.03, min: 0.6 },
    ]),
    rows: [
      [0, [0, 0.3, -2.3], [0, 0.62, -2.375], [0, 1.0, -2.3], [0, 1.1, -2.12], [0, 1.8, -1.56], [0, 1.97, -1.34], [0, 2.0, -1.15]],
      [0, [0.66, 0.3, -2.24], [0.7, 0.62, -2.3], [0.68, 1.0, -2.22], [0.66, 1.1, -2.05], [0.58, 1.8, -1.5], [0.42, 1.965, -1.3], [0, 2.01, -1.08]],
      [
        0,
        [0.89, 0.28, -2.02],
        [0.95, 0.62, -2.04],
        [0.945, 1.02, -1.96],
        [0.92, 1.13, -1.8],
        [0.83, 1.79, -1.32],
        [0.58, 1.965, -1.14],
        [0, 2.02, -0.92],
      ],
      [
        0,
        [0.91, 0.26, -1.44],
        [0.97, 0.62, -1.44],
        [0.965, 1.04, -1.42],
        [0.945, 1.15, -1.32],
        [0.875, 1.79, -1.0],
        [0.62, 1.97, -0.9],
        [0, 2.03, -0.7],
      ],
      [
        0,
        [0.91, 0.26, -0.45],
        [0.97, 0.62, -0.45],
        [0.965, 1.05, -0.45],
        [0.95, 1.16, -0.45],
        [0.885, 1.79, -0.4],
        [0.64, 1.97, -0.38],
        [0, 2.03, -0.35],
      ],
      [0, [0.91, 0.26, 0.6], [0.97, 0.62, 0.6], [0.965, 1.05, 0.6], [0.95, 1.16, 0.6], [0.885, 1.79, 0.6], [0.64, 1.97, 0.6], [0, 2.03, 0.6]],
      [
        0,
        [0.91, 0.27, 1.44],
        [0.97, 0.62, 1.44],
        [0.965, 1.05, 1.44],
        [0.95, 1.16, 1.44],
        [0.885, 1.79, 1.44],
        [0.64, 1.965, 1.44],
        [0, 2.025, 1.44],
      ],
      [0, [0.89, 0.33, 2.12], [0.95, 0.62, 2.12], [0.945, 1.05, 2.11], [0.93, 1.16, 2.1], [0.865, 1.78, 2.0], [0.63, 1.95, 1.97], [0, 2.01, 1.95]],
      [
        0,
        [0.78, 0.37, 2.29],
        [0.835, 0.62, 2.315],
        [0.83, 1.05, 2.305],
        [0.815, 1.16, 2.29],
        [0.765, 1.77, 2.185],
        [0.56, 1.93, 2.13],
        [0, 1.985, 2.1],
      ],
      [0, [0, 0.38, 2.3], [0, 0.62, 2.325], [0, 1.05, 2.325], [0, 1.16, 2.31], [0, 1.77, 2.2], [0, 1.93, 2.145], [0, 1.98, 2.12]],
    ],
  });
  let skin = arches(k, net.skin({ size, turn }), {
    gap: 0.045,
    lift: 0.01,
    flare: 0.07,
    min: 0.6,
    inner: 0.6,
    front: { fine: 0.12 },
    rear: { fine: 0.12 },
  });
  k.tally('shell: arches');
  // glass: windscreen, driver's door, and a long shop window for the passengers
  skin = pane(
    k,
    skin,
    fromFront(
      poly([
        [-0.1, 1.16],
        [0.6, 1.155, 0.06],
        [0.845, 1.185, 0.05],
        [0.765, 1.7, 0.09],
        [0.58, 1.755, 0.1],
        [-0.1, 1.765],
      ]),
      -1.1,
    ),
  );
  skin = pane(
    k,
    skin,
    fromSide(
      poly([
        [-1.26, 1.2, 0.07],
        [-0.42, 1.2, 0.05],
        [-0.42, 1.71, 0.06],
        [-0.93, 1.71, 0.08],
      ]),
    ),
  );
  skin = pane(
    k,
    skin,
    fromSide(
      poly([
        [-0.27, 1.2, 0.05],
        [0.8, 1.2, 0.05],
        [0.8, 1.71, 0.06],
        [-0.27, 1.71, 0.06],
      ]),
    ),
  );
  k.tally('shell: windows');
  // the tail opening: one dark stage for the speakers and the board
  const stage = poly([
    [-0.1, 0.63],
    [0.615, 0.63, 0.05],
    [0.6, 1.45, 0.05],
    [0.655, 1.52, 0.04],
    [0.64, 1.865, 0.05],
    [-0.1, 1.875],
  ]);
  skin = recess(k, skin, (x, y, z) => Math.max(stage(x, y), 1.6 - z), { depth: 0.1, floor: 'black', size: 0.1, view: 'rear' }).skin;
  // grille: a wide smile (k.smooth is the nose before the hole, so trims can find its surface)
  k.smooth = skin;
  skin = recess(
    k,
    skin,
    fromFront(
      poly([
        [-0.1, 0.5],
        [0.42, 0.5, 0.05],
        [0.6, 0.7, 0.06],
        [0.52, 0.735, 0.04],
        [0.38, 0.6, 0.1],
        [-0.1, 0.585],
      ]),
      -1.7,
    ),
    { dir: [0, 0, 1], depth: 0.06, floor: 'mesh', size: 0.1 },
  ).skin;
  flanks(k, skin, { reach: 2.04, nose: 1.02, tail: 1.9 });
  if (k.hi)
    k.mat('cabin', { color: '#3a2348' }).skin(
      net
        .skin({ size: 0.8, turn: 0.8 })
        .filter((x, y, z) => y > 1.76 && z < 1.9)
        .offset(-0.03)
        .flip(),
    );
  k.body = skin;
  k.net = net;
}

/** Nose: four round lamps, chrome, a deep black lip and the front board on the brow. */
function face(k) {
  const hi = k.hi;
  for (const [x, y, r] of [
    [0.675, 0.84, 0.086],
    [0.485, 0.86, 0.07],
  ])
    k.pair(() => roundLamp(k, { at: k.body.front(x, y), lean: 0.8, z: -0.016, r, kind: 'head', ry: 0, bezel: 'chrome' }));
  for (const s of [-1, 1]) k.lampAt('head', s * 0.62, 0.84, -2.33);
  k.mat('chrome').skin(
    sweep(
      k.net.along('sill', { v: [0, 2.35], n: hi ? 18 : 6 }),
      [
        [-0.02, 0.03],
        [0.045, 0.035],
        [0.062, 0.075],
        [0.045, 0.115],
        [-0.01, 0.13],
      ],
      { taper: [0, 0.15] },
    ),
  );
  k.mat('black').skin(
    sweep(
      k.net.along('sill', { v: [0, 2.45], n: hi ? 16 : 6 }),
      [
        [-0.1, -0.12],
        [0.075, -0.11],
        [0.085, -0.09],
        [0.03, -0.02],
        [-0.02, 0.03],
      ],
      { taper: [0, 0.2] },
    ),
  );
  if (hi) {
    // a chrome lip round the smile
    const lip = [
      [0, 0.588],
      [0.2, 0.59],
      [0.38, 0.606],
      [0.45, 0.665],
      [0.52, 0.738],
      [0.6, 0.705],
      [0.53, 0.6],
      [0.42, 0.502],
      [0.2, 0.494],
      [0, 0.494],
    ].map(([x, y]) => {
      const p = k.smooth.front(x + 0.002, y) || [x, y, -2.3];
      return [x, y, p[2] - 0.006];
    });
    k.mat('chrome').pair(() => k.tube(lip, 0.011, { sides: 5, seg: 26 }));
  }
  board(k, BOARD, -1);
  if (hi) {
    wiper(
      k,
      [2.1, 1.5, 0.9, 0.4].map((v, i) => k.net.point(3.1 + i * 0.06, v)),
    );
    k.mat('second').pair(() => k.box(0.02, 0.1, 0.05, { x: 0.3, y: 0.245, z: -2.36, bevel: 0.005 }));
  }
}

/** An LED board in a chrome frame. dir 1 faces the rear, -1 the front. The words are paint that glows. */
function board(k, { y, z, w, h }, dir) {
  const hi = k.hi;
  k.group({ y, z, ry: dir > 0 ? 0 : Math.PI }, () => {
    k.mat(dir > 0 ? 'chrome' : 'second').box(w + 0.09, h + 0.07, 0.14, { z: -0.075, base: false, bevel: hi ? 0.03 : 0 });
    k.mat('gloss').box(w + 0.035, h + 0.02, 0.01, { z: -0.001, base: false });
  });
  const f = z + dir * 0.006,
    x = (dir * w) / 2;
  k.mat('paint', { view: dir > 0 ? 'rear' : 'front', lamp: LAMP.led, coat: 0, rough: 0.6 }).quad(
    [-x, y - h / 2, f],
    [x, y - h / 2, f],
    [x, y + h / 2, f],
    [-x, y + h / 2, f],
  );
}

/** The sound system. Two big cones that jump with the beat, two small ones, a horn, and bulbs all round the opening. */
function party(k) {
  const hi = k.hi,
    z = 2.255,
    turned = (pts, seg, o) => k.lathe(pts, { seg: hi ? seg : 9, rx: Math.PI / 2, ...o });
  k.mat('cloth', { color: '#1c1526', inside: 0, dirt: 0.25 }).box(1.17, 0.84, 0.05, { y: 1.045, z: z - 0.045, base: false });
  const cones = (q, glow) => {
    for (const s of [-1, 1])
      q.lathe(
        glow
          ? [
              [0.115, 0.012],
              [0.1, 0.034],
              [0, 0.052],
            ]
          : [
              [0.196, 0.01],
              [0.165, 0.024],
              [0.118, -0.022],
              [0.106, 0.012],
            ],
        { seg: hi ? 22 : 9, rx: Math.PI / 2, x: s * 0.295 },
      );
  };
  for (const [i, s] of [
    [0, -1],
    [1, 1],
  ]) {
    k.group({ x: s * 0.295, y: 0.905, z }, () => {
      k.mat('chrome');
      turned(
        [
          [0.258, -0.02],
          [0.256, 0.012],
          [0.24, 0.026],
          [0.226, 0.016],
        ],
        24,
      );
      k.mat('plain', { color: i ? '#28E8FF' : PINK, lamp: LAMP.led, coat: 0 });
      turned(
        [
          [0.226, 0.016],
          [0.212, 0.022],
          [0.197, 0.012],
        ],
        24,
      );
    });
    k.group({ x: s * 0.43, y: 1.31, z: z + 0.002 }, () => {
      k.mat('chrome');
      turned(
        [
          [0.112, -0.02],
          [0.11, 0.012],
          [0.098, 0.02],
        ],
        16,
      );
      k.mat('plain', { color: i ? PINK : '#28E8FF', lamp: LAMP.led, coat: 0 });
      turned(
        [
          [0.098, 0.02],
          [0.088, 0.012],
        ],
        16,
      );
      k.mat('black');
      turned(
        [
          [0.088, 0.012],
          [0.045, -0.012],
          [0.038, 0.01],
          [0, 0.02],
        ],
        14,
      );
    });
  }
  // tweeter horn in the middle
  k.mat('gold', { color: '#F4C24A', rough: 0.2 }).slab(
    fillet(
      [
        [-0.2, 1.235],
        [0.2, 1.235],
        [0.2, 1.385],
        [-0.2, 1.385],
      ],
      0.03,
      hi ? 0.5 : 2,
    ),
    0.02,
    { z: z - 0.015, bevel: hi ? 0.008 : 0 },
  );
  k.mat('dark').slab(
    fillet(
      [
        [-0.17, 1.258],
        [0.17, 1.258],
        [0.17, 1.362],
        [-0.17, 1.362],
      ],
      0.02,
      1,
    ),
    0.002,
    { z: z + 0.014 },
  );
  k.mat('gold', { color: '#F4C24A', rough: 0.2 });
  if (hi) for (let i = -2; i <= 2; i++) k.box(0.01, 0.1, 0.012, { x: i * 0.058, y: 1.26, z: z + 0.016 });
  const draw = q => {
    q.mat('rubber', { color: '#2a2433', rough: 0.6 });
    cones(q, false);
    q.mat('gloss', { color: SUN });
    cones(q, true);
  };
  if (hi)
    moving(k, apart(k, draw), (m, s, time) => {
      const t = beats(s, time) % 1;
      m.position.set(0, 0.905, z + 0.03 * Math.exp(-t * 5) * (1 + s.boost * 0.6));
    });
  else k.group({ y: 0.905, z }, () => draw(k));
  // the board, and what it has to say
  board(k, { ...SIGN, z: tailZ(SIGN.y) - 0.055 }, 1);
  if (hi) {
    const words = WORDS.map((_, i) => {
      const y = stash(i),
        x = SIGN.w / 2,
        h = SIGN.h / 2;
      return apart(k, q =>
        q.mat('paint', { view: 'rear', lamp: LAMP.led, coat: 0, rough: 0.6 }).quad([-x, y - h, 0], [x, y - h, 0], [x, y + h, 0], [-x, y + h, 0]),
      );
    });
    moving(k, words[0], (m, s, time) => {
      const i = Math.floor(time / 1.8) % WORDS.length;
      m.geometry = words[i];
      m.position.set(0, SIGN.y - stash(i), tailZ(SIGN.y) - 0.044);
    });
  }
  // fairground bulbs round the stage
  const bulbs = [];
  for (let i = 0; i < 6; i++) bulbs.push([0.645, 0.68 + i * 0.145]);
  for (let i = 0; i < 5; i++) bulbs.push([0.08 + i * 0.125, 0.6]);
  if (hi)
    k.pair(s =>
      bulbs.forEach(([x, y], i) =>
        k
          .mat('plain', { color: PARTY[(i + (s > 0 ? 0 : 2)) % 6], lamp: LAMP.led, coat: 0.5, shade: false })
          .ball(0.019, { ico: 0, x, y, z: tailZ(y) + 0.012 }),
      ),
    );
}

/** Lamps, raised tailgate, chrome, exhausts. */
function tail(k) {
  const hi = k.hi;
  // four lamps a side on a black strip
  k.pair(() => {
    for (const [i, y] of [0.66, 0.815, 0.97, 1.125].entries()) {
      const p = k.body.rear(0.765, y);
      if (p) roundLamp(k, { at: p, lean: 0.55, z: 0.01, r: 0.064, kind: i === 0 ? 'amber' : 'tail', bezel: 'chrome' });
    }
  });
  for (const s of [-1, 1]) k.lampAt('tail', s * 0.77, 0.97, 2.35);
  // the tailgate stands open over the road and makes a fine spoiler
  const hinge = { y: 1.975, z: 2.1, rx: -0.3 };
  k.group(hinge, () => {
    k.mat('paint', { view: 'top' }).box(1.46, 0.036, 0.4, { y: 0.02, z: 0.2, base: false, bevel: hi ? 0.012 : 0 });
    k.mat('white', { color: SUN }).box(1.47, 0.05, 0.026, { y: 0.022, z: 0.405, base: false, bevel: hi ? 0.008 : 0 });
    k.mat('second').pair(() =>
      k.slab(
        fillet(
          [
            [-0.02, -0.05],
            [0.36, -0.07],
            [0.45, 0.13],
            [0.3, 0.15],
            [0.02, 0.06],
          ],
          0.03,
          hi ? 0.5 : 2,
        ),
        0.022,
        { x: 0.735, ry: -Math.PI / 2, bevel: hi ? 0.005 : 0 },
      ),
    );
    k.mat('plain', { color: PINK, lamp: LAMP.led, coat: 0 }).box(1.2, 0.014, 0.022, { y: -0.006, z: 0.3, base: false });
    stripLamp(
      k,
      [
        [-0.55, 0.008],
        [0.55, 0.008],
        [0.55, 0.036],
        [-0.55, 0.036],
      ],
      { z: 0.412, kind: 'tail', lamp: LAMP.brake, depth: 0.01 },
    );
  });
  if (hi)
    k.mat('steel', { color: '#d7dae0' }).pair(() =>
      k.tube(
        [
          [0.69, 1.62, 2.2],
          [0.7, 2.03, 2.36],
        ],
        0.012,
        { sides: 5, seg: 1 },
      ),
    );
  // chrome bumper, plate, big pipes
  k.mat('chrome').skin(
    sweep(
      k.net.along('sill', { v: [6.75, 9], n: hi ? 18 : 6 }),
      [
        [-0.02, -0.015],
        [0.045, -0.008],
        [0.07, 0.045],
        [0.045, 0.098],
        [-0.01, 0.105],
      ],
      { taper: [0.15, 0] },
    ),
  );
  plate(k, { y: 0.418, z: 2.386, w: 0.46, h: 0.112, deep: 0.05 });
  diffuser(k, { z0: 1.9, y0: 0.175, z1: 2.34, y1: 0.315, w: 0.74, blades: [], depth: 0.03 });
  for (const s of [-1, 1]) pipe(k, { x: s * 0.33, y: 0.285, z: 2.4, r: 0.066, len: 0.26, mat: 'chrome' });
}

/** Up top: chrome air horns, rails, a beacon, and the hen. */
function roof(k) {
  const hi = k.hi,
    sides = hi ? 5 : 3;
  k.mat('chrome').pair(() => {
    k.tube(
      [
        [0.6, 1.97, -0.62],
        [0.62, 2.045, -0.56],
        [0.62, 2.05, 1.7],
        [0.6, 1.96, 1.78],
      ],
      0.016,
      { straight: true, sides, seg: 3 },
    );
    if (hi)
      for (const z of [0.2, 0.95])
        k.tube(
          [
            [0.62, 2.05, z],
            [0.61, 1.96, z],
          ],
          0.012,
          { sides, seg: 1 },
        );
  });
  if (hi)
    for (const [x, l] of [
      [-0.34, 0.52],
      [-0.2, 0.4],
    ]) {
      k.mat('chrome').lathe(
        [
          [0.018, -l],
          [0.02, -0.18],
          [0.036, -0.06],
          [0.075, 0.0],
          [0.066, 0.0],
          [0.03, -0.05],
        ],
        { x, y: 2.1, z: -0.98, rx: -Math.PI / 2, seg: 12 },
      );
      k.box(0.03, 0.09, 0.03, { x, y: 2.01, z: -0.78 });
    }
  // her basket and her cushion
  k.mat('white', { color: '#C98B45', rough: 0.85, coat: 0 }).cyl(0.235, 0.19, 0.13, { x: 0.0, y: 2.02, z: 1.28, seg: hi ? 14 : 7, open: true });
  k.mat('cloth', { color: PINK, inside: 0 }).cyl(0.215, 0.2, 0.06, { y: 2.05, z: 1.28, seg: hi ? 14 : 7 });
  if (hi) {
    k.mat('white', { color: '#E3A95E', rough: 0.85, coat: 0 }).torus(0.235, 0.018, { y: 2.15, z: 1.28, rx: Math.PI / 2, sides: 5, seg: 16 });
  }
  if (hi)
    moving(
      k,
      apart(k, q => hen(q)),
      (m, s, time) => {
        const t = beats(s, time) % 1,
          bob = Math.exp(-t * 4);
        m.scale.setScalar(1.2);
        m.position.set(0, 2.1 + bob * 0.022, 1.28);
        m.rotation.set(0.06 - bob * 0.14, Math.sin(beats(s, time) * Math.PI) * 0.28, 0);
      },
    );
  else k.group({ y: 2.1, z: 1.28, s: 1.2 }, () => hen(k));
}

/** Kuku, in headphones, looking back at whoever is behind. */
function hen(k) {
  const hi = k.hi,
    ball = (r, x, y, z, s, seg = 12) => k.ball(r, { x, y, z, s, seg: hi ? seg : 6, rows: hi ? Math.round(seg * 0.6) : 4 });
  k.mat('white', { color: '#FFF8EC', rough: 0.8, coat: 0.1 });
  ball(0.15, 0, 0.115, -0.01, [0.95, 0.92, 1.15], 14);
  k.tube(
    [
      [0, 0.17, 0.06],
      [0, 0.27, 0.1],
      [0, 0.33, 0.1],
    ],
    [0.09, 0.058],
    { sides: hi ? 9 : 5, seg: hi ? 4 : 2 },
  );
  ball(0.066, 0, 0.355, 0.105);
  k.mat('white', { color: '#F1DFC4', rough: 0.8, coat: 0.1 });
  for (const s of [-1, 1]) ball(0.095, s * 0.125, 0.125, -0.02, [0.35, 0.75, 1.1], 9);
  for (const a of [-0.35, 0, 0.35]) k.group({ y: 0.16, z: -0.14, rx: -0.55, rz: a }, () => ball(0.07, 0, 0.09, 0, [0.42, 1.3, 0.3], 8));
  k.mat('white', { color: '#E5241C', rough: 0.5 });
  for (const [y, z, r] of [
    [0.418, 0.135, 0.024],
    [0.434, 0.105, 0.028],
    [0.424, 0.072, 0.024],
  ])
    ball(r, 0, y, z, [0.5, 1.1, 1], 7);
  ball(0.022, 0, 0.3, 0.16, [0.7, 1.3, 0.7], 7);
  k.mat('white', { color: '#FF9D1E' }).cone(0.02, 0.055, { y: 0.35, z: 0.16, rx: Math.PI / 2, seg: hi ? 7 : 4 });
  k.mat('gloss', { color: '#120c18' });
  for (const s of [-1, 1]) ball(0.0125, s * 0.04, 0.374, 0.153, 1, 7);
  k.mat('white', { color: PINK, rough: 0.3 }).pair(() => k.cyl(0.04, 0.04, 0.03, { x: 0.058, y: 0.355, z: 0.1, rz: -Math.PI / 2, seg: hi ? 12 : 6 }));
  if (hi) k.torus(0.074, 0.009, { y: 0.362, z: 0.1, arc: Math.PI, sides: 5, seg: 12 });
}

/** Bus mirrors, glowing skirts, door furniture. */
function sides(k) {
  const hi = k.hi;
  k.pair(() => {
    k.mat('chrome', { shade: false }).tube(
      [
        [0.93, 1.26, -1.55],
        [1.09, 1.34, -1.72],
        [1.1, 1.56, -1.7],
        [0.86, 1.66, -1.4],
      ],
      0.013,
      { sides: hi ? 5 : 3, seg: hi ? 8 : 3 },
    );
    k.group({ x: 1.1, y: 1.46, z: -1.69, ry: -0.15 }, () => {
      k.mat('second').box(0.15, 0.27, 0.06, { base: false, bevel: hi ? 0.02 : 0 });
      k.mat('chrome', { rough: 0.05, color: '#a9c3d4' }).box(0.12, 0.23, 0.004, { z: 0.031, base: false });
    });
    // skirt with a tube of light under it
    k.mat('black').box(0.06, 0.11, 1.8, { x: 0.925, y: 0.185, z: 0, bevel: hi ? 0.014 : 0 });
    k.mat('plain', { color: '#35F0C0', lamp: LAMP.led, coat: 0 }).box(0.014, 0.022, 1.7, { x: 0.96, y: 0.225, z: 0 });
  });
  if (!hi) return;
  k.mat('chrome').pair(() => {
    k.box(0.022, 0.03, 0.15, { x: 0.968, y: 1.085, z: -0.52, bevel: 0.008 });
    k.box(0.022, 0.03, 0.15, { x: 0.968, y: 1.085, z: 0.62, bevel: 0.008 });
  });
}

/** Driver, egg, three rows of loud seats and a strip of light down the ceiling. */
function inside(k) {
  cabin(k, {
    floor: 0.36,
    seatY: 0.68,
    seatZ: -0.66,
    dashZ: -1.36,
    dashY: 1.1,
    dashW: 1.62,
    back: 2.05,
    half: 0.86,
    belt: 1.12,
    hoop: { z: -0.28, y: 1.9, w: 0.7, foot: 0.8 },
    bar: false,
    seatColor: '#4a2a78',
  });
  driver(k, { x: 0.4, y: 1.08, z: -0.74, wheel: [0.4, 1.15, -1.13], helmet: SUN, stripe: PINK, stripe2: INK });
  egg(k, { x: -0.4, y: 1.26, z: -0.72, s: 1.05 });
  k.mat('dark').skin(
    sheet(
      [
        [
          [0, 0.28, -2.2],
          [0.6, 0.28, -2.2],
        ],
        [
          [0, 0.2, -1.7],
          [0.6, 0.2, -1.7],
        ],
        [
          [0, 0.2, 1.9],
          [0.7, 0.2, 1.9],
        ],
      ],
      { flip: true },
    ),
  );
  if (!k.hi) return;
  for (const [i, z] of [0.1, 0.72, 1.34].entries())
    for (const s of [-1, 1])
      k.mat('cloth', { color: [PINK, '#1FB99A', FIRE][i] })
        .box(0.7, 0.62, 0.12, { x: s * 0.42, y: 0.9, z, rx: 0.12, bevel: 0.04 })
        .box(0.26, 0.16, 0.09, { x: s * 0.42, y: 1.5, z: z + 0.08, bevel: 0.03 });
  k.mat('plain', { color: '#C86BFF', lamp: LAMP.on, coat: 0 }).pair(() => k.box(0.03, 0.02, 2.2, { x: 0.55, y: 1.86, z: 0.4 }));
}

// ── Paint ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Bubble letters as centre lines in a box one unit high. */
const GLYPH = {
  N: [
    0.74,
    [
      [0, 0],
      [0.02, 1],
      [0.7, 0.02],
      [0.74, 1],
    ],
  ],
  G: [
    0.76,
    [
      [0.72, 0.8],
      [0.52, 0.99],
      [0.2, 0.95],
      [0, 0.68],
      [0, 0.32],
      [0.2, 0.04],
      [0.54, 0],
      [0.76, 0.2],
      [0.76, 0.46],
      [0.44, 0.46],
    ],
  ],
  A: [
    0.76,
    [
      [0, 0],
      [0.38, 1],
      [0.76, 0],
    ],
    [
      [0.17, 0.32],
      [0.6, 0.32],
    ],
  ],
  Y: [
    0.76,
    [
      [0, 1],
      [0.38, 0.48],
      [0.36, 0],
    ],
    [
      [0.76, 1],
      [0.38, 0.48],
    ],
  ],
};
/** A word sprayed in bubble letters: shadow, outline, fill, a lighter top and a shine. */
function tag(b, word, a, y, h, { fill = [SUN, FIRE], fat = 0.3, wave = 0.06, squeeze = 1, edge = CHALK, step = 0.34 } = {}) {
  const flow = b.view === 'right' ? -1 : 1,
    letters = [];
  let x = 0;
  [...word].forEach((c, i) => {
    const [w, ...strokes] = GLYPH[c];
    letters.push([x, i, strokes]);
    x += (w + step) * squeeze;
  });
  const mid = (x - step * squeeze) / 2;
  const pass = (color, width, dx = 0, dy = 0) =>
    letters.forEach(([x0, i, strokes]) => {
      const rot = (i % 2 ? 1 : -1) * 0.07,
        lift = Math.sin(i * 1.9 + 0.4) * wave,
        ink = Array.isArray(color) ? color[i % color.length] : color;
      for (const s of strokes)
        b.line(
          s.map(([u, v]) => {
            const p = (u - 0.38) * squeeze,
              q = v - 0.5;
            return [
              a + flow * (x0 - mid + 0.38 * squeeze + p * Math.cos(rot) - q * Math.sin(rot)) * h + flow * dx,
              y + (q * Math.cos(rot) + p * Math.sin(rot) + lift) * h + dy,
            ];
          }),
          ink,
          width * h,
          { cap: 'round' },
        );
    });
  for (let i = 5; i >= 1; i--) pass(INK, fat + 0.15, 0.011 * i, -0.011 * i);
  pass(edge, fat + 0.2);
  pass(INK, fat + 0.11);
  pass(fill[1], fat);
  pass(fill[0], fat * 0.62, 0, h * 0.055);
  pass(CHALK, fat * 0.13, -h * 0.055, h * 0.11);
}
const star = (b, a, y, r, color, points = 5, inner = 0.45, rot = 0) =>
  b.poly(
    Array.from({ length: points * 2 }, (_, i) => {
      const t = (Math.PI * i) / points + rot,
        q = i % 2 ? r * inner : r;
      return [a + Math.sin(t) * q, y + Math.cos(t) * q];
    }),
    color,
  );
/** Sun rays from r0 to r1. arc and rot: how far round, and where they start; w: how much of the gap a ray fills. */
const rays = (b, a, y, r0, r1, n, color, { arc = Math.PI * 2, rot = 0, w = 0.9, alpha = 1 } = {}) => {
  const half = (arc / 4 / n) * w,
    at = (t, r) => [a + Math.sin(t) * r, y + Math.cos(t) * r];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * arc + rot;
    b.poly([at(t - half, r0), at(t - half, r1), at(t + half, r1), at(t + half, r0)], color, { alpha });
  }
};
/** Splash of paint with drops round it. seed picks the shape, sx stretches it. */
const splat = (b, a, y, r, color, seed = 1, { sx = 1 } = {}) => {
  const f = i => 0.5 + 0.5 * Math.sin(i * 12.9898 * seed + seed * 4.1),
    n = 13,
    at = (t, q) => [a + Math.cos(t) * q * sx, y + Math.sin(t) * q];
  b.blob(
    Array.from({ length: n * 2 }, (_, i) => at((i / n) * Math.PI, r * (i % 2 ? 0.62 + 0.1 * f(i) : 0.85 + 0.38 * f(i)))),
    color,
  );
  for (let i = 0; i < 7; i++) b.circle(...at(f(i + 3) * 6.28, r * (1.18 + 0.3 * f(i + 9))), r * (0.03 + 0.05 * f(i + 5)), color);
};

/** 5 x 7 letters for the LED boards, one number per row. */
const DOTS = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  G: [14, 17, 16, 23, 17, 17, 14],
  I: [14, 4, 4, 4, 4, 4, 14],
  K: [17, 18, 20, 24, 20, 18, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  R: [30, 17, 17, 30, 20, 18, 17],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  W: [17, 17, 17, 21, 21, 27, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  '!': [4, 4, 4, 4, 4, 0, 4],
};
function leds(b, word, y, { w, h }, side = 1) {
  const p = 0.0285,
    x0 = (-(word.length * 6 - 1) * p) / 2 + p / 2;
  b.poly(
    [
      [-w / 2 - 0.02, y - h / 2 - 0.01],
      [w / 2 + 0.02, y - h / 2 - 0.01],
      [w / 2 + 0.02, y + h / 2 + 0.01],
      [-w / 2 - 0.02, y + h / 2 + 0.01],
    ],
    '#07060B',
  );
  [...word].forEach((c, i) =>
    DOTS[c].forEach((row, j) => {
      for (let q = 0; q < 5; q++) if ((row >> (4 - q)) & 1) b.circle(side * (x0 + (i * 6 + q) * p), y + (3 - j) * p, p * 0.47, PARTY[i % 6]);
    }),
  );
}

function paintwork(d) {
  const pale = light(d.main),
    trim = pale ? INK : CHALK;
  d.side(b => {
    // lower body: a wave of the second colour with pink and sun breaking over it, all rolling back from the front wheel
    b.blob(
      [
        [-2.6, 0.1, 0],
        [-2.6, 0.5, 0],
        [-1.9, 0.52],
        [-1.35, 1.02],
        [-0.7, 0.62],
        [0.0, 0.5],
        [0.8, 0.62],
        [1.5, 1.12],
        [2.0, 1.3],
        [2.7, 1.42, 0],
        [2.7, 0.1, 0],
      ],
      d.second,
    );
    b.blob(
      [
        [-2.6, 0.1, 0],
        [-2.6, 0.36, 0],
        [-1.9, 0.38],
        [-1.35, 0.92],
        [-0.7, 0.48],
        [0.0, 0.36],
        [0.8, 0.48],
        [1.5, 1.0],
        [2.0, 1.12],
        [2.7, 1.2, 0],
        [2.7, 0.1, 0],
      ],
      PINK,
    );
    b.blob(
      [
        [-2.6, 0.1, 0],
        [-2.6, 0.24, 0],
        [-1.35, 0.84],
        [-0.7, 0.36],
        [0.0, 0.25],
        [0.8, 0.36],
        [1.5, 0.9],
        [2.0, 0.95],
        [2.7, 0.98, 0],
        [2.7, 0.1, 0],
      ],
      SUN,
    );
    splat(b, -0.72, 0.8, 0.3, d.second, 2.3);
    splat(b, 0.78, 0.74, 0.32, PINK, 1.7);
    splat(b, 0.05, 0.78, 0.3, trim, 3.1, { sx: 1.3 });
    tag(b, 'NGANYA', 0, 0.745, 0.43, { squeeze: 0.7, fat: 0.27, step: 0.4 });
    // the rear quarter has no glass: a sunbird over the city
    b.poly(
      [
        [0.9, 1.17, 0.05],
        [2.6, 1.17],
        [2.6, 1.8],
        [0.9, 1.75, 0.05],
      ],
      INK,
    );
    rays(b, 1.52, 1.24, 0.22, 1.3, 9, d.main, { rot: -1.44, arc: 3.2, alpha: 0.75 });
    b.poly(
      [
        [0.8, 1.76],
        [2.7, 1.8],
        [2.7, 2.2],
        [0.8, 2.2],
      ],
      d.main,
    );
    b.circle(1.52, 1.24, 0.21, SUN);
    b.circle(1.52, 1.24, 0.165, FIRE);
    [
      [0.92, 0.16, 0.1],
      [1.03, 0.11, 0.2],
      [1.15, 0.1, 0.14],
      [1.72, 0.12, 0.24],
      [1.85, 0.1, 0.15],
      [1.96, 0.12, 0.2],
      [2.09, 0.1, 0.12],
    ].forEach(([z, w, h]) =>
      b.poly(
        [
          [z, 1.17],
          [z + w, 1.17],
          [z + w, 1.17 + h],
          [z, 1.17 + h],
        ],
        d.second,
      ),
    );
    sunbird(b, 1.52, 1.5, 0.3, d);
    b.line(
      [
        [0.9, 1.17],
        [2.6, 1.17],
      ],
      trim,
      0.018,
    );
    // small print and stars
    star(b, -1.2, 1.1, 0.055, SUN);
    star(b, 1.12, 1.085, 0.045, CHALK);
    star(b, -1.98, 0.92, 0.05, d.second);
    star(b, -2.1, 0.72, 0.035, SUN);
    sticker(b, 'kasi', -0.86, 1.12, 0.045, trim);
    sticker(b, 'murram', -0.17, 1.122, 0.036);
    b.gap([
      [-1.34, 1.14],
      [-1.02, 1.76],
      [-0.36, 1.76],
      [-0.36, 0.27],
    ]);
    b.gap([
      [-0.34, 0.27],
      [-0.34, 1.76],
      [0.84, 1.76],
      [0.84, 0.27],
    ]);
  });
  d.top(b => {
    // seen all race long: sun rays, a big number, checks on the tailgate
    rays(b, 0, 1.28, 0.3, 4.6, 18, d.second, { w: 0.55 });
    b.circle(0, 1.28, 0.46, SUN).circle(0, 1.28, 0.37, PINK);
    b.circle(0, 0.2, 0.37, INK).circle(0, 0.2, 0.33, CHALK).text(d.number, 0, 0.2, 0.36, INK);
    b.text('SAFARI NJEMA', 0, -0.4, 0.13, trim, { font: "'Danfo'", fit: 1.05 });
    b.poly(
      [
        [-1.2, 2.02],
        [1.2, 2.02],
        [1.2, 2.8],
        [-1.2, 2.8],
      ],
      INK,
    );
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 4; j++)
        if ((i + j) % 2)
          b.poly(
            [
              [-0.75 + i * 0.125, 2.1 + j * 0.115],
              [-0.625 + i * 0.125, 2.1 + j * 0.115],
              [-0.625 + i * 0.125, 2.215 + j * 0.115],
              [-0.75 + i * 0.125, 2.215 + j * 0.115],
            ],
            j < 2 ? SUN : PINK,
          );
  });
  d.front(b => {
    rays(b, 0, 0.66, 0.1, 1.8, 18, d.second, { w: 0.5 });
    b.poly(
      [
        [-1.1, 0.1],
        [1.1, 0.1],
        [1.1, 0.47],
        [-1.1, 0.47],
      ],
      PINK,
    );
    // a mask round the eyes
    b.poly(
      [
        [-0.86, 0.74, 0.06],
        [-0.4, 0.775, 0.04],
        [-0.4, 0.945, 0.04],
        [-0.86, 0.945, 0.08],
      ],
      INK,
    ).poly(
      [
        [0.86, 0.74, 0.06],
        [0.4, 0.775, 0.04],
        [0.4, 0.945, 0.04],
        [0.86, 0.945, 0.08],
      ],
      INK,
    );
    b.circle(0, 0.835, 0.115, INK).circle(0, 0.835, 0.102, CHALK).text(d.number, 0, 0.835, 0.115, INK);
    b.text('NGANYA', 0, 1.835, 0.085, trim, { font: "'Danfo'", fit: 0.9 });
    leds(b, 'TWENDE!', BOARD.y, BOARD, -1);
  });
  d.rear(b => {
    rays(b, 0, 1.05, 0.3, 1.9, 22, d.second, { w: 0.55 });
    for (const s of [-1, 1]) {
      for (const [y, c] of [
        [1.36, d.second],
        [1.2, PINK],
        [0.97, SUN],
      ])
        b.poly(
          [
            [s * 0.885, 0.1],
            [s * 1.2, 0.1],
            [s * 1.2, y],
            [s * 0.885, y],
          ],
          c,
        );
      // the side's waves run round the corner
      b.poly(
        [
          [s * 0.672, 0.575, 0.05],
          [s * 0.86, 0.575, 0.05],
          [s * 0.86, 1.21, 0.05],
          [s * 0.672, 1.21, 0.05],
        ],
        INK,
      ); // behind the lamps
      star(b, s * 0.74, 1.33, 0.07, SUN, 5, 0.45, s * 0.2);
      star(b, s * 0.755, 1.5, 0.045, PINK, 5, 0.45, -s * 0.2);
    }
    b.poly(
      [
        [-0.66, 0.5],
        [0.66, 0.5],
        [0.66, 0.588],
        [-0.66, 0.588],
      ],
      INK,
    );
    b.text('HAKUNA  HARAKA', 0, 0.541, 0.062, SUN, { font: "'Barlow Condensed'", weight: '800 italic', squash: 1.6, fit: 1.22 });
    leds(b, WORDS[0], SIGN.y, SIGN);
    WORDS.forEach((w, i) => leds(b, w, stash(i), SIGN));
    plateArt(b, d, { y: 0.418, h: 0.112 });
  });
}

/** Our own bird, wings up, long bent beak, tail like a ribbon. */
function sunbird(b, z, y, s, d) {
  const P = (u, v, ...m) => [z + u * s, y + v * s, ...m];
  b.strand([P(0.42, -0.12, 0.05), P(0.95, -0.34, 0.042), P(1.45, -0.3, 0.03), P(1.85, -0.48, 0.004)], PINK);
  b.strand([P(0.42, -0.16, 0.04), P(0.85, -0.5, 0.03), P(1.25, -0.52, 0.004)], d.second);
  b.blob(
    [P(-0.1, 0.05), P(0.05, 0.55), P(0.45, 0.95), P(0.85, 1.02, 0), P(0.66, 0.72), P(0.86, 0.66, 0), P(0.6, 0.42), P(0.7, 0.3, 0), P(0.36, 0.0)],
    SUN,
  );
  b.blob([P(-0.22, 0.08), P(-0.3, 0.55), P(-0.1, 0.95), P(0.12, 1.1, 0), P(0.1, 0.75), P(0.24, 0.66, 0), P(0.12, 0.35)], d.second);
  b.blob([P(-0.72, 0.2), P(-0.55, 0.33), P(-0.32, 0.22), P(0.1, 0.12), P(0.5, -0.1), P(0.3, -0.26), P(-0.1, -0.26), P(-0.45, -0.08)], CHALK);
  b.blob([P(-0.55, 0.06), P(-0.25, 0.1), P(0.1, -0.02), P(0.02, -0.22), P(-0.3, -0.18)], PINK);
  b.strand([P(-0.66, 0.24, 0.03), P(-0.95, 0.26, 0.02), P(-1.22, 0.08, 0.003)], CHALK);
  b.circle(...P(-0.55, 0.21), 0.013, INK);
}
