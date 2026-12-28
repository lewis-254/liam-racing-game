// The cutting room. For every moment it writes a small storyboard, invents a number of cameras for each picture in it, rehearses them all
// against the log of the race, and keeps the ones that see the car, stand on firm ground and are not what we have just seen.
//
//   const room = new Room(report, choice, { sight, aspect });  while (!room.work(4)) ...;  room.cut
//
// A cut is { title, scenes, shots, card, seconds }. A scene is one moment: { moment, shots, slow, lap }. A shot is what cameras.js calls a shot, with
// `a` and `b`, the seconds of tape it runs from and to, and `seconds`, how long that is on screen.
import * as THREE from 'three';
import { Track } from '../../track/track.js';
import { clamp, rng, sat, smooth } from '../../core/math.js';
import { Eye, Operator, project, sizeOf } from './cameras.js';
import { STEP } from './paths.js';

export const TITLE = 3.1,
  CARD = 4.4; // seconds of film for the title and for the end card
const LONGEST = 38;
const SHAVE = 0.45,
  SHORTEST = 1.7; // seconds a picture may lose to keep the film short, and how short it may get
const BRIEF = 1.4; // a picture shorter than this is a mistake
const LONG = 4; // and one longer than this tires the eye
const EMPTY = 0.45; // seconds a waiting camera may look at nothing
const LOOSE = new Set(['dirt', 'sand', 'gravel', 'snow', 'water', 'grass']); // ground that a car throws up behind it
const AGAIN = 7; // what a camera loses that filmed the same thing in the last film
const LUCK = 5; // so that two films of the same road are not the same film
const P = new THREE.Vector3(),
  Q = new THREE.Vector3(),
  R = new THREE.Vector3(),
  V = new THREE.Vector3();

// ── time ──────────────────────────────────────────────────────────────────────
/** How fast the race runs at tape time t: 1, or less in slow motion. slow: [{ a, b, k }] */
export function tempo(slow, t) {
  let k = 1;
  for (const w of slow) k = Math.min(k, 1 - (1 - w.k) * smooth(w.a - 0.1, w.a + 0.06, t) * (1 - smooth(w.b - 0.08, w.b + 0.22, t)));
  return k;
}
/** Seconds of film between two points on the tape. */
export function seconds(slow, a, b) {
  if (!slow.length) return b - a;
  let s = 0;
  for (let t = a + STEP / 4; t < b; t += STEP / 2) s += STEP / 2 / tempo(slow, t);
  return s;
}

