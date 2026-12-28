// Moto, fire. A road that goes down into a gorge of basalt and lava, jumps the river, and climbs back out up the orange wall.
// The places are in moto/, one file each; this file is the table of contents.
import { SPRING, UP, controlOf, inRock, landColor, landHeight, warmGround } from './moto/ground.js';
import { fountain, glowCards, lavaFall, lavaRiver, riverGlow, stream } from './moto/lava.js';
import { LAVA_Y, lavaDistance } from './moto/river.js';
import { CONE, cone } from './moto/cone.js';
import { narrows } from './moto/narrows.js';
import { cliffs } from './moto/cliffs.js';
import { walls, boards, posts } from './moto/walls.js';
import { rim } from './moto/rim.js';
import { leap } from './moto/leap.js';
import { floor } from './moto/floor.js';
import { pipes } from './moto/pipes.js';
import { switchbacks } from './moto/switchbacks.js';
import { farLightning } from './moto/weather.js';
import { vents } from './moto/vents.js';
import { life } from './moto/life.js';
import { Air } from './moto/air.js';
import { drawNear } from './moto/reach.js';
import { loadSigns } from './props/structures.js';
import { plantHabitat } from './props/flora.js';

const TALL = ['basaltColumns', 'scorchedAcacia', 'euphorbia', 'deadTree', 'aloe'];

const track = {
  width: 8.5,
  wall: 3.2,
  surface: 'asphalt',
  off: 'gravel',
  bank: 0.4,
  maxBank: 11,
  // rim road, down into the gorge, narrows, lava jump, steam pipes, switchbacks back to the rim
  points: [
    [0, 0, 46],
    [0, -150, 46],
    [2, -302, 43],
    [92, -422, 37],
    [242, -428, 29],
    [330, -318, 21],
    [250, -208, 15],
    [284, -80, 10],
    [412, -34, 8],
    [522, -112, 8],
    [652, -84, 10],
    [800, -62, 13],
    [950, -42, 10],
    [1096, -14, 9],
    [1160, 112, 10],
    [1046, 208, 13],
    [890, 212, 15],
    [742, 222, 17],
    [650, 332, 20],
    [502, 360, 24],
    [420, 480, 28],
    [280, 500, 33],
    [190, 390, 37],
    [268, 272, 41],
    [168, 170, 44],
    [22, 158, 46],
  ],
  zones: [
    { from: 5.6, to: 10, w: 7.8, wl: 9.8, wr: 9.8 },
    { from: 11.36, to: 11.74, tags: ['gap'] },
    { from: 11.1, to: 12, tags: ['bridge'] },
    { from: 16.4, to: 18.6, tags: ['pipes'] },
  ],
  ramps: [
    { at: 11.2, d: 0, w: 23, len: 22, h: 2.7 },
    { at: 0.9, d: -4, w: 6, len: 12, h: 1.4 },
  ],
  pads: [{ at: 10.8, d: 0, w: 5 }],
  vents: [
    { at: 6.6, d: 3 },
    { at: 8.5, d: -3 },
    { at: 14.6, d: 3 },
    { at: 17.4, d: -3 },
  ],
  coins: [
    { at: 0.8, d: 3, n: 8 },
    { at: 3.2, d: -4, to: 4, n: 7 },
    { at: 5.2, d: 3, to: -3, n: 6 },
    { at: 7.6, d: -3, to: 3, n: 7 },
    { at: 11.38, d: 0, n: 5, h: 3 },
    { at: 13.6, d: 4, to: -4, n: 8 },
    { at: 17.2, d: 0, n: 8, weave: 1, to: 4 },
    { at: 21.4, d: 4, n: 7 },
  ],
  nitros: [
    { at: 4.4, d: -4 },
    { at: 13.8, d: 4 },
    { at: 20.4, d: -4 },
  ],
  eggs: [{ at: 18.2, d: 5 }],
};

// The last light of the day under a violet storm: orange along the horizon, dark overhead.
const dusk = {
  zenith: '#1d1b3e',
  mid: '#54406e',
  horizon: '#b0665c',
  ground: '#3a2430',
  sunGlow: '#ff9440',
  sunDir: [-0.7, 0.15, -0.5],
  sun: { color: '#ff9a5c', intensity: 3.4 },
  ambient: { sky: '#7f7ab4', ground: '#8a3a20', intensity: 1 },
  clouds: { cover: 0.6, scale: 1.2, speed: 1, lit: '#ff9478', shade: '#3a2b4e', soft: 0.5, streak: 0.1, height: 0.6 },
  fog: { density: 0.001 },
  exposure: 1.12,
  night: 0.5,
  grade: { contrast: 1.06, saturation: 1.02, vignette: 0.25 },
};

