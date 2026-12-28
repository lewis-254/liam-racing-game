// The harbour jump: a deep channel cut through the land, sails passing underneath, crowds on both banks, bunting across the take-off.
import * as B from '../props/structures.js';
import { graniteBoulder } from '../props/flora.js';
import { live } from '../props/scenes.js';
import { rng } from '../../core/math.js';

/** Coral rock down the sides of the channel and along the foot of the cliffs. */
function rocks(ctx, R) {
  const r = rng(8),
    out = [],
    { terrain } = ctx.world,
    near = ctx.track.field([]);
  for (let i = 0; i < 5000 && out.length < 120; i++) {
    const x = r.range(596, 768),
      z = r.range(-350, -140),
      y = R.land(x, z, 0),
      s = r.range(1.2, 3.4),
      q = near(x, z);
    if (y < -0.8 || terrain.slopeAt(x, z) < (y < 2.5 ? 0.1 : 0.26) || (q.dist < 17 + s * 1.5 && y > q.y - 9)) continue;
    out.push({
      x,
      y: y - s * 0.75,
      z,
      ry: r() * 6.28,
      s,
      sx: s * r.range(1.1, 2),
      sy: s * r.range(0.7, 1.3),
      sz: s * r.range(1, 1.6),
      color: r.pick(['#fff0d2', '#ffe6bc', '#f6dcb0', '#ffeccb']),
    });
  }
  ctx.field(
    [0, 1, 2].map(seed => graniteBoulder(seed)),
    out,
    { cell: 60, cast: false },
  );
}

export function harbour(ctx, R) {
  const things = live(ctx, new B.Batch({ name: 'harbour' })),
    people = [];
  rocks(ctx, R);
  // three strings of pennants on tall poles before the take-off
  for (const [k, at] of [18.5, 18.6, 18.7].entries()) {
    const s = ctx.track.sAt(at),
      a = R.across(s);
    things.add(B.buntingLine({ span: a.w + 5, sag: 1.4, seed: k }), { x: a.x, y: a.y + 12.4, z: a.z, ry: a.ry });
    for (const side of [-1, 1]) {
      const p = R.edge(s, side, 2.5);
      things.add(B.flagPole({ h: 12.6, print: 'flag:rally' }), { x: p.x, y: p.y - 0.3, z: p.z, ry: a.ry });
    }
  }
  for (const side of [1, -1]) {
    people.push(
      ...R.people(side > 0 ? 18.66 : 18.25, 18.74, side, { rows: 3, gap: 0.8, past: 0.8, seed: 31 + side }),
      ...R.people(19.56, 19.95, side, { rows: 2, gap: 0.9, past: 0.8, seed: 41 + side }),
    );
  }
  // jetties: [x, z] on the beach, heading, length. Each one starts where the sand is a metre and a half above the water
  const JETTIES = [
    [600, -150, 3, 30],
    [505, -170, 2.9, 26],
    [600, -250, 0.3, 24],
    [800, -330, 1.2, 26],
    [330, -190, -0.2, 24],
    [416, -742, 1.5, 28],
    [424, -800, 1.4, 22],
  ];
  for (const [x, z, ry, length] of JETTIES) {
    let u = 0;
    while (u < 70 && R.land(x - Math.sin(ry) * u, z - Math.cos(ry) * u, 9) > 1.3) u++;
    things.add(B.jetty({ length, seed: length }), { x: x - Math.sin(ry) * u, y: 1.5, z: z - Math.cos(ry) * u, ry });
  }
  return people;
}
