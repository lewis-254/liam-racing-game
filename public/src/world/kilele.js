// Kilele, the summit. The start line is the top of the mountain: every lap goes down and climbs back.
// Few things, each one strange. The places are in kilele/, one file each; the light is in kilele/light.js.
import { ground, horizon } from './kilele/ground.js';
import { crown } from './kilele/teeth.js';
import { verges } from './kilele/verges.js';
import { tunnel } from './kilele/tunnel.js';
import { tarn, onTheIce } from './kilele/tarn.js';
import { top } from './kilele/top.js';
import { ridge } from './kilele/ridge.js';
import { descent } from './kilele/descent.js';
import { organ } from './kilele/organ.js';
import { climb } from './kilele/climb.js';
import { trail } from './kilele/trail.js';
import { camps } from './kilele/camp.js';
import { garden } from './kilele/garden.js';
import { life } from './kilele/life.js';
import { loadSigns } from './props/structures.js';
import { variants } from './kilele/light.js';

export default {
  id: 'kilele',
  track: {
    width: 8.2,
    wall: 3.4,
    surface: 'snow',
    off: 'snow',
    bank: 0.34,
    // plateau, ridge with nothing on either side, hairpins, ice tunnel, frozen tarn, groundsel hairpins, final climb
    points: [
      [0, 0, 160],
      [0, -130, 160],
      [0, -272, 157],
      [58, -404, 151],
      [192, -474, 142],
      [342, -470, 131],
      [440, -378, 120],
      [378, -270, 110],
      [240, -262, 100],
      [190, -148, 90],
      [302, -70, 80],
      [452, -82, 71],
      [592, -58, 63],
      [684, 52, 55],
      [640, 192, 49],
      [500, 250, 47],
      [358, 250, 47],
      [228, 304, 49],
      [222, 434, 57],
      [100, 502, 68],
      [-30, 440, 80],
      [-26, 308, 93],
      [-134, 238, 105],
      [-208, 128, 119],
      [-124, 38, 134],
      [-8, 104, 148],
    ],
    zones: [
      { from: 0.8, to: 2.8, tags: ['edgeL', 'edgeR', 'ridge'], wl: 10.4, wr: 10.4 },
      { from: 3.6, to: 11, surface: 'asphalt', off: 'snow' },
      { from: 11.3, to: 14, surface: 'ice', off: 'snow', tags: ['tunnel'], w: 8, wl: 9.6, wr: 9.6 },
      { from: 14.4, to: 16.9, surface: 'ice', off: 'snow', w: 11, wl: 17, wr: 17, tags: ['tarn'] },
    ],
    ramps: [{ at: 10.4, d: 0, w: 7, len: 12, h: 1.4 }],
    pads: [{ at: 14.7, d: 0, w: 4 }],
    coins: [
      { at: 1, d: 0, n: 8 },
      { at: 4.2, d: -4, to: 4, n: 8 },
      { at: 7.2, d: 3, n: 6 },
      { at: 9.4, d: -3, to: 3, n: 6 },
      { at: 11.8, d: 0, n: 12, weave: 1, to: 4 },
      { at: 15, d: -6, to: 6, n: 10 },
      { at: 19.2, d: 3, to: -3, n: 7 },
      { at: 22, d: 0, n: 7 },
    ],
    nitros: [
      { at: 5.6, d: -4 },
      { at: 13.6, d: 3 },
      { at: 20.8, d: 4 },
    ],
    eggs: [{ at: 16.2, d: 8 }],
  },
  // the fires that keep the egg warm; the game lights them, each has a camp round it
  fires: [
    { at: 6.6, d: 6.5 },
    { at: 14.3, d: -7 },
    { at: 20.6, d: -6.5 },
    { at: 24.3, d: 6.5 },
  ],
  // the snow shelf where the ending is staged: nothing may stand there
  ledge: { at: 1.9, side: 1, past: 4.5, drop: 1.4 },
  // the car parked where the ridge begins, facing you, with the crown and the sea of cloud behind it
  postcard: {
    at: 0.98,
    d: 1.2,
    yaw: 2.62,
    shots: [{ t: 26, from: { at: 0.93, d: 6.4, h: 1.15 }, to: { at: 0.925, d: 2.2, h: 1.7 }, look: { at: 1.2, d: -9, h: 4.4 }, fov: 50 }],
  },
  // the flyover: back along the ridge to the Keeper and the gate, out of the ice on to the tarn, the garden by firelight
  shots: [
    {
      t: 3.4,
      from: { at: 2.55, d: -36, h: 5 },
      to: { at: 2.25, d: -24, h: 11 },
      look: { at: 1.8, d: 4, h: 2 },
      lookTo: { at: 1.3, d: 0, h: 8 },
      fov: 56,
      ease: 'inOutCubic',
    },
    {
      t: 3.2,
      from: { at: 13.55, d: 0, h: 3.4 },
      to: { at: 14.25, d: 2, h: 5.4 },
      look: { at: 14.9, d: 0, h: 2 },
      lookTo: { at: 15.8, d: -6, h: 2 },
      fov: 58,
      ease: 'inOutCubic',
    },
    {
      t: 3.2,
      from: { at: 20.0, d: 7, h: 2 },
      to: { at: 20.3, d: 9, h: 7 },
      look: { at: 20.62, d: -14, h: 2 },
      lookTo: { at: 20.9, d: -10, h: 9 },
      fov: 46,
      ease: 'inOutCubic',
    },
  ],
  variants,

  async build(ctx) {
    ctx.road({ kerbMin: 1, line: null, dash: null, dust: 0.9, colors: { asphalt: '#5a6274', snow: '#c3d0e2', ice: '#2f6c98' } });
    await loadSigns();
    await ctx.step(0.1);
    await ground(ctx);
    horizon(ctx);
    await ctx.step(0.5);
    crown(ctx);
    await ctx.step(0.6);
    verges(ctx);
    tunnel(ctx);
    tarn(ctx);
    top(ctx);
    ridge(ctx);
    descent(ctx);
    organ(ctx);
    climb(ctx);
    trail(ctx);
    camps(ctx);
    onTheIce(ctx);
    await ctx.step(0.6);
    await garden(ctx);
    await life(ctx);
    await ctx.step(1);
  },
};
