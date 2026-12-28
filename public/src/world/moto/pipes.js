// The pipes: steam lines run beside the road and climb over it in great square arches, leaking at every joint.
import { Batch, SteamPipes, valveStation } from '../props/structures.js';
import { live } from '../props/scenes.js';
import { pipeArch } from './things.js';

export async function pipes(ctx, air, glows) {
  const arches = new Batch({ name: 'steam arches' }),
    props = [pipeArch(), pipeArch({ pipes: 2, clear: 10.4 }), pipeArch({ clear: 9 })];
  const at = [16.45, 16.78, 17.12, 17.46, 17.8, 18.14, 18.46];
  at.forEach((u, i) => {
    const p = ctx.beside(u),
      c = Math.cos(p.ry),
      s = Math.sin(p.ry);
    arches.add(props[i % 3], { x: p.x, y: p.y - 0.5, z: p.z, ry: p.ry });
    // two leaks up high, one jet low down beside the wall
    for (const [d, h, up, side] of [
      [-6, 10.4, 2.5, 0],
      [7, 10.2, 2.5, 0],
      [i % 2 ? 14 : -14, 2.4, 2, i % 2 ? -5 : 5],
    ])
      air.add('steam', { x: p.x + c * d, y: p.y + h, z: p.z - s * d }, { up, rate: 9, size: 1.8, beat: 3.5 + i * 0.4, side: [c * side, -s * side] });
    for (const d of [-16.1, 16.1]) glows.push({ x: p.x + c * d, y: p.y + 9.9, z: p.z - s * d, w: 7, h: 7, power: 0.35, color: '#ff4a1c' });
  });
  live(ctx, arches);
  for (const side of [-1, 1]) {
    const path = [];
    for (let u = 16.15; u <= 18.85; u += 0.12) {
      const p = ctx.beside(u, { side, past: side < 0 ? 7 : 6 });
      path.push([p.x, p.y, p.z]);
    }
    const run = live(ctx, new SteamPipes({ path, n: ctx.quality.tier === 'low' ? 1 : 2, r: side < 0 ? 0.56 : 0.46, seed: 6 + side, loop: 58 }));
    for (const v of run.vents) air.add('steam', v, { up: 3.4, rate: 8, size: 1.7, beat: 4 });
  }
  const yard = new Batch({ name: 'valves' });
  for (const [u, side] of [
    [16.6, -1],
    [17.3, 1],
    [18.3, -1],
  ]) {
    const p = ctx.beside(u, { side, past: 13 });
    yard.add(valveStation({ seed: u * 10 }), { x: p.x, y: p.y, z: p.z, ry: p.ry - (side * Math.PI) / 2 });
  }
  live(ctx, yard);
  await ctx.step(0.88);
}
