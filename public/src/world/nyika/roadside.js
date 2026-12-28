// What streams past on both sides all lap long: the bank of red earth the grader leaves, stones on it, boards on the bends, grass
// and thorn behind.
import { plantHabitat } from '../props/flora.js';
import { cornerBoard } from '../props/structures.js';
import { railDistance, riverDistance } from './line.js';

/** Bends that need announcing: [from, to, which way the road turns (1 right, -1 left)]. */
const BENDS = [
  [3.7, 5.2, -1],
  [9.6, 11, 1],
  [16.6, 17.5, 1],
  [20.8, 21.7, 1],
  [27.8, 28.5, 1],
  [28.9, 29.6, 1],
];

/** Umbrella trees old enough to reach over the road: at, side, metres past the wall, size, seed. Their shade falls across it in
 *  stripes. */
const CANOPIES = [
  [1.5, -1, 4, 2.3, 0],
  [2.2, 1, 3.4, 2.2, 2],
  [2.95, -1, 4.5, 2.1, 2],
  [8.62, 1, 3.4, 2.4, 0],
  [10.95, -1, 4, 2.2, 2],
  [11.5, 1, 3.4, 2.3, 2],
  [12.86, -1, 3.4, 2.5, 0],
  [15.05, 1, 3.6, 2.3, 2],
  [16.75, 1, 9, 2.4, 0],
  [18.05, 1, 3.6, 2.3, 0],
  [20.45, 1, 3.6, 2.4, 2],
  [23.5, -1, 3.6, 2.3, 0],
  [23.95, 1, 3.4, 2.2, 2],
  // the avenue that leads out of the village
  [26.62, -1, 3.2, 2.4, 0],
  [26.8, 1, 3.4, 2.3, 2],
  [27, -1, 3.4, 2.2, 2],
  [27.18, 1, 3.2, 2.4, 0],
  [27.38, -1, 3.4, 2.5, 0],
  [27.62, -1, 3.6, 2.2, 2],
  [27.9, -1, 4, 2.3, 0],
  [29.2, -1, 4, 2.2, 0],
];

export function canopies(ctx, grove) {
  return CANOPIES.map(([at, side, past, s, seed]) => {
    const p = ctx.beside(at, { side, past, h: -0.35 });
    grove.add('acacia', seed, { ...p, s, ry: at * 7 });
    return [p.x, p.z, 6];
  });
}

/** Worn murram: long pale streaks where the wheels run and fine gravel, instead of the library's broad flat pebbles, which read
 *  as puddles at this low sun. */
export function murram(road) {
  const pebbles = 'float ped=smoothstep(.70,.84,vnoise(w*3.1))*mid;',
    streaks = `float ped=smoothstep(.66,.92,vnoise(w*6.7))*mid*.16;
      float worn=smoothstep(.50,.78,vnoise(vec2(d*.85+nB,sm*.021)))*.62+smoothstep(.55,.85,vnoise(vec2(d*2.3,sm*.045+7.)))*.42;`,
    colour = 'c=mix(c,c*.72+.06,ped*.6);',
    worn = 'c=mix(c,c*.72+.04,ped*.5);c=mix(c,c*1.38+vec3(.035,.018,.0),worn);';
  road.traverse(o => {
    if (!o.isMesh || o.material.userData.murram || !o.material.onBeforeCompile) return;
    const mat = o.material,
      before = mat.onBeforeCompile,
      key = mat.customProgramCacheKey?.bind(mat);
    mat.userData.murram = true;
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(pebbles, streaks).replace(colour, worn);
    };
    mat.customProgramCacheKey = () => 'murram' + (key?.() ?? '');
  });
}

/** How long one piece of bank is, by quality tier (metres). */
const STEP = { low: 8, medium: 5 };

/** What the grader leaves instead of a wall: a rounded bank of red earth, knee high, slumped here and heaped there, with a grassy
 *  back. */
export function banks(ctx) {
  const n = ctx.noise(5),
    C = c => new ctx.THREE.Color(c),
    red = C('#a94a22'),
    dark = C('#6f2c16'),
    pale = C('#cc7a45'),
    straw = C('#c08a48');
  const low = [ctx.track.sAt(8.6), ctx.track.sAt(11.7)],
    lift = (s, side) => (s > low[0] && s < low[1] ? 0.42 : 0.58) + 0.3 * n.fbm(s * 0.045, side * 9) + 0.16 * n.fbm(s * 0.31, side * 4);
  for (const side of [-1, 1])
    ctx.ribbon({
      from: 23,
      to: 21.8,
      side,
      base: 'wall',
      step: STEP[ctx.quality.tier] || 3.4,
      cast: false,
      taper: 8,
      chunk: 520,
      profile: s => {
        const h = Math.max(0.24, lift(s, side)),
          slump = 0.35 * n.fbm(s * 0.12, side * 2);
        return [
          [0.02, -0.35],
          [0.3, h * 0.34],
          [0.75 + slump, h * 0.86],
          [1.25 + slump, h],
          [2.1, h * 0.8],
          [3.8, -0.6],
        ];
      },
      colors: (s, seg, d, h, c) => {
        c.copy([dark, red, pale, straw, straw][seg]).lerp(pale, 0.5 * Math.max(0, n.fbm(s * 0.09, seg + side)));
        c.lerp(dark, 0.15 + 0.5 * Math.max(0, n.fbm(s * 0.4, seg * 3 + side)));
      },
      warp: (v, s, k) => {
        v.y += 0.16 * n.fbm(v.x * 0.7, v.z * 0.7 + k);
      },
    });
}

export function boards(ctx) {
  const spots = dir =>
    BENDS.filter(b => b[2] === dir).flatMap(([a, b]) =>
      Array.from({ length: 7 }, (_, i) => {
        const p = ctx.beside(a + ((b - a) * i) / 6, { side: -dir, past: 0.9, h: 0.35 });
        return { ...p, ry: p.ry + dir * -0.25 };
      }),
    );
  for (const dir of [1, -1]) {
    const list = spots(dir);
    if (list.length) ctx.field(cornerBoard({ dir }), list, { cast: false });
  }
}

const GRASS = { low: 380, medium: 380 };

/** The wild itself. clearings: [x, z, radius] where a place needs its room. */
export async function bush(ctx, clearings, grove) {
  const mask = (x, z) => {
    if (railDistance(x, z) < 11 || riverDistance(x, z) < 26) return 0;
    for (const [cx, cz, r] of clearings) if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return 0;
    return 1;
  };
  grove.gather();
  grove.sow(mask);
  await grove.plant(0.78);
  await plantHabitat(ctx, 'nyika', {
    mask,
    only: ['whistlingThorn', 'deadTree', 'dryGrass', 'sansevieria'],
    tune:
      ctx.quality.tier === 'low'
        ? { dryGrass: { density: GRASS.low, seeds: [0, 1] }, sansevieria: { seeds: [0] } }
        : { dryGrass: { density: GRASS[ctx.quality.tier] || 620 } },
    progress: [0.8, 0.95],
  });
}
