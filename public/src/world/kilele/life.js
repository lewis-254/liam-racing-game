// The living things of the summit, few and small, and what everything does when you sound the horn up here.
import { Herd, SkyFlock, prepare } from '../props/fauna.js';
import { Sunbird } from '../props/sunbird.js';
import { rng } from '../../core/math.js';
import { crowd } from './folk.js';
import { CAMPS } from './camp.js';

/** Anything that is woken by the horn: { x, z, near, answer(car) } */
export async function life(ctx) {
  const { track, variant } = ctx,
    ground = (x, z) => ctx.world.terrain.heightAt(x, z),
    day = variant !== 'night',
    wake = [];
  await prepare(day ? ['hyrax', 'lammergeier', 'starling', 'tinybird'] : ['hyrax'], () => ctx.step(0.92));
  const add = thing => {
    ctx.add(thing.group);
    ctx.update((dt, t, { cameras }) => thing.update(dt, t, cameras));
    ctx.onDispose(() => thing.dispose?.());
    if (thing.horn) wake.push(car => thing.horn(car));
    return thing;
  };

  // rock hyraxes sitting on the snow banks, round as loaves, where the plants begin
  const r = rng(19),
    sitting = [];
  for (const [at, side, n] of [
    [7.25, -1, 4],
    [9.75, 1, 3],
    [17.5, 1, 4],
    [19.15, 1, 5],
    [21.3, -1, 4],
  ])
    for (let i = 0; i < n; i++) {
      const p = ctx.beside(at, { s: track.sAt(at) + i * 1.9 + r() * 0.8, d: side * (12.75 + r() * 0.3) });
      sitting.push([p.x, p.y + 0.74, p.z, p.ry + side * (Math.PI / 2 + r.range(-0.7, 0.7))]);
    }
  add(new Herd({ kind: 'hyrax', spots: sitting, ground, scale: 1.5, seed: 4 }));

  if (day) {
    // a lammergeier or two, hanging over the ridge without moving a feather, and a noisy company of starlings over the garden
    add(new SkyFlock({ kind: 'lammergeier', count: 3, at: [46, 192, -250], r: 74, seed: 3, scale: 1.35 }));
    add(new SkyFlock({ kind: 'starling', count: 16, at: [70, 104, 420], r: 52, mode: 'wheel', seed: 8 }));
    // scarlet-tufted sunbirds: the real birds of this mountain, going from flower to flower
    const flowers = [];
    for (let i = 0; i < 12; i++) {
      const p = ctx.beside(i < 4 ? 16.72 + i * 0.09 : 17 + i * 0.27, { side: i % 2 ? 1 : -1, past: 2.4 + r() * 2 });
      flowers.push([p.x, p.y + 1.7 + r() * 0.8, p.z, r() * 6]);
    }
    add(new SkyFlock({ kind: 'tinybird', count: 7, at: [70, 80, 440], r: 40, spots: flowers, mode: 'flit', seed: 5 }));
  }
  // The morning after: the Sunbird is out, flying round the crown.
  if (variant === 'hatched' && ctx.quality.tier !== 'low') {
    const bird = new Sunbird({ seed: 5 }),
      round = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      round.push([-28 + Math.cos(a) * 66, 184 + Math.sin(a * 2) * 9, -225 + Math.sin(a) * 150]);
    }
    bird.pose('fly', 0);
    bird.setGlow(1);
    bird.group.scale.setScalar(1.7);
    bird.flyTo(round, { speed: 24, loop: true });
    ctx.add(bird.group);
    ctx.update((dt, t, { cameras }) => {
      bird.group.visible = cameras[0].position.distanceToSquared(bird.group.position) < 430 * 430;
      bird.update(dt, t, cameras[0]);
    });
    ctx.onDispose(() => bird.dispose?.());
    wake.push(() => bird.horn());
  }

  // the ones at each camp who cannot sit still
  const lively = [];
  for (const c of CAMPS)
    for (let i = 0; i < 4; i++) {
      const p = ctx.beside(c.at, { s: track.sAt(c.at) - 9 + i * 1.3 + (i > 1 ? 14 : 0), side: c.side, past: 2.2 + (i % 2) * 0.8 });
      lively.push({ x: p.x, y: p.y, z: p.z, ry: p.ry - (c.side * Math.PI) / 2 + 0.3 - i * 0.15 });
    }
  const people = crowd(ctx, lively, 9);

  // The horn: everybody waves, everything with wings goes up, snow slides off the frozen falls, and the mountain
  // says it again, further away.
  let calm = 0;
  ctx.on('car:horn', ({ car }) => {
    if (!car) return;
    for (const f of wake) f(car);
    people.excitement(1);
    calm = 3.5;
    if (car.isPlayer)
      for (const [delay, gain] of [
        [0.62, 0.2],
        [1.35, 0.09],
      ])
        ctx.audio?.play('horn', { gain, delay, rate: 0.985, pan: delay > 1 ? 0.5 : -0.5 });
    for (const [x, y, z] of SLIDES)
      if (Math.hypot(car.pos.x - x, car.pos.z - z) < 150) {
        for (let i = 0; i < 26; i++)
          ctx.fx?.spawn('snow', x + r.range(-13, 13), y + r.range(-6, 10), z + r.range(-3, 3), r.range(-1, 1), r.range(-6, -1), r.range(-1, 1), {
            n: 1,
            size: r.range(1.4, 3.4),
            life: 2.4,
            spread: 1.5,
          });
      }
  });
  ctx.update(dt => {
    if (calm > 0 && (calm -= dt) <= 0) people.excitement(0.35);
  });
}

// Where loose snow lies above the road: the tops of the two icefalls and the brow of the glacier.
const SLIDES = [
  [228, 124, -76],
  [302, 116, -170],
  [520, 86, -72],
];
