// Plants and ground dressing for all seven worlds. Every maker takes (seed or rng, options) and returns { name, lods: [{ geometry, to, material }], height, radius, trunk, material }.
import * as trees from './flora_trees.js';
import * as palms from './flora_palms.js';
import * as rocks from './flora_rocks.js';
import * as low from './flora_low.js';
import { InstancedField } from '../kit.js';
import { plant } from '../../track/build.js';
import { cameraOnly } from '../../render/stage.js';
import { quality } from '../../core/quality.js';
import { rng, TAU } from '../../core/math.js';
export { floraMaterial } from './flora_core.js';
export * from './flora_trees.js';
export * from './flora_palms.js';
export * from './flora_rocks.js';
export * from './flora_low.js';
const {
    acacia,
    baobab,
    feverTree,
    jacaranda,
    nandiFlame,
    whistlingThorn,
    euphorbia,
    deadTree,
    scorchedAcacia,
    charredStump,
    casuarina,
    bougainvillea,
    frangipani,
  } = trees,
  { coconutPalm, cityPalm, doumPalm, bananaPlant } = palms;
const {
  graniteBoulder,
  kopje,
  termiteMound,
  lakeRock,
  sulphurRock,
  emberRock,
  snowyBoulder,
  iceShards,
  crystalCluster,
  scree,
  cairn,
  basaltColumns,
  shells,
  driftwood,
} = rocks;
const {
  dryGrass,
  beachGrass,
  wetGrass,
  tussock,
  reeds,
  papyrus,
  lilyPads,
  sansevieria,
  aloe,
  planter,
  petals,
  giantGroundsel,
  giantLobelia,
  starFlowers,
  lightReeds,
} = low;
/** name -> maker */
export const FLORA = {
  acacia,
  baobab,
  feverTree,
  jacaranda,
  nandiFlame,
  whistlingThorn,
  euphorbia,
  deadTree,
  scorchedAcacia,
  charredStump,
  casuarina,
  bougainvillea,
  frangipani,
  coconutPalm,
  cityPalm,
  doumPalm,
  bananaPlant,
  graniteBoulder,
  kopje,
  termiteMound,
  lakeRock,
  sulphurRock,
  emberRock,
  snowyBoulder,
  iceShards,
  crystalCluster,
  scree,
  cairn,
  basaltColumns,
  shells,
  driftwood,
  dryGrass,
  beachGrass,
  wetGrass,
  tussock,
  reeds,
  papyrus,
  lilyPads,
  sansevieria,
  aloe,
  planter,
  petals,
  giantGroundsel,
  giantLobelia,
  starFlowers,
  lightReeds,
};

// ---- habitats -------------------------------------------------------------------------------------------------------------
/** One line of a planting list. density: plants per 100 m of road, both sides together. near, far: metres past the wall. bias: above 1 crowds them toward the road. gap: least spacing.
 *  cluster { size, keep }: metres across a clump, share of the land that has any. colors: gentle tints dealt out per plant.
 *  on: 'land' | 'shore' (land and shallows) | 'water' (wades down to `depth` metres) | 'afloat' | 'edge' (faces the road, right beside it) | 'verge' (soft things on the shoulder itself, between road and wall, where the ground is one of `over`). The last two never on bridges or in tunnels. */
const grow = (name, density, near, far, o = {}) => {
  const { opts, seeds = [0, 1, 2, 3], ...rest } = o;
  return {
    name,
    make: opts ? seed => FLORA[name](seed, opts) : FLORA[name],
    seeds,
    density,
    near,
    far,
    bias: 1.5,
    scale: [0.85, 1.2],
    slopeMax: 0.3,
    cluster: null,
    gap: 0,
    sink: 0.08,
    lean: 0,
    colors: null,
    on: 'land',
    cast: true,
    mirror: rest.cast ?? true,
    cell: 70,
    ...rest,
  };
};
const c = (size, keep) => ({ size, keep }),
  LEAF = ['#ffffff', '#f4ecd2', '#e4efcf', '#fff3c8', '#dfe6c8'],
  STRAW = ['#ffffff', '#ffe7bd', '#f3d8a4', '#ffd9a0', '#e9e0b6'],
  STONE = ['#ffffff', '#efe6de', '#dcd8d4', '#fff1e2'];
