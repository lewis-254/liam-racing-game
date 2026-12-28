// The orange walls: cut rock in level beds on the outside of the lap, from the way down to the top of the switchbacks,
// standing back round the lava fall and the floor of the gorge. Lamps, fallen rock and Radi's corner at their foot.
import { rng, smooth } from '../../core/math.js';
import { cairn, charredStump, emberRock, sulphurRock } from '../props/flora.js';
import { LightPools } from '../props/structures.js';
import { mesa } from './stone.js';
import { lanternPost } from './things.js';
import { CUT, SPRING, footAt, glowAt, springDistance } from './ground.js';
import { lavaDistance } from './river.js';

/** What has come down from the wall lies at its foot, right beside the road. */
function rockfall(ctx) {
  const r = rng(71),
    low = ctx.quality.tier === 'low',
    rocks = [],
    live = [];
  for (const [from, to] of [
    [2.3, 5.6],
    [18.9, 23.8],
  ])
    for (let u = from; u < to; u += r.range(0.018, 0.06) * (low ? 3 : 1)) {
      const p = ctx.beside(u, { side: -1, past: r.range(1.3, 3.4) }),
        big = r() < 0.16 ? 1.7 : 1;
      (r() < 0.22 ? live : rocks).push({
        x: p.x,
        y: p.y - 0.15,
        z: p.z,
        ry: r() * 6,
        s: r.range(0.45, 1.1) * big,
        color: r.pick(['#ffffff', '#ffd9c0', '#e0c8d8']),
      });
    }
  ctx.field([sulphurRock(0), sulphurRock(2)], rocks, { cast: false, cell: 160 });
  ctx.field(emberRock(2), live, { cast: false, cell: 160 });
}

/** Where Radi was on fire, only a little: a waymark, a burnt stump and a last thread of smoke. The eyebrow pencil lies in front of it. */
function radisCorner(ctx, air) {
  const p = ctx.beside(4.22, { side: -1, past: 2.2 }),
    q = ctx.beside(4.26, { side: -1, past: 1.8 });
  ctx.field(cairn(0), [{ x: p.x, y: p.y - 0.1, z: p.z, ry: p.ry + 1.4 }], { cast: false });
  ctx.field(charredStump(0), [{ x: q.x, y: q.y - 0.1, z: q.z, ry: 1, s: 1.1 }], { cast: false });
  air.add('smoke', { x: q.x, y: q.y + 1.2, z: q.z }, { up: 1.8, rate: 2.5, size: 1.1, reach: 140, color: '#8a7078' });
}

/** Lamps on tall hooks at the foot of the wall. Returns where they burn. */
function lampsAlong(ctx, glows, from, to) {
  const { track } = ctx,
    a = track.sAt(from),
    b = track.sAt(to),
    posts = [],
    burn = [],
    pools = [];
  for (let s = a; s < b; s += 27) {
    const p = ctx.beside(0, { s, side: -1, past: 1.25 }),
      y = ctx.beside(0, { s }).y,
      v = ctx.beside(0, { s, side: -1, past: -1.4 });
    posts.push({ x: p.x, y: y - 0.3, z: p.z, ry: p.ry });
    burn.push({ x: p.x, y: y + 4, z: p.z });
    glows.push({ x: p.x, y: y + 4.1, z: p.z, w: 6, h: 6, power: 0.3, color: '#ffa850' });
    pools.push({ x: v.x, y: v.y + 0.1, z: v.z, ry: v.ry, w: 8, l: 14, color: '#ff9a40', power: 0.3 });
  }
  ctx.field(lanternPost({ h: 4.6, bulb: 0.3 }), posts, { cast: false, cell: 200 });
  ctx.add(new LightPools(pools).group);
  return burn;
}

export async function cliffs(ctx, air, glows, land) {
  rockfall(ctx);
  radisCorner(ctx, air);
  const hot = (x, y, z, n) => glowAt(x, y, z) * (0.6 - 0.4 * n[1]);
  const lamps = [...lampsAlong(ctx, glows, 2.35, 5.5), ...lampsAlong(ctx, glows, 19.05, 23.7)];
  const lift = ctx.variant === 'storm' ? 0.05 : 0,
    step = ctx.quality.tier === 'low' ? 11 : 7;
  const cast = () => false; // the sun is low behind it: its shadow would fall where nobody drives
  const skip = (x, z) => lavaDistance(x, z) < 3 || springDistance(x, z) < 20; // the lava comes through the wall in a slot
  const shade = (x, z) => smooth(330, 150, Math.hypot(x - SPRING.from[0], z - SPRING.from[1])); // the rock round the lava fall is dark: the fall is the light
  for (const [from, to] of CUT) {
    for (const m of mesa(ctx.track, {
      from,
      to,
      foot: footAt,
      heightAt: land.heightAt,
      skip,
      shade,
      hot,
      lamps,
      lift,
      step,
      cast,
      seed: from < 5 ? 2 : 5,
    })) {
      m.name = 'cut rock';
      ctx.add(m);
    }
    await ctx.step(from < 5 ? 0.6 : 0.7);
  }
}
