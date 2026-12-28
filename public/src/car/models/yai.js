// Yai, the egg. A golden egg in a red egg cup, on four wheels that are far too small for it.
// Round windows, a curtain, a crack for a trim line, and a wind-up key in the tail that really turns. It wobbles, because eggs do.
import * as THREE from 'three';
import {
  CarKit,
  Net,
  fromSide,
  fromFront,
  circle,
  oval,
  rim,
  sweep,
  sheet,
  roundLamp,
  pipe,
  plate,
  plateArt,
  cabin,
  driver,
  egg,
  light,
  clamp,
  LAMP,
} from './toolkit.js';

export const dims = { length: 2.7, width: 1.7, height: 1.42, wheelbase: 1.62, track: 1.42, z0: -1.35, z1: 1.35 };
const FZ = -0.81,
  RZ = 0.81,
  R = 0.27,
  WX = 0.715;

// ── the shape of an egg ──
const NOSE = -1.17,
  TAIL = 1.07,
  WIDE = 0.75,
  UP = 0.82,
  DOWN = 0.42;
/** Half a section through the egg at t (-1 nose, 1 tail): how fat it is there, and the height of its axis. The blunt end is at the back. */
const fat = t => (Math.sqrt(Math.max(0, 1 - t * t)) * (1 + 0.17 * t)) / 1.015,
  axis = t => 0.6 + 0.03 * t;
/** A point on the egg: a is the angle round it, -90 degrees under the keel, 0 at the widest, 90 on top. grow lets the cage stand clear of the skin. */
const onEgg = (t, a, grow = 1) => {
  const f = fat(t) * grow,
    s = Math.sin(a);
  return [WIDE * f * Math.cos(a) * (1 - 0.09 * Math.max(0, s)), axis(t) + (s > 0 ? UP : DOWN) * f * s];
};

