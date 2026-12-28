// Naserian's camp among the hot springs: tents, a table of instruments, masts, a line of thermometers over the road, and the gate that leads in.
import { Vector3 as Vec } from 'three';
import { rng } from '../../core/math.js';
import { Batch, PaintKit, place, prop, structMaterial } from '../props/signs.js';
import { crowdOf, live } from '../props/scenes.js';
import { across, beside, unmirrored, within } from './where.js';
import { tent } from './things.js';

/** Naserian's camp: two tents, a table of instruments, masts with spinning cups, and students with notebooks. */
export function naserian(ctx) {
  const built = new Batch({ name: 'naserian' }),
    people = [],
    r = rng(19);
  for (const [at, side, past, turn] of [
    [14.82, -1, 9, 0.3],
    [14.95, -1, 13, -0.2],
  ])
    built.add(tent({ canvas: '#f0e6d4', trim: '#12b5ae' }), beside(ctx, at, side, past, { turn }));
  built.add(instruments(), beside(ctx, 14.7, -1, 4.6));
  for (const [at, side, past] of [
    [13.2, 1, 3],
    [13.72, -1, 2.6],
    [14.36, 1, 3],
    [15.5, 1, 2.6],
  ])
    built.add(mast(), beside(ctx, at, side, past));
  live(ctx, built);
  within(ctx, built.group, 420, across(ctx, 14.4));
  for (let i = 0; i < 7; i++)
    people.push({ ...beside(ctx, 14.62 + r() * 0.34, -1, 2.2 + r() * 4), action: ['wave', 'phone', 'idle', 'cheer'][i % 4] });
  const crowd = crowdOf(ctx, people, { seed: 14, reach: 200, thin: false, name: 'students' });
  unmirrored(crowd.group);
  arch(ctx, 12.55);
  sensorLine(ctx, 14.42);
  return { crowd };
}

/** A folding table with a plotter, a case of dials, and a dish that listens to the ground. */
function instruments() {
  const draw = far => k => {
    k.paint('#c9a36a').block(3, 0.08, 1, { y: 0.82, b: 0.02 });
    for (const x of [-1.35, 1.35]) for (const z of [-0.4, 0.4]) k.paint('#6b6156').box(0.06, 0.84, 0.06, { x, z });
    if (far) return;
    k.paint('#e9583f')
      .block(0.8, 0.5, 0.5, { x: -0.8, y: 0.9, b: 0.04 })
      .paint('#fff6ea')
      .block(0.62, 0.3, 0.02, { x: -0.8, y: 1, z: 0.26, b: 0.005 });
    k.paint('#12908b')
      .block(0.6, 0.34, 0.5, { x: 0.25, y: 0.9, b: 0.04 })
      .paint('#ffd27a', { glow: 0.8 })
      .ball(0.05, { x: 0.1, y: 1.28, ico: 1 })
      .ball(0.05, { x: 0.4, y: 1.28, ico: 1 });
    k.paint('#fff6ea').block(0.5, 0.03, 0.4, { x: 1, y: 0.9, b: 0.005, ry: 0.2 });
    k.paint('#ece7da', { gloss: 0.4 })
      .cyl(0.05, 0.07, 1.9, { x: 2.3, seg: 7 })
      .lathe(
        [
          [0.05, 0],
          [0.5, 0.1],
          [0.8, 0.34],
          [0.76, 0.36],
          [0.46, 0.15],
          [0.02, 0.06],
        ],
        { x: 2.3, y: 1.9, rx: 0.7, seg: 16 },
      );
  };
  return prop(
    [
      [draw(false), 70],
      [draw(true), 260],
    ],
    { material: structMaterial() },
  );
}

/** A mast with bands, a white box and a pennant. */
function mast() {
  const draw = far => k => {
    for (let i = 0; i < 6; i++) k.paint(i % 2 ? '#fff6ea' : '#ff7e98').cyl(0.05, 0.055, 0.8, { y: i * 0.8 - 0.2, seg: far ? 4 : 7 });
    k.paint('#fff6ea').block(0.5, 0.6, 0.4, { y: 1.7, z: 0.2, b: 0.03 });
    k.cloth('white', 1.2, 0.5, { kind: 'flag', x: 0.05, y: 4.1, seg: far ? [2, 1] : [6, 2], color: '#12b5ae' });
  };
  return prop(
    [
      [draw(false), 80],
      [draw(true), 320],
    ],
    { material: structMaterial({ cloth: true }) },
  );
}

/** The way in: a gate of two leaning poles, a kanga across the top. */
function arch(ctx, at) {
  const c = across(ctx, at),
    k = new PaintKit(),
    L = -c.wl - 1.4,
    R = c.wr + 1.4,
    H = 10.4;
  k.paint('#8a6a4a', { gloss: -0.4 });
  for (const x of [L, R])
    for (const z of [-1, 1]) k.tube([new Vec(x, -1.5, z * 1.5), new Vec(x * 0.985, H + 0.6, z * 0.12)], [0.17, 0.1], { seg: 2, sides: 7 });
  k.paint('#8a6a4a', { gloss: -0.4 }).tube([new Vec(L, H, 0), new Vec(0, H + 0.7, 0), new Vec(R, H, 0)], 0.13, { seg: 12, sides: 7 });
  const n = 8,
    w = (R - L - 4) / n,
    KANGAS = ['kanga:jua', 'kanga:bahari'];
  for (let i = 0; i < n; i++) {
    const spot = { x: L + 2 + w * (i + 0.5), y: H + 0.45 - 0.5 * Math.abs(((i + 0.5) / n) * 2 - 1) };
    k.group(spot, () => k.cloth(KANGAS[i % 2], w * 0.92, 1.7, { kind: 'hang', heavy: 0.5, seg: [4, 3] }));
  }
  ctx.add(place(prop([[d => d.add(k), 1e9]], { material: structMaterial({ cloth: true }) }), { x: c.x, y: c.y, z: c.z, ry: c.ry }));
}

/** A cable over the road with Naserian's thermometers hanging from it. */
function sensorLine(ctx, at) {
  const c = across(ctx, at),
    k = new PaintKit(),
    L = -c.wl - 2,
    R = c.wr + 2,
    H = 11;
  for (const x of [L, R])
    k.paint('#ece7da')
      .cyl(0.09, 0.13, H + 2.4, { x, y: -2, seg: 7 })
      .paint('#ff7e98')
      .cyl(0.12, 0.12, 0.8, { x, y: H - 1.6, seg: 7 });
  k.paint('#5a5250').cable([L, H, 0], [R, H, 0], 1.6, 0.035);
  for (let i = 1; i < 9; i++) {
    const t = i / 9,
      y = H - 6.4 * t * (1 - t);
    k.paint('#5a5250').box(0.03, 0.8, 0.03, { x: L + (R - L) * t, y: y - 0.8 });
    k.paint(['#12b5ae', '#ffb21a', '#ff7e98'][i % 3], { gloss: 0.5 })
      .cyl(0.16, 0.16, 0.55, { x: L + (R - L) * t, y: y - 1.35, seg: 9 })
      .ball(0.16, { x: L + (R - L) * t, y: y - 1.35, ico: 1 });
  }
  ctx.add(place(prop([[d => d.add(k), 1e9]], { material: structMaterial() }), { x: c.x, y: c.y, z: c.z, ry: c.ry }));
}
