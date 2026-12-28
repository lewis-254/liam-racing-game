// The floor of the gorge: black sand, sulphur pools, burnt trees and glowing rock. Radi and his stunt drivers camp on the outside of the bend.
import { Batch, LightPools, flagPole, tyreStack, buntingLine } from '../props/structures.js';
import { crowdOf, live } from '../props/scenes.js';
import { car } from '../props/vehicles.js';
import { rng } from '../../core/math.js';
import * as THREE from 'three';
import { emberRock } from '../props/flora.js';
import { fountain } from './lava.js';
import { PaintKit, lanternPost, stuntRamp, tent } from './things.js';

/** A camp fire in a ring of stones. */
function fire(ctx, air, glows, at, past) {
  const p = ctx.beside(at, { side: -1, past });
  ctx.field(
    emberRock(1, { size: 0.5 }),
    Array.from({ length: 7 }, (_, i) => ({ x: p.x + Math.cos(i * 0.9) * 1.1, y: p.y - 0.1, z: p.z + Math.sin(i * 0.9) * 1.1, ry: i, s: 0.5 })),
    { cast: false },
  );
  ctx.add(fountain({ x: p.x, y: p.y + 0.1, z: p.z, height: 1.8, spread: 0.5, size: 0.5, n: 26, pace: 0.6 }));
  air.add('smoke', { x: p.x, y: p.y + 2, z: p.z }, { up: 2, rate: 2, size: 1.5, reach: 120, color: '#8a6a70' });
  glows.push({ x: p.x, y: p.y + 1.4, z: p.z, w: 13, h: 10, power: 0.5, color: '#ff7a2a' });
}

const MOUND = 1.9; // how much wider than its water a pool's mound is

/** Sulphur pools: rings of yellow and white around still, hot water. */
function pools(ctx, air) {
  const k = new PaintKit(),
    r = rng(44),
    ringed = [
      ['#2b2328', MOUND],
      ['#a8862a', 1.24],
      ['#ffd23a', 1.07],
      ['#f6ecc0', 1],
    ],
    land = ctx.world.terrain,
    o = ctx.beside(14.4, { side: 1, past: 20 });
  for (const [at, side, past, size] of [
    [12.42, -1, 15, 6],
    [12.75, 1, 9, 5],
    [13.6, 1, 11, 6],
    [14.75, -1, 13, 6],
    [15.02, -1, 17, 8],
    [15.3, 1, 12, 5.5],
    [15.42, -1, 12, 5],
    [15.72, -1, 18, 8],
    [16.05, -1, 13, 5.5],
  ]) {
    const p = ctx.beside(at, { side, past: Math.max(past, size * MOUND * 1.23 + 1.4) }),
      spin = r() * 6,
      lobes = r.range(2, 4) | 0,
      low = Math.max(p.y, ...[0, 1, 2, 3, 4, 5].map(i => land.heightAt(p.x + Math.cos(i) * size, p.z + Math.sin(i) * size))); // they sit on mounds of their own making
    const edge = (a, q) => size * q * (1 + 0.16 * Math.sin(a * lobes + spin) + 0.07 * Math.sin(a * 7 + spin));
    ringed.forEach(([color, q], i) => {
      const inner = i < 3 ? ringed[i + 1][1] : 0.82,
        n = 30,
        y = low - 0.25 + (3 - i) * 0.02 + 0.3;
      k.paint(color, { gloss: 0.25, jitter: 0.1 });
      for (let j = 0; j < n; j++) {
        const a = (j / n) * 6.283,
          b = ((j + 1) / n) * 6.283;
        const spot = (t, s, h) => {
          const x = p.x + Math.cos(t) * edge(t, s),
            z = p.z + Math.sin(t) * edge(t, s);
          return [x - o.x, (h ?? land.heightAt(x, z) - 0.3) - o.y, z - o.z];
        };
        k.quad(spot(b, q, i ? y + 0.12 : null), spot(a, q, i ? y + 0.12 : null), spot(a, inner, y + 0.14), spot(b, inner, y + 0.14));
      }
    });
    k.paint('#2fb8a0', { gloss: 1, glow: 0.22 }).geo(new THREE.CircleGeometry(1, 30).rotateX(-Math.PI / 2).scale(size * 0.95, 1, size * 0.95), {
      x: p.x - o.x,
      y: low + 0.06 - o.y,
      z: p.z - o.z,
    });
    air.add('steam', { x: p.x, y: low + 0.4, z: p.z }, { up: 1.6, rate: 3, size: 3.2, life: 4, spread: size * 0.5, color: '#f0dcc0' });
  }
  ctx.place(k.build(), { ...o, ry: 0, cast: false });
}

