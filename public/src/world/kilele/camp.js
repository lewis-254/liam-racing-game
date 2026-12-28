// The camps of the keepers of the fires: glowing tents, logs to sit on, a kettle, and people who will never let one go out.
import * as THREE from 'three';
import { PaintKit, LightPools, Batch, structMaterial, solid, prop } from '../props/signs.js';
import { live } from '../props/scenes.js';
import { rng } from '../../core/math.js';
import { campers } from './folk.js';
import { within } from './near.js';

/** Where the camps are: the game's own fires, and how far outside the wall each camp fire burns. */
export const CAMPS = [
  { at: 6.62, side: 1, past: 8, tents: ['#ff6a4d', '#ffb21a'] },
  { at: 14.3, side: -1, past: 8, tents: ['#12b5ae', '#ff6a4d'] },
  { at: 20.6, side: -1, past: 9, tents: ['#ffb21a', '#e0301f', '#12b5ae'] },
  { at: 24.3, side: 1, past: 8, tents: ['#6a4be0', '#ff6a4d'] },
];

/** A dome tent with a lamp inside: at night the whole cloth shines. */
export function tent(color, { r = 2 } = {}) {
  const draw = lod => k => {
    const n = lod ? 8 : 14,
      dome = new THREE.SphereGeometry(r, n, lod ? 4 : 7, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.scale(1, 0.78, 1.25);
    k.paint(color, { glow: -1.15, gloss: 0.1 }).geo(dome);
    if (lod) return;
    for (const a of [-0.8, 0, 0.8]) {
      const rib = [];
      for (let i = 0; i <= 10; i++) {
        const t = (Math.PI * i) / 10;
        rib.push([Math.cos(t) * r * 1.01 * Math.cos(a * 0.6), Math.sin(t) * r * 0.8, Math.sin(a) * r * 0.95 * Math.sin(t)]);
      }
      k.paint('#2a2833', { glow: 0 }).tube(rib, 0.035, { sides: 4 });
    }
    // the open door, with the warm inside showing, and snow heaped round the foot
    k.paint('#fff0c4', { glow: -3.4 }).slab(
      [
        [-0.55, 0],
        [0.55, 0],
        [0.42, 0.75],
        [0, 1.12],
        [-0.42, 0.75],
      ],
      0.05,
      { z: r * 1.13, rx: -0.42 },
    );
    k.paint('#dfe8f6', { gloss: -0.2 }).torus(r * 1.08, 0.26, { rx: Math.PI / 2, y: 0.02, seg: 14, sides: 5 });
  };
  return prop(
    [
      [draw(0), 90],
      [draw(1), 420],
    ],
    { material: structMaterial({ double: true }) },
  );
}

/** Everything round one fire except the tents and the people: stones, logs, kettle, lanterns, skis of firewood. */
function hearth(seed) {
  const k = new PaintKit(),
    r = rng(seed * 17 + 5);
  k.paint('#4b454c', { gloss: -0.6 }).cyl(2.5, 2.8, 0.1, { y: -0.02, seg: 18 }); // trodden ash and snow
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    k.paint(r.pick(['#5d5961', '#6d6870', '#4a464f']), { gloss: -0.7 }).block(0.44, 0.3, 0.34, {
      b: 0.08,
      x: Math.cos(a) * 0.8,
      z: Math.sin(a) * 0.8,
      y: 0,
      ry: -a,
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    k.paint('#ff7a24', { glow: 2.2 }).tube(
      [
        [Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62],
        [Math.cos(a) * 0.06, 0.72, Math.sin(a) * 0.06],
      ],
      [0.09, 0.05],
      { sides: 5 },
    );
  }
  // a kettle on three sticks
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.5;
    k.paint('#4a3122').tube(
      [
        [Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05],
        [0, 1.9, 0],
      ],
      0.035,
      { sides: 4 },
    );
  }
  k.paint('#2a2a30', { gloss: 0.5 }).ball(0.2, { y: 1.12, seg: 10 }).cyl(0.02, 0.02, 0.62, { y: 1.3, seg: 4 });
  // logs to sit on
  for (const a of [0.7, 2.5, 4.2]) {
    k.group({ ry: a }, () => {
      k.paint('#6b4a30', { gloss: -0.6 }).cyl(0.24, 0.26, 2.1, { x: -1.05, z: 2.5, y: 0.24, rz: -Math.PI / 2, seg: 9 });
      k.paint('#c9a676').cyl(0.2, 0.2, 0.02, { x: 1.06, z: 2.5, y: 0.24, rz: -Math.PI / 2, seg: 9 });
    });
  }
  // firewood under a cloth of snow
  for (let i = 0; i < 14; i++)
    k.paint(r.pick(['#8a5a34', '#7a4c2c', '#9a6a3c'])).cyl(0.12, 0.13, 1.1, {
      x: 3.6 + (i % 5) * 0.25 - 0.55,
      y: 0.13 + Math.floor(i / 5) * 0.24,
      z: -1.6,
      rx: Math.PI / 2,
      seg: 6,
    });
  // a lantern on a pole
  k.paint('#5a3c28')
    .cyl(0.05, 0.07, 2.7, { x: -3.2, z: 1.2, seg: 6 })
    .tube(
      [
        [-3.2, 2.6, 1.2],
        [-2.6, 2.75, 1.2],
      ],
      0.035,
      { sides: 4 },
    );
  k.paint('#ffb04a', { glow: -6 }).cyl(0.13, 0.1, 0.36, { x: -2.62, y: 2.22, z: 1.2, seg: 8 });
  return k.build();
}

export function camps(ctx) {
  const people = [],
    pools = [],
    fires = [],
    spots = new Map();
  CAMPS.forEach((c, i) => {
    const p = ctx.beside(c.at, { side: c.side, past: c.past });
    within(ctx, ctx.place(solid(hearth(i + 1), structMaterial()), { x: p.x, y: p.y, z: p.z, ry: p.ry + i }), 260);
    // seen from the road: out is away from it, fwd is the way the cars drive
    const out = [Math.cos(p.ry) * c.side, -Math.sin(p.ry) * c.side],
      fwd = [-Math.sin(p.ry), -Math.cos(p.ry)];
    const put = (a, b) => {
      const x = p.x + out[0] * a + fwd[0] * b,
        z = p.z + out[1] * a + fwd[1] * b;
      return { x, z, y: ctx.world.terrain.heightAt(x, z) };
    };
    const face = q => Math.atan2(p.x - q.x, p.z - q.z);
    c.tents.forEach((color, k) => {
      const q = put([4.6, 5.4, 1][k], [3.4, -2.8, 8.4][k]);
      (spots.get(color) || spots.set(color, []).get(color)).push({ ...q, y: q.y - 0.1, ry: face(q) + (k - 0.5) * 0.5, s: 1.1 + 0.1 * (k % 2) });
      pools.push({ ...q, w: 10, l: 10, color, power: 0.35 });
    });
    [
      ['sit', 2.4, 0.9],
      ['warm', 1.2, 2.1],
      ['warm', -0.6, -2.3],
      ['mug', 3.1, -1.9],
      ['sit', 2.1, -1.2],
      ['mug', 0.4, 3.2],
    ].forEach(([pose, a, b], k) => {
      if (k === 5 && i % 2) return;
      const q = put(a, b);
      people.push({ ...q, y: p.y, pose, ry: face(q) });
    });
    pools.push(
      { x: p.x, y: p.y + 0.02, z: p.z, w: 27, l: 27, color: '#ff8a3a', power: 0.85 },
      { x: p.x, y: p.y + 0.06, z: p.z, w: 9, l: 9, color: '#ffb060', power: 0.9 },
    );
    fires.push(new THREE.Vector3(p.x, p.y, p.z));
  });
  const batch = new Batch({ name: 'camps' });
  for (const [color, list] of spots) batch.addAll(tent(color), list);
  campers(batch, people);
  live(ctx, batch);
  ctx.add(new LightPools(pools).group);
  burn(ctx, fires);
  return fires;
}

/** Flames, sparks and a moving light at whichever fires are near. */
function burn(ctx, fires) {
  const r = rng(71);
  let next = 0;
  ctx.update((dt, t, { player }) => {
    if (!ctx.fx) return;
    next -= dt;
    const puff = next <= 0;
    if (puff) next = 0.05;
    for (const f of fires) {
      if (player && f.distanceToSquared(player.pos) > 200 * 200) continue;
      ctx.fx.lamp?.(f.x, f.y + 1.6, f.z, 1, 0.52, 0.18, 70 + 14 * Math.sin(t * 9 + f.x));
      if (!puff) continue;
      ctx.fx.spawn('flame', f.x + r.range(-0.3, 0.3), f.y + 0.45, f.z + r.range(-0.3, 0.3), 0, 2.3, 0, { size: 1.15, life: 0.75 });
      if (r() < 0.3) ctx.fx.spawn('ember', f.x, f.y + 1, f.z, r.range(-1, 1), r.range(2.5, 5), r.range(-1, 1), { life: 1.5 });
    }
  });
}
