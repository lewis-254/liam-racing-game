// The beach road: the start under a kanga gate, sand and lagoon close on the left, a stand full of people on the right, palms leaning in.
import * as B from '../props/structures.js';
import { bus as longBus } from '../props/vehicles.js';
import { live } from '../props/scenes.js';

export function startLine(ctx, R) {
  const m = R.across(0),
    gate = new B.StartGate({ world: 'pwani', width: m.w + 1 });
  ctx.place(gate.group, { x: m.x, y: m.y, z: m.z, ry: m.ry });
  if (ctx.quality.tier !== 'high' && ctx.quality.tier !== 'ultra')
    gate.group.traverse(o => {
      o.castShadow = false;
    });
  ctx.update((dt, t) => gate.update(dt, t));
  ctx.onDispose(() => gate.dispose());
  ctx.on('race:light', ({ n }) => gate.setLights(n));
  ctx.on('race:go', () => gate.setLights(0));
  ctx.on('race:final-lap', () => gate.showFinish(true));
  ctx.on('race:gate', ({ finish }) => gate.showFinish(finish));
  // three stands on the right, just past the line
  const people = [],
    stands = live(ctx, new B.Batch({ name: 'stands' }));
  [0.2, 0.36, 0.52].forEach((at, i) => {
    const st = B.stand({ width: 20, rows: 5, seed: i + 1 }),
      a = R.stand(ctx.track.sAt(at), 1, 20, 3.4),
      c = Math.cos(a.ry),
      q = Math.sin(a.ry);
    stands.add(st, { x: a.x, y: a.y - 0.4, z: a.z, ry: a.ry });
    for (const s of st.seats) people.push({ x: a.x + s.x * c + s.z * q, y: a.y - 0.4 + s.y, z: a.z - s.x * q + s.z * c, ry: a.ry + s.ry });
  });
  people.push(
    ...R.people(26.6, 0.95, 1, { rows: 2, gap: 0.9, past: 0.7, seed: 2 }),
    ...R.people(26.8, 0.3, -1, { rows: 1, gap: 2, past: 0.8, seed: 3 }),
  );
  // a long-distance bus that stopped on the sand with a flat tyre, and never quite left
  const e = R.edge(ctx.track.sAt(2.42), 1, 4.6),
    ground = R.land(e.x, e.z, e.y),
    bus = live(ctx, new B.Batch({ name: 'flat tyre' }));
  bus.add(longBus('mbali', { seed: 3 }), { x: e.x, y: ground - 0.1, z: e.z, ry: m.ry + 0.16, rz: 0.035, color: '#f2efe6' });
  bus.add(B.tyreStack({ high: 2 }), { x: e.x - 2.3, y: ground, z: e.z + 4.4, color: '#ffb21a' });
  for (let i = 0; i < 6; i++)
    people.push({
      x: e.x - 2.4 - (i % 2) * 0.6,
      y: ground,
      z: e.z - 3 + i * 1.15,
      ry: -Math.PI / 2 + i * 0.2,
      action: i % 3 === 0 ? 'wave' : 'idle',
    });
  return people;
}
