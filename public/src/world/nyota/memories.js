// Keepsakes of the journey: an isle of cloud for each world you drove through, with the thing you remember of it.
import {
  acacia,
  baobab,
  coconutPalm,
  feverTree,
  giantGroundsel,
  giantLobelia,
  emberRock,
  jacaranda,
  snowyBoulder,
  graniteBoulder,
} from '../props/flora.js';
import { Batch, prop, structMaterial } from '../props/signs.js';
import { rng } from '../../core/math.js';
import { tower, mountainHut } from '../props/structures.js';
import { cloudIsle } from './clouds.js';

// at: control point, d: metres right of the road, h: above it, r: size of the cloud. things: [maker, x, z (parts of r), size, turn]
const ISLES = [
  // Pwani: palms on both sides of the first straight
  {
    at: 0.75,
    d: -34,
    h: -3,
    r: 15,
    things: [
      [() => coconutPalm(0), -0.2, 0.2, 1.2, 0],
      [() => coconutPalm(1), 0.25, -0.2, 1.1, 2],
      [() => coconutPalm(2), 0, -0.5, 0.9, 4],
    ],
  },
  {
    at: 1.2,
    d: -52,
    h: -4,
    r: 20,
    things: [
      [() => coconutPalm(2), 0, 0, 1.3, 4],
      [() => coconutPalm(1), 0.55, 0.3, 1.2, 1],
      [() => coconutPalm(3), -0.45, -0.5, 1.1, 2],
    ],
  },
  {
    at: 1.7,
    d: 36,
    h: -4,
    r: 17,
    things: [
      [() => coconutPalm(3), 0.2, 0.3, 1.2, 1],
      [() => coconutPalm(1), -0.3, -0.1, 1, 3],
      [() => coconutPalm(0), 0.1, -0.4, 1.25, 5],
    ],
  },
  {
    at: 2.35,
    d: -48,
    h: -6,
    r: 24,
    things: [
      [() => coconutPalm(2), 0.3, 0.3, 1.3, 1],
      [() => coconutPalm(0), 0.1, 0.5, 1, 2],
    ],
  },
  // Nyika: a baobab and flat-topped acacias
  {
    at: 10.6,
    d: 42,
    h: -5,
    r: 22,
    things: [
      [() => baobab(0), 0, 0, 1.2, 0],
      [() => graniteBoulder(1), -0.5, 0.3, 1.5, 0],
    ],
  },
  {
    at: 11,
    d: -44,
    h: -5,
    r: 24,
    things: [
      [() => acacia(0), 0.1, 0.1, 1.5, 0],
      [() => acacia(2), -0.4, -0.3, 1.2, 1],
    ],
  },
  // Jiji: jacarandas by the road; the towers stand further out, see CITY
  {
    at: 12.2,
    d: 46,
    h: -5,
    r: 22,
    things: [
      [() => jacaranda(0), 0.15, 0.1, 1.4, 0],
      [() => jacaranda(1), -0.4, -0.3, 1.2, 0],
    ],
  },
  {
    at: 13.3,
    d: 50,
    h: -5,
    r: 24,
    things: [
      [() => jacaranda(1), -0.2, 0, 1.5, 0],
      [() => jacaranda(0), 0.3, 0.3, 1.2, 0],
    ],
  },
  // Ziwa: fever trees
  {
    at: 15.4,
    d: 40,
    h: -5,
    r: 22,
    things: [
      [() => feverTree(0), -0.1, 0.1, 1.2, 0],
      [() => feverTree(1), 0.3, -0.3, 1, 2],
    ],
  },
  {
    at: 16.6,
    d: 38,
    h: -5,
    r: 20,
    things: [
      [() => feverTree(2), 0, 0, 1.2, 0],
      [() => feverTree(0), -0.4, 0.3, 0.9, 1],
    ],
  },
  // Moto: basalt columns with fire in them
  {
    at: 18.2,
    d: 34,
    h: -5,
    r: 18,
    things: [
      [() => emberColumns(1), 0, 0, 1, 1],
      [() => emberRock(0), -0.5, 0.3, 2, 0],
    ],
  },
  {
    at: 26.6,
    d: -40,
    h: -6,
    r: 20,
    things: [
      [() => emberColumns(2), 0, 0, 0.9, 1],
      [() => emberRock(1), 0.5, 0.3, 2, 0],
    ],
  },
  // Kilele: giant groundsels in the snow
  {
    at: 27.8,
    d: 38,
    h: -5,
    r: 20,
    things: [
      [() => giantGroundsel(0), -0.2, 0, 1.6, 0],
      [() => giantGroundsel(1), 0.2, 0.3, 1.4, 1],
      [() => snowyBoulder(0), 0.3, -0.4, 2, 0],
      [() => giantLobelia(1), -0.5, 0.3, 1.5, 0],
    ],
  },
  {
    at: 29.75,
    d: 40,
    h: -4,
    r: 20,
    things: [
      [() => mountainHut({ seed: 1 }), 0, 0.1, 1.1, 0.25],
      [() => snowyBoulder(1), 0.5, -0.3, 1.6, 0],
      [() => giantLobelia(1), -0.5, 0.4, 1.5, 0],
    ],
  },
  {
    at: 30.6,
    d: 36,
    h: -5,
    r: 20,
    things: [
      [() => giantGroundsel(2), 0.1, 0, 1.6, 0],
      [() => giantGroundsel(0), -0.3, 0.3, 1.3, 1],
      [() => snowyBoulder(1), 0.3, -0.4, 2, 0],
    ],
  },
];

