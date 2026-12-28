// The stone gate: hot water has built two towers of flowstone that met over the road. It closes the view for a breath, and then there is only lake.
import { Color } from 'three';
import { rng, sat, smooth } from '../../core/math.js';
import { place } from '../props/signs.js';
import { SkyFlock } from '../props/fauna.js';
import { dome, skin, wallTone } from './flowstone.js';
import { across, alive, beside, unmirrored, within } from './where.js';

const AT = 16.72; // control point
const OPEN = { half: 17.4, top: 12.4 }; // the hole: half its width at the ground, height in the middle
/** Small domes round it: control point, side, metres from the wall to the middle, radius, height. */
const FEET = [
  [16.5, -1, 9, 6, 4.2],
  [16.57, 1, 7.5, 5, 3.4],
  [16.47, 1, 17, 7, 5.5],
  [16.6, -1, 21, 7, 6.5],
  [16.84, 1, 12, 6, 4.6],
  [16.86, -1, 10, 6, 3.8],
];
const STEP = 1.75; // height of one terrace of the towers
const CROWN = new Color('#fff8ee'),
  SHADE = new Color('#a98a94'),
  MOSS = new Color('#8fb0a0');

export function stoneGate(ctx) {
  const c = across(ctx, AT),
    spot = { x: c.x, y: c.y, z: c.z, ry: c.ry };
  const gate = place(archway(ctx), spot);
  gate.traverse(o => {
    o.castShadow = false;
  }); // the sun is so low that it would only darken itself
  ctx.add(within(ctx, unmirrored(gate), 700));
  // small domes at its feet, so that it seems to have grown out of the ground
  FEET.forEach(([at, side, past, R, H], i) => {
    const p = beside(ctx, at, side, past, { h: -0.4 }),
      stone = place(dome(ctx, 20 + i, R, H, 5), p);
    if (ctx.quality.tier !== 'high')
      stone.traverse(o => {
        o.castShadow = false;
      });
    ctx.add(within(ctx, unmirrored(stone), 330));
  });
  alive(ctx, new SkyFlock({ kind: 'kite', count: 4, at: [c.x, c.y + 30, c.z], r: 34, seed: 9 }));
}

/** One tube of stone bent into an arch. Its feet spread out in terraces; its underside hangs in folds. */
function archway(ctx) {
  const r = rng(77),
    columns = { low: 60, medium: 100 }[ctx.quality.tier] || 150,
    around = { low: 14, medium: 20 }[ctx.quality.tier] || 28;
  const ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  // u runs over the arch from the left foot to the right one, v round the stone
  const surface = (j, m) => {
    const u = j / columns,
      a = u * Math.PI,
      v = (m / around) * Math.PI * 2,
      foot = Math.abs(Math.cos(a)) ** 2.2;
    const cx = -Math.cos(a) * (OPEN.half + 4.6),
      cy = Math.sin(a) ** 0.72 * (OPEN.top + 2.6) - 2.2 * foot;
    const lump = 1 + 0.13 * Math.sin(u * 19 + ph[0]) + 0.1 * Math.sin(v * 3 + u * 9 + ph[1]) + 0.07 * Math.sin(v * 7 + u * 23 + ph[2]);
    const thick = (2.1 + 3.3 * foot + 0.7 * Math.sin(u * 5 + ph[3])) * lump,
      deep = (3 + 4.6 * foot) * lump;
    const nx = -Math.cos(a),
      ny = Math.sin(a);
    let x = cx + nx * Math.cos(v) * thick,
      y = cy + ny * Math.cos(v) * thick,
      z = Math.sin(v) * deep;
    // terraces: the lower, the wider, each with an overhanging lip
    const level = (y + 2) / STEP,
      wide = Math.max(0, 1 - y / 12),
      lip = level - Math.floor(level);
    const reach = wide ** 1.7 * 5.4 * (1 - 0.5 * ((Math.floor(level) * STEP) / 14)) + (lip > 0.72 ? 0.42 : 0) * smooth(15, 3, y);
    const bed = 1 + 0.12 * smooth(0.55, 0.85, lip) - 0.05 * smooth(0.1, 0.4, lip); // beds of stone, all the way up
    const scallop = 1 + 0.22 * Math.sin(v * 5 + Math.floor(level) * 2.1);
    x += Math.sign(cx) * Math.max(0, Math.cos(v)) * (reach * scallop * foot + 5 * (bed - 1));
    z += Math.sin(v) * (reach * scallop * foot + 7 * (bed - 1));
    // whatever happens above, the hole stays open
    const hole = Math.hypot(x / OPEN.half, Math.max(0, y) / OPEN.top),
      least = 1 + 0.035 * Math.sin(z * 1.7 + u * 31) + 0.035;
    if (hole < least) {
      x *= least / hole;
      y = (Math.max(0, y) * least) / hole + Math.min(0, y);
    }
    return { x, y, z, lip, wide };
  };
  const tone = new Color();
  const colour = (j, m) => {
    const { x, y, z, lip, wide } = surface(j, m);
    // water runs straight down, so its stains do not change with the height
    const wet = sat(0.34 + 0.36 * Math.sin(x * 0.83 + z * 0.6 + ph[1]) + 0.24 * Math.sin(x * 2.1 - z * 1.7 + ph[2]) + 0.2 * wide);
    tone.copy(wallTone(lip, wet, 0.35)).lerp(CROWN, smooth(11, 17, y) * 0.55);
    const under = Math.cos((m / around) * Math.PI * 2) < -0.2 ? 1 : 0;
    return tone.lerp(SHADE, under * 0.34).lerp(MOSS, under * wet * 0.2);
  };
  const lines = Array.from({ length: around + 1 }, (_, m) => ({
    p: j => {
      const q = surface(j, m);
      return [q.x, q.y, q.z];
    },
    c: j => colour(j, m),
  }));
  return skin(lines, 0, columns);
}
