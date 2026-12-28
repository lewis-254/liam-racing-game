// Rock made to measure: basalt columns and cliffs cut in level beds, all in flat faces and painted with the light of the lava below them.
import * as THREE from 'three';
import { propMaterial } from '../kit.js';
import { makeNoise, rng, sat, smooth, lerp, TAU } from '../../core/math.js';
import { Track } from '../../track/track.js';

const N = makeNoise(77);
const AMBER = new THREE.Color('#e88a3a');
export const LAVA_LIGHT = new THREE.Color('#f04a10');

/** A growing mesh of flat faces. Each corner has a colour and a glow (light it gives off by itself). */
export class Faces {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.fx = [];
    this.index = [];
  }

  corner(p, n, c, glow = 0, gloss = 0) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c.r, c.g, c.b);
    this.fx.push(glow, 0, gloss, 0);
    return this.pos.length / 3 - 1;
  }

  /** A flat triangle, anticlockwise from the front. paint(p, n, out Color) returns the glow. */
  tri(a, b, c, paint) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
      l = Math.hypot(...n) || 1;
    n[0] /= l;
    n[1] /= l;
    n[2] /= l;
    for (const p of [a, b, c]) {
      const g = paint(p, n, _c);
      this.index.push(this.corner(p, n, _c, g));
    }
  }

  quad(a, b, c, d, paint) {
    this.tri(a, b, c, paint);
    this.tri(a, c, d, paint);
  }

  get size() {
    return this.index.length / 3;
  }

  mesh(material, { cast = true } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 4));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    return m;
  }
}
const _c = new THREE.Color();

const DARK = new THREE.Color('#332a3a'),
  MID = new THREE.Color('#5f5368'),
  PALE = new THREE.Color('#94838c');

/** One hexagonal column. o: { x, z, y0 (foot), y1 (top), r, lean: [x, z] at the top, turn, tone 0..1, hot(px, py, pz, nx, nz) -> 0..1, away: [x, z] direction nobody looks from }. */
export function column(f, { x, z, y0, y1, r, lean = [0, 0], turn = 0, tone = 0.5, hot = () => 0, joints = 4, tilt = [0, 0], away = null }) {
  const H = y1 - y0,
    at = (k, y, w = 1) => {
      const a = turn + (k / 6) * TAU,
        t = (y - y0) / H,
        top = y > y1 - 0.01 ? Math.cos(a) * r * tilt[0] + Math.sin(a) * r * tilt[1] : 0;
      return [x + lean[0] * t * t + Math.cos(a) * r * w, y + top, z + lean[1] * t * t + Math.sin(a) * r * w];
    };
  let block = 1; // each drum of the column has its own shade
  const paint = (p, n, c) => {
    const light = 0.5 + 0.5 * n[1],
      grain = N.n3(p[0] * 0.5, p[1] * 0.16, p[2] * 0.5) * 0.22;
    c.copy(DARK)
      .lerp(MID, sat(tone + grain + smooth(0, 1, (p[1] - y0) / H) * 0.25))
      .lerp(PALE, smooth(0.5, 1, light) * 0.8);
    const h = hot(p[0], p[1], p[2], n[0], n[2]);
    c.lerp(LAVA_LIGHT, h * 0.8).multiplyScalar(block);
    return h * h * 1.05 * block * block;
  };
  // rings are closer together near the foot, where the light changes fastest
  const rings = Array.from({ length: joints + 1 }, (_, j) => y0 + H * Math.pow(j / joints, 1.5));
  for (let k = 0; k < 6; k++) {
    const a = turn + ((k + 0.5) / 6) * TAU;
    if (away && Math.cos(a) * away[0] + Math.sin(a) * away[1] > 0.5) continue; // nobody sees the back of the wall
    for (let j = 0; j < joints; j++)
      ((block = 1 + 0.34 * N.n2(x * 3 + j * 7.7, z * 3 + k * 1.3)),
        f.quad(at(k + 1, rings[j]), at(k, rings[j]), at(k, rings[j + 1]), at(k + 1, rings[j + 1]), paint));
  }
  block = 1;
  const top = [x + lean[0], y1, z + lean[1]];
  for (let k = 0; k < 6; k++) f.tri(top, at(k + 1, y1), at(k, y1), paint);
}