export function build(k) {
  const hi = k.hi,
    size = hi ? 0.115 : 0.3,
    turn = hi ? 0.19 : 0.42,
    seg = hi ? 26 : 10;
  k.dims = { ...dims };
  k.wheels({
    style: { rim: 'steel', color: '#FFFDF6', caliper: '#E0221B', size: 0.6, cap: 'chrome' },
    front: { r: R, w: 0.15, x: WX, z: FZ },
    rear: { r: R, w: 0.17, x: WX, z: RZ },
  });

  // ── the shell ──
  const ANGLES = [-90, -56, -22, 4, 26, 48, 70, 90].map(a => (a * Math.PI) / 180),
    ROWS = 11;
  const shell = new Net({
    lines: ['keel', 'low', 'under', 'wide', 'up', 'high', 'crown', 'centre'],
    wrap: 'both',
    rows: Array.from({ length: ROWS }, (_, j) => {
      const t = -Math.cos((j / (ROWS - 1)) * Math.PI);
      return [
        NOSE + ((t + 1) / 2) * (TAIL - NOSE),
        ...ANGLES.map((a, i) => {
          const p = onEgg(t, a, 1.04);
          return i === 0 || i === 7 ? [0, p[1]] : p;
        }),
      ];
    }),
  });
  let skin = shell.skin({ size, turn }).cut((x, y) => y - 0.42).out; // the cup hides the rest
  // round windows, each in a chrome ring
  const window = (f, lift = 0.004) => {
    const c = skin.cut(f, hi ? 0.035 : 0.14);
    skin = c.out;
    k.mat('glass').skin(c.in.offset(-lift));
    for (const l of c.loops)
      k.mat('chrome').skin(
        rim(
          l,
          hi
            ? [
                [-0.016, 0.002],
                [-0.012, -0.012],
                [-0.002, -0.016],
                [0.008, -0.01],
                [0.012, 0.012],
              ]
            : [
                [-0.014, 0.002],
                [0, -0.014],
                [0.012, 0.01],
              ],
        ),
      );
  };
  window(fromFront(oval(0, 0.955, 0.47, 0.255), 0));
  window(fromSide(circle(0.02, 0.955, 0.245)));
  window(fromSide(circle(0.545, 0.93, 0.115)));
  const back = circle(0, 1.005, 0.215);
  window((x, y, z) => Math.max(back(x, y), -z));
  k.mat('paint', { metal: 0.14, rough: 0.34 }).skin(skin);
  k.tally('shell');
  crack(k, shell);

  // ── the cup it sits in ──
  const T = [-1, -0.95, -0.82, -0.55, -0.2, 0.2, 0.55, 0.82, 0.95, 1],
    cup = new Net({
      lines: ['floor', 'foot', 'belly', 'lip', 'in'],
      wrap: 'both',
      mirror: false,
      crease: { lip: 0.8, foot: 0.6 },
      rows: T.map(t => {
        const z = NOSE + ((t + 1) / 2) * (TAIL - NOSE),
          end = Math.abs(t) === 1,
          w = (y, part, out) => [end ? 0 : WIDE * fat(t) * part + out, y, Math.sign(t) * Math.abs(t) ** 6 * (out - (1 - part) * 0.22)];
        return [z, w(0.165, 0.55, 0), w(0.17, 0.74, 0), w(0.3, 0.95, 0.025), w(0.455, 0.95, 0.045), w(0.46, 0.95, -0.01)];
      }),
    });
  k.mat('second').skin(cup.skin({ size, turn: turn * 1.4 }));
  k.mat('chrome').skin(
    sweep(cup.along('lip', { n: hi ? 60 : 18 }), [
      [-0.004, -0.014],
      [0.012, -0.01],
      [0.016, 0.002],
      [0.008, 0.014],
      [-0.006, 0.014],
    ]),
  );
  k.mat('dark').skin(
    sheet(
      [-0.8, 0, 0.8].map(z => [
        [0, 0.168, z],
        [0.36, 0.168, z],
      ]),
      { flip: true },
    ),
  );
  k.tally('cup');
  for (const z of [FZ, RZ]) mudguard(k, z);

  // ── lamps, plate, pipe ──
  k.pair(() => {
    const zr = RZ + R + 0.055;
    k.mat('second').ball(0.088, { x: 0.47, y: 0.6, z: -1.045, s: [1, 1, 1.2], seg });
    roundLamp(k, { x: 0.47, y: 0.6, z: -1.165, r: 0.078, kind: 'head', ry: Math.PI, bezel: 'chrome' });
    roundLamp(k, { x: WX, y: 0.4, z: zr, r: 0.068, kind: 'tail', bezel: 'chrome' });
  });
  for (const s of [-1, 1]) k.lampAt('head', s * 0.47, 0.6, -1.18).lampAt('tail', s * WX, 0.4, RZ + R + 0.07);
  plate(k, { y: 0.325, z: 1.135, w: 0.4, h: 0.098 });
  pipe(k, { x: 0.27, y: 0.205, z: 1.1, r: 0.032, len: 0.24 });
  k.tally('fittings');

  // ── indoors ──
  curtain(k);
  feather(k, onEgg(0.3, Math.PI / 2)[1]);
  cabin(k, {
    floor: 0.24,
    seatY: 0.42,
    seatZ: 0.16,
    seatX: 0.25,
    dashZ: -0.55,
    dashY: 0.72,
    dashW: 0.84,
    wheelR: 0.13,
    back: 0.42,
    half: 0.4,
    belt: 0.7,
    hoop: { z: 0.42, y: 1.2, w: 0.3, foot: 0.5 },
    bar: false,
  });
  driver(k, { x: 0.25, y: 0.74, z: 0.14, wheel: [0.25, 0.76, -0.26], wheelR: 0.12 });
  egg(k, { x: -0.25, y: 0.82, z: 0.14 });
  k.tally('cabin');

  k.extra(windUpKey(k)).onSet(move);
  k.livery(d => {
    const ink = '#17153B',
      chalk = '#FFFDF6';
    d.side(b => {
      freckles(b, 1, light(d.main));
      b.circle(-0.455, 0.8, 0.112, light(d.main) ? ink : chalk)
        .circle(-0.455, 0.8, 0.103, chalk)
        .text(d.number, -0.455, 0.8, 0.1, ink);
      b.gap([
        [-0.3, 0.5],
        [-0.3, 1.0, 0.2],
        [-0.16, 1.26, 0.2],
        [0.2, 1.26, 0.2],
        [0.34, 1.0, 0.2],
        [0.34, 0.5],
      ]);
    });
    d.top(b => freckles(b, 2, light(d.main)));
    d.rear(b => {
      freckles(b, 3, light(d.main));
      plateArt(b, d, { y: 0.325, w: 0.4, h: 0.098 });
    });
  });
}

/** Eggs have freckles. */
function freckles(b, seed, onLight) {
  let q = seed * 7919;
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const r = 0.005 + 0.015 * rnd() ** 2.5;
    b.circle(-1.1 + 2.2 * rnd(), 0.62 + 0.85 * rnd(), r, onLight ? 'rgba(122,52,8,.38)' : 'rgba(255,240,205,.30)');
  }
}

