// Out of the tunnel: the road climbs between two rows of giant feathers made of light, each pair taller than the last and leaning further out,
// like a bird opening its wings. Then they stop, and the whole of downtown is in front of you.
import * as THREE from 'three';
import * as B from '../props/structures.js';
import { live, roadside } from '../props/scenes.js';
import { prop } from '../props/signs.js';
import { notInPuddles } from './thrift.js';

const FROM = 20.68,
  TO = 21.42,
  PAIRS = 7;
const COLORS = ['#ffb21a', '#ff9a2e', '#ff7a3c', '#ff5f6e', '#f0509a', '#b04ff0', '#7a5cff'];

/** One feather, rooted at the origin, leaning out along +x and back a little: a bright quill, and barbs that fade towards the tip. */
function feather(color) {
  const HIGH = 10,
    deep = new THREE.Color(color).lerp(new THREE.Color('#2b1c78'), 0.45);
  const spine = u => [2.9 * u * u, HIGH * u, -0.9 * u * u];
  return prop(
    [0, 1].map(lod => [
      k => {
        const steps = lod ? 5 : 11,
          points = Array.from({ length: steps + 1 }, (_, i) => spine(i / steps));
        k.paint('#fff0d0', { glow: 2.2 }).tube(points, u => 0.11 * (1 - u * 0.75), { seg: lod ? 4 : 6 });
        // barbs on both sides of the quill, longest in the middle
        const barbs = lod ? 6 : 15;
        for (let i = 0; i < barbs; i++) {
          const u = 0.16 + (0.82 * i) / (barbs - 1),
            [x, y, z] = spine(u),
            long = 2.1 * Math.sin(Math.PI * Math.pow(u, 0.75)) + 0.25,
            thick = (lod ? 0.8 : 0.36) * (1.15 - u * 0.55);
          k.paint(i % 5 === 3 ? '#ffc878' : i % 2 ? color : '#' + deep.getHexString(), { glow: 1.15 });
          for (const s of [-1, 1])
            k.quad(
              [x, y - thick, z],
              [x + s * long, y + long * 0.55 - thick * 0.3, z],
              [x + s * long * 0.96, y + long * 0.55 + thick * 0.4, z],
              [x, y + thick, z],
              { two: true },
            );
        }
        k.paint('#3a3258', { gloss: 0.3 }).cyl(0.34, 0.5, 0.9, { y: -0.3, seg: lod ? 6 : 10 });
      },
      [110, 700][lod],
    ]),
  );
}

export function release(ctx) {
  const R = roadside(ctx),
    batch = new B.Batch({ name: 'feathers of light', cast: false }),
    pools = [],
    [a, b] = R.span(FROM, TO);
  for (let i = 0; i < PAIRS; i++) {
    const prop = feather(COLORS[i]),
      s = a + ((b - a) * i) / (PAIRS - 1),
      size = 0.72 + i * 0.11;
    for (const side of [1, -1]) {
      const p = R.stand(s, side, 1, 1.1),
        across = R.across(s);
      batch.add(prop, { x: p.x, y: p.y - 0.2, z: p.z, ry: across.ry + (side < 0 ? Math.PI : 0), s: size });
      const q = R.edge(s, side, -2.4);
      pools.push({ x: q.x, y: q.y + 0.05, z: q.z, ry: across.ry, w: 8, l: 10, color: COLORS[i], power: 0.5 });
    }
  }
  live(ctx, batch);
  const light = new B.LightPools(pools);
  notInPuddles(ctx.add(light.mesh));
  ctx.onDispose(() => light.dispose());
}
