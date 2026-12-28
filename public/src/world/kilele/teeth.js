// The crown of black teeth: the summit itself, standing out of the cloud beside the ridge. The same silhouette that
// has stood on the
// horizon of every world (see peakShape in world/far.js): two teeth above all the rest, and a ring of smaller ones.
import * as THREE from 'three';
import { makeNoise, smooth } from '../../core/math.js';
import { alpineMaterial } from './alpine.js';
import { CLOUD } from './ground.js';

// The crown: x, z, radius at the foot, height above the cloud, how much it leans along x and z
const TEETH = [
  [-222, -436, 178, 486, 0.1, 0.02],
  [-322, -322, 158, 412, -0.05, 0.08],
  [-150, -520, 112, 218, 0.12, 0.05],
  [-372, -215, 122, 226, -0.08, 0.02],
  [-400, -110, 104, 164, 0, 0],
  [-300, -505, 120, 250, 0, 0.1],
  [-420, 0, 90, 118, 0, 0],
];

// The sister: a second summit, a long way off across the cloud. The road down points at it twice.
const SISTER = [
  [930, -236, 190, 372, 0.06, 0.1],
  [1040, -330, 150, 250, 0, 0],
  [850, -330, 118, 190, 0.1, 0],
  [1010, -120, 160, 216, 0, 0],
  [846, -150, 90, 128, 0, 0.1],
];

// The Keeper: one tooth that stands by itself inside the lap, right behind the gate. The last climb drives straight
// at it, the tarn holds its reflection, and from the garden it shows where the top is.
const KEEPER = [
  [88, 98, 170, 290, -0.04, 0.03],
  [150, 136, 118, 218, 0.05, 0],
];

/**
 * One group of teeth on a grid of its own. area: [x, z, width, depth]; cell: metres. Where the mountain itself is
 * in the way, pass ground(x, z): whatever lies deep inside it is left out.
 */
export function rocks(ctx, name, teeth, [x0, z0, w, d], cell, ground = null) {
  const n = makeNoise(4985),
    foot = CLOUD.y - 24,
    cols = Math.round(w / cell),
    rows = Math.round(d / cell);
  const tooth = (x, z, [px, pz, r, h, lx, lz]) => {
    const dx = x - px,
      dz = (z - pz) * 1.08,
      dist = Math.hypot(dx, dz);
    if (dist > r * 1.6) return 0;
    // sharp edges running up to the point, with gullies between them
    const a = Math.atan2(dz, dx) + n.fbm(x * 0.012, z * 0.012) * 0.9;
    const edges = Math.abs(Math.sin(a * 2.5 + px)) * 0.34 + Math.abs(Math.sin(a * 4.5 + pz)) * 0.16;
    const k = Math.max(0, 1 - dist / (r * (1.24 - edges)));
    return h * (Math.pow(k, 1.55) * 0.76 + smooth(0, 0.5, k) * 0.24 * k) * (1 + (dx * lx + dz * lz) / r);
  };
  const height = (x, z) => {
    let top = 0,
      rest = 0;
    for (const t of teeth) {
      const v = tooth(x, z, t);
      rest += v;
      top = Math.max(top, v);
    }
    let y = top + (rest - top) * 0.3;
    y += ((n.ridged(x * 0.018, z * 0.018) - 0.4) * 46 + (n.ridged(x * 0.055, z * 0.055) - 0.45) * 20) * smooth(8, 90, y);
    // cliffs and ledges, sloping with the beds of the rock
    const step = 34,
      u = (y + (x - z) * 0.16) / step,
      f = u - Math.floor(u);
    return foot + y + (smooth(0.18, 0.92, f) - f) * step * 0.62 * smooth(20, 90, y);
  };
  const pos = [],
    col = [],
    index = [],
    dark = new THREE.Color('#2a2733'),
    warm = new THREE.Color('#463c44'),
    c = new THREE.Color();
  for (let r = 0; r <= rows; r++)
    for (let i = 0; i <= cols; i++) {
      const x = x0 + (w * i) / cols + (((r & 1) * w) / cols) * 0.5,
        z = z0 + (d * r) / rows;
      pos.push(x, height(x, z), z);
      c.copy(dark).lerp(warm, Math.max(0, n.fbm(x * 0.02, z * 0.02)));
      col.push(c.r, c.g, c.b);
    }
  const W = cols + 1;
  // a corner counts as buried when it lies under the cloud or well inside the ground
  const buried = new Uint8Array(pos.length / 3);
  for (let k = 0; k < buried.length; k++) {
    const y = pos[k * 3 + 1];
    buried[k] = y < CLOUD.y - 8 || (ground && y < ground(pos[k * 3], pos[k * 3 + 2]) - 7) ? 1 : 0;
  }
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < cols; i++) {
      const a = r * W + i,
        b = a + 1,
        e = a + W,
        f = e + 1;
      if (buried[a] && buried[b] && buried[e] && buried[f]) continue;
      r & 1 ? index.push(a, e, f, a, f, b) : index.push(a, e, b, b, e, f);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, alpineMaterial({ snow: 0.31, facet: 0.8 }));
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  ctx.add(mesh);
}

export function crown(ctx) {
  const k = ctx.quality.tier === 'low' ? 1.7 : ctx.quality.tier === 'medium' ? 1.3 : 1;
  rocks(ctx, 'crown', TEETH, [-560, -680, 520, 800], 4.6 * k);
  rocks(ctx, 'sister', SISTER, [700, -500, 520, 560], 7.5 * k);
  const ground = (x, z) => ctx.world.terrain.heightAt(x, z);
  rocks(ctx, 'keeper', KEEPER, [-40, -30, 280, 264], 4 * k, ground);
}
