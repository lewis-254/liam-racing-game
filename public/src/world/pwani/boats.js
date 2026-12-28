// Everything that floats: dhows sailing beside the causeway, the harbour under the jump, outriggers drawn up on the beach.
import * as THREE from 'three';
import { Batch } from '../props/structures.js';
import { dhow, ngalawa, buoy } from '../props/vehicles.js';
import { live } from '../props/scenes.js';
import { rng } from '../../core/math.js';

/** Closed courses [x, z], the boats that sail them (kind and size), and their speed in metres per second. */
const COURSES = [
  // west of the causeway, close enough to see the crew
  {
    path: [
      [-34, -470],
      [-33, -600],
      [-27, -740],
      [-10, -880],
      [14, -985],
      [-24, -1010],
      [-66, -900],
      [-92, -740],
      [-98, -600],
      [-80, -490],
    ],
    boats: ['tall', 'n', 'big', 'tall', 'n', 'c', 'tall', 'n', 'big', 'n', 'tall', 'c'],
    speed: 4.6,
  },
  // a small round behind the car on the postcard, so that there is always a sail in the picture
  {
    path: [
      [-20, -800],
      [-20, -860],
      [-22, -930],
      [-62, -940],
      [-76, -870],
      [-58, -800],
    ],
    boats: ['big', 'c', 'big', 'c'],
    speed: 2.2,
  },
  {
    path: [
      [-170, -400],
      [-190, -640],
      [-180, -900],
      [-260, -1040],
      [-330, -860],
      [-280, -600],
      [-250, -420],
    ],
    boats: ['big', 'b', 'c', 'big', 'a'],
    speed: 3.6,
  },
  // past the start straight, close to the beach
  {
    path: [
      [-74, 190],
      [-68, 40],
      [-66, -120],
      [-70, -290],
      [-108, -330],
      [-126, -150],
      [-120, 60],
      [-104, 200],
    ],
    boats: ['c', 'n', 'big', 'n', 'c'],
    speed: 3.2,
  },
  // in the bay, east of it
  {
    path: [
      [48, -480],
      [58, -600],
      [70, -740],
      [100, -880],
      [150, -930],
      [230, -900],
      [170, -760],
      [130, -600],
      [90, -500],
    ],
    boats: ['tall', 'n', 'c', 'big', 'n', 'tall', 'c', 'n'],
    speed: 3.8,
  },
  {
    path: [
      [300, -420],
      [420, -470],
      [480, -560],
      [390, -680],
      [360, -860],
      [290, -900],
      [260, -700],
    ],
    boats: ['big', 'a', 'n', 'c'],
    speed: 3,
  },
  // in the cove below the hill
  {
    path: [
      [640, -420],
      [720, -350],
      [790, -370],
      [780, -430],
      [700, -450],
    ],
    boats: ['big', 'c', 'n'],
    speed: 2.4,
  },
  // off the beach of the palm road
  {
    path: [
      [470, -60],
      [400, 40],
      [350, 160],
      [300, 280],
      [200, 326],
      [60, 312],
      [-20, 290],
      [-10, 400],
      [260, 400],
      [420, 260],
      [500, 60],
    ],
    boats: ['big', 'c', 'n', 'big', 'n', 'c', 'big'],
    speed: 3,
  },
  // through the harbour channel, under the jump, and out to sea
  {
    path: [
      [540, -470],
      [612, -352],
      [666, -262],
      [690, -196],
      [700, -90],
      [760, 60],
      [800, 240],
      [740, 120],
      [716, -90],
      [702, -188],
      [684, -250],
      [634, -340],
    ],
    boats: ['b', 'c', 'big', 'a', 'b', 'c'],
    speed: 3.4,
  },
];
/** Boats at anchor: [x, z, heading, kind]. */
const ANCHORED = [
  [-52, 30, 0.5, 'm2'],
  [-50, -170, 2.6, 'm1'],
  [62, 296, 1.2, 'm2'],
  [-52, 232, 0.3, 'm1'],
  [676, -96, 0.4, 'm1'],
  [724, -128, 1.2, 'm2'],
  [752, -60, -0.4, 'm1'],
  [668, -30, 2, 'o'],
  [706, -20, 0.9, 'm2'],
  [650, -330, 2.4, 'o'],
  [748, -340, 0.6, 'm1'],
  [772, -396, 2.2, 'm2'],
  [716, -432, 1, 'o'],
  [380, -290, 2, 'm2'],
  [448, -300, 0.4, 'm1'],
  [408, -800, 1, 'm1'],
  [396, -744, 0.3, 'o'],
  [388, -720, 0.5, 'o'],
  [404, -690, 1.9, 'm2'],
  [440, -640, 1.2, 'o'],
  [446, -880, 2.6, 'm2'],
];
/** Two old traders lying under the jump with their sails up: the tips stand higher than the road. */
const GIANTS = [
  [671, -276, -2.756],
  [701, -199, 0.367],
];
/** Outriggers on the sand beside the start: [control point, metres past the left wall, turn]. */
const BEACHED = [
  [0.26, 6, 1.3],
  [0.42, 7, 1.7],
  [0.7, 6, 1.45],
  [1.05, 7.5, 1.2],
  [1.42, 6, 1.8],
  [1.8, 7, 1.4],
  [2.3, 6.5, 1.6],
  [25.15, 4.4, 1.2],
  [25.4, 5, 1.9],
  [25.65, 4.2, 1.7],
];