// ── cameras to try ────────────────────────────────────────────────────────────
// Each returns a list of shots for the time from a to b. c: { paths, track, star, other, a, b, at, me, you(t), bend } (see Room.slot).
const both = fn => c => [-1, 1].flatMap(side => fn(c, side) || []);
const SETUPS = {
  /** the camera is on the road ahead and looks the driver in the face; whoever follows is behind */
  nose: both((c, s) => ({
    size: 'close',
    kind: 'ride',
    ahead: [7.6, 5.9],
    side: [-1.7 * s, 0.9 * s],
    h: [0.8, 1.05],
    fov: [40, 44],
    lift: 0.72,
    aim: -0.8,
  })),
  /** three quarters from the front, low: the way a car wants to be seen */
  hero: both((c, s) => ({
    size: 'close',
    kind: 'ride',
    ahead: [5.4, 3.5],
    side: [3.1 * s, 3.8 * s],
    h: [0.5, 0.72],
    fov: [40, 45],
    lift: 0.6,
    aim: 0.2,
  })),
  /** beside it, wheels and road streaming by */
  flank: both((c, s) => ({ size: 'close', kind: 'ride', ahead: [2.1, -0.7], side: 5.2 * s, h: [0.62, 0.95], fov: [45, 49], lift: 0.6, aim: 0.35 })),
  /** low behind, close to the ground */
  tail: both((c, s) => ({
    size: 'mid',
    kind: 'ride',
    ahead: [-6.6, -5.4],
    side: [1.5 * s, -0.5 * s],
    h: [0.95, 1.3],
    fov: [54, 60],
    lift: 0.8,
    aim: 3.4,
  })),
  /** three quarters from behind */
  quarter: both((c, s) => ({
    size: 'close',
    kind: 'ride',
    ahead: [-4.7, -3.6],
    side: [2.9 * s, 3.6 * s],
    h: [0.55, 0.85],
    fov: [46, 50],
    lift: 0.62,
    aim: 1,
  })),
  /** the camera car lets it go by */
  slip: both((c, s) => ({
    size: 'close',
    kind: 'ride',
    ahead: [7, -5.6],
    side: [2.9 * s, 3.2 * s],
    h: [0.55, 0.8],
    fov: [50, 54],
    lift: 0.6,
    hand: 13,
  })),
  /** once round the car */
  orbit: both((c, s) =>
    [20, 100].map(from => ({ size: 'close', kind: 'orbit', r: [6.4, 5.5], az: [from * s, (from + 92) * s], h: [0.8, 1.5], fov: 45, lift: 0.6 })),
  ),

  /** a hand camera at the edge of the road that whips round as the car goes by */
  by: both((c, s) =>
    [0.45, 0.6].flatMap(u => {
      const me = c.you(c.a + (c.b - c.a) * u),
        d = me.d + s * (me.half[0] + 3.4 + 1.4 * c.r());
      return {
        size: 'close',
        kind: 'tripod',
        s: me.way,
        d,
        h: 0.5 + 0.6 * c.r(),
        fill: [0.26, 0.62],
        least: 8,
        most: 58,
        hand: 15,
        sure: 0.94,
        sway: 1.4,
        passes: true,
      };
    }),
  ),
  /** forgotten on the kerb, looking up the road: the car grows, fills the picture and is gone */
  kerb: both((c, s) => {
    const me = c.you(c.b - 0.16),
      d = me.d + s * (me.half[0] + 1.25 + 0.5 * c.r()),
      from = c.you(c.b - 0.62, c.q);
    return {
      size: 'close',
      kind: 'tripod',
      s: me.way,
      d,
      h: 0.34 + 0.25 * c.r(),
      still: { s: from.way, d: (from.d + me.d) / 2 + s * 0.4, h: 1.15 },
      fov: [50, 54],
      sway: 0.5,
      passes: true,
    };
  }),
  /** a longer lens at the wall, panning with the car through the bend */
  pan: both((c, s) =>
    [0.45, 0.72].map(u => {
      const me = c.you(c.a + (c.b - c.a) * u);
      return {
        size: 'mid',
        kind: 'tripod',
        s: me.way,
        d: s * 40,
        h: 1 + 1.5 * c.r(),
        fill: [0.2, 0.44],
        least: 8,
        most: 46,
        hand: 11,
        sure: 0.93,
        passes: true,
      };
    }),
  ),
  /** from the bank behind the wall, over the heads of the crowd */
  bank: both((c, s) =>
    [4.5, 9].map(past => {
      const me = c.you(c.a + (c.b - c.a) * 0.55),
        f = c.track.at(me.way, c.f),
        d = s * ((s > 0 ? f.wr : f.wl) + past);
      P.copy(f.p).addScaledVector(f.r, d);
      const ground = c.sight.ground(P.x, f.p.y, P.z);
      if (ground < -1e8 || ground > f.p.y + 9 || ground < f.p.y - 14) return null;
      return {
        size: 'wide',
        kind: 'tripod',
        off: true,
        s: me.way,
        d,
        y: Math.max(ground + 2.7, f.p.y + 2.6 + past * 0.22),
        fill: [0.17, 0.33],
        least: 7,
        most: 38,
        hand: 9,
        sure: 0.93,
      };
    }),
  ),
  /** a very long lens far ahead: the road folds up, and the car grows out of it */
  head: both((c, s) =>
    [16, 34].map(past => {
      const end = c.you(c.b),
        f = c.track.at(end.way + past, c.f);
      return {
        size: 'mid',
        kind: 'tripod',
        s: end.way + past,
        d: clamp(end.d + s * 3.4, -f.wl + 0.8, f.wr - 0.8),
        h: 1 + 0.8 * c.r(),
        fill: [0.13, 0.4],
        least: 6.5,
        most: 34,
        hand: 8,
        sure: 0.95,
        sway: 0.8,
      };
    }),
  ),
  /** it goes by at once and away into the distance */
  away: both((c, s) => {
    const me = c.you(c.a + 0.28),
      d = me.d + s * (me.half[0] + 2.4);
    return {
      size: 'mid',
      kind: 'tripod',
      s: me.way,
      d,
      h: 0.55 + 0.4 * c.r(),
      fill: [0.62, 0.22],
      least: 8,
      most: 58,
      hand: 13,
      sure: 0.93,
      sway: 1.3,
      passes: true,
    };
  }),

  /** the helicopter, behind and to one side, or in front of everybody */
  air: both((c, s) =>
    [
      { back: [32, 21], side: [15 * s, 7 * s], h: [21, 14] },
      { back: [-27, -19], side: [10 * s, 15 * s], h: [15, 11] },
    ].map(o => ({ size: 'wide', kind: 'air', fov: [31, 35], ...o })),
  ),
  /** straight down */
  top: () => [{ size: 'wide', kind: 'top', h: [23, 16.5], turn: [-14, 9], fov: 40 }],

  /** bolted beside the front wheel */
  wheel: both((c, s) => ({
    size: 'close',
    kind: 'bolt',
    on: 'you',
    at: [s * (c.me.half[0] + 0.52), 0.5, -c.me.half[1] * 0.3],
    to: [s * (c.me.half[0] - 0.1), 0.58, c.me.half[1] + 5],
    fov: 62,
    sway: 2.4,
    own: true,
    see: 'road',
  })),
  /** on the roof, looking back over the tail at whoever follows. Not while the car burns: flames and wings would be all there is to see */
  mirror: c => {
    if (c.behind > 26 || c.hot) return [];
    const { half, info } = c.me,
      high = info.tall + 0.24;
    return [-1, 1].map(s => ({
      size: 'mid',
      kind: 'bolt',
      on: 'you',
      at: [0.34 * s, high, -half[1] * 0.45],
      to: [0, 0.75, -half[1] - 11],
      fov: 52,
      sway: 2,
      own: true,
      see: 'behind',
    }));
  },
  /** on the back of the car that is about to be passed: your nose grows in it */
  rival: c =>
    c.other == null || c.lag < 3 || c.lag > 34
      ? []
      : [-0.35, 0.35].map(x => ({
          size: 'close',
          kind: 'bolt',
          on: 'other',
          other: c.other,
          at: [x, 0.86, -c.cars[c.other].half[1] - 0.32],
          fov: [46, 38],
          sway: 2,
          own: true,
          passes: true,
        })),
  /** through the windscreen: you, and the egg */
  egg: c => [
    {
      size: 'close',
      kind: 'bolt',
      on: 'you',
      cabin: true,
      at: [0.1, c.me.info.tall * 0.5 + 0.62, c.me.half[1] * 0.55 + 0.9],
      to: [0.16, c.me.info.tall * 0.62, -0.25],
      fov: [44, 34],
      sway: 1.2,
      own: true,
    },
  ],

  /** flat on the road just past the ramp: it comes over the edge and over your head, and that is the cut */
  under: both((c, s) => {
    const over = c.you(c.b - 0.05),
      lip = c.you(c.m.a - 0.04, c.q);
    if (over.y < 1.4 || c.track.has('gap', over.way)) return null;
    return {
      size: 'close',
      kind: 'tripod',
      s: over.way,
      d: over.d + s * 0.7,
      h: 0.3,
      still: { s: lip.way, d: lip.d, h: lip.y + 1.2 },
      fov: [56, 62],
      sway: 0.4,
      passes: true,
    };
  }),
  /** beside the jump, rising with the car */
  crane: both((c, s) => {
    const { m } = c,
      top = c.you(m.a + m.air * 0.62),
      f = c.track.at(top.way, c.f),
      wall = s > 0 ? f.wr : f.wl;
    return {
      size: 'mid',
      kind: 'tripod',
      s: top.way + 4,
      d: s * (wall - 0.9),
      h: 0.6,
      to: { s: top.way + 7, d: s * (wall - 1.4), h: 2.6 + top.y * 0.6 },
      fill: [0.3, 0.46],
      least: 8,
      most: 54,
      hand: 11,
      sure: 0.95,
      passes: true,
    };
  }),
  /** past the line, low at the wall, with a long lens: it comes out from under the arch and straight at you */
  line: both((c, s) =>
    [3, 8, 15, 25, 38].map(past => {
      const f = c.track.at(past, c.f),
        wall = Math.min(s > 0 ? f.wr : f.wl, 13);
      return {
        size: 'mid',
        kind: 'tripod',
        s: past,
        d: s * (wall - 1),
        h: 0.8,
        to: { s: past + 1.5, d: s * (wall - 1.3), h: 1.5 },
        fill: [0.2, 0.52],
        least: 7,
        most: 56,
        hand: 13,
        sure: 0.95,
        passes: true,
      };
    }),
  ),
  /** the same from a crane that comes down as the car arrives: for a line behind a bend, a bank or a wall */
  gantry: both((c, s) =>
    [10, 24].map(past => {
      const f = c.track.at(past, c.f),
        wall = Math.min(s > 0 ? f.wr : f.wl, 13);
      return {
        size: 'mid',
        kind: 'tripod',
        s: past,
        d: s * (wall - 1.2),
        h: 5.2,
        to: { s: past + 2, d: s * (wall - 1.6), h: 3 },
        fill: [0.2, 0.46],
        least: 7,
        most: 50,
        hand: 11,
        sure: 0.95,
        passes: true,
      };
    }),
  ),
  /** exactly on the line, for a finish that needs measuring */
  photo: both((c, s) => {
    const f = c.track.at(1, c.f);
    return {
      size: 'mid',
      kind: 'tripod',
      s: 1,
      d: s * ((s > 0 ? f.wr : f.wl) - 0.8),
      h: 1,
      fill: [0.24, 0.42],
      least: 7,
      most: 50,
      hand: 9,
      sure: 0.93,
      passes: true,
    };
  }),
  /** under the end card: slowly round the car, which sits high in the picture because the lower part belongs to the card */
  card: both((c, s) =>
    [
      [62, 20],
      [98, 52],
      [146, 108],
    ].map(([from, to], i) => ({
      size: 'close',
      kind: 'orbit',
      r: [6.6, 6],
      az: [from * s, to * s],
      h: [0.95, 1.35],
      fov: [44, 39],
      lift: c.tall ? -1.5 : -0.12,
      low: true,
      prefer: -4 * i,
    })),
  ),
  /** the whole loop from beside it. Every camera that drives along turns over with the car, and only from here does anybody see that it does */
  ring: both((c, s) => {
    const top = c.track.at(c.you(c.m.t).way, c.f),
      high = top.p.y;
    let low = high;
    for (let way = -150; way <= 150; way += 5) low = Math.min(low, c.track.at(c.me.way + way, c.g).p.y);
    const r = (high - low) / 2;
    if (r < 6) return null; // a corkscrew: there is no ring to stand beside
    const middle = top.p.clone().setY(high - r),
      along = top.t.clone().setY(0).normalize(),
      out = top.r.clone().setY(0).normalize().multiplyScalar(s);
    // as far off as the map of what is in the way reaches
    const spot = (far, on, up) =>
      middle
        .clone()
        .addScaledVector(out, far)
        .addScaledVector(along, on * r)
        .add(V.set(0, up * r, 0));
    return [-1, 1]
      .flatMap(end => [52, 66].map(far => [end, far]))
      .map(([end, far]) => {
        const from = spot(far, end * 0.55, -0.4),
          to = spot(far - 7, end * 0.28, -0.15);
        for (const u of [0, 0.25, 0.5, 0.75, 1]) if (!c.sight.free(P.lerpVectors(from, to, u))) return null;
        return { size: 'wide', kind: 'view', shot: { from: { world: from }, to: { world: to }, look: 'car', fov: 30, fovTo: 20 } };
      });
  }),
  /** one of the world's own shots, if the car drives through it */
  view: c => c.shots.map((shot, i) => ({ size: 'wide', kind: 'view', shot, prefer: i === c.m.shot ? 8 : 0 })),
};

