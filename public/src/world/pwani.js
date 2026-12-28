// Pwani, the coast: the first world of the game. The road and the light are here; each place along it has its own file in pwani/.
import { loadSigns } from './props/structures.js';
import { crowdOf } from './props/scenes.js';
import { plantHabitat } from './props/flora.js';
import { groundHeight, groundColor } from './pwani/shore.js';
import { beside, boards } from './pwani/beside.js';
import { startLine } from './pwani/beach.js';
import { causeway, ropeKerb } from './pwani/causeway.js';
import { fort, IN, OUT } from './pwani/fort.js';
import { town, lighthouse } from './pwani/town.js';
import { hill } from './pwani/hill.js';
import { harbour } from './pwani/harbour.js';
import { palmRoad, islandPalms } from './pwani/palmroad.js';
import { boats } from './pwani/boats.js';
import { dolphins } from './pwani/dolphins.js';
import { lanterns } from './pwani/lanterns.js';
import { life } from './pwani/life.js';

/** Control points between which the road looks out over the bay. */
const VIEW = [15.7, 18.62];
/** And between which the beach of the palm road lies open on the left. */
const BEACH = [22.3, 26.3];

export default {
  id: 'pwani',

  // beach road north, causeway over the sea, fort gate, old town, the hill, harbour jump, palm road home
  track: {
    width: 9,
    wall: 3.6,
    surface: 'asphalt',
    off: 'sand',
    bank: 0.35,
    points: [
      [0, 0, 3],
      [0, -150, 3],
      [0, -300, 3],
      [0, -440, 3.4],
      [4, -580, 4.4],
      [14, -720, 5.4],
      [30, -870, 6.4],
      [64, -1030, 7.4],
      [235, -1072, 8.4],
      [395, -1050, 9.4],
      [545, -1010, 10],
      [578, -872, 11],
      [474, -792, 12],
      [496, -678, 13],
      [622, -652, 14],
      [700, -552, 16],
      [838, -520, 20],
      [905, -400, 25],
      [850, -282, 29],
      [706, -240, 28],
      [548, -214, 18],
      [396, -188, 10],
      [318, -74, 7],
      [240, 34, 5],
      [236, 160, 4],
      [112, 232, 3],
      [2, 146, 3],
    ],
    zones: [
      { from: 3.4, to: 7.6, tags: ['bridge'], wl: 10.6, wr: 10.6 },
      { from: 9.6, to: 14.8, surface: 'cobble', off: 'cobble', tags: ['town'], w: 8, wl: 10.4, wr: 10.4 },
      { from: 18.98, to: 19.28, tags: ['gap'] },
      { from: 18.8, to: 19.5, tags: ['bridge'] },
    ],
    ramps: [{ at: 18.82, d: 0, w: 23, len: 22, h: 2.5 }],
    pads: [{ at: 18.55, d: 0, w: 5 }],
    coins: [
      { at: 1.2, d: -3, to: 3, n: 8 },
      { at: 4, d: 0, n: 12, weave: 1, to: 5 },
      { at: 8.2, d: 4, to: -2, n: 8 },
      { at: 11.5, d: 3, to: -3, n: 7 },
      { at: 15.2, d: -4, to: 4, n: 7 },
      { at: 19.9, d: 0, n: 8 },
      { at: 22.4, d: -4, to: 4, n: 8 },
      { at: 25.6, d: 3, n: 5 },
    ],
    nitros: [
      { at: 5.8, d: -5 },
      { at: 14.2, d: 3 },
      { at: 21.2, d: 4 },
    ],
    eggs: [{ at: 6.6, d: 6 }],
  },
  prologue: { at: 2.4 },
  // three-quarter from the front, in the right half of the picture; the sea, the sails and the mountain are behind it
  postcard: {
    at: 5.1,
    d: -5.6,
    yaw: 3.42,
    shots: [
      {
        t: 26,
        from: { at: 5.042, d: -3.7, h: 1.7 },
        to: { at: 5.046, d: -2.5, h: 2.05 },
        look: { at: 5.1, d: -8.5, h: 1.3 },
        lookTo: { at: 5.1, d: -8.2, h: 1.3 },
        fov: 39,
      },
    ],
  },

  shots: [
    // out of the lagoon, over the turtles, and up to the arches
    {
      t: 3.4,
      from: { at: 4.35, d: -74, h: 1.2 },
      to: { at: 4.75, d: -40, h: 5 },
      look: { at: 4.9, d: -20, h: -4 },
      lookTo: { at: 5.6, d: 0, h: 3 },
      fov: 50,
      ease: 'inOutCubic',
    },
    // round the corner of the fort, toward the town
    {
      t: 3.4,
      from: { at: 7.0, d: -52, h: 22 },
      to: { at: 7.55, d: -20, h: 21 },
      look: { at: 7.9, d: 0, h: 3 },
      lookTo: { at: 9, d: 0, h: 3 },
      fov: 52,
      ease: 'inOutCubic',
    },
  ],

  variants: {
    morning: {
      atmosphere: {
        zenith: '#2f7fc4',
        mid: '#8cc8e4',
        horizon: '#fbeed6',
        ground: '#a8b8b0',
        sunGlow: '#ffe2b0',
        sunDir: [0.55, 0.5, 0.55],
        sun: { color: '#fff0d6', intensity: 3.5 },
        ambient: { sky: '#c4e2f7', ground: '#b8a88a', intensity: 1.05 },
        fog: { density: 0.00032 },
        exposure: 0.95,
      },
      weather: null,
    },
    sunset: {
      atmosphere: {
        zenith: '#3a4a86',
        mid: '#d0787a',
        horizon: '#ffbf7a',
        sunGlow: '#ff9a50',
        sunDir: [-0.52, 0.15, -0.84],
        night: 0.45,
        // the sun stands low for the eye, but its light comes from a little higher (dir): flat ground catches it and turns gold, and the shade stays violet
        sun: { color: '#ffa860', intensity: 4.4, dir: [-0.52, 0.33, -0.84] },
        ambient: { sky: '#a08ccc', ground: '#8a6048', intensity: 0.8 },
        fog: { density: 0.0005 },
      },
      lights: 0.7,
    },
  },

  async build(ctx) {
    const signs = loadSigns(),
      { track } = ctx,
      sample = at => Math.round(track.sAt(at) / track.ds);
    ctx.road({ kerbA: '#12B5AE', kerbB: '#FFFDF6', colors: { asphalt: '#a3978a', sand: '#f1e2bb', cobble: '#b9a88f' }, dust: 0.8 });
    await ctx.step(0.1);
    // beside the start straight the beach is short and the water comes close; on the hill the ground falls away at once
    const beach = q => {
      if (q.side < 0 && (q.i > sample(24.9) || q.i < sample(3.4))) return 15;
      if (q.side > 0 && q.i > sample(15.6) && q.i < sample(18.75)) return 11;
      return q.side < 0 && q.i > sample(19.6) ? 22 : 34;
    };
    await ctx.terrain({
      detail: 'sand',
      outer: beach,
      margin: 440,
      near: ctx.quality.tier === 'low' ? 7 : 6,
      // nobody sees the bottom of the open sea, so it is not drawn
      hole: (x, z, y) => y < -2.4,
      height: groundHeight([sample(IN - 0.25), sample(OUT + 0.1)], [sample(15.4), sample(18.75)]),
      color: groundColor(ctx.THREE),
    });
    const evening = ctx.variant === 'sunset';
    await ctx.water({ y: 0, bed: '#f3e4b8', shallow: evening ? '#35b8b4' : '#2fd3c4', deep: evening ? '#34418f' : '#0a6aa6', clarity: 1.9, reef: 1 });
    ctx.hills({
      layers: [
        { dist: 3600, height: 170, color: '#5f8f86', haze: 0.72, seed: 3 },
        { dist: 2500, height: 90, color: '#4f8a72', haze: 0.55, seed: 5 },
      ],
      from: 0.45,
      to: 1.5,
    });
    ctx.mountain({ az: -0.06, dist: 7200, height: 1180, haze: 0.46 });

    // the low walls: whitewashed stone all the way round, except over the water and through the fort
    const wall = {
      chunk: 260,
      step: 5,
      cast: false,
      profile: [
        [0, -0.5],
        [0, 0.62],
        [-0.05, 0.66],
        [-0.05, 0.74],
        [0.45, 0.74],
        [0.45, 0.66],
        [0.4, 0.62],
        [0.4, -0.7],
      ],
      colors: ['#efe5cf', '#fffaf0', '#fffaf0', '#fffaf0', '#fffaf0', '#fffaf0', '#d8ccb0'],
    };
    ctx.ribbon({ side: 1, from: 19.5, to: 3.36, ...wall });
    ctx.ribbon({ side: -1, from: 7.6, to: 18.8, ...wall });
    // along the beach of the palm road it is only a kerb with a rope, and the sea shines between the trunks
    ctx.ribbon({ side: -1, from: 19.5, to: BEACH[0], ...wall });
    ropeKerb(ctx, -1, ...BEACH);
    ctx.ribbon({ side: -1, from: BEACH[1], to: 3.36, ...wall });
    // at the top of the hill the wall on the bay side gives way to a rope
    ctx.ribbon({ side: 1, from: 7.6, to: VIEW[0], ...wall });
    ropeKerb(ctx, 1, ...VIEW);
    ctx.ribbon({ side: 1, from: VIEW[1], to: 18.8, ...wall });

    const R = beside(ctx),
      people = [];
    // painted boards along the wall where people stand: colour close to the eye
    boards(ctx, R, [
      [26.45, 0.98],
      [9.85, 10.3],
      [11.7, 12.4],
      [13.45, 14.2],
      [21.2, 22.2],
    ]);
    boards(ctx, R, [[18.36, 18.76]], 0.6, [-1]);
    people.push(...startLine(ctx, R));
    causeway(ctx, R);
    people.push(...(await fort(ctx, R)), ...(await town(ctx, R)));
    lighthouse(ctx, R);
    people.push(...hill(ctx, R), ...harbour(ctx, R), ...palmRoad(ctx, R));
    islandPalms(ctx, R);
    boats(ctx, R);
    dolphins(ctx);
    lanterns(ctx, R);
    await ctx.step(0.6);
    // no wild plants among the houses, in the fort or on the banks of the jump
    const [yard, last, top, end, jump, bank] = [7.8, 15, 15.6, 18.75, 18.45, 19.6].map(sample);
    const mask = (x, z, q) => {
      if (q.i > yard && q.i < last && q.dist < 60) return 0;
      if (q.i > jump && q.i < bank && q.dist < 60) return 0;
      // the slope under the lookout stays open; the palms begin down by the cove
      return q.side > 0 && q.i > top && q.i < end && ctx.world.terrain.heightAt(x, z) > q.y - 13 ? 0 : 1;
    };
    const lean = ctx.quality.tier === 'low' || ctx.quality.tier === 'medium',
      palmRows = [19.7, 24.95].map(sample);
    const trees = (x, z, q) => (q.i > palmRows[0] && q.i < palmRows[1] && q.dist < 40 ? 0 : mask(x, z, q));
    const skip = lean ? ['beachGrass', 'doumPalm', 'frangipani', 'driftwood', 'casuarina', 'shells'] : ['beachGrass', 'frangipani', 'shells'];
    const tune = {
      coconutPalm: { cell: 40, seeds: lean ? [0, 3] : [0, 1, 3] },
      casuarina: { cell: 40, seeds: [0], density: 1.6 },
      doumPalm: { seeds: [1] },
      bananaPlant: { cell: 36, seeds: [0], density: lean ? 0.5 : 1 },
      driftwood: { seeds: [0] },
      bougainvillea: { cell: 36, seeds: lean ? [1] : [0, 1, 3], near: 4.4, density: 2.4 },
    };
    // grass grows behind the walls, never on the verge between them
    const outside = q => (q.dist > (q.side > 0 ? track.wr[q.i] : track.wl[q.i]) + 0.6 ? 1 : 0);
    await plantHabitat(ctx, 'pwani', { water: 0, mask: trees, skip, tune, progress: [0.6, 0.85] });
    await plantHabitat(ctx, 'pwani', {
      water: 0,
      only: ['beachGrass'],
      tune: { beachGrass: { seeds: lean ? [0] : [0, 3] } },
      density: lean ? 0.35 : 0.45,
      mask: (x, z, q) => (q.i > yard && q.i < last ? 0 : outside(q)),
      progress: [0.85, 0.9],
    });
    // plants change to their simple shapes a little earlier than the library suggests: this world has a lot of them
    const near = { low: 0.22, medium: 0.36 }[ctx.quality.tier] || 0.6;
    for (const f of ctx.world.fields) f.lods = f.lods.map((l, i) => ({ ...l, to: i < f.lods.length - 1 ? l.to * near : l.to }));
    const detail = { low: { near: 0, mid: 4, reach: 100 }, medium: { near: 3, mid: 7, reach: 150 } }[ctx.quality.tier] || {
      near: 5,
      mid: 11,
      reach: 200,
    };
    const fewer = { low: 0.42, medium: 0.55, high: 0.75 }[ctx.quality.tier];
    const crowd = crowdOf(ctx, fewer ? people.filter((p, i) => (i * 0.618) % 1 < fewer) : people, detail);
    // on the weakest machines people throw no shadows
    if (ctx.quality.tier === 'low') crowd.meshes[6].castShadow = false;
    await life(ctx, R, crowd);
    await signs;
  },
};
