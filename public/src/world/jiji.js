// Jiji, the city. Night, a wet road, and everything twice: once in the air and once in the reflection.
// This file is the table of contents; each place has its own file in jiji/.
import { loadSigns } from './props/structures.js';
import { ground, walls, beyond } from './jiji/ground.js';
import { BEACON, BEAMS } from './jiji/plan.js';
import { towers, blocks, avenues, traffic } from './jiji/skyline.js';
import { raisedRoad, startGate, rampLights, kangaScreens, terraces, searchlights, beacon } from './jiji/expressway.js';
import { flags, kangaBorder, lanterns } from './jiji/parapet.js';
import { jacarandas } from './jiji/descent.js';
import { metro } from './jiji/metro.js';
import { market } from './jiji/market.js';
import { matatuStage } from './jiji/stage.js';
import { roundabout } from './jiji/roundabout.js';
import { tunnel } from './jiji/tunnel.js';
import { release } from './jiji/release.js';
import { weather } from './jiji/weather.js';
import { notInPuddles } from './jiji/thrift.js';

const RAIN = {
  zenith: '#070a1e',
  mid: '#1b1c44',
  horizon: '#5a3c66',
  ground: '#141328',
  sunGlow: '#8a70ff',
  sunDir: [-0.4, 0.6, 0.5],
  sun: { color: '#9db4ff', intensity: 0.6 },
  ambient: { sky: '#4a4a86', ground: '#2a2038', intensity: 0.85 },
  clouds: { cover: 0.8, lit: '#6a4a72', shade: '#1a1a3a', soft: 0.8 },
  stars: 0,
  milkyway: 0,
  fog: { density: 0.0026 },
  exposure: 1.15,
  wet: 1,
  night: 1,
  fill: 1.35,
};
const NEON = {
  zenith: '#0a0826',
  mid: '#2a1a56',
  horizon: '#7a3f80',
  ground: '#1a1330',
  sunGlow: '#ff70c0',
  sunDir: [0.5, 0.5, 0.4],
  sun: { color: '#b0a0ff', intensity: 0.6 },
  ambient: { sky: '#5a4a96', ground: '#2a2038', intensity: 0.9 },
  clouds: { cover: 0.3, lit: '#8a4a86', shade: '#251a4a', soft: 0.6 },
  stars: 0.35,
  milkyway: 0,
  fog: { density: 0.0021 },
  exposure: 1.15,
  wet: 0.9,
  night: 1,
  fill: 1.35,
};

