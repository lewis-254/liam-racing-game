// What lines the road: banks of ploughed snow with stones in them, and striped poles that show the way.
import { snowPole } from '../props/structures.js';
import { alpineMaterial } from './alpine.js';
import { hideFromMirror } from '../../render/env.js';
import { makeNoise } from '../../core/math.js';

// Stretches with a bank on both sides. The ridge, the tunnel and the tarn have their own edges.
const BANKS = [
  [3, 11.2],
  [14.02, 14.5],
  [16.8, 26.6],
];

/** Snow pushed aside by the plough: soft, uneven, about knee high. */
function banks(ctx) {
  const n = makeNoise(88),
    material = alpineMaterial({ snow: 0.04, ripple: 0.4 });
  const low = ctx.quality.tier === 'low';
  for (const [from, to] of BANKS)
    for (const side of [-1, 1]) {
      hideFromMirror(
        ctx.ribbon({
          name: 'bank',
          from,
          to: to % 26,
          side,
          step: low ? 7 : 3.4,
          chunk: low ? 620 : 300,
          smooth: true,
          taper: 8,
          material,
          cast: false,
          colors: ['#3f97d6'], // where the plough has cut it, the old snow is blue
          profile: s => {
            const h = 0.78 + n.fbm(s * 0.06 + side * 40, 3) * 0.5,
              w = 1 + n.fbm(s * 0.05, side * 9) * 0.5;
            return [
              [5.4, -1.3],
              [3.6, 0.05],
              [2.1 * w, h * 0.72],
              [1.1 * w, h],
              [0.42 * w, h * 0.97],
              [0.1, h * 0.62],
              [0.02, -0.3],
            ];
          },
        }),
      );
    }
}

/** Along the ridge there is no bank, only a ragged lip, a hand high, where the road ends and the wind begins. */
function lips(ctx) {
  const n = makeNoise(89),
    material = alpineMaterial({ snow: 1, ripple: 0.4 });
  for (const side of [-1, 1])
    hideFromMirror(
      ctx.ribbon({
        name: 'lip',
        from: 0.82,
        to: 3.02,
        side,
        step: 2.6,
        chunk: 260,
        smooth: true,
        taper: 8,
        material,
        cast: false,
        colors: ['#5a5560'],
        profile: s => {
          const inner = -0.7 - 1.7 * (n.fbm(s * 0.11, side * 5) + 0.3),
            outer = 1.6 + n.fbm(s * 0.08, side * 9 + 3) * 1.4;
          return [
            [outer + 1.6, -1.6],
            [outer, -0.35],
            [0.5, 0.13],
            [-0.2, 0.1],
            [inner, -0.04],
          ];
        },
      }),
    );
}

function poles(ctx) {
  const { track } = ctx,
    spots = [],
    far = track.sAt(1.35),
    clear = track.sAt(2.95),
    dark = track.sAt(11.2),
    out = track.sAt(14.1);
  for (let s = 0, k = 0; s < track.length; s += 15 + ((k * 7) % 5), k++)
    for (const side of [-1, 1]) {
      const f = track.at(s, ctx.track.constructor.frame());
      if ((s > dark && s < out) || (side > 0 && s > far && s < clear)) continue;
      const u = ctx.beside(0, { s, side, past: 0.75 });
      spots.push({ x: u.x, y: f.p.y - 0.1, z: u.z, ry: u.ry + side * 0.3, rz: (((k * 5) % 7) - 3) * 0.014, s: 0.92 + (k % 4) * 0.06 });
    }
  ctx.field([snowPole({ seed: 0 }), snowPole({ seed: 1 })], spots, { cell: 160 });
}

export function verges(ctx) {
  banks(ctx);
  lips(ctx);
  poles(ctx);
}
