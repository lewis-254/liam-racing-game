// Market street: shops wall to wall, everything lit, everything for sale.
import * as B from '../props/structures.js';
import { cityStreet, live, roadside } from '../props/scenes.js';
import { leanPools } from './lamplight.js';
import { stageGround } from './stage.js';
import { roundaboutGround, roundaboutView } from './roundabout.js';
import { RICH_PUDDLES, noShadow, plain, sparing } from './thrift.js';

export async function market(ctx) {
  const street = await cityStreet(ctx, { from: 9.2, to: 17, footbridges: [0.62], stages: [] });
  // the street opens at two places: the matatu stage and the roundabout, which you see from far enough away
  const open = [stageGround(ctx), roundaboutGround(ctx), ...roundaboutView(ctx)];
  for (const batch of [street.buildings, street.things]) {
    for (const item of [...batch.items]) if (item.prop.dims && open.some(o => Math.hypot(item.x - o.x, item.z - o.z) < o.r)) batch.remove(item);
  }
  plain(street.buildings, { reach: 0.6 });
  plain(street.things, { reach: 0.7, mirror: RICH_PUDDLES });
  sparing(street.people, 6, 15, 115);
  noShadow(leanPools(ctx, street.lamps).group);

  // everybody on the pavement turns and waves at a horn
  ctx.on('car:horn', () => {
    street.people.excitement(1);
    setTimeout(() => street.people.excitement(0.3), 2800);
  });
  corners(ctx);
  steam(ctx);
}

/** Chevrons on the outside of the tight bends. [from, to, outside, which way the road goes] */
function corners(ctx) {
  const R = roadside(ctx),
    batch = new B.Batch({ name: 'corner boards', cast: false });
  for (const [from, to, side, dir] of [
    [8.55, 9.05, 1, -1],
    [11.05, 11.5, -1, 1],
    [14.05, 14.55, 1, -1],
    [17.05, 17.35, -1, 1],
  ]) {
    const board = B.cornerBoard({ dir }),
      [a, b] = R.span(from, to);
    for (let s = a; s < b; s += 11) {
      const p = R.stand(s, side, 2, 0.75);
      batch.add(board, { x: p.x, y: p.y + 0.35, z: p.z, ry: p.ry + side * 0.5 });
    }
  }
  live(ctx, batch);
}

/** Steam from the food stalls and the drains, only near the player. */
function steam(ctx) {
  const R = roadside(ctx),
    [a, b] = R.span(9.5, 16.9),
    pots = [];
  for (let s = a, i = 0; s < b; s += 31, i++) {
    const p = R.edge(s, i % 2 ? 1 : -1, 2.6);
    pots.push({ x: p.x, y: p.y + 1.1, z: p.z });
  }
  let wait = 0,
    next = 0;
  ctx.update((dt, time, { player }) => {
    if (!player || !ctx.fx || (wait -= dt) > 0) return;
    wait = 0.07;
    for (let tries = 0; tries < pots.length; tries++) {
      const pot = pots[(next = (next + 1) % pots.length)];
      if (Math.abs(pot.x - player.pos.x) + Math.abs(pot.z - player.pos.z) > 95) continue;
      ctx.fx.spawn('steam', pot.x, pot.y, pot.z, 0.2, 1.5, 0.1, { size: 1.1, life: 2.6, color: '#cdb8d8', spread: 0.3 });
      break;
    }
  });
}
