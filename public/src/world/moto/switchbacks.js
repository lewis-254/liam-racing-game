// The switchbacks: back up the orange wall. On the ledges people have camped to watch, and behind them lies the whole burning gorge.
import { Batch, LightPools } from '../props/structures.js';
import { crowdOf, live } from '../props/scenes.js';
import { boda } from '../props/vehicles.js';
import { rng } from '../../core/math.js';
import { lanternPost, tent } from './things.js';

export async function switchbacks(ctx, air, glows) {
  const b = new Batch({ name: 'ledge camps' }),
    r = rng(33),
    people = [],
    pools = [];
  const tents = [tent({ color: '#c2451e', second: '#ffb21a' }), tent({ color: '#0f5876', second: '#ffe0a0' })];
  for (const [at, side] of [
    [20.1, 1],
    [21.05, 1],
    [22.05, 1],
    [24.1, 1],
  ]) {
    for (let i = 0; i < 2; i++) {
      const p = ctx.beside(at + i * 0.1, { side, past: 5.4 + i * 1.5 });
      b.add(tents[i], { x: p.x, y: p.y - 0.1, z: p.z, ry: p.ry + side * -1.4 + r.range(-0.3, 0.3), s: 1.2 });
      glows.push({ x: p.x, y: p.y + 1.4, z: p.z, w: 8, h: 6, power: 0.16, color: '#ffb060' });
    }
    for (let i = 0; i < 5; i++) {
      const p = ctx.beside(at + r.range(-0.12, 0.24), { side, past: r.range(1.4, 3) });
      b.add(lanternPost(), { x: p.x, y: p.y - 0.05, z: p.z, ry: r() * 6 });
      pools.push({ x: p.x, y: p.y + 0.1, z: p.z, ry: 0, w: 6, l: 6, color: '#ffa040', power: 0.6 });
    }
    for (let i = 0; i < 12; i++) {
      const p = ctx.beside(at + r.range(-0.14, 0.26), { side, past: r.range(1.3, 3.6) });
      people.push({ x: p.x, y: p.y, z: p.z, ry: p.ry - (side * Math.PI) / 2 + r.range(-0.5, 0.5) });
    }
  }
  // two sisters and their motorbike, where the wedding cake lies
  const m = ctx.beside(21.56, { side: -1, past: 2.6 });
  b.add(boda('pair', { seed: 2 }), { x: m.x, y: m.y, z: m.z, ry: m.ry + 0.5 });
  for (const du of [-0.05, 0.04]) {
    const l = ctx.beside(21.56 + du, { side: -1, past: 1.7 });
    b.add(lanternPost(), { x: l.x, y: l.y, z: l.z });
    pools.push({ x: l.x, y: l.y + 0.12, z: l.z, ry: 0, w: 7, l: 7, color: '#ffa040', power: 0.6 });
    glows.push({ x: l.x, y: l.y + 1.4, z: l.z, w: 3, h: 3, power: 0.25, color: '#ffb060' });
  }
  ctx.add(new LightPools(pools).group);
  live(ctx, b);
  await ctx.step(0.92);
  return crowdOf(ctx, people, { name: 'ledge camps', seed: 12 });
}