/** A column lying where it fell: centre, length, heading and slope. */
export function fallen(f, { x, y, z, length, r, yaw, pitch = 0, tone = 0.5, hot = () => 0 }) {
  const d = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)],
    s = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
  const at = (k, e) => {
    const a = (k / 6) * TAU + 0.3,
      c = Math.cos(a) * r,
      h = Math.sin(a) * r;
    return [0, 1, 2].map(i => [x, y, z][i] + (d[i] * e * length) / 2 + s[i] * c + u[i] * h);
  };
  const paint = (p, n, c) => {
    c.copy(DARK)
      .lerp(MID, tone)
      .lerp(PALE, sat(n[1]) * 0.7);
    const h = hot(p[0], p[1], p[2], n[0], n[2]);
    c.lerp(LAVA_LIGHT, h * 0.8);
    return h * h * 1.4;
  };
  const inside = (a, b, c, e) => {
    f.tri(a, b, c, paint);
    f.tri(a, c, e, paint);
  };
  for (let k = 0; k < 6; k++) inside(at(k, -1), at(k, 1), at(k + 1, 1), at(k + 1, -1));
  for (const e of [-1, 1])
    for (let k = 1; k < 5; k++) e > 0 ? f.tri(at(0, e), at(k + 1, e), at(k, e), paint) : f.tri(at(0, e), at(k, e), at(k + 1, e), paint);
}

// The beds of rock from the floor of the gorge upwards, level as they were laid down:
// [thickness in metres, colour, depth of the ledge on top, how far the face leans back per metre of height]
const BEDS = [
  [6, '#6f3642', 1.2, 0.1], // wine
  [5, '#5d2c3a', 2.2, 0.08],
  [3, '#2b2430', 1.2, 0], // a sill of basalt
  [5, '#ab5830', 1, 0.08], // orange
  [4, '#b96436', 3.2, 0.06],
  [6, '#cc9462', 1.6, 0.05], // pale ochre
  [7, '#96482d', 1.2, 0.12], // rust
  [5, '#8a3f2a', 4, 0.1],
  [4, '#5c4864', 1.4, 0.02], // violet shale
  [8, '#b3683e', 2.4, 0.55], // a slope of scree
  [5, '#87422f', 0.9, 0.06], // dark orange
  [5, '#7c3a2c', 3, 0.06],
  [5, '#d8aa7a', 1.8, 0.03], // cream
].map(([tall, color, ledge, lean]) => ({ tall, color: new THREE.Color(color), ledge, lean }));
const BED_FLOOR = -18,
  DUST = new THREE.Color('#c79a78'),
  OLD = new THREE.Color('#3b2233');
const LEVELS = (() => {
  const out = [BED_FLOOR];
  while (out[out.length - 1] < 190) out.push(out[out.length - 1] + BEDS[(out.length - 1) % BEDS.length].tall);
  return out;
})();

/**
 * A cliff cut in level beds, as in a canyon: upright faces, ledges, buttresses that step out and alcoves that step in.
 * It follows the road. The land behind must stay under it: the face starts at `foot` and the land rises from 12 m further back.
 * { from, to, side, foot(u) metres past the wall, out (metres the buttresses step towards the road), into (metres the alcoves go in),
 *   step, heightAt(x, z) of the land, skip(x, z) true where no rock stands, shade(x, z) 0..1 where the rock is older and darker, hot(x, y, z, n), lamps: [{ x, y, z }], lift (glow of its own, for the night) }
 * cast(u) says where it throws a shadow. Returns meshes of about `chunk` metres, so that they can be culled.
 */
