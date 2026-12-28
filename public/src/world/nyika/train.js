// The Alfajiri: a viaduct beside the long straight, and a train that races you along it, then crosses over your head.
import * as THREE from 'three';
import { Railway, RailPath, utilityPole, marshalPost, buntingLine, flagPole } from '../props/structures.js';
import { Train, bus } from '../props/vehicles.js';
import { railPoints, CROSSINGS } from './line.js';
import { herd, along, onlookers, built, between, batchFor } from './tools.js';
import { prepare } from '../props/fauna.js';

const JOIN = 16.1,
  LEVEL = 17.3,
  CROSS = 21.24,
  CRUISE = 46,
  TOP = 108,
  OPENING = 880;
/** How far the nose is ahead of the player, by place on the road. The chase camera only sees what is well ahead of the car,
 *  so "level" means the nose rides sixty metres up the road with the coaches streaming back past you. It comes up from behind,
 *  then the two of you trade places: it pulls away, you haul it back, it goes again, and it sweeps across the road just before
 *  you pass under. */
const LEAD = [
  [16.1, -150],
  [16.7, -40],
  [17.15, 36],
  [17.6, 70],
  [18.4, 102],
  [19.3, 72],
  [20, 92],
  [20.7, 122],
  [21.24, 138],
  [22, 150],
];

export function railway(ctx, terrain) {
  const path = new RailPath(railPoints),
    line = new Railway({ path, ground: terrain.heightAt, span: 42, cross: CROSSINGS });
  // a piece is 128 metres long, so "near" already means the next pier or two: sleepers and railings are not seen from further away
  line.batch.reach = { low: 0.3, medium: 0.5 }[ctx.quality.tier] || 1;
  ctx.add(line.group);
  ctx.onDispose(() => line.dispose());
  const train = new Train({ path, coaches: 7, speed: CRUISE, s: 700 });
  ctx.add(train.group);
  ctx.onDispose(() => train.dispose());
  const beside = abreast(ctx.track, path);
  const race = { on: false, told: false, want: 0 };
  const track = ctx.track,
    from = track.sAt(JOIN),
    level = track.sAt(LEVEL),
    cross = track.sAt(CROSS),
    leads = LEAD.map(([at, m]) => [track.sAt(at), m]);

  ctx.update((dt, time, { cameras, player, race: event }) => {
    line.update(cameras);
    const s = player ? player.s : -1,
      with_ = s >= from && s <= cross + 30 && player.speed > 4;
    if (with_) {
      const target = beside(s) + between(leads, s) + Math.max(-26, Math.min(26, (68 - player.speed) * 1.6));
      // out of sight: it has just come round the hill
      if (Math.abs(train.s - target) > (race.on ? 300 : 90)) train.s = target;
      const pace = race.on && dt > 0 ? (target - race.want) / dt : player.speed;
      race.want = target;
      train.speed += (Math.min(TOP, Math.max(12, pace + (target - train.s) * 1.2)) - train.speed) * (1 - Math.exp(-5 * dt));
      if (!race.told && s > level) {
        race.told = true;
        event?.radio?.('train');
      }
      race.on = true;
    } else {
      race.on = false;
      race.told = false;
      // it rides through the first shot of the flyover
      if (event?.phase === 'intro' && !race.shown) {
        race.shown = true;
        train.s = OPENING;
      }
      train.speed += (CRUISE - train.speed) * (1 - Math.exp(-0.7 * dt));
    }
    train.update(dt, time, cameras);
  });
  // the driver answers a horn, but not more than once in three seconds
  let quiet = 0;
  ctx.update(dt => {
    quiet -= dt;
  });
  ctx.on('car:horn', ({ car }) => {
    if (quiet > 0 || (car.pos && train.nose.distanceTo(car.pos) > 420)) return;
    quiet = 3;
    ctx.audio?.play?.('trainhorn', { pan: -0.5, gain: 0.9, delay: 0.35 });
  });
  ctx.world.props.train = train;
  ctx.world.props.railway = line;
  return { train, line, racing: () => race.on };
}

/** Beside the straight: telegraph poles against the evening sun, and people who stopped to wave at the train. Returns the spots
 *  the bush must leave free. */
