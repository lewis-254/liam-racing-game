// The ground of Ziwa: a wide shallow lake, a spit of sand to start on, a wood on an island of grass, and a pale hill where the earth steams.
import { smooth, lerp } from '../../core/math.js';
import { LEVEL } from './where.js';

// Where the lake lets the land through. Each is a line of points with a width and a height.
const LANDS = [
  {
    name: 'shore',
    at: [
      [-14, 170],
      [-3, 60],
      [0, -160],
      [4, -300],
      [28, -392],
    ],
    r: 22,
    soft: 26,
    h: 0.55,
  },
  {
    name: 'camp',
    at: [
      [52, -150],
      [58, -60],
    ],
    r: 26,
    soft: 34,
    h: 0.9,
  },
  {
    name: 'wood',
    at: [
      [545, -430],
      [530, -345],
      [440, -250],
      [398, -170],
      [420, -92],
    ],
    r: 76,
    soft: 60,
    h: 3.1,
  },
  {
    name: 'steam',
    at: [
      [738, 118],
      [712, 200],
      [615, 290],
      [556, 385],
      [440, 470],
      [330, 462],
      [290, 440],
    ],
    r: 72,
    soft: 62,
    h: 3.2,
  },
  {
    name: 'ridge',
    at: [
      [850, 300],
      [770, 440],
      [620, 580],
      [430, 640],
    ],
    r: 40,
    soft: 150,
    h: 30,
  },
];

/** Flat places cut into the ground for pools: filled by the terraces before the ground is built. */
export const PADS = [];

/** The box outside which a stretch of land has no say, so that most of the lake costs nothing. */
for (const l of LANDS) {
  const xs = l.at.map(p => p[0]),
    zs = l.at.map(p => p[1]),
    m = l.r + l.soft + 26;
  l.box = [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m];
}
const near = (l, x, z) => x > l.box[0] && x < l.box[1] && z > l.box[2] && z < l.box[3];

function toLine(points, x, z) {
  let best = 1e9;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i],
      bx = points[i + 1][0] - ax,
      bz = points[i + 1][1] - az;
    const k = Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
    best = Math.min(best, Math.hypot(x - ax - bx * k, z - az - bz * k));
  }
  return best;
}

export async function land(ctx) {
  const n = ctx.noise(41);

  const height = (x, z, q) => {
    const road = q ? q.dist : 200,
      wander = LANDS.some(l => near(l, x, z)) ? n.fbm(x * 0.011, z * 0.011) * 24 : 0;
    let y = lerp(-1.15, -5.5, smooth(60, 330, road)) + n.fbm(x * 0.02 + 7, z * 0.02) * 0.5;
    y += 1.5 * smooth(0.22, 0.5, n.fbm(x * 0.0068 + 3, z * 0.0068)) * smooth(26, 70, road) * smooth(380, 200, road); // sandbars, almost dry
    for (const l of LANDS) {
      if (!near(l, x, z)) continue;
      const k = 1 - smooth(l.r - l.soft * 0.5, l.r + l.soft, toLine(l.at, x, z) + wander);
      if (k > 0) y = Math.max(y, lerp(Math.min(y, -1.2), l.h * (1 + 0.5 * n.fbm(x * 0.017, z * 0.017 + 5)), k));
    }
    for (const p of PADS) y = lerp(p.y, y, smooth(p.r, p.r + 9, Math.hypot(x - p.x, z - p.z)));
    return y;
  };

  const steam = LANDS[3],
    ridge = LANDS[4];
  const C = hex => new ctx.THREE.Color(hex),
    tint = C();
  const soda = C('#eadbd0'),
    wet = C('#b9a39a'),
    sage = C('#99a068'),
    straw = C('#cdbb78'),
    chalk = C('#efe0cf'),
    rust = C('#d98d55');
  const color = (x, z, y, slope, roadDist, c) => {
    if (y < -0.6) {
      c.copy(wet);
      return;
    }
    const g = n.n2(x * 0.03, z * 0.03) * 0.5 + 0.5;
    const hot = near(steam, x, z) || near(ridge, x, z) ? 1 - smooth(70, 135, Math.min(toLine(steam.at, x, z), toLine(ridge.at, x, z) - 40)) : 0;
    c.copy(soda).lerp(wet, smooth(0.12, -0.25, y - LEVEL));
    c.lerp(tint.copy(sage).lerp(straw, g), smooth(0.35, 1.1, y + g * 0.5) * (1 - hot));
    const pale = hot * smooth(0.2, 0.9, y);
    c.lerp(tint.copy(chalk).lerp(rust, smooth(0.38, 0.7, g) * 0.85), pale);
    c.lerp(sage, pale * smooth(8, 18, y) * 0.8);
  };

  return ctx.terrain({ detail: 'sand', height, color, outer: 30, margin: 330, near: { low: 7.2, medium: 5.8 }[ctx.quality.tier] || 4.6 });
}

/** What stands on the horizon: two lines of tableland with air between them, and the mountain across the water. */
export function horizon(ctx) {
  const mist = ctx.variant === 'mist';
  ctx.hills({
    layers: [
      { dist: 3900, height: 460, color: '#8d8fbc', haze: mist ? 0.9 : 0.72, seed: 4, flat: 0.6 },
      { dist: 2500, height: 190, color: '#7a86a4', haze: mist ? 0.84 : 0.56, seed: 9, flat: 0.25 },
    ],
  });
  ctx.mountain({ az: -0.52, dist: 6400, height: 1200, haze: mist ? 0.72 : 0.4 });
}