export function mesa(
  track,
  {
    from,
    to,
    side = -1,
    foot,
    out = 14,
    into = 6,
    step = 7,
    seed = 1,
    heightAt,
    skip = () => false,
    shade = () => 0,
    hot = () => 0,
    lamps = [],
    lift = 0,
    cast = () => true,
    chunk = 280,
  },
) {
  const s0 = track.sAt(from),
    L = track.wrap(track.sAt(to) - s0),
    cols = Math.round(L / step),
    F = Track.frame(),
    meshes = [];
  const hash = (a, b) => {
    const v = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const controlAt = s => {
    let a = from,
      b = to;
    for (let i = 0; i < 18; i++) {
      const m = (a + b) / 2;
      track.wrap(track.sAt(m) - s0) < s ? (a = m) : (b = m);
    }
    return a;
  };
  const ends = k => Math.min(smooth(0, 0.035, k), smooth(1, 0.965, k));
  // where each upright line of the face stands: the point at its foot, the direction into the rock, and how high the land behind is
  const lines = [];
  for (let i = 0; i <= cols; i++) {
    const s = track.wrap(s0 + i * step),
      f = track.at(s, F),
      flat = Math.hypot(f.r.x, f.r.z),
      ox = (f.r.x / flat) * side,
      oz = (f.r.z / flat) * side;
    const deep = foot(lines.length ? controlAt(i * step) : from),
      reach = Math.max(0, Math.min(out, deep - 1.8));
    const prow = Math.pow(1 - Math.abs(N.n2(s * 0.011 + seed * 7.3, seed)), 1.6),
      tower = hash(Math.floor(i / 4), 1) > 0.6 ? 1 : 0;
    const alcove = smooth(0.38, 0.5, N.n2(s * 0.017 + 50, seed * 2.2));
    const d = (side > 0 ? f.wr : f.wl) + deep - reach * (prow * 0.6 + tower * 0.4) + into * alcove,
      x = f.p.x + ox * d,
      z = f.p.z + oz * d;
    const back = (side > 0 ? f.wr : f.wl) + deep + 34;
    lines.push({
      s,
      u: controlAt(i * step),
      x,
      z,
      ox,
      oz,
      back: back - d,
      y0: Math.min(heightAt(x, z), f.p.y) - 3,
      top: heightAt(f.p.x + ox * back, f.p.z + oz * back) + 1,
      gap: skip(x, z),
      dark: shade(x, z),
      k: i / cols,
    });
  }
  // the rim keeps to the top of a bed for a while, then steps to the next: a skyline of flat tops
  lines.forEach((l, i) => {
    let high = -1e9;
    for (let j = Math.max(0, i - 2); j <= Math.min(cols, i + 2); j++) high = Math.max(high, lines[j].top);
    const at = LEVELS.findIndex(y => y >= high),
      butte = hash(Math.floor(i / 5), 2) > 0.64 ? 1 : 0,
      e = ends(l.k);
    l.rim = e < 1 || at < 0 ? l.y0 + 3 + (high - l.y0 - 3) * e : LEVELS[at + butte];
  });
  const block = (i, b) => Math.floor((i + b * 1.7) / (2 + (b % 3))); // each bed breaks into blocks two to four lines wide
  // in a hollow of the wall the lines run together behind the face: how far back each one may go before it meets its neighbours
  const meet = (a, b) => {
    const den = a.ox * b.oz - a.oz * b.ox,
      dx = b.x - a.x,
      dz = b.z - a.z;
    if (Math.abs(den) < 1e-4) return Infinity;
    const t = (dx * b.oz - dz * b.ox) / den,
      v = (dx * a.oz - dz * a.ox) / den;
    return t > 0 && v > 0 ? t : Infinity;
  };
  lines.forEach((l, i) => {
    l.room = Infinity;
    for (let j = Math.max(0, i - 3); j <= Math.min(cols, i + 3); j++) if (j !== i) l.room = Math.min(l.room, meet(l, lines[j]) * 0.8);
  });
  const jitter = (i, b) => (hash(block(i, b), b + 9) - 0.5) * Math.min(4.4, BEDS[b % BEDS.length].tall * 0.4);
  // one upright line as points from the foot to the rim: [x, y, z] twice for every bed (bottom and top of its face), then the lip
  // `i` says whose blocks it wears: taking a neighbour's makes the face of a block flat, and the step to the next one a clean joint
  const profile = (l, i) => {
    const pts = [],
      at = (d, y) => [l.x + l.ox * d, y, l.z + l.oz * d];
    let d = 0,
      begun = false;
    for (let b = 0; b < LEVELS.length - 1; b++) {
      const bed = BEDS[b % BEDS.length],
        a = Math.max(l.y0, Math.min(l.rim, LEVELS[b])),
        c = Math.max(l.y0, Math.min(l.rim, LEVELS[b + 1])),
        tall = c - a;
      if (tall > 0.01) {
        if (begun) d += Math.max(0.5, bed.ledge * 0.2 + BEDS[(b + BEDS.length - 1) % BEDS.length].ledge + jitter(i, b) - jitter(i, b - 1));
        else d = hash(block(i, b), b + 9) * Math.min(4.4, bed.tall * 0.4); // the lowest bed steps in and out as well
        begun = true;
        pts.push(at(d, a + (a > l.y0 ? 0.5 : 0)));
        d += bed.lean * tall;
        pts.push(at(d, c));
      } else pts.push(at(d, a), at(d, a));
    }
    const lip = Math.max(d + 1, Math.min(Math.max(d + 5, l.back), l.room));
    pts.push(at(lip, l.rim + 0.4), at(lip + Math.min(12, l.room * 0.15), l.rim - 15));
    return pts;
  };
  let bed = BEDS[0],
    kind = 0,
    low = 0,
    tall = 1,
    tone = 1,
    dark = 0;
  const paint = (p, nrm, c) => {
    const streak = 0.84 + 0.2 * N.n3(p[0] * 0.12, p[1] * 0.02, p[2] * 0.12),
      up = sat((p[1] - low) / tall);
    if (kind === 0) c.copy(bed.color).multiplyScalar(streak * tone * lerp(0.7, 1.08, up));
    else
      c.copy(bed.color)
        .lerp(DUST, 0.5)
        .multiplyScalar(kind === 1 ? 1.05 : 0.8);
    c.lerp(OLD, dark * 0.45).multiplyScalar(1 - dark * 0.35);
    const h = hot(p[0], p[1], p[2], nrm);
    c.lerp(LAVA_LIGHT, h * 0.7);
    let lit = 0;
    for (const q of lamps)
      if (Math.abs(q.x - p[0]) < 16 && Math.abs(q.z - p[2]) < 16) lit = Math.max(lit, smooth(11, 1, Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2])));
    c.lerp(AMBER, lit * 0.42);
    return h * h * 1.1 + lit * lit * 0.4 + lift;
  };
  let faces = new Faces(),
    last = profile(lines[0], 0),
    begin = 0;
  // where the wall is broken its end shows the same beds, running back into the hill
  const cap = (pts, l) => {
    const far = p => [p[0] + l.ox * 60, p[1], p[2] + l.oz * 60];
    for (let j = 0; j < pts.length - 3; j += 2) {
      if (Math.abs(pts[j][1] - pts[j + 1][1]) < 0.02) continue;
      bed = BEDS[(j >> 1) % BEDS.length];
      kind = 0;
      low = LEVELS[j >> 1];
      tall = bed.tall;
      tone = 1;
      dark = l.dark;
      faces.quad(pts[j], pts[j + 1], far(pts[j + 1]), far(pts[j]), paint);
    }
  };
  const flush = i => {
    if (faces.size) meshes.push(faces.mesh(rock(), { cast: cast(lines[i].u) }));
    faces = new Faces();
  };
  // the faces between two upright lines; `joint` is the narrow face where one block stands in front of the next
  const strip = (a, b, i, joint) => {
    for (let j = 0; j < b.length - 1; j++) {
      const lip = j >= b.length - 3,
        here = j >> 1;
      if (Math.abs(b[j][1] - b[j + 1][1]) + Math.abs(a[j][1] - a[j + 1][1]) < 0.02 && !lip) continue; // a bed that is not there
      if (joint && Math.hypot(a[j][0] - b[j][0], a[j][2] - b[j][2]) + Math.hypot(a[j + 1][0] - b[j + 1][0], a[j + 1][2] - b[j + 1][2]) < 0.1)
        continue;
      bed = lip ? BEDS[BEDS.length - 1] : BEDS[Math.min(here, LEVELS.length - 2) % BEDS.length];
      kind = lip ? 2 : j & 1;
      low = LEVELS[Math.min(here, LEVELS.length - 2)];
      tall = bed.tall;
      dark = lines[i].dark;
      tone = joint ? 0.72 : 0.82 + 0.36 * hash(block(i, here), here + 40);
      side > 0 ? faces.quad(a[j], b[j], b[j + 1], a[j + 1], paint) : faces.quad(b[j], a[j], a[j + 1], b[j + 1], paint);
    }
  };
  for (let i = 1; i <= cols; i++) {
    const flat = profile(lines[i], i - 1),
      now = profile(lines[i], i);
    if (!lines[i].gap && !lines[i - 1].gap) {
      strip(last, flat, i - 1, false);
      strip(flat, now, i, true);
    } else if (lines[i].gap !== lines[i - 1].gap) cap(lines[i].gap ? last : now, lines[i].gap ? lines[i - 1] : lines[i]);
    last = now;
    if (lines[i].gap || i - begin >= Math.round(chunk / step) || i === cols) {
      flush(i - 1);
      begin = i;
    }
  }
  return meshes;
}

/** The one material for all of it. */
export const rock = () => propMaterial({ rough: 0.9, wind: 0, double: true });
export { N, lerp };
