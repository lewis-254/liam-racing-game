// The spit: thin water again, and islands of dark rock with white soda on their shoulders, birds asleep on them.
import { rng } from '../../core/math.js';
import { lakeRock } from '../props/flora_rocks.js';
import { SkyFlock } from '../props/fauna.js';
import { Batch } from '../props/signs.js';
import { live } from '../props/scenes.js';
import { canoe } from './things.js';
import { alive, beside } from './where.js';

/** control point, side, metres past the wall, size */
const ISLANDS = [
  [10.3, -1, 12, 3.4],
  [10.62, 1, 24, 6.5],
  [10.9, -1, 38, 9],
  [11.12, -1, 9, 4],
  [11.3, 1, 11, 4.4],
  [11.48, -1, 26, 7.5],
  [11.72, 1, 24, 6],
  [11.86, -1, 12, 4.2],
];

export function spit(ctx) {
  const r = rng(31),
    rocks = [],
    perches = [];
  for (const [at, side, past, size] of ISLANDS) {
    const c = beside(ctx, at, side, past, { afloat: true });
    rocks.push({ ...c, y: c.y - 0.25 * size, s: size, ry: r() * 6.28 });
    perches.push([c.x, c.y + size * 0.9, c.z, r() * 6.28]);
    for (let i = 0; i < 4; i++) {
      const a = r() * 6.28,
        d = size * r.range(1.2, 2.3),
        s = size * r.range(0.16, 0.45);
      rocks.push({ x: c.x + Math.sin(a) * d, y: c.y - 0.22 * s, z: c.z + Math.cos(a) * d, s, ry: r() * 6.28 });
    }
  }
  ctx.field([lakeRock(0), lakeRock(1), lakeRock(2)], rocks, { cell: 140 });
  const birds = alive(ctx, new SkyFlock({ kind: 'gull', mode: 'perch', count: 8, spots: perches, seed: 5, trigger: 60 }));
  // somebody's canoe, on its own way across the lake
  const boat = new Batch({ name: 'lost canoe' });
  boat.add(canoe({ color: '#3c7f8a' }), beside(ctx, 11.2, 1, 4, { afloat: true, turn: 0.7 }));
  live(ctx, boat);
  return { birds };
}
