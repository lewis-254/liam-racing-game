// Swala, the gazelle. An open buggy with a gazelle's build: deep chest, tucked belly, high white rump, ringed horns above the seats, and long legs you can watch working.
import {
  Net,
  RIMS,
  poly,
  rect,
  fillet,
  rim,
  sheet,
  fill,
  inset,
  light,
  lerp,
  roundLamp,
  stripLamp,
  pipe,
  plate,
  plateArt,
  sticker,
  driver,
  egg,
} from './toolkit.js';
import { treadWheels, lugs, apart } from './heavy.js';

export const dims = { length: 3.5, width: 1.9, height: 1.44, wheelbase: 2.22, track: 1.6, z0: -1.75, z1: 1.75 };
const FZ = -1.14,
  RZ = 1.08,
  INK = '#241712',
  CHALK = '#FFFDF6';

// eight narrow windows round a deep dish, like an old beach wheel
RIMS.wagon = R => ({
  n: 8,
  hub: R * 0.28,
  nuts: 6,
  face: r => 0.05 - 0.012 * (r / R) + 0.012 * Math.cos(Math.min(1, r / R) * 3.1),
  hole: poly(
    [
      [R * 0.4, 0, 0.01],
      [R * 0.74, -R * 0.185, 0.016],
      [R * 0.86, -R * 0.2, 0.012],
      [R * 0.86, R * 0.2, 0.012],
      [R * 0.74, R * 0.185, 0.016],
    ],
    0.01,
  ),
});

// the rump: a panel that leans in toward the bottom and bows a little at the sides
const rumpZ = (x, y) => 1.625 - Math.max(0, 1.02 - y) * 0.34 - 0.22 * x * x;
const COCKPIT = [
  [-0.1, -0.46],
  [0.25, -0.44, 0.1],
  [0.45, -0.18, 0.2],
  [0.475, 0.3, 0.1],
  [0.38, 0.52, 0.1],
  [-0.1, 0.54],
];
const cockpitF = poly(COCKPIT),
  cockpitHole = (x, y, z) => Math.max(cockpitF(x, z), 0.6 - y); // through the deck, not the floor
const BAR = [
  [0.232, 0.765],
  [0.292, 0.765],
  [0.336, 0.985],
  [0.262, 0.985],
]; // the dark bars on the rump hold the tail lamps