/** What grows where. plantHabitat() plants a whole list; or feed one entry to plant(track, terrain, { ...entry, count: entry.density * track.length / 100, seed }) and hand the spots to dress(entry, spots). */
export const HABITATS = {
  pwani: [
    grow('coconutPalm', 9, 1.6, 80, { bias: 2, cluster: c(24, 0.64), gap: 3.6, lean: 0.06, sink: 0.15, scale: [0.9, 1.4], colors: LEAF }),
    grow('casuarina', 2.6, 14, 150, { seeds: [0, 2], bias: 1.2, cluster: c(34, 0.5), gap: 5, scale: [0.8, 1.3], colors: LEAF }),
    grow('doumPalm', 1.4, 6, 90, { seeds: [0, 1], cluster: c(30, 0.4), gap: 6, scale: [0.9, 1.35] }),
    grow('bananaPlant', 3, 2.4, 40, { seeds: [0, 2], cluster: c(13, 0.4), gap: 1.8, scale: [1, 1.5], colors: LEAF }),
    grow('bougainvillea', 3.2, 1.6, 26, { cluster: c(17, 0.5), gap: 3.4, slopeMax: 0.4, scale: [0.95, 1.5] }),
    grow('frangipani', 1.3, 2.6, 34, { seeds: [0, 1], gap: 5, scale: [0.95, 1.5] }),
    grow('beachGrass', 190, 0.6, 50, {
      cast: false,
      seeds: [0, 1, 3],
      cluster: c(9, 0.55),
      scale: [0.9, 1.8],
      slopeMax: 0.45,
      sink: 0.03,
      cell: 22,
      colors: STRAW,
    }),
    grow('driftwood', 1.1, 3, 44, { seeds: [0, 2], scale: [0.7, 1.4], sink: 0.05, gap: 8 }),
    grow('shells', 12, 0.4, 14, { cast: false, seeds: [0, 1], scale: [0.8, 1.4], sink: 0, cell: 24 }),
    grow('beachGrass', 26, 0, 0, {
      on: 'verge',
      over: ['sand'],
      cast: false,
      seeds: [0, 2],
      scale: [0.4, 0.8],
      cluster: c(7, 0.5),
      cell: 30,
      colors: STRAW,
    }),
    grow('shells', 9, 0, 0, { on: 'verge', over: ['sand'], cast: false, seeds: [0], scale: [0.7, 1], sink: 0, cell: 30 }),
  ],
  nyika: [
    grow('acacia', 4.6, 5, 320, { bias: 1.75, gap: 13, scale: [0.9, 1.65], sink: 0.15, colors: LEAF }),
    grow('baobab', 0.9, 9, 240, { bias: 1.5, gap: 34, scale: [1, 1.6], sink: 0.25 }),
    grow('whistlingThorn', 5, 2.6, 80, { seeds: [0, 2], cluster: c(28, 0.5), gap: 2.6, scale: [0.85, 1.45], colors: LEAF }),
    grow('euphorbia', 1.1, 5, 120, { seeds: [0, 2], gap: 9, sink: 0.12, scale: [0.9, 1.5] }),
    grow('deadTree', 0.8, 6, 130, { seeds: [0, 1], gap: 12, scale: [0.9, 1.5] }),
    grow('termiteMound', 1.4, 2.6, 90, { seeds: [0, 1], gap: 9, scale: [0.6, 1.45] }),
    grow('kopje', 0.6, 15, 260, { seeds: [0, 1, 2], bias: 1.3, gap: 45, scale: [1.1, 2.6], sink: 0.5, slopeMax: 0.5 }),
    grow('graniteBoulder', 2.6, 2.4, 90, {
      seeds: [0, 2],
      cluster: c(24, 0.4),
      gap: 2.4,
      scale: [0.7, 2.2],
      sink: 0.2,
      slopeMax: 0.6,
      colors: STONE,
    }),
    grow('dryGrass', 1050, 0.3, 86, {
      seeds: [0, 1, 2],
      opts: { spread: 1.6 },
      cast: false,
      bias: 1.7,
      cluster: c(23, 0.84),
      scale: [0.85, 1.5],
      slopeMax: 0.5,
      sink: 0.03,
      cell: 16,
      colors: STRAW,
    }),
    grow('sansevieria', 2, 1.6, 40, { seeds: [0, 2], cluster: c(12, 0.3), gap: 1, cell: 40, scale: [1, 1.5] }),
    grow('aloe', 1.3, 1.6, 40, { seeds: [0, 3], cluster: c(20, 0.34), gap: 3, scale: [1, 1.5] }),
    grow('dryGrass', 120, 0, 0, {
      on: 'verge',
      over: ['grass', 'dirt', 'sand'],
      cast: false,
      seeds: [0, 3],
      scale: [0.45, 0.95],
      cluster: c(9, 0.66),
      sink: 0.02,
      cell: 24,
      colors: STRAW,
    }),
  ],
  jiji: [
    grow('jacaranda', 3.6, 2.4, 42, { seeds: [0, 1, 2], gap: 9, scale: [0.9, 1.35], bias: 1.5 }),
    grow('nandiFlame', 0.9, 4, 46, { seeds: [0, 3], gap: 10, scale: [0.9, 1.3], colors: LEAF }),
    grow('cityPalm', 2.4, 1.6, 30, { seeds: [0, 2], gap: 7, scale: [0.95, 1.3] }),
    grow('planter', 2.4, 0.7, 2.6, { seeds: [0, 1], mirror: false, on: 'edge', gap: 6, scale: [1, 1.2], sink: 0 }),
    grow('petals', 26, 0.1, 10, { cast: false, seeds: [0, 1], sink: -0.015, cell: 30, scale: [0.8, 1.6] }),
    grow('bougainvillea', 1.6, 1.8, 26, { seeds: [0, 1], mirror: false, gap: 5, scale: [0.95, 1.4] }),
    grow('frangipani', 0.6, 3, 30, { seeds: [0], mirror: false, gap: 8, scale: [0.95, 1.4] }),
    grow('petals', 16, 0, 0, { on: 'verge', cast: false, seeds: [0], sink: -0.02, cell: 30, scale: [0.45, 0.8], cluster: c(26, 0.5) }),
  ],
  ziwa: [
    grow('feverTree', 5.4, 3.6, 180, { bias: 1.7, cluster: c(38, 0.58), gap: 7, scale: [0.8, 1.3], colors: LEAF }),
    grow('acacia', 0.9, 26, 300, { gap: 16, seeds: [0, 3], scale: [0.9, 1.5], colors: LEAF }),
    grow('papyrus', 11, 1.4, 55, {
      seeds: [0, 2],
      cast: false,
      mirror: true,
      on: 'water',
      depth: 1.2,
      cluster: c(16, 0.42),
      gap: 1.7,
      scale: [0.95, 1.6],
      sink: 0.1,
      colors: LEAF,
    }),
    grow('reeds', 13, 0.9, 44, {
      seeds: [0, 3],
      cast: false,
      mirror: true,
      on: 'water',
      depth: 0.8,
      cluster: c(10, 0.45),
      gap: 1,
      scale: [0.9, 1.5],
      sink: 0.1,
    }),
    grow('wetGrass', 420, 0.5, 56, {
      cast: false,
      seeds: [0, 1],
      opts: { spread: 1.2 },
      cluster: c(15, 0.62),
      slopeMax: 0.5,
      sink: 0.04,
      cell: 18,
      scale: [0.85, 1.35],
      colors: LEAF,
    }),
    grow('wetGrass', 26, 1.2, 50, { cast: false, seeds: [3], cluster: c(20, 0.4), scale: [0.9, 1.4], sink: 0.04, cell: 30, colors: LEAF }),
    grow('lilyPads', 10, 1, 48, {
      cast: false,
      seeds: [0, 2, 3],
      on: 'afloat',
      depth: 2.2,
      cluster: c(18, 0.42),
      gap: 2.8,
      sink: -0.02,
      scale: [0.9, 1.7],
    }),
    grow('lakeRock', 3.6, 1.4, 80, {
      seeds: [0, 2],
      on: 'shore',
      depth: 0.7,
      cluster: c(22, 0.42),
      gap: 1.8,
      scale: [0.6, 1.9],
      sink: 0.14,
      colors: STONE,
    }),
    grow('wetGrass', 80, 0, 0, {
      on: 'verge',
      over: ['grass', 'dirt'],
      cast: false,
      seeds: [2],
      scale: [0.4, 0.8],
      cluster: c(9, 0.6),
      sink: 0.02,
      cell: 26,
      colors: LEAF,
    }),
  ],
  moto: [
    grow('basaltColumns', 6, 1.8, 130, { bias: 2, gap: 5.5, cluster: c(40, 0.5), scale: [1, 2.3], sink: 0.7, slopeMax: 0.26 }),
    grow('scorchedAcacia', 2.8, 3, 120, { seeds: [0, 1, 2], gap: 9, scale: [0.9, 1.45] }),
    grow('charredStump', 1.8, 1.4, 60, { seeds: [0, 2], gap: 4, scale: [0.9, 1.5] }),
    grow('aloe', 5, 1.2, 44, { seeds: [0, 3], cluster: c(13, 0.42), gap: 1.6, scale: [0.95, 1.6] }),
    grow('euphorbia', 0.9, 5, 100, { seeds: [0], gap: 12, scale: [0.9, 1.45] }),
    grow('emberRock', 5, 1.2, 70, { seeds: [0, 1, 2], cluster: c(20, 0.5), gap: 2, scale: [0.7, 2.2], sink: 0.16, slopeMax: 0.3 }),
    grow('sulphurRock', 3, 1.4, 60, { seeds: [0, 1], cluster: c(16, 0.36), gap: 1.8, scale: [0.7, 1.9], sink: 0.14, slopeMax: 0.3 }),
    grow('dryGrass', 190, 0.6, 44, {
      seeds: [0, 3],
      opts: { tone: 'ember', spread: 1.2 },
      cast: false,
      cluster: c(13, 0.48),
      slopeMax: 0.4,
      sink: 0.03,
      cell: 22,
    }),
    grow('dryGrass', 30, 0, 0, {
      on: 'verge',
      over: ['gravel', 'dirt', 'asphalt'],
      opts: { tone: 'ember' },
      cast: false,
      seeds: [0],
      scale: [0.45, 0.9],
      cluster: c(9, 0.45),
      sink: 0.02,
      cell: 30,
    }),
  ],
  kilele: [
    grow('giantGroundsel', 13, 1.4, 130, { bias: 2.1, cluster: c(32, 0.64), gap: 4, scale: [1, 1.9], sink: 0.2, slopeMax: 0.45, colors: LEAF }),
    grow('giantLobelia', 9, 1, 64, { seeds: [0, 1, 2], bias: 1.8, cluster: c(20, 0.55), gap: 1.6, scale: [0.8, 1.5], slopeMax: 0.45, colors: LEAF }),
    grow('tussock', 165, 0.4, 64, {
      seeds: [0, 1, 2],
      cluster: c(12, 0.7),
      gap: 0.7,
      scale: [0.75, 1.6],
      slopeMax: 0.55,
      sink: 0.04,
      cell: 24,
      colors: STRAW,
    }),
    grow('snowyBoulder', 3.6, 1.6, 120, { seeds: [0, 1, 2], cluster: c(26, 0.55), gap: 2.4, scale: [0.7, 2.4], sink: 0.22, slopeMax: 0.8 }),
    grow('scree', 6, 1, 46, { seeds: [0, 1], cluster: c(16, 0.5), gap: 1.2, slopeMax: 0.9, sink: 0.05, cell: 40 }),
    grow('iceShards', 1.6, 1.8, 50, { seeds: [0, 1], cluster: c(14, 0.3), gap: 2, sink: 0.14, slopeMax: 0.7, scale: [0.8, 1.8] }),
    grow('cairn', 0.45, 1.6, 9, { seeds: [0, 1], on: 'edge', gap: 30, scale: [1, 1.4] }),
    grow('tussock', 24, 0, 0, {
      on: 'verge',
      over: ['snow', 'grass', 'gravel'],
      cast: false,
      seeds: [2],
      scale: [0.35, 0.65],
      cluster: c(9, 0.5),
      sink: 0.05,
      cell: 30,
      colors: STRAW,
    }),
  ],
  nyota: [
    grow('starFlowers', 170, 0.5, 44, { cast: false, cluster: c(8, 0.55), scale: [0.7, 1.5], sink: 0.02, cell: 26, slopeMax: 0.6 }),
    grow('lightReeds', 24, 1.4, 50, { cast: false, cluster: c(11, 0.45), scale: [0.7, 1.4], cell: 34, slopeMax: 0.6 }),
    grow('crystalCluster', 3, 3, 70, { gap: 3, scale: [0.6, 1.7], sink: 0.12, slopeMax: 0.8 }),
  ],
};
/** Turn planted spots [{ x, y, z, ry, s, color }] into one InstancedField per seed: scene.add(f.group) once, f.update(cameras) every frame.
 *  Entries with cast: false (grass, petals, pads) throw no shadow and, unless mirror: true, are left out of the mirrors. */
