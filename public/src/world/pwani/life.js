// Everything that breathes, and what it does when the car sounds its horn.
import { Herd, SkyFlock, SeaLife } from '../props/fauna.js';
import { quality } from '../../core/quality.js';

/** The sea is drawn as a solid sheet. This lets what swims just below the surface win against it, so that it shows through. */
function throughWater(group) {
  group.traverse(o => {
    if (o.material) Object.assign(o.material, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -26000 });
  });
}

export async function life(ctx, R, crowd) {
  const add = a => {
    ctx.add(a.group);
    ctx.update((dt, t, info) => a.update(dt, t, info.cameras));
    ctx.onDispose(() => a.dispose());
    return a;
  };
  const at = (cp, d, h) => {
    const p = ctx.track.toWorld(ctx.track.sAt(cp), d, 0, new ctx.THREE.Vector3());
    return [p.x, p.y + h, p.z];
  };
  const listeners = [];
  const lean = quality.tier === 'low' || quality.tier === 'medium';
  // gulls hang in the wind over the causeway and the harbour
  const flocks = [
    [4.3, -13, 8, 17, 9],
    [5.35, 8, 9, 22, 9],
    [6.5, -12, 10, 20, 8],
    [18.95, 16, 5, 24, 10],
    [1.4, -30, 12, 26, 6],
  ];
  for (const [cp, d, h, r, count] of lean ? flocks.slice(0, 3) : flocks)
    listeners.push(add(new SkyFlock({ kind: 'gull', at: at(cp, d, h), r, count, seed: cp * 10 })));
  await ctx.step(0.92);
  // gulls sitting on the kerb go up as the car comes
  const row = (from, to, side, n) =>
    Array.from({ length: n }, (_, i) => {
      const s = ctx.track.sAt(from + ((to - from) * (i + 0.3 * (i % 3))) / n),
        p = R.edge(s, side, 0.3);
      return [p.x, p.y + 0.4, p.z, i * 1.7];
    });
  listeners.push(add(new SkyFlock({ kind: 'gull', spots: [...row(3.7, 4.1, -1, 7), ...row(5.95, 6.3, 1, 8)], count: 15, trigger: 46, seed: 9 })));
  listeners.push(add(new SkyFlock({ kind: 'kite', at: at(17, 60, 26), r: 50, count: 4, seed: 4 })));
  // reef fish and turtles beside the arches
  const reef = (x, z, seed) => {
    const s = add(new SeaLife({ area: { x, z, r: 26, k: 1.6 }, depth: 1.8, fish: 200, turtles: 3, seed }));
    throughWater(s.group);
    listeners.push(s);
    ctx.update((dt, t, { cameras }) => {
      s.group.visible = cameras.some(c => Math.hypot(c.position.x - x, c.position.z - z) < 75 && c.position.y < 14);
    });
  };
  if (!lean) {
    reef(-24, -690, 1);
    reef(44, -830, 2);
  }
  // donkeys on the palm road, cats on the old walls
  const ground = (x, z) => R.land(x, z, 0),
    herd = o => {
      const h = add(new Herd({ ground, fx: ctx.fx, ...o }));
      listeners.push(h);
      return h;
    };
  const [dx, , dz] = at(22.9, 24, 0);
  herd({ kind: 'donkey', count: 5, area: { x: dx, z: dz, r: 9 }, seed: 3 });
  const [ex, , ez] = at(20.7, -27, 0);
  herd({ kind: 'donkey', count: 4, area: { x: ex, z: ez, r: 10 }, seed: 6 });
  const cats = [
    [9.95, 1],
    [10.8, -1],
    [11.3, 1],
    [11.9, -1],
    [12.9, 1],
    [13.6, -1],
    [14.4, 1],
  ].map(([cp, side], i) => {
    const p = R.edge(ctx.track.sAt(cp), side, 0.2);
    return [p.x, p.y + 0.74, p.z, i * 2.1];
  });
  add(new Herd({ kind: 'cat', spots: cats, count: cats.length, seed: 2 }));

  // the horn: everybody hears it
  let mood = 0,
    calm = 0.3;
  ctx.on('car:horn', ({ car }) => {
    mood = 1;
    for (const l of listeners) l.horn?.(car);
    const cp = (car.s / ctx.track.length) * 27;
    if (car.isPlayer && ((cp > 15.8 && cp < 18.2) || (cp > 20.5 && cp < 23.5))) ctx.audio?.play('matatu', { gain: 0.5, delay: 0.45, pan: -0.4 });
  });
  ctx.on('race:final-lap', () => {
    calm = 0.55;
  });
  ctx.on('race:finish', () => {
    calm = 0.9;
    mood = 1;
  });
  ctx.update(dt => {
    if (mood > 0) {
      mood = Math.max(0, mood - dt * 0.35);
      crowd.excitement(Math.max(calm, mood));
    }
  });
}
