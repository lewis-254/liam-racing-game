// The roundabout and its monument: three bronze wings closing round a golden egg, lit from below, with the evening traffic going round it.
import * as THREE from 'three';
import * as B from '../props/structures.js';
import * as V from '../props/vehicles.js';
import { prop } from '../props/signs.js';
import { live, roadside } from '../props/scenes.js';
import { FLORA } from '../props/flora.js';
import { TAU } from '../../core/math.js';
import { nightGarden } from './nightgarden.js';

const AT = 15.2,
  SIDE = 1,
  PAST = 19,
  RING = 13.5;

const middle = ctx => {
  const R = roadside(ctx),
    p = R.edge(ctx.track.sAt(AT), SIDE, PAST);
  return { x: p.x, y: p.y, z: p.z };
};

/** What the market street must leave free. */
export const roundaboutGround = ctx => ({ ...middle(ctx), r: 32 });

/** And before it, on the inside of the bend: the corner houses would hide the monument until you are beside it. */
export const roundaboutView = ctx =>
  [
    [14.72, 17, 21],
    [14.93, 12, 23],
  ].map(([at, past, r]) => {
    const p = roadside(ctx).edge(ctx.track.sAt(at), SIDE, past);
    return { x: p.x, z: p.z, r };
  });

export async function roundabout(ctx) {
  const m = middle(ctx),
    batch = new B.Batch({ name: 'roundabout', cast: false });
  batch.add(prop([[k => island(k), 900]]), { ...m, y: m.y - 0.05 });
  live(ctx, batch);
  await ctx.step(0.47);

  // the way there stays low, warm and full of people
  await nightGarden(ctx, { from: 14.5, to: 14.98, side: SIDE, seed: 34 });

  // small trees round the lawn
  const trees = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * TAU + 0.5;
    return { x: m.x + Math.sin(a) * 7.6, y: m.y + 0.3, z: m.z + Math.cos(a) * 7.6, ry: i, s: 0.42 };
  });
  ctx.field(FLORA.bougainvillea(1), trees, { cast: false, reach: 0.6 });

  // traffic going round, slowly
  const fleet = new V.Fleet({ pools: 16, cast: false, reach: 0.8 }),
    r = ctx.rng(8);
  const cars = [V.matatu('simba'), V.car('saloon', { taxi: true }), V.tukTuk({ seed: 2 }), V.boda('pair'), V.car('hatch'), V.van({ seed: 1 })].map(
    (p, i) => ({ item: fleet.add(p, { x: m.x, y: m.y + 0.02, z: m.z, ry: 0, color: r.pick(V.CAR_COLORS) }), phase: (i / 6) * TAU }),
  );
  ctx.add(fleet.group);
  ctx.update((dt, time, info) => {
    for (const { item, phase } of cars) {
      const a = phase - time * 0.42; // they drive on the left, so clockwise seen from above
      item.x = m.x + Math.sin(a) * (RING + 2.2);
      item.z = m.z + Math.cos(a) * (RING + 2.2);
      item.ry = a + Math.PI / 2 + Math.PI;
    }
    fleet.update(info.cameras);
  });
  ctx.onDispose(() => fleet.dispose());

  // the egg, turning, with the light of the lamps on it
  const egg = new THREE.Mesh(
    new THREE.SphereGeometry(2.7, 28, 20).scale(1, 1.3, 1),
    new THREE.MeshStandardMaterial({ color: '#ffc23a', metalness: 0.85, roughness: 0.24, emissive: '#ffb030', emissiveIntensity: 1.7 }),
  );
  egg.position.set(m.x, m.y + 16.6, m.z);
  ctx.add(egg);
  ctx.update((dt, time) => {
    egg.material.emissiveIntensity = 1.7 + 0.4 * Math.sin(time * 1.3);
  });
}

/** Kerb, road, lawn, plinth, and the three wings. */
function island(k) {
  k.paint('#2c2a35', { gloss: 0.6 }).cyl(RING + 5.4, RING + 5.4, 0.14, { y: 0.02, seg: 40 });
  k.paint('#fffdf6', { glow: -0.25 });
  for (let i = 0; i < 20; i++)
    k.box(0.2, 0.02, 1.5, {
      x: Math.sin((i / 20) * TAU) * (RING + 2.3),
      y: 0.11,
      z: Math.cos((i / 20) * TAU) * (RING + 2.3),
      ry: (i / 20) * TAU + Math.PI / 2,
    });
  for (let i = 0; i < 36; i++) {
    const a = ((i + 0.5) / 36) * TAU;
    k.paint(i % 2 ? '#ff9a3d' : '#fffdf6', { glow: -0.3 }).box(2.28, 0.5, 0.5, { x: Math.sin(a) * 13, y: 0.2, z: Math.cos(a) * 13, ry: a });
  }
  k.paint('#2f5a3a').cyl(12.8, 12.8, 0.5, { y: 0.15, seg: 36 });
  k.paint('#b9ab98', { gloss: -0.5 }).cyl(5.6, 6, 0.9, { y: 0.7, seg: 30 }).cyl(4.2, 4.6, 0.8, { y: 1.5, seg: 30 });
  k.paint('#ffb45a', { glow: 2.4 })
    .torus(5.7, 0.09, { y: 1.18, rx: Math.PI / 2, seg: 40, ring: 5 })
    .torus(4.3, 0.08, { y: 1.92, rx: Math.PI / 2, seg: 36, ring: 5 });
  // each wing: a tall curved blade of feathers that leans out, then in over the egg
  for (let w = 0; w < 3; w++)
    k.group({ ry: (w / 3) * TAU + 0.35 }, () => {
      for (let f = 0; f < 6; f++) {
        const t = f / 5,
          reach = 4.3 + t * 2,
          top = 27 - t * 9,
          lean = 0.5 + t * 0.24;
        const path = [
          [Math.sin(t * 0.8) * 1.1, 1.8, 2.2 + t * 0.5],
          [Math.sin(t * 0.9) * 2.8, 8.6, reach + 1.3],
          [Math.sin(t) * 4, top * 0.72, reach],
          [Math.sin(t) * 3.4, top, reach * lean - 1.3],
        ];
        k.paint(['#d98a3a', '#a85a28', '#f0b050'][f % 3], { gloss: 0.8, glow: 0.4 }).tube(path, u => 0.62 * (1 - u * 0.82), { seg: 6 });
      }
    });
  // lamps in the plinth throw their light up the bronze and let it fade
  k.lamplight(0, 5, 0, { r: 28, k: 1.5, both: true });
}
