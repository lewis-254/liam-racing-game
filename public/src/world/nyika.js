// Nyika, the wild: a red road over a golden plain, granite, giants on the skyline, and a train to race. One file per place in
// nyika/.
import { G } from '../render/shared.js';
import { loadSigns } from './props/structures.js';
import { land, inselbergs } from './nyika/land.js';
import { Grove } from './nyika/grove.js';
import { thriftyMirrors } from './nyika/economy.js';
import { banks, boards, bush, canopies, murram } from './nyika/roadside.js';
import { railway, trackside } from './nyika/train.js';
import { plain } from './nyika/plain.js';
import { kopjes } from './nyika/kopjes.js';
import { crests } from './nyika/crests.js';
import { airstrip } from './nyika/airstrip.js';
import { river } from './nyika/river.js';
import { home } from './nyika/home.js';

/** Everything that bends, flaps or turns in the wind listens to this one number. */
function wind(ctx, strength) {
  const before = G.uWind.value.z;
  G.uWind.value.z = strength;
  ctx.onDispose(() => {
    G.uWind.value.z = before;
  });
}

export default {
  id: 'nyika',
  track: {
    width: 9.5,
    wall: 5,
    surface: 'dirt',
    off: 'grass',
    bank: 0.3,
    // plain east, long left between kopjes, crests west to east, race the train south, under the viaduct, river, home
    points: [
      [0, 0, 4],
      [160, 2, 4],
      [320, -8, 5],
      [472, -30, 7],
      [606, -112, 9],
      [592, -262, 13],
      [468, -334, 19],
      [322, -330, 13],
      [200, -404, 20],
      [42, -400, 14],
      [-62, -504, 16],
      [-4, -644, 21],
      [140, -684, 27],
      [284, -630, 21],
      [424, -684, 29],
      [574, -664, 19],
      [724, -694, 15],
      [856, -618, 12],
      [874, -466, 11],
      [874, -308, 10],
      [866, -150, 9],
      [832, 6, 7],
      [698, 88, 2.6],
      [550, 82, 2.8],
      [438, 176, 7.6],
      [300, 162, 12],
      [188, 262, 13],
      [28, 268, 10],
      [-112, 188, 7],
      [-128, 56, 5],
    ],
    zones: [
      { from: 21.9, to: 22.9, surface: 'water', off: 'water' },
      { from: 17.4, to: 21.2, wr: 14 },
    ],
    ramps: [{ at: 14.1, d: 0, w: 10, len: 14, h: 1.6 }],
    pads: [{ at: 18.2, d: -4, w: 4 }],
    coins: [
      { at: 1, d: 0, n: 8 },
      { at: 4.6, d: 4, to: -4, n: 8 },
      { at: 8.1, d: 0, n: 6, h: 1.6 },
      { at: 10.8, d: -4, to: 4, n: 8 },
      { at: 14.4, d: 0, n: 5, h: 2.4 },
      { at: 18, d: 3, n: 12, weave: 1, to: -3 },
      { at: 23.4, d: 0, n: 7 },
      { at: 26.4, d: -4, to: 4, n: 8 },
    ],
    nitros: [
      { at: 7, d: -5 },
      { at: 15.6, d: 0 },
      { at: 25.2, d: 5 },
    ],
    eggs: [{ at: 19.8, d: 8 }],
  },

  // the car stands in the ford, facing the sun: the camera drifts from the mountain and the viaduct round to the elephants
  postcard: {
    at: 22.36,
    d: -3,
    yaw: 0,
    shots: [{ t: 26, from: { car: 1, f: 7.2, r: 1.6, h: 1 }, to: { car: 1, f: 8, r: -2.5, h: 1.4 }, look: 'car', fov: 40 }],
  },

  // before the race: the train on its viaduct, the Needle's Eye, the elephants against the sun
  shots: [
    {
      t: 3.4,
      from: { at: 19.6, d: 16, h: 5.5 },
      to: { at: 19.3, d: 9, h: 4 },
      look: { at: 18.8, d: -34, h: 11 },
      lookTo: { at: 19.95, d: -34, h: 11 },
      fov: 48,
      fovTo: 42,
    },
    {
      t: 3.2,
      from: { at: 5.86, d: 3, h: 3 },
      to: { at: 6.2, d: 0, h: 2.2 },
      look: { at: 6.6, d: -4, h: 9 },
      lookTo: { at: 6.75, d: -6, h: 11 },
      fov: 50,
      fovTo: 58,
    },
    {
      t: 3.4,
      from: { at: 22.05, d: 8, h: 1.3 },
      to: { at: 22.2, d: 4, h: 1.6 },
      look: { at: 22.5, d: -17, h: 3.4 },
      lookTo: { at: 22.56, d: -16, h: 3.4 },
      fov: 42,
      fovTo: 34,
    },
  ],

  variants: {
    // an hour before sunset: everything rim-lit, dust glowing
    golden: {
      dirt: 0.05,
      music: 'nyika',
      ambience: 'nyika',
      atmosphere: {
        zenith: '#3a74b6',
        mid: '#d9bfa4',
        horizon: '#ffcf80',
        ground: '#c08a5a',
        sunGlow: '#ff9a2e',
        sunDir: [-0.75, 0.155, 0.3],
        disc: { size: 9, color: '#ffe09a', intensity: 5.5 },
        sun: { color: '#ffca84', intensity: 3.9 },
        ambient: { sky: '#b9c0d8', ground: '#b8744a', intensity: 1 },
        clouds: { cover: 0.26, scale: 1.2, speed: 0.5, lit: '#ffe0ae', shade: '#c99788', soft: 0.95, streak: 0.8, height: 0.5 },
        fog: { density: 0.00085 },
        exposure: 1,
        grade: { saturation: 1.06, contrast: 1.04 },
      },
    },
    // the light turns copper and everything leaves
    storm: {
      dirt: 0.1,
      music: 'nyika',
      ambience: 'nyika',
      weather: ['sand', 0.5],
      atmosphere: {
        zenith: '#3f3d4c',
        mid: '#8d6c55',
        horizon: '#f0b768',
        ground: '#8a6238',
        sunGlow: '#ffa53c',
        sunDir: [-0.75, 0.2, 0.3],
        disc: { size: 5.5, color: '#ffe6b0', intensity: 2.4 },
        sun: { color: '#ffb466', intensity: 3.8 },
        ambient: { sky: '#8c8a9e', ground: '#8a5230', intensity: 0.9 },
        clouds: { cover: 0.66, scale: 0.8, speed: 2.4, lit: '#e5a468', shade: '#51485a', soft: 1, streak: 0.85, height: 0.45 },
        fog: { density: 0.0019 },
        exposure: 1,
        grade: { contrast: 1.12, saturation: 1.05 },
      },
    },
  },

  async build(ctx) {
    await loadSigns();
    if (ctx.variant === 'storm') wind(ctx, 1);
    const road = ctx.road({
      kerbMin: 1,
      wear: 0.7,
      dust: 1,
      colors: { dirt: ctx.variant === 'storm' ? '#ab6236' : '#bf5c28', grass: '#d9924c', water: '#7d6040' },
    });
    murram(road);
    await ctx.step(0.1);
    const terrain = await land(ctx);
    await ctx.step(0.4);
    banks(ctx);
    boards(ctx);
    railway(ctx, terrain);
    await ctx.step(0.5);
    const grove = new Grove(ctx),
      clearings = [...inselbergs(ctx, terrain, grove), ...canopies(ctx, grove)]; // [x, z, radius]: where the wild leaves room
    for (const place of [plain, kopjes, crests, airstrip, trackside, river, home]) {
      clearings.push(...(await place(ctx, terrain, grove)));
      await ctx.step(0.6);
    }
    await bush(ctx, clearings, grove);
    thriftyMirrors(ctx);
  },
};