export function build(k) {
  const hi = k.hi;
  k.dims = { ...dims };
  const pipeRun = (pts, r = 0.025, seg = 12, o = {}) =>
    k.tube(pts, r, { sides: hi ? 8 : 4, seg: hi ? seg : Math.max(2, Math.round(seg / 3.5)), ...o });

  // ── wheels: knobbly, open, well out from the body ──
  k.wheels({
    style: { rim: 'wagon', color: '#F1ECDF', metal: 0, rough: 0.45, size: 0.57, lip: '#d8d2c4', tread: 'swala' },
    front: { r: 0.375, w: 0.25, x: 0.8, z: FZ },
    rear: { r: 0.425, w: 0.34, x: 0.775, z: RZ },
  });
  k.openWheels();
  treadWheels(
    k,
    (q, R, w, floor) => {
      // nothing hides the inner side of these wheels, so it gets a sidewall and a dished back plate of its own
      q.mat('dark').lathe(
        [
          [0, -w * 0.3],
          [R * 0.3, -w * 0.32],
          [R * 0.58, -w * 0.45],
        ],
        { rz: -Math.PI / 2, seg: hi ? 24 : 10 },
      );
      q.mat('rubber').lathe(
        [
          [R * 0.57, -w * 0.45],
          [R * 0.68, -w * 0.5],
          [R * 0.86, -w * 0.5],
          [R * 0.93, -w * 0.47],
        ],
        { rz: -Math.PI / 2, seg: hi ? 24 : 10 },
      );
      if (!hi) return;
      q.mat('rubber', { color: '#1b1b1d', dirt: 0.8 });
      for (const s of [-1, 1]) {
        lugs(q, {
          n: 18,
          x0: s > 0 ? w * 0.2 : -w * 0.46,
          x1: s > 0 ? w * 0.46 : -w * 0.2,
          r0: R - 0.065,
          r1: R,
          len: 0.56,
          skew: s * 0.1,
          phase: s > 0 ? 0.174 : 0,
        });
      }
      lugs(q, { n: 18, x0: -w * 0.15, x1: w * 0.15, r0: floor, r1: R, len: 0.5, phase: 0.08 });
    },
    { deep: hi ? 0.02 : 0 },
  );

  // ── the torso, one skin from nose to rump ──
  const tub = new Net({
    lines: ['keel', 'chine', 'waist', 'shoulder', 'deck', 'centre'],
    wrap: 'front',
    crease: { chine: 0.3, shoulder: 0.8 },
    rows: [
      [-1.7, [0, 0.505], [0, 0.53], [0, 0.56], [0, 0.59], [0, 0.6], [0, 0.605]],
      [-1.67, [0, 0.475], [0.1, 0.48], [0.15, 0.555], [0.13, 0.607], [0.06, 0.622], [0, 0.627]],
      [-1.46, [0, 0.405], [0.17, 0.41], [0.23, 0.54], [0.215, 0.645], [0.11, 0.688], [0, 0.7]],
      [-1.14, [0, 0.345], [0.215, 0.35], [0.285, 0.52], [0.275, 0.705], [0.15, 0.775], [0, 0.795]],
      [-0.82, [0, 0.305], [0.3, 0.31], [0.4, 0.5], [0.395, 0.725], [0.23, 0.835], [0, 0.865]],
      [-0.52, [0, 0.295], [0.39, 0.3], [0.505, 0.48], [0.505, 0.705], [0.34, 0.845], [0, 0.89]],
      [-0.15, [0, 0.305], [0.42, 0.31], [0.55, 0.48], [0.565, 0.66], [0.42, 0.745], [0, 0.77]],
      [0.2, [0, 0.335], [0.4, 0.34], [0.535, 0.51], [0.572, 0.69], [0.43, 0.76], [0, 0.78]],
      [0.5, [0, 0.43], [0.33, 0.435], [0.47, 0.6], [0.53, 0.795], [0.41, 0.86], [0, 0.875]],
      [0.76, [0, 0.6], [0.27, 0.605], [0.375, 0.735], [0.42, 0.895], [0.31, 0.935], [0, 0.945]],
      [1.02, [0, 0.765], [0.24, 0.77], [0.325, 0.84], [0.35, 0.94], [0.25, 0.965], [0, 0.97]],
      [1.3, [0, 0.765], [0.25, 0.77], [0.335, 0.87], [0.35, 0.975], [0.24, 1.005], [0, 1.015]],
      [
        1.6,
        ...[
          [0, 0.725],
          [0.255, 0.73],
          [0.345, 0.87],
          [0.362, 1.005],
          [0.25, 1.045],
          [0, 1.055],
        ].map(([x, y]) => [x, y, rumpZ(x, y) - 1.6]),
      ],
    ],
  });
  let skin = tub.skin({ size: hi ? 0.13 : 0.4, turn: hi ? 0.24 : 0.5 });
  const cockpit = skin.cut(cockpitHole, hi ? 0.05 : 0.2);
  skin = cockpit.out;
  for (const l of cockpit.loops)
    k.mat('black').skin(
      rim(
        l,
        [
          [0, 0],
          [0.004, -0.016],
          [0.022, -0.018],
          [0.03, 0],
          [0.03, 0.05],
        ],
        { dir: [0, -1, 0] },
      ),
    );
  // the engine breathes through a long opening behind the seats
  const bay = skin.cut((x, y, z) => Math.max(rect(0, 0.93, 0.46, 0.6, 0.1)(x, z), 0.84 - y), hi ? 0.05 : 0.2);
  skin = bay.out;
  for (const l of bay.loops)
    k.mat('black').skin(
      rim(
        l,
        [
          [0, 0],
          [0.006, -0.008],
          [0.016, 0],
          [0.016, 0.05],
        ],
        { dir: [0, -1, 0] },
      ),
    );
  const faces = down => skin.filter((x, y, z, nx, ny) => ny < -0.62 === down);
  k.mat('paint').skin(faces(false)).skin(faces(true), { view: 'side' }); // the underside carries the white of the belly, not the deck's stripes
  // inside of the tub, and a bulkhead behind the seats
  const lining = tub.skin({ size: hi ? 0.14 : 0.5, turn: 0.4, u: [1.4, 5], v: [4.2, 8.3] }).cut(cockpitHole).out;
  k.mat('cabin', { color: '#1a181e' }).skin(lining.offset(-0.045).flip());
  k.skin(
    sheet(
      [
        [-0.62, 0.35, 0.34],
        [0.1, 0.38, 0.32],
        [0.4, 0.46, 0.16],
      ].map(([z, y, x]) => [
        [0, y, z],
        [x, y, z],
      ]),
      { flip: true },
    ),
  );
  k.mat('cabin').skin(
    sheet(
      [
        [
          [0, 0.5, 0.56],
          [0.3, 0.56, 0.56],
        ],
        [
          [0, 0.87, 0.56],
          [0.43, 0.83, 0.56],
        ],
      ],
      { flip: true },
    ),
  );
  k.tally('tub');

  // ── the white rump ──
  const edge = tub.across(12, { n: hi ? 28 : 10 }).map(p => p.slice(0, 3)),
    lip = inset(edge, 0.014).map(p => [p[0], p[1], rumpZ(p[0], p[1]) + 0.01]);
  k.mat('paint', { view: 'rear' })
    .skin(sheet([edge, lip]))
    .skin(fill(lip, { depth: (x, y) => rumpZ(x, y) + 0.01, nx: hi ? 6 : 3 }));
  const onRump = (x, y) => rumpZ(x, y) + 0.012;
  k.pair(() =>
    k.group({ x: 0.28, y: 0.875, z: onRump(0.28, 0.875) - 0.004, rx: 0.32, ry: 0.12 }, () =>
      stripLamp(
        k,
        fillet(
          BAR.map(([x, y]) => [x - 0.28, y - 0.875]),
          0.014,
        ),
        { depth: 0.016 },
      ),
    ),
  );
  for (const s of [-1, 1]) k.lampAt('tail', s * 0.28, 0.88, 1.6);
  plate(k, { y: 0.792, z: onRump(0, 0.792) + 0.012, w: 0.34, h: 0.092, rx: 0.3 });
  k.tally('rump');

  // ── frame: one long line from nose to tail, a hoop behind the seats ──
  k.mat('second');
  k.pair(() => {
    pipeRun(
      [
        [0.25, 0.6, -1.12],
        [0.33, 0.72, -0.9],
        [0.43, 0.88, -0.62],
        [0.48, 1.1, -0.36],
        [0.468, 1.265, -0.08],
        [0.452, 1.335, 0.2],
        [0.445, 1.345, 0.47],
        [0.42, 1.22, 0.74],
        [0.365, 1.07, 1.04],
        [0.325, 0.985, 1.34],
      ],
      0.026,
      34,
    );
    pipeRun(
      [
        [0.35, 0.44, 0.5],
        [0.5, 0.62, 0.52],
        [0.595, 0.86, 0.52],
        [0.575, 1.08, 0.5],
        [0.485, 1.26, 0.48],
        [0.445, 1.345, 0.47],
      ],
      0.029,
      18,
    ); // the hoop, and the horns grow out of it
    pipeRun(
      [
        [0.35, 0.44, 0.5],
        [0.25, 0.42, 0.92],
        [0.235, 0.46, 1.32],
        [0.27, 0.74, 1.48],
      ],
      0.021,
      10,
    ); // engine cradle
    pipeRun(
      [
        [0.595, 0.9, 0.52],
        [0.5, 1.0, 0.8],
        [0.41, 1.07, 0.98],
      ],
      0.019,
      6,
    ); // braces the rear damper
    pipeRun(
      [
        [0.44, 0.9, -0.6],
        [0.575, 0.855, -0.28],
        [0.615, 0.845, 0.14],
        [0.598, 0.88, 0.52],
      ],
      0.022,
      12,
    ); // side rail you climb over
    pipeRun(
      [
        [0.27, 0.6, -1.06],
        [0.325, 0.82, -1.05],
        [0.27, 0.895, -1.05],
        [0, 0.905, -1.05],
      ],
      0.021,
      10,
    ); // front damper tower
    pipeRun(
      [
        [0.15, 0.39, -1.42],
        [0.17, 0.39, -1.62],
        [0.15, 0.54, -1.73],
        [0, 0.565, -1.74],
      ],
      0.022,
      10,
    ); // nose hoop
  });
  for (const [a, b, r] of [
    [[0.468, 1.265, -0.08], 0, 0.024],
    [[0.445, 1.345, 0.47], 0, 0.026],
    [[0.592, 0.87, 0.52], 0, 0.019],
  ])
    pipeRun([[-a[0], a[1], a[2]], a], r, 1);
  k.tally('frame');

  // ── horns: out, back and in again, with a gazelle's rings ──
  const horn = [
    [0.235, 1.355, 0.475],
    [0.285, 1.42, 0.515],
    [0.365, 1.485, 0.58],
    [0.415, 1.565, 0.625],
    [0.4, 1.655, 0.63],
    [0.35, 1.735, 0.6],
    [0.325, 1.78, 0.575],
  ];
  const ring = t => (t < 0.72 ? 0.0055 * Math.abs(Math.sin(t * 34)) : 0);
  k.mat('black', { color: '#2a1d18', rough: 0.38, coat: 0.5 }).pair(() =>
    k.tube(horn, t => lerp(0.036, 0.009, t ** 1.2) + (hi ? ring(t) : 0), { sides: hi ? 10 : 4, seg: hi ? 52 : 6 }),
  );
  if (hi) k.mat('chrome').pair(() => k.group({ x: 0.238, y: 1.358, z: 0.478, rz: -0.62, rx: 0.5 }, () => k.cyl(0.044, 0.044, 0.026, { seg: 16 })));

  // ── roof skin and lamp bar ──
  const roof = lift =>
    [0, 0.25, 0.5, 0.75, 1].map(v =>
      [-1, -0.7, 0, 0.7, 1].map(u => [u * 0.445, lift + 1.272 + 0.085 * Math.sin(v * 1.75) + 0.025 * (1 - u * u), lerp(-0.07, 0.52, v)]),
    );
  k.mat('paint', { view: 'top' }).skin(sheet(roof(0.012), { flip: true }), { mirror: false });
  k.mat('black').skin(sheet(roof(-0.004)), { mirror: false });
  // a lip at the back of the roof carries the name, so there is colour up high when you follow it
  k.mat('paint', { view: 'rear' }).slab(
    fillet(
      [
        [-0.4, 1.345],
        [0.4, 1.345],
        [0.425, 1.435],
        [-0.425, 1.435],
      ],
      0.02,
    ),
    0.016,
    { z: 0.535, bevel: hi ? 0.005 : 0 },
  );
  k.mat('second');
  pipeRun(
    [
      [-0.47, 1.345, -0.1],
      [0.47, 1.345, -0.1],
    ],
    0.018,
    1,
  );
  for (const x of [0.125, 0.375])
    k.pair(() => {
      if (hi) roundLamp(k, { x, y: 1.395, z: -0.17, r: 0.088, kind: 'pod', ry: Math.PI, bezel: 'chrome' });
      else k.mat('lensClear').cyl(0.088, 0.088, 0.02, { x, y: 1.395, z: -0.17, rx: -Math.PI / 2, seg: 8 });
      k.mat('second').lathe(
        [
          [0.096, 0],
          [0.089, 0.03],
          [0.06, 0.07],
          [0, 0.085],
        ],
        { rx: Math.PI / 2, x, y: 1.395, z: -0.16, seg: hi ? 18 : 8 },
      );
    });
  k.tally('roof');

  engine(k, pipeRun);
  k.tally('engine');

  // ── nose: eyes on short stalks, ears for mirrors ──
  k.pair(() => {
    roundLamp(k, { x: 0.262, y: 0.715, z: -1.43, r: 0.078, kind: 'head', ry: Math.PI, bezel: 'chrome' });
    k.mat('paint', { view: 'side' }).lathe(
      [
        [0.088, 0],
        [0.078, 0.035],
        [0.045, 0.1],
        [0, 0.12],
      ],
      { rx: Math.PI / 2, x: 0.262, y: 0.715, z: -1.415, seg: hi ? 18 : 8 },
    );
    k.mat('black').cyl(0.014, 0.018, 0.1, { x: 0.21, y: 0.63, z: -1.37, rz: -0.6, seg: 6 });
    // an ear: a leaf with the mirror in it
    const leaf = [
      [0, 0, 0.01],
      [0.055, 0.045, 0.05],
      [0.13, 0.062, 0.06],
      [0.215, 0.034, 0.01],
      [0.15, -0.032, 0.06],
      [0.06, -0.042, 0.05],
    ];
    k.group({ x: 0.485, y: 1.075, z: -0.4, rz: 0.2, ry: -0.16 }, () => {
      k.mat('second').cyl(0.009, 0.009, 0.05, { rz: -Math.PI / 2, seg: 6 });
      k.group({ x: 0.035 }, () => {
        k.mat('paint', { view: 'top' }).slab(fillet(leaf, 0.02), 0.022, { bevel: hi ? 0.01 : 0, z: -0.03 });
        if (hi)
          k.mat('chrome').slab(
            fillet(
              leaf.map(([x, y, r]) => [0.014 + x * 0.87, y * 0.8, r * 0.8]),
              0.02,
            ),
            0.003,
            { z: 0.0035 },
          );
      });
    });
  });
  for (const s of [-1, 1]) k.lampAt('head', s * 0.262, 0.715, -1.5);
  k.mat('alloy', { color: '#b9b4a8', rough: 0.5 }).skin(
    sheet(
      [
        [
          [0, 0.46, -1.7],
          [0.13, 0.47, -1.66],
        ],
        [
          [0, 0.37, -1.45],
          [0.2, 0.38, -1.42],
        ],
        [
          [0, 0.315, -1.1],
          [0.22, 0.33, -1.1],
        ],
      ],
      { flip: true },
    ),
  ); // skid plate
  k.tally('nose');

  legs(k);

  // ── crew ──
  const seat = (x, h, color) =>
    k.group({ x, y: 0.43, z: 0.1 }, () => {
      k.mat('cloth', { color }).box(0.3, 0.1, 0.36, { y: 0.06, bevel: hi ? 0.03 : 0, rx: 0.1 });
      k.group({ z: 0.17, y: 0.12, rx: 0.28 }, () =>
        k.slab(
          fillet(
            [
              [-0.15, 0],
              [0.15, 0],
              [0.21, h * 0.5],
              [0.12, h],
              [-0.12, h],
              [-0.21, h * 0.5],
            ],
            0.06,
          ),
          0.06,
          { bevel: hi ? 0.015 : 0 },
        ),
      );
    });
  seat(0.25, 0.44, '#2b2530');
  seat(-0.25, 0.28, '#5a2f20');
  driver(k, { x: 0.25, y: 0.7, z: 0.1, wheel: [0.25, 0.84, -0.24] });
  egg(k, { x: -0.25, y: 0.83, z: 0.11, s: 1.12 });
  k.tally('crew');

  k.livery(paintwork);
}

