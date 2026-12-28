// The shape of the mountain: an island of rock and snow in a sea of cloud. The road is laid over it, the crown of
// teeth stands beside it.
import * as THREE from 'three';
import { clamp, lerp, makeNoise, smooth } from '../../core/math.js';
import { G } from '../../render/shared.js';
import { hideFromMirror } from '../../render/env.js';
import { alpineMaterial } from './alpine.js';
import { PADS } from './pads.js';

// the sea of cloud: base height seen from the tarn and from the top, and height of the biggest billows
export const CLOUD = { y: -38, high: 22, tall: 74 };
export const LAKE = { x: 432, z: 262, rx: 150, rz: 84, y: 46.55 }; // the frozen tarn, crossed by the road

const ROCK = new THREE.Color('#2b2834');
const WARM = new THREE.Color('#443c46');
const GLACIER = new THREE.Color('#1f78b8');

// Hollows filled with cloud: [x, z, radius, floor]. The first two make the ridge a ridge.
const GULFS = [
  [102, -205, 104, -40],
  [122, -330, 84, -40],
  [-118, -170, 104, -46],
  [-120, -300, 110, -46],
  [560, -230, 120, -40],
];
// Rock that stands up beside the road: [x, z, radius, height]
const CRAGS = [
  [232, -52, 64, 48], // straight ahead as you come down to the hairpin at 9, with the great icefall on it
  [345, -178, 62, 46], // between the two legs of the descent
  [502, -330, 70, 40], // beyond the hairpin at 6
  [298, -366, 58, 26], // inside the first long bend
  [-262, 190, 80, 44],
  [-250, 60, 70, 60], // outside the last climb
  [88, 98, 62, 30], // the foot of the Keeper, straight ahead on the last climb: the road turns left under it
  [-70, 150, 44, 22], // under the hut
  [160, 392, 40, 18], // the garden's own rock
];
const oval = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);

/** Builds the function height(x, z, q) that ctx.terrain wants. */
export function landform(track) {
  const n = makeNoise(61),
    all = track.field([]);
  const box = track.box,
    step = 14,
    x0 = box.min.x - 330,
    z0 = box.min.z - 330;
  const W = Math.ceil((box.max.x + 330 - x0) / step) + 2,
    H = Math.ceil((box.max.z + 330 - z0) / step) + 2;
  const grid = new Float32Array(W * H);
  // Inside the loop the mountain is stretched between the legs of the road; outside it falls into the cloud.
  const pts = [];
  for (let i = 0; i < track.n; i += 24) pts.push([track.px[i], track.pz[i], track.py[i]]);
  const inside = (x, z) => {
    let odd = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, az] = pts[i],
        [bx, bz] = pts[j];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
    }
    return odd;
  };
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const x = x0 + c * step,
        z = z0 + r * step;
      let sum = 0,
        weight = 0,
        near = 1e9;
      for (const [px, pz, py] of pts) {
        const d2 = (x - px) ** 2 + (z - pz) ** 2,
          k = 1 / (d2 * d2 + 4e5);
        sum += py * k;
        weight += k;
        near = Math.min(near, d2);
      }
      let y = sum / weight;
      const d = Math.sqrt(near);
      if (!inside(x, z)) y = lerp(y, CLOUD.y - 30, smooth(18, 175, d + n.fbm(x * 0.011, z * 0.011) * 60));
      y += (n.ridged(x * 0.0085, z * 0.0085) - 0.42) * 46 * smooth(14, 80, d) + n.fbm(x * 0.03, z * 0.03) * 9 * smooth(10, 50, d);
      for (const [gx, gz, gr, floor] of GULFS) y = lerp(y, floor, 1 - smooth(gr * 0.45, gr, Math.hypot(x - gx, z - gz)));
      grid[r * W + c] = y;
    }
  const massif = (x, z) => {
    const u = clamp((x - x0) / step, 0, W - 1.001),
      v = clamp((z - z0) / step, 0, H - 1.001),
      c = Math.floor(u),
      r = Math.floor(v),
      a = u - c,
      b = v - r;
    const k = r * W + c;
    return lerp(lerp(grid[k], grid[k + 1], a), lerp(grid[k + W], grid[k + W + 1], a), b);
  };
  const pads = PADS.map(p => {
    const f = track.at(track.sAt(p.at), track.constructor.frame()),
      D = p.side * ((p.side > 0 ? f.wr : f.wl) + p.past);
    return { x: f.p.x + f.r.x * D, z: f.p.z + f.r.z * D, y: f.p.y + f.r.y * D * 0.4 - 0.35, r: p.r };
  });
  const ledge = [track.sAt(0.7), track.sAt(3.1)];
  const portals = [track.sAt(11.3), track.sAt(14)];

  const height = (x, z, q) => {
    let y = massif(x, z);
    for (const [cx, cz, cr, ch] of CRAGS) {
      const k = 1 - Math.hypot(x - cx, z - cz) / cr;
      if (k > 0) y += ch * Math.pow(smooth(0, 0.75, k + n.fbm(x * 0.035, z * 0.035) * 0.28), 1.1) * (0.8 + 0.4 * n.ridged(x * 0.021, z * 0.021));
    }
    // the tarn lies in a shallow bowl
    const o = oval(x, z);
    y = lerp(LAKE.y - 3.5, y, smooth(0.86, 1.25, o + n.fbm(x * 0.02, z * 0.02) * 0.22));
    if (!q || q.dist > 400) return y;
    const { i, y: road, dist } = q,
      s = q.s,
      b = dist - (q.side > 0 ? track.wr[i] : track.wl[i]);
    // next to the road: a level shelf, then up a short cut face or down a long slope
    const ridge = smooth(ledge[0], ledge[0] + 40, s) * smooth(ledge[1], ledge[1] - 40, s);
    const shelf = lerp(3, q.side > 0 ? 11 : 4, ridge),
      lip = lerp(0.5, 1.4, ridge);
    const run = y > road ? 17 : lerp(44, 84, ridge);
    y = lerp(road - lip, y, smooth(shelf, shelf + run, b));
    // the flanks of the ridge are fluted: ribs of rock, and gullies between them where snow lies
    if (ridge > 0) y -= ridge * smooth(shelf + 3, shelf + 38, b) * smooth(170, 80, b) * Math.pow(1 - n.ridged(s * 0.026 + 3, b * 0.005), 1.4) * 74;
    // the glacier over the tunnel
    const g = all(x, z);
    if (g.s > portals[0] - 30 && g.s < portals[1] + 30) {
      const inside = g.s > portals[0] && g.s < portals[1];
      const along =
        (inside ? 1 : smooth(2, 10, b)) * Math.min(smooth(portals[0] + 5, portals[0] + 17, g.s), smooth(portals[1] - 5, portals[1] - 17, g.s));
      const over = g.y + 17 + n.fbm(x * 0.02, z * 0.02) * 9 - Math.pow(Math.max(0, g.dist - 26) / 34, 2) * 14;
      y = Math.max(y, lerp(y, over, along));
    }
    for (const p of pads) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r * 1.7) y = lerp(p.y, y, smooth(p.r * 0.75, p.r * 1.7, d));
    }
    return y;
  };
  /** Is this cell inside the bore of the ice tunnel? */
  const bore = (x, z, y) => {
    const g = all(x, z);
    const mouth = Math.min(g.s - portals[0], portals[1] - g.s);
    if (mouth < -5 || g.dist > (mouth < 0 ? 12.4 : 13.8)) return false;
    // near the mouths everything goes: the ice cliffs there have a hood of their own
    return mouth < 24 || y < g.y + 12.5;
  };
  const color = (x, z, y, slope, dist, c) => {
    const g = all(x, z),
      s = g.s,
      ice = smooth(portals[0] - 24, portals[0], s) * smooth(portals[1] + 24, portals[1], s) * smooth(75, 45, g.dist);
    c.copy(ROCK)
      .lerp(WARM, clamp(n.fbm(x * 0.013, z * 0.013) * 1.2, 0, 0.55))
      .lerp(GLACIER, ice);
  };
  return { height, color, bore };
}