export async function floor(ctx, air, glows) {
  pools(ctx, air);
  const camp = new Batch({ name: 'stunt camp' }),
    r = rng(21),
    people = [],
    light = [];
  const put = (prop, at, past, turn = 0, o = {}) => {
    const p = ctx.beside(at, { side: -1, past });
    camp.add(prop, { x: p.x, y: p.y - 0.05, z: p.z, ry: p.ry + turn, ...o });
    return p;
  };

  const tents = [tent(), tent({ color: '#5b3fa0', second: '#ff7e98' }), tent({ color: '#12b5ae', second: '#ffe0a0' })];
  for (const [at, past, turn, i] of [
    [13.05, 13, 1.2, 0],
    [13.12, 20, 1.9, 1],
    [13.34, 25, 1.4, 2],
    [13.62, 23, 1.7, 0],
    [13.95, 26, 1.2, 1],
    [14.2, 21, 1.8, 2],
  ]) {
    const p = put(tents[i], at, past, turn, { s: 1.25 });
    glows.push({ x: p.x, y: p.y + 1.5, z: p.z, w: 9, h: 7, power: 0.16, color: '#ffb060' });
  }
  put(stuntRamp(), 13.24, 12, 0);
  put(stuntRamp({ w: 6, l: 15, h: 5.2 }), 13.78, 13, 0);
  put(car('jeep', { seed: 3 }), 13.46, 14, 0.5, { color: '#d9542a' });
  put(car('pickup', { seed: 5 }), 14.08, 13, -0.4, { color: '#ffb21a' });
  put(car('jeep', { seed: 8 }), 13.0, 22, 2.2, { color: '#5b3fa0' });
  const tyres = [tyreStack({ high: 3 }), tyreStack({ high: 5 })];
  for (let u = 12.9; u < 14.5; u += 0.026)
    if (r() < 0.72) put(tyres[r.int(0, 1)], u, r.range(1.1, 1.9), r() * 6, { color: r.pick(['#ffd23a', '#e2431c', '#f4efe4']) });
  for (let u = 12.85; u < 14.6; u += 0.13) put(flagPole({ print: 'flag:rally' }), u, 2.6);
  for (let u = 12.95; u < 14.4; u += 0.085) {
    const p = put(lanternPost(), u, r.range(4, 9), r() * 6);
    light.push({ x: p.x, y: p.y + 0.1, z: p.z, ry: 0, w: 7, l: 7, color: '#ffa040', power: 0.6 });
  }
  for (let u = 13; u < 14.4; u += 0.014) {
    const p = ctx.beside(u, { side: -1, past: r.range(2.6, 6) });
    if (r() < 0.75) people.push({ x: p.x, y: p.y, z: p.z, ry: p.ry + Math.PI / 2 + r.range(-0.4, 0.4) });
  }
  fire(ctx, air, glows, 13.5, 9);
  fire(ctx, air, glows, 14.0, 17);
  ctx.add(new LightPools(light).group);
  live(ctx, camp);
  await ctx.step(0.84);
  return crowdOf(ctx, people, { name: 'stunt camp', seed: 9 });
}
