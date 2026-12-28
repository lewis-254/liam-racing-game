// The causeway: the road leaves the beach and runs for a kilometre over the lagoon on white coral-stone arches.
// Only a kerb, white posts and a rope stand between the driver and the sea.
import * as B from '../props/structures.js';
import { prop, archPts } from '../props/signs.js';
import { live } from '../props/scenes.js';

export const FROM = 3.4,
  TO = 7.62;
const BAY = 14,
  HALF = 11.15; // length of one arch, half the width of the bridge
const GATES = [3.46, 4.62, 5.86, 7.34]; // pairs of white needles with cloth strung between them
const STONE = '#f3ecdc',
  TRIM = '#fffaf0',
  WORN = '#d9ccb2',
  SEA = '#0B4F6C',
  TEAL = '#12B5AE',
  CORAL = '#FF6A4D';

/** One arch of the bridge, 14 m of it, with the road level at y = 0. */
function archBay(detail) {
  return k => {
    const hole = archPts(0, -10, BAY - 3, 8.7, 'round', detail ? 12 : 5);
    for (const s of [-1, 1])
      k.group({ x: s * HALF, ry: (s * Math.PI) / 2 }, () => {
        k.paint(STONE, { gloss: -1 }).wall(
          [
            [-BAY / 2, -11],
            [BAY / 2, -11],
            [BAY / 2, 0.05],
            [-BAY / 2, 0.05],
          ],
          [hole],
          { deep: 0.8, bevel: detail ? 0.1 : 0 },
        );
        if (!detail) return;
        k.paint(TRIM, { gloss: -0.6 }).block(BAY, 0.3, 0.4, { b: 0.06, y: -0.55, z: 0.05 });
        k.paint(WORN, { gloss: -1 }).block(2.7, 1.1, 0.8, { b: 0.12, x: -BAY / 2, y: -5.4, z: 0.2 });
      });
    // the vault, seen from a boat: once facing down, once facing up
    const down = [],
      up = [];
    for (let i = 0; i < hole.length - 1; i++) {
      const [az, ay] = hole[i],
        [bz, by] = hole[i + 1],
        a = [-HALF, ay, az],
        b = [HALF, ay, az],
        c = [HALF, by, bz],
        d = [-HALF, by, bz];
      down.push(...a, ...b, ...c, ...a, ...c, ...d);
      up.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
    k.paint(WORN, { gloss: -1 }).raw(down, { crease: 50 }).raw(up, { crease: 50 });
  };
}

/** A white post on the kerb. With a lamp it carries a lantern under a blue cap. */
const post = lamp => k => {
  k.paint(STONE, { gloss: -1 }).block(0.62, 0.8, 0.62, { b: 0.06, y: -0.2 });
  k.paint(TRIM, { gloss: -0.6 }).block(0.8, 0.13, 0.8, { b: 0.04, y: 0.6 });
  if (!lamp) return k.paint(TRIM, { gloss: -0.6 }).ball(0.24, { y: 0.86, seg: 8 });
  k.paint('#ffb45a', { glow: -3 }).cyl(0.17, 0.17, 0.42, { y: 0.94, seg: 6 });
  k.paint(SEA, { gloss: 0.3 }).cone(0.36, 0.32, { y: 1.31, seg: 6 });
};

/** A tapering white needle, 13 m tall, with a painted band and a lantern: they come in pairs and hold up the kangas. */
function needle(k) {
  k.paint(STONE, { gloss: -1 }).block(2.1, 1.7, 2.1, { b: 0.12, y: -0.6 });
  k.paint(TRIM, { gloss: -0.7 }).block(1.7, 0.3, 1.7, { b: 0.08, y: 1.1 });
  k.paint(TRIM, { gloss: -0.8 }).block(1.3, 11, 1.3, { b: 0.07, y: 1.3, taper: 0.5 });
  k.paint(TEAL, { gloss: -0.2 }).block(1.24, 0.8, 1.24, { b: 0.03, y: 3.2, taper: 0.95 });
  k.paint(CORAL, { gloss: -0.2 }).block(1.17, 0.24, 1.17, { b: 0.03, y: 4.15, taper: 0.97 });
  k.paint('#ffb45a', { glow: -3 }).cyl(0.24, 0.24, 0.6, { y: 12.3, seg: 6 });
  k.paint(SEA, { gloss: 0.3 }).cone(0.5, 0.6, { y: 12.9, seg: 6 });
}

/** A low kerb with a rope along it, for places where the view is worth more than a wall. */
export function ropeKerb(ctx, side, from, to) {
  ctx.ribbon({
    side,
    from,
    to,
    step: 5,
    chunk: 260,
    cast: false,
    profile: [
      [0.04, -0.7],
      [0.04, 0.26],
      [-0.03, 0.3],
      [-0.03, 0.38],
      [0.6, 0.38],
      [0.6, 0.3],
      [0.52, 0.26],
      [0.52, -0.9],
    ],
    colors: [STONE, TRIM, TRIM, TRIM, TRIM, TRIM, STONE],
  });
  // the rope sags between the posts
  ctx.ribbon({
    side,
    from,
    to,
    step: BAY / 4,
    chunk: 260,
    cast: false,
    base: 'wall',
    profile: s => {
      const u = (s % BAY) / BAY,
        h = 0.5 + 0.9 * (u - 0.5) ** 2 * 1.1;
      return [
        [0.27, h],
        [0.31, h + 0.07],
        [0.35, h],
      ];
    },
    colors: ['#e2b06a', '#b98242'],
  });
}

/** The posts that belong to it, one every arch, every third with a lantern. */
export function ropePosts(ctx, R, batch, sides, from, to) {
  const plain = prop([[post(false), 110]]),
    lamp = prop([[post(true), 190]]),
    [s0, s1] = R.span(from, to);
  for (let s = Math.ceil(s0 / BAY) * BAY, i = 0; s < s1; s += BAY, i++)
    for (const side of sides) {
      const p = R.edge(s, side, 0.3);
      batch.add(i % 3 ? plain : lamp, { x: p.x, y: p.y + 0.3, z: p.z, ry: R.across(s).ry });
    }
}

export function causeway(ctx, R) {
  for (const side of [1, -1]) ropeKerb(ctx, side, FROM - 0.04, TO);
  const stones = live(ctx, new B.Batch({ name: 'causeway' })),
    arch = prop([
      [archBay(true), 260],
      [archBay(false), 2200],
    ]);
  ropePosts(ctx, R, stones, [1, -1], FROM, TO);
  const [s0, s1] = R.span(FROM, TO);
  for (let s = s0 + 4, i = 0; s < s1; s += BAY, i++) {
    const m = R.across(s);
    stones.add(arch, { x: m.x, y: m.y - 0.28, z: m.z, ry: m.ry, rz: R.lean(s) });
  }
  const spire = prop([[needle, 1600]]);
  GATES.forEach((at, i) => {
    const s = ctx.track.sAt(at),
      m = R.across(s),
      span = m.w + 2.6;
    for (const side of [-1, 1]) {
      const p = R.edge(s, side, 1.45);
      stones.add(spire, { x: p.x, y: p.y, z: p.z, ry: m.ry });
    }
    stones.add(i % 2 ? B.kangaLine({ span, n: 7, seed: 5 + i, size: 2.4 }) : B.buntingLine({ span, sag: 1.6, seed: i }), {
      x: m.x,
      y: m.y + 11.6,
      z: m.z,
      ry: m.ry,
    });
  });
  // rally flags leaning in the sea wind, always on the lagoon side
  const flags = [B.flagPole({ print: 'flag:teal', h: 6 }), B.flagPole({ print: 'flag:rally', h: 6 })];
  for (let s = s0 + 40, i = 0; s < s1 - 60; s += 56, i++) {
    const p = R.edge(s, i % 2 ? 1 : -1, 0.95);
    stones.add(flags[i % 2], { x: p.x, y: p.y - 0.2, z: p.z, ry: R.across(s).ry });
  }
}