export function boats(ctx, R) {
  const kinds = {
    a: dhow({ seed: 1 }),
    b: dhow({ seed: 2, size: 1.15 }),
    c: dhow({ seed: 3, size: 1.45 }),
    big: dhow({ seed: 4, size: 1.8 }),
    tall: dhow({ seed: 7, size: 2.5 }),
    n: ngalawa({ seed: 1 }),
    o: ngalawa({ seed: 2, state: 'moored' }),
    m1: dhow({ seed: 5, state: 'moored' }),
    m2: dhow({ seed: 6, state: 'moored', size: 1.3 }),
  };
  const fleet = live(ctx, new Batch({ moving: true, name: 'boats' })),
    r = rng(5),
    sailing = [],
    p = new THREE.Vector3(),
    q = new THREE.Vector3();
  for (const c of COURSES) {
    const curve = new THREE.CatmullRomCurve3(
        c.path.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        true,
        'centripetal',
      ),
      length = curve.getLength();
    curve.arcLengthDivisions = 300;
    c.boats.forEach((k, i) =>
      sailing.push({ curve, length, speed: c.speed, u: (i + 1 + r.range(-0.15, 0.15)) / c.boats.length, item: fleet.add(kinds[k], { y: 0 }) }),
    );
  }
  const still = live(ctx, new Batch({ name: 'boats at anchor' }));
  for (const [x, z, ry, k] of ANCHORED) still.add(kinds[k], { x, y: 0, z, ry });
  const giant = dhow({ seed: 7, size: 2.8 });
  for (const [x, z, ry] of GIANTS) still.add(giant, { x, y: 0, z, ry, s: 1.25 });
  // a big dhow hauled up on the sand of the last bend
  const up = R.edge(ctx.track.sAt(25.05), -1, 11);
  still.add(kinds.m2, { x: up.x, y: R.land(up.x, up.z, 1) + 0.5, z: up.z, ry: 1.9, rz: 0.06 });
  for (const [at, past, turn] of BEACHED) {
    const a = R.edge(ctx.track.sAt(at), -1, past);
    still.add(kinds.o, { x: a.x, y: R.land(a.x, a.z, 1) + 0.22, z: a.z, ry: turn, rz: 0.03 });
  }
  ctx.update((dt, t) => {
    for (const b of sailing) {
      const u = (b.u + (t * b.speed) / b.length) % 1;
      b.curve.getPointAt(u, p);
      b.curve.getPointAt((u + 3 / b.length) % 1, q);
      b.item.x = p.x;
      b.item.z = p.z;
      b.item.ry = Math.atan2(p.x - q.x, p.z - q.z);
    }
  });
  return sailing;
}
