// A night garden: food stalls under strings of bulbs, people eating and waving. One lies on the way down, under the jacarandas,
// where it is the first warm light of the market; the other one leads up to the monument.
import * as B from '../props/structures.js';
import { crowdOf, live, roadside } from '../props/scenes.js';
import { prop } from '../props/signs.js';
import { REACH, notInPuddles, sparing } from './thrift.js';

/** side: 1 right, -1 left. from, to: control points. */
export async function nightGarden(ctx, { from, to, side, seed }) {
  const R = roadside(ctx),
    r = ctx.rng(seed),
    batch = new B.Batch({ name: 'night garden', cast: false, reach: 0.8 * REACH }),
    people = [],
    pools = [],
    wet = ctx.variant === 'rain';
  const stalls = [B.stall({ seed: 2 }), B.kiosk({ seed: 1 }), B.stall({ seed: 5 }), B.kiosk({ seed: 3 })],
    [a, b] = R.span(from, to),
    string = lights();
  for (let s = a + 8, i = 0; s < b; s += 17, i++) {
    const p = R.stand(s, side, 6, 6.5 + (i % 2) * 2.5);
    if (!R.free(p.x + p.ox * 3, p.z + p.oz * 3, 5)) continue;
    batch.add(stalls[i % 4], { x: p.x, y: p.y - 0.05, z: p.z, ry: p.ry + r.range(-0.2, 0.2) });
    const over = R.stand(s + 8, side, 12, 3.2);
    batch.add(string, { x: over.x, y: over.y, z: over.z, ry: over.ry });
    pools.push({ x: p.x - p.ox * 1.5, y: p.y + 0.06, z: p.z - p.oz * 1.5, ry: p.ry, w: 15, l: 12, color: '#ff9a58', power: 0.75 });
    for (let n = 0; n < 7; n++) {
      const q = R.edge(s + r.range(-6, 6), side, r.range(1.2, 5));
      people.push({ ...q, y: p.y, ry: p.ry + r.range(-0.8, 0.8), action: wet && n % 2 ? 'umbrella' : ['idle', 'wave', 'phone'][n % 3] });
    }
  }
  live(ctx, batch);
  const glow = new B.LightPools(pools);
  notInPuddles(ctx.add(glow.mesh));
  ctx.onDispose(() => glow.dispose());
  const crowd = sparing(crowdOf(ctx, people, { seed, name: 'garden crowd', mood: 0.4 }), 7, 20, 130);
  ctx.on('car:horn', () => {
    crowd.excitement(1);
    setTimeout(() => crowd.excitement(0.4), 2600);
  });
  await ctx.step(0.43);
}

/** Bulbs on two wires between thin posts, along the pavement. */
function lights() {
  return prop(
    [0, 1].map(lod => [
      k => {
        const LONG = 17,
          HIGH = 4.4;
        k.paint('#3a3048').cyl(0.05, 0.07, HIGH, { x: -LONG / 2, seg: 5 });
        k.cable([-LONG / 2, HIGH, 0], [LONG / 2, HIGH, 0], 0.8, 0.02, { seg: lod ? 4 : 8 });
        for (let i = 0; i < 12; i++) {
          const u = (i + 0.5) / 12;
          k.paint(i % 3 ? '#ffd9a0' : '#ff9a5a', { glow: 4 }).ball(lod ? 0.15 : 0.12, {
            x: (u - 0.5) * LONG,
            y: HIGH - 3.2 * u * (1 - u) - 0.1,
            ico: 0,
          });
        }
      },
      [90, 420][lod],
    ]),
  );
}
