// The red road home: termite mounds and whistling thorns, then a village behind its fence, children racing you along it, and a
// football match.
import { roadSign, kangaLine, stall, flagPole } from '../props/structures.js';
import { boda, handcart } from '../props/vehicles.js';
import { prepare } from '../props/fauna.js';
import { herd, along, edge, onlookers, built, facing, batchFor } from './tools.js';
import { hut, goal } from './things.js';

const FENCE = [24.35, 26.35]; // the village, on the left

export async function home(ctx, terrain, grove) {
  const storm = ctx.variant === 'storm',
    r = ctx.rng(77),
    things = batchFor(ctx, 'village'),
    clear = [];
  const mounds = ctx
    .plant({ count: 24, seed: 12, near: 2.4, far: 30, bias: 1.5, from: 23.2, to: 24.3, gap: 6, scale: [1, 2.1] })
    .concat(ctx.plant({ count: 16, seed: 13, near: 2.4, far: 34, bias: 1.4, from: 26.4, to: 28.2, gap: 7, scale: [1, 1.9] }));
  mounds.forEach((p, i) => grove.add('termiteMound', i % 2, p));

  // houses in a loose ring, further back ones between them
  for (const [u, past, seed, s] of [
    [24.5, 7.4, 1, 1.6],
    [24.68, 16, 2, 1.8],
    [24.86, 7, 3, 1.5],
    [25.04, 17, 4, 1.8],
    [25.24, 7.6, 5, 1.65],
    [25.48, 18, 1, 1.8],
    [25.66, 8, 2, 1.55],
    [25.86, 17, 3, 1.7],
    [26.04, 7.2, 4, 1.55],
    [26.24, 15, 5, 1.65],
  ]) {
    const p = ctx.beside(u, { side: -1, past });
    things.add(hut({ seed }), { ...p, y: p.y - 0.1, ry: facing(p, ctx.beside(u, { d: 0 })) + (r() - 0.5), s });
    clear.push([p.x, p.z, 6]);
  }
  for (const [u, past, seed, s] of [
    [25.62, 8.6, 3, 1.65],
    [25.84, 17, 5, 1.8],
    [26.02, 8, 1, 1.5],
    [26.26, 15, 2, 1.7],
  ]) {
    const p = ctx.beside(u, { side: 1, past });
    things.add(hut({ seed }), { ...p, y: p.y - 0.1, ry: facing(p, ctx.beside(u, { d: 0 })) + (r() - 0.5), s });
    clear.push([p.x, p.z, 6]);
  }
  fence(ctx);
  hearths(ctx, storm);
  const stand1 = ctx.beside(25.5, { side: -1, past: 3.4 });
  things.add(stall({ seed: 2 }), { ...stand1, ry: facing(stand1, ctx.beside(25.5, { d: 0 })) });
  clear.push([stand1.x, stand1.z, 4]);
  const cart = ctx.beside(24.98, { side: -1, past: 4.2 });
  things.add(handcart({ load: 'cans' }), { ...cart, ry: cart.ry + 2.4 });
  const bike = ctx.beside(25.66, { side: -1, past: 4 });
  things.add(boda('milk'), { ...bike, ry: bike.ry - 0.8 });
  for (const [u, seed] of [
    [25.12, 3],
    [25.72, 6],
  ]) {
    for (const side of [-1, 1]) {
      const p = ctx.beside(u, { side, past: 1.5, h: -0.4 });
      things.add(flagPole({ h: 10 }), p);
    }
    if (!storm) things.add(kangaLine({ span: 32, n: 9, seed, size: 2.3 }), ctx.beside(u, { h: 10 }));
  }

  // children run along the fence with the cars; others watch, wave and jump
  const people = [];
  for (let i = 0; i < 9; i++) {
    const p = ctx.beside(24.5 + i * 0.19, { side: -1, past: 2 });
    people.push({ ...p, ry: p.ry + Math.PI, kind: 'child', action: 'walk', range: 7 });
  }
  people.push(
    ...onlookers(ctx, r, { from: 24.4, to: 26.3, side: -1, past: 1.7, rows: 1, gap: 2.2, fill: 0.75, kind: 'child' }),
    ...onlookers(ctx, r, { from: 25, to: 25.9, side: -1, past: 3, rows: 1, gap: 2.6, fill: 0.6 }),
    ...onlookers(ctx, r, { from: 25.05, to: 25.3, side: 1, rows: 2, fill: 0.6 }),
  );

  // the pitch, on the right: two goals, a ball in the air, everybody
  const mid = ctx.beside(24.95, { side: 1, past: 27 }),
    way = ctx.beside(24.95).ry;
  for (const e of [-1, 1]) {
    const x = mid.x - Math.sin(way) * e * 17,
      z = mid.z - Math.cos(way) * e * 17;
    things.add(goal(), { x, y: terrain.heightAt(x, z), z, ry: way + (e > 0 ? 0 : Math.PI) });
  }
  if (!storm)
    for (let i = 0; i < 13; i++) {
      const x = mid.x + (r() - 0.5) * 26,
        z = mid.z + (r() - 0.5) * 16;
      people.push({ x, z, y: terrain.heightAt(x, z), ry: r() * 6.3, kind: i % 3 ? 'child' : 'youth', action: 'walk', range: 4 + r() * 4 });
    }
  clear.push([mid.x, mid.z, 21]);
  grove.people.push(...(storm ? people.filter((_, i) => i % 4 === 0) : people));

  for (const [name, u, side] of [
    ['road:kati', 23.35, 1],
    ['warn:tembo', 21.62, 1],
    ['warn:kona', 27.55, -1],
  ]) {
    const p = ctx.beside(u, { side, past: 1.6 });
    things.add(roadSign({ name }), { ...p, ry: p.ry - side * 0.12 });
  }
  const trees = [
    [24.55, -1, 24, 1.8, 0],
    [25.45, -1, 4.6, 2.2, 2],
    [23.7, 1, 8, 1.8, 2],
  ].map(([u, side, past, s, seed]) => ({ ...ctx.beside(u, { side, past, h: -0.3 }), s, seed }));
  for (const t of trees) grove.add('acacia', t.seed, t);
  clear.push(...trees.map(t => [t.x, t.z, 7]));
  grove.add('aloe', 0, ctx.plant({ count: 40, seed: 5, near: 1.4, far: 6, from: 23.6, to: 27.6, gap: 2, scale: [0.9, 1.4] }));

  await prepare(['donkey', 'impala'], () => ctx.step(0.72));
  const yard = ctx.beside(26.2, { side: -1, past: 5 }),
    donkeys = [0, 1, 2].map(i => [yard.x + i * 2.1, terrain.heightAt(yard.x + i * 2.1, yard.z + i), yard.z + i, i * 1.4]);
  herd(ctx, terrain, { kind: 'donkey', spots: donkeys, seed: 3 });
  herd(ctx, terrain, {
    kind: 'impala',
    extra: true,
    count: storm ? 6 : 10,
    path: along(ctx, 26.7, 28.3, -26, 12),
    trigger: 120,
    pace: 0.5,
    speed: 13,
    seed: 14,
    dust: '#dca468',
  });
  return clear;
}

