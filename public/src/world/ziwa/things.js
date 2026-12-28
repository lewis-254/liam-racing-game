// Things made for Ziwa that stand in more than one place: lanterns over the road, a dugout canoe, tents.
import { Vector3 as Vec } from 'three';
import { PaintKit, prop, structMaterial, place } from '../props/signs.js';
import { figure } from '../props/people.js';
import { across } from './where.js';

/** Two tall poles in the water and a string of paper lanterns and pennants between them, high over the road. */
export function lanternArch(ctx, at, { height = 11.5, colors = ['#ff7e98', '#ffe9d2', '#ffb21a', '#8fd0e8'] } = {}) {
  const c = across(ctx, at),
    L = -c.wl - 1.2,
    R = c.wr + 1.2,
    k = new PaintKit();
  k.paint('#7d6453', { gloss: -0.4 });
  for (const x of [L, R]) {
    k.cyl(0.11, 0.2, height + 3, { x, y: -3, seg: 8 });
    k.paint('#ff7e98')
      .cyl(0.17, 0.19, 0.7, { x, y: 2.4, seg: 8 })
      .paint('#fff6ea')
      .cyl(0.165, 0.17, 0.5, { x, y: 3.1, seg: 8 })
      .paint('#7d6453', { gloss: -0.4 });
  }
  k.bunting([L, height - 0.2, 0], [R, height - 0.2, 0], { sag: 2.2, size: 0.8, gap: 0.55, colors });
  hang(k, L, R, height, 3.1);
  ctx.add(place(prop([[draw => draw.add(k), 1e9]], { material: structMaterial({ cloth: true }) }), { x: c.x, y: c.y, z: c.z, ry: c.ry }));
}

/** Round paper lamps on a slack line. */
function hang(k, L, R, y, sag) {
  k.paint('#e8d8c4').cable([L, y, 0], [R, y, 0], sag, 0.03);
  const n = 11,
    warm = ['#ffc27a', '#ffd9a0', '#ff9a8a'];
  for (let i = 1; i < n; i++) {
    const t = i / n,
      drop = 4 * sag * t * (1 - t),
      x = L + (R - L) * t;
    k.paint(warm[i % 3], { glow: 0.9 }).ball(0.42, { x, y: y - drop - 0.62, ico: 1, sy: 0.85 });
    k.paint('#5a4338').cyl(0.14, 0.14, 0.06, { x, y: y - drop - 0.3, seg: 7 });
  }
}

/** A dugout canoe, bow towards -Z, waterline at 0. who: 'fisher' stands with his pole, 'none' is empty. */
export function canoe({ who = 'none', color = '#a4553c', band = '#ffe9d2' } = {}) {
  const draw = far => k => {
    const n = far ? 6 : 14,
      half = 3.1,
      ring = far ? 4 : 8,
      shell = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 2 - 1,
        w = 0.46 * Math.pow(1 - Math.abs(t) ** 2.6, 0.6) + 0.015,
        lift = 0.34 * Math.abs(t) ** 3,
        row = [];
      for (let j = 0; j <= ring; j++) {
        const a = (j / ring - 0.5) * Math.PI;
        row.push([Math.sin(a) * w, 0.3 + lift - Math.cos(a) * (0.5 - 0.1 * Math.abs(t)), t * half]);
      }
      shell.push(row);
    }
    const skin = (from, to, inner) => {
      const tri = [];
      for (let i = 0; i < n; i++)
        for (let j = from; j < to; j++) {
          const a = shell[i][j],
            b = shell[i][j + 1],
            c = shell[i + 1][j],
            d = shell[i + 1][j + 1];
          for (const p of inner ? [a, c, b, b, c, d] : [a, b, c, b, d, c])
            tri.push(p[0] * (inner ? 0.9 : 1), p[1] + (inner ? 0.02 : 0), p[2] * (inner ? 0.985 : 1));
        }
      k.raw(tri);
    };
    k.paint(color, { gloss: 0.1 });
    skin(0, ring, false);
    k.paint('#4a332a');
    skin(0, ring, true);
    if (far) {
      if (who === 'fisher') k.paint('#2b3b55').cyl(0.16, 0.2, 1.6, { y: 0, z: 0.9, seg: 5 });
      return;
    }
    k.paint(band);
    for (const s of [0, ring])
      for (let i = 0; i < n; i++)
        k.tube(
          [shell[i][s], shell[i + 1][s]].map(p => new Vec(...p)),
          0.035,
          { seg: 1, sides: 4 },
        );
    k.paint('#8a6a4c').box(0.8, 0.05, 0.26, { y: 0.2, z: -0.9 }).box(0.8, 0.05, 0.26, { y: 0.2, z: 1.5 });
    if (who !== 'fisher') return;
    figure(k, {
      wear: ['shorts', 'short', 'hat'],
      skin: '#4c2d20',
      top: '#e9dfcf',
      bottom: '#2f5876',
      y: -0.08,
      z: 0.8,
      ry: Math.PI,
      R: [0.5, 0.9, 0, 0.7],
      L: [0.25, 0.5, 0, 0.8],
    });
    k.paint('#c9b183').tube([new Vec(0.62, -1.2, -0.9), new Vec(0.36, 1.2, 0.25), new Vec(0.15, 3.3, 1.2)], 0.022, { seg: 3, sides: 4 });
  };
  return prop(
    [
      [draw(false), 60],
      [draw(true), 700],
    ],
    { material: structMaterial({ bob: true, double: true }) },
  );
}

