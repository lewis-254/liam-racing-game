// The barrel roll. The road turns over once; a tunnel of slow hoops, ribbons that turn with the road and feathers hanging in the air show the way.
import * as THREE from 'three';
import { Track } from '../../track/track.js';
import { propMaterial } from '../kit.js';
import { hoop, hoopMesh, Turning } from './hoops.js';
import { feather } from './feathers.js';
import { onRoad, roadSpot } from './frame.js';
import { crystalCluster } from '../props/flora.js';
import { rng } from '../../core/math.js';
import { GOLD, ROSE, CREAM } from './lap.js';

const FROM = 18.7,
  TO = 26.3,
  SPACING = 44;

export function roll(ctx) {
  const { track } = ctx,
    turning = new Turning(),
    a = track.sAt(FROM),
    b = track.sAt(TO);
  const shapes = [hoop(17, 'petals', GOLD, '#ff6a4d'), hoop(19, 'beads', ROSE, GOLD), hoop(17, 'teeth', '#ff9a4a', ROSE)];
  for (let i = 0, s = a; s < b; i++, s += SPACING) {
    ctx.add(turning.add(onRoad(track, hoopMesh(shapes[i % 3]), s, 0, 4), i % 2 ? 0.22 : -0.16));
  }
  ctx.update(dt => turning.update(dt));

  // threads fixed to the road's own frame: they wind round one another as it turns over
  for (const [d, h, tint] of [
    [-15, 7, GOLD],
    [15, 7, GOLD],
    [-13, -6, ROSE],
    [13, -6, ROSE],
  ])
    for (const twist of [0, 2.1, 4.2]) {
      const place = (s, k) => [d + Math.sin(k * 44 + twist) * 0.8, h + Math.cos(k * 44 + twist) * 0.8 + Math.sin(k * 17) * 1.4];
      ctx.add(strand(track, a - 60, b + 40, place, tint, 0.1));
    }

  const r = rng(41),
    spots = [[], []];
  for (let s = a - 30, i = 0; s < b; s += 5 + r() * 6, i++) {
    // most of them close to the hoops, flat side to the driver, every one tilted its own way
    const angle = r() * 6.283,
      out = 14 + r() * r() * 26;
    const pose = { ry: r() * 1.6 - 0.8, rx: r() * 1.6 - 0.8, rz: r() * 6.283, size: 5 + r() * 6 };
    spots[i % 2].push(roadSpot(track, s, Math.cos(angle) * out, 3 + Math.sin(angle) * out, pose));
  }
  // sparks of Moto, weightless: crystals of gold and rose fire
  const rocks = [];
  for (let i = 0; i < 26; i++) {
    const angle = r() * 6.283,
      out = 24 + r() * 34;
    rocks.push(
      roadSpot(track, a + (b - a) * r(), Math.cos(angle) * out, Math.sin(angle) * out, { ry: r() * 6.283, rx: r() * 6, size: 1 + r() * 2.4 }),
    );
  }
  ctx.field(
    ['gold', 'rose'].map((tone, i) => crystalCluster(i, { tone })),
    rocks,
    { cast: false },
  );
  ['gold', 'rose'].forEach((tint, i) => ctx.field(feather(tint), spots[i], { cast: false, receive: false }));
}

/** A flat ribbon of light that follows the road: place(s, 0..1) gives metres right and up from its middle. */
export function strand(track, from, to, place, tint = CREAM, wide = 0.5) {
  const f = Track.frame(),
    rows = Math.round((to - from) / 5),
    pos = [],
    nor = [],
    col = [],
    fx = [],
    ix = [],
    c = new THREE.Color(tint);
  for (let i = 0; i <= rows; i++) {
    const k = i / rows,
      s = from + (to - from) * k,
      [d, h] = place(s, k),
      w = wide * Math.sin(Math.PI * Math.min(1, Math.max(0, k * 1.02 - 0.01)));
    track.at(track.wrap(s), f);
    for (const v of [-1, 1]) {
      const D = d + v * w * 0.3,
        H = h + v * w;
      pos.push(f.p.x + f.r.x * D + f.u.x * H, f.p.y + f.r.y * D + f.u.y * H, f.p.z + f.r.z * D + f.u.z * H);
      nor.push(f.r.x, f.r.y, f.r.z);
      col.push(c.r, c.g, c.b);
      fx.push(1.7, 0, 0, 0);
    }
    if (i < rows) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  const parts = [
    ['position', pos, 3],
    ['normal', nor, 3],
    ['color', col, 3],
    ['aFx', fx, 4],
  ];
  for (const [name, array, size] of parts) g.setAttribute(name, new THREE.Float32BufferAttribute(array, size));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, propMaterial({ double: true, wind: 0 }));
  m.name = 'strand';
  return m;
}
