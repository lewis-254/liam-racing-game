// The descent: hairpins between black rock and old snow, and frozen waterfalls hanging where the road turns.
import * as THREE from 'three';
import { propMaterial } from '../kit.js';
import { Batch, cornerBoard } from '../props/structures.js';
import { live } from '../props/scenes.js';
import { within } from './near.js';
import { rocks } from './teeth.js';
import { CLOUD } from './ground.js';
import { clamp, lerp, makeNoise, smooth } from '../../core/math.js';

// Frozen waterfalls: foot of the fall in the world, the way it faces (degrees, as a bearing), width, how far up the
// slope it starts
const FALLS = [
  { x: 226, z: -92, bearing: -8, wide: 30, long: 62 },
  { x: 318, z: -150, bearing: 235, wide: 22, long: 52 },
];

// The Fence: black needles standing out of the slope on the cloud side of the first long bend, in two pairs with
// a gap between them. None stands near the Eye: seen from the ridge, that has the skyline to itself.
// at: control point, past: metres outside the left wall, rise: metres above the road, r: radius of the foot
const FENCE = [
  { at: 4.0, past: 39, rise: 31, r: 118 },
  { at: 4.3, past: 52, rise: 14, r: 96 },
  { at: 5.02, past: 43, rise: 27, r: 116 },
  { at: 5.28, past: 37, rise: 15, r: 100 },
];

/** The needles of the Fence: near enough to rush past, with the sea of cloud burning between them. */
function fence(ctx) {
  const foot = CLOUD.y - 24,
    teeth = FENCE.map(({ at, past, rise, r }, i) => {
      const p = ctx.beside(at, { side: -1, past });
      return [p.x, p.z, r, p.y + rise - foot, i % 2 ? 0.05 : -0.04, i % 3 ? 0.03 : -0.03];
    });
  const xs = teeth.map(t => t[0]),
    zs = teeth.map(t => t[1]),
    reach = 150;
  const area = [
    Math.min(...xs) - reach,
    Math.min(...zs) - reach,
    Math.max(...xs) - Math.min(...xs) + reach * 2,
    Math.max(...zs) - Math.min(...zs) + reach * 2,
  ];
  const cell = { low: 5.4, medium: 4.2 }[ctx.quality.tier] || 3.3;
  rocks(ctx, 'fence', teeth, area, cell, (x, z) => ctx.world.terrain.heightAt(x, z));
}

/** Water that stopped in the middle of falling. It is laid over the slope that is really there, so it always sits on the rock. */
function icefall(ctx, { x, z, bearing, wide, long }, seed) {
  const n = makeNoise(200 + seed),
    b = (bearing * Math.PI) / 180,
    down = [Math.sin(b), -Math.cos(b)],
    side = [Math.cos(b), Math.sin(b)];
  const fine = { low: 0.5, medium: 0.7 }[ctx.quality.tier] || 1,
    cols = Math.round(wide * 2.1 * fine),
    rows = Math.round((long / 0.95) * fine),
    pos = [],
    col = [],
    fx = [],
    index = [];
  const deep = new THREE.Color('#073e78'),
    mid = new THREE.Color('#4aa6d8'),
    pale = new THREE.Color('#dff3ff'),
    c = new THREE.Color();
  for (let r = 0; r <= rows; r++)
    for (let i = 0; i <= cols; i++) {
      const v = r / rows,
        u = (i / cols) * 2 - 1,
        spread = lerp(0.5, 1.05, Math.pow(v, 1.4)) + n.fbm(v * 3, 9) * 0.16;
      const across = u * wide * 0.72 * spread,
        back = long * (1 - v) - 9;
      const px = x + side[0] * across - down[0] * back,
        pz = z + side[1] * across - down[1] * back;
      // it hangs in tiers: each one bulges out under a ledge and ends in a row of icicles
      const fall = v * 4.6 + n.fbm(across * 0.16, 4) * 1.1,
        tier = Math.floor(fall),
        f = fall - tier;
      const drift = across + n.fbm(across * 0.2 + tier * 9, v * 3) * 2.4 + tier * 3.7;
      const wideCol = 1 - Math.abs(Math.sin(drift * 0.52)),
        thinCol = 1 - Math.abs(Math.sin(drift * 1.6 + 1));
      const body = smooth(0, 0.16, f) * lerp(1, 0.25 + 0.75 * thinCol, smooth(0.55, 1, f));
      // one great fall in the middle and a thinner one on each side, with bare rock showing between them
      const strand = (middle, half) =>
        smooth(half, half * 0.45, Math.abs(u - middle - n.fbm(v * 3.1, middle * 7) * 0.16) + n.fbm(v * 13, u * 5) * 0.09);
      const edge =
        Math.max(strand(-0.08, 0.52), strand(0.66, 0.27) * smooth(0.12, 0.3, v), strand(-0.76, 0.2) * smooth(0.4, 0.55, v)) *
        smooth(0, 0.06, v) *
        smooth(1, 0.86, v + n.fbm(u * 6, 3) * 0.12);
      const thick = edge * (0.5 + body * (1.1 + wideCol * 2.3 + thinCol * 0.8)) - 0.55;
      pos.push(px + down[0] * thick * 1.1, ctx.world.terrain.heightAt(px, pz) + thick * 0.9, pz + down[1] * thick * 1.1);
      const crest = clamp(wideCol * 0.75 + thinCol * 0.4, 0, 1);
      c.copy(deep)
        .lerp(mid, clamp(0.15 + crest * 1.1, 0, 1) * body)
        .lerp(pale, smooth(0.62, 1.05, crest) * 0.75 * body + 0.7 * smooth(0.2, 0.04, f) * smooth(0, 0.03, f));
      col.push(c.r, c.g, c.b);
      fx.push(0.05 + 0.13 * (1 - crest), 0, 0.85, 0);
    }
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < cols; i++) {
      const a = r * (cols + 1) + i,
        d = a + cols + 1;
      index.push(a, d, a + 1, a + 1, d, d + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, propMaterial({ rough: 0.3, double: true, wind: 0 }));
  mesh.name = 'icefall';
  mesh.receiveShadow = true;
  within(ctx, mesh, 560);
}

export function descent(ctx) {
  fence(ctx);
  FALLS.forEach((f, i) => icefall(ctx, f, i));
  // chevrons on the outside of the hairpins
  const boards = { 1: [], [-1]: [] };
  for (const [at, dir] of [
    [5.75, 1],
    [5.95, 1],
    [6.15, 1],
    [8.75, -1],
    [8.95, -1],
    [9.15, -1],
    [16.95, -1],
    [22.95, 1],
    [23.2, 1],
    [24.95, -1],
    [25.12, -1],
  ]) {
    const p = ctx.beside(at, { side: -dir, past: 1.5 });
    boards[dir].push({ ...p, ry: p.ry });
  }
  const batch = new Batch({ name: 'corner boards' });
  for (const dir of [1, -1]) batch.addAll(cornerBoard({ dir }), boards[dir]);
  live(ctx, batch);
}
