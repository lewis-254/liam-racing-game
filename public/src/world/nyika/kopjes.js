// The kopjes: through the log gate of the reserve, then piled granite taller than houses on both sides of the long
// left-hander, hyraxes sunning on top, and out through a natural arch.
import { marshalPost } from '../props/structures.js';
import { prepare, SkyFlock } from '../props/fauna.js';
import { herd, topOf, onlookers, batchFor } from './tools.js';
import { reserveGate, teaStop } from './things.js';
import { birdsOf } from './plain.js';
import { eye } from './arch.js';

/** Boulder piles: at, side (1 right, -1 left), clear metres between wall and stone, size, seed. The outside of the bend (right) is a
 *  wall of granite in full sun; the inside (left) stands further back so that the eye can follow the road, and shows its shaded
 *  face. */
const PILES = [
  [3.62, 1, 3, 2.4, 2],
  [3.86, 1, 4, 3.6, 1],
  [4.1, 1, 3, 2.2, 0],
  [4.3, 1, 5, 4.6, 2],
  [4.56, 1, 3, 2.4, 1],
  [4.8, 1, 6, 5.2, 0],
  [5.08, 1, 3, 2.6, 2],
  [5.3, 1, 5, 4.2, 1],
  [5.58, 1, 3, 2.6, 0],
  [5.86, 1, 5, 3.6, 2],
  [3.66, -1, 9, 2.8, 0],
  [4.02, -1, 13, 3.4, 1],
  [4.38, -1, 10, 4.4, 2],
  [4.74, -1, 15, 3.2, 0],
  [5.12, -1, 10, 4.8, 1],
  [5.5, -1, 11, 3.4, 2],
  [5.85, -1, 9, 2.6, 0],
];
/** Warm stone where the sun falls on it, a darker rose-brown for the piles seen against the light. */
const LIT = ['#f6d9bc', '#ecc9aa', '#fbe2c8'],
  SHADED = ['#b89684', '#a98876', '#c4a28e'];

export async function kopjes(ctx, terrain, grove) {
  const storm = ctx.variant === 'storm',
    kinds = [0, 1, 2].map(seed => grove.model('kopje', seed)),
    clear = [];
  const piles = PILES.map(([at, side, gap, s, seed], i) => ({
    ...ctx.beside(at, { side, past: gap + s * 4.4, h: -0.25 * s }),
    s,
    seed,
    at,
    side,
    ry: at * 7 + i,
    color: (side > 0 ? LIT : SHADED)[i % 3],
  }));
  for (const p of piles) grove.add('kopje', p.seed, p);
  await ctx.step(0.62);
  clear.push(...piles.map(p => [p.x, p.z, p.s * 5]));

  // something alive on top of the big ones: a candle tree or an umbrella tree, and a family of hyraxes
  const candles = [],
    sunning = [];
  for (const p of piles) {
    const y = topOf(kinds[p.seed], p, p.x, p.z);
    if (y === null) continue;
    if (p.s > 2.8) candles.push({ x: p.x, y: y - 0.35, z: p.z, s: 0.75, ry: p.at });
    if (p.s < 3)
      for (const [dx, dz] of [
        [0.8, 0.5],
        [-0.9, 0.6],
        [0.2, -1.1],
        [1.6, -0.4],
      ]) {
        const x = p.x + dx * p.s * 0.5,
          z = p.z + dz * p.s * 0.5,
          h = topOf(kinds[p.seed], p, x, z);
        if (h > y - 1.6) sunning.push([x, h - 0.02, z, p.at * 9 + dx]);
      }
  }
  grove.add('euphorbia', 0, candles);
  await prepare(['hyrax', 'vulture'], () => ctx.step(0.63));
  herd(ctx, terrain, { kind: 'hyrax', extra: true, spots: sunning, ground: null, seed: 4, scale: 1.5, seen: 260 });

  // the gate of the reserve, a wooden arch over the road
  const things = batchFor(ctx, 'reserve gate'),
    g = ctx.beside(3.42);
  things.add(reserveGate({ span: 31 }), g);
  for (const side of [-1, 1]) {
    const p = ctx.beside(3.42, { side, past: 2 });
    clear.push([p.x, p.z, 5]);
  }
  const post = ctx.beside(4.5, { side: -1, past: 2.4 });
  things.add(marshalPost({ n: 2 }), { ...post, ry: post.ry - Math.PI / 2 });
  clear.push([post.x, post.z, 4]);
  if (!storm) grove.people.push(...onlookers(ctx, ctx.rng(12), { from: 3.2, to: 3.4, side: 1, rows: 2, fill: 0.6 }));

  // out through the Needle's Eye, into the sun
  clear.push(...eye(ctx, grove));

  // tea for whoever finds the parcel here
  const tea = ctx.beside(6.2, { side: 1, past: 2.3 });
  things.add(teaStop(), { ...tea, ry: tea.ry - Math.PI / 2 });
  clear.push([tea.x, tea.z, 4.5]);

  // vultures turning above
  const high = ctx.beside(5, { side: -1, past: 60 });
  birdsOf(ctx, new SkyFlock({ kind: 'vulture', count: 6, at: [high.x, high.y + 52, high.z], r: 42, mode: storm ? 'stream' : 'soar', seed: 3 }));
  return clear;
}