/** The trim: a crack that runs right round the shell from the keyhole, with a chrome bead laid in it. It glows as the egg warms up. */
function crack(k, shell) {
  const hi = k.hi,
    last = shell.nr - 1,
    jag = [0, -0.42, 0.24, -0.2, 0.46, -0.34, 0.14, -0.46, 0.36, -0.12, 0.44, -0.4, 0.18, -0.3, 0.4, -0.44, 0.22, -0.26, 0.34, 0],
    n = jag.length - 1;
  const at = i => {
    const u = 2.75 + jag[clamp(i, 0, n)] * 0.9,
      v = 0.03 + (last - 0.06) * (i / n + (i > 0 && i < n ? 0.012 * Math.sin(i * 5.1) : 0));
    const p = shell.point(u, v),
      q = shell.normal(u, v);
    return { p: new THREE.Vector3(...p), n: new THREE.Vector3(...q), u, v };
  };
  const line = [],
    step = hi ? 3 : 1;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < step; j++) {
      const a = at(i),
        b = at(i + 1),
        f = j / step,
        u = a.u + (b.u - a.u) * f,
        v = a.v + (b.v - a.v) * f;
      line.push({ p: new THREE.Vector3(...shell.point(u, v)), n: new THREE.Vector3(...shell.normal(u, v)) });
    }
  const e = at(n);
  line.push({ p: e.p, n: e.n });
  /** A bead along the line: section points are [across, up]. Corners are mitred, so the zigzag stays sharp. */
  const bead = section =>
    sheet(
      section.map(([w, h]) =>
        line.map((q, i) => {
          const a = line[Math.max(0, i - 1)].p,
            b = line[Math.min(line.length - 1, i + 1)].p;
          const d0 = q.p.clone().sub(a).normalize(),
            d1 = b.clone().sub(q.p).normalize();
          if (!i) d0.copy(d1);
          if (i === line.length - 1) d1.copy(d0);
          const mid = d0.clone().add(d1).normalize(),
            out = new THREE.Vector3().crossVectors(q.n, mid).normalize();
          const wide = Math.min(2.2, 1 / Math.max(0.3, mid.dot(d1)));
          return q.p
            .clone()
            .addScaledVector(out, w * wide)
            .addScaledVector(q.n, h)
            .toArray();
        }),
      ),
    );
  k.mat('plain', { color: '#6b2c04', lamp: LAMP.egg }).skin(
    bead([
      [-0.027, 0.002],
      [0.027, 0.002],
    ]),
  );
  k.mat('chrome').skin(
    bead(
      hi
        ? [
            [-0.017, 0.001],
            [-0.012, 0.011],
            [0, 0.015],
            [0.012, 0.011],
            [0.017, 0.001],
          ]
        : [
            [-0.018, 0.002],
            [0, 0.014],
            [0.018, 0.002],
          ],
    ),
  );
  k.tally('crack');
}

/** A round mudguard over a wheel, turned about its axle, with a chrome edge. */
function mudguard(k, z) {
  const hi = k.hi,
    n = hi ? 22 : 9,
    from = -1.75,
    to = 1.75;
  const PROFILE = hi
    ? [
        [0.575, 0.255],
        [0.592, 0.305],
        [0.64, 0.334],
        [0.715, 0.345],
        [0.785, 0.33],
        [0.828, 0.292],
        [0.842, 0.245],
      ]
    : [
        [0.58, 0.26],
        [0.64, 0.334],
        [0.785, 0.33],
        [0.842, 0.245],
      ];
  const arc = (x, r) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / n;
      return [x, R + r * Math.cos(a), z + r * Math.sin(a)];
    });
  k.mat('second').skin(sheet(PROFILE.map(p => arc(...p))));
  k.mat('dark', { ao: 0.5 }).skin(
    sheet(
      PROFILE.map(([x, r]) => arc(x + (x < 0.7 ? 0.006 : -0.006), r - 0.008)),
      { flip: true },
    ),
  );
  k.pair(() =>
    k
      .mat('chrome')
      .tube(
        [
          [0.3, 0.3, z],
          [0.52, 0.275, z],
          [0.66, 0.27, z],
        ],
        0.026,
        { sides: 8 },
      )
      .tube(
        [
          [0.4, 0.44, z],
          [0.52, 0.56, z],
          [0.625, 0.6, z],
        ],
        0.012,
        { sides: 6 },
      ),
  );
  k.mat('chrome').skin(
    sheet(
      [
        [0.838, 0.25],
        [0.847, 0.246],
        [0.848, 0.238],
        [0.838, 0.234],
      ].map(p => arc(...p)),
    ),
  );
  k.tally('mudguards');
}

/** Two halves of red and white cotton on a chrome rail, tied back so the driver can still see out. */
function curtain(k) {
  const z = 0.7,
    top = 1.175,
    m = k.hi ? 6 : 2;
  for (let s = 0; s < (k.hi ? 7 : 1); s++) {
    const rows = Array.from({ length: m + 1 }, (_, j) => {
      const f = j / m,
        y = top - 0.36 * f,
        w = 0.2 - 0.13 * Math.sin((Math.min(1, f * 1.35) * Math.PI) / 2) ** 1.4 + 0.05 * Math.max(0, f - 0.74) * 4;
      return Array.from({ length: 5 }, (_, i) => {
        const q = (s + i / 4) / (k.hi ? 7 : 1);
        return [0.235 - w * q, y, z + 0.012 * Math.sin(q * 26)];
      });
    });
    k.mat('cloth', { color: s % 2 ? '#FFFDF6' : '#E0221B' })
      .skin(sheet(rows))
      .skin(sheet(rows, { flip: true }));
  }
  if (k.hi) k.mat('chrome').cyl(0.007, 0.007, 0.48, { x: 0, y: top, z, rz: Math.PI / 2, seg: 6, base: false });
}

