// The leap: the bridge is broken. Two steel towers, torn deck ends, cables hanging over a river of lava, and the fall at its head.
import { Batch, LightPools } from '../props/structures.js';
import { live } from '../props/scenes.js';
import { rng } from '../../core/math.js';
import { LAVA_Y, RIVER } from './river.js';
import { prop } from '../props/signs.js';
import { PaintKit, bridgeTower } from './things.js';
import { propMaterial } from '../kit.js';

const DECK = [
  [0, 0.1],
  [0.7, 0.1],
  [0.7, -1.5],
  [0.3, -1.5],
  [0.3, -0.35],
  [0, -0.35],
];

export async function leap(ctx, air, glows) {
  const { track } = ctx,
    towers = new Batch({ name: 'bridge towers' });
  for (const at of [11.06, 12.02]) {
    const p = ctx.beside(at);
    towers.add(bridgeTower(), { x: p.x, y: p.y, z: p.z, ry: p.ry });
  }
  live(ctx, towers);

  // edge girders and cross beams under what is left of the deck
  for (const [from, to] of [
    [11.04, 11.36],
    [11.74, 12.04],
  ]) {
    for (const side of [-1, 1])
      ctx.ribbon({
        from,
        to,
        side,
        profile: DECK,
        step: 4,
        colors: ['#8a3f24', '#b3502a', '#7a3820', '#7a3820', '#5a2c1e'],
        glow: [0, 0.1, 0.35, 0.3, 0.3],
      });
    ctx.ribbon({
      from,
      to,
      side: 0,
      base: 'centre',
      profile: [
        [12, -0.5],
        [-12, -0.5],
      ],
      step: 4,
      colors: ['#6a2c1a'],
      glow: 0.4,
    });
  }
  const k = new PaintKit(),
    r = rng(14),
    o = ctx.beside(11.55),
    at = (s, d, h) => {
      const p = ctx.beside(0, { s, d, h });
      return [p.x - o.x, p.y - o.y, p.z - o.z];
    };
  const s0 = track.sAt(11.36),
    s1 = track.sAt(11.74),
    t0 = track.sAt(11.06),
    t1 = track.sAt(12.02);
  for (const [lip, dir, tower] of [
    [s0, 1, t0],
    [s1, -1, t1],
  ]) {
    // torn beams and bars at the lip
    k.paint('#b3502a', { glow: 0.25 });
    for (let d = -11; d <= 11; d += 2.2)
      k.tube(
        [
          at(lip - dir * 2, d, -0.8),
          at(lip + dir * r.range(0.6, 1.6), d + r.range(-0.3, 0.3), -1 - r.range(0, 0.4)),
          at(lip + dir * r.range(2, 4.6), d + r.range(-0.8, 0.8), -1.6 - r.range(0.4, 2.6)),
        ],
        0.13,
        { sides: 5 },
      );
    // main cables: from the tower to the anchor behind, and the snapped end over the river
    for (const e of [-1, 1]) {
      const X = e * 14.8;
      k.paint('#6b4038', { glow: 0.1 });
      k.tube([at(tower, X, 27.4), at(tower - dir * 26, X, 13), at(tower - dir * 58, X * 1.04, 1)], 0.22, { sides: 6, seg: 14 });
      k.tube([at(tower, X, 27.4), at(tower + dir * 14, X, 17), at(tower + dir * 23, X, 7), at(tower + dir * 25, X * 1.03, -4)], 0.2, {
        sides: 6,
        seg: 14,
      });
      for (let q = 5; q < 52; q += 7.5)
        k.tube([at(tower - dir * q, X, 27.4 - q * 0.52 + q * q * 0.0012), at(tower - dir * q, X * 0.93, 0)], 0.05, { sides: 4, seg: 1 });
    }
  }
  const mesh = ctx.place(k.build(), { x: o.x, y: o.y, z: o.z });
  mesh.material = propMaterial({ rough: 0.8 });

  // lamps along both edges, so that the landing can be read from the take-off, in rain and at night
  const lamp = prop([
      [
        q => {
          q.paint('#4a3a44').box(0.16, 1.3, 0.16, {});
          q.paint('#ffc24a', { glow: 5 }).ball(0.24, { y: 1.45, seg: 8, rows: 6 });
        },
        400,
      ],
    ]),
    lamps = [];
  for (const [a, b] of [
    [t0 - 40, s0 - 3],
    [s1 + 3, t1 + 30],
  ])
    for (let s = a; s <= b; s += 7.5)
      for (const side of [-1, 1]) {
        const p = ctx.beside(0, { s, side, past: 0.75 });
        lamps.push({ x: p.x, y: ctx.beside(0, { s }).y, z: p.z, ry: p.ry });
        if (s > s1) glows.push({ x: p.x, y: p.y + 1.6, z: p.z, w: 4, h: 4, power: 0.3, color: '#ffb040' });
      }
  ctx.field(lamp, lamps, { cast: false, cell: 200 });
  for (const s of [t0, t1])
    for (const d of [-14.8, 14.8]) {
      const p = ctx.beside(0, { s, d, h: 28.4 });
      glows.push({ x: p.x, y: p.y, z: p.z, w: 8, h: 8, power: 0.4, color: '#ff4a1c' });
    }

  // everything here is lit from below
  const pools = [];
  for (const s of [t0 + 6, s0 - 8, s1 + 9, t1 - 4]) {
    const p = ctx.beside(0, { s });
    pools.push({ x: p.x, y: p.y + 0.08, z: p.z, ry: p.ry, w: 23, l: 24, color: '#ff6a24', power: s === s1 + 9 ? 0.16 : 0.07 });
  }
  ctx.add(new LightPools(pools).group);
  for (let i = 6; i < 34; i += 3) {
    const p = RIVER[i];
    air.add('ember', { x: p.x, y: LAVA_Y + 1, z: p.z }, { up: 9, rate: 5, size: 1.4, spread: 12, reach: 260 });
  }
  const f = RIVER[0];
  for (const e of [-10, 0, 10]) air.add('ember', { x: f.x + e, y: LAVA_Y + 2, z: f.z }, { up: 12, rate: 9, size: 2, spread: 7, reach: 400 });
  glows.push({ x: f.x, y: 24, z: f.z + 8, w: 130, h: 120, power: 0.34 }, { x: 884, y: 4, z: -54, w: 110, h: 60, power: 0.28 });
  await ctx.step(0.8);
}
