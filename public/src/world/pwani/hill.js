// The hill: the town falls away, red earth and baobabs, and at the top the whole bay lies open on the right with the causeway across it.
import * as B from '../props/structures.js';
import { prop } from '../props/signs.js';
import { baobab, cairn } from '../props/flora.js';
import { matatu, tukTuk, bus } from '../props/vehicles.js';
import { live } from '../props/scenes.js';
import { rng } from '../../core/math.js';
import { ropePosts } from './causeway.js';

/** Baobabs, each placed by hand: [control point, side, metres past the wall, size, kind]. */
const BAOBABS = [
  [15.25, 1, 9, 1.25, 0],
  [15.7, -1, 8, 1.5, 1],
  [16.15, -1, 20, 1.3, 2],
  [16.4, -1, 7, 1.15, 0],
  [17.15, -1, 13, 1.7, 1],
  [17.6, -1, 26, 1.4, 2],
  [17.85, -1, 8, 1.35, 0],
  [18.3, -1, 12, 1.2, 2],
  [20.2, -1, 13, 1.3, 1],
];

/** A stone bench with a painted back. */
function bench(k) {
  k.paint('#efe5cf', { gloss: -1 }).block(2.4, 0.46, 0.62, { b: 0.06, y: -0.02 });
  k.paint('#12B5AE', { gloss: -0.2 }).block(2.4, 0.5, 0.16, { b: 0.05, y: 0.46, z: -0.24 });
}

export function hill(ctx, R) {
  const spots = BAOBABS.map(([at, side, past, s, kind]) => {
    const p = R.edge(ctx.track.sAt(at), side, past);
    return { x: p.x, y: R.land(p.x, p.z, p.y) - 0.4, z: p.z, ry: at * 7, s, kind };
  });
  for (const kind of [0, 1, 2, 3])
    ctx.field(
      baobab(kind),
      spots.filter(s => s.kind === kind),
      { cell: 24, reach: { low: 0.4, medium: 0.6 }[ctx.quality.tier] || 1 },
    );
  // the lookout at the top: a matatu that stopped for the view, a bench, a crowd along the wall
  const top = live(ctx, new B.Batch({ name: 'lookout' })),
    put = (p, at, side, past, turn = 0, extra) => {
      const e = R.edge(ctx.track.sAt(at), side, past),
        m = R.across(ctx.track.sAt(at));
      return top.add(p, { x: e.x, y: R.land(e.x, e.z, e.y), z: e.z, ry: m.ry + turn, ...extra });
    };
  put(matatu('kasi'), 17.3, -1, 5.4, -0.25);
  put(bus('mbali', { seed: 2 }), 16.75, -1, 4.6, 0.1, { color: '#e8e6df' });
  put(tukTuk({ seed: 1 }), 17.45, -1, 4.2, 0.5, { color: '#ffb21a' });
  const seat = prop([[bench, 160]]);
  put(seat, 17, -1, 1.7, Math.PI / 2);
  put(seat, 17.05, 1, 1.9, Math.PI / 2);
  put(seat, 17.5, 1, 1.9, Math.PI / 2);
  for (const at of [15.4, 16.05, 16.9, 17.7]) put(B.flagPole({ print: at > 16.5 ? 'flag:rally' : 'flag:teal' }), at, 1, 0.9);
  ropePosts(ctx, R, top, [1], 15.7, 18.62);
  ropePosts(ctx, R, top, [-1], 22.3, 26.3);
  coveVillage(ctx, R);
  return [
    ...R.people(16.9, 17.12, 1, { rows: 1, gap: 1.6, past: 0.8, seed: 51 }),
    ...R.people(16.6, 17.5, -1, { rows: 2, gap: 1.7, past: 1, seed: 52, fill: 0.6 }),
  ];
}

/** White houses stepping down the slope to the cove: seen across the bend all the way up the hill, and from the air before the race. */
function coveVillage(ctx, R) {
  const village = live(ctx, new B.Batch({ name: 'cove village', cast: ctx.quality.tier !== 'low' })),
    r = rng(23);
  const homes = [31, 34, 36, 39].map(seed => B.house({ seed, flowers: seed % 2 === 0 }));
  for (const [from, to, out] of [
    [17.3, 18.35, 24],
    [17.42, 18.3, 38],
  ]) {
    const [s0, s1] = R.span(from, to);
    for (let s = s0, i = 0; s < s1; s += r.range(13, 21), i++) {
      const a = R.stand(s, 1, 5, out + r.range(-2, 2)),
        away = a.ry + Math.PI;
      // the front stands on the slope, the back is dug into it
      const y = R.land(a.x + Math.sin(away) * 1.5, a.z + Math.cos(away) * 1.5, a.y);
      if (y > 0.8) village.add(homes[i % 4], { x: a.x, y, z: a.z, ry: away + r.range(-0.2, 0.2) });
    }
  }
}
