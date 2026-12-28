// The last climb: a field of penitentes, blades of snow as tall as a person that the sun has carved and turned all
// the same way, and behind them the last glacier, a cliff of blue ice standing alone on the rock.
import * as THREE from 'three';
import { propMaterial } from '../kit.js';
import { makeNoise, rng, smooth } from '../../core/math.js';
import { alpineMaterial } from './alpine.js';
import { SUN } from './light.js';

const FIELD = [21.15, 23.35]; // where the blades stand
const CLIFF = [22.05, 23.2]; // where the glacier ends in a wall, on the left

/** A handful of blades, sharing one root of snow. steps: how finely each is bent. */
function blades(seed, steps) {
  const r = rng(seed * 31 + 7),
    pos = [],
    col = [],
    fx = [],
    index = [];
  const foot = new THREE.Color('#3f86cf'),
    tip = new THREE.Color('#eef5ff'),
    c = new THREE.Color();
  for (let b = 0; b < 4; b++) {
    const x = (b - 1.5) * 1.25 + r.range(-0.4, 0.4),
      z = r.range(-0.7, 0.7),
      first = pos.length / 3;
    const h = r.range(1.5, 3.7),
      w = r.range(0.62, 1.05),
      side = r.range(-0.5, 0.5);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        k = Math.pow(1 - t, 0.62),
        lean = h * (0.06 * t + 0.26 * t * t);
      for (const [dx, dz] of [
        [w * k, 0],
        [0, 0.34 * k],
        [-w * k, 0],
        [0, -0.34 * k],
      ]) {
        pos.push(x + dx + side * t, h * t - 0.4, z + dz + lean);
        c.copy(foot).lerp(tip, smooth(0.05, 0.7, t));
        col.push(c.r, c.g, c.b);
        fx.push(0.03, 0, 0.3, 0);
      }
    }
    for (let i = 0; i < steps; i++)
      for (let k = 0; k < 4; k++) {
        const a = first + i * 4 + k,
          d = first + i * 4 + ((k + 1) % 4);
        index.push(a, a + 4, d, d, a + 4, d + 4);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 4));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

function penitentes(ctx) {
  const { track } = ctx,
    r = rng(404),
    n = makeNoise(405),
    from = track.sAt(FIELD[0]),
    to = track.sAt(FIELD[1]);
  const material = propMaterial({ rough: 0.7, double: true, wind: 0 }),
    spots = [];
  const near = { low: 16, medium: 30 }[ctx.quality.tier] || 45;
  const props = [1, 2, 3].map(seed => ({
    lods: [
      { geometry: blades(seed, 4), material, to: near },
      { geometry: blades(seed, 1), material, to: near * 7 },
    ],
  }));
  const bend = track.sAt(22.4);
  for (let s = from; s < to; s += 4.4)
    for (const side of [-1, 1])
      for (let row = 0; row < 7; row++) {
        const past = 1.6 + row * 4.1 + r.range(-1, 1),
          at = s + r.range(-1.4, 1.4) + (row % 2) * 2.2;
        if (n.fbm(at * 0.02, side * 9 + past * 0.03) < -0.1 + row * 0.03) continue; // lanes and clearings
        const p = ctx.beside(0, { s: at, side, past }),
          ground = ctx.world.terrain.heightAt(p.x, p.z);
        // low beside the wall, and lower still on the inside of the bend, so that the road ahead stays in sight
        const s1 = (past < 6 ? 0.55 : 1) * (side > 0 && at > bend && past < 10 ? 0.6 : 1) * r.range(0.75, 1.35);
        spots.push({
          x: p.x,
          y: past < 5 ? Math.max(ground, p.y + 0.35) : ground,
          z: p.z,
          ry: (-SUN * Math.PI) / 180 + Math.PI + r.range(-0.12, 0.12),
          s: s1,
        });
      }
  ctx.field(props, ctx.thin(spots), { cell: 70, castTo: near });
}

/** The end of the ice: straight walls, broken into blocks, with a hundred winters drawn across them. */
function cliff(ctx) {
  const { track } = ctx,
    n = makeNoise(911),
    s0 = track.sAt(CLIFF[0]),
    s1 = track.sAt(CLIFF[1]);
  // towers of ice between the fractures: each one stands a little further out or back than the next, and is as high as it likes
  const tower = s => Math.floor(s / 11 + n.fbm(s * 0.03, 4) * 1.2);
  ctx.ribbon({
    name: 'last glacier',
    from: CLIFF[0],
    to: CLIFF[1],
    side: -1,
    base: 'wall',
    step: 2,
    chunk: 130,
    cast: true,
    material: alpineMaterial({ snow: -0.05, facet: 0.95, glow: 2, double: true }),
    colors: ['#1a74bc'],
    profile: s => {
      const k = tower(s),
        h = 19 + 13 * n.fbm(k * 3.3, 1);
      // it ends as abruptly as it begins: a corner, not a slope
      const back = 40 * (smooth(s0 + 9, s0, s) + smooth(s1 - 7, s1, s)),
        o = 20 + 13 * n.fbm(k * 5.1, 2) + back;
      return [
        [o + 62, -8],
        [o + 40, h * 0.8],
        [o + 12, h + 1.5],
        [o + 1, h + 1],
        [o - 0.4, h * 0.93],
        [o + 0.5, h * 0.72],
        [o - 0.9, h * 0.69],
        [o - 0.5, h * 0.4],
        [o - 2.2, h * 0.36],
        [o - 1.6, -9],
      ];
    },
    warp: (v, s, j) => {
      if (j > 2) {
        v.x += n.fbm(v.z * 0.5, j) * 1.1;
        v.z += n.fbm(v.x * 0.5, j + 5) * 1.1;
      }
    },
  });
}

export function climb(ctx) {
  penitentes(ctx);
  cliff(ctx);
}