/** The six-sided columns of Moto as the stars remember them: plum instead of black, a coal glowing on every top and fire in the gaps. */
function emberColumns(seed) {
  const r = rng(seed * 19 + 3),
    columns = [],
    wide = 1.1,
    step = wide * 1.76;
  // packed like a honeycomb, tallest in the middle
  for (let row = -3; row <= 3; row++)
    for (let i = -3; i <= 3; i++) {
      const x = (i + (row & 1) * 0.5) * step,
        z = row * step * 0.866,
        out = Math.hypot(x, z * 1.3);
      if (out < 6.4 && r() > out * 0.06) columns.push({ x, z, tall: 3 + (1 - out / 6.4) * 12 + r() * 3.5 });
    }
  const draw = k => {
    k.flat();
    for (const { x, z, tall } of columns) {
      k.paint('#6a2f86', { gloss: 0.3 }).cyl(wide, wide, tall, { x, y: -1, z, seg: 6 });
      k.paint('#ffa63d', { glow: 1.4 }).cyl(wide * 0.78, wide * 0.78, 0.16, { x, y: tall - 1, z, seg: 6 });
      // the fire in the cracks at their feet
      k.paint('#ff6a3c', { glow: 1.1 }).cyl(wide * 0.99, wide * 1.12, 0.7 + r() * 1.2, { x, y: -1, z, seg: 6 });
    }
  };
  return prop([[draw, 3000]], { material: structMaterial() });
}

// The towers of Jiji, up to their knees in cloud with every window lit: [id, x, z, turn]
const CITY = [
  ['mnara', 470, -1130, 0.3],
  ['pembe', 560, -1190, 0],
  ['sindano', 390, -1200, 0.8],
  ['umoja', 640, -1120, 2],
  ['mapacha', 520, -1290, 1],
  ['taji', 330, -1110, 0.4],
  ['benki', 700, -1240, 0.2],
];
const CITY_FLOOR = -24,
  CITY_CLOUDS = [
    [500, -1190, 150],
    [370, -1130, 100],
    [670, -1180, 110],
  ];

export async function memories(ctx) {
  // the isles of cloud take no shadows: on low these small things do without theirs, which cost eight calls
  const isles = [],
    batch = new Batch({ name: 'keepsakes', cast: ctx.quality.tier !== 'low' }),
    made = new Map();
  for (const isle of ISLES) {
    const at = ctx.beside(isle.at, { d: isle.d, h: isle.h });
    isles.push({ ...at, s: isle.r });
    for (const [maker, x, z, size, turn] of isle.things) {
      const key = String(maker);
      if (!made.has(key)) {
        made.set(key, maker());
        await ctx.step(0.7);
      }
      batch.add(made.get(key), { x: at.x + x * isle.r, y: at.y - 0.35, z: at.z + z * isle.r, ry: turn, s: size });
    }
  }
  for (const [i, [id, x, z, turn]] of CITY.entries()) {
    batch.add(tower({ id, seed: 3 + i }), { x, y: CITY_FLOOR, z, ry: turn });
    await ctx.step(0.75);
  }
  for (const [x, z, r] of CITY_CLOUDS) isles.push({ x, y: CITY_FLOOR + 6, z, ry: x, s: r });
  ctx.field([1, 2, 3].map(cloudIsle), isles, { cast: false, receive: false, cell: 120, reach: 1.6 });
  ctx.add(batch.group);
  ctx.update((dt, time, { cameras }) => batch.update(cameras));
}
