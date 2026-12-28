// The ground of Nyika: red earth by the road, gold grass to the horizon, a brown river, and the far hills under the mountain.
import * as THREE from 'three';
import { riverDistance, WATER_Y } from './line.js';

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

/** Red hills that the road climbs over or passes: [x, z, radius, height]. */
const RIDGES = [
  [470, -400, 90, 9],
  [250, -470, 110, 8],
  [330, -255, 90, 7],
  [120, -330, 80, 6],
  [-150, -470, 90, 8],
  [-80, -760, 130, 14],
  [150, -790, 100, 13],
  [420, -800, 110, 14],
  [280, -560, 80, 6],
  [600, -790, 100, 6],
  [-330, -300, 160, 16],
  [60, 380, 130, 8],
  [-300, 330, 150, 12],
];

/** Height of the road, spread over the land around it, so that the road lies in the country instead of on a dam. */
function roadLevel(track) {
  const cell = 40,
    pad = 700,
    box = track.box,
    x0 = box.min.x - pad,
    z0 = box.min.z - pad;
  const nx = Math.ceil((box.max.x - box.min.x + pad * 2) / cell) + 2,
    nz = Math.ceil((box.max.z - box.min.z + pad * 2) / cell) + 2;
  const marks = [];
  for (let i = 0; i < track.n; i += 30) marks.push([track.px[i], track.pz[i], track.py[i]]);
  const grid = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * cell,
        z = z0 + j * cell;
      let sum = 0,
        weight = 0;
      for (const m of marks) {
        const w = 1 / Math.pow((m[0] - x) ** 2 + (m[1] - z) ** 2 + 900, 1.6);
        sum += m[2] * w;
        weight += w;
      }
      grid[j * nx + i] = sum / weight;
    }
  return (x, z) => {
    const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / cell)),
      v = Math.min(nz - 1.001, Math.max(0, (z - z0) / cell)),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = j * nx + i;
    return mix(mix(grid[k], grid[k + 1], a), mix(grid[k + nx], grid[k + nx + 1], a), b);
  };
}

export async function land(ctx) {
  const n = ctx.noise(21),
    storm = ctx.variant === 'storm',
    level = roadLevel(ctx.track);
  // where the herd runs with the cars it has a low terrace to run on, so that it stands against the sky
  const [t0, t1] = [ctx.track.sAt(8.5), ctx.track.sAt(11.9)],
    terrace = q => {
      const s = q.i * ctx.track.ds;
      return smooth(t0, t0 + 60, s) * (1 - smooth(t1 - 60, t1, s)) * (q.dist < 90 ? 1 : 0);
    };
  const height = (x, z, q) => {
    let y = level(x, z) - 0.6 + n.fbm(x * 0.0019, z * 0.0019) * 9 + n.fbm(x * 0.013, z * 0.013) * 1.3;
    for (const [rx, rz, r, h] of RIDGES) {
      const d = Math.hypot(x - rx, z - rz) / r;
      if (d < 2.4) y += h * Math.exp(-d * d * 1.6);
    }
    const step = q ? terrace(q) : 0;
    if (step > 0) y = mix(y, q.y + 1.1 + n.fbm(x * 0.03, z * 0.03) * 0.8, step * (1 - smooth(34, 90, q.dist)));
    // no puddles out on the plain
    const dry = WATER_Y + 1 + n.fbm(x * 0.02, z * 0.02) * 0.5;
    y = y > dry + 1 ? y : dry + Math.exp(y - dry - 1);
    const d = riverDistance(x, z) + n.fbm(x * 0.03, z * 0.03) * 7;
    if (d < 120) {
      y = mix(WATER_Y + 0.9, y, smooth(20, 120, d));
      y = mix(WATER_Y - 0.95, y, smooth(9, 25, d));
    }
    return y;
  };
  const C = c => new ctx.THREE.Color(c),
    gold = C(storm ? '#b98a48' : '#d2a452'),
    pale = C(storm ? '#c79a5c' : '#e6c07a'),
    rust = C('#b9562c'),
    red = C('#a8411f'),
    olive = C('#9a8a44'),
    mud = C('#6b4426'),
    thicket = C(storm ? '#5f4a28' : '#7a6632');
  const color = (x, z, y, slope, roadDist, c) => {
    const patch = n.fbm(x * 0.009, z * 0.009),
      fine = n.fbm(x * 0.05, z * 0.05);
    c.copy(gold)
      .lerp(pale, smooth(-0.1, 0.5, patch))
      .lerp(olive, 0.45 * smooth(0.05, 0.5, -patch));
    c.lerp(thicket, 0.55 * smooth(0.14, 0.34, n.fbm(x * 0.017 + 3, z * 0.017) + fine * 0.3) * smooth(26, 60, roadDist));
    c.lerp(rust, 0.75 * smooth(0.12, 0.42, n.fbm(x * 0.004 + 7, z * 0.004) + fine * 0.25));
    c.lerp(red, 0.9 * (1 - smooth(15, 30 + patch * 16, roadDist)) + 0.8 * smooth(0.16, 0.4, slope) * (roadDist > 20 ? 1 : 0));
    const river = riverDistance(x, z);
    if (river < 60)
      c.lerp(mud, 0.8 * (1 - smooth(WATER_Y - 0.1, WATER_Y + 1.3 + fine, y))).lerp(
        olive,
        0.5 * (1 - smooth(26, 60, river)) * smooth(WATER_Y + 0.8, WATER_Y + 1.6, y),
      );
  };
  const terrain = await ctx.terrain({
    detail: 'grass',
    height,
    color,
    outer: q => mix(55, 7, terrace(q)),
    margin: 440,
    near: { low: 15, medium: 12 }[ctx.quality.tier] || 7,
  });
  const water = await ctx.water({
    y: WATER_Y,
    bed: '#6a4426',
    shallow: '#7a5630',
    deep: '#46382a',
    clarity: 1.2,
    wave: 0.3,
    foam: 0.06,
    caustics: 0.15,
    glitter: 1.2,
    flow: [0.1, 0.5],
    mirror: 0.75,
    margin: 60,
    size: 1800,
  });
  ctx.add(waterSkin(ctx.track, water.material));
  // the live mirror costs a second picture, so only while the car is at the ford
  const ford = [ctx.track.sAt(21.35), ctx.track.sAt(22.95)];
  if (ctx.quality.tier === 'high' || ctx.quality.tier === 'ultra')
    ctx.world.mirror = car => 0.85 * smooth(ford[0], ford[0] + 40, car.s) * (1 - smooth(ford[1] - 25, ford[1], car.s));
  ctx.mountain({ az: 1.5, dist: 7000, height: 1350, haze: storm ? 0.42 : 0.22, warm: 0.6 });
  ctx.hills({
    layers: storm
      ? [
          { dist: 4200, height: 380, color: '#6d4a44', haze: 0.6, seed: 4, rough: 0.5, flat: 0.5 },
          { dist: 1700, height: 95, color: '#5e3a2a', haze: 0.4, seed: 9, rough: 0.4, flat: 0.3 },
        ]
      : [
          { dist: 6200, height: 520, color: '#8580a6', haze: 0.74, seed: 4, rough: 0.6, flat: 0.35 },
          { dist: 3500, height: 250, color: '#93707a', haze: 0.54, seed: 8, rough: 0.45, flat: 0.65 },
          { dist: 1700, height: 88, color: '#a5713f', haze: 0.32, seed: 9, rough: 0.35, flat: 0.3 },
        ],
  });
  return terrain;
}

