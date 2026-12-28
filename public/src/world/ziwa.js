// Ziwa, the lake. Dawn at 990 metres: water that holds the sky, ten thousand birds, and ground that breathes.
// Read this as the table of contents; every place has its own file in ziwa/.
import { ATMOSPHERES } from '../render/sky.js';
import { plantHabitat } from './props/flora.js';
import { loadSigns } from './props/structures.js';
import { land, horizon } from './ziwa/land.js';
import { lake, mirror } from './ziwa/lake.js';
import { edges } from './ziwa/edges.js';
import { shore } from './ziwa/shore.js';
import { shallows } from './ziwa/shallows.js';
import { wood } from './ziwa/wood.js';
import { spit } from './ziwa/spit.js';
import { levelPads, steam } from './ziwa/steam.js';
import { stoneGate } from './ziwa/stonegate.js';
import { wade } from './ziwa/wade.js';
import { answer } from './ziwa/answer.js';
import { LEVEL } from './ziwa/where.js';

/** The sun stands low in the south-east: ahead of the car in the shallows and on the spit, behind it when the mountain is in view. */
const SUN = [0.916, 0.15, 0.372];
const DAWN = { ...ATMOSPHERES.ziwa, sunDir: SUN, fog: { density: 0.0019, base: 0, falloff: 0.024 } };
/** An hour later, inside the cloud: everything is a layer of grey and pink paper, and the birds come out of nothing. */
const MIST = {
  ...ATMOSPHERES.ziwaMist,
  sunDir: [0.9, 0.2, 0.366],
  zenith: '#93a4c2',
  mid: '#d2b6c6',
  horizon: '#eed2c8',
  band: [0.3, 0.95],
  exposure: 0.92,
  grade: { contrast: 1.15, saturation: 1.14, warmth: 0.01, tint: 0.05, vignette: 0.24, grain: 0.1 },
  clouds: { cover: 0.3, scale: 0.7, speed: 0.3, lit: '#f8e6df', shade: '#ccb2c6', soft: 1, streak: 0.5, height: 0.3 },
  fog: { density: 0.0085, base: 0, falloff: 0.016 },
};
// the terrace road is darker than the pale stone on either side of it: mineral ground, damp from the steam, so that the road reads and the picture has a middle tone
const ROAD = { asphalt: '#e8c9a8', dirt: '#e9cba0', gravel: '#dcb48c', sand: '#e6d5c8', grass: '#aaa56a', water: '#a9c6cb' };
const MISTY_ROAD = { ...ROAD, asphalt: '#e2cdbd', gravel: '#d0aa8c', dirt: '#e4cba8' };

