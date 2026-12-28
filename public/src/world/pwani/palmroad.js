// The palm road home: two long rows of coconut palms throwing stripes across the road, market stalls, then the sea again.
import * as B from '../props/structures.js';
import { prop } from '../props/signs.js';
import { makuti } from '../props/structures_coast.js';
import { handcart, tukTuk } from '../props/vehicles.js';
import { coconutPalm } from '../props/flora.js';
import { ISLANDS } from './shore.js';
import { live } from '../props/scenes.js';
import { rng } from '../../core/math.js';

export function palmRoad(ctx, R) {
  const r = rng(31),
    palms = [],
    [s0, s1] = R.span(19.75, 24.9);
  for (const side of [-1, 1])
    for (let s = s0 + (side > 0 ? 5 : 0); s < s1; s += r.range(8.5, 11.5)) {
      const a = R.stand(s, side, 1, r.range(2.6, 4.2));
      palms.push({ x: a.x, y: R.land(a.x, a.z, a.y) - 0.2, z: a.z, ry: a.ry + r.range(-0.5, 0.5) - Math.PI / 4, s: r.range(1.05, 1.4) });
    }
  const kinds = ctx.quality.tier === 'high' || ctx.quality.tier === 'ultra' ? [1, 3, 0] : [1, 3];
  ctx.field(
    kinds.map(seed => coconutPalm(seed)),
    palms,
    { cell: 36, reach: ctx.quality.tier === 'low' ? 0.35 : 0.6 },
  );
  const market = live(ctx, new B.Batch({ name: 'market', reach: ctx.quality.tier === 'low' ? 0.4 : 0.7 })),
    stalls = [1, 2, 3, 4, 5].map(seed => B.stall({ seed })),
    people = [];
  R.row(21.3, 22.5, 1, {
    past: 1.7,
    gap: 1.6,
    next: () => r.pick(stalls),
    put: (p, a) => market.add(p, { x: a.x, y: a.y - 0.42, z: a.z, ry: a.ry }),
  });
  people.push(...R.people(21.2, 22.6, 1, { rows: 1, gap: 2.2, past: 0.7, seed: 21 }));
  village(ctx, R, r, people);
  // kangas and pennants strung between the tallest palms, high over the road
  const over = live(ctx, new B.Batch({ name: 'over the palm road' }));
  [20.35, 21.25, 22.55, 23.35, 24.25].forEach((at, i) => {
    const m = R.across(ctx.track.sAt(at));
    over.add(i % 2 ? B.buntingLine({ span: m.w + 5, sag: 1.5, seed: i }) : B.kangaLine({ span: m.w + 5, n: 7, seed: 8 + i, size: 2.3 }), {
      x: m.x,
      y: m.y + 10.4,
      z: m.z,
      ry: m.ry,
    });
  });
  return people;
}

/** Little groups of palms on the islands in the lagoon. */
export function islandPalms(ctx, R) {
  const r = rng(17),
    palms = [];
  for (const [x, z, radius, height] of ISLANDS) {
    if (height < 1.2) continue;
    for (let i = 0; i < 3 + radius / 8; i++) {
      const a = r() * 6.28,
        d = Math.sqrt(r()) * radius * 0.55,
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d * 0.7;
      palms.push({ x: px, y: R.land(px, pz, 1) - 0.2, z: pz, ry: r() * 6.28, s: r.range(0.85, 1.3) });
    }
  }
  ctx.field([coconutPalm(1), coconutPalm(3)], palms, { cell: 60, cast: false });
}

/** A house of the coast villages: lime-washed walls, a carved door, a deep roof of palm thatch with a bench in its shade. Faces +Z. */
const hut = (lime, shutter) => k => {
  k.paint(lime, { gloss: -1 }).block(6.4, 2.7, 4.6, { b: 0.1, y: -0.3, z: -0.4 });
  k.paint('#b98d62', { gloss: -1 }).block(6.5, 0.5, 4.7, { b: 0.06, y: -0.3, z: -0.4 });
  k.print('door', 1.25, 2, { x: -0.7, y: 1, z: 1.93 });
  k.paint(shutter, { gloss: -0.2 });
  for (const x of [-2.3, 1.5]) k.block(0.95, 0.95, 0.12, { b: 0.03, x, y: 1.05, z: 1.92 });
  k.paint('#efe5cf', { gloss: -0.8 }).block(2.2, 0.42, 0.5, { b: 0.05, x: 1.7, y: -0.02, z: 2.35 });
  makuti(k, 7.6, 6.6, 2.45, 2.5, { poles: true });
};
const simpleHut = lime => k => {
  k.paint(lime).box(6.4, 2.7, 4.6, { y: 1.05, z: -0.4 });
  makuti(k, 7.6, 6.6, 2.45, 2.5, { lod: 1, poles: false });
};

/** Houses among the palms on both sides, with donkeys, handcarts and children running to the wall. */
function village(ctx, R, r, people) {
  const homes = live(ctx, new B.Batch({ name: 'village', reach: ctx.quality.tier === 'low' ? 0.5 : 1 }));
  const kinds = [
    ['#f4ecd9', '#12908b'],
    ['#f3dcc0', '#c23b2a'],
    ['#dfeae2', '#0f5876'],
  ].map(([a, b]) =>
    prop([
      [hut(a, b), 95],
      [simpleHut(a), 700],
    ]),
  );
  const spots = [
    [22.75, -1, 9],
    [23, 1, 8],
    [23.25, -1, 15],
    [23.32, 1, 14],
    [23.62, -1, 8],
    [23.75, 1, 9.5],
    [24.05, -1, 13],
    [24.12, 1, 16],
    [24.4, -1, 9],
    [24.5, 1, 10],
    [20.6, 1, 12],
    [20.95, 1, 9],
    [21, -1, 14],
    [21.6, -1, 10],
    [22.1, -1, 13],
  ];
  spots.forEach(([at, side, past], i) => {
    const a = R.stand(ctx.track.sAt(at), side, 7, past);
    homes.add(kinds[i % 3], { x: a.x, y: R.land(a.x, a.z, a.y) + 0.3, z: a.z, ry: a.ry + r.range(-0.35, 0.35) });
  });
  const beside = (p, at, side, past, turn, o) => {
    const a = R.stand(ctx.track.sAt(at), side, 2, past);
    homes.add(p, { x: a.x, y: R.land(a.x, a.z, a.y), z: a.z, ry: a.ry + turn, ...o });
  };
  beside(handcart({ load: 'cans', seed: 4 }), 22.9, 1, 2.6, 1.4);
  beside(tukTuk({ seed: 3 }), 23.5, -1, 3.2, 1.3, { color: '#12b5ae' });
  beside(tukTuk({ seed: 5 }), 22.72, 1, 3, 1.8, { color: '#ff6a4d' });
  people.push(
    ...R.people(23.4, 23.7, 1, { rows: 2, gap: 1.3, past: 0.7, seed: 61, kind: 'child' }),
    ...R.people(22.8, 24.6, -1, { rows: 1, gap: 7, past: 0.8, seed: 62 }),
    ...R.people(24.2, 24.7, 1, { rows: 1, gap: 4, past: 0.8, seed: 63 }),
  );
}