// Night, rain and lightning. The lava does most of the lighting.
const storm = {
  zenith: '#0d0f2a',
  mid: '#322a56',
  horizon: '#b04a38',
  ground: '#1e1620',
  sunGlow: '#c0604a',
  band: [0.13, 0.5],
  sunDir: [0.4, 0.5, -0.5],
  sun: { color: '#bcc6ff', intensity: 2.3 },
  ambient: { sky: '#6470a8', ground: '#8a3418', intensity: 1 },
  clouds: { cover: 0.74, scale: 1.3, speed: 2, lit: '#8a78b4', shade: '#1d1930', soft: 0.45, streak: 0.1, height: 0.6 },
  fog: { density: 0.0013 },
  exposure: 1.2,
  wet: 0.75,
  night: 0.9,
  lensRain: 0.1,
  grade: { contrast: 1.05, saturation: 1.04, vignette: 0.25 },
};

export default {
  id: 'moto',
  track,
  // the car just over the broken bridge, the river of lava and the lava fall behind it
  postcard: {
    at: 12.12,
    d: -6,
    yaw: -0.45,
    shots: [
      {
        t: 28,
        from: { at: 12.094, d: 0.6, h: 2.2 },
        to: { at: 12.09, d: 1.6, h: 2.9 },
        look: { at: 12.27, d: -45, h: 6 },
        lookTo: { at: 12.27, d: -43, h: 6.5 },
        fov: 50,
      },
    ],
  },
  // the flyover: over the burning lake to the volcano, through the narrows, from under the broken bridge up the river to the lava fall
  shots: [
    {
      t: 3.4,
      from: { at: 24, d: 34, h: 28 },
      to: { at: 23.5, d: 92, h: 12 },
      look: { at: 8.9, d: 124, h: 36 },
      lookTo: { at: 8.9, d: 124, h: 46 },
      fov: 52,
      fovTo: 46,
      ease: 'inOutCubic',
    },
    {
      t: 3,
      from: { at: 7.2, d: -3, h: 2.6 },
      to: { at: 7.75, d: -4, h: 8 },
      look: { at: 7.8, d: 7, h: 8 },
      lookTo: { at: 8.25, d: -2, h: 11 },
      fov: 62,
      fovTo: 56,
      ease: 'inOutCubic',
    },
    {
      t: 3.2,
      from: { at: 11.56, d: 88, h: -4 },
      to: { at: 11.56, d: 34, h: 3 },
      look: { at: 12.3, d: -100, h: 12 },
      lookTo: { at: 12.8, d: -180, h: 22 },
      fov: 58,
      fovTo: 48,
      ease: 'inOutCubic',
    },
  ],
  variants: {
    dusk: { lights: 0.6, atmosphere: dusk, weather: ['embers', 0.5] },
    storm: { lights: 1, atmosphere: storm, weather: ['rain', 0.6] },
  },

  async build(ctx) {
    const { tier } = ctx.quality;
    ctx.road({ kerbA: '#FFD23A', kerbB: '#2B2430', colors: { asphalt: ctx.variant === 'storm' ? '#6a6262' : '#66667a', gravel: '#6a4a40' } });
    await ctx.step(0.05);

    // the land
    const control = controlOf(ctx.track);
    const outer = q => {
      const u = control[q.i];
      return q.side > 0 ? (u > 5.5 && u < 10.3 ? 9 : u > 18.8 && u < 24.4 ? 11 : 20) : 7;
    };
    const terrain = await ctx.terrain({
      detail: 'rock',
      near: { low: 8, medium: 7 }[tier] || 5,
      margin: 340,
      outer,
      height: landHeight(ctx.track),
      color: landColor(ctx.track),
    });
    warmGround(terrain);
    await ctx.step(0.4);

    // the fire
    ctx.add(lavaRiver());
    const [fx, fz] = SPRING.from,
      [bx, bz] = SPRING.to;
    ctx.add(
      stream(
        [
          [bx, SPRING.y + 9, bz],
          [(fx + bx) / 2, SPRING.y + 5, (fz + bz) / 2],
          [fx, SPRING.y + 0.6, fz],
        ],
        () => 16,
        0.9,
      ),
    );
    ctx.add(lavaFall({ top: [fx + UP[0] * 2, SPRING.y + 0.8, fz + UP[1] * 2], foot: [fx - UP[0] * 18, LAVA_Y - 1, fz - UP[1] * 18], width: 34 }));
    ctx.add(fountain({ x: fx - UP[0] * 21, y: LAVA_Y, z: fz - UP[1] * 21, height: 16, spread: 24, size: 1.3, n: 70 }));
    const glows = riverGlow(); // every place adds its own lamps to this list

    // the far distance
    ctx.mountain({ az: -0.24, dist: 6200, height: 1750, haze: 0.12, warm: 0.9, y: -60 });
    ctx.hills({
      layers: [
        { dist: 3600, height: 300, color: '#5a3a44', haze: 0.6, seed: 4, rough: 0.8 },
        { dist: 2200, height: 210, color: '#4a2c30', haze: 0.4, seed: 9, rough: 0.7, flat: 0.5 },
      ],
    });

    // the places, in the order you drive them
    const air = new Air(ctx),
      crowds = [];
    walls(ctx);
    boards(ctx);
    posts(ctx);
    await cliffs(ctx, air, glows, terrain);
    vents(ctx, air);
    await cone(ctx, air, glows);
    crowds.push(await rim(ctx, air, glows));
    await narrows(ctx);
    await leap(ctx, air, glows);
    crowds.push(await floor(ctx, air, glows));
    await pipes(ctx, air, glows);
    crowds.push(await switchbacks(ctx, air, glows));
    const free = (x, z, q) => {
      // nothing grows in the power station, beside the bridge or at the edge of the lava
      const u = control[q.i],
        station = q.side < 0 && (u > 24.6 || u < 1.9),
        rock = inRock(u, q.side, q.dist - ctx.track.wl[q.i]),
        bridge = u > 10.8 && u < 12.3 && q.dist < 60,
        columns = u > 5.4 && u < 10.1 && q.dist < 44;
      return station || bridge || columns || rock || lavaDistance(x, z) < 9 || Math.hypot(x - CONE.x, z - CONE.z) < CONE.r ? 0 : 1;
    };
    // tall things keep out of the way of the view over the gorge, and off the inside of bends
    const open = (x, z, q) => {
      const u = control[q.i];
      return (q.side > 0 && q.dist < 95 && (u > 18.6 || u < 5.5)) || q.dist < 24 ? 0 : free(x, z, q);
    };
    await plantHabitat(ctx, 'moto', {
      water: LAVA_Y + 2,
      density: 0.8,
      mask: open,
      only: TALL,
      tune: { basaltColumns: { density: 2 } },
      progress: [0.9, 0.92],
    });
    await plantHabitat(ctx, 'moto', {
      water: LAVA_Y + 2,
      density: tier === 'low' ? 0.5 : 0.9,
      mask: free,
      skip: [...TALL, 'charredStump', ...(tier === 'high' || tier === 'ultra' ? [] : ['sulphurRock']), ...(tier === 'low' ? ['emberRock'] : [])],
      progress: [0.92, 0.95],
    });
    await life(ctx);
    drawNear(ctx, { low: 330, medium: 750 }[tier] || 950);
    ctx.add(glowCards(glows));

    // the horn: every pipe nearby blows off, everyone jumps, and the volcano answers (see cone.js)
    let cheer = 0;
    ctx.on('car:horn', ({ car }) => {
      cheer = 4;
      air.blow(car.pos);
    });
    ctx.update(dt => {
      if (cheer > 0) {
        cheer -= dt;
        for (const c of crowds) c.excitement(cheer > 0 ? 1 : 0.3);
      }
    });
    ctx.audio?.along?.(ctx.track, [
      { at: 11.12, play: 'joint', gain: 0.8 },
      { at: 11.8, play: 'joint', gain: 0.8 },
      { at: 13.5, play: 'fire', side: -1, gain: 0.5 },
      { at: 14, play: 'fire', side: -1, gain: 0.4 },
      { at: 17.15, play: 'under', gain: 0.6 },
      { at: 17.8, play: 'geyser', side: 1, gain: 0.18 },
      { at: 21.1, play: 'cheer', side: 1, gain: 0.22 },
    ]);
    if (ctx.variant === 'storm') farLightning(ctx);
    await loadSigns();
    await ctx.step(0.95);
  },
};