// ── storyboards ───────────────────────────────────────────────────────────────
// For each kind of moment: the pictures it is told in. from and to are seconds from the moment itself, or functions of it.
// try: the set-ups that suit it, with how much we would like them. slow: where time stretches, and how much.
const BOARDS = {
  start: {
    shots: [
      { from: -1.8, to: 0.5, try: { tail: 14, hero: 10, wheel: 8 } },
      { from: 0.5, to: 2.8, try: { by: 12, kerb: 11, air: 10, slip: 10, nose: 9, flank: 8 } },
    ],
  },
  lead: {
    shots: [
      { from: -2.2, to: -0.3, try: { rival: 17, tail: 11, head: 12, air: 7, wheel: 9 } },
      { from: -0.3, to: 1.7, try: { flank: 13, by: 12, kerb: 9, air: 9, slip: 12, top: 7, pan: 9 }, pair: true },
      { from: 1.7, to: 3.5, try: { nose: 13, mirror: 12, hero: 10, quarter: 8, flank: 7 }, chased: true },
    ],
  },
  pass: {
    shots: [
      { from: -2.1, to: -0.25, try: { rival: 16, tail: 10, head: 12, nose: 8, wheel: 9 } },
      { from: -0.25, to: 1.9, try: { flank: 13, by: 12, air: 9, slip: 11, top: 9, pan: 10 }, pair: true },
    ],
  },
  battle: {
    shots: [
      { from: -2.2, to: -0.1, try: { nose: 12, mirror: 12, rival: 11, head: 11, tail: 8 }, pair: true },
      { from: -0.1, to: 2, try: { air: 10, top: 10, flank: 12, by: 11, pan: 10 }, pair: true },
    ],
  },
  sunbird: {
    slow: [{ from: 0.02, to: 0.5, k: 0.42 }],
    shots: [
      { from: -1.1, to: 0.62, try: { egg: 18, hero: 13, orbit: 9 } },
      { from: 0.62, to: 3, try: { by: 13, kerb: 12, slip: 13, air: 10, away: 10, flank: 9, head: 8 } },
    ],
  },
  jump: {
    slow: [{ from: m => m.a - m.t + m.air * 0.34, to: m => m.a - m.t + m.air * 0.74, k: 0.46 }],
    shots: [
      { from: m => m.a - m.t - 1.3, to: m => m.a - m.t + 0.26, try: { under: 17, tail: 10, head: 10, wheel: 12, flank: 9 } },
      { from: m => m.a - m.t + 0.26, to: m => m.b - m.t + 0.6, try: { crane: 15, flank: 8, pan: 11, orbit: 9, bank: 11 } },
    ],
  },
  geyser: {
    slow: [{ from: m => m.a - m.t + m.air * 0.3, to: m => m.a - m.t + m.air * 0.72, k: 0.44 }],
    shots: [
      { from: m => m.a - m.t - 1.6, to: m => m.a - m.t + 0.14, try: { head: 12, tail: 11, pan: 9, air: 8 } },
      { from: m => m.a - m.t + 0.14, to: m => m.b - m.t + 0.5, try: { crane: 15, orbit: 12, pan: 11, bank: 10 } },
    ],
  },
  drift: {
    shots: [
      { from: m => Math.max(-2.7, m.a - m.t - 0.3), to: -0.3, try: { orbit: 15, pan: 14, bank: 11, top: 10, flank: 9, air: 7 } },
      { from: -0.3, to: 1.8, try: { quarter: 13, tail: 11, away: 12, by: 11, wheel: 11 } },
    ],
  },
  nearmiss: {
    slow: [{ from: -0.08, to: 0.2, k: 0.4 }],
    shots: [
      { from: m => Math.max(-2.7, m.a - m.t - 1.1), to: 0.55, try: { wheel: 13, nose: 12, tail: 12, flank: 8, top: 9 }, near: true },
      { from: 0.55, to: 2.3, try: { air: 9, by: 11, slip: 11, hero: 9, away: 10 } },
    ],
  },
  crash: {
    slow: [{ from: -0.04, to: 0.5, k: 0.36 }],
    shots: [
      { from: -1.8, to: 0.95, try: { pan: 14, bank: 11, air: 10, tail: 11, top: 9, head: 9, flank: 8 } },
      { from: 0.95, to: 2.6, try: { orbit: 11, nose: 11, hero: 10, quarter: 9 } },
    ],
  },
  bolt: {
    slow: [{ from: -0.12, to: 0.42, k: 0.38 }],
    shots: [
      { from: -1.5, to: 0.75, try: { tail: 14, air: 11, top: 11, nose: 9, flank: 8 }, near: true },
      { from: 0.75, to: 2.6, try: { hero: 11, by: 11, slip: 10, wheel: 10 } },
    ],
  },
  bass: {
    slow: [{ from: -0.1, to: 0.35, k: 0.42 }],
    shots: [
      { from: -1.7, to: 0.6, try: { tail: 14, flank: 11, air: 10, hero: 8 } },
      { from: 0.6, to: 2.4, try: { nose: 11, by: 11, slip: 10 } },
    ],
  },
  storm: {
    shots: [
      { from: -2.4, to: -0.1, try: { head: 16, nose: 14, hero: 9 }, back: true },
      { from: -0.1, to: 2.1, try: { air: 12, nose: 12, hero: 12, slip: 9 }, back: true },
    ],
  },
  train: {
    shots: [
      { from: -2.1, to: 0.3, try: { flank: 16, hero: 11, pan: 8 }, beyond: true },
      { from: 0.3, to: 2.5, try: { air: 13, nose: 10, quarter: 10, by: 9 }, beyond: true },
    ],
  },
  view: {
    shots: [
      { from: -1.6, to: 1, try: { view: 18, bank: 11, air: 11, pan: 9 } },
      { from: 1, to: 2.8, try: { by: 11, kerb: 11, hero: 11, wheel: 12, slip: 10 } },
    ],
  },
  finish: {
    slow: [{ from: -0.1, to: 0.62, k: 0.36 }],
    shots: [
      { from: -4, to: -1.65, try: { head: 13, air: 10, tail: 11, nose: 11, wheel: 12 } },
      { from: -1.65, to: 1, try: { line: 18, gantry: 12, photo: 9, pan: 8, air: 5 } },
      { from: 1, to: 3, try: { hero: 13, orbit: 13, nose: 9, quarter: 8 } },
    ],
  },
  end: {
    slow: [{ from: -0.1, to: 1.4, k: 0.55 }],
    shots: [
      { from: -3.2, to: -0.8, try: { head: 11, nose: 12, tail: 11, flank: 9, air: 8 } },
      { from: -0.8, to: 1.8, try: { air: 13, bank: 11, pan: 11, orbit: 11, top: 9 } },
    ],
  },
  bend: {
    shots: [
      { from: -1.8, to: 0.6, try: { pan: 14, bank: 12, orbit: 9, air: 9, top: 8 } },
      { from: 0.6, to: 2.6, try: { wheel: 13, tail: 11, quarter: 10, by: 10 } },
    ],
  },
  fast: {
    shots: [
      { from: -2.1, to: 0.1, try: { head: 13, wheel: 14, tail: 9 } },
      { from: 0.1, to: 2.3, try: { kerb: 14, by: 13, air: 10, slip: 11, away: 10 } },
    ],
  },
  loop: {
    shots: [
      { from: -2.4, to: -0.8, try: { tail: 13, flank: 12, quarter: 11, wheel: 11 } },
      { from: -0.8, to: 1.5, try: { ring: 22, nose: 13, hero: 12, wheel: 11, orbit: 9 } },
    ],
  },
};
BOARDS.trick = BOARDS.jump;
BOARDS.pace = BOARDS.fast; // nothing in particular: the car at speed
BOARDS.fire = BOARDS.view;
/** A tripod that turns out to stand in a barrier, a kerb or a hedge: the same picture from further into the road, and from higher up. */
const NUDGES = [
  [0.7, 0.45],
  [1.5, 0.8],
  [2.4, 1.3],
];
function nudged(shot, [inward, up]) {
  if (shot.kind !== 'tripod' || shot.off) return null;
  const move = q => ({ ...q, ...(q.d === undefined ? {} : { d: q.d - Math.sign(q.d) * inward }), ...(q.h === undefined ? {} : { h: q.h + up }) });
  return { ...move(shot), ...(shot.to ? { to: move(shot.to) } : {}), nudged: inward };
}
/** If the moment is a finish with somebody right beside you, the line itself is the place to be. */
const PHOTO = { photo: 24 };