// Four fat finned barrels lying down, four trumpets standing up, and two pipes that come out under the rump.
function engine(k, pipeRun) {
  const hi = k.hi,
    seg = hi ? 16 : 6;
  k.mat('steel').box(0.3, 0.24, 0.52, { y: 0.42, z: 0.98, bevel: hi ? 0.03 : 0 });
  k.mat('iron').box(0.2, 0.18, 0.34, { y: 0.43, z: 1.3, bevel: hi ? 0.035 : 0 });
  for (const z of [0.86, 1.12]) {
    const fins = hi
      ? Array.from({ length: 5 }, (_, i) => [
          [0.06, i * 0.033],
          [0.094, i * 0.033 + 0.003],
          [0.094, i * 0.033 + 0.012],
          [0.06, i * 0.033 + 0.015],
        ]).flat()
      : [
          [0.085, 0],
          [0.085, 0.16],
        ];
    k.pair(() => {
      k.mat('alloy', { rough: 0.45, metal: 0.35 }).lathe(fins, { rz: -Math.PI / 2, x: 0.145, y: 0.545, z, seg });
      k.mat('second').lathe(
        [
          [0.08, 0.165],
          [0.09, 0.172],
          [0.09, 0.2],
          [0.07, 0.218],
          [0, 0.222],
        ],
        { rz: -Math.PI / 2, x: 0.145, y: 0.545, z, seg },
      );
      if (hi)
        k.mat('white').lathe(
          [
            [0.028, 0],
            [0.028, 0.15],
            [0.034, 0.22],
            [0.058, 0.265],
            [0.062, 0.265],
            [0.042, 0.22],
            [0.03, 0.1],
          ],
          { x: 0.085, y: 0.835, z, rz: -0.18, seg: 16 },
        );
      else k.mat('white').cyl(0.06, 0.03, 0.26, { x: 0.085, y: 0.835, z, rz: -0.18, seg: 6 });
    });
  }
  k.mat('iron').box(0.3, 0.09, 0.44, { y: 0.79, z: 0.98, bevel: hi ? 0.015 : 0 });
  if (hi)
    k.mat('steel').pair(() => {
      for (const z of [0.86, 1.12])
        k.tube(
          [
            [0.26, 0.49, z],
            [0.29, 0.37, z + 0.06],
            [0.21, 0.34, z + 0.22],
            [0.1, 0.42, 1.46],
            [0.1, 0.56, 1.54],
          ],
          0.021,
          { sides: 7, seg: 14 },
        );
    });
  k.pair(() => pipe(k, { x: 0.1, y: 0.6, z: 1.7, r: 0.056, len: 0.26, rx: -0.18 }));
}