export default {
  id: 'ziwa',
  track: {
    width: 10.5,
    wall: 6,
    surface: 'asphalt',
    off: 'sand',
    bank: 0.22,
    // shore road, through the shallows, fever trees, spit, geyser terrace, a long wade home. Water sections lie exactly at the level of the lake (y = 0)
    points: [
      [0, 0, 0.6],
      [0, -160, 0.5],
      [0, -322, 0.2],
      [58, -474, 0],
      [212, -544, 0],
      [384, -542, 0],
      [534, -480, 0.3],
      [564, -340, 1.6],
      [440, -260, 2.8],
      [378, -138, 1.8],
      [470, -28, 0.2],
      [622, -22, 0],
      [744, 62, 0.4],
      [730, 212, 2.4],
      [602, 272, 3.6],
      [560, 402, 3.4],
      [436, 482, 2.4],
      [288, 460, 0.4],
      [196, 350, 0],
      [58, 300, 0],
      [-34, 176, 0],
    ],
    zones: [
      { from: 2.5, to: 6, surface: 'water', off: 'water', wl: 20, wr: 20 },
      { from: 6.8, to: 9.4, surface: 'dirt', off: 'grass' },
      { from: 10, to: 12, surface: 'water', off: 'water', wl: 20, wr: 20 },
      { from: 12.5, to: 16.4, surface: 'gravel', off: 'gravel' },
      { from: 17.2, to: 20.4, surface: 'water', off: 'water', wl: 20, wr: 20 },
    ],
    ramps: [{ at: 0.8, d: -3.5, w: 6, len: 12, h: 1.4 }],
    pads: [{ at: 0.8, d: 4 }],
    vents: [
      { at: 4.4, d: 4 },
      { at: 5.1, d: -4 },
      { at: 11, d: 0 },
      { at: 13.1, d: 5 },
      { at: 13.8, d: -4 },
      { at: 14.6, d: 3 },
      { at: 15.4, d: -5 },
      { at: 18.4, d: 4 },
      { at: 19.3, d: -4 },
    ],
    coins: [
      { at: 0.9, d: -4, n: 8 },
      { at: 3.4, d: 0, n: 14, weave: 1, to: 7 },
      { at: 7.4, d: 4, to: -4, n: 7 },
      { at: 10.8, d: -4, n: 8 },
      { at: 14, d: 4, to: -4, n: 7 },
      { at: 16.2, d: -3, n: 6 },
      { at: 18, d: 0, n: 12, weave: 1, to: -7 },
    ],
    nitros: [
      { at: 6.4, d: 6 },
      { at: 11.8, d: -8 },
      { at: 17.2, d: 6 },
    ],
    eggs: [{ at: 19.8, d: 9 }],
  },
  shots: [
    { t: 3.4, from: { at: 18.7, d: 27, h: 1.5 }, to: { at: 18.95, d: 21, h: 2.1 }, look: { at: 19.9, d: 22, h: 6 }, fov: 40, ease: 'inOutCubic' }, // the fisherman and the mountain
    { t: 3.4, from: { at: 3.3, d: -26, h: 3 }, to: { at: 3.75, d: -14, h: 8 }, look: { at: 4.6, d: 4, h: 5 }, fov: 46, ease: 'inOutCubic' }, // low over the flamingos
    {
      t: 3.2,
      from: { at: 13.7, d: 30, h: 17 },
      to: { at: 14.05, d: 25, h: 13 },
      look: { at: 14.4, d: 30, h: 3 },
      lookTo: { at: 14.75, d: 24, h: 2 },
      fov: 46,
      ease: 'inOutCubic',
    }, // over the blue basins of the terraces
  ],
  postcard: { at: 3.2, d: 7, yaw: 1.22 },
  variants: {
    dawn: { atmosphere: DAWN, weather: ['mist', 0.35] },
    mist: { atmosphere: MIST, weather: ['mist', 0.9] },
  },
  async build(ctx) {
    await loadSigns();
    ctx.road({ kerbMin: 1, colors: ctx.variant === 'mist' ? MISTY_ROAD : ROAD, dash: null, wear: 0.5, dust: 0.95, stain: '#cf7a35' });
    levelPads(ctx);
    await land(ctx);
    await lake(ctx);
    ctx.world.mirror = mirror(ctx);
    horizon(ctx);
    edges(ctx);
    const places = { shore: shore(ctx) };
    await ctx.step(0.4);
    places.wood = await wood(ctx);
    await reedsAndGrass(ctx);
    places.shallows = await shallows(ctx);
    places.spit = spit(ctx);
    places.steam = await steam(ctx);
    stoneGate(ctx);
    places.wade = wade(ctx);
    answer(ctx, places);
  },
};

/** Papyrus, reeds, lilies and grass along every shore, except among the hot springs. */
async function reedsAndGrass(ctx) {
  const { track } = ctx,
    a = track.sAt(12.3),
    b = track.sAt(16.9),
    empty = track.sAt(17.2),
    end = track.sAt(20.2);
  const mask = (x, z, q) => {
    const s = q.i * track.ds;
    if (s > a && s < b) return 0.04;
    if (q.side < 0 && s > track.sAt(2.4) && s < track.sAt(3.3)) return 0.1; // and so does the postcard
    if (q.side < 0 && (s > b || s < track.sAt(2.4))) return 0.12; // the view of the mountain stays open
    return s > empty && s < end ? 0.15 : 1;
  };
  const gold = { colors: ['#ffce86', '#f3c078', '#e8d48e'] };
  const lush = { low: 0.5, medium: 0.75 }[ctx.quality.tier] || 1;
  await plantHabitat(ctx, 'ziwa', { skip: ['feverTree', 'lakeRock', 'wetGrass'], water: LEVEL, density: 0.8 * lush, mask, progress: [0.5, 0.56] });
  await plantHabitat(ctx, 'ziwa', { only: ['wetGrass'], water: LEVEL, density: 0.45 * lush, mask, tune: { wetGrass: gold }, progress: [0.56, 0.6] });
}