/** How large the car should be: the share of half the picture's shorter side that half a car fills, at least and at most. */
const SIZES = { wide: [0.045, 0.3], mid: [0.09, 0.62], close: [0.24, 1.5] };

// ── the room ──────────────────────────────────────────────────────────────────
export class Room {
  /**
   * choice: what moments.js chose. sight: a finished Sight. aspect: width by height of the picture.
   * before: the pictures of the last film (cut.pictures), so that this one does not look the same.
   */
  constructor(report, choice, { sight, aspect = 1.78, seed = 1, long = LONGEST, before = null } = {}) {
    this.report = report;
    this.choice = choice;
    this.sight = sight;
    this.aspect = aspect;
    this.r = rng(seed);
    this.long = long;
    this.eye = new Eye();
    this.f = Track.frame();
    this.g = Track.frame();
    this.used = {};
    this.before = before;
    this.last = null;
    this.tried = 0;
    this.air = { density: 0.001, base: 0, falloff: 0.008, ...(report.v?.atmosphere?.fog || report.def?.atmosphere?.fog) };
    this.job = this.plan();
    this.cut = null;
  }
  work(ms) {
    const end = performance.now() + ms;
    while (!this.cut) {
      const step = this.job.next();
      if (step.done) this.cut = step.value;
      if (performance.now() >= end) break;
    }
    return !!this.cut;
  }

