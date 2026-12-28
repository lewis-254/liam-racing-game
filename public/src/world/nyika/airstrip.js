// The airstrip: a red runway beside the road, a windsock, a parked bush plane and another that takes off beside you; then a wind
// pump with buffalo round the trough.
import * as THREE from 'three';
import { waterTower, WindPump, windsock, downwind, roadSign, stall } from '../props/structures.js';
import { graniteBoulder } from '../props/flora.js';
import { car } from '../props/vehicles.js';
import { prepare } from '../props/fauna.js';
import { herd, along, built, facing, between, batchFor } from './tools.js';
import { bushPlane } from './things.js';

const STRIP = { from: 14.62, to: 15.95, past: 19 }; // the runway lies left of the road, this far outside the wall
const PLANE = 1.9; // bigger than life, so that it reads from a car

export async function airstrip(ctx, terrain, grove) {
  const storm = ctx.variant === 'storm',
    things = batchFor(ctx, 'airstrip'),
    clear = [];
  const put = (prop, at, where, turn = 0, size = 1) => {
    const p = ctx.beside(at, where);
    things.add(prop, { ...p, ry: p.ry + turn, s: size });
    clear.push([p.x, p.z, 6]);
    return p;
  };

  runway(ctx, terrain);
  put(waterTower({ seed: 1 }), 15.86, { side: -1, past: 6 }, 0, 1.3);
  put(roadSign({ name: 'sign:uwanja', w: 4.6 }), 14.78, { side: -1, past: 3 }, 0.35);
  const sock = ctx.beside(14.66, { side: -1, past: 6 });
  things.add(windsock({ h: 8 }), { ...sock, ry: downwind(), s: 1.4 });
  put(car('pickup', { seed: 3 }), 15.26, { side: -1, past: 5 }, 1.9);
  const shade = put(stall({ seed: 4 }), 15.14, { side: -1, past: 4.5 }, Math.PI / 2);

  // one plane stands, one flies
  const parked = bushPlane(),
    p = ctx.beside(15.5, { side: -1, past: 7, h: 0.05 });
  parked.group.position.set(p.x, p.y, p.z);
  parked.group.rotation.y = p.ry + 0.9;
  parked.group.scale.setScalar(PLANE * 0.8);
  ctx.add(parked.group);
  clear.push([p.x, p.z, 9]);
  if (!storm)
    grove.people.push(
      ...[
        [1.6, 2.2, 'vendor'],
        [-1.4, 2.6, 'man'],
        [0.2, 3.4, 'child'],
        [2.6, 3, 'child'],
      ].map(([x, z, kind], i) => {
        const q = { x: shade.x + x, y: 0, z: shade.z + z };
        q.y = terrain.heightAt(q.x, q.z);
        return { ...q, ry: facing(q, ctx.beside(15.1, { d: 0 })), kind, action: i > 1 ? 'wave' : null };
      }),
    );
  takeoff(ctx, terrain);

  // the wind pump: its wheel turns, the trough is full, and everybody has come to drink
  const pump = ctx.beside(16.42, { side: -1, past: 15 }),
    wheel = new WindPump();
  wheel.group.position.set(pump.x, pump.y, pump.z);
  wheel.group.rotation.y = pump.ry + Math.PI / 2;
  ctx.add(wheel.group);
  ctx.update((dt, t) => wheel.update(dt, t));
  ctx.onDispose(() => wheel.dispose());
  clear.push([pump.x, pump.z, 15]);
  await prepare(['buffalo', 'gazelle'], () => ctx.step(0.68));
  if (storm)
    herd(ctx, terrain, {
      kind: 'buffalo',
      count: 9,
      path: along(ctx, 15.9, 17.6, -31, 12),
      trigger: 170,
      speed: 10,
      pace: 0.4,
      seed: 4,
      dust: '#cf9a58',
    });
  else {
    herd(ctx, terrain, { kind: 'buffalo', count: 11, area: { x: pump.x + 3, z: pump.z + 4, r: 12 }, seed: 4 });
    const lawn = ctx.beside(16.2, { side: 1, past: 26 });
    herd(ctx, terrain, { kind: 'gazelle', extra: true, count: 12, area: { x: lawn.x, z: lawn.z, r: 18 }, seed: 11 });
  }
  const shadeTree = ctx.beside(16.05, { side: 1, past: 9, h: -0.3 });
  grove.add('acacia', 2, { ...shadeTree, s: 1.9 });
  clear.push([shadeTree.x, shadeTree.z, 9]);
  for (let u = STRIP.from; u < STRIP.to; u += 0.09) {
    const q = ctx.beside(u, { side: -1, past: STRIP.past });
    clear.push([q.x, q.z, 11]);
  }
  return clear;
}