// Arms and springs. Everything here moves with the wheels, so the arms are pale and the springs bright.
function legs(k) {
  const pale = '#EDE7D8',
    dark = '#2e2c31',
    spring = '#FFFDF6';
  const front = [
    [
      [0.2, 0.4, -1.36],
      [-0.15, -0.1, 0],
    ],
    [
      [0.24, 0.38, -0.92],
      [-0.15, -0.1, 0],
    ],
    [
      [0.24, 0.62, -1.3],
      [-0.15, 0.13, 0],
    ],
    [
      [0.28, 0.62, -0.98],
      [-0.15, 0.13, 0],
    ],
  ];
  front.forEach(([at, hub], i) => k.link({ axle: 'front', at, hub, r: i < 2 ? 0.019 : 0.015, color: pale }));
  k.link({ axle: 'front', at: [0.31, 0.86, -1.05], hub: [-0.22, -0.04, 0.05], r: 0.052, coil: true, color: spring });
  k.link({ axle: 'front', at: [0.31, 0.86, -1.05], hub: [-0.22, -0.04, 0.05], r: 0.02, color: dark });
  k.link({ axle: 'rear', at: [0.44, 0.46, 0.48], hub: [-0.19, 0, -0.02], r: 0.036, color: pale });
  k.link({ axle: 'rear', at: [0.2, 0.4, 1.34], hub: [-0.18, -0.08, 0.05], r: 0.02, color: pale });
  k.link({ axle: 'rear', at: [0.14, 0.45, 1.16], hub: [-0.16, 0, 0], r: 0.024, color: dark });
  k.link({ axle: 'rear', at: [0.42, 1.06, 0.98], hub: [-0.235, -0.02, 0.02], r: 0.062, coil: true, color: spring });
  k.link({ axle: 'rear', at: [0.42, 1.06, 0.98], hub: [-0.235, -0.02, 0.02], r: 0.024, color: dark });
  // the stock spring closes up solid at this length, so these get one with air between the turns
  const n = k.hi ? 72 : 20,
    turns = k.hi ? 7 : 4,
    long = 11;
  const coil = apart(k, () =>
    k.group({ s: [1, 1 / long, 1] }, () => {
      const at = i => [Math.cos((i / n) * Math.PI * 2 * turns), 0.3 + (i / n) * (long - 2.6), Math.sin((i / n) * Math.PI * 2 * turns)];
      k.mat('white', { dirt: 0.3 }).tube(
        Array.from({ length: n + 1 }, (_, i) => at(i)),
        0.21,
        { sides: k.hi ? 5 : 3, seg: n },
      );
      k.mat('white')
        .cyl(0.95, 1.15, 0.5, { y: -0.1, seg: k.hi ? 10 : 5 })
        .cyl(0.5, 1.15, 0.5, { y: long - 2.2, seg: k.hi ? 10 : 5 });
    }),
  );
  k.onSet(car =>
    car.rods?.forEach(m => {
      if (m.links[0].coil) m.geometry = coil;
    }),
  );
}

