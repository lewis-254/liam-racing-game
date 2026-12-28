// The Needle's Eye: two granite stacks with one great slab lodged across them. The road goes through, and the evening sun stands
// in the opening.
import { Block, boulderPlanes } from '../props/flora_rocks.js';
import { Grow, V, toRng, ramp, lin, mix, sat, smooth, skylight, finish, NZ } from '../props/flora_core.js';
import { SkyFlock } from '../props/fauna.js';
import { birdsOf } from './plain.js';

/** Where it stands on the lap: the last thing before the first crest. */
export const EYE = 6.58;

const GRANITE = ramp('#6a4f42', '#a17f69', '#d0ae90'),
  STREAK = lin('#4d3a36');
/** Stones: middle [x, z], half sizes [x, y, z], number of faces, height above the ground or 'on' to rest on what is there. The
 *  slab comes fifth. */
const STONES = [
  [[-22.6, 0.4], [7.4, 5.4, 6.2], 24, 3.4],
  [[-20.4, -0.4], [6.6, 6.6, 5.4], 20, 'on'],
  [[22, -0.3], [6, 7, 5.6], 26, 4.4],
  [[21.4, 0.2], [5.6, 6, 4.8], 18, 'on'],
  [[0, 0], [27, 4.6, 6], 30, 'on'],
  [[-10.5, 0], [5.4, 3.8, 4.2], 18, 'on'],
  [[-16.8, 0.8], [2.6, 2, 2.2], 14, 'on'],
  [[13.6, -0.4], [3.4, 2.1, 2.8], 14, 'on'],
  [[29, 1.6], [4.2, 4, 3.8], 16, 2],
  [[-30.4, -1.6], [3.8, 3, 3.4], 14, 1.2],
  [[17.2, 5.6], [1.5, 1.2, 1.2], 11, 0.5],
  [[-17.6, 6], [1.2, 1, 1.3], 11, 0.4],
  [[18.4, -6.2], [1, 0.9, 1], 11, 0.3],
];
const SLAB = 4;
/** The model stands on its left foot, which is beside the road and not on it. */
const FOOT = -STONES[0][0][0];

/** Each stone in its place. The slab is let down until it bites into both stacks. */
function pileUp() {
  const r = toRng(12),
    pile = [];
  for (const [[x, z], [rx, ry, rz], n, y] of STONES) {
    const flat = pile.length === SLAB || pile.length === 1 || pile.length === 3,
      resting = y === 'on';
    const planes = boulderPlanes(r, { n, rx, ry, rz, rough: 0.1, base: flat ? 0.72 : 0.5, top: flat ? 0.3 : 0 }),
      stone = new Block(planes, V(x + FOOT, resting ? 40 : y, z));
    if (resting) settle(stone, pile);
    pile.push(stone);
  }
  return pile;
}

/** Lower a stone onto the ones below it, half a metre into them, so that no light shows in the joint. */
function settle(stone, pile) {
  const gaps = [];
  for (const under of pile) {
    let gap = 1e9;
    for (let x = under.lo.x; x <= under.hi.x; x += 0.5)
      for (let z = under.lo.z; z <= under.hi.z; z += 0.5) {
        const low = stone.column(under.c.x + x, under.c.z + z),
          top = under.column(under.c.x + x, under.c.z + z);
        if (low && top) gap = Math.min(gap, low[0] - top[1]);
      }
    if (gap < 1e8) gaps.push(gap);
  }
  if (gaps.length) stone.c.y -= Math.min(...gaps) + 0.6;
}

export function needlesEye() {
  const stones = pileUp();
  const paint = q => {
    const tone = Array.from({ length: 64 }, () => q.range(-0.12, 0.12));
    return (p, n, edge, face) => {
      const c = GRANITE(sat(0.44 + tone[face % 64] + n.y * 0.2 + edge * 0.16 + NZ.n3(p.x * 0.5, p.y * 0.6, p.z * 0.5) * 0.24));
      return mix(c, STREAK, sat(NZ.n3(p.x * 0.9, p.y * 0.1, p.z * 0.9) * 1.4 - 0.2) * 0.55);
    };
  };
  const mesh = level => {
    const m = new Grow(),
      look = paint(toRng(31 + level));
    stones.forEach((s, i) => {
      if (level === 2 && i > 9) return;
      if (level === 0) s.into(m, { bevel: i < 6 ? 0.3 : 0.14, paint: look, below: -0.4 });
      else (level === 1 ? s : s.hull(0.95)).soft(m, { paint: look, below: -0.4, round: level === 1 ? 0.6 : 0.45 });
    });
    return m;
  };
  const levels = [mesh(0), mesh(1), mesh(2)];
  skylight(
    levels,
    (c, sky, p) => {
      const k = Math.pow(sat(sky * 1.2), 1.15),
        g = 0.6 + 0.4 * smooth(-0.05, 2.4, p.y);
      return [c[0] * (0.46 + 0.54 * k) * g, c[1] * (0.38 + 0.62 * k) * g, c[2] * (0.46 + 0.54 * k) * g];
    },
    { solid: 3, res: 30 },
  );
  return finish('needlesEye', levels, [150, 420, 2200], { trunk: 0, stones });
}

/** The arch, a candle tree on its back and crows that live in it. Returns the ground it covers. */
export function eye(ctx, grove) {
  const at = ctx.beside(EYE, { h: -1.2 }),
    c = Math.cos(at.ry),
    s = Math.sin(at.ry);
  const spot = (x, y, z = 0) => ({ x: at.x + x * c + z * s, y: at.y + y, z: at.z - x * s + z * c });
  const arch = needlesEye(),
    topAt = (x, z = 0) => Math.max(...arch.stones.map(b => b.column(x + FOOT, z)?.[1] ?? 0)) - 0.4;
  grove.models.set('needlesEye:0', arch);
  grove.add('needlesEye', 0, { ...at, ...spot(-FOOT, 0), s: 1 });
  grove.add('euphorbia', 0, [
    { ...spot(5, topAt(5)), s: 1.3, ry: 1 },
    { ...spot(-23, topAt(-23)), s: 0.8, ry: 2 },
  ]);
  const nest = spot(2, 27);
  birdsOf(
    ctx,
    new SkyFlock({
      kind: 'crow',
      count: ctx.quality.tier === 'low' ? 5 : 9,
      at: [nest.x, nest.y, nest.z],
      r: 24,
      mode: ctx.variant === 'storm' ? 'stream' : undefined,
      seed: 8,
    }),
  );
  return [-29, -22, -15, 15, 22, 29].map(x => {
    const p = spot(x, 0);
    return [p.x, p.z, 7];
  });
}
