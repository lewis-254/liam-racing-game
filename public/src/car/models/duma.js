// Duma, the cheetah. A low open-wheeler with a long thin nose, a raised head of an airbox with two round ears, and spots that thin out toward the nose.
import {
  Net,
  fromFront,
  fromTop,
  oval,
  poly,
  recess,
  roundLamp,
  mirrors,
  pipe,
  plate,
  plateArt,
  wing,
  driver,
  egg,
  sheet,
  rim,
  fill,
  fillet,
  inset,
  lerp,
  sat,
  smooth,
  sticker,
  LAMP,
} from './toolkit.js';

export const dims = { length: 4.8, width: 1.96, height: 1.1, wheelbase: 2.88, track: 1.66, z0: -2.4, z1: 2.4 };
const FZ = -1.46,
  RZ = 1.42,
  FR = 0.335,
  RR = 0.365;
const SEAT = { x: -0.505, z: 0.2 }; // the egg rides in the left sidepod, out in the wind

const fromAbove = f => (x, y, z) => Math.max(f(x, z), 0.36 - y); // fromTop would cut the floor as well

export function build(k) {
  const hi = k.hi,
    size = hi ? 0.13 : 0.42,
    turn = hi ? 0.24 : 0.55,
    fine = hi ? 0.036 : 0.2;
  const skinOf = net => net.skin({ size, turn });
  k.dims = { ...dims };
  k.wheels({
    style: { rim: 'petal', color: '#2a2a30', lip: '#FFB21A', caliper: '#E0221B', size: 0.62 },
    front: { r: FR, w: 0.3, x: 0.815, z: FZ },
    rear: { r: RR, w: 0.41, x: 0.77, z: RZ },
  });
  k.openWheels();

  // ── the long body: a thin nose that grows into the tub and runs out to the gearbox ──
  const body = new Net({
    lines: ['belly', 'keel', 'flank', 'edge', 'deck', 'centre'],
    wrap: 'front',
    crease: { edge: 0.35, keel: 0.3 },
    rows: [
      [-2.36, [0, 0.255, 0.03], [0, 0.262, 0.01], [0, 0.3, 0], [0, 0.325, 0.01], [0, 0.345, 0.04], [0, 0.352, 0.07]],
      [-2.33, [0, 0.245, 0.03], [0.075, 0.25, 0.01], [0.115, 0.3, 0], [0.105, 0.345, 0.01], [0.06, 0.368, 0.04], [0, 0.376, 0.06]],
      [-2.12, [0, 0.225], [0.115, 0.23], [0.165, 0.3], [0.155, 0.385], [0.09, 0.418], [0, 0.425]],
      [-1.72, [0, 0.2], [0.15, 0.205], [0.205, 0.31], [0.195, 0.44], [0.115, 0.478], [0, 0.486]],
      [-1.3, [0, 0.17], [0.185, 0.175], [0.25, 0.32], [0.235, 0.505], [0.145, 0.55], [0, 0.56]],
      [-0.9, [0, 0.13], [0.23, 0.135], [0.305, 0.33], [0.29, 0.565], [0.185, 0.62], [0, 0.634]],
      [-0.55, [0, 0.11], [0.28, 0.115], [0.365, 0.33], [0.35, 0.605], [0.24, 0.662], [0, 0.676]],
      [0, [0, 0.1], [0.31, 0.11], [0.4, 0.35], [0.375, 0.625], [0.26, 0.682], [0, 0.695]],
      [0.45, [0, 0.1], [0.31, 0.11], [0.39, 0.36], [0.36, 0.625], [0.25, 0.69], [0, 0.7]],
      [0.95, [0, 0.11], [0.27, 0.12], [0.34, 0.35], [0.3, 0.575], [0.2, 0.64], [0, 0.66]],
      [1.45, [0, 0.14], [0.2, 0.15], [0.26, 0.33], [0.225, 0.505], [0.15, 0.555], [0, 0.57]],
      [1.9, [0, 0.18], [0.135, 0.19], [0.175, 0.32], [0.155, 0.44], [0.1, 0.475], [0, 0.485]],
      [2.06, [0, 0.2], [0.12, 0.205], [0.155, 0.32], [0.14, 0.42], [0.09, 0.45], [0, 0.458]],
    ],
  });
  let skin = skinOf(body);
  // the cockpit: a padded lip and dark walls
  const cockpit = skin.cut(
    fromAbove(
      poly([
        [-0.1, -0.66],
        [0.13, -0.64, 0.08],
        [0.262, -0.36, 0.12],
        [0.272, 0.2, 0.1],
        [-0.1, 0.24],
      ]),
    ),
    fine,
  );
  skin = cockpit.out;
  for (const l of cockpit.loops)
    k.mat('black').skin(
      rim(
        l,
        [
          [0, 0],
          [-0.004, -0.016],
          [0.014, -0.018],
          [0.022, 0.02],
          [0.026, 0.3],
        ],
        { dir: [0, -1, 0] },
      ),
    );
  k.mat('dark').skin(
    sheet(
      [
        [
          [0, 0.36, -0.75],
          [0.3, 0.36, -0.75],
        ],
        [
          [0, 0.36, 0.3],
          [0.3, 0.36, 0.3],
        ],
      ],
      { flip: true },
    ),
  );
  k.mat('paint').skin(skin);
  // a low clear screen that lifts the wind over the driver
  if (hi) {
    const foot = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * 1.45,
        x = 0.285 * Math.sin(a),
        z = -0.36 - 0.33 * Math.cos(a),
        p = skin.top(x, z);
      return [x, (p ? p[1] : 0.66) - 0.004, z];
    });
    const screen = sheet([
      foot,
      foot.map(([x, y, z]) => [x * 0.97, y + 0.05, z + 0.04]),
      foot.map(([x, y, z], i) => [x * 0.93, y + lerp(0.095, 0.03, (i / 12) ** 2), z + 0.085]),
    ]);
    k.mat('glass').skin(screen).skin(screen.clone().flip());
  }
  k.tally('body');

  // ── the head: airbox over the driver, falling away into a spine ──
  const cowl = new Net({
    lines: ['base', 'neck', 'cheek', 'brow', 'centre'],
    crease: { brow: 0.1 },
    rows: [
      [0.17, [0.235, 0.64, 0.03], [0.205, 0.78, 0.02], [0.18, 0.93, 0], [0.115, 1.035, -0.02], [0, 1.06, -0.03]],
      [0.42, [0.285, 0.62], [0.24, 0.77], [0.195, 0.93], [0.115, 1.035], [0, 1.062]],
      [0.8, [0.27, 0.58], [0.215, 0.72], [0.165, 0.865], [0.095, 0.96], [0, 0.985]],
      [1.2, [0.225, 0.52], [0.165, 0.64], [0.115, 0.755], [0.062, 0.83], [0, 0.85]],
      [1.6, [0.165, 0.46], [0.11, 0.555], [0.07, 0.645], [0.036, 0.7], [0, 0.715]],
      [1.92, [0.115, 0.42], [0.07, 0.485], [0.042, 0.55], [0.022, 0.59], [0, 0.6]],
    ],
  });
  k.mat('paint').skin(skinOf(cowl));
  const front = cowl.across(0, { n: hi ? 26 : 8 }).map(p => p.slice(0, 3)),
    faceZ = (x, y) => 0.17 - 0.03 * sat((y - 0.9) / 0.16) + 0.03 * sat((0.8 - y) / 0.16);
  const lip = inset(front, 0.016).map(p => [p[0], p[1], faceZ(p[0], p[1]) - 0.012]),
    mouth = oval(0, 0.945, 0.118, 0.072);
  k.mat('paint').skin(sheet([front, lip]));
  const face = fill(lip, { depth: (x, y) => faceZ(x, y) - 0.012, nx: hi ? 7 : 3, flip: true });
  k.mat('gloss').skin(recess(k, face, fromFront(mouth), { dir: [0, 0, 1], depth: 0.14, floor: 'mesh', size: 0.05, edge: 'gloss' }).skin);
  k.mat('cloth', { color: '#2b2530' }).box(0.24, 0.16, 0.06, { y: 0.7, z: 0.15, base: true, bevel: hi ? 0.02 : 0 });
  // two round ears, black behind like a cheetah's
  const seg = hi ? 18 : 7;
  k.pair(() =>
    k.group({ x: 0.138, y: 1.052, z: 0.36, rz: -0.62, rx: -0.1, s: [1, 1.15, 1] }, () => {
      k.mat('black').lathe(
        [
          [0.064, -0.002],
          [0.06, 0.01],
          [0.044, 0.019],
          [0, 0.025],
        ],
        { seg, rx: Math.PI / 2 },
      );
      k.mat('paint').lathe(
        [
          [0, 0.01],
          [0.04, 0.004],
          [0.056, -0.012],
          [0.063, -0.013],
          [0.064, -0.002],
        ],
        { seg, rx: Math.PI / 2 },
      );
    }),
  );
  k.tally('head');

  // ── sidepods: a deep mouth, then a waist drawn in ahead of the back wheels ──
  const pod = new Net({
    lines: ['under', 'sill', 'side', 'edge', 'deck', 'in'],
    crease: { edge: 0.45, sill: 0.5 },
    rows: [
      [-0.42, [0.3, 0.115, 0.05], [0.6, 0.115, 0.05], [0.745, 0.3, 0.02], [0.725, 0.485, 0], [0.61, 0.545, -0.01], [0.28, 0.555, -0.02]],
      [-0.2, [0.3, 0.11], [0.63, 0.11], [0.8, 0.29], [0.78, 0.515], [0.65, 0.585], [0.28, 0.6]],
      [0.2, [0.3, 0.11], [0.64, 0.11], [0.812, 0.28], [0.78, 0.5], [0.645, 0.58], [0.28, 0.615]],
      [0.6, [0.29, 0.11], [0.59, 0.11], [0.735, 0.27], [0.69, 0.45], [0.57, 0.535], [0.27, 0.6]],
      [0.95, [0.26, 0.115], [0.46, 0.115], [0.565, 0.26], [0.52, 0.4], [0.43, 0.48], [0.23, 0.55]],
      [1.35, [0.2, 0.13], [0.3, 0.13], [0.375, 0.26], [0.35, 0.36], [0.3, 0.42], [0.18, 0.49]],
      [1.75, [0.14, 0.17], [0.19, 0.17], [0.23, 0.27], [0.22, 0.34], [0.195, 0.385], [0.13, 0.44]],
    ],
  });
  const podFront = pod.across(0, { n: hi ? 28 : 9 }).map(p => p.slice(0, 3)),
    podZ = (x, y) => -0.42 + 0.05 * sat((0.48 - y) / 0.36);
  const podLip = inset(podFront, 0.012).map(p => [p[0], p[1], podZ(p[0], p[1]) - 0.01]);
  k.mat('paint').skin(sheet([podFront, podLip]));
  const podFace = fill(podLip, { depth: (x, y) => podZ(x, y) - 0.01, nx: hi ? 8 : 4, flip: true });
  const inlet = fromFront(
    poly([
      [0.385, 0.2, 0.03],
      [0.59, 0.19, 0.05],
      [0.69, 0.31, 0.05],
      [0.672, 0.455, 0.05],
      [0.585, 0.505, 0.04],
      [0.4, 0.51, 0.04],
    ]),
  );
  k.mat('paint').skin(recess(k, podFace, inlet, { dir: [0, 0, 1], depth: 0.16, floor: 'mesh', size: 0.06 }).skin);
  const pods = skinOf(pod);
  k.mat('paint').put(pods, false);
  // the egg's own cockpit, left side only, in tan leather (rivals far away carry no egg, so theirs is closed)
  const nest = !hi ? { out: pods, loops: [] } : pods.cut(fromAbove(oval(-SEAT.x, SEAT.z, 0.165, 0.235)), fine);
  k.put(nest.out, true);
  for (const l of nest.loops)
    k.mat('cloth', { color: '#8a4f24', rough: 0.7 }).put(
      rim(
        l,
        [
          [0, 0],
          [-0.006, -0.022],
          [0.012, -0.032],
          [0.03, -0.014],
          [0.034, 0.2],
        ],
        { dir: [0, -1, 0] },
      ),
      true,
    );
  if (hi) k.mat('dark').box(0.4, 0.02, 0.54, { x: SEAT.x, y: 0.36, z: SEAT.z });
  k.tally('pods');

  // ── floor and diffuser ──
  const flat = [
      [-0.6, 0.24, 0.04],
      [-0.44, 0.74, 0.08],
      [0.72, 0.8, 0.1],
      [1.0, 0.52, 0.1],
      [1.8, 0.5, 0.02],
    ],
    half = flat.map(([z, x, r]) => [x, z, r]);
  k.mat('black').slab(
    fillet(
      [
        ...half,
        ...half
          .slice()
          .reverse()
          .map(([x, z, r]) => [-x, z, r]),
      ],
      0,
      hi ? 0.3 : 0.8,
    ),
    0.022,
    { rx: Math.PI / 2, y: 0.098 },
  );
  const N = hi ? 6 : 2,
    ramp = Array.from({ length: N + 1 }, (_, i) => [0, 0.25, 0.5].map(x => [x, 0.085 + 0.185 * (i / N) ** 1.6, lerp(1.72, 2.22, i / N)]));
  k.mat('black')
    .skin(sheet(ramp))
    .skin(sheet(ramp, { flip: true }));
  for (const x of hi ? [0.28, 0.5] : [0.5])
    k.pair(() =>
      k.group({ x, ry: -Math.PI / 2 }, () =>
        k.slab(
          [
            [1.7, 0.075],
            [2.18, 0.135],
            [2.22, 0.272],
            [2.06, 0.185],
            [1.9, 0.118],
          ],
          0.012,
        ),
      ),
    );

  // ── wings ──
  wing(k, {
    y: 0.15,
    z: -2.17,
    w: 1.86,
    chord: 0.3,
    thick: 0.03,
    angle: 0.1,
    bow: -0.012,
    flap: 0.24,
    ends: [0.24, 0.44],
    endMat: 'paint',
    mat: 'paint',
    stays: [0.085],
    stayY: 0.28,
  });
  wing(k, { y: 0.925, z: 2.08, w: 1.34, chord: 0.34, thick: 0.04, angle: 0.12, ends: null, mat: 'paint' });
  wing(k, { y: 1.03, z: 2.3, w: 1.34, chord: 0.19, thick: 0.022, angle: 0.88, ends: null, mat: 'paint' }); // the flap: its back is what the player reads
  wing(k, { y: 0.625, z: 2.17, w: 1.34, chord: 0.17, thick: 0.024, angle: 0.25, ends: null, mat: 'black' });
  const board = fillet(
    [
      [1.86, 0.56, 0.06],
      [1.98, 0.43, 0.03],
      [2.32, 0.43, 0.04],
      [2.385, 0.74, 0.2],
      [2.385, 1.085, 0.05],
      [1.9, 1.045, 0.05],
    ],
    0,
    hi ? 0.25 : 0.8,
  );
  k.pair(() => k.mat('paint').group({ x: 0.69, ry: -Math.PI / 2 }, () => k.slab(board, 0.012, hi ? { bevel: 0.003 } : {})));
  // the cheetah's tail: a ringed fin that swings up to hold the wing
  const tail = fillet(
    [
      [0.95, 0.84],
      [1.3, 0.815, 0.5],
      [1.7, 0.72, 0.4],
      [1.94, 0.8, 0.2],
      [2.02, 0.925],
      [2.16, 0.905],
      [2.1, 0.72, 0.2],
      [1.99, 0.62, 0.1],
      [1.9, 0.53],
      [1.5, 0.6],
      [0.95, 0.78],
    ],
    0,
    0.2,
  );
  k.mat('paint').group({ x: 0.011, ry: -Math.PI / 2 }, () => k.slab(tail, 0.022, hi ? { bevel: 0.006 } : {}));
  k.tally('wings');

  // ── back end: gearbox, exhaust and one rain lamp, shaped like a paw ──
  const end = body.across(12, { n: hi ? 22 : 8 }).map(p => p.slice(0, 3));
  k.mat('black').skin(fill(end, { depth: () => 2.055 }));
  k.mat('black').box(0.25, 0.25, 0.1, { y: 0.2, z: 2.1, bevel: 0.02 });
  k.group({ y: 0.315, z: 2.152, s: 1.5 }, () => {
    k.mat('lensRed', { lamp: LAMP.brake, kind: 0 });
    k.lathe(
      [
        [0.047, -0.004],
        [0.044, 0.008],
        [0.022, 0.014],
        [0, 0.016],
      ],
      { seg: hi ? 16 : 8, rx: Math.PI / 2, s: [1.12, 0.88, 1], y: -0.018 },
    );
    for (const [x, y, r] of [
      [-0.055, 0.026, 0.015],
      [-0.02, 0.05, 0.017],
      [0.02, 0.05, 0.017],
      [0.055, 0.026, 0.015],
    ]) {
      k.mat('lensRed', { kind: 0 }).lathe(
        [
          [r, -0.004],
          [r * 0.9, 0.008],
          [0, 0.012],
        ],
        { seg: hi ? 10 : 6, rx: Math.PI / 2, x, y, s: [1, 1.2, 1] },
      );
    }
  });
  plate(k, { y: 0.15, z: 2.215, w: 0.4, h: 0.1, rx: 0.1, deep: 0.12 });
  k.lampAt('tail', 0, 0.32, 2.18);
  pipe(k, { x: 0, y: 0.52, z: 2.21, r: 0.056, len: 0.42 });
  k.tally('tail');

  // ── eyes on the nose ──
  k.pair(() => {
    const p = skin.top(0.128, -1.8);
    if (p) roundLamp(k, { at: p, lean: 0.8, r: 0.046, kind: 'head' });
  });
  for (const s of [-1, 1]) k.lampAt('head', s * 0.14, 0.46, -1.9);

  // ── suspension you can see working ──
  const arm = (axle, at, hub, r = 0.013, color = '#1c1c21') => k.link({ axle, at, hub, r, color });
  arm('front', [0.13, 0.42, FZ - 0.22], [-0.15, 0.115, 0]);
  arm('front', [0.17, 0.47, FZ + 0.24], [-0.15, 0.115, 0]);
  arm('front', [0.13, 0.225, FZ - 0.24], [-0.15, -0.115, 0], 0.015);
  arm('front', [0.17, 0.215, FZ + 0.3], [-0.15, -0.115, 0], 0.015);
  arm('front', [0.2, 0.3, FZ - 0.1], [-0.15, 0.01, -0.11], 0.01);
  arm('front', [0.17, 0.48, FZ + 0.02], [-0.15, -0.09, 0], 0.014, '#C8923A');
  arm('rear', [0.22, 0.47, RZ - 0.34], [-0.2, 0.13, 0], 0.015);
  arm('rear', [0.15, 0.44, RZ + 0.3], [-0.2, 0.13, 0], 0.015);
  arm('rear', [0.24, 0.21, RZ - 0.4], [-0.2, -0.13, 0], 0.017);
  arm('rear', [0.14, 0.22, RZ + 0.34], [-0.2, -0.13, 0], 0.017);
  arm('rear', [0.16, 0.34, RZ], [-0.19, 0, 0], 0.026, '#8d9198');
  k.link({ axle: 'rear', at: [0.17, 0.57, RZ - 0.1], hub: [-0.21, -0.06, -0.02], r: 0.028, coil: true, color: '#C8923A' });

  // ── people and fittings ──
  mirrors(k, { x: 0.35, y: 0.61, z: -0.52, w: 0.13, h: 0.065, d: 0.08, out: 0.16, up: 0.05 });
  driver(k, { x: 0, y: 0.545, z: -0.06, wheel: [0, 0.6, -0.42], wheelR: 0.12, stripe: '#FFB21A', stripe2: '#17130F' });
  if (hi) k.mat('black').torus(0.12, 0.014, { y: 0.6, z: -0.42, rx: -0.35, seg: 18 });
  egg(k, { x: SEAT.x, y: 0.64, z: SEAT.z, s: 1 });
  k.tally('people');

  k.livery(d => paintCheetah(d));
}

