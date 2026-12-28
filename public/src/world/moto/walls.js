// What stands at the edge of the road all the way round: concrete at the rim, basalt in the narrows, steel on the bridge, white-topped stone on the climbs.
import * as THREE from 'three';
import { cornerBoard } from '../props/structures.js';
import { PaintKit, prop } from '../props/signs.js';
import { Track } from '../../track/track.js';

const STONE = [
  [0, -0.6],
  [0.02, 0.46],
  [0.05, 0.7],
  [0.14, 0.78],
  [0.44, 0.78],
  [0.56, 0.6],
  [0.66, -0.8],
];
const RAIL = [
  [-0.02, 0.34],
  [-0.1, 0.42],
  [-0.1, 0.52],
  [-0.02, 0.6],
  [-0.1, 0.68],
  [-0.1, 0.78],
  [0, 0.86],
  [0.12, 0.86],
  [0.14, 0.34],
];

const _w = new THREE.Color(),
  CHALK = new THREE.Color('#e9dcc8'),
  YOLK = new THREE.Color('#e8a820'),
  INK = new THREE.Color('#2b2430');

// [from, to, body colour, colour of the top, every other block]
const RUNS = [
  [24.7, 26, '#8b8078', CHALK, YOLK],
  [0, 1.9, '#8b8078', CHALK, YOLK],
  [1.9, 5.6, '#8a5038', CHALK, CHALK],
  [5.6, 10, '#3a323c', new THREE.Color('#6d6068'), new THREE.Color('#6d6068')],
  [10, 11.1, '#544650', CHALK, YOLK],
  [12, 16.4, '#5a464a', CHALK, CHALK],
  [16.4, 18.7, '#7c746e', YOLK, INK],
  [18.7, 24.7, '#8a5038', CHALK, CHALK],
];

export function walls(ctx) {
  for (const [from, to, body, top, other] of RUNS)
    for (const side of [-1, 1]) {
      const base = new THREE.Color(body);
      ctx.ribbon({
        from,
        to: to === 26 ? 0 : to,
        side,
        profile: STONE,
        step: ctx.quality.tier === 'low' ? 4.5 : 3.5,
        chunk: ctx.quality.tier === 'low' ? 900 : 700,
        rough: 0.92,
        cast: false,
        colors: (s, seg, d, h, c) => {
          c.copy(base);
          if (seg > 0 && seg < 4) c.copy(Math.floor(s / 9) % 2 ? top : other);
          else c.multiplyScalar(0.8 + 0.25 * Math.sin(s * 1.7) * Math.sin(s * 0.31));
          if (h < 0) c.lerp(_w.set('#1c161c'), 0.5);
        },
      });
    }
  for (const [from, to] of [
    [11.1, 11.35],
    [11.75, 12],
  ])
    for (const side of [-1, 1]) ctx.ribbon({ from, to, side, profile: RAIL, step: 3, colors: ['#d9622a'], gloss: 0.4 });
}

/** Chevron boards on the outside of the bends that need them. */
export function boards(ctx) {
  const { track } = ctx,
    frame = Track.frame(),
    spots = { 1: [], '-1': [] };
  for (const [from, to, dir, gap] of [
    [4.4, 5.3, 1, 0.16],
    [6, 6.9, -1, 0.2],
    [13.3, 14.6, 1, 0.16],
    [20.6, 22.1, 1, 0.16],
    [22.8, 23.3, -1, 0.13],
    [24.75, 25.2, 1, 0.12],
  ])
    for (let u = from; u <= to; u += gap) {
      const p = ctx.beside(u, { side: -dir, past: 0.95, h: 0 });
      const f = track.at(track.sAt(u), frame);
      spots[dir].push({ x: p.x, y: f.p.y - 0.05, z: p.z, ry: p.ry });
    }
  for (const dir of [1, -1]) ctx.field(cornerBoard({ dir }), spots[dir], { cast: false });
}

/** Reflector posts behind the wall: small, regular, close. They are what makes 200 km/h feel like it. */
export function posts(ctx) {
  const post = prop([
      [
        k => {
          k.paint('#d8cfc4').box(0.13, 1.15, 0.09, {});
          k.paint('#2b2430').box(0.14, 0.3, 0.1, { y: 0.8, rz: 0.2 });
          k.paint('#ff8a3a', { glow: 2.4 }).box(0.09, 0.13, 0.03, { y: 0.92, z: 0.055 });
        },
        170,
      ],
    ]),
    spots = [];
  for (let s = 4; s < ctx.track.length; s += ctx.quality.tier === 'low' ? 26 : 13)
    for (const side of [-1, 1]) {
      if (ctx.track.tagged('bridge', s) || (s + side * 3) % 260 < 26) continue;
      const p = ctx.beside(0, { s, side, past: 0.95 }),
        f = ctx.track.at(s, FRAME);
      spots.push({ x: p.x, y: f.p.y + 0.1, z: p.z, ry: p.ry });
    }
  ctx.field(post, spots, { cast: false, cell: 160 });
}
const FRAME = Track.frame();