/** Bare graded earth, white stones down both edges. */
function runway(ctx, terrain) {
  const n = ctx.noise(8),
    pale = new ctx.THREE.Color('#e0b184'),
    edge = new ctx.THREE.Color('#c98a56'),
    marks = [];
  const mid = ctx.beside((STRIP.from + STRIP.to) / 2, { side: -1, past: STRIP.past });
  built(
    ctx,
    mid,
    (k, local) => {
      const rows = 46,
        cols = [-7.5, -6, -2, 2, 6, 7.5],
        at = (i, d) => {
          const p = ctx.beside(STRIP.from + ((STRIP.to - STRIP.from) * i) / rows, { side: -1, past: STRIP.past + d });
          return local([p.x, terrain.heightAt(p.x, p.z) + (Math.abs(d) > 7 ? -0.1 : 0.09), p.z]);
        };
      for (let i = 0; i < rows; i++)
        for (let c = 0; c < cols.length - 1; c++) {
          k.paint(
            '#' +
              pale
                .clone()
                .lerp(edge, c === 0 || c === 4 ? 0.8 : 0.25 + 0.3 * n.fbm(i * 0.4, c))
                .getHexString(),
            { gloss: -0.6 },
          );
          const a = at(i, cols[c]),
            b = at(i, cols[c + 1]),
            d = at(i + 1, cols[c]),
            e = at(i + 1, cols[c + 1]);
          k.quad(b, a, d, e, { two: true });
        }
    },
    { cast: false, name: 'runway' },
  );
  for (let i = 0; i < 24; i++)
    for (const d of [-7, 7]) {
      const p = ctx.beside(STRIP.from + ((STRIP.to - STRIP.from) * i) / 23, { side: -1, past: STRIP.past + d });
      marks.push({ ...p, s: 0.2, ry: i * 1.7 });
    }
  const white = graniteBoulder(0);
  for (const l of white.lods) {
    const c = l.geometry.attributes.color;
    for (let i = 0; i < c.count; i++) {
      const v = Math.min(1, 0.55 + c.getX(i) * 0.9);
      c.setXYZ(i, v, v * 0.97, v * 0.9);
    }
  }
  ctx.field(white, marks, { cast: false, cell: 120 });
}

/** How far the plane has rolled or flown (metres) by the time the player is there: it leaves the ground beside you and crosses
 *  the road ahead. */
const CUES = [
  [13.5, 0],
  [14.1, 40],
  [14.55, 125],
  [14.9, 215],
  [15.4, 360],
  [16, 540],
  [16.6, 760],
];

/** A plane that runs down the strip as the player arrives, lifts off beside the car and climbs away over the railway. It dips its
 *  wings at a horn. */
function takeoff(ctx, terrain) {
  const plane = bushPlane(),
    { track } = ctx,
    start = track.sAt(13.3),
    P = [],
    v = new THREE.Vector3(),
    w = new THREE.Vector3();
  for (const u of [14.64, 14.95, 15.3, 15.62]) {
    const p = ctx.beside(u, { side: -1, past: STRIP.past });
    P.push(new THREE.Vector3(p.x, terrain.heightAt(p.x, p.z) + 0.1, p.z));
  }
  const end = P.at(-1),
    cue = CUES.map(([at, m]) => [track.sAt(at), m]),
    rise = [
      [50, 5, 4],
      [110, 14, 20],
      [210, 30, 62],
      [380, 58, 150],
      [760, 130, 420],
      [1300, 230, 900],
    ];
  for (const [x, y, z] of rise) P.push(new THREE.Vector3(end.x + x, end.y + y, end.z + z));
  const route = new THREE.CatmullRomCurve3(P, false, 'centripetal'),
    L = route.getLength();
  route.arcLengthDivisions = 400;
  plane.group.scale.setScalar(PLANE);
  let at = 0,
    speed = 0,
    dip = 0,
    roll = 0;
  plane.group.rotation.order = 'YXZ';
  ctx.add(plane.group);
  ctx.on('car:horn', () => {
    dip = 1.6;
  });
  ctx.update((dt, t, { player }) => {
    const s = player ? player.s : 0,
      gone = track.gap ? track.gap(start, s) : s - start;
    if (gone > 0 && s < cue.at(-1)[0]) speed += (Math.min(110, Math.max(0, (between(cue, s) - at) * 2.4)) - speed) * (1 - Math.exp(-4 * dt));
    else if (gone < 0 || gone > 1700) {
      at = speed = 0;
    } else speed += (55 - speed) * (1 - Math.exp(-0.5 * dt));
    at = Math.min(L - 2, at + speed * dt);
    plane.group.visible = at < L - 4;
    route.getPointAt(at / L, v);
    route.getPointAt(Math.min(1, (at + 9) / L), w);
    plane.group.position.copy(v);
    w.sub(v);
    const yaw = Math.atan2(-w.x, -w.z);
    dip = Math.max(0, dip - dt);
    roll += (Math.sin(t * 9) * 0.4 * Math.min(1, dip * 2) - roll) * Math.min(1, dt * 9);
    plane.group.rotation.set(Math.atan2(w.y, Math.hypot(w.x, w.z)) + (at < 1 ? 0.02 : 0), yaw, roll);
    plane.update(dt, 16 + speed);
    if (speed > 6 && v.y < end.y + 2)
      ctx.fx?.spawn('dust', v.x, v.y + 0.3, v.z, -w.x * 0.2, 0.8, -w.z * 0.2, { size: 2.4, life: 1.8, color: '#dca468', spread: 1.2 });
  });
}
