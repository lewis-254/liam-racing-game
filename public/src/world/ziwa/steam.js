// The steam terraces: hot springs that have built themselves domes of white and orange stone, pools in every colour, and Naserian's camp among them.
import { Color, Vector3 as Vec } from 'three';
import { rng, sat, smooth, lerp } from '../../core/math.js';
import { place, prop } from '../props/signs.js';
import { Kit, propMaterial } from '../kit.js';
import { PADS } from './land.js';
import { cascade, dome } from './flowstone.js';
import { blots, stain } from './stains.js';
import { along, beside, distance, unmirrored, within } from './where.js';
import { naserian } from './naserian.js';

/** Pools beside the road: control point, side, metres from the wall to the middle, radius. */
const POOLS = [
  [12.86, 1, 14, 7],
  [13.66, -1, 23, 14],
  [14.78, 1, 14, 8],
  [15.98, -1, 21, 12],
];
/** Stone domes: control point, side, metres from the wall to the middle, radius, height, steps. The tall ones stand on the outside of bends, dead ahead of the driver. */
const DOMES = [
  [13.2, -1, 46, 21, 18, 10],
  [14.24, -1, 27, 16, 9, 7],
  [14.02, 1, 44, 19, 17, 9],
  [15.55, -1, 47, 23, 19, 10],
  [15.5, 1, 48, 16, 12, 7],
];
/** Terraces that climb away from the road, closest on the outside of the bends: from, to, side, metres from the wall, height. */
const CASCADES = [
  [12.62, 13.42, -1, 3.5, 12],
  [12.72, 13.5, 1, 9, 7],
  [13.55, 14.6, 1, 3, 13],
  [15.05, 15.86, -1, 3.5, 14],
  [14.95, 16.1, 1, 9, 9],
];
/** Where hot water trickles over the road. */
const TRICKLES = [12.95, 13.45, 13.98, 14.32, 14.9, 15.2, 15.65, 16];
const EARSHOT = 150; // metres at which the horn reaches a pool
const STEAM = '#fff2ec',
  CONE = new Color('#d9692c');

/** Call before the ground is built: makes level places for the pools and domes. */
export function levelPads(ctx) {
  PADS.length = 0;
  for (const [at, side, past, r] of POOLS) {
    const p = beside(ctx, at, side, past);
    PADS.push({ x: p.x, z: p.z, y: Math.max(0.35, p.y - (r > 8 ? 3 : 1)), r: r * 1.45 });
  }
  for (const [at, side, past, r] of DOMES) {
    const p = beside(ctx, at, side, past);
    PADS.push({ x: p.x, z: p.z, y: p.y - 0.9, r });
  }
}

export async function steam(ctx) {
  const vents = [];
  POOLS.forEach(([at, side, past, r], i) => {
    const p = beside(ctx, at, side, past);
    ctx.add(within(ctx, shadeless(ctx, place(pool(i, r), { x: p.x, y: p.y + 0.5, z: p.z, ry: p.ry })), 300));
    vents.push({ x: p.x, y: p.y + 0.6, z: p.z, r: r * 0.5, rate: 2.2, size: 3.4 });
  });
  await ctx.step(0.72);
  DOMES.forEach(([at, side, past, r, h, steps], i) => {
    const p = beside(ctx, at, side, past);
    ctx.add(within(ctx, shadeless(ctx, place(dome(ctx, i, r, h, steps), { x: p.x, y: p.y - 0.5, z: p.z, ry: p.ry })), 470));
    ctx.add(within(ctx, runoff(ctx, p, r, i), 300, p));
    vents.push({ x: p.x, y: p.y + h, z: p.z, r: 0.8, rate: 6, size: 3.4 + h * 0.26 });
  });
  await ctx.step(0.75);
  for (const [i, [from, to, side, past, h]] of CASCADES.entries()) {
    for (const piece of cascade(ctx, { from, to, side, past, h, seed: i }))
      ctx.add(within(ctx, shadeless(ctx, piece), 430, beside(ctx, (from + to) / 2, side, 10)));
    await ctx.step(0.76 + i * 0.01);
  }
  cones(ctx);
  patches(ctx);
  trickles(ctx);
  breathe(ctx, vents);
  rings(ctx);
  return { ...naserian(ctx), sneeze: car => sneeze(ctx, vents, car) };
}