export function dress(entry, spots, { cell = entry.cell, ...more } = {}) {
  const n = entry.seeds.length;
  return entry.seeds
    .map((seed, k) => {
      const items = spots.filter((_, i) => i % n === k);
      if (!items.length) return null;
      const f = new InstancedField({ lods: entry.make(seed).lods, items, cell, cast: entry.cast, name: entry.name + seed, ...more });
      if (!(entry.mirror ?? entry.cast)) cameraOnly(f.group);
      return f;
    })
    .filter(Boolean);
}
const noEdge = ['bridge', 'float', 'gap', 'tunnel'];
/** Spots on the shoulder itself, lying with its banking: thin beside the road, thick at the wall. over: surfaces they may stand on (all if left out). Same result as plant(). */
export function verge(
  track,
  { count, seed = 1, from, to, side = 0, over, inner = 0.5, outer = 0.15, bias = 0.6, scale = [0.5, 1], cluster, sink = 0.02, colors, mask } = {},
) {
  const r = rng(seed),
    out = [],
    a = from === undefined ? 0 : track.sAt(from),
    L = from === undefined ? track.length : (((track.sAt(to) - a) % track.length) + track.length) % track.length || track.length,
    want = Math.round(count * Math.min(1.3, quality.foliage)),
    k = cluster,
    f = track.constructor.frame();
  for (let t = 0; t < want * 6 && out.length < want; t++) {
    const s = track.wrap(a + r() * L),
      i = Math.floor(s / track.ds) % track.n;
    if (noEdge.some(q => track.tagged(q, i))) continue;
    const sd = side || r.sign(),
      h = track.hw[i] + inner,
      w = (sd > 0 ? track.wr[i] : track.wl[i]) - outer;
    if (w - h < 0.3) continue;
    const d = sd * (h + (w - h) * Math.pow(r(), bias));
    if (over && !over.includes(track.surfaceAt(s, d))) continue;
    track.at(s, f);
    const x = f.p.x + f.r.x * d,
      z = f.p.z + f.r.z * d;
    if (
      k &&
      Math.sin(x / k.size + 1.7 * Math.sin((z / k.size) * 0.7)) * Math.sin(z / k.size + 1.3 * Math.sin((x / k.size) * 0.8)) * 0.5 + 0.5 < 1 - k.keep
    )
      continue;
    if (mask && r() > mask(x, z, { i, side: sd, dist: Math.abs(d), y: f.p.y })) continue;
    const ry = r() * TAU,
      C = Math.cos(ry),
      S = Math.sin(ry),
      ux = f.u.x * C - f.u.z * S,
      uz = f.u.x * S + f.u.z * C,
      it = {
        x: x - f.u.x * sink,
        y: f.p.y + f.r.y * d - f.u.y * sink,
        z: z - f.u.z * sink,
        ry,
        rx: Math.atan2(uz, f.u.y),
        rz: -Math.asin(ux),
        s: r.range(...scale),
      };
    if (colors) it.color = r.pick(colors);
    out.push(it);
  }
  return out;
}
/** Plant a world in one go, on its real road and ground: await plantHabitat(ctx, 'nyika', { water: 0 }). ctx is what a world's build() receives.
 *  only, skip: names. density: multiplies every count. water: height of the lake or sea, if there is one. from, to: part of the lap. mask(x, z, q) -> 0..1: where. tune: { acacia: { near: 20, density: 5 } } changes single entries.
 *  progress: [a, b] for the loading bar. Resolves with { name: spots[] }. */
