// The crests: the road climbs red ridges, one great baobab on each. Giraffes stand on the skyline and a herd runs beside the cars.
import { flagPole, buntingLine, marshalPost } from '../props/structures.js';
import { prepare } from '../props/fauna.js';
import { herd, along, onlookers, batchFor } from './tools.js';

/** One great baobab for each crest: at, side, metres past the wall, size, seed. */
const TREES = [
  [6.95, -1, 9, 2, 0],
  [8.2, 1, 9, 2.4, 2],
  [10.02, -1, 14, 2.6, 0],
  [11.35, -1, 10, 2, 0],
  [12.5, 1, 9, 2.4, 2],
  [14.45, -1, 10, 2.2, 0],
];
/** Cuttings where the road was dug through a ridge: from, to, side, height. They close the view just before a crest opens it. */
const CUTS = [
  [7.25, 8.02, -1, 3.6],
  [7.4, 7.95, 1, 2.8],
  [11.55, 12.2, 1, 3.4],
  [11.75, 12.25, -1, 2.6],
  [13.25, 13.98, -1, 3.8],
  [13.35, 13.95, 1, 3],
];

export async function crests(ctx, terrain, grove) {
  const storm = ctx.variant === 'storm',
    r = ctx.rng(44),
    clear = [];
  cuttings(ctx);
  const trees = TREES.map(([at, side, past, s, seed]) => ({ ...ctx.beside(at, { side, past, h: -0.5 }), s, seed, ry: at * 3 }));
  for (const t of trees) grove.add('baobab', t.seed, t);
  clear.push(...trees.map(t => [t.x, t.z, 9]));
  const stones = trees.flatMap((t, i) =>
    Array.from({ length: 7 }, (_, k) => {
      const a = k * 0.9 + i,
        x = t.x + Math.cos(a) * (3.4 + (k % 3)) * t.s * 0.8,
        z = t.z + Math.sin(a) * (3.4 + (k % 3)) * t.s * 0.8;
      return { x, z, y: terrain.heightAt(x, z) - 0.2, ry: a, s: 0.5 + (k % 4) * 0.22 };
    }),
  );
  grove.add(
    'graniteBoulder',
    2,
    stones.filter(p => ctx.track.field([])(p.x, p.z).dist > 16.5),
  );

  // the herd: zebra outside, ostriches at the wall, impala leaping on the far side of the road
  await prepare(['zebra', 'giraffe', 'impala', 'ostrich'], () => ctx.step(0.66));
  // nearly as fast as a car, for as long as they feel like it
  const dust = '#dca468',
    run = { pace: 0.8, trigger: 215, dust };
  herd(ctx, terrain, { kind: 'zebra', count: storm ? 10 : 18, path: along(ctx, 8.8, 11.7, -21, 20), speed: 24, seed: 3, scale: 1.45, ...run });
  herd(ctx, terrain, {
    kind: 'ostrich',
    count: storm ? 3 : 5,
    path: along(ctx, 9.05, 11.7, -19.5, 20),
    speed: 25,
    seed: 7,
    scale: 1.15,
    ...run,
    fx: null,
  });
  herd(ctx, terrain, {
    kind: 'impala',
    extra: true,
    count: storm ? 6 : 11,
    path: along(ctx, 9.25, 11.4, 21, 16),
    speed: 23,
    seed: 5,
    scale: 1.25,
    ...run,
    fx: null,
  });

  // a trodden trail, so that you see their legs
  for (let u = 8.6; u < 11.8; u += 0.08)
    for (const [d, r2] of [
      [-20.5, 7],
      [21, 3],
    ]) {
      const p = ctx.beside(u, { d });
      clear.push([p.x, p.z, r2]);
    }

  // giraffes: three right at the roadside where the road swings away from them, the rest on the skyline behind
  const near = ctx.beside(9.78, { side: -1, past: 5.5 }),
    ridge = ctx.beside(10.22, { side: -1, past: 25 }),
    last = ctx.beside(13.02, { side: -1, past: 9 });
  if (storm)
    herd(ctx, terrain, { kind: 'giraffe', count: 5, path: along(ctx, 9.7, 13.2, -34, 10), trigger: 190, speed: 8, seed: 5, scale: 1.6, dust });
  else {
    herd(ctx, terrain, { kind: 'giraffe', count: 3, area: { x: near.x, z: near.z, r: 4 }, seed: 6, scale: 1.75 });
    herd(ctx, terrain, { kind: 'giraffe', extra: true, count: 4, area: { x: ridge.x, z: ridge.z, r: 10 }, seed: 5, scale: 1.5 });
    herd(ctx, terrain, { kind: 'giraffe', count: 3, area: { x: last.x, z: last.z, r: 5 }, seed: 8, scale: 1.6 });
  }
  clear.push([near.x, near.z, 8], [last.x, last.z, 8]);

  // the jump: bunting over the take-off, people on both banks
  const things = batchFor(ctx, 'the crest jump');
  for (const side of [-1, 1]) {
    const p = ctx.beside(13.72, { side, past: 1.4, h: -0.4 });
    things.add(flagPole({ h: 12 }), p);
  }
  things.add(buntingLine({ span: 32, sag: 1, seed: 7 }), ctx.beside(13.72, { h: 11.4 }));
  const deck = ctx.beside(14.3, { side: 1, past: 2.4 });
  things.add(marshalPost({ n: 3 }), { ...deck, ry: deck.ry + Math.PI * 1.5 });
  clear.push([deck.x, deck.z, 4]);
  if (!storm)
    grove.people.push(
      ...onlookers(ctx, r, { from: 14.02, to: 14.26, side: 1, rows: 3, fill: 0.6 }),
      ...onlookers(ctx, r, { from: 14.05, to: 14.3, side: -1, rows: 2, fill: 0.6 }),
    );
  return clear;
}

/** Red earth walls where the road was dug through, with grass hanging over the top edge. */
function cuttings(ctx) {
  const n = ctx.noise(17),
    C = c => new ctx.THREE.Color(c),
    low = C('#8c3a1c'),
    mid = C('#b9532a'),
    high = C('#d0733a'),
    grass = C('#cfa152');
  for (const [from, to, side, h] of CUTS)
    ctx.ribbon({
      from,
      to,
      side,
      base: 'wall',
      offset: 2.6,
      step: 3,
      taper: 26,
      cast: false,
      chunk: 300,
      name: 'cutting',
      profile: s => {
        const k = h * (0.86 + 0.3 * n.fbm(s * 0.05, side * 5));
        return [
          [-0.5, -0.6],
          [0.1, k * 0.3],
          [0.5, k * 0.34],
          [0.8, k * 0.72],
          [1.3, k * 0.78],
          [1.7, k],
          [4, k * 1.05],
          [9, k * 0.6],
          [15, -0.8],
        ];
      },
      colors: (s, seg, d, y, c) => {
        c.copy(seg > 4 ? grass : [low, mid, mid, high, high][seg]).lerp(low, 0.3 * Math.max(0, n.fbm(s * 0.13, seg * 2.3)));
      },
      warp: (v, s, j) => {
        v.x += 0.5 * n.fbm(s * 0.3, j * 1.7);
        v.z += 0.5 * n.fbm(s * 0.3 + 9, j * 1.7);
      },
    });
}