/** The horn wakes the ground: every pool and dome within earshot blows a tall white plume. */
function sneeze(ctx, vents, car) {
  const r = rng(car.s | 0),
    puffs = ctx.quality.tier === 'low' ? 6 : 20;
  for (const v of vents) {
    if (Math.hypot(v.x - car.pos.x, v.z - car.pos.z) > EARSHOT) continue;
    for (let i = 0; i < puffs; i++) {
      const up = r.range(8, 38);
      ctx.fx?.spawn('steam', v.x + r.range(-0.6, 0.6), v.y, v.z + r.range(-0.6, 0.6), r.range(-1, 1), up, r.range(-1, 1), {
        size: v.size * r.range(0.6, 1.2),
        life: r.range(1.8, 3.4),
        color: '#ffffff',
      });
    }
  }
}

/** On all but the strong machines the terraces keep the shade painted into them, but throw no shadow of their own. They stand too far from the lake for its mirror. */
function shadeless(ctx, object) {
  if (ctx.quality.tier !== 'high')
    object.traverse?.(o => {
      o.castShadow = false;
    });
  return unmirrored(object);
}

/** Steam from every pool and dome near enough to see. */
function breathe(ctx, vents) {
  const r = rng(77),
    share = ctx.quality.tier === 'low' ? 0.4 : ctx.quality.tier === 'medium' ? 0.7 : 1;
  ctx.update((dt, time, { cameras }) => {
    if (!ctx.fx) return;
    for (const v of vents) {
      if (distance(cameras, v.x, v.z) > 420 || r() > v.rate * dt * share) continue;
      const a = r() * 6.28,
        d = r() * v.r;
      ctx.fx.spawn('steam', v.x + Math.sin(a) * d, v.y, v.z + Math.cos(a) * d, r.range(-0.5, 0.9), r.range(1.8, 3.4), r.range(-0.4, 0.5), {
        size: v.size * r.range(0.8, 1.4),
        life: r.range(4, 6.5),
        color: STEAM,
      });
    }
  });
}

/** A hot pool: blue where it boils, then green, yellow and orange where things live in it, then a crust of white. */
function pool(seed, R) {
  const r = rng(90 + seed),
    ph = [r() * 6, r() * 6, r() * 6],
    edge = a => 1 + 0.09 * Math.sin(a * 3 + ph[0]) + 0.06 * Math.sin(a * 5 + ph[1]) + 0.035 * Math.sin(a * 11 + ph[2]);
  const bands = [
    [0, '#0b6f94', 0],
    [0.34, '#169fb4', 0],
    [0.52, '#5fcfc0', 0],
    [0.62, '#c9dc8a', 0],
    [0.7, '#f3b63c', 0],
    [0.79, '#dd6f2e', 0.02],
    [0.87, '#b9502b', 0.05],
    [0.9, '#f6ebdf', 0.16],
    [0.97, '#f3dcbc', 0.1],
    [1.12, '#eda654', -0.1],
    [1.36, '#d4703a', -0.42],
    [1.62, '#e6b98a', -0.8],
    [1.8, '#dccfc0', -1.3],
  ];
  const ring = (k, seg, from, to) => {
    for (let i = from; i < to; i++)
      for (let j = 0; j < seg; j++) {
        const at = (b, q) => {
          const a = (q / seg) * Math.PI * 2,
            ragged = b[0] > 1 ? 1 + (b[0] - 1) * 0.5 * Math.sin(a * 9 + ph[1]) : 1;
          const e = lerp(1, edge(a) * ragged, smooth(0.1, 0.6, b[0])) * R * b[0];
          return [Math.sin(a) * e, b[2], Math.cos(a) * e];
        };
        const A = at(bands[i], j),
          B = at(bands[i], j + 1),
          C = at(bands[i + 1], j + 1),
          D = at(bands[i + 1], j);
        k.mix2(bands[i][1], bands[i + 1][1], [A, B, C, D]);
      }
  };
  const draw = far => k => {
    k.mix2 = (a, b, [A, B, C, D]) => k.quad(A, D, C, B, { shade: gradient(a, b, A, D) });
    k.paint('#ffffff', { gloss: 0.92 });
    ring(k, far ? 24 : 56, 0, 6);
    k.paint('#ffffff', { gloss: 0 });
    ring(k, far ? 24 : 56, 6, bands.length - 1);
  };
  return prop([[draw(false), 1e9]], { material: propMaterial() });
}