// Sun-coloured back, dark stripe along the flank, white belly and a white rump with dark bars.
function paintwork(d) {
  const dark = light(d.main) ? INK : '#0e0d12',
    name = light(d.main) ? INK : CHALK;
  d.side(b => {
    b.poly(
      [
        [-1.8, 0.2],
        [-1.8, 0.5],
        [-1.2, 0.475, 0.3],
        [-0.5, 0.47, 0.4],
        [0.2, 0.55, 0.4],
        [0.62, 0.7, 0.3],
        [1.0, 0.86, 0.2],
        [1.8, 0.86],
        [1.8, 0.2],
      ],
      CHALK,
    );
    b.strand(
      [
        [-1.4, 0.515, 0.01],
        [-1.15, 0.52, 0.05],
        [-0.6, 0.505, 0.09],
        [0, 0.54, 0.105],
        [0.45, 0.665, 0.09],
        [0.8, 0.815, 0.06],
        [1.16, 0.905, 0.012],
      ],
      dark,
    );
    b.poly(
      [
        [1.24, 0.6],
        [1.24, 0.84, 0.1],
        [1.5, 1.1],
        [1.8, 1.1],
        [1.8, 0.6],
      ],
      CHALK,
    );
    b.circle(0.02, 0.555, 0.118, CHALK).circle(0.02, 0.555, 0.118, dark, { ring: 0.01 }).text(d.number, 0.02, 0.555, 0.135, dark);
    sticker(b, 'murram', -0.56, 0.625, 0.042);
  });
  d.top(b => {
    b.poly(
      [
        [-0.6, 1.31],
        [-0.35, 1.385],
        [-0.24, 1.56, 0.1],
        [0, 1.6],
        [0.24, 1.56, 0.1],
        [0.35, 1.385],
        [0.6, 1.31],
        [0.6, 1.8],
        [-0.6, 1.8],
      ],
      CHALK,
    );
    for (const s of [-1, 1]) {
      b.strand(
        [
          [s * 0.3, 1.72, 0.085],
          [s * 0.3, 1.52, 0.07],
          [s * 0.285, 1.36, 0.01],
        ],
        dark,
      );
      b.strand(
        [
          [s * 0.055, -1.7, 0.03],
          [s * 0.105, -1.5, 0.04],
          [s * 0.17, -1.22, 0.045],
          [s * 0.2, -0.95, 0.012],
        ],
        dark,
      ); // the face stripes, eye to nose
    }
    b.poly(
      [
        [-0.035, -1.72],
        [0.035, -1.72],
        [0.1, -1.22, 0.1],
        [0, -0.92],
        [-0.1, -1.22, 0.1],
      ],
      CHALK,
    );
    // roof number, read from behind
    b.circle(0, 0.22, 0.185, CHALK).text(d.number, 0, 0.22, 0.22, INK);
  });
  d.front(b => {
    b.poly(
      [
        [-0.4, 0.2],
        [0.4, 0.2],
        [0.4, 0.545],
        [-0.4, 0.545],
      ],
      CHALK,
    );
  });
  d.rear(b => {
    b.poly(
      [
        [-0.6, 0.6],
        [0.6, 0.6],
        [0.6, 1.2],
        [-0.6, 1.2],
      ],
      CHALK,
    );
    for (const s of [-1, 1])
      b.poly(
        [
          [s * 0.215, 0.7],
          [s * 0.305, 0.7],
          [s * 0.352, 1.1],
          [s * 0.246, 1.1],
        ],
        dark,
      );
    b.poly(
      [
        [-0.02, 0.86],
        [0.02, 0.86],
        [0.034, 1.1],
        [-0.034, 1.1],
      ],
      dark,
    );
    b.poly(
      [
        [-0.6, 1.0],
        [0, 1.014, 0.2],
        [0.6, 1.0],
        [0.6, 1.2],
        [-0.6, 1.2],
      ],
      d.main,
    );
    b.poly(
      [
        [-0.6, 1.3],
        [0.6, 1.3],
        [0.6, 1.5],
        [-0.6, 1.5],
      ],
      d.main,
    ).text('SWALA', 0, 1.39, 0.058, name, { squash: 1.35 });
    plateArt(b, d, { y: 0.792, w: 0.34, h: 0.092 });
  });
}