/** The mountain, and the cloud all round it. */
export async function ground(ctx) {
  const land = landform(ctx.track);
  const terrain = await ctx.terrain({
    detail: 'snow',
    inner: 0.6,
    outer: 2.4,
    margin: 185,
    near: { low: 6.6, medium: 5.9 }[ctx.quality.tier] || 4.9,
    skip: ['bridge', 'float', 'gap', 'tunnel'],
    height: land.height,
    color: land.color,
    hole: land.bore,
    bare: land.bore,
    below: CLOUD.y - 7, // it lies too deep in the cloud ever to be seen
  });
  const skin = alpineMaterial({ snow: 0.13 });
  for (const m of terrain.group.children) m.material = skin;
  return terrain;
}

/** The sea of cloud, and lower peaks standing out of it far away. */
export function horizon(ctx) {
  ctx.hills({
    y: CLOUD.y,
    layers: [
      { dist: 6200, height: 520, color: '#4a4660', top: '#e8eefc', haze: 0.72, seed: 7, rough: 0.9 },
      { dist: 3900, height: 210, color: '#38344a', top: '#dfe8fa', haze: 0.5, seed: 12, rough: 1 },
    ],
  });
  const sea = ctx.cloudSea({ ...CLOUD, scale: 300, haze: 0.00011 });
  hideFromMirror(sea); // it lies below the ice, so the ice can never show it
  const u = sea.material.uniforms;
  const night = [new THREE.Color('#ffffff'), new THREE.Color('#8a8cc8')];
  const day = [new THREE.Color(1.62, 1.55, 1.6), new THREE.Color(0.84, 0.8, 1.22)];
  // sunrise: the tops catch fire, the troughs stay the colour of wine
  const fire = [new THREE.Color(3.1, 1.22, 0.42), new THREE.Color(0.92, 0.26, 0.5)];
  // The cloud is close under your feet at the top and still under your feet at the tarn: it rises and sinks a little with you.
  ctx.update((dt, t, { cameras }) => {
    u.uY.value = lerp(CLOUD.y, CLOUD.high, smooth(58, 150, cameras[0].position.y));
    // cloud is brighter than anything else once there is a sun to light it
    const dark = smooth(0.1, 0.8, G.uNight.value);
    // and it burns while the sun is still low: from first light until it stands a hand above the horizon
    const burn = (1 - dark * 0.6) * smooth(0.23, 0.17, G.uSunDir.value.y) * smooth(0.95, 0.5, G.uNight.value);
    u.uLit.value.copy(day[0]).lerp(night[0], dark).lerp(fire[0], burn);
    u.uShade.value.copy(day[1]).lerp(night[1], dark).lerp(fire[1], burn);
  });
  return sea;
}
