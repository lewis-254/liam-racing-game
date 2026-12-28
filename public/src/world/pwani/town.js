// The old town: coral-stone houses shoulder to shoulder, carved doors, kangas drying over the street, a square with the lighthouse behind it.
import * as B from '../props/structures.js';
import * as P from '../props/people.js';
import { frangipani } from '../props/flora.js';
import { handcart } from '../props/vehicles.js';
import { live } from '../props/scenes.js';
import { rng } from '../../core/math.js';

const FROM = 9.62,
  TO = 15,
  SQUARE = [13.5, 14.15];
const ARCHES = [10.35, 12.45, 14.62];

export async function town(ctx, R) {
  const lean = ctx.quality.tier === 'low' || ctx.quality.tier === 'medium';
  // on weaker machines the houses change to their simple shapes sooner, and only the houses themselves throw shadows
  const r = rng(77),
    reach = { low: 0.32, medium: 0.36 }[ctx.quality.tier] || 0.85,
    houses = live(ctx, new B.Batch({ name: 'old town', reach, cast: ctx.quality.tier !== 'low' })),
    over = live(ctx, new B.Batch({ name: 'over the street', cast: !lean }));
  const pool = [];
  for (let i = 0; i < 16; i++) {
    pool.push(B.house({ seed: 20 + i, shop: i % 3 === 0, balcony: i % 3 === 1 ? 'wide' : undefined, flowers: i % 4 === 1 }));
    if (i % 4 === 3) await ctx.step(0.35 + i * 0.005);
  }
  let n = 0;
  const next = () => pool[(n = (n + r.int(1, 5)) % pool.length)];
  const put = (p, a) => houses.add(p, { x: a.x, y: a.y, z: a.z, ry: a.ry });
  for (const side of [1, -1]) {
    R.row(FROM, SQUARE[0], side, { past: 1.5, gap: 0.02, clear: 1, next, put });
    R.row(SQUARE[1], TO - 0.1, side, { past: 1.5, gap: 0.02, clear: 1, next, put });
    R.row(SQUARE[0], SQUARE[1], side, { past: 11, gap: 0.1, clear: 3, next, put });
    // the houses behind, seen over the roofs and down the lanes
    R.row(FROM + 0.1, TO - 0.2, side, {
      past: 19,
      gap: 3.5,
      clear: 6,
      next,
      put: (p, a) => houses.add(p, { x: a.x, y: Math.max(1.2, R.land(a.x, a.z, a.y)) + (side < 0 ? 2.2 : 0.3), z: a.z, ry: a.ry, min: 1 }),
    });
  }
  await ctx.step(0.45);
  for (const [i, at] of ARCHES.entries()) {
    const m = R.across(ctx.track.sAt(at));
    over.add(B.streetArch({ span: m.w + 0.8, clear: 8, seed: 3 + i }), { x: m.x, y: m.y, z: m.z, ry: m.ry });
  }
  // cloth and lanterns across the street
  const lines = [1, 2, 3, 4].map(seed => B.kangaLine({ span: 24.6, n: 6 + (seed % 3), seed, lamps: seed % 2 === 0 })),
    lamps = B.lanternLine({ span: 24.6 });
  const [s0, s1] = R.span(FROM + 0.15, TO - 0.25);
  for (let s = s0, i = 0; s < s1; s += r.range(24, 38), i++) {
    if (ARCHES.some(a => Math.abs(ctx.track.sAt(a) - s) < 11)) continue;
    const m = R.across(s);
    over.add(i % 4 === 3 ? lamps : lines[i % 4], { x: m.x, y: m.y + r.range(9.4, 10.4), z: m.z, ry: m.ry + r.range(-0.12, 0.12) });
  }
  // the square: elders over a game of bao, juice under umbrellas, a loaded handcart, flowering trees
  const square = live(ctx, new B.Batch({ name: 'square', cast: !lean })),
    here = (at, side, past, turn = 0) => {
      const a = R.stand(ctx.track.sAt(at), side, 2, past);
      return { x: a.x, y: a.y - 0.05, z: a.z, ry: a.ry + turn };
    };
  square.add(P.vendor({ seed: 1 }), here(13.62, -1, 4.2, 0.3));
  square.add(P.vendor({ seed: 2 }), here(13.98, -1, 5));
  square.add(P.vendor({ seed: 3 }), here(13.86, 1, 6.4, -0.3));
  square.add(P.baoPlayers({ seed: 1 }), here(13.78, -1, 3.2));
  square.add(handcart({ seed: 1 }), here(14.05, -1, 3.6, 1.2));
  square.add(handcart({ load: 'fruit', seed: 2 }), here(10.62, -1, 0.75, Math.PI / 2));
  ctx.field(
    frangipani(0),
    [here(13.7, -1, 7.4), here(13.93, -1, 7.8), here(13.66, 1, 7.6), here(14.02, 1, 8)].map((a, i) => ({ ...a, s: 1.5 + i * 0.12, ry: i * 2 })),
    { cell: 200 },
  );
  return [
    ...R.people(SQUARE[0] + 0.05, SQUARE[1], -1, { rows: 2, gap: 2.1, past: 1, seed: 14, fill: 0.6 }),
    ...R.people(FROM + 0.1, SQUARE[0], 1, { rows: 1, gap: 6, past: 0.55, seed: 11 }),
    ...R.people(FROM + 0.1, SQUARE[0], -1, { rows: 1, gap: 7, past: 0.55, seed: 12 }),
    ...R.people(SQUARE[0], SQUARE[1], 1, { rows: 2, gap: 1.6, past: 0.9, seed: 13 }),
  ];
}

/** The lighthouse stands at the end of the view from the square. */
export function lighthouse(ctx, R) {
  const l = new B.Lighthouse({ h: 30 }),
    x = 737,
    z = -590;
  ctx.place(l.group, { x, y: R.land(x, z, 14) - 0.5, z, s: 1.55 });
  ctx.update((dt, t) => l.update(dt, t));
}