/** Where the hot water leaves a dome and spreads over the ground: a fan of colour that lies on the slope and faces the road. */
function runoff(ctx, dome, R, seed) {
  const r = rng(140 + seed),
    N = 90,
    M = 7,
    pos = [],
    col = [],
    ix = [],
    c = new Color(),
    P = [r() * 6, r() * 6, r() * 6];
  const tones = ['#fbf3e6', '#54c4c0', '#e9c054', '#e4873a', '#c4572c', '#f3dcbf'].map(q => new Color(q));
  for (let i = 0; i <= M; i++)
    for (let j = 0; j < N; j++) {
      const a = (j / N) * Math.PI * 2,
        k = i / M;
      const reach = R * (0.55 + 0.3 * Math.sin(a * 3 + P[0]) + 0.16 * Math.sin(a * 8 + P[1]) + 0.1 * Math.sin(a * 19 + P[2])) + 5;
      const d = R * 0.8 + (R * 0.2 + Math.max(2, reach)) * k;
      const x = dome.x + Math.sin(a) * d,
        z = dome.z + Math.cos(a) * d,
        vein = Math.sin(a * 13 + P[1] + k * 2.4 * Math.sin(a * 4)) + 0.6 * Math.sin(a * 31 + P[2] + k * 3);
      pos.push(x, ctx.world.terrain.heightAt(x, z) + 0.05, z);
      const t = sat(k * 1.05 + 0.1 * vein) * 3.6 + 1.2;
      c.copy(tones[Math.floor(t)]).lerp(tones[Math.min(5, Math.floor(t) + 1)], t % 1);
      if (vein > 1.05) c.lerp(tones[1], 0.7 * (1 - k));
      if (vein < -0.9) c.lerp(tones[0], 0.7);
      col.push(c.r, c.g, c.b, i === M ? 0 : 0.92);
      if (i < M) {
        const e = (j + 1) % N;
        ix.push(i * N + j, (i + 1) * N + j, i * N + e, i * N + e, (i + 1) * N + j, (i + 1) * N + e);
      }
    }
  return stain(pos, col, ix, 'runoff', -1);
}

/** Bands of white, yellow and rust where a trickle has crossed the road for years. */
function trickles(ctx) {
  const { track } = ctx,
    r = rng(61),
    pos = [],
    col = [],
    ix = [],
    c = new Color(),
    p = new Vec(),
    N = 26;
  const across = [
    [-1, '#fdf6ea', 0],
    [-0.55, '#fdf6ea', 0.5],
    [-0.3, '#f2cf9c', 0.45],
    [-0.1, '#c3ece6', 0.85],
    [0.15, '#a5e0de', 0.75],
    [0.35, '#eebf86', 0.4],
    [0.6, '#fdf6ea', 0.45],
    [1, '#fdf6ea', 0],
  ];
  for (const at of TRICKLES) {
    const s = track.sAt(at),
      f = track.at(s, track.constructor.frame()),
      first = pos.length / 3,
      ph = [r() * 6, r() * 6],
      half = r.range(1, 2.8),
      M = across.length;
    for (let i = 0; i <= N; i++)
      for (const [w, tone, alpha] of across) {
        const d = lerp(-f.wl, f.wr, i / N),
          run = 3 * Math.sin(d * 0.16 + ph[0]) + 1.1 * Math.sin(d * 0.43 + ph[1]),
          wide = half * (1 + 0.35 * Math.sin(d * 0.3 + ph[1] + w));
        track.toWorld(track.wrap(s + run + w * wide), d, 0.014, p);
        pos.push(p.x, p.y, p.z);
        c.set(tone);
        col.push(c.r, c.g, c.b, alpha);
      }
    for (let i = 0; i < N; i++)
      for (let j = 0; j + 1 < M; j++) {
        const o = first + i * M + j;
        ix.push(o, o + M, o + 1, o + 1, o + M, o + M + 1);
      }
  }
  ctx.add(stain(pos, col, ix, 'trickles', 1));
}

/** Little beehives of flowstone in rows and families along both walls: here they mark the edge of the road instead of painted stones. */
function cones(ctx) {
  const r = rng(47),
    spots = [];
  along(ctx, 12.62, 16.98, 1.5, 0.55, p => {
    const crowd = 0.5 + 0.5 * Math.sin(p.i * 0.33 + p.side * 1.7);
    if (r() > 0.42 + 0.5 * crowd) return;
    const out = r() ** 2 * 2.2,
      s = r.range(0.45, 0.8) + 0.75 * crowd * r();
    const x = p.x - Math.sin(p.ry) * out,
      z = p.z - Math.cos(p.ry) * out + r.range(-0.4, 0.4);
    spots.push({ x, y: ctx.world.terrain.heightAt(x, z) - 0.12, z, ry: r() * 6.28, s, sy: s * r.range(0.7, 1.5) });
  });
  const make = (seed, far) => {
    const k = new Kit(),
      q = rng(seed),
      line = [],
      beds = far ? 3 : 6;
    for (let i = 0; i < beds; i++) {
      // round like a beehive, one bulging bed on another
      const y = i / beds,
        w = 0.72 * Math.sqrt(1 - (y * 0.93) ** 2) * q.range(0.92, 1.06);
      line.push([w * 0.88, y], [w, y + 0.6 / beds]);
    }
    line.push([0.12, 1.03], [0.01, 0.98]);
    k.paint('#ffffff', { gloss: 0.2, jitter: 0 }).lathe(line, { seg: far ? 6 : 11 });
    k.bend(v => {
      const g = 1 + 0.16 * Math.sin(Math.atan2(v.x, v.z) * 2 + seed) + 0.07 * Math.sin(Math.atan2(v.x, v.z) * 5 + v.y * 3);
      v.x *= g;
      v.z *= g;
    });
    k.shade((x, y, z, nx, ny, nz, c) => c.set('#fff6ea').lerp(CONE, smooth(0.8, 0.05, y) * (0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 3 + seed))));
    return k.build();
  };
  const kinds = [1, 2, 3].map(seed => ({
    lods: [
      { geometry: make(seed, false), to: 45 },
      { geometry: make(seed, true), to: 260 },
    ],
  }));
  for (const field of ctx.field(kinds, spots, { cell: 110, cast: false })) unmirrored(field.group);
}

