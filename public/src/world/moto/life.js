// Birds of the gorge: kites riding the hot air over the lava, and a few that sit on the ledges of the switchbacks until a car comes.
import { SkyFlock, prepare } from '../props/fauna.js';
import { CONE } from './cone.js';

export async function life(ctx) {
  if (ctx.variant === 'storm') return; // nobody flies in that rain
  await prepare(['kite', 'vulture']);
  const spot = (u, side, past, up) => {
    const p = ctx.beside(u, { side, past });
    return [p.x, p.y + up, p.z];
  };
  const flocks = [
    new SkyFlock({ kind: 'kite', count: 7, at: [CONE.x - 150, 74, CONE.z + 70], r: 60, seed: 3, scale: 1.5 }),
    new SkyFlock({ kind: 'vulture', count: 5, at: spot(11.9, 1, 40, 38), r: 44, seed: 5, scale: 1.2 }),
    new SkyFlock({ kind: 'kite', count: 5, at: spot(4.6, 1, 46, 26), r: 36, seed: 9, scale: 1.3 }),
    new SkyFlock({ kind: 'vulture', count: 5, at: spot(15.6, -1, 40, 48), r: 48, seed: 11, scale: 1.2 }),
  ];
  for (const f of flocks) {
    ctx.add(f.group);
    ctx.onDispose(() => f.dispose());
  }
  ctx.update((dt, t, info) => {
    for (const f of flocks) f.update(dt, t, info.cameras);
  });
  ctx.on('car:horn', ({ car }) => {
    for (const f of flocks) f.horn(car);
  });
}
