// The river: a shallow brown ford under doum palms, elephants drinking and dusting themselves close to the wall, warthogs trotting
// off with their tails up.
import { car } from '../props/vehicles.js';
import { place } from '../props/structures.js';
import { figure } from '../props/people.js';
import { prop } from '../props/signs.js';
import { prepare, SkyFlock } from '../props/fauna.js';
import { RIVER, WATER_Y } from './line.js';
import { herd, along, batchFor } from './tools.js';
import { birdsOf } from './plain.js';

/** The family at the water: at, side, metres past the wall. Those on the left stand against the sun as you come in, the others
 *  right beside the car. */
const ELEPHANTS = [
  [22.02, 1, 5],
  [22.1, 1, 9],
  [22.24, 1, 3.4],
  [22.4, 1, 6],
  [22.52, 1, 3.2],
  [22.46, -1, 4],
  [22.58, -1, 7.5],
  [22.66, -1, 3.6],
];

export async function river(ctx, terrain, grove) {
  const storm = ctx.variant === 'storm',
    r = ctx.rng(8),
    field = ctx.track.field([]),
    things = batchFor(ctx, 'river'),
    clear = [];
  await prepare(['elephant', 'warthog', 'starling'], () => ctx.step(0.7));
  if (storm)
    herd(ctx, terrain, {
      kind: 'elephant',
      voice: 'elephant',
      count: 7,
      path: along(ctx, 22.42, 25, -21.5, 14),
      trigger: 150,
      speed: 5,
      seed: 2,
      scale: 1.4,
      dust: '#d8a060',
    });
  else {
    const spots = ELEPHANTS.map(([at, side, past]) => {
      const p = ctx.beside(at, { side, past });
      return [p.x, Math.max(p.y, WATER_Y - 0.5), p.z, p.ry + side * (1.2 + r() * 0.9)];
    });
    herd(ctx, terrain, {
      kind: 'elephant',
      voice: 'elephant',
      spots,
      ground: null,
      does: ['drink', 'dust', 'idle', 'dust'],
      seed: 2,
      dust: '#dba271',
      young: 0.3,
      scale: 1.5,
    });
    herd(ctx, terrain, {
      kind: 'warthog',
      extra: true,
      count: 5,
      path: along(ctx, 22.75, 24.2, -20.5, 12),
      trigger: 110,
      speed: 9,
      pace: 0.3,
      seed: 6,
      dust: '#d8a060',
      young: 0.5,
    });
  }

  // palms, fever trees and reeds along the banks
  const bank = (count, a, b) =>
    Array.from({ length: count }, () => {
      const p = RIVER[Math.floor(r() * 7)],
        q = r() * Math.PI * 2,
        d = a + r() * (b - a),
        x = p[0] + Math.cos(q) * d,
        z = p[1] + Math.sin(q) * d;
      return { x, z, y: terrain.heightAt(x, z) - 0.15, ry: q * 3, s: 0.85 + r() * 0.6 };
    }).filter(p => field(p.x, p.z).dist > 20);
  const share = (kind, seeds, items) => items.forEach((p, i) => grove.add(kind, seeds[i % seeds.length], p));
  share(
    'doumPalm',
    [0, 1],
    [
      ...bank(44, 20, 52)
        .filter(p => p.y > WATER_Y)
        .map(p => ({ ...p, s: p.s * 1.25 })),
      ...FRAME.map(([at, side, past, s]) => ({ ...ctx.beside(at, { side, past, h: -0.3 }), s, ry: at * 9 })),
    ],
  );
  share(
    'feverTree',
    [0],
    bank(16, 34, 70).filter(p => p.y > WATER_Y + 0.5),
  );
  const wet = p => p.y > WATER_Y - 0.8 && p.y < WATER_Y + 0.5;
  share('reeds', [0, 1], tufts(ctx, terrain, r));
  share('papyrus', [0], bank(130, 8, 27).filter(wet));
  share(
    'graniteBoulder',
    [2],
    bank(24, 10, 30).map(p => ({ ...p, s: p.s * 0.8 })),
  );

  // the ranger who counts the fish: his jeep on the bank, himself up to the knees
  const jeep = ctx.beside(21.98, { side: -1, past: 5.5 });
  things.add(car('jeep', { safari: true }), { ...jeep, ry: jeep.ry + 0.7, color: '#7f8a5a' });
  clear.push([jeep.x, jeep.z, 5]);
  const man = ctx.beside(22.24, { side: -1, past: 2.2 }),
    ranger = prop([
      [
        k =>
          figure(k, {
            wear: ['shorts', 'hat', 'pack'],
            top: '#8a8f5a',
            bottom: '#6b6a44',
            skin: '#5f3a29',
            head: [0.2, -0.5],
            R: [0.2, 1.1, 0, 0.6],
            lean: 0.18,
          }),
        400,
      ],
    ]);
  ctx.add(place(ranger, { ...man, y: WATER_Y - 0.38, ry: man.ry + 1.9 }));

  const sky = ctx.beside(22.6, { side: 1, past: 30 });
  birdsOf(ctx, new SkyFlock({ kind: 'starling', count: 26, at: [sky.x, sky.y + 13, sky.z], r: 30, mode: storm ? 'stream' : undefined, seed: 5 }));
  return clear;
}

/** Tall palms that frame the ford as you come round the bend. */
const FRAME = [
  [21.72, 1, 5, 1.7],
  [21.8, -1, 6, 1.9],
  [21.86, -1, 10, 1.5],
  [22.98, 1, 6, 1.8],
  [23.04, 1, 10, 1.4],
  [23.02, -1, 5, 1.6],
  [22.95, -1, 12, 1.8],
];

/** Clumps of reed at the edge of the ford, so that the way through reads. */
function tufts(ctx, terrain, r) {
  const list = [];
  for (let u = 21.86; u < 22.98; u += 0.022)
    for (const side of [-1, 1]) {
      if (r() < 0.42 || (side < 0 && Math.abs(u - 22.2) < 0.09) || (side > 0 && u > 22.3 && u < 22.8 && r() < 0.7)) continue;
      const p = ctx.beside(u, { side, past: 0.8 + r() * 1.8 });
      list.push({ x: p.x, z: p.z, y: Math.max(WATER_Y - 0.5, terrain.heightAt(p.x, p.z)) - 0.1, ry: r() * 6, s: 0.6 + r() * 0.5 });
    }
  return list;
}
