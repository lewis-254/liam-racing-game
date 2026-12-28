// The city train: a slim viaduct crosses high over the long curve, and every so often a lit train slides across above the cars.
import * as B from '../props/structures.js';
import { PaintKit, prop, solid, structMaterial } from '../props/signs.js';
import { live, roadside } from '../props/scenes.js';
import { METRO, STREET_LEVEL } from './plan.js';

const CARS = 5,
  LONG = 17,
  SPEED = 21,
  RAIL = 27.2;

export async function metro(ctx) {
  const { x, from, to } = METRO,
    R = roadside(ctx),
    line = new B.Batch({ name: 'metro line', cast: false }),
    SPAN = 36;

  const beam = prop([
    [
      k => {
        k.paint('#8f8a98', { gloss: -0.4 })
          .block(2.6, 1.2, SPAN, { y: RAIL - 1.7, b: 0.12 })
          .box(5.4, 0.3, SPAN, { y: RAIL - 0.4 });
        k.paint('#6b4bff', { glow: 2 })
          .box(0.1, 0.22, SPAN, { x: 2.75, y: RAIL - 0.4 })
          .box(0.1, 0.22, SPAN, { x: -2.75, y: RAIL - 0.4 });
        k.paint('#5a5666')
          .box(0.14, 0.8, SPAN, { x: 2.6, y: RAIL + 0.1 })
          .box(0.14, 0.8, SPAN, { x: -2.6, y: RAIL + 0.1 });
      },
      1200,
    ],
  ]);
  const pier = prop([
    [
      k => {
        const h = RAIL - 1.7 - STREET_LEVEL;
        k.paint('#8f8a98', { gloss: -0.5 })
          .tube(
            [
              [0, 0, 0],
              [0, h * 0.6, 0],
              [0, h, 0],
            ],
            t => 1 + 0.5 * Math.max(0, t - 0.7) * 3,
            { seg: 10 },
          )
          .block(5, 0.9, 2.4, { y: h - 0.5, b: 0.2 });
        k.ground(8, 0.4);
      },
      1200,
    ],
  ]);
  for (let z = from; z < to; z += SPAN) {
    line.add(beam, { x, y: 0, z: z + SPAN / 2 });
    if (R.free(x, z, 3)) line.add(pier, { x, y: STREET_LEVEL, z });
  }
  live(ctx, line);
  await ctx.step(0.5);

  const k = new PaintKit();
  for (let i = 0; i < CARS; i++) carriage(k, (i - (CARS - 1) / 2) * LONG, i === 0 ? -1 : i === CARS - 1 ? 1 : 0);
  const train = solid(k.build(), structMaterial(), { cast: false, receive: false });
  train.position.set(x, RAIL, from);
  ctx.add(train);

  // in a race it is timed on every lap to slide across just as the player comes round the curve; otherwise it keeps its own clock
  const S = at => ctx.track.sAt(at),
    long = to - from,
    turn = long / SPEED + 5,
    crossing = ctx.beside(5.85).z;
  let clock = turn * 0.25,
    set = false;
  ctx.update((dt, time, { player, race }) => {
    clock += dt;
    if (race && player) {
      const near = player.s > S(1.8) && player.s < S(2.3); // still out of sight here, so nobody sees it jump
      if (near && !set) clock = (crossing - from) / SPEED - (S(5.6) - player.s) / Math.max(35, player.speed);
      set = near;
    }
    const at = clock % turn;
    train.visible = at < long / SPEED;
    train.position.z = from + at * SPEED;
  });
}

/** One carriage, its middle z metres along the train. nose: which end is pointed. */
function carriage(k, z, nose) {
  const L = LONG - 0.7;
  k.paint('#e8e4f2', { gloss: 0.4 }).block(2.9, 1.05, L, { y: 0.25, z, b: 0.16 }).block(2.7, 0.5, L, { y: 2.75, z, b: 0.16 });
  k.paint('#ff9a3d', { glow: -0.5 }).box(2.94, 0.24, L - 0.3, { y: 0.82, z });
  k.paint('#ffc98a', { glow: 0.95 }).box(2.8, 1.4, L - 0.8, { y: 2.05, z });
  k.paint('#4a3f66');
  for (let i = 0; i <= 6; i++) k.box(2.92, 1.46, 0.34, { y: 2.05, z: z - L / 2 + 0.4 + (i * (L - 0.8)) / 6 });
  // passengers, as shapes against the light
  k.paint('#5a3548');
  for (let i = 0; i < 9; i++) {
    const u = z - L / 2 + 1.5 + (i * (L - 3)) / 8 + (i % 3) * 0.3;
    k.ball(0.2, { x: i % 2 ? 1.36 : -1.36, y: 2.05, z: u, ico: 0 }).box(0.12, 0.6, 0.46, { x: i % 2 ? 1.4 : -1.4, y: 1.66, z: u });
  }
  if (nose) {
    k.paint('#2a2440', { gloss: 0.6 }).block(2.7, 1.5, 0.5, { y: 1.3, z: z + (nose * L) / 2, b: 0.2 });
    for (const s of [-1, 1])
      k.paint(nose > 0 ? '#fff2d0' : '#ff2a1c', { glow: 7 }).ball(0.17, { x: s * 0.95, y: 0.85, z: z + nose * (L / 2 + 0.28), ico: 1 });
  }
}