export async function trackside(ctx, terrain, grove) {
  const storm = ctx.variant === 'storm',
    r = ctx.rng(61),
    things = batchFor(ctx, 'train straight'),
    clear = [],
    poles = [];
  for (let u = 17.15; u < 21.1; u += 0.27) {
    const p = ctx.beside(u, { side: 1, past: 7.5, h: -0.3 });
    poles.push(p);
    things.add(utilityPole({ h: 9.5, seed: 1 }), { ...p });
    clear.push([p.x, p.z, 2.5]);
  }
  for (let i = 0; i < poles.length - 1; i += 4)
    built(
      ctx,
      poles[i],
      (k, local) => {
        k.paint('#2a2224');
        for (let j = i; j < Math.min(i + 4, poles.length - 1); j++)
          for (const [dx, h] of [
            [-0.9, 8.9],
            [0.9, 8.9],
            [0, 9.4],
          ]) {
            const [a, b] = [poles[j], poles[j + 1]].map(p => local([p.x + Math.cos(p.ry) * dx, p.y + h, p.z - Math.sin(p.ry) * dx]));
            k.cable(a, b, 0.9, 0.028);
          }
      },
      { cast: false, name: 'wires' },
    );

  const lay = ctx.beside(19.3, { side: 1, past: 6 });
  things.add(bus('shule'), { ...lay, ry: lay.ry + 0.12 });
  clear.push([lay.x, lay.z, 9]);
  const deck = ctx.beside(19.72, { side: 1, past: 2 });
  things.add(marshalPost({ n: 4 }), { ...deck, ry: deck.ry - Math.PI / 2 });
  clear.push([deck.x, deck.z, 4]);
  if (!storm)
    grove.people.push(
      ...onlookers(ctx, r, { from: 19.12, to: 19.66, side: 1, rows: 2, fill: 0.75, kind: null }),
      ...onlookers(ctx, r, { from: 20.9, to: 21.12, side: -1, rows: 2, fill: 0.6 }),
    );
  for (const u of [19.08, 19.7])
    for (const side of [-1, 1]) {
      const p = ctx.beside(u, { side, past: 1.2, h: -0.3 });
      things.add(flagPole({ h: 10 }), p);
    }
  things.add(buntingLine({ span: 31, sag: 1.1, seed: 2 }), ctx.beside(19.08, { h: 9.7 }));

  // impala on the grass between road and rails: for a few seconds train, herd and car all run side by side
  await prepare(['impala'], () => ctx.step(0.69));
  herd(ctx, terrain, {
    kind: 'impala',
    count: storm ? 7 : 10,
    path: along(ctx, 18.35, 21, -20.5, 16),
    trigger: 200,
    speed: 27,
    pace: 0.85,
    seed: 15,
    scale: 1.6,
    dust: '#dca468',
  });
  for (let u = 18.2; u < 21; u += 0.1) {
    const p = ctx.beside(u, { d: -20.5 });
    clear.push([p.x, p.z, 4.5]);
  }

  const trees = [
    [17.35, 1, 14, 1.8, 0],
    [18.45, 1, 19, 2, 2],
    [20.2, 1, 15, 1.9, 3],
    [20.75, -1, 9, 1.6, 0],
  ].map(([u, side, past, s, seed]) => ({ ...ctx.beside(u, { side, past, h: -0.3 }), s, seed }));
  for (const t of trees) grove.add('acacia', t.seed, t);
  clear.push(...trees.map(t => [t.x, t.z, 8]));
  return clear;
}

/** Distance along the rails that is level with each metre of road. */
function abreast(track, path) {
  const v = new THREE.Vector3(),
    f = track.constructor.frame(),
    first = track.sAt(16),
    last = track.sAt(22.4),
    step = 10,
    table = [];
  let rail = 500;
  for (let s = first; s <= last; s += step) {
    track.at(s, f);
    let best = 1e9,
      at = rail;
    for (let q = rail; q < rail + 160; q += 4) {
      path.at(q, v);
      const d = (v.x - f.p.x) ** 2 + (v.z - f.p.z) ** 2;
      if (d < best) {
        best = d;
        at = q;
      }
    }
    if (s === first)
      for (let q = 0; q < 1300; q += 4) {
        path.at(q, v);
        const d = (v.x - f.p.x) ** 2 + (v.z - f.p.z) ** 2;
        if (d < best) {
          best = d;
          at = q;
        }
      }
    table.push((rail = at));
  }
  return s => {
    const k = Math.min(table.length - 1.001, Math.max(0, (s - first) / step)),
      i = k | 0;
    return table[i] + (table[i + 1] - table[i]) * (k - i);
  };
}