  /** The storyboard of a moment with real times in it. */
  board(m) {
    const B = BOARDS[m.kind] || BOARDS.view,
      T = m.t,
      num = x => (typeof x === 'function' ? x(m) : x);
    const photo = m.kind === 'finish' && !!m.words;
    const slow = (B.slow || []).map(w => ({ a: T + num(w.from), b: T + num(w.to), k: photo ? 0.3 : w.k }));
    const shots = B.shots.map(s => ({ ...s, a: T + num(s.from), b: T + num(s.to) }));
    if (m.kind === 'finish' && m.other != null) shots[1].pair = true; // somebody is right there: both belong in the picture
    if (photo) {
      // slower, so shorter: the picture on the line begins later and ends sooner
      shots[1].try = { ...shots[1].try, ...PHOTO };
      shots[0].b = shots[1].a = T - 1.2;
      shots[1].b = shots[2].a = T + 0.8;
    }
    return { moment: m, slow, shots };
  }

  *plan() {
    const { report, choice } = this;
    const scenes = [...choice.list, choice.finish].map(m => this.board(m));
    this.trim(scenes);
    for (const scene of scenes) {
      const slots = [...scene.shots];
      for (const [i, slot] of slots.entries()) {
        slot.key = `${scene.moment.kind}/${i}/`;
        const best = yield* this.slot(slot, scene);
        scene.shots[i] = { ...best, a: slot.a, b: slot.b, seconds: seconds(scene.slow, slot.a, slot.b) };
        if (i > 0) this.enter(scene, i, slots);
      }
      const way = report.paths.value(scene.moment.t, scene.moment.star, 'way');
      scene.lap = scene.moment.kind === 'start' || choice.lap ? null : clamp(Math.floor(way / report.track.length) + 1, 1, report.laps);
    }
    const ending = scenes.at(-1),
      a = ending.shots.at(-1).b,
      slot = { a, b: a + CARD, try: { card: 10 } };
    const card = { ...(yield* this.slot(slot, ending)), a, b: a + CARD, seconds: CARD };
    const shots = report.v.shots || report.def.shots || [];
    const title = {
      kind: 'view',
      size: 'wide',
      shot: shots[0] || { from: { at: 0, d: -14, h: 16 }, to: { at: 0.7, d: -9, h: 9 }, look: { at: 1.6, h: 2 }, fov: 48 },
      seconds: TITLE,
    };
    const all = scenes.flatMap(s => s.shots);
    const pictures = new Set(scenes.flatMap(s => s.shots.map((q, i) => `${s.moment.kind}/${i}/${q.name}`)));
    return { title, scenes, shots: all, pictures, card, seconds: TITLE + all.reduce((t, s) => t + s.seconds, 0) + CARD, tried: this.tried };
  }