/** Patches of white soda that have dried on the gravel, rust-coloured at their edges. */
function patches(ctx) {
  const bands = [
    [0, '#fffaf2', 0.62],
    [0.45, '#fffaf2', 0.5],
    [0.72, '#f9e6cb', 0.42],
    [0.84, '#efc48e', 0.34],
    [1, '#efc48e', 0],
  ];
  blots(ctx, { from: 12.6, to: 16.35, count: 30, seed: 29, bands, inner: 3, outer: 14.5, long: [5, 13], wide: [2, 6], name: 'soda' });
}

/** Ringed ground around every vent in the road: this is what a sleeping geyser looks like. In the lake only a pale ring of soda shows. */
function rings(ctx) {
  const { track } = ctx,
    p = new Vec(),
    c = new Color(),
    r = rng(3),
    N = 48;
  const dry = [
    [0, '#2fa3b6', 0.95],
    [0.85, '#6fd0cc', 0.95],
    [0.98, '#fdf8ef', 1],
    [1.5, '#fbf0dc', 0.95],
    [1.62, '#efb552', 0.9],
    [2.5, '#e2873f', 0.85],
    [2.64, '#fbf3e6', 0.9],
    [3.3, '#f8e6cc', 0.7],
    [3.42, '#e9b27c', 0.5],
    [5.4, '#f3e2cf', 0],
  ];
  const wet = [
    [0, '#6fc6cc', 0.7],
    [0.8, '#9adbd8', 0.5],
    [1.05, '#fff8ee', 0.95],
    [1.5, '#fff8ee', 0.8],
    [1.7, '#fbe3d2', 0.25],
    [2.7, '#fbe3d2', 0.2],
    [2.85, '#fff8ee', 0.75],
    [3.2, '#fff8ee', 0.6],
    [3.4, '#fff8ee', 0.15],
    [4.6, '#fff8ee', 0],
  ];
  for (const v of track.vents) {
    const pos = [],
      col = [],
      ix = [];
    const bands = track.surfaceAt(v.s, 0) === 'water' ? wet : dry,
      ph = r() * 6,
      first = 0;
    bands.forEach(([w, tone, alpha], i) => {
      for (let j = 0; j < N; j++) {
        const a = (j / N) * Math.PI * 2,
          e = w * (1 + 0.08 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 7 + ph * 2) + 0.03 * Math.sin(a * 17 + i));
        track.toWorld(track.wrap(v.s + Math.cos(a) * e), v.d + Math.sin(a) * e, 0.016, p);
        pos.push(p.x, p.y, p.z);
        c.set(tone);
        col.push(c.r, c.g, c.b, alpha);
        if (!i) continue;
        const o = first + (i - 1) * N,
          q = (j + 1) % N;
        ix.push(o + j, o + N + j, o + q, o + q, o + N + j, o + N + q);
      }
    });
    ctx.add(within(ctx, stain(pos, col, ix, 'vent rings', 1), 260, track.toWorld(v.s, v.d, 0, p)));
  }
}

const G1 = new Color(),
  G2 = new Color();
/** Colour that runs from one ring of a pool to the next. */
function gradient(a, b, A, D) {
  const r0 = Math.hypot(A[0], A[2]),
    r1 = Math.hypot(D[0], D[2]);
  return (x, y, z, c) => c.copy(G1.set(a).lerp(G2.set(b), Math.min(1, Math.max(0, (Math.hypot(x, z) - r0) / (r1 - r0 || 1)))));
}
