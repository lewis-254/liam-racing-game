// Finding places next to the road, and the painted boards along its walls.
import { Batch } from '../props/structures.js';
import { prop, aspectOf } from '../props/signs.js';
import { roadside, live } from '../props/scenes.js';
import { rng } from '../../core/math.js';

/** roadside() from the scenes library, with every height taken from the banked edge of the road instead of its middle. */
export function beside(ctx) {
  const R = roadside(ctx),
    level = p => {
      p.y = R.near(p.x, p.z).y;
      return p;
    };
  return {
    ...R,
    edge: (s, side, past, out) => level(R.edge(s, side, past, out)),
    stand: (...a) => level(R.stand(...a)),
    people: (from, to, side, o = {}) =>
      R.people(from, to, side, o).map(p => {
        level(p).y += o.y || 0;
        return p;
      }),
    row: (from, to, side, o) => R.row(from, to, side, { ...o, put: (p, at) => o.put(p, level(at)) }),
    /** how far the road leans at s, for things that lie across it */
    lean: s => Math.asin(ctx.track.at(s, ctx.track.constructor.frame()).r.y),
  };
}

const PRINTS = ['shop:samaki', 'shop:madafu', 'shop:kahawa-tamu', 'shop:mandazi', 'shop:ngoma', 'shop:gereji-nuru', 'shop:tukutane'];
const COLOURS = ['#12b5ae', '#fff6e0', '#ff6a4d', '#fff6e0', '#f2b534', '#fff6e0'];

/** Boards on the road side of the wall, h metres high: a painted sign now and then, and bands of three colours between. stretches: [from, to] in control points. */
export function boards(ctx, R, stretches, h = 0.6, sides = [1, -1]) {
  const all = live(ctx, new Batch({ name: 'boards', cast: false })),
    r = rng(12);
  for (const [from, to] of stretches) {
    const [a, b] = R.span(from, to);
    for (let start = a; start < b; start += 70)
      all.add(
        prop([
          [
            k => {
              for (const side of sides)
                for (let s = start, i = r.int(0, 5); s < Math.min(b, start + 70); i++) {
                  const name = i % 6 === 5 ? r.pick(PRINTS) : null,
                    len = name ? h * aspectOf(name) : 2.4;
                  const p = R.edge(s, side, -0.02),
                    q = R.edge(s + len, side, -0.02),
                    [l, m] = side > 0 ? [q, p] : [p, q],
                    y = 0.05;
                  const corners = [
                    [l.x, l.y + y, l.z],
                    [m.x, m.y + y, m.z],
                    [m.x, m.y + y + h, m.z],
                    [l.x, l.y + y + h, l.z],
                  ];
                  if (name) k.panel(name, ...corners, { gloss: -0.3, glow: -0.25 });
                  else k.paint(COLOURS[i % 6], { gloss: -0.3, glow: -0.15 }).quad(...corners);
                  s += len;
                }
            },
            420,
          ],
        ]),
      );
  }
}
