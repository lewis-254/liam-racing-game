// The stand-in: a plain, friendly body in the right size for each car, worn until its own file is drawn. Also a small example of the toolkit at work.
import { Net, fromSide, poly, arches, roundLamp, pipe, plate, plateArt, cabin, driver, egg, sweep, light, smooth } from './toolkit.js';

// half width, half length, height, tyre radius, ground clearance, where the windscreen starts and the cabin ends (fractions of half length), how far the screens lean
const SHAPES = {
  swala: { w: 0.95, l: 1.75, h: 1.4, r: 0.38, lift: 0.3, cowl: -0.3, back: 0.62, rake: 0.42 },
  kifaru: { w: 1.04, l: 2.35, h: 1.34, r: 0.37, lift: 0.2, cowl: -0.26, back: 0.8, rake: 0.55 },
  tembo: { w: 1.08, l: 2.3, h: 1.95, r: 0.47, lift: 0.42, cowl: -0.42, back: 0.97, rake: 0.34 },
  duma: { w: 0.98, l: 2.4, h: 1.05, r: 0.35, lift: 0.11, cowl: -0.28, back: 0.6, rake: 0.6 },
  nganya: { w: 1.02, l: 2.4, h: 2.1, r: 0.41, lift: 0.3, cowl: -0.87, back: 0.97, rake: 0.26 },
  heroe: { w: 0.98, l: 2.45, h: 1.16, r: 0.34, lift: 0.14, cowl: -0.32, back: 0.86, rake: 0.62 },
  kivuli: { w: 1.0, l: 2.25, h: 1.12, r: 0.35, lift: 0.12, cowl: -0.4, back: 0.8, rake: 0.66 },
  yai: { w: 0.85, l: 1.35, h: 1.42, r: 0.3, lift: 0.18, cowl: -0.72, back: 0.9, rake: 0.4 },
};
const shape = id => SHAPES[Object.keys(SHAPES).find(n => id.startsWith(n))] || SHAPES.kifaru;
export const dimsFor = id => {
  const S = shape(id);
  return { length: S.l * 2, width: S.w * 2, height: S.h, wheelbase: S.l * 1.2, track: S.w * 2 - 0.28, z0: -S.l, z1: S.l };
};

