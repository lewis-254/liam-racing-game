// Farasi, the horse. A 1970s rally berlinetta drawn today: low red wedge, visor of glass, louvred back window, two round lamps a side.
import {
  Net,
  fromSide,
  fromTop,
  fromFront,
  circle,
  poly,
  flares,
  arches,
  recess,
  louvres,
  roundLamp,
  mirrors,
  pipe,
  plate,
  plateArt,
  wiper,
  lampPod,
  diffuser,
  towLoop,
  fuelCap,
  aerial,
  cabin,
  driver,
  egg,
  sweep,
  sheet,
  rim,
  fill,
  inset,
  smooth,
  light,
  sticker,
} from './toolkit.js';

export const dims = { length: 4.3, width: 1.95, height: 1.12, wheelbase: 2.5, track: 1.6, z0: -2.18, z1: 2.13 };
const FZ = -1.25,
  RZ = 1.25,
  R = 0.33;
// the tail is a gently bowed panel that leans in toward the bottom
const tailZ = (x, y) => 2.125 - 0.085 * (Math.abs(x) / 0.9) ** 2.4 - Math.max(0, 0.85 - y) * 0.13;
const tail = (x, y) => [x, y, tailZ(x, y) - 2.12];
const MOUTH = [
    [-0.1, 0.222],
    [0.44, 0.222, 0.02],
    [0.38, 0.283, 0.025],
    [-0.1, 0.283],
  ],
  mirrored = pts =>
    pts
      .map(p => [Math.abs(p[0]), ...p.slice(1)])
      .concat(
        pts
          .slice()
          .reverse()
          .map(p => [-Math.abs(p[0]), ...p.slice(1)]),
      );
const PANEL = [
  [-0.1, 0.588],
  [0.735, 0.588, 0.03],
  [0.838, 0.64, 0.05],
  [0.838, 0.722, 0.05],
  [0.745, 0.812, 0.06],
  [0.52, 0.848, 0.3],
  [0.2, 0.86, 0.3],
  [-0.1, 0.862],
];

