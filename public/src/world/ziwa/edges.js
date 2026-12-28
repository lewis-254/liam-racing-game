// The edges of the road: a shoulder of sand that slips under the water, whitewashed stones on dry land, lantern poles in the lake.
import { Kit } from '../kit.js';
import { prop, structMaterial } from '../props/signs.js';
import { rng, smooth } from '../../core/math.js';
import { WET, along, unmirrored } from './where.js';
import { blots } from './stains.js';

/** The dry stretches between the wet ones, reaching a little way into them. */
const DRY = [
  [19.95, 2.95],
  [5.55, 10.4],
  [11.55, 17.65],
];

export function edges(ctx) {
  shoulder(ctx);
  drifts(ctx);
  stones(ctx);
  poles(ctx);
}

/** Sand (grass in the wood, pale gravel among the terraces) that rises out of the lake and meets the road. */
function shoulder(ctx) {
  const { track } = ctx,
    n = ctx.noise(12),
    sand = new ctx.THREE.Color('#e6d5c8'),
    grass = new ctx.THREE.Color('#a9a565');
  for (const [from, to] of DRY) {
    const a = track.sAt(from),
      len = track.wrap(track.sAt(to) - a);
    const wood = s => {
      const at = track.gap(track.sAt(6.4), s),
        end = track.gap(s, track.sAt(9.7));
      return smooth(-10, 60, at) * smooth(-10, 60, end);
    };
    const profile = s => {
      const u = track.wrap(s - a),
        up = smooth(0, 55, Math.min(u, len - u)),
        h = -0.7 + 0.74 * up,
        wide = 1 + 0.5 * n.n2(s * 0.03, from);
      return [
        [-0.5, h - 0.05],
        [0.2, h + 0.03],
        [2.2 * wide, h - 0.02],
        [5 * wide, h - 0.22],
        [9 * wide, h - 0.85],
      ];
    };
    const colors = (s, seg, d, h, c) => {
      const g = n.fbm(s * 0.05, d * 0.2) * 0.5 + 0.5;
      c.copy(sand)
        .lerp(grass, wood(s) * (0.55 + 0.4 * g))
        .multiplyScalar(0.9 + 0.16 * g);
      if (seg > 2) c.multiplyScalar(0.86);
    };
    for (const side of [-1, 1]) unmirrored(ctx.ribbon({ from, to, side, profile, colors, smooth: true, cast: false, chunk: 200, name: 'shoulder' }));
  }
}

/** Sand the wind has carried over the asphalt, in long tongues from both sides. */
function drifts(ctx) {
  const bands = [
    [0, '#ecd9c6', 0.78],
    [0.4, '#ecd9c6', 0.66],
    [0.7, '#e6d0ba', 0.4],
    [1, '#e0c8b0', 0],
  ];
  for (const [from, to, count, seed] of [
    [20.55, 2.4, 78, 61],
    [16.35, 17, 14, 62],
    [6.05, 6.75, 12, 63],
  ]) {
    blots(ctx, { from, to, count, seed, bands, inner: 6.5, outer: 12.5, long: [9, 24], wide: [2, 5], name: 'sand drifts' });
  }
}

/** Whitewashed stones, the way roads are marked all over the country. */
function stones(ctx) {
  const r = rng(5),
    items = [];
  for (const [from, to] of [
    [20.45, 2.42],
    [6.05, 6.5],
    [9.7, 9.95],
    [12.05, 12.6],
    [16.98, 17.12],
  ]) {
    along(ctx, from, to, 2.5, 0.6, p => {
      if (r() < 0.22) return;
      items.push({
        x: p.x + r.range(-0.12, 0.12),
        y: p.y - 0.1,
        z: p.z + r.range(-0.5, 0.5),
        ry: r() * 6.28,
        s: r.range(0.6, 1.35),
        sy: r.range(0.75, 1.05),
      });
    });
  }
  const make = (seed, ico) => {
    const k = new Kit();
    const lump = v => 1 + 0.2 * Math.sin(v.x * 5 + seed * 2) * Math.cos(v.z * 6 + seed) + 0.1 * Math.sin(v.y * 9 + seed);
    k.paint('#f0e7dc', { gloss: 0.03, jitter: 0 }).ball(0.5, { ico, sy: 0.68, sz: 0.78, y: 0.2 });
    k.bend(v => {
      const g = lump(v);
      v.x *= g;
      v.z *= g;
      v.y = Math.min(v.y, 0.4 + 0.06 * v.x);
    });
    k.shade((x, y, z, nx, ny, nz, c) => c.multiplyScalar(0.5 + 0.5 * smooth(-0.02, 0.3, y)));
    return k.build();
  };
  const round = { low: 18, medium: 32 }[ctx.quality.tier] || 60; // metres within which a stone is round and throws a shadow
  for (const seed of [1, 2]) {
    const mine = items.filter((_, i) => i % 2 === seed - 1);
    const [field] = ctx.field(
      {
        lods: [
          { geometry: make(seed, 1), to: round },
          { geometry: make(seed, 0), to: 420 },
        ],
      },
      mine,
      { cell: 40 },
    );
    unmirrored(field.group);
  }
}

/** A leaning pole in the shallows, every other one with a lamp. */
const pole = lamp => {
  const draw = far => k => {
    k.paint('#8a6f5c', { gloss: -0.4 }).cyl(0.045, 0.07, 3.6, { y: -0.9, seg: far ? 4 : 7 });
    k.paint('#ff7e98').cyl(0.075, 0.075, 0.3, { y: 2.05, seg: far ? 4 : 7 });
    if (!lamp) return;
    k.paint('#4b3d3a').box(0.5, 0.04, 0.04, { x: 0.22, y: 2.52 });
    k.paint('#ffb765', { glow: 1.5 }).ball(far ? 0.16 : 0.13, { x: 0.42, y: 2.24, ico: far ? 0 : 1, sy: 1.25 });
    if (!far) k.paint('#4b3d3a').cyl(0.1, 0.13, 0.05, { x: 0.42, y: 2.4, seg: 7 }).cyl(0.1, 0.1, 0.04, { x: 0.42, y: 2.05, seg: 7 });
  };
  return prop(
    [
      [draw(false), 70],
      [draw(true), 700],
    ],
    { material: structMaterial() },
  );
};

function poles(ctx) {
  const r = rng(8),
    plain = [],
    lit = [];
  for (const [from, to] of WET) {
    along(ctx, from + 0.15, to - 0.12, 17, 0.5, p => {
      const lean = { ...p, rx: r.range(-0.07, 0.07), rz: r.range(-0.07, 0.07), s: r.range(0.9, 1.12) };
      ((p.i + (p.side > 0 ? 1 : 0)) % 2 ? plain : lit).push(lean);
    });
  }
  ctx.field(pole(true), lit, { cell: 60 });
  ctx.field(pole(false), plain, { cell: 60 });
}