export function build(k) {
  const hi = k.hi,
    { w, l, h, r, lift, cowl, back, rake } = shape(k.id),
    a = l * 0.6,
    b = Math.max(lift + (h - lift) * (h > 1.6 ? 0.46 : 0.54), r * 2 + 0.1),
    size = hi ? 0.16 : 0.4,
    turn = hi ? 0.26 : 0.5,
    low = lift + 0.02,
    mid = (lift + b) / 2;
  k.dims = dimsFor(k.id);
  k.wheels({
    style: { rim: h > 1.6 ? 'steel' : 'petal', color: h > 1.6 ? '#d8d2c4' : '#b9bcc2' },
    front: { r, w: 0.22, x: w - 0.13, z: -a },
    rear: { r, w: 0.25, x: w - 0.14, z: a },
  });
  // body: a rounded tub, a little narrower at the ends
  const row = (z, q, y0, y1) => [z, [q * 0.94 * w, y0], [q * w, mid], [q * 0.985 * w, y1 - 0.06], [q * 0.84 * w, y1], [0, y1 + 0.025]],
    end = (z, y0, y1) => [z, [0, y0], [0, mid], [0, y1 - 0.07], [0, y1 - 0.02], [0, y1]];
  const body = new Net({
    lines: ['sill', 'waist', 'edge', 'deck', 'centre'],
    wrap: 'both',
    crease: { edge: 0.5 },
    rows: [
      end(-l, low + 0.05, b - 0.1),
      row(-l + 0.03, 0.62, low + 0.05, b - 0.1),
      row(-l + 0.22, 0.94, low, b - 0.07),
      row(-a, 1, low, b),
      row(-a * 0.3, 0.97, low, b),
      row(a * 0.4, 0.97, low, b),
      row(a, 1, low, b + 0.02),
      row(l - 0.2, 0.95, low + 0.02, b + 0.02),
      row(l - 0.03, 0.66, low + 0.06, b),
      end(l, low + 0.06, b),
    ],
  });
  let skin = arches(k, body.skin({ size, turn }), {
    gap: 0.045,
    lift: h > 1.6 ? 0.03 : 0.01,
    flare: 0,
    front: { min: w * 0.62 },
    rear: { min: w * 0.62 },
  });
  k.mat('paint').skin(skin);
  // cabin: one curved shell with a dark band of glass all the way round
  const c0 = cowl * l,
    c1 = back * l,
    y = b - 0.03,
    rr = Math.min(rake, 0.3) * 0.8,
    ring = (z, q, zt) => [
      0,
      [q * 0.86 * w, y, z],
      [q * 0.8 * w, b + 0.06, z + (zt - z) * 0.15],
      [q * 0.7 * w, h - 0.07, zt],
      [q * 0.52 * w, h - 0.01, zt],
      [0, h, zt],
    ];
  const top = new Net({
    lines: ['base', 'belt', 'cant', 'roof', 'centre'],
    wrap: 'both',
    crease: { cant: 0.4 },
    rows: [
      [
        0,
        [0, y, c0 - 0.05],
        [0, b + 0.05, c0 + rake * 0.1],
        [0, h - 0.07, c0 + rake],
        [0, h - 0.02, c0 + rake + 0.06],
        [0, h - 0.01, c0 + rake + 0.1],
      ],
      ring(c0 + 0.03, 0.72, c0 + rake + 0.04),
      ring(c0 + 0.22, 1, c0 + rake + 0.16),
      ring((c0 + c1) / 2, 1, (c0 + c1) / 2),
      ring(c1 - 0.2, 1, c1 - rr - 0.12),
      ring(c1 - 0.03, 0.74, c1 - rr - 0.03),
      [0, [0, y, c1], [0, b + 0.05, c1 - rr * 0.1], [0, h - 0.07, c1 - rr], [0, h - 0.02, c1 - rr - 0.05], [0, h - 0.01, c1 - rr - 0.08]],
    ],
  });
  const cut = top.skin({ size, turn }).cut((x, yy, z) => Math.max(b + 0.055 - yy, yy - (h - 0.105)), hi ? 0.07 : 0.2);
  k.skin(cut.out);
  const glass = cut.in.cut((x, yy, z, u, v) => 0.055 - Math.abs(z - (c0 + c1) / 2 + 0.1), hi ? 0.06 : 0);
  k.mat('gloss').skin(glass.in);
  k.mat('glass').skin(glass.out.offset(-0.004));
  // lamps, bumpers, plate, exhaust
  const ly = b - 0.17,
    lx = w * 0.66;
  for (const [side, kind, f] of [
    ['rear', 'tail', 1],
    ['front', 'head', -1],
  ]) {
    const p = skin[side](lx, ly - (f < 0 ? 0.06 : 0)) || [lx, ly, f * l, 0, 0, f];
    k.pair(() => roundLamp(k, { at: p, z: f * 0.006, r: 0.075, kind }));
    for (const s of [-1, 1]) k.lampAt(kind, s * p[0], p[1], p[2]);
  }
  k.mat('black')
    .skin(
      sweep(body.along('sill', { v: [0, 2.4], n: hi ? 16 : 6 }), [
        [-0.05, -0.05],
        [0.035, -0.045],
        [0.04, 0.03],
        [0, 0.05],
      ]),
    )
    .skin(
      sweep(body.along('sill', { v: [6.6, 9], n: hi ? 16 : 6 }), [
        [-0.05, -0.05],
        [0.035, -0.045],
        [0.04, 0.03],
        [0, 0.05],
      ]),
    )
    .skin(
      sweep(body.along('sill', { v: [3.75, 5.3], n: hi ? 8 : 3 }), [
        [-0.05, -0.05],
        [0.03, -0.045],
        [0.035, 0.02],
        [0, 0.04],
      ]),
    );
  const pz = (skin.rear(0, mid + 0.02) || [0, 0, l])[2];
  plate(k, { y: mid + 0.02, z: pz + 0.004 });
  pipe(k, { x: w * 0.42, y: low + 0.01, z: l - 0.02, r: 0.04 });
  if (hi) {
    const sy = b - 0.42;
    cabin(k, {
      floor: lift + 0.04,
      seatY: sy,
      seatZ: 0.1,
      dashZ: Math.max(c0 + rake * 0.55 + 0.1, 0.7 - l),
      dashY: b - 0.02,
      dashW: w * 1.36,
      back: c1 - 0.25,
      half: w * 0.78,
      belt: b - 0.09,
      hoop: { z: Math.min(0.5, c1 - rr - 0.1), y: h - 0.1, w: w * 0.6, foot: w * 0.72 },
      bar: false,
    });
    const dy = Math.min(b - 0.1, h - 0.52);
    driver(k, { x: 0.35, y: dy, z: 0.1, wheel: [0.35, dy + 0.05, -0.3] });
  }
  egg(k, { x: -0.35, y: Math.min(b + 0.1, h - 0.28), z: 0.12 });
  k.livery(d => {
    const trim = light(d.main) ? '#17153B' : '#FFFDF6',
      y0 = b - 0.13;
    d.side(q => {
      q.poly(
        [
          [-l, y0 - 0.05],
          [l, y0 - 0.05],
          [l, y0 + 0.02],
          [-l, y0 + 0.02],
        ],
        d.second,
      ).poly(
        [
          [-l, y0 - 0.075],
          [l, y0 - 0.075],
          [l, y0 - 0.062],
          [-l, y0 - 0.062],
        ],
        trim,
      );
      q.circle(-0.02, mid + 0.02, 0.17, '#FFFDF6').text(d.number, -0.02, mid + 0.02, 0.19, '#17153B');
      q.gap([
        [-0.52, low],
        [-0.52, h - 0.1],
      ]).gap([
        [0.52, low],
        [0.52, h - 0.1],
      ]);
    });
    const over = [
      [-0.16, y0],
      [0.16, y0],
      [0.16, h + 0.1],
      [-0.16, h + 0.1],
    ];
    d.top(q =>
      q.poly(
        [
          [-0.16, -l],
          [0.16, -l],
          [0.16, l],
          [-0.16, l],
        ],
        d.second,
      ),
    );
    d.rear(q => {
      q.poly(over, d.second).poly(
        [
          [-w, y0 - 0.05],
          [w, y0 - 0.05],
          [w, y0 + 0.02],
          [-w, y0 + 0.02],
        ],
        d.second,
      );
      plateArt(q, d, { y: mid + 0.02 });
    });
    d.front(q =>
      q.poly(over, d.second).poly(
        [
          [-w, y0 - 0.05],
          [w, y0 - 0.05],
          [w, y0 + 0.02],
          [-w, y0 + 0.02],
        ],
        d.second,
      ),
    );
  });
}