/** Supper is on: thin smoke rises between the houses and leans with the wind. */
function hearths(ctx, storm) {
  const fires = [
    [24.76, -1, 11],
    [25.36, -1, 12],
    [25.94, 1, 11.5],
  ].map(([u, side, past]) => ctx.beside(u, { side, past }));
  let wait = 0;
  ctx.update((dt, t, { cameras }) => {
    if ((wait -= dt) > 0 || !cameras?.[0]) return;
    wait = 0.22;
    for (const f of fires) {
      const d = cameras[0].position.distanceTo(f);
      if (d > 260) continue;
      if (d < 90) ctx.fx?.lamp?.(f.x, f.y + 1, f.z, 1, 0.5, 0.18, 24);
      ctx.fx?.spawn?.('smoke', f.x, f.y + 1, f.z, storm ? 4 : 0.7, storm ? 1.4 : 2.2, 0.3, { size: 1.3, life: 4.5, color: '#d8bfa4' });
    }
  });
}

/** A crooked fence of poles and brush between the village and the road. */
function fence(ctx) {
  const r = ctx.rng(5);
  for (let part = 0; part < 2; part++) {
    const [a, b] = [0, 1].map(k => FENCE[0] + ((FENCE[1] - FENCE[0]) * (part + k)) / 2),
      line = edge(ctx, a, b, -1, 1.25, { step: 2.4 });
    built(
      ctx,
      { x: line[0][0], y: line[0][1], z: line[0][2] },
      (k, local) => {
        const pts = line.map(local);
        for (const [x, y, z] of pts)
          k.paint(['#8a6a48', '#a07c54', '#765838'][Math.floor(r() * 3)], { gloss: -0.5 }).tube(
            [
              [x, y - 0.4, z],
              [x + (r() - 0.5) * 0.16, y + 1.25 + r() * 0.3, z + (r() - 0.5) * 0.16],
            ],
            0.06,
            { seg: 4 },
          );
        for (const h of [0.55, 1.02])
          k.paint('#997650', { gloss: -0.5 }).tube(
            pts.map(([x, y, z]) => [x, y + h + (r() - 0.5) * 0.14, z]),
            0.042,
            { seg: 4, rings: pts.length },
          );
      },
      { name: 'fence' },
    );
  }
}