export default {
  id: 'jiji',
  track: {
    width: 10,
    wall: 1.6,
    surface: 'asphalt',
    off: 'asphalt',
    bank: 0.3,
    // expressway north and west, off-ramp, market street, round tower, underpass, ramp back up
    points: [
      [0, 0, 14],
      [0, -160, 14],
      [0, -320, 14],
      [-10, -482, 15],
      [-104, -622, 16],
      [-262, -682, 16.5],
      [-432, -682, 15],
      [-592, -640, 11],
      [-684, -510, 7],
      [-672, -358, 4.4],
      [-540, -318, 4],
      [-388, -330, 4],
      [-326, -212, 4],
      [-430, -128, 4],
      [-562, -108, 4],
      [-612, 14, 4],
      [-490, 92, 4],
      [-338, 82, 3.6],
      [-256, 192, 1.6],
      [-288, 334, 0],
      [-180, 424, 1],
      [-18, 412, 6],
      [114, 330, 11],
      [108, 168, 14],
    ],
    zones: [
      { from: 21, to: 8, tags: ['bridge'], wl: 11.4, wr: 11.4 },
      { from: 9.2, to: 17, w: 8.6, wl: 11, wr: 11, tags: ['town'] },
      { from: 17.6, to: 20.6, tags: ['tunnel'], w: 9, wl: 10.4, wr: 10.4 },
    ],
    ramps: [{ at: 1.5, d: 4.5, w: 6, len: 12, h: 1.5 }],
    pads: [
      { at: 1.6, d: -5 },
      { at: 21.2, d: 0 },
    ],
    coins: [
      { at: 0.8, d: 5, n: 8 },
      { at: 3.4, d: -5, to: 5, n: 10 },
      { at: 6.6, d: 0, n: 8 },
      { at: 10.6, d: -4, n: 7 },
      { at: 13.2, d: 4, to: -4, n: 7 },
      { at: 16.2, d: 0, n: 6 },
      { at: 18.8, d: 0, n: 10, weave: 1, to: 5 },
      { at: 22.4, d: 4, n: 6 },
    ],
    nitros: [
      { at: 5.4, d: 6 },
      { at: 12.6, d: -4 },
      { at: 20.2, d: 5 },
    ],
    eggs: [{ at: 7.6, d: -6 }],
  },
  // the flyover before the race: up from the wet road to the round tower, past the matatu stage, out between the feathers of light
  shots: [
    {
      t: 3.4,
      from: { at: 1.02, d: -5, h: 2 },
      to: { at: 1.66, d: -1, h: 19 },
      look: { at: 2.9, d: 40, h: 34 },
      lookTo: { at: 2.9, d: 40, h: 56 },
      fov: 58,
      fovTo: 50,
      ease: 'inOutCubic',
    },
    {
      t: 3.2,
      from: { at: 11.42, d: -2, h: 8 },
      to: { at: 11.74, d: 2, h: 3 },
      look: { at: 12, d: -22, h: 5 },
      lookTo: { at: 12.04, d: -20, h: 5 },
      fov: 54,
      fovTo: 46,
      ease: 'inOutCubic',
    },
    {
      t: 3.4,
      from: { at: 20.42, d: 0, h: 2.2 },
      to: { at: 21.22, d: -2, h: 13 },
      look: { world: { x: 340, y: 60, z: 170 } },
      lookTo: { world: { x: 400, y: 95, z: 110 } },
      fov: 60,
      fovTo: 48,
      ease: 'inOutCubic',
    },
  ],
  // the car under the paper lanterns, flags and the round tower behind it: the camera drifts from one shoulder to the other, close to the wet road
  postcard: {
    at: 2.36,
    d: 0.4,
    yaw: 0.5,
    shots: [
      {
        t: 28,
        from: { at: 2.312, d: 1.8, h: 0.7 },
        to: { at: 2.318, d: -2.6, h: 1.2 },
        look: { at: 2.42, d: -1.2, h: 2.1 },
        lookTo: { at: 2.42, d: 0, h: 2.4 },
        fov: 50,
      },
    ],
  },
  variants: {
    rain: { lights: 1, mirror: 0.8, dirt: 0.05, music: 'jiji', ambience: 'jiji', atmosphere: RAIN, weather: ['rain', 0.5] },
    neon: { lights: 1, mirror: 0.8, dirt: 0.02, music: 'jiji', ambience: 'jiji', atmosphere: NEON },
  },

  async build(ctx) {
    notInPuddles(ctx.road({ kerbA: '#FF9A3D', kerbB: '#120E2B', dash: '#ffe9b0', wear: 0.4, dust: 0 }));
    await ctx.step(0.05);
    await ground(ctx);
    walls(ctx);
    beyond(ctx);
    await loadSigns();
    await raisedRoad(ctx);
    kangaBorder(ctx);
    flags(ctx);
    lanterns(ctx);
    startGate(ctx);
    rampLights(ctx);
    kangaScreens(ctx);
    const roofs = await terraces(ctx);
    const trees = await jacarandas(ctx);
    await metro(ctx);
    await market(ctx);
    await matatuStage(ctx);
    await roundabout(ctx);
    await tunnel(ctx);
    release(ctx);
    const footprints = await towers(ctx);
    await blocks(ctx, [...footprints, ...roofs, ...trees]);
    avenues(ctx);
    traffic(ctx);
    searchlights(ctx, BEAMS);
    beacon(ctx, BEACON);
    weather(ctx);
  },
};