export function build(k) {
  const hi = k.hi,
    size = hi ? 0.15 : 0.4,
    turn = hi ? 0.26 : 0.5,
    fine = hi ? 0.036 : 0.16;
  k.dims = { ...dims };
  k.wheels({
    style: { rim: 'five', color: '#C98F34', caliper: '#E0221B' },
    front: { r: R, w: 0.215, x: 0.782, z: FZ },
    rear: { r: R, w: 0.295, x: 0.81, z: RZ },
  });

  // ── lower body, nose to tail ──
  const body = new Net({
    lines: ['sill', 'rocker', 'waist', 'edge', 'crown', 'inner', 'mid', 'centre'],
    wrap: 'front',
    crease: { edge: [0.8, 0.8, 0.8, 0.7, 0.45, 0.35, 0.5, 0.85, 0.9, 0.85, 0.7, 0.55, 0.6, 0.7, 0.8] },
    warp: flares([
      { z: FZ, y: R, r: 0.365, w: 0.21, to: 0.902, out: 0.004, lip: 0.014, min: 0.6 },
      { z: RZ, y: R, r: 0.365, w: 0.24, to: 0.966, out: 0.01, lip: 0.016, min: 0.6 },
    ]),
    rows: [
      [
        -2.18,
        [0, 0.215, 0.09],
        [0, 0.3, 0.04],
        [0, 0.39, 0.012],
        [0, 0.455, 0],
        [0, 0.462, 0.008],
        [0, 0.47, 0.02],
        [0, 0.475, 0.03],
        [0, 0.48, 0.04],
      ],
      [
        -2.16,
        [0.36, 0.21, 0.085],
        [0.38, 0.3, 0.04],
        [0.39, 0.39, 0.015],
        [0.4, 0.455, 0],
        [0.33, 0.472, 0.045],
        [0.24, 0.485, 0.08],
        [0.13, 0.492, 0.1],
        [0, 0.495, 0.11],
      ],
      [
        -2.08,
        [0.62, 0.2, 0.07],
        [0.655, 0.3, 0.03],
        [0.67, 0.39, 0.012],
        [0.685, 0.46, 0],
        [0.58, 0.5, 0.07],
        [0.43, 0.52, 0.13],
        [0.23, 0.53, 0.16],
        [0, 0.535, 0.17],
      ],
      [
        -1.87,
        [0.735, 0.2, 0.02],
        [0.79, 0.3, 0.005],
        [0.81, 0.39],
        [0.815, 0.48],
        [0.7, 0.56, 0.07],
        [0.5, 0.565, 0.12],
        [0.26, 0.573, 0.14],
        [0, 0.58, 0.15],
      ],
      [-1.55, [0.79, 0.2], [0.85, 0.3], [0.87, 0.4], [0.88, 0.552], [0.765, 0.712], [0.5, 0.652], [0.26, 0.616], [0, 0.62]],
      [-1.25, [0.81, 0.21], [0.88, 0.3], [0.902, 0.42], [0.912, 0.62], [0.785, 0.787], [0.51, 0.688], [0.26, 0.654], [0, 0.655]],
      [-0.88, [0.82, 0.22], [0.877, 0.3], [0.885, 0.43], [0.9, 0.626], [0.775, 0.772], [0.52, 0.706], [0.27, 0.696], [0, 0.7]],
      [-0.35, [0.825, 0.23], [0.868, 0.31], [0.836, 0.46], [0.88, 0.638], [0.762, 0.733], [0.55, 0.72], [0.28, 0.72], [0, 0.72]],
      [0.2, [0.825, 0.23], [0.868, 0.31], [0.804, 0.48], [0.882, 0.655], [0.766, 0.737], [0.55, 0.74], [0.28, 0.74], [0, 0.74]],
      [0.62, [0.835, 0.23], [0.88, 0.31], [0.806, 0.49], [0.9, 0.67], [0.785, 0.768], [0.56, 0.765], [0.28, 0.765], [0, 0.765]],
      [0.9, [0.85, 0.23], [0.905, 0.31], [0.925, 0.49], [0.935, 0.682], [0.808, 0.806], [0.57, 0.785], [0.28, 0.785], [0, 0.785]],
      [1.25, [0.86, 0.22], [0.93, 0.31], [0.955, 0.49], [0.962, 0.702], [0.83, 0.842], [0.58, 0.81], [0.3, 0.81], [0, 0.81]],
      [1.62, [0.84, 0.33], [0.918, 0.4], [0.948, 0.525], [0.955, 0.715], [0.825, 0.84], [0.58, 0.818], [0.3, 0.818], [0, 0.818]],
      [1.92, [0.765, 0.415], [0.862, 0.49], [0.912, 0.575], [0.928, 0.722], [0.8, 0.838], [0.565, 0.842], [0.3, 0.846], [0, 0.848]],
      [
        2.12,
        tail(0.655, 0.438),
        tail(0.782, 0.52),
        tail(0.868, 0.612),
        tail(0.895, 0.728),
        tail(0.775, 0.857),
        tail(0.555, 0.888),
        tail(0.29, 0.9),
        tail(0, 0.904),
      ],
    ],
  });
  let skin = body.skin({ size, turn });
  skin = arches(k, skin, { gap: 0.034, flare: 0.2, front: { min: 0.655, inner: 0.668 } });
  // under the cabin there is no body
  skin = skin.cut(
    fromTop(
      poly(
        [
          [-0.1, -0.86],
          [0.3, -0.83],
          [0.52, -0.68],
          [0.66, -0.36],
          [0.68, 0.1],
          [0.66, 0.55],
          [0.56, 0.62],
          [0.55, 1.62],
          [-0.1, 1.62],
        ],
        0.02,
      ),
    ),
  ).out;
  // nose: a black slot from corner to corner with the lamps in its ends, echoing the tail
  let r = recess(
    k,
    skin,
    fromFront(
      poly([
        [-0.1, 0.33],
        [0.56, 0.33, 0.02],
        [0.7, 0.372, 0.025],
        [0.69, 0.412, 0.02],
        [0.56, 0.424, 0.02],
        [-0.1, 0.428],
      ]),
      -1.6,
    ),
    { dir: [0, 0, 1], depth: 0.055, floor: 'mesh', size: 0.09 },
  );
  skin = r.skin;
  const slot = r.floor;
  if (hi) skin = recess(k, skin, fromFront(poly(MOUTH), -1.6), { dir: [0, 0, 1], depth: 0.08, floor: 'mesh', size: 0.1 }).skin;
  // side: the scallop in the door runs into this intake
  r = recess(
    k,
    skin,
    fromSide(
      poly([
        [0.64, 0.415, 0.02],
        [0.8, 0.415, 0.05],
        [0.905, 0.655, 0.045],
        [0.745, 0.655, 0.025],
      ]),
    ),
    { dir: [-0.93, 0, 0.36], depth: 0.11, floor: 'mesh', size: 0.05 },
  );
  skin = r.skin;
  k.tally('arches+recesses').mat('paint').skin(skin);
  k.tally('body');

  // ── the visor: one band of glass from pillar to pillar, red roof floating over it ──
  const top = new Net({
    lines: ['base', 'belt', 'cant', 'roof', 'centre'],
    wrap: 'front',
    crease: { cant: 0.8 },
    rows: [
      [0, [0, 0.66, -1.04], [0, 0.72, -0.94], [0, 1.062, -0.2], [0, 1.076, -0.17], [0, 1.08, -0.15]],
      [0, [0.32, 0.66, -1.0], [0.3, 0.725, -0.9], [0.26, 1.058, -0.185], [0.16, 1.081, -0.14], [0, 1.09, -0.1]],
      [0, [0.6, 0.67, -0.8], [0.565, 0.735, -0.72], [0.44, 1.053, -0.1], [0.26, 1.091, -0.04], [0, 1.1, 0]],
      [0, [0.735, 0.68, -0.45], [0.703, 0.75, -0.42], [0.505, 1.05, 0.02], [0.29, 1.103, 0.06], [0, 1.11, 0.08]],
      [0, [0.755, 0.7, 0.05], [0.722, 0.765, 0.05], [0.53, 1.049, 0.22], [0.3, 1.107, 0.24], [0, 1.113, 0.25]],
      [0, [0.75, 0.72, 0.5], [0.715, 0.775, 0.5], [0.53, 1.03, 0.48], [0.3, 1.086, 0.48], [0, 1.094, 0.48]],
      [0, [0.725, 0.73, 0.92], [0.692, 0.795, 0.92], [0.532, 0.955, 0.88], [0.3, 0.994, 0.88], [0, 1.0, 0.88]],
      [0, [0.69, 0.75, 1.32], [0.665, 0.81, 1.32], [0.54, 0.882, 1.3], [0.3, 0.905, 1.3], [0, 0.91, 1.3]],
      [0, [0.65, 0.78, 1.7], [0.635, 0.815, 1.7], [0.555, 0.842, 1.7], [0.3, 0.852, 1.7], [0, 0.856, 1.7]],
      [0, [0.62, 0.77, 1.95], [0.61, 0.79, 1.95], [0.55, 0.805, 1.95], [0.3, 0.815, 1.95], [0, 0.815, 1.95]],
    ],
  });
  let roof = top.skin({ size, turn });
  const whole = roof.clone();
  const side = [
      [-1.6, 0.77, 0.01],
      [0.62, 0.8, 0.015],
      [0.375, 1.02, 0.02],
      [-0.5, 1.045, 0.02],
    ],
    inner = [
      [-1.2, 0.79, 0.01],
      [0.585, 0.812, 0.02],
      [0.355, 1.008, 0.02],
      [-0.5, 1.03, 0.02],
    ],
    sideF = poly(side),
    innerF = poly(inner);
  let c = roof.cut(
    (x, y, z, u, v) => (v < 2.2 ? Math.max(0.748 + 0.03 * smooth(0, 0.7, x) - y, (u - 1.925) * 0.3) : Math.max(sideF(z, y), v - 5.6, u - 1.94)),
    fine * 2,
  );
  roof = c.out;
  const band = c.in;
  for (const l of c.loops)
    k.mat('paint').skin(
      rim(l, [
        [0, 0],
        [0.004, 0.012],
      ]),
    );
  // rear window: a well between two buttresses, glass above, slats below
  const well = poly([
    [-0.1, 0.6],
    [0.4, 0.6, 0.04],
    [0.455, 0.75, 0.3],
    [0.478, 1.56, 0.04],
    [-0.1, 1.6],
  ]);
  r = recess(k, roof, fromTop(well), { dir: [0, -1, 0], depth: 0.05, floor: null, size: 0.06 });
  roof = r.skin;
  const deck = r.floor.cut(
    fromTop(
      poly([
        [-0.2, 0.5],
        [0.6, 0.5],
        [0.6, 1.13],
        [-0.2, 1.13],
      ]),
    ),
  );
  k.mat('glass').skin(deck.in);
  k.mat('cabin', { color: '#141318', ao: 0.8 }).skin(deck.out.move(0, -0.05, 0));
  for (const l of r.loops) {
    const back = l.filter(p => p[2] > 0.7),
      few = back.filter((p, i) => i % 6 === 0 || i === back.length - 1);
    if (few.length > 1)
      k.mat('black', { ao: 0.4 }).skin(
        rim(
          few,
          [
            [0.004, 0.046],
            [0.004, 0.32],
          ],
          { dir: [0, -1, 0] },
        ),
      );
  } // walls down inside the opening,
  {
    const step = [0, 0.24, 0.47].map(x => [x, whole.top(x, 1.13)[1] - 0.046, 1.13]);
    k.skin(sheet([step, step.map(([x, y, z]) => [x, y - 0.07, z])], { flip: true })).skin(
      sheet(
        [
          [
            [0, 0.73, 0.58],
            [0.52, 0.73, 0.58],
          ],
          [
            [0, 0.66, 1.16],
            [0.52, 0.66, 1.16],
          ],
        ],
        { flip: true },
      ),
    );
  } // the step down from the glass, and a shelf behind the seats
  k.mat('paint').skin(roof);
  k.tally('roof');
  louvres(
    k,
    Array.from({ length: 4 }, (_, i) => {
      const z = 1.175 + i * 0.114,
        h = whole.top(0, z);
      return { z, y: h[1] - 0.016, w: 0.405 + 0.055 * smooth(0.6, 1.5, z) };
    }),
    { chord: 0.098, rise: 0.012, crown: 0.012 },
  );
  k.tally('louvres');
  // panes set into the black band: the windscreen first, then the door window out of what is left, so the pillar between them stays whole
  const wind = band.cut(
      (x, y, z, u, v) => Math.max(0.772 + 0.03 * smooth(0, 0.7, x) - y, (u - 1.87) * 0.3, (v - 2.62 - (u - 1) * 0.1) * 0.34),
      fine * 2.4,
    ),
    door = wind.out.cut((x, y, z, u, v) => Math.max(innerF(z, y), (2.8 + (u - 1) * 0.1 - v) * 0.4), fine * 2.4);
  k.mat('gloss').skin(door.out);
  for (const l of [...wind.loops, ...door.loops])
    k.mat('gloss', { coat: 0.2 }).skin(
      rim(l, [
        [0, 0],
        [0.002, 0.004],
      ]),
    );
  k.mat('glass').skin(wind.in.offset(-0.004)).skin(door.in.offset(-0.004));
  k.tally('glass');

  // ── the tail ──
  const edge = body.across(14, { n: hi ? 30 : 10 }).map(p => p.slice(0, 3)),
    o2 = inset(edge, 0.012).map(p => [p[0], p[1], tailZ(p[0], p[1]) + 0.006]);
  const under = body.across(13.8, { n: hi ? 30 : 10 }).map(p => [p[0] - p[3] * 0.004, p[1] - p[4] * 0.004, p[2] - p[5] * 0.004]);
  k.mat('paint')
    .skin(sheet([under, edge]))
    .skin(sheet([edge, o2]));
  let face = fill(o2, { depth: (x, y) => tailZ(x, y) + 0.006, nx: hi ? 6 : 3 });
  r = recess(k, face, fromFront(poly(PANEL)), { depth: 0.055, floor: 'paint', floorOpts: { coat: 0.2, rough: 0.6 }, size: 0.09, view: 'side' });
  face = r.skin;
  const panel = r.floor;
  r = recess(
    k,
    face,
    fromFront(
      poly([
        [-0.1, 0.437],
        [0.27, 0.437, 0.015],
        [0.27, 0.57, 0.015],
        [-0.1, 0.57],
      ]),
    ),
    { depth: 0.022, floor: 'black', size: 0.1, view: 'side' },
  );
  face = r.skin;
  k.mat('paint').skin(face, { view: 'rear' });
  k.tally('tail');
  plate(k, { y: 0.501, w: 0.44, h: 0.108, z: tailZ(0, 0.501) - 0.004, rx: -0.13 });
  for (const x of [0.475, 0.672])
    k.pair(() => {
      const p = panel.rear(x, 0.71) || [x, 0.71, 2.05];
      roundLamp(k, { x, y: 0.714, z: p[2] + 0.022, r: 0.082, kind: 'tail' });
    });
  for (const s of [-1, 1]) for (const x of [0.475, 0.672]) k.lampAt('tail', s * x, 0.714, 2.08);
  for (const x of [0.452, 0.567])
    k.pair(() => {
      const p = slot.front(x, 0.378) || [x, 0.378, -2.05];
      roundLamp(k, { x, y: 0.377, z: p[2] - 0.026, r: 0.036, kind: 'head', ry: Math.PI });
    });
  for (const s of [-1, 1]) k.lampAt('head', s * 0.51, 0.377, -2.12);
  if (hi) {
    const p = slot.front(0.64, 0.386);
    k.mat('lensAmber').pair(() =>
      k.group({ x: 0.64, y: 0.386, z: p[2] - 0.026, ry: Math.PI }, () =>
        k.lathe(
          [
            [0.023, -0.02],
            [0.022, 0.002],
            [0.012, 0.008],
            [0, 0.01],
          ],
          { seg: 11, rx: Math.PI / 2, lens: 0.05 },
        ),
      ),
    );
  }
  k.tally('lamps');

  // ── black underskirt: splitter, sills, diffuser ──
  k.mat('black');
  k.skin(
    sweep(
      body.along('sill', { v: [0, 3.25], n: hi ? 20 : 8 }),
      [
        [-0.06, -0.08],
        [0.045, -0.075],
        [0.058, -0.064],
        [0.05, -0.052],
        [-0.02, -0.044],
        [-0.05, 0.01],
      ],
      { taper: [0, 0.34] },
    ),
  );
  k.skin(
    sweep(body.along('sill', { v: [6.25, 9.55], n: hi ? 12 : 5 }), [
      [-0.1, -0.11],
      [-0.01, -0.107],
      [0.026, -0.092],
      [0.046, -0.022],
      [0.04, 0.01],
      [0.0, 0.028],
    ]),
  );
  diffuser(k, { w: 0.64, blades: [0.16, 0.32, 0.48] });
  k.mat('mesh', { color: '#26262a' }).skin(
    sheet([[0, 0.4, 0.645].map(x => [x, 0.3, 2.02 - 0.05 * (x / 0.7) ** 2]), [0, 0.4, 0.665].map(x => [x, 0.455, 2.045 - 0.05 * (x / 0.7) ** 2])]),
  );
  for (const x of [-0.085, 0.085]) pipe(k, { x, y: 0.342, z: 2.125, r: 0.05, len: 0.2 });
  k.mat('dark').skin(
    sheet(
      [
        [
          [0.0, 0.17, -2.0],
          [0.6, 0.17, -2.0],
        ],
        [
          [0.0, 0.15, -1.7],
          [0.72, 0.15, -1.7],
        ],
        [
          [0, 0.15, 1.5],
          [0.72, 0.15, 1.5],
        ],
      ],
      { flip: true },
    ),
  );
  k.tally('skirt');

  // ── fittings and cabin ──
  mirrors(k, { x: 0.775, y: 0.735, z: -0.33 });
  if (hi) {
    wiper(
      k,
      [2.05, 1.6, 1.1, 0.7, 0.35].map((v, i) => top.point(1.085 + i * 0.032, v)),
    );
  }
  fuelCap(k, whole.top(0.575, 1.02));
  aerial(k, { x: -0.05, y: 1.098, z: 0.44 });
  towLoop(k, { x: 0.46, y: 0.43, z: 2.035 });
  k.tally('fittings');
  cabin(k, { floor: 0.2, seatY: 0.3, seatZ: 0.12, back: 0.6, hoop: { z: 0.45, y: 1.018, w: 0.445, foot: 0.6 } });
  k.tally('cabin');
  driver(k, { x: 0.35, y: 0.575, z: 0.1 });
  k.tally('driver');
  egg(k, { x: -0.35, y: 0.765, z: 0.13, s: 1.08 });
  k.tally('egg');
  k.option('pod', () => lampPod(k, { y: 0.6, z: -1.62 }));

  k.livery(d => {
    const chalk = '#FFFDF6',
      ink = '#17153B',
      trim = light(d.main) ? ink : chalk;
    d.rear(b => {
      b.poly(mirrored(PANEL), '#131215');
      b.text('FARASI', 0, 0.716, 0.055, '#cfc8b8', { squash: 1.35 });
      plateArt(b, d, { y: 0.501, w: 0.44, h: 0.108 });
    });
    d.side(b => {
      horse(b, d.second, trim, d.main);
      b.circle(0.02, 0.455, 0.158, trim).circle(0.02, 0.455, 0.15, chalk).text(d.number, 0.02, 0.455, 0.175, ink);
      sticker(b, 'kasi', 1.806, 0.645, 0.046, trim);
      sticker(b, 'murram', 1.822, 0.588, 0.038);
      b.gap([
        [-0.6, 0.235],
        [-0.63, 0.45],
        [-0.6, 0.72],
      ]);
      b.gap([
        [0.5, 0.235],
        [0.53, 0.4],
        [0.655, 0.715],
      ]);
    });
    // one broad band and two hairlines from nose to tail, over the passenger's side
    const bands = (b, y0, y1) => {
      for (const [x, w, c] of [
        [-0.235, 0.17, d.second],
        [-0.338, 0.016, trim],
        [-0.132, 0.016, trim],
      ])
        b.poly(
          [
            [x - w / 2, y0],
            [x + w / 2, y0],
            [x + w / 2, y1],
            [x - w / 2, y1],
          ],
          c,
        );
    };
    d.front(b => {
      bands(b, 0, 0.56);
      if (!hi)
        b.poly(
          [
            [-0.44, 0.222],
            [0.44, 0.222, 0.02],
            [0.38, 0.283, 0.025],
            [-0.38, 0.283, 0.025],
          ],
          '#0d0c0f',
        );
    });
    d.top(b => {
      bands(b, -2.3, 2.3);
      b.gap(
        [
          [-0.62, -1.06],
          [-0.6, -1.75, 0.1],
          [0.6, -1.75, 0.1],
          [0.62, -1.06],
        ],
        {},
      );
      b.gap([
        [-0.5, 1.6],
        [-0.56, 2.0, 0.06],
        [0.56, 2.0, 0.06],
        [0.5, 1.6],
      ]);
    });
  });
}
// Our own mark: a horse at full stretch, and its mane is the car's stripes. They part round the number and dive into the intake.
function horse(b, col, trim, main) {
  const s = 0.355,
    P = (x, y, c) => [-0.468 - x * s, 0.305 + y * s, ...(c === undefined ? [] : [c])],
    S = (pts, c) => b.strand(pts, c);
  S(
    [
      [-0.56, 0.605, 0.03],
      [-0.44, 0.64, 0.036],
      [-0.22, 0.663, 0.034],
      [0.1, 0.655, 0.03],
      [0.45, 0.64, 0.024],
      [0.8, 0.625, 0.014],
    ],
    col,
  );
  S(
    [
      [-0.52, 0.565, 0.024],
      [-0.4, 0.6, 0.024],
      [-0.22, 0.628, 0.018],
      [0.02, 0.634, 0.012],
      [0.32, 0.612, 0.01],
      [0.75, 0.585, 0.006],
    ],
    trim,
  );
  S(
    [
      [-0.49, 0.52, 0.034],
      [-0.39, 0.555, 0.036],
      [-0.27, 0.545, 0.032],
      [-0.18, 0.44, 0.028],
      [-0.08, 0.318, 0.03],
      [0.12, 0.284, 0.032],
      [0.36, 0.345, 0.03],
      [0.72, 0.52, 0.018],
    ],
    col,
  );
  S(
    [
      [-0.46, 0.455, 0.026],
      [-0.38, 0.49, 0.024],
      [-0.29, 0.47, 0.018],
      [-0.2, 0.345, 0.014],
      [-0.06, 0.264, 0.012],
      [0.16, 0.245, 0.012],
      [0.42, 0.31, 0.012],
      [0.75, 0.47, 0.006],
    ],
    trim,
  );
  S(
    [
      [-0.44, 0.385, 0.032],
      [-0.37, 0.42, 0.032],
      [-0.29, 0.385, 0.028],
      [-0.18, 0.275, 0.024],
      [0, 0.225, 0.02],
      [0.22, 0.21, 0.018],
      [0.45, 0.27, 0.012],
    ],
    col,
  );
  b.blob(
    [
      P(0.55, 0.705),
      P(0.79, 0.455),
      P(1.03, 0.285),
      P(1.075, 0.195),
      P(1.03, 0.115),
      P(0.93, 0.1),
      P(0.79, 0.195),
      P(0.66, 0.245),
      P(0.52, 0.215),
      P(0.385, 0.275, 0),
      P(0.27, 0.07),
      P(0.03, -0.24, 0),
      P(-0.13, 0.03),
      P(-0.1, 0.28),
      P(0.03, 0.56),
      P(0.2, 0.77),
      P(0.32, 0.83, 0),
      P(0.35, 1.06, 0),
      P(0.47, 0.78, 0),
    ],
    trim,
  );
  b.strand(
    [
      [...P(0.4, 0.32), 0.004],
      [...P(0.5, 0.275), 0.01],
      [...P(0.62, 0.33), 0.01],
      [...P(0.68, 0.45), 0.003],
    ],
    main,
  );
  b.strand(
    [
      [...P(0.565, 0.6), 0.003],
      [...P(0.62, 0.605), 0.013],
      [...P(0.68, 0.555), 0.003],
    ],
    col,
  );
  b.circle(...P(0.995, 0.225), 0.0075, col);
}
