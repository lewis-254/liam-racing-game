// The way home. A paper lantern as tall as a house hangs in the middle of the last bend, its children climb out of the cloud
// all round it, and strings of them arch over the road from the last leap to the grid.
import * as THREE from 'three';
import { Kit, propMaterial } from '../kit.js';
import { Track } from '../../track/track.js';
import { lanterns, garland } from './lanterns.js';
import { cloudIsle } from './clouds.js';
import { roadMatrix } from './frame.js';
import { quality } from '../../core/quality.js';
import { GOLD, ROSE, CREAM } from './lap.js';

const HOME = { x: 22, z: 172, tall: 26, above: 7 }; // the middle of the bend; the lantern's foot above the road
const ARCHES = [31.1, 31.6, 32.15, 32.75, 34.7, 35.1]; // control points
const ARCH = { across: 17, top: 15.5, count: quality.tier === 'high' ? 17 : 13 }; // metres to each foot and over the middle of the road
const POSTS = { from: 32.95, to: 34.35, every: 22, past: 4.6, heights: [1.4, 4, 6.6, 9.2] }; // the outside of the bend
const SWARM = 220,
  EARSHOT = 240;
const FRUGAL = quality.tier === 'low'; // every second arch and no posts

/** One unit tall, hanging point at the top. Gold below where the flame is, rose above, with a kanga border round its belly. */
function greatLantern() {
  const k = new Kit(),
    gold = new THREE.Color(GOLD),
    rose = new THREE.Color(ROSE),
    pale = new THREE.Color('#fff3d0');
  const paper = [
    [0.1, 0.06],
    [0.2, 0.1],
    [0.3, 0.2],
    [0.36, 0.36],
    [0.37, 0.52],
    [0.33, 0.7],
    [0.25, 0.84],
    [0.15, 0.93],
    [0.09, 0.96],
  ];
  k.paint(GOLD, { glow: 0.8 }).lathe(paper, { seg: 28 });
  k.shade((x, y, z, nx, ny, nz, c) => {
    // twelve gores, the light strongest low down
    const gore = 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 12);
    c.copy(gold)
      .lerp(rose, THREE.MathUtils.smoothstep(y, 0.3, 0.9) * 0.75 + gore * 0.25)
      .lerp(pale, (1 - gore) * 0.22 * (1 - y));
  });
  // bamboo hoops, as on a real one
  k.paint(CREAM, { glow: 1.6 });
  for (const [r, y] of [
    [0.3, 0.2],
    [0.37, 0.44],
    [0.33, 0.7],
    [0.2, 0.89],
  ])
    k.torus(r + 0.004, 0.006, { y, rx: Math.PI / 2, seg: 28, sides: 4 });
  for (let i = 0; i < 14; i++) {
    k.group({ ry: (i / 14) * 6.283 }, () =>
      k.slab(
        [
          [0, 0.525],
          [0.028, 0.57],
          [0, 0.615],
          [-0.028, 0.57],
        ],
        0.01,
        { z: 0.368 },
      ),
    );
  }
  // cap, foot and tassel
  k.paint('#ff9a4a', { glow: 0.7 }).cyl(0.07, 0.1, 0.05, { y: 0.955, seg: 12 }).cyl(0.11, 0.09, 0.05, { y: 0.02, seg: 12 });
  k.paint(CREAM, { glow: 1.2 }).cyl(0.008, 0.008, 0.2, { y: -0.18, seg: 5 });
  k.paint(ROSE, { glow: 0.9 }).ball(0.035, { y: -0.2, seg: 8, rows: 5 }).cone(0.05, 0.16, { y: -0.24, rx: Math.PI, seg: 8 });
  return k.build();
}

/** A string of lanterns over the road, like a rainbow: feet in the cloud on both sides, the middle high over the cars. */
function arch(track, s) {
  const spots = [],
    m = new THREE.Matrix4();
  for (let i = 0; i < ARCH.count; i++) {
    const k = (i / (ARCH.count - 1)) * 2 - 1,
      e = roadMatrix(track, s, k * ARCH.across, ARCH.top - k * k * (ARCH.top + 1.5), m).elements;
    spots.push([e[12], e[13], e[14]]);
  }
  return spots;
}

/** Lanterns one above the other, like lamp posts without the post: they draw the outside of the last bend. */
function posts(track) {
  const spots = [],
    m = new THREE.Matrix4();
  for (let s = track.sAt(POSTS.from); s < track.sAt(POSTS.to); s += POSTS.every) {
    const d = -(track.wl[Math.floor(s)] + POSTS.past);
    for (const h of POSTS.heights) {
      const e = roadMatrix(track, s, d, h, m).elements;
      spots.push([e[12], e[13], e[14]]);
    }
  }
  return spots;
}

export function wayHome(ctx) {
  const { track } = ctx,
    frame = Track.frame(),
    road = track.at(track.sAt(33.5), frame).p.y,
    foot = road + HOME.above;
  const great = new THREE.Mesh(greatLantern(), propMaterial({ wind: 0, rough: 0.6 }));
  great.name = 'great lantern';
  great.position.set(HOME.x, foot, HOME.z);
  great.scale.setScalar(HOME.tall);
  ctx.add(great);
  ctx.field([cloudIsle(4)], [{ x: HOME.x, y: road - 9, z: HOME.z, s: 30 }], { cast: false, receive: false });

  // the small ones: most of them round the great lantern, the others along both sides of the road
  const from = track.sAt(30.6),
    to = track.sAt(35.2);
  lanterns(ctx, {
    count: SWARM,
    seed: 17,
    rise: 95,
    seconds: 34,
    size: [1, 2.1],
    home: r => {
      if (r() < 0.45) {
        const a = r() * 6.283,
          out = 11 + r() * 21;
        return [HOME.x + Math.cos(a) * out, road - 12 - r() * 8, HOME.z + Math.sin(a) * out];
      }
      const at = track.at(from + r() * (to - from), frame),
        d = (r() < 0.5 ? -1 : 1) * (15 + r() * r() * 60);
      return [at.p.x + at.r.x * d, at.p.y - 10 - r() * 14, at.p.z + at.r.z * d];
    },
  });
  const arches = ARCHES.filter((at, i) => !FRUGAL || i % 2 === 0).flatMap(at => arch(track, track.sAt(at)));
  garland(ctx, arches, { size: 2 });
  if (!FRUGAL) garland(ctx, posts(track), { size: 1.7, rose: 4, seed: 11 });

  // it hangs there breathing, and swells when somebody sounds a horn
  let swell = 0;
  ctx.on('car:horn', ({ car }) => {
    if (Math.hypot(car.pos.x - HOME.x, car.pos.z - HOME.z) < EARSHOT) swell = 1;
  });
  ctx.update((dt, time) => {
    swell = Math.max(0, swell - dt * 1.2);
    great.position.y = foot + Math.sin(time * 0.5) * 1.2;
    great.rotation.y = time * 0.08;
    great.scale.setScalar(HOME.tall * (1 + 0.1 * Math.sin(swell * Math.PI) ** 2));
  });
}
