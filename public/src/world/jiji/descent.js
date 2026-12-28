// The way down: the off-ramp drops between jacarandas in bloom, their petals lying on the wet road under orange lamps.
import * as B from '../props/structures.js';
import { FLORA, petals } from '../props/flora.js';
import { live, roadside } from '../props/scenes.js';
import { propMaterial } from '../kit.js';
import { leanPools } from './lamplight.js';
import { nightGarden } from './nightgarden.js';
import { STREET_LEVEL, toAvenue } from './plan.js';
import { REACH, noShadow, RICH_PUDDLES, notInPuddles } from './thrift.js';

const FROM = 7.15,
  TO = 9.3;

/** The same tree with the street lamps shining up into its blossom: undersides and edges glow, tops stay in the night. */
function lampLit(tree) {
  const lods = tree.lods.map(lod => {
    const geometry = lod.geometry.clone(),
      { color, normal, position, aFx } = geometry.attributes,
      tall = tree.height || 9;
    for (let i = 0; i < color.count; i++) {
      if (color.getZ(i) < color.getX(i)) continue; // bark
      const under = 0.5 - 0.5 * normal.getY(i),
        low = 1 - Math.min(1, position.getY(i) / tall);
      color.setXYZ(i, color.getX(i) * 1.3 + 0.1 * low, color.getY(i) * (1 + 0.25 * low), color.getZ(i) * (1 - 0.15 * low));
      aFx.setX(i, 0.1 + 0.2 * under + 0.55 * low * low);
    }
    return { ...lod, geometry };
  });
  return { ...tree, lods };
}

export async function jacarandas(ctx) {
  const R = roadside(ctx),
    r = ctx.rng(63),
    trees = [],
    footprints = [],
    [a, b] = R.span(FROM, TO);
  // the road bends left all the way down: close trees on the outside, a line further back on the inside so that the bend stays open
  for (const [side, past, step] of [
    [1, 3.2, 13],
    [1, 13, 21],
    [-1, 9, 17],
  ])
    for (let s = a + r() * 9; s < b; s += step * r.range(0.8, 1.25)) {
      const p = R.edge(s, side, past + r.range(-0.6, 1.4));
      if (!R.free(p.x, p.z, 2.6) || toAvenue(p.x, p.z) < 12) continue;
      trees.push({ x: p.x, y: STREET_LEVEL - 0.1, z: p.z, ry: r() * 6.28, s: r.range(1.05, 1.4), color: r.pick(['#ffffff', '#f0e2ff', '#ffe6f6']) });
      footprints.push({ x: p.x, z: p.z, r: 5.5 });
    }
  const blossom = ctx.field(
    [0, 1, 2].map(seed => lampLit(FLORA.jacaranda(seed, { petals: false }))),
    ctx.thin(trees),
    { cast: false, reach: 0.4 * REACH },
  );
  if (!RICH_PUDDLES) for (const field of blossom) notInPuddles(field.group);
  await ctx.step(0.42);

  // drifts of petals against both walls
  const drifts = [];
  for (const side of [1, -1])
    for (let s = a + 60; s < b; s += r.range(2.4, 7)) {
      const p = R.edge(s, side, -r.range(0.5, 2.4));
      drifts.push({ x: p.x, y: p.y + 0.02, z: p.z, ry: r() * 6.28, s: r.range(0.8, 1.5) });
    }
  // and a carpet of them under every tree
  for (const t of trees)
    for (let i = 0; i < 4; i++)
      drifts.push({
        x: t.x + r.range(-3.4, 3.4),
        y: ctx.world.terrain.heightAt(t.x, t.z) + 0.04,
        z: t.z + r.range(-3.4, 3.4),
        ry: r() * 6.28,
        s: r.range(1.1, 2),
      });
  const drift = [1, 2].map(seed => petals(seed, { tone: 'jacaranda' })),
    lying = new B.Batch({ name: 'petals', cast: false, layer: 1, reach: REACH });
  drifts.forEach((at, i) => lying.add({ ...drift[i % 2], lods: drift[i % 2].lods.map(l => ({ material: propMaterial(), ...l })) }, at));
  live(ctx, lying);

  await nightGarden(ctx, { from: 8.15, to: 9.1, side: -1, seed: 21 });

  // orange street lamps from the foot of the bridge to the first shops
  const lamps = [],
    [c, d] = R.span(8.02, 9.2);
  for (let s = c, i = 0; s < d; s += 17, i++) {
    const p = R.stand(s, i % 2 ? -1 : 1, 1, 0.8);
    lamps.push({ x: p.x, y: p.y, z: p.z, ry: p.ry });
  }
  noShadow(leanPools(ctx, live(ctx, new B.StreetLamps({ items: lamps, style: 'street', color: '#ff9a3d' }))).group);

  return footprints;
}