  /** Shots may not begin before the tape does, run into the next scene, or make the film too long. */
  trim(scenes) {
    const length = () => TITLE + CARD + scenes.reduce((t, s) => t + seconds(s.slow, s.shots[0].a, s.shots.at(-1).b), 0);
    const over = () => length() - this.long;
    const give = () => this.slack(scenes).reduce((t, q) => t + q.room, 0);
    const { from } = this.report.paths;
    // too long even with every picture cut short: first the third picture of a scene goes, then the weakest scene
    while (over() > give() && scenes.length > 4) {
      const spare = scenes.slice(1, -1).reduce((a, b) => (b.moment.weight < a.moment.weight ? b : a));
      const three = scenes.slice(0, -1).find(s => s.shots.length > 2);
      if (three) three.shots.pop();
      else scenes.splice(scenes.indexOf(spare), 1);
    }
    // what is still too much comes off the ends of the scenes, a little everywhere
    const much = over(),
      all = give();
    if (much > 0 && all > 0) {
      for (const { shot, end, room: most } of this.slack(scenes)) {
        const less = most * Math.min(1, much / all);
        if (end) shot.b -= less;
        else shot.a += less;
      }
    }
    scenes.forEach((s, i) => {
      for (const shot of s.shots) {
        shot.a = Math.max(shot.a, from);
        shot.b = Math.max(shot.b, shot.a + 0.1);
      }
      const next = scenes[i + 1];
      if (!next) return;
      const room = next.shots[0].a - 0.15;
      // the next moment is close behind: rather one picture less than one that is gone before anybody has looked at it
      if (s.shots.length > 1 && room - s.shots.at(-1).a < BRIEF) s.shots.at(-2).b = s.shots.pop().b;
      const end = s.shots.at(-1);
      end.b -= Math.max(0, seconds(s.slow, end.a, end.b) - LONG);
      if (end.b > room) end.b = Math.max(end.a + 0.8, room);
      if (next.shots[0].a < end.b) next.shots[0].a = Math.min(next.shots[0].b - 0.8, end.b + 0.02);
    });
  }

  /**
   * Where a film can lose a little without losing a picture: the last picture of each moment may end sooner,
   * and the run to the line may begin later. room: seconds that may go.
   */
  slack(scenes) {
    return scenes.map((s, i) => {
      const end = i < scenes.length - 1,
        shot = end ? s.shots.at(-1) : s.shots[0];
      const long = seconds(s.slow, shot.a, shot.b);
      return { shot, end, room: clamp(long - SHORTEST, 0, SHAVE) };
    });
  }

  /** Where everybody is, many times over, between two moments of the race. */
  casts(a, b, star) {
    const n = Math.max(6, Math.round((b - a) / STEP));
    const casts = [];
    for (let i = 0; i <= n; i++) casts.push(this.report.paths.cast(a + ((b - a) * i) / n, star));
    return casts;
  }

  /**
   * A car that comes round a bank into a waiting camera should not keep it waiting.
   * Where the picture would stand empty, the one before runs on and this one begins later.
   */
  enter(scene, i, slots) {
    const shot = scene.shots[i];
    const before = scene.shots[i - 1];
    const wait = shot.found?.wait || 0;
    if (!before?.found || wait < EMPTY + 0.25) return;
    const at = Math.min(shot.a + wait - EMPTY, shot.b - 1.2);
    if (at <= shot.a + 0.1) return;
    const star = scene.moment.star;
    // the picture before has to hold for as long as it now runs
    const longer = { ...before, b: at, found: null };
    this.rehearse(longer, this.casts(before.a, at, star), slots[i - 1], scene);
    const was = before.found;
    const now = longer.found;
    if (!now || now.bad > 0 || now.met > was.met) return;
    if (now.lost > was.lost + 0.03 || now.hidden > was.hidden + 0.03 || now.covered > was.covered + 0.05) return;
    const later = { ...shot, a: at, found: null };
    this.rehearse(later, this.casts(at, shot.b, star), slots[i], scene);
    if (!later.found) return;
    Object.assign(before, { b: at, found: now, seconds: seconds(scene.slow, before.a, at) });
    Object.assign(shot, { a: at, found: later.found, seconds: seconds(scene.slow, at, shot.b) });
  }