/** One long feather, stuck in the top like a flag. */
function feather(k, y0) {
  const n = k.hi ? 22 : 6,
    spine = Array.from({ length: n + 1 }, (_, i) => {
      const f = i / n;
      return [0, y0 - 0.02 + 0.4 * f - 0.05 * f * f, 0.22 + 0.08 * f + 0.24 * f * f];
    });
  // full near the quill, slim at the tip, with two places where the barbs have come apart
  const split = f => 1 - (k.hi ? 0.42 * Math.max(0, 1 - Math.abs(f - 0.44) * 22) + 0.34 * Math.max(0, 1 - Math.abs(f - 0.7) * 22) : 0);
  const wide = f => (f < 0.16 ? 0 : 0.092 * Math.sin(((f - 0.16) / 0.84) ** 0.55 * Math.PI) ** 0.75 * split(f));
  const vane = spine.map((p, i) => {
    const w = wide(i / n);
    return [
      [0, p[1], p[2]],
      [w * 0.6, p[1] + w * 0.1, p[2] + w * 0.1],
      [w, p[1] + w * 0.42, p[2] + w * 0.3],
    ];
  });
  // chalk white, dipped in the second colour
  const dip = Math.round(n * 0.6);
  for (const [name, rows] of [
    ['white', vane.slice(0, dip + 1)],
    ['second', vane.slice(dip)],
  ])
    k.mat(name, { shade: false, coat: 0, rough: 0.8 })
      .skin(sheet(rows))
      .skin(sheet(rows, { flip: true }));
  k.mat('white', { shade: false }).tube(spine, [0.007, 0.002], { sides: 5 });
}

/** The key: a shaft with a collar and two round ears. It turns with the wheels, so it is its own mesh. */
function windUpKey(k) {
  const q = new CarKit({ id: 'yai-key', detail: k.detail, dims: { ...dims } }),
    seg = k.hi ? 22 : 9,
    sides = k.hi ? 8 : 4;
  q.mat('chrome')
    .cyl(0.02, 0.02, 0.24, { z: 0.08, rx: Math.PI / 2, seg: k.hi ? 12 : 6 })
    .cyl(0.042, 0.05, 0.03, { z: -0.005, rx: Math.PI / 2, seg: k.hi ? 16 : 7 });
  q.cyl(0.034, 0.034, 0.05, { z: 0.18, rx: Math.PI / 2, seg: k.hi ? 14 : 6 });
  for (const s of [-1, 1]) q.torus(0.092, 0.022, { x: s * 0.122, z: 0.185, seg, sides, s: [1, 1.12, 1] });
  const m = new THREE.Mesh(q.solid.geometry(), null);
  m.name = 'yai-key';
  m.position.set(0, 0.635, TAIL - 0.02);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Runs on every set(): turns the key and lets the whole egg rock in its cup on a soft spring. The wheels stay on the road. */
function move(model, s, o) {
  const w = (model.wobble ||= { sway: new THREE.Group(), a: 0, v: 0, p: 0, pv: 0, brake: 0 }),
    body = model.body,
    U = model.U;
  if (!w.sway.parent) body.add(w.sway);
  for (let i = body.children.length - 1; i >= 0; i--) if (body.children[i] !== w.sway) w.sway.add(body.children[i]);
  const key = (w.key ||= w.sway.getObjectByName('yai-key'));
  key.material = U.uGhost.value > 0 && model.ghostMat ? model.ghostMat : model.solidMat;
  key.rotation.z = 0.45 - s.spin * 0.06;
  if (!o.dt) return;
  const dt = Math.min(0.04, o.dt),
    go = Math.min(1, Math.abs(s.rate) / 40),
    beat = Math.sin(s.time * 6.2) * 0.01 * go;
  w.v += (-70 * (w.a - (o.steer || 0) * -0.1 * go - beat) - 2.6 * w.v) * dt;
  w.a += w.v * dt;
  w.pv += (-80 * (w.p - (s.boost * 0.035 - s.brake * 0.045) * go) - 3 * w.pv) * dt;
  w.p += w.pv * dt;
  const a = clamp(w.a, -0.065, 0.065),
    p = clamp(w.p, -0.05, 0.05);
  w.sway.rotation.set(p, 0, a);
  w.sway.position.set(Math.sin(a) * 0.3, 0, -Math.sin(p) * 0.3);
}
