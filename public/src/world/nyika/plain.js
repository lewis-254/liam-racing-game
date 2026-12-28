// The plain: the start under a painted gate, a wooden stand, a ranger post with safari jeeps, and beyond them grass to the foot of
// the mountain.
import { StartGate, stand, rangerPost, flagPole, buntingLine, marshalPost, distanceBoard } from '../props/structures.js';
import { graniteBoulder } from '../props/flora.js';
import { car, lorry } from '../props/vehicles.js';
import { SkyFlock, prepare } from '../props/fauna.js';
import { herd, onlookers, facing, batchFor } from './tools.js';

/** Umbrella trees that frame the road to the mountain: at, side, metres past the wall, size, seed. */
const TREES = [
  [0.72, 1, 5.5, 1.9, 2],
  [1.12, -1, 6, 2.1, 3],
  [1.95, 1, 17, 1.7, 0],
  [2.5, -1, 15, 1.8, 0],
  [29.35, -1, 9, 1.8, 2],
  [28.95, 1, 12, 1.6, 3],
];

export async function plain(ctx, terrain, grove) {
  const r = ctx.rng(31),
    few = ctx.quality.tier === 'low',
    storm = ctx.variant === 'storm',
    things = batchFor(ctx, 'the start'),
    road = ctx.beside(0);

  const gate = new StartGate({ world: 'nyika', width: 29.6 });
  gate.group.position.set(road.x, road.y, road.z);
  gate.group.rotation.y = road.ry;
  ctx.add(gate.group);
  if (few)
    gate.group.traverse(o => {
      o.castShadow = false;
    });
  ctx.update((dt, t) => gate.update(dt, t));
  ctx.onDispose(() => gate.dispose());
  ctx.on('race:light', ({ n }) => gate.setLights(n));
  ctx.on('race:go', () => gate.setLights(0));
  ctx.on('race:final-lap', () => gate.showFinish(true));
  ctx.on('race:gate', ({ finish }) => gate.showFinish(finish));

  // the stand, full of people
  const seats = stand({ width: 24, rows: 5, seed: 2 }),
    at = ctx.beside(29.8, { side: 1, past: 3.4 }),
    yaw = at.ry - Math.PI / 2,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  things.add(seats, { ...at, ry: yaw });
  const seated = seats.seats
    .map(p => ({ x: at.x + p.x * c + p.z * s, y: at.y + p.y, z: at.z - p.x * s + p.z * c, ry: yaw + p.ry }))
    .filter(() => r() < (storm ? 0.3 : 0.72));
  const standing = [
    ...onlookers(ctx, r, { from: 0.06, to: 0.5, side: 1, fill: storm ? 0.2 : 0.5 }),
    ...onlookers(ctx, r, { from: 29.5, to: 29.98, side: -1, rows: 3, fill: storm ? 0.25 : 0.5 }),
    ...onlookers(ctx, r, { from: 0.04, to: 0.3, side: -1, fill: storm ? 0.2 : 0.5 }),
  ];
  grove.people.push(...seated, ...standing);

  // the ranger post, jeeps beside it, Baraka's water lorry in the shade
  const post = ctx.beside(0.42, { side: -1, past: 15 });
  things.add(rangerPost({ seed: 1 }), { ...post, ry: facing(post, road) });
  const parked = [
    [0.16, -1, 6.5, 1.9, '#c9b98a'],
    [0.2, -1, 12, 1.6, '#b9a878'],
    [0.86, -1, 7, 0.5, '#c9b98a'],
    [29.9, 1, 13, 2.2, '#c9b98a'],
  ];
  for (const [u, side, past, turn, color] of few ? parked.slice(2) : parked) {
    const p = ctx.beside(u, { side, past });
    things.add(car('jeep', { safari: true }), { ...p, ry: p.ry + turn, color });
  }
  const tanker = ctx.beside(0.62, { side: -1, past: 9 });
  things.add(lorry('maji'), { ...tanker, ry: tanker.ry + 0.35 });
  const deck = ctx.beside(0.03, { side: -1, past: 1.8 });
  things.add(marshalPost({ n: 1 }), { ...deck, ry: deck.ry + Math.PI / 2 });

  // flags all the way down to the gate, and white painted stones along the bank
  for (let i = 0; i < 9; i += few ? 2 : 1)
    for (const side of [-1, 1]) {
      const p = ctx.beside(29.42 + i * 0.13, { side, past: 1.1 });
      things.add(flagPole({ print: i % 2 ? 'flag:rally' : 'flag:teal' }), p);
    }
  const across = ctx.beside(0.9, { h: 8.8 });
  if (!storm) things.add(buntingLine({ span: 34, sag: 1.2, seed: 4 }), across);
  if (!storm)
    for (const side of [-1, 1]) {
      const p = ctx.beside(0.9, { side, past: 2.2, h: -0.4 });
      things.add(flagPole({ print: 'flag:rally', h: 9 }), p);
    }
  const stones = [];
  for (let i = 0; i < 30; i += few ? 2 : 1)
    for (const side of [-1, 1]) {
      const p = ctx.beside(29.1 + i * 0.06, { side, past: 0.3, h: 0.1 });
      stones.push({ ...p, ry: i * 2.1, s: 0.19 + (i % 3) * 0.03, color: '#ffffff' });
    }
  ctx.field(whitened(graniteBoulder(0)), stones, { cast: false, reach: 0.8, cell: 60 });
  for (const [n, u] of [
    [150, 2.72],
    [100, 3.04],
    [50, 3.36],
  ])
    things.add(distanceBoard({ n }), ctx.beside(u, { side: 1, past: 0.8, h: 0.3 }));

  const trees = TREES.map(([u, side, past, size, seed]) => ({ ...ctx.beside(u, { side, past, h: -0.3 }), s: size, seed, ry: u * 5 }));
  for (const t of trees) grove.add('acacia', t.seed, t);

  // gazelle on the grass, vultures turning far out
  await prepare(['gazelle', 'ostrich', 'vulture'], () => ctx.step(0.61));
  const grass = ctx.beside(1.7, { side: -1, past: 46 }),
    birds = ctx.beside(2.2, { side: 1, past: 60 });
  if (!storm) {
    herd(ctx, terrain, { kind: 'gazelle', extra: true, count: 12, area: { x: grass.x, z: grass.z, r: 26 }, seed: 6 });
    herd(ctx, terrain, { kind: 'ostrich', extra: true, count: 4, area: { x: birds.x, z: birds.z, r: 20 }, seed: 9 });
  }
  birdsOf(ctx, new SkyFlock({ kind: 'vulture', count: 4, at: [birds.x, birds.y + 34, birds.z], r: 46, seed: 2 }));
  return [
    [at.x, at.z, 17],
    [post.x, post.z, 17],
    [tanker.x, tanker.z, 8],
    ...trees.map(t => [t.x, t.z, 8]),
    [ctx.beside(0.2, { side: -1, past: 8 }).x, ctx.beside(0.2, { side: -1, past: 8 }).z, 11],
  ];
}

/** Birds need the clock as well as the cameras. */
export function birdsOf(ctx, flock) {
  ctx.add(flock.group);
  ctx.update((dt, t, { cameras }) => flock.update(dt, t, cameras));
  ctx.on('car:horn', ({ car: by }) => flock.horn(by));
  ctx.onDispose(() => flock.dispose());
  return flock;
}

/** The same stone with a coat of whitewash. */
function whitened(stone) {
  for (const l of stone.lods) {
    const c = l.geometry.attributes.color;
    for (let i = 0; i < c.count; i++) {
      const v = Math.min(1, 0.55 + c.getX(i) * 0.9);
      c.setXYZ(i, v, v * 0.97, v * 0.9);
    }
  }
  return stone;
}