  /** Fill one place in the storyboard with the best camera we can find. */
  *slot(slot, scene) {
    const { report } = this,
      { paths, track } = report,
      m = scene.moment,
      { a, b } = slot,
      star = m.star;
    const casts = this.casts(a, b, star),
      n = casts.length - 1;
    const mid = casts[n >> 1],
      me = mid.you,
      first = casts[0],
      keep = paths.at(a, star),
      spare = paths.at(a, star);
    const c = {
      paths,
      track,
      star,
      a,
      b,
      m,
      me,
      f: this.f,
      g: this.g,
      r: this.r,
      sight: this.sight,
      cars: report.cars,
      shots: report.v.shots || report.def.shots || [],
      other: m.other,
      q: spare,
      tall: this.aspect < 1,
      you: (t, out = keep) => paths.at(t, star, out),
      lag: m.other == null ? 1e9 : first.cars[m.other].way - first.you.way,
      behind: Math.min(
        1e9,
        ...first.cars
          .filter(o => o.index !== star && !o.out)
          .map(o => first.you.way - o.way)
          .filter(g => g > 2),
      ),
    };
    // where the road turns over only cameras that drive on it know which way is up
    c.hot = casts.some(q => q.you.sunT > 0 || q.you.boosting);
    c.turned = casts.some(q => q.you.f.u.y < 0.7);
    c.inside = casts.some(q => track.tagged('tunnel', q.you.f.i));
    let best = null,
      top = -1e9;
    for (const [name, wish] of Object.entries(slot.try)) {
      const like = wish - (this.before?.has(slot.key + name) ? AGAIN : 0);
      if (c.turned && !['tail', 'flank', 'quarter', 'nose', 'hero', 'slip', 'orbit', 'wheel', 'mirror', 'rival', 'ring'].includes(name)) continue;
      if (c.inside && ['air', 'top', 'bank', 'view', 'crane'].includes(name)) continue;
      for (const shot of [SETUPS[name](c)].flat()) {
        if (!shot) continue;
        for (const take of [shot, ...NUDGES.map(n => nudged(shot, n))]) {
          if (!take) continue;
          Object.assign(take, { name, a, b });
          const score = like + (take.prefer || 0) + this.rehearse(take, casts, slot, scene) + this.taste(take, scene) + this.r() * LUCK;
          this.tried++;
          if (score > top) {
            top = score;
            best = take;
          }
          yield;
          if (!take.found?.bad) break; // it stands on free ground: no need to move it
        }
      }
    }
    // nothing sees the car: the camera that follows it always does. Under the end card the car has to sit higher in the picture
    if (!best || top < -45)
      best = {
        name: 'tail',
        size: 'mid',
        kind: 'ride',
        ahead: [-6.2, -5.6],
        side: 0.4,
        h: [1.7, 1.8],
        fov: 58,
        lift: slot.try.card ? -0.5 : 0.8,
        aim: 3,
        a,
        b,
        rescued: true,
      };
    best.score = top;
    this.used[best.name] = (this.used[best.name] || 0) + 1;
    this.last = best;
    this.lastScene = scene;
    return best;
  }

  /** Not what we have just seen, nor what we have seen all along. */
  taste(shot, scene) {
    let k = -7 * (this.used[shot.name] || 0);
    const l = this.last;
    if (!l) return k;
    if (l.name === shot.name) k -= 24;
    if (l.size === shot.size) k -= shot.size === 'close' ? 5 : 9;
    if (scene.shots.some(s => s.name === shot.name)) k -= 14; // not the same camera twice in one moment
    if (this.lastScene === scene) {
      if (l.kind === shot.kind && shot.kind === 'ride') k -= 6;
      // the car should not turn round between two pictures of the same thing
      if (l.goes && shot.goes && l.goes * shot.goes < 0) k -= 9;
    }
    return k;
  }

