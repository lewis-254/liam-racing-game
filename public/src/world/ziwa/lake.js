// The lake. One sheet of water that also covers the road where the road runs through it, so there is no edge to see.
import * as THREE from 'three';
import { smooth, lerp } from '../../core/math.js';
import { Track } from '../../track/track.js';
import { LEVEL, WET, unmirrored } from './where.js';

const APRON = 30; // metres beyond the wall over which the tilt of the road melts into the level lake
const LANDING = 60; // metres at each end of a wet stretch where a sandbank closes in and the apron narrows
const STEP = { low: 8, medium: 6, high: 4 }; // metres between rows; one metre where the shoreline crosses the road
const LANES = 11;
const BEYOND = 13; // metres the water runs on past each wet stretch, where it thins out over the dry road
const ACROSS = [0, 0.16, 0.4, 0.7, 1];
const F = Track.frame();

export async function lake(ctx) {
  const mist = ctx.variant === 'mist';
  const sheet = await ctx.water({
    y: LEVEL,
    bed: '#dcc6b8',
    shallow: '#a9c6cb',
    deep: '#6d9aa9',
    clarity: 1.5,
    calm: true,
    wave: mist ? 0.7 : 0.85,
    foam: 0.3,
    caustics: 0.22,
    glitter: 0.8,
    mirror: 1,
  });
  sheet.geometry.dispose();
  sheet.geometry = drape(ctx.track, sheet.position, STEP[ctx.quality.tier] || STEP.high);
  openRoad(ctx);
  for (const o of [sheet, ctx.world.terrain.group, ctx.world.road]) unmirrored(o);
  return sheet;
}

/** Cross-section of the water at distance s: from the outer edge of the left apron to the outer edge of the right one. */
function section(track, s, fromEnd) {
  const f = track.at(track.wrap(s), F),
    wide = lerp(2, APRON, smooth(0, LANDING, fromEnd - BEYOND)),
    row = [];
  const point = (d, sink) => {
    const p = new THREE.Vector3().copy(f.p).addScaledVector(f.r, d),
      tongue = 5 * Math.sin(d * 0.19 + 1) + 2.6 * Math.sin(d * 0.47 + 2) + 0.7 * Math.sin(d * 1.3);
    p.y = lerp(p.y, LEVEL, sink) + lerp(-0.16, 0.012, smooth(0, 13, fromEnd + tongue * 0.7));
    return p;
  };
  for (let i = ACROSS.length - 1; i > 0; i--) row.push(point(-f.wl - ACROSS[i] * wide, smooth(0, 1, ACROSS[i])));
  for (let i = -LANES; i <= LANES; i++) row.push(point((i / LANES) * (i < 0 ? f.wl : f.wr), 0));
  for (let i = 1; i < ACROSS.length; i++) row.push(point(f.wr + ACROSS[i] * wide, smooth(0, 1, ACROSS[i])));
  return row;
}

/** The sheet: strips that follow the road through the lake, and one great plane with holes where the strips lie. */
function drape(track, origin, step) {
  const pos = [],
    ix = [],
    holes = [];
  const add = p => {
    pos.push(p.x - origin.x, p.y - LEVEL, p.z - origin.z);
    return pos.length / 3 - 1;
  };
  for (const [from, to] of WET) {
    const s0 = track.sAt(from) - BEYOND,
      len = track.sAt(to) + BEYOND - s0,
      left = [],
      right = [],
      stops = [];
    for (let s = 0; s < len; s += Math.min(s, len - s) < BEYOND + 8 ? 1 : step) stops.push(s);
    stops.push(len);
    let last = null;
    for (const s of stops) {
      const row = section(track, s0 + s, Math.min(s, len - s)),
        ids = row.map(add);
      left.push(row[0]);
      right.push(row[row.length - 1]);
      for (let k = 0; last && k + 1 < ids.length; k++) ix.push(last[k], last[k + 1], ids[k], last[k + 1], ids[k + 1], ids[k]);
      last = ids;
    }
    holes.push([...left, ...right.reverse()].map(p => new THREE.Vector2(p.x - origin.x, p.z - origin.z)));
  }
  const R = 4500,
    frame = [
      [-R, -R],
      [R, -R],
      [R, R],
      [-R, R],
    ].map(p => new THREE.Vector2(...p));
  const flat = [frame, ...holes].flat(),
    first = pos.length / 3;
  for (const p of flat) pos.push(p.x, 0, p.y);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(frame, holes)) {
    const up = (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) - (flat[b].y - flat[a].y) * (flat[c].x - flat[a].x) < 0;
    ix.push(first + a, first + (up ? b : c), first + (up ? c : b));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(ix);
  return g;
}

/** Take the road away where the lake lies on it (all but the first metres, where the two change places). */
function openRoad(ctx) {
  const { track } = ctx,
    wet = WET.map(([a, b]) => [track.sAt(a) + 4, track.sAt(b) - 4]);
  for (const mesh of ctx.world.road.children) {
    const at = mesh.geometry.getAttribute('aR'),
      index = mesh.geometry.index;
    if (!at || !index) continue;
    const keep = [];
    for (let i = 0; i < index.count; i += 3) {
      const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (!tri.every(v => wet.some(([a, b]) => at.getY(v) >= a && at.getY(v) <= b))) keep.push(...tri);
    }
    if (keep.length < index.count) mesh.geometry.setIndex(keep);
  }
}

/** Height of the water at a place: level, except beside a tilted bend of the road. */
export function surface(ctx, x, z) {
  const { track } = ctx,
    q = ctx.world.terrain.field(x, z);
  if (q.dist > 60 || track.surf[q.i] !== 6) return LEVEL;
  const f = track.at(q.i * track.ds, F),
    d = (x - f.p.x) * f.r.x + (z - f.p.z) * f.r.z,
    w = d > 0 ? f.wr : f.wl,
    b = Math.abs(d) - w;
  return lerp(f.p.y + f.r.y * d, LEVEL, smooth(0, APRON, b));
}

/** How strongly the lake shows the sky and everything in it, by where the car is: not at all in the wood and among the terraces, where there is no water to see. */
export function mirror(ctx) {
  const { track } = ctx,
    plane = { point: new THREE.Vector3(0, LEVEL + 0.03, 0), normal: new THREE.Vector3(0, 1, 0), amount: 1 };
  const dry = [
    [6.05, 9.85],
    [12.15, 16.95],
  ].map(([a, b]) => [track.sAt(a), track.sAt(b)]);
  return car => {
    let k = 1;
    for (const [a, b] of dry) if (car.s > a - 25 && car.s < b + 25) k = Math.max(smooth(a + 25, a - 25, car.s), smooth(b - 25, b + 25, car.s));
    plane.amount = k;
    return k > 0.01 ? plane : 0;
  };
}