export async function plantHabitat(
  ctx,
  id = ctx.world.id,
  { only, skip = [], density = 1, water, seed = 1, mask, from, to, tune = {}, progress = [0.4, 0.85] } = {},
) {
  const { track } = ctx,
    land = ctx.world.terrain,
    L = from === undefined ? track.length : (((track.sAt(to) - track.sAt(from)) % track.length) + track.length) % track.length || track.length,
    out = {},
    list = HABITATS[id].filter(e => (!only || only.includes(e.name)) && !skip.includes(e.name));
  for (const [i, e0] of list.entries()) {
    const e = { ...e0, ...tune[e0.name] },
      wet = e.on === 'water' || e.on === 'afloat',
      o = { ...e, count: (e.density * density * L) / 100, seed: seed * 101 + i, from, to };
    if (wet && water === undefined) continue;
    if (e.on === 'edge') o.face = true;
    if (e.on === 'afloat') o.flat = water;
    if (wet) o.slopeMax = 1;
    else if (water !== undefined) o.minY = water + (e.on === 'shore' ? -e.depth : 0.12);
    o.mask = (x, z, q) => {
      if (wet) {
        const d = water - land.heightAt(x, z);
        if (d < 0.06 || d > e.depth) return 0;
      }
      if (e.on === 'edge' && noEdge.some(t => track.tagged(t, q.i))) return 0;
      return mask ? mask(x, z, q) : 1;
    };
    const spots = e.on === 'verge' ? verge(track, { ...o, mask }) : plant(track, land, o);
    for (const f of dress(e, spots)) {
      ctx.add(f.group);
      ctx.world.fields.push(f);
    }
    out[e.name] = [...(out[e.name] || []), ...spots];
    if (ctx.step) await ctx.step(progress[0] + ((progress[1] - progress[0]) * (i + 1)) / list.length);
  }
  return out;
}