  /** Run the camera through the shot and see what it sees. Points off for everything that would look wrong. */
  rehearse(shot, casts, slot, scene) {
    const { aspect, sight, eye } = this,
      { track } = this.report,
      m = scene.moment,
      op = new Operator(track, shot),
      n = casts.length - 1,
      dt = (shot.b - shot.a) / n;
    const [least, most] = SIZES[shot.size],
      other = m.other ?? null,
      p = { x: 0, y: 0, z: 0 },
      was = new THREE.Vector3(),
      dir = new THREE.Vector3();
    const carrier = shot.own ? (shot.on === 'other' ? shot.other : m.star) : -1;
    // what goes wrong, counted over the shot
    let lost = 0,
      hidden = 0,
      veiled = 0,
      bad = 0,
      near = 0,
      met = 0,
      covered = 0,
      faint = 0,
      wake = 0;
    // how the car sits in the picture
    let small = 0,
      large = 0,
      peak = 0,
      whip = 0,
      across = 0,
      together = 0,
      back = 0,
      strike = 0;
    let looks = 0,
      seen = -1;
    for (let i = 0; i <= n; i++) {
      const cast = casts[i],
        you = cast.you;
      op.frame(cast, dt, i / n, eye);
      if (!Number.isFinite(eye.pos.x + eye.look.y + eye.fov)) return -1e6;
      P.copy(you.pos).addScaledVector(you.up, 0.6);
      dir.copy(eye.look).sub(eye.pos).normalize();
      if (i) whip = Math.max(whip, Math.acos(clamp(dir.dot(was), -1, 1)) / dt);
      was.copy(dir);
      if (!shot.see) {
        project(eye, P, aspect, p);
        const inside = p.z > 0.5 && Math.abs(p.x) < 0.94 && Math.abs(p.y) < 0.9;
        if (!shot.own) faint += sat((this.haze(eye.pos, P) - 0.36) / 0.3);
        if (!shot.own && this.trails(you) && this.astern(eye.pos, you)) wake++;
        if (inside && !shot.own && this.behind(eye.pos, P, cast, other)) covered++;
        if (!inside && !shot.cabin) lost++;
        const size = sizeOf(p.z, eye.fov);
        if (inside) peak = Math.max(peak, size);
        // something that comes from afar and goes by may be small to begin with
        const enough = shot.passes ? least * 0.22 : least;
        if (!shot.own || shot.on === 'other') {
          if (size < enough) small += 1 - size / enough;
          if (size > most) large++;
        }
        R.crossVectors(dir, eye.up);
        across += you.vel.dot(R);
      }
      if (shot.see === 'behind' || slot.pair || slot.chased) {
        let any = false;
        for (const o of cast.cars) {
          if (o === you || o.out || (slot.pair && other != null && o.index !== other)) continue;
          project(eye, Q.copy(o.pos).addScaledVector(o.up, 0.6), aspect, p);
          if (p.z > 1 && p.z < 60 && Math.abs(p.x) < 0.96 && Math.abs(p.y) < 0.9) any = true;
        }
        if (any) together++;
      }
      if (slot.back) back += dir.dot(you.f.t) < -0.35 ? 1 : 0;
      if (slot.beyond && m.side) back += dir.dot(you.f.r) * m.side > 0.4 ? 1 : 0;
      if (slot.near && Math.abs(cast.time - m.t) < 0.4 && this.culprit(m, cast, Q)) {
        project(eye, Q, aspect, p);
        // a camera bolted to one side of the car cannot see what goes by on the other
        const across = R.crossVectors(you.fwd, you.up),
          away = !shot.own || Q.sub(you.pos).dot(across) * V.copy(eye.pos).sub(you.pos).dot(across) > 0;
        if (away && p.z > 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1) strike++;
      }
      // nobody may drive into the lens. A camera bolted to a car is safe from that car, not from the others
      for (const o of cast.cars) if (o.index !== carrier && !o.out && this.touches(eye.pos, o)) met++;
      for (const [, s, d] of cast.traffic) if (track.toWorld(s, d, 1, Q).distanceToSquared(eye.pos) < 11) met++;
      if (shot.own || i % 3) continue;
      looks++;
      if (shot.kind !== 'view' && !sight.free(eye.pos)) bad++;
      if (sight.blocked(eye.pos, Q.copy(you.pos).addScaledVector(you.up, 1))) {
        hidden++;
        if (i < n * 0.4) veiled++;
      } else if (seen < 0) seen = i;
      if (eye.pos.distanceToSquared(P) < 3) near++;
    }
    n && (across /= n);
    shot.goes = Math.abs(across) > 12 ? Math.sign(across) : 0;
    const share = x => x / (n + 1),
      of = x => (looks ? x / looks : 0);
    let k = 0;
    k -= share(lost) * (shot.kind === 'view' ? 90 : 130) + (share(lost) > 0.55 ? 60 : 0);
    // a car that comes round a corner into a waiting camera is a good beginning; one that is hidden later on is a lost picture
    if (!shot.passes) veiled = 0;
    k -= of(hidden - veiled) * 150 + of(veiled) * 32 + of(bad) * 260 + (met ? 170 + met * 4 : 0) + of(near) * 60;
    k -= share(small) * 34 + share(large) * 30 + share(covered) * 110 + share(faint) * 64 + share(wake) * 46;
    if (shot.passes && peak < least * 1.3) k -= 26;
    const calm = shot.passes ? 8.5 : 5.2;
    if (whip > calm) k -= (whip - calm) * 5;
    if (shot.see === 'behind') k += share(together) * 22 - 14;
    if (slot.pair) k += share(together) * 15;
    if (slot.chased && shot.see !== 'behind') k += share(together) * 12;
    if (slot.back || slot.beyond) k += share(back) * 30;
    if (slot.near) k += Math.min(1, strike / 6) * 24;
    shot.found = {
      lost: share(lost),
      hidden: of(hidden),
      bad: of(bad),
      met,
      whip,
      together: share(together),
      peak,
      small: share(small),
      covered: share(covered),
      faint: share(faint),
      wake: share(wake),
      strike,
    };
    // how long a waiting camera looks at nothing before the car comes into it, in seconds of the race
    shot.found.wait = shot.passes && seen > 0 ? seen * dt : 0;
    return k;
  }
  /** What the driver nearly met, or did: the place of a bolt, a rival, or somebody on the way to work. False if nobody knows. */
  culprit(m, cast, out) {
    if (m.at) return out.fromArray(m.at);
    if (m.other != null) return out.copy(cast.cars[m.other].pos);
    const them = m.traffic >= 0 && cast.traffic.find(([i]) => i === m.traffic);
    return them && this.report.track.toWorld(them[1], them[2], 0.8, out);
  }
  /** How much of what is at `to` the air between swallows, 0 to 1: mist, dust and rain take the colour out of a car that is far away. */
  haze(from, to) {
    const { density, base, falloff } = this.air;
    return 1 - Math.exp(-density * from.distanceTo(to) * Math.exp(-falloff * Math.max(from.y - base, -40)));
  }
  /** Does this car pull a cloud behind it just now? Smoke, dust, snow and spray. */
  trails(car) {
    return car.drifting || car.boosting || car.sunT > 0 || (car.grounded && LOOSE.has(this.report.track.surfaceAt(car.s, car.d)));
  }
  /** Is this place far behind a car and in line with it? From there its own cloud is all there is to see. */
  astern(from, car) {
    R.copy(from).sub(car.pos);
    const far = R.length();
    return far > 24 && R.dot(car.fwd) < -0.93 * far;
  }
  /** Is another car in the way? The one this moment is about may cross the picture. */
  behind(from, to, cast, other) {
    const { track } = this.report;
    Q.copy(to).sub(from);
    const far = Q.length() - 1.6;
    Q.normalize();
    const cuts = (at, tall, wide) => {
      R.copy(at).sub(from);
      const along = R.dot(Q);
      if (along < 1 || along > far) return false;
      R.addScaledVector(Q, -along);
      return Math.hypot(R.x, R.z) < wide && R.y > -tall && R.y < 0.3;
    };
    for (const o of cast.cars) if (o !== cast.you && !o.out && o.index !== other && cuts(o.pos, o.info.tall, 1.5)) return true;
    for (const [, s, d] of cast.traffic) if (cuts(track.toWorld(s, d, 0, V), 2.2, 1.7)) return true;
    return false;
  }
  /** Is a point inside a car, or as good as? */
  touches(p, car) {
    R.copy(p).sub(car.pos);
    if (R.lengthSq() > 16) return false;
    const up = R.dot(car.up),
      ahead = R.dot(car.fwd),
      side = Math.sqrt(Math.max(0, R.lengthSq() - up * up - ahead * ahead));
    return up > -0.6 && up < car.info.tall + 0.35 && Math.abs(ahead) < car.half[1] + 0.45 && side < car.half[0] + 0.4;
  }
}
