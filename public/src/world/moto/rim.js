// The rim: the start line beside the power station. Turbine hall, breathing stacks, pipes and floodlights on the left; the glowing gorge on the right.
import {
  Batch,
  LightPools,
  StartGate,
  SteamPipes,
  coolingTower,
  flagPole,
  marshalPost,
  stand,
  turbineHall,
  valveStation,
  wellhead,
} from '../props/structures.js';
import { crowdOf, live } from '../props/scenes.js';
import { rng } from '../../core/math.js';
import { floodlight, stack } from './things.js';

const LEFT = Math.PI / 2,
  RIGHT = -Math.PI / 2; // turns that make a building face the road

/** A place s metres from the start line. */
const near = (ctx, s, o) => ctx.beside(0, { ...o, s: ctx.track.wrap(s) });

export async function rim(ctx, air, glows) {
  const big = new Batch({ name: 'power station' }),
    small = new Batch({ name: 'rim' }),
    people = [],
    r = rng(3);
  const put = (batch, prop, s, o, turn = 0) => {
    const p = near(ctx, s, o);
    batch.add(prop, { x: p.x, y: p.y + (o.up || 0), z: p.z, ry: p.ry + turn, s: o.s || 1 });
    return p;
  };

  // the station, from the road outwards
  put(big, turbineHall(), 118, { side: -1, past: 24 }, LEFT);
  put(big, turbineHall(), 196, { side: -1, past: 46 }, LEFT);
  const cells = coolingTower({ cells: 4 });
  for (const [s, past] of [
    [60, 46],
    [-42, 52],
  ]) {
    const p = put(big, cells, s, { side: -1, past }, LEFT);
    for (const v of cells.vents)
      air.add('steam', { x: p.x - v.z, y: p.y + v.y, z: p.z - v.x }, { up: 4.5, rate: 3, size: 7, life: 5, spread: 1.4, reach: 420, side: [2, 1] });
  }
  for (const [s, past, h] of [
    [10, 104, 46],
    [84, 124, 52],
    [168, 108, 46],
  ]) {
    const p = put(big, stack({ h }), s, { side: -1, past });
    air.add('steam', { x: p.x, y: p.y + h, z: p.z }, { up: 5, rate: 4, size: 15, life: 8, spread: 3, reach: 700, side: [3, 1.5], color: '#e8b8b0' });
    glows.push({ x: p.x, y: p.y + h + 14, z: p.z, w: 60, h: 46, power: 0.06, color: '#ff8a5a' });
  }
  for (const s of [232, 262]) {
    const w = wellhead(),
      p = put(big, w, s, { side: -1, past: 12 }, LEFT);
    for (const v of w.vents) air.add('steam', { x: p.x + v.z, y: p.y + v.y, z: p.z - v.x }, { up: 6, rate: 7, size: 2.4, beat: 6 });
  }
  put(big, valveStation(), 154, { side: -1, past: 6 }, LEFT);

  // pipes that lead from the wells to the hall
  const path = [];
  for (let s = -170; s <= 300; s += 18) {
    const p = near(ctx, s, { side: -1, past: 15 });
    path.push([p.x, p.y, p.z]);
  }
  const pipes = live(ctx, new SteamPipes({ path, n: { low: 1, medium: 2 }[ctx.quality.tier] || 3, seed: 3 }));
  for (const v of pipes.vents) air.add('steam', v, { up: 3, rate: 6, size: 1.6, beat: 5 });

  // the start line
  const gate = new StartGate({ world: 'moto', width: 25 }),
    g = near(ctx, 0, {});
  gate.group.position.set(g.x, g.y, g.z);
  gate.group.rotation.y = g.ry;
  ctx.add(gate.group);
  ctx.update((dt, t) => gate.update(dt, t));
  ctx.on('race:light', ({ n }) => gate.setLights(n));
  ctx.on('race:go', () => gate.setLights(0));
  ctx.on('race:final-lap', () => gate.showFinish(true));
  ctx.on('race:gate', ({ finish }) => gate.showFinish(finish));
  ctx.onDispose(() => gate.dispose());

  // the night shift has the best seats
  for (const s of [-46, -20, 28]) {
    const seats = stand({ width: 22, seed: s + 60, colors: ['#ffc02e', '#ff5a1f', '#5a4a72'] }),
      p = near(ctx, s, { side: -1, past: 5.4 }),
      ry = p.ry + LEFT,
      c = Math.cos(ry),
      d = Math.sin(ry);
    small.add(seats, { x: p.x, y: p.y, z: p.z, ry });
    for (const q of seats.seats)
      people.push({
        x: p.x + q.x * c + q.z * d,
        y: p.y + q.y,
        z: p.z - q.x * d + q.z * c,
        ry: ry + (q.ry || 0),
        kind: r.pick(['marshal', 'marshal', 'man', 'youth', 'kanga', 'child']),
      });
  }
  for (let s = -70; s < 130; s += r.range(1.1, 3.4)) {
    const p = near(ctx, s, { side: 1, past: r.range(1.2, 2.6) });
    people.push({ x: p.x, y: ctx.world.terrain.heightAt(p.x, p.z), z: p.z, ry: p.ry + RIGHT + r.range(-0.3, 0.3) });
  }
  put(small, marshalPost({ n: 1 }), 70, { side: 1, past: 2.4 }, RIGHT);
  const flags = ['flag:rally', 'flag:moto'];
  for (let s = -90, i = 0; s < 250; s += 17, i++) put(small, flagPole({ print: flags[0] }), s, { side: i % 2 ? 1 : -1, past: 1.5 });

  // floodlights, and the light they throw on the road
  const lamp = floodlight(),
    pools = [];
  for (const s of [-78, -34, 14, 62, 108, 176, 224]) {
    const p = put(small, lamp, s, { side: -1, past: 3.4 }, LEFT),
      m = near(ctx, s, { d: -4 });
    pools.push({ x: m.x, y: m.y + 0.06, z: m.z, ry: m.ry, w: 24, l: 34, color: '#ff9c58', power: 0.05 });
    glows.push({ x: p.x, y: p.y + 15, z: p.z, w: 9, h: 9, power: 0.22, color: '#ffc27a' });
  }
  ctx.add(new LightPools(pools).group);
  live(ctx, big);
  live(ctx, small);
  await ctx.step(0.75);
  // the start of a race is the heaviest moment there is, and on a small machine a few of the night shift stay at home
  // the low sun shines through the rows and lays everybody's outline across the grid: here the shadows are worth their weight on every machine
  return crowdOf(ctx, ctx.thin(people, { low: 0.8 }[ctx.quality.tier] ?? 1), { name: 'night shift', seed: 4, cast: 30 });
}