/** Granite hills standing out of the plain, a kilometre apart: x, z, size, seed. Each one is something for a straight piece of
 *  road to point at. */
const INSELBERGS = [
  [180, -165, 6.4, 0],
  [705, -415, 7.4, 1],
  [690, -245, 5, 2],
  [905, 215, 8.5, 0],
  [385, 345, 6.5, 2],
  [-265, 275, 9, 1],
  [320, -900, 9, 2],
  [-250, -640, 8, 1],
  [1100, -520, 9, 0],
];

export function inselbergs(ctx, terrain, grove) {
  return INSELBERGS.map(([x, z, s, seed]) => {
    grove.add('kopje', seed, { x, z, y: terrain.heightAt(x, z) - s * 0.55, ry: x + z, s });
    return [x, z, s * 5.5];
  });
}

/** The road leans through the ford, the river does not. So a skin of the same water lies on the road itself and dips under the river beside
 *  it: one unbroken sheet from bank to bank, with a ragged edge where the road runs in and out. */
function waterSkin(track, material) {
  const from = track.sAt(21.9),
    to = track.sAt(22.98),
    rows = Math.round((to - from) / 3),
    pos = [],
    up = [],
    ix = [];
  const across = [-46, -34, -24, -18, -14, -10.5, -7, -3.5, 0, 3.5, 7, 10.5, 14, 18, 24, 34, 46],
    p = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    const s = from + ((to - from) * i) / rows,
      edge = Math.min(s - from, to - s);
    for (const d of across) {
      const tongue = 5 * Math.sin(d * 0.19 + 1) + 2.6 * Math.sin(d * 0.47 + 2);
      track.toWorld(s, d, 0, p);
      const onRoad = p.y + mix(-0.2, 0.05, smooth(0, 14, edge + tongue * 0.7));
      p.y = mix(onRoad, WATER_Y - 0.12, smooth(15, 34, Math.abs(d)));
      pos.push(p.x, p.y, p.z);
      up.push(0, 1, 0);
    }
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < across.length - 1; j++) {
      const a = i * across.length + j,
        b = a + 1,
        c = a + across.length,
        d = c + 1;
      ix.push(a, b, c, b, d, c);
    }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
  skin.setIndex(ix);
  const sheet = new THREE.Mesh(skin, material);
  sheet.name = 'water ford';
  sheet.receiveShadow = true;
  sheet.userData.ghost = true;
  return sheet;
}