// Spots on a loose honeycomb, pushed about a little. scale(a, b) gives their size at a place, 0 leaves a place clean.
const noise = (i, j, n = 0) => {
  const s = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function spots(b, [a0, a1], [b0, b1], step, scale, color) {
  for (let j = 0, y = b0; y <= b1; j++, y += step * 0.82)
    for (let i = 0, x = a0 + ((j % 2) * step) / 2; x <= a1; i++, x += step) {
      const px = x + (noise(i, j) - 0.5) * step * 0.42,
        py = y + (noise(i, j, 1) - 0.5) * step * 0.42,
        r = scale(px, py) * step * lerp(0.19, 0.3, noise(i, j, 2));
      if (r < 0.006) continue;
      const spin = noise(i, j, 3) * 6.28,
        long = lerp(1, 1.35, noise(i, j, 4));
      const pts = Array.from({ length: 6 }, (_, q) => {
        const a = (q / 6) * Math.PI * 2,
          w = r * lerp(0.86, 1.14, noise(i + q, j, 5));
        return [Math.cos(a) * w * long, Math.sin(a) * w];
      });
      b.blob(
        pts.map(([u, v]) => [px + u * Math.cos(spin) - v * Math.sin(spin), py + u * Math.sin(spin) + v * Math.cos(spin)]),
        color,
        { n: 4 },
      );
    }
}

function paintCheetah(d) {
  const ink = d.second,
    cream = '#FFF3D6',
    dark = '#131215',
    step = 0.115,
    thin = z => smooth(-2.0, 0.4, z);
  const plateAt = { z: 0.8, y: 0.7, r: 0.13 }; // the number on the engine cover
  d.side(b => {
    b.poly(
      [
        [-2.5, 0],
        [2.5, 0],
        [2.5, 0.2],
        [0.9, 0.175],
        [-0.5, 0.2],
        [-1.6, 0.25],
        [-2.5, 0.27],
      ],
      cream,
    );
    spots(
      b,
      [-1.9, 2.4],
      [0.24, 1.12],
      step,
      (z, y) => {
        const number = Math.hypot(z - plateAt.z, y - plateAt.y) < plateAt.r + 0.04,
          rings = z > 1.45 && z < 1.88 && y > 0.72;
        return number || rings ? 0 : z > 1.88 ? 1.35 : thin(z) * lerp(1, 0.72, smooth(0.9, 1.5, z));
      },
      ink,
    );
    for (const [z, w] of [
      [1.52, 0.05],
      [1.66, 0.06],
      [1.8, 0.07],
    ])
      b.poly(
        [
          [z, 0.722],
          [z + w, 0.722],
          [z + w + 0.01, 0.9],
          [z + 0.01, 0.9],
        ],
        ink,
      ); // rings on the tail
    b.poly(
      [
        [1.84, 0.3],
        [2.5, 0.3],
        [2.5, 0.69],
        [1.84, 0.615],
      ],
      ink,
    ).poly(
      [
        [1.84, 0.615],
        [2.5, 0.69],
        [2.5, 0.722],
        [1.84, 0.645],
      ],
      cream,
    ); // end plates
    sticker(b, 'murram', 2.17, 0.555, 0.05);
    b.poly(
      [
        [-2.5, 0],
        [-1.9, 0],
        [-1.9, 0.212],
        [-2.5, 0.212],
      ],
      ink,
    ).poly(
      [
        [-2.5, 0.085],
        [-1.9, 0.085],
        [-1.9, 0.108],
        [-2.5, 0.108],
      ],
      cream,
    ); // front wing ends
    b.circle(plateAt.z, plateAt.y, plateAt.r, cream).text(d.number, plateAt.z, plateAt.y, 0.13, dark);
  });
  d.top(b => {
    spots(b, [-1, 1], [-1.95, 2.4], step, (x, z) => thin(z) * (z > 1.86 ? 1 : lerp(1, 0.72, smooth(0.9, 1.5, z))), ink);
    for (const s of [-1, 1])
      b.strand(
        [
          [s * 0.15, -1.6, 0.004],
          [s * 0.14, -1.7, 0.08],
          [s * 0.128, -1.81, 0.118],
          [s * 0.116, -1.92, 0.07],
          [s * 0.09, -2.1, 0.046],
          [s * 0.06, -2.4, 0.042],
        ],
        dark,
      );
  });
  d.front(b => {
    for (const s of [-1, 1])
      b.strand(
        [
          [s * 0.06, 0.4, 0.03],
          [s * 0.055, 0.33, 0.03],
          [s * 0.02, 0.28, 0.02],
        ],
        dark,
      );
    b.blob(
      [
        [-0.045, 0.345],
        [0, 0.352],
        [0.045, 0.345],
        [0.03, 0.318],
        [0, 0.305],
        [-0.03, 0.318],
      ],
      dark,
    ); // the wet black nose
  });
  d.rear(b => {
    spots(b, [-1, 1], [0.2, 0.93], step, () => 0.72, ink);
    b.poly(
      [
        [-0.7, 0.945],
        [0.7, 0.945],
        [0.7, 1.2],
        [-0.7, 1.2],
      ],
      d.main,
    ).text('DUMA', 0, 1.032, 0.118, ink, { squash: 1.7 });
    plateArt(b, d, { y: 0.15, w: 0.4, h: 0.1 });
  });
}
