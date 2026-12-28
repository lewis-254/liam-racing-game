// Nyota, the stars. The reward after the story: a road of light over a sea of cloud, with a loop, a barrel roll and two leaps.
// The road itself is a kanga of seven patterns, one for each world on the way here (nyota/lap.js). Every place has its own file in nyota/.
import { lightRoad } from './nyota/lightroad.js';
import { firstLight } from './nyota/firstlight.js';
import { loop as wheelAndHoops } from './nyota/loop.js';
import { comet } from './nyota/comet.js';
import { walkers } from './nyota/walkers.js';
import { roll as tunnelOfHoops } from './nyota/roll.js';
import { companion } from './nyota/companion.js';
import { lastLeap } from './nyota/lastleap.js';
import { wayHome } from './nyota/wayhome.js';
import { verge } from './nyota/verge.js';
import { names } from './nyota/names.js';
import { alfajiri, matatus, dhows, flamingos } from './nyota/travellers.js';
import { memories } from './nyota/memories.js';
import { presents } from './nyota/presents.js';
import { answer } from './nyota/answer.js';
import { ATMOSPHERE, seaOfCloud, summits } from './nyota/light.js';

const rad = Math.PI / 180;
/** control points of a vertical loop standing on (x, y, z), entered travelling (hx, hz), stepping `shift` metres to the right so that the way out misses the way in */
const loop = (x, y, z, hx, hz, R, shift) => {
  const K = R / 0.845,
    out = [],
    rx = -hz,
    rz = hx;
  for (const a of [-78, -26, 26, 78, 130, 182, 234, 282]) {
    const t = (a + 78) / 360,
      th = a * rad,
      f = Math.cos(th) * 0 + Math.sin(0),
      fw = K * Math.sin((a + 90) * rad),
      up = R - K * Math.cos((a + 90) * rad),
      s = shift * t;
    out.push([
      x + hx * fw + rx * s,
      z + hz * fw + rz * s,
      y + up,
      { up: [-hx * Math.sin((a + 90) * rad), Math.cos((a + 90) * rad), -hz * Math.sin((a + 90) * rad)] },
    ]);
  }
  return out;
};
/** a straight run whose road rolls once around its own axis */
const roll = (x0, z0, y0, x1, z1, y1, n) => {
  const dx = x1 - x0,
    dz = z1 - z0,
    l = Math.hypot(dx, dz),
    rx = -dz / l,
    rz = dx / l;
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1),
      a = t * Math.PI * 2;
    return [x0 + dx * t, z0 + dz * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 6, { up: [rx * Math.sin(a), Math.cos(a), rz * Math.sin(a)] }];
  });
};
const P = [
  [0, 0, 20],
  [0, -150, 20],
  [0, -300, 20],
  ...loop(0, 20, -455, 0, -1, 46, 26),
  [30, -650, 24],
  [84, -790, 36],
  [232, -878, 46],
  [396, -884, 50],
  [560, -884, 52],
  [724, -884, 53],
  [846, -826, 52],
  [870, -700, 50],
  ...roll(860, -560, 50, 860, -160, 42, 8),
  [826, -24, 34],
  [704, 46, 27],
  [554, 62, 22],
  [394, 66, 16],
  [236, 70, 15],
  [112, 104, 17],
  [80, 218, 20],
  [-24, 230, 22],
  [-32, 110, 21],
];
const at = i => i;
export default {
  id: 'nyota',
  track: {
    width: 9,
    wall: 0.9,
    surface: 'light',
    off: 'light',
    bank: 0.5,
    maxBank: 16,
    points: P,
    zones: [
      { from: 0, to: P.length, tags: ['float'] },
      { from: 2.5, to: 11.4, tags: ['mag', 'nodrift'] },
      { from: 18.6, to: 26.6, tags: ['mag', 'nodrift'] },
      { from: 14.34, to: 14.6, tags: ['gap'] },
      { from: 29.12, to: 29.4, tags: ['gap'] },
    ],
    ramps: [
      { at: 14.2, d: 0, w: 23, len: 18, h: 2.4 },
      { at: 28.98, d: 0, w: 23, len: 18, h: 2.4 },
    ],
    pads: [
      { at: 1.6, d: 0, w: 5 },
      { at: 13.9, d: 0, w: 5 },
      { at: 28.7, d: 0, w: 5 },
    ],
    coins: [
      { at: 0.8, d: 0, n: 8 },
      { at: 4, d: 0, n: 16, gap: 12 },
      { at: 12.4, d: -4, to: 4, n: 8 },
      { at: 17.2, d: 4, to: -4, n: 7 },
      { at: 19.6, d: 0, n: 18, gap: 12, weave: 1, to: 4 },
      { at: 27.4, d: 0, n: 6 },
      { at: 31, d: -4, to: 4, n: 7 },
    ],
    nitros: [
      { at: 11.8, d: 4 },
      { at: 17.8, d: -4 },
      { at: 27, d: 4 },
      { at: 32, d: 0 },
    ],
    eggs: [
      { at: 2.2, d: 0 },
      { at: 28, d: -5 },
    ],
  },
  shots: [
    // past the people on their kangas to the great wheel; under the star elephant; the Sunbird's straight from above the clouds
    {
      t: 3.4,
      from: { at: 35.15, d: 24, h: 9 },
      to: { at: 35.7, d: 13, h: 5 },
      look: { at: 1.2, d: -4, h: 14 },
      lookTo: { at: 2.4, d: 6, h: 38 },
      fov: 48,
      ease: 'inOutCubic',
    },
    {
      t: 3.4,
      from: { at: 15.6, d: 26, h: 2 },
      to: { at: 16.2, d: 21, h: 7 },
      look: { at: 17.6, d: -120, h: 70 },
      lookTo: { at: 18, d: -150, h: 95 },
      fov: 58,
      ease: 'inOutCubic',
    },
    { t: 3.2, from: { at: 18.35, d: -14, h: 9 }, to: { at: 18.9, d: -6, h: 7 }, look: { at: 21, d: 0, h: 2 }, fov: 52, ease: 'inOutCubic' },
  ],
  // parked across the road with its nose to the camera: the great wheel, the comet and the lanterns behind it
  postcard: {
    at: 0.62,
    d: 1.5,
    yaw: 2.55,
    shots: [{ t: 26, from: { at: 0.555, d: -1.5, h: 1 }, to: { at: 0.56, d: 4.6, h: 1.5 }, look: 'car', fov: 44 }],
  },
  variants: { stars: { lights: 0.4, atmosphere: ATMOSPHERE, weather: ['fireflies', 0.4], music: 'nyota', ambience: 'nyota' } },
  async build(ctx) {
    await lightRoad(ctx);
    await ctx.step(0.2);
    seaOfCloud(ctx);
    summits(ctx);
    await ctx.step(0.3);
    const { crowd } = firstLight(ctx);
    await wheelAndHoops(ctx);
    comet(ctx);
    await ctx.step(0.4);
    const animals = await walkers(ctx);
    tunnelOfHoops(ctx);
    const bird = companion(ctx);
    lastLeap(ctx);
    wayHome(ctx);
    await ctx.step(0.6);
    const train = alfajiri(ctx);
    const buses = matatus(ctx);
    dhows(ctx);
    const flock = flamingos(ctx);
    await names(ctx);
    await verge(ctx);
    presents(ctx);
    await memories(ctx);
    answer(ctx, { crowd, animals, bird, train, buses, flock });
  },
};
