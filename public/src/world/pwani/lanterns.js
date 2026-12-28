// Sunset only: pools of warm lantern light on the cobbles of the old town, in the fort yard and under the lamps of the causeway.
import { LightPools } from '../props/structures.js';
import { rng } from '../../core/math.js';

const WARM = '#ffb060',
  ROSE = '#ff8a5c';
/** Stretches that are lit: [from, to, metres between pools, how far from the middle of the road, size, colour]. */
const LIT = [
  [3.5, 7.6, 42, 9.4, 9, WARM], // the causeway: one under every lamp post
  [8.1, 9.2, 17, 8, 10, ROSE], // the fort yard
  [9.7, 14.9, 15, 6.6, 12, WARM], // the old town
  [21.3, 22.5, 13, 9, 9, WARM], // the market on the palm road
];

export function lanterns(ctx, R) {
  if (ctx.variant !== 'sunset') return;
  const r = rng(41),
    pools = [],
    p = new ctx.THREE.Vector3(),
    colour = new ctx.THREE.Color();
  for (const [from, to, gap, out, size, tone] of LIT) {
    const [s0, s1] = R.span(from, to);
    for (let s = s0, i = 0; s < s1; s += gap * r.range(0.85, 1.15), i++) {
      ctx.track.toWorld(s, (i % 2 ? 1 : -1) * out, 0.06, p);
      pools.push({ x: p.x, y: p.y, z: p.z, ry: R.across(s).ry, w: size, l: size * 1.25, color: colour.set(tone).clone(), power: 0.5 });
    }
  }
  const glow = new LightPools(pools);
  ctx.add(glow.mesh);
  ctx.onDispose(() => glow.dispose());
}