/** A ridge tent of canvas with its door tied back. Front +Z. */
export function tent({ canvas = '#e9d9bd', trim = '#ff7e98', w = 3.4, d = 4.4, h = 2.5 } = {}) {
  const draw = far => k => {
    const e = 0.55,
      W = w / 2,
      D = d / 2,
      fly = 0.28;
    k.paint(canvas);
    for (const s of [-1, 1]) {
      const slope = [
        [s * (W + 0.35), e - 0.1, D + fly],
        [0, h, D + fly],
        [0, h, -D - fly],
        [s * (W + 0.35), e - 0.1, -D - fly],
      ];
      k.quad(...(s > 0 ? slope : [slope[1], slope[0], slope[3], slope[2]]), { two: true });
      k.quad([s * W, -0.1, D], [s * W, e, D], [s * W, e, -D], [s * W, -0.1, -D], { two: true });
    }
    k.quad([-W, -0.1, -D], [W, -0.1, -D], [W, e, -D], [-W, e, -D], { two: true });
    k.paint(trim);
    for (const s of [-1, 1])
      for (const z of [-D * 0.7, 0, D * 0.7]) {
        const lift = 0.03,
          band = [
            [s * (W + 0.37), e - 0.1 + lift, z + 0.22],
            [s * 0.02, h + lift, z + 0.22],
            [s * 0.02, h + lift, z - 0.22],
            [s * (W + 0.37), e - 0.1 + lift, z - 0.22],
          ];
        k.quad(...(s > 0 ? band : [band[1], band[0], band[3], band[2]]), { two: true });
      }
    k.paint(canvas);
    k.raw([-W, e, -D, W, e, -D, 0, h, -D, W, e, -D, -W, e, -D, 0, h, -D]);
    k.paint('#4b3a33').quad([-W, -0.1, D - 0.5], [W, -0.1, D - 0.5], [W * 0.1, h - 0.2, D - 0.5], [-W * 0.1, h - 0.2, D - 0.5], { two: true });
    k.paint(canvas);
    for (const s of [-1, 1])
      k.raw([
        s * W,
        -0.1,
        D,
        s * W * 0.45,
        -0.1,
        D + 0.1,
        0,
        h,
        D,
        s * W,
        -0.1,
        D,
        0,
        h,
        D,
        s * W * 0.45,
        -0.1,
        D + 0.1,
        s * W,
        -0.1,
        D,
        0,
        h,
        D,
        s * W,
        e,
        D,
        s * W,
        -0.1,
        D,
        s * W,
        e,
        D,
        0,
        h,
        D,
      ]);
    if (far) return;
    k.paint(trim);
    for (const s of [-1, 1]) k.tube([new Vec(s * (W + 0.35), e - 0.1, D + fly), new Vec(0, h, D + fly)], 0.05, { seg: 1, sides: 4 });
    k.paint('#8a6a4c')
      .cyl(0.05, 0.05, h + 0.25, { z: D + fly, seg: 6 })
      .cyl(0.05, 0.05, h + 0.25, { z: -D - fly, seg: 6 });
    k.paint('#e8dcc6');
    for (const s of [-1, 1]) for (const z of [-D, 0, D]) k.cable([s * (W + 0.35), e - 0.1, z], [s * (W + 1.5), 0, z], 0.05, 0.015);
  };
  return prop(
    [
      [draw(false), 70],
      [draw(true), 420],
    ],
    { material: structMaterial({ double: true }) },
  );
}
