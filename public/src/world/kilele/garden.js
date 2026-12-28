// What grows up here, which is almost nothing, and all of it strange: giant groundsels and lobelias, tussock grass,
// and stones in hats of snow.
import { plantHabitat, FLORA } from '../props/flora.js';
import { smooth } from '../../core/math.js';
import { LAKE } from './ground.js';
import { PADS } from './pads.js';

/** The same plant, going over to its simpler shapes sooner: at this speed nobody sees the difference, and there are hundreds. */
const sooner = (name, near, mid) => seed => {
  const p = FLORA[name](seed);
  return { ...p, lods: p.lods.map((l, i) => ({ ...l, to: [near, mid][i] ?? l.to })) };
};

/** Share of plants to keep at a place, by how far round the lap it is. */
const stretch = (u, a, b, soft = 0.4) => smooth(a - soft, a + soft, u) * smooth(b + soft, b - soft, u);

export async function garden(ctx) {
  const { track } = ctx,
    N = track.def?.points?.length || 26,
    marks = Array.from({ length: N * 4 + 1 }, (_, i) => track.sAt(i / 4));
  const at = s => {
    let k = 0;
    while (k < marks.length - 2 && marks[k + 1] < s) k++;
    return (k + (s - marks[k]) / (marks[k + 1] - marks[k] || 1)) / 4;
  };
  const pads = PADS.map(p => ({ ...ctx.beside(p.at, p), r: p.r }));
  const wall = q => (q.side > 0 ? track.wr[q.i] : track.wl[q.i]);
  const taken = (x, z, q) => {
    if (q.dist < wall(q) + 0.6) return true; // nothing on the road's own shoulder
    if (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.02) return true;
    if (pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r * 0.8)) return true;
    const u = at(q.s);
    return (u > 0.8 && u < 3.3) || (u > 11 && u < 14.25); // the ridge and its ledge stay bare; nothing grows on the ice
  };
  const only = where => (x, z, q) => (taken(x, z, q) ? 0 : where(at(q.s)));
  // phones get a thinner forest
  const share = { low: 0.42, medium: 0.62 }[ctx.quality.tier] || 1;
  // and the big plants go over to their simple shapes much sooner there
  const lod = ([near, mid]) => (ctx.quality.tier === 'low' ? [near * 0.55, mid * 0.6] : [near, mid]);
  const plant = (names, seed, where, tune) =>
    plantHabitat(ctx, 'kilele', { only: names, seed, mask: only(where), tune, density: share, progress: [0.6, 0.9] });

  await plant(['giantGroundsel'], 5, u => stretch(u, 16.9, 21.4) + 0.16 * stretch(u, 6.8, 9.6) + 0.1 * stretch(u, 14.4, 16.6), {
    giantGroundsel: { density: 19, near: 2.2, far: 90, scale: [1.15, 2.3], make: sooner('giantGroundsel', ...lod([19, 62])) },
  });
  await plant(['giantLobelia'], 6, u => 0.9 * stretch(u, 16.8, 21.6) + 0.8 * stretch(u, 14.4, 16.9) + 0.2 * stretch(u, 6.8, 9.8), {
    giantLobelia: { density: 11, near: 1.6, scale: [1, 1.9], make: sooner('giantLobelia', ...lod([13, 45])) },
  });
  await plant(['tussock'], 7, u => stretch(u, 14.5, 21.8) + 0.35 * stretch(u, 6.6, 10.8), {
    tussock: { density: 44, near: 1.1, cast: false, make: sooner('tussock', 14, 44) },
  });
  await plant(['snowyBoulder', 'scree'], 8, u => 0.35 + 0.65 * stretch(u, 3.4, 11) + 0.5 * stretch(u, 21.4, 25), {
    snowyBoulder: { density: 5, near: 2.4, make: sooner('snowyBoulder', 24, 90) },
    scree: { density: 5, near: 1.5, cast: false, make: sooner('scree', 16, 50) },
  });
  await plant(['iceShards'], 9, u => stretch(u, 10.6, 11.6, 0.1) + stretch(u, 13.9, 16.6, 0.1) + 0.4 * stretch(u, 3.3, 10), {
    iceShards: { density: 3 },
  });
}
