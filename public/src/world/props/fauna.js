// The living things of the rally. Herd: anything on legs. FlamingoFlock, SkyFlock, SeaLife and Constellation come from their own files.
//   const zebra = new Herd({ kind: 'zebra', count: 16, path: [[x, z], ...], speed: 13, trigger: 130, ground: (x, z) => y, seed: 3 });
//   scene.add(zebra.group);  zebra.update(dt, t, cameras);   // every frame
import * as THREE from 'three';
import { rng, clamp, damp, wrapAngle, smooth, lerp } from '../../core/math.js';
import { creatureMaterial } from './fauna_look.js';
import { Crowd, Views, watchCar } from './fauna_crowd.js';
import { QUADS } from './fauna_quads.js';
import { MORE } from './fauna_more.js';
import { SMALL } from './fauna_small.js';
import { BIRDS } from './fauna_birds.js';
import { FLIERS } from './fauna_fliers.js';
import { FlamingoFlock as Flock } from './fauna_flock.js';
import { SkyFlock as Sky } from './fauna_sky.js';
import { Constellation as Stars } from './fauna_stars.js';
import { SeaLife as Sea, turtle } from './fauna_sea.js';
import { quadRig } from './fauna_gait.js';
import { qrot } from './fauna_rig.js';

export const KINDS = { ...QUADS, ...MORE, ...SMALL, ...BIRDS, ...FLIERS, turtle };
const assets = new Map();
/** the work of making one kind of animal, in pieces of a few milliseconds */
function* build(kind) {
  const sp = KINDS[kind];
  if (!sp) throw new Error('fauna: no such animal: ' + kind);
  const rig = sp.rig ? sp.rig() : quadRig(sp.J);
  sp.clips(rig);
  rig.bake();
  yield;
  const lods = [];
  for (let l = 0; l < (sp.lods || 3); l++) {
    lods.push(sp.sculpt(rig, l).build());
    yield;
  }
  if (assets.has(kind)) return assets.get(kind);
  const b = lods[0].boundingSphere,
    a = {
      kind,
      sp,
      rig,
      lods,
      material: creatureMaterial(rig, sp.look),
      height: sp.height ?? lods[0].boundingBox.max.y,
      size: Math.max(b.radius + b.center.length() * 0.5, 1e-3),
      reach: sp.reach,
    };
  assets.set(kind, a);
  return a;
}
/** Rig, meshes and material of a kind, built once and shared by every herd. */
export function asset(kind) {
  const a = assets.get(kind);
  if (a) return a;
  const g = build(kind);
  let r;
  do r = g.next();
  while (!r.done);
  return r.value;
}
/** Build the animals of a world ahead of time without holding up the page:  await prepare(['zebra', 'elephant'], () => ctx.step(.6));  Young ones come with their parents. */
export async function prepare(kinds, step) {
  for (const k of [kinds]
    .flat()
    .flatMap(k => [k, KINDS[k]?.young])
    .filter(Boolean)) {
    if (assets.has(k)) continue;
    const g = build(k);
    while (!g.next().done) await step?.();
  }
}

/** A route on the ground: smooth curve through [x, z] or [x, y, z] or Vector3 points, measured in metres. */
class Route {
  constructor(pts, closed) {
    const P = pts.map(p => (p.isVector3 ? p.clone() : p.length > 2 ? new THREE.Vector3(...p) : new THREE.Vector3(p[0], 0, p[1])));
    this.hasY = pts[0].isVector3 || pts[0].length > 2;
    this.c = new THREE.CatmullRomCurve3(P, closed, 'centripetal');
    this.closed = closed;
    const n = (this.n = Math.max(8, P.length * 24));
    this.p = this.c.getSpacedPoints(n);
    this.L = this.c.getLength();
  }
  at(s, out) {
    let u = s / this.L;
    u = this.closed ? u - Math.floor(u) : clamp(u, 0, 1);
    const x = u * this.n,
      i = Math.min(this.n - 1, Math.floor(x));
    return out.lerpVectors(this.p[i], this.p[i + 1], x - i);
  }
}

/** Thousands of flamingos that rise in a wave: see fauna_flock.js for the options. */
export class FlamingoFlock extends Flock {
  constructor(o = {}) {
    super({ ...o, asset: asset('flamingo') });
  }
}

/** Birds in the air or sitting about: vulture, kite, lammergeier, gull, crow, starling, tinybird (scarlet-tufted sunbird). Options in fauna_sky.js. */
export class SkyFlock extends Sky {
  constructor(o = {}) {
    super({ ...o, asset: asset(o.kind || 'vulture') });
  }
}

/** An enormous elephant, giraffe or horse of stars that walks across the night. Options in fauna_stars.js. */
export class Constellation extends Stars {
  constructor(o = {}) {
    super({ ...o, asset: asset(o.kind || 'elephant') });
  }
}

/** Schools of reef fish and green turtles in clear water. Options in fauna_sea.js. */
export class SeaLife extends Sea {
  constructor(o = {}) {
    super({ ...o, asset: o.turtles === 0 ? null : asset('turtle') });
  }
}

const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _q = [0, 0, 0, 1],
  _p = [0, 0, 0, 1],
  _o = [0, 0, 0];
/** where a point that belongs to a bone is at a given frame, in the animal's own space */
function tip(rig, [bone, x, y, z], col, q, p) {
  const i = rig.id(bone),
    r = rig.rest;
  rig.sample(i, col, q, p);
  qrot(_o, 0, q, 0, x - r[i * 3], y - r[i * 3 + 1], z - r[i * 3 + 2]);
  for (let k = 0; k < 3; k++) p[k] += _o[k];
  return p;
}
export class Herd {
  /** kind: see KINDS. Where, one of:
   *    path: a route to follow. It walks round it for ever; with `trigger` (metres) it waits at the start until the car is that close, runs to the end once, and resets out of sight
   *    area: { x, z, r, k, yaw } to graze and wander in
   *    spots: [[x, y, z, yaw], ...] to stay on: walls, boulders, a river bank
   *  speed: m/s along the path. pace: 0..1, keep up with the car as it passes (.6 = at six tenths of its speed, up to twice `speed`). ground(x, z) -> height, or y.
   *  young: share of calves. react: look up at the car, move off when it is close. does: what they do while standing, picked at random: ['graze', 'idle'], elephants also ['drink', 'dust'].
   *  fx: the Fx object (ctx.fx) raises dust under running feet and for the dust bath; dust: its colour. */
  constructor({
    kind = 'zebra',
    count = 10,
    path = null,
    area = null,
    spots = null,
    speed,
    seed = 1,
    ground = null,
    y = 0,
    young,
    spread,
    trigger = 0,
    react = true,
    closed,
    scale = 1,
    tint = null,
    does = null,
    pace = 0,
    fx = null,
    dust = null,
  } = {}) {
    if (spots) count = spots.length;
    const sp = KINDS[kind],
      h = (this.h = { walk: 1.4, run: 12, trotAt: 2.6, runAt: 6, space: 2.4, alarm: 60, flee: 22, turn: 2.2, rest: 0.2, ...sp.habits }),
      r = rng(seed * 7919 + count);
    this.kind = kind;
    this.group = new THREE.Group();
    this.group.name = 'herd:' + kind;
    this.views = new Views();
    this.ground = ground;
    this.y = y;
    this.react = react;
    this.trigger = trigger;
    this.speed = speed ?? (trigger ? h.run : h.walk);
    this.r = r;
    this.does = does;
    this.pace = pace;
    this.halt = this.spur = 0;
    this.fx = fx;
    this.puff = { size: 1, life: 0, color: dust, n: 1, spread: 0.5, ground: 0 };
    this.thin = Math.max(1, (count * this.speed * (pace ? 1.5 : 1)) / 110);
    const yk = sp.young && KINDS[sp.young] ? sp.young : null,
      share = young ?? sp.youngShare ?? 0;
    this.crowds = [new Crowd(asset(kind), count, { name: kind })];
    if (yk && share > 0) this.crowds.push(new Crowd(asset(yk), count, { name: yk }));
    for (const c of this.crowds) this.group.add(c.group);
    this.spots = spots;
    this.route = path ? new Route(path, closed ?? !trigger) : null;
    this.area = area || (path ? null : { x: 0, z: 0, r: 20 });
    this.running = !trigger;
    const rows = h.file ? 1 : Math.max(1, Math.round(Math.sqrt(count * 0.55))),
      gap = (spread ?? h.space) * scale;
    this.list = [];
    for (let i = 0; i < count; i++) {
      const isYoung = this.crowds.length > 1 && r() < share && i > 0,
        s = scale * (isYoung ? r.range(0.86, 1.12) : r.range(...(h.size || [0.93, 1.06]))),
        v = sp.variants ? sp.variants(r, i, isYoung) : {},
        k = tint ? new THREE.Color(tint) : null,
        br = r.range(0.9, 1.06);
      const a = {
        c: isYoung ? 1 : 0,
        s: s * (v.s || 1) * (KINDS[isYoung ? yk : kind].scale || 1),
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        pitch: 0,
        v: 0,
        want: 0,
        mode: 'graze',
        timer: r.range(0, 12),
        A: 0,
        pa: r(),
        B: 0,
        pb: 0,
        mix: 0,
        fade: 0.4,
        flags: (v.hide || 0) + r() * 0.98,
        col: [(v.col?.[0] ?? 1) * br * (k ? k.r : 1), (v.col?.[1] ?? 1) * br * (k ? k.g : 1), (v.col?.[2] ?? 1) * br * (k ? k.b : 1)],
        rate: r.range(0.93, 1.08),
        seed: r() * 100,
        tx: 0,
        tz: 0,
        hop: false,
        lag: 0,
        lat: 0,
        hx: 0,
        hz: 0,
        delay: r() * 1.2,
        L: 0,
        heard: 0,
        near: false,
        sung: false,
        kick: r() * 4,
      };
      a.k = 1 / Math.sqrt(a.s / (sp.scale || 1)); // small legs change gait sooner
      if (this.route) {
        const row = i % rows,
          col = Math.floor(i / rows);
        a.lag = -(col * gap * (h.file ? 2.1 : 1.7) + (h.file ? 0 : r.range(-0.5, 0.5) * gap));
        a.lat = h.file ? r.range(-0.5, 0.5) : ((row + 0.5) / rows - 0.5) * rows * gap + r.range(-0.4, 0.4) * gap;
        if (isYoung) {
          a.lat += r.sign() * gap * 0.55;
          a.lag += gap;
        }
        a.L = a.lag;
        a.lag0 = a.lag;
      } else if (spots) {
        const q = spots[i];
        a.x = q[0];
        a.ry = q[1];
        a.z = q[2];
        a.yaw = q[3] ?? r() * 6.28;
        a.pitch = q[4] || 0;
      } else {
        for (let k = 0; k < 24; k++) {
          const q = r() * Math.PI * 2,
            d = Math.sqrt(r()) * this.area.r;
          a.x = this.area.x + Math.sin(q) * d;
          a.z = this.area.z + Math.cos(q) * d * (this.area.k ?? 1);
          if (this.list.every(b => Math.hypot(b.x - a.x, b.z - a.z) > gap * 0.9)) break;
        }
        a.yaw = r.range(-1, 1) * 1.2 + (this.area.yaw ?? r() * 6.28);
        a.hx = a.x;
        a.hz = a.z;
      }
      if (does) {
        this.rest(a);
        a.timer *= 1 - a.pa * 0.9;
      } else a.mode = r() < h.rest ? 'idle' : 'graze';
      a.clip = this.clipOf(a, a.mode);
      a.A = a.clip;
      a.y = a.ry ?? this.gy(a.x, a.z);
      this.list.push(a);
    }
    if (this.route) for (const a of this.list) this.place(a, 0, 0);
  }
  clipOf(a, name) {
    const c = this.crowds[a.c].asset.rig.clips;
    return c[name] || c.idle || c.walk;
  }
  gy(x, z) {
    return this.ground ? this.ground(x, z) : this.y;
  }
  /** cross-fade to another clip */
  play(a, name, fade = 0.45, phase) {
    const c = this.clipOf(a, name);
    if (a.clip === c) return;
    if (a.mix > 0.5) {
      a.A = a.B;
      a.pa = a.pb;
    }
    a.B = c;
    a.pb = phase ?? (c.stride && a.clip.stride ? a.pa : this.r());
    a.mix = a.mix > 0.5 ? 1 - a.mix : a.mix;
    if (a.A === a.B) {
      a.mix = 0;
    }
    a.fade = fade;
    a.clip = c;
  }
  /** which way the animal's head must turn to face a point, as a phase of the `look` clip */
  lookPhase(a, x, z) {
    const to = Math.atan2(-(x - a.x), -(z - a.z));
    return clamp(0.5 - wrapAngle(to - a.yaw) / ((200 * Math.PI) / 180), 0, 1);
  }
  /** Frighten everyone within radius of pos. */
  startle(pos, radius = 40) {
    for (const a of this.list) {
      const dx = a.x - pos.x,
        dz = a.z - pos.z,
        d = Math.hypot(dx, dz);
      if (d < radius) this.bolt(a, dx, dz);
    }
  }
  bolt(a, dx, dz) {
    if (a.mode === 'flee' || this.route || this.spots) return;
    const q = Math.atan2(dx, dz) + this.r.range(-0.5, 0.5),
      far = (this.r.range(28, 46) * this.h.run) / 12;
    a.mode = 'flee';
    a.tx = a.x + Math.sin(q) * far;
    a.tz = a.z + Math.cos(q) * far;
    a.want = this.h.run * this.r.range(0.75, 1);
    a.timer = 9;
  }
  /** choose what to do next while standing about; chosen activities run for whole turns, so nobody stops with the trunk half way up */
  rest(a) {
    const D = this.does,
      r = this.r;
    if (!D) {
      a.mode = r() < this.h.rest ? 'idle' : 'graze';
      a.timer = r.range(6, 20);
      return;
    }
    a.mode = r.pick(D);
    const s = this.clipOf(a, a.mode).seconds;
    a.timer = (Math.max(1, Math.round(r.range(6, 16) / s)) * s) / a.rate - 0.5;
  }
  /** The car sounds its horn: horn(car) or horn(position). Elephants stop, spread their ears and trumpet, the nearest first; whoever is grazing close by runs, the others look up; a herd already running puts on speed.
   *  Returns the nearest one that heard it ({ x, y, z, d }) or null, so a world can add the sound. */
  horn(at, radius = 130) {
    const p = at.pos || at,
      h = this.h;
    let best = null;
    const sings = !!this.crowds[0].asset.rig.clips.trumpet;
    for (const a of this.list) {
      const dx = a.x - p.x,
        dz = a.z - p.z,
        d = Math.hypot(dx, dz);
      if (d > radius) continue;
      if (!best || d < best.d) best = { x: a.x, y: a.y, z: a.z, d };
      if (a.heard > 0 || a.mode === 'call' || a.mode === 'flee') continue;
      a.heard = 0.1 + d / 170 + this.r() * 0.4;
      a.near = d < h.flee * 1.5;
      a.hx = dx;
      a.hz = dz;
    }
    if (best && this.route) {
      if (this.list[0].v > h.trotAt * 1.4) this.spur = 1;
      else if (this.running) this.halt = Math.max(this.halt, sings ? 5.4 : 2.8);
    }
    return best;
  }
  /** what a single animal makes of it */
  answer(a) {
    a.heard = 0;
    const C = this.crowds[a.c].asset.rig.clips;
    if (this.route && this.spur > 0) return;
    if (C.trumpet) {
      a.mode = 'call';
      a.sung = false;
      a.want = 0;
      a.timer = 9;
    } else if (a.near && !this.route && !this.spots) this.bolt(a, a.hx, a.hz);
    else {
      a.mode = 'look';
      a.want = 0;
      a.timer = this.r.range(2.2, 4.5);
    }
  }
  /** Set the waiting herd running (or call it from a trigger of your own). */
  run() {
    this.running = true;
  }
  reset() {
    this.running = !this.trigger;
    for (const a of this.list) {
      a.L = a.lag0 ?? 0;
      a.v = 0;
      if (this.route) this.place(a, 0, 0);
    }
  }
  place(a, dt, t) {
    const R = this.route,
      w = this.h.weave ?? 1,
      lat = a.lat + Math.sin(t * 0.23 + a.seed) * 0.8 * w + Math.sin(a.L * 0.031 + a.seed * 2) * 1.4 * w * (this.h.file ? 0.3 : 1);
    R.at(a.L, _a);
    R.at(a.L + 0.6, _b);
    let dx = _b.x - _a.x,
      dz = _b.z - _a.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    a.x = _a.x - dz * lat;
    a.z = _a.z + dx * lat;
    const yaw = Math.atan2(-dx, -dz) + (dt ? Math.cos(a.L * 0.031 + a.seed * 2) * -0.04 * w : 0);
    a.yaw = dt ? a.yaw + wrapAngle(yaw - a.yaw) * Math.min(1, dt * 5) : yaw;
    a.ry = R.hasY && !this.ground ? _a.y : null;
  }
  /** the end of a stride: an antelope at full stretch may throw in one of those enormous leaps */
  stride(a) {
    const C = this.crowds[a.c].asset.rig.clips,
      leap = a.A === C.leap;
    if (!leap && !(a.A === C.gallop && a.v > this.h.run * 0.5 && this.r() < this.h.leap * (1 + this.spur))) return;
    a.B = a.clip = leap ? C.gallop : C.leap;
    a.hop = !leap;
    a.pb = a.pa;
    a.mix = 0;
    a.fade = 0.09;
  }
  think(a, dt, t, c) {
    const h = this.h;
    a.timer -= dt;
    if (a.heard > 0 && (a.heard -= dt) <= 0) this.answer(a);
    const dx = c.p.x - a.x,
      dz = c.p.z - a.z,
      d = c.on && this.react ? Math.hypot(dx, dz) : 1e9;
    if (this.route) {
      const far = this.route.closed || a.L < this.route.L - 14;
      let want = 0;
      if (this.running && (a.delay -= dt) < 0 && far && !(this.halt > 0))
        want =
          (this.pace && c.on ? clamp(c.v * this.pace, this.speed, this.speed * 2) : this.speed) *
          (1 + 0.05 * Math.sin(t * 0.4 + a.seed)) *
          (this.route.closed ? 1 : a.rate) *
          (1 + 0.3 * this.spur);
      a.want = want;
      if (a.mode === 'look' && a.timer < 0) a.mode = 'graze';
      a.v = damp(a.v, want, want > a.v ? 1.1 : this.halt > 0 ? 2.6 : 0.9, dt);
      if (a.v < 0.25 && !want) a.v = 0;
      a.L += a.v * dt;
      if (a.v) this.place(a, dt, t);
    } else {
      if (a.mode === 'call') a.want = 0;
      else if (a.mode === 'flee') {
        const ex = a.tx - a.x,
          ez = a.tz - a.z,
          e = Math.hypot(ex, ez);
        if (e < 5 || a.timer < 0) {
          a.mode = 'look';
          a.want = 0;
          a.timer = 4;
        } else this.steer(a, ex, ez, dt);
      } else if (d < h.flee && c.v > 4 && !this.spots) this.bolt(a, -dx, -dz);
      else if (d < h.alarm && c.v > 4) {
        a.mode = 'look';
        a.want = 0;
        a.timer = 1.6 + a.seed * 0.02;
      } else if (a.mode === 'walk') {
        const ex = a.tx - a.x,
          ez = a.tz - a.z;
        if (Math.hypot(ex, ez) < 1.2 || a.timer < 0) {
          this.rest(a);
          a.want = 0;
        } else {
          a.want = h.walk * a.rate;
          this.steer(a, ex, ez, dt);
        }
      } else if (a.timer < 0) {
        const p = this.r(),
          A = this.area;
        if (!this.spots && (p < 0.45 || Math.hypot(a.x - A.x, a.z - A.z) > A.r * 1.3)) {
          const q = this.r() * 6.283,
            w = Math.sqrt(this.r()) * A.r;
          a.tx = A.x + Math.sin(q) * w;
          a.tz = A.z + Math.cos(q) * w * (A.k ?? 1);
          a.mode = 'walk';
          a.timer = 30;
        } else this.rest(a);
      }
      a.v = damp(a.v, a.want, a.want > a.v ? 2.2 : a.mode === 'call' ? 2.6 : 1.6, dt);
      if (!a.want && a.v < 0.2) a.v = 0;
      a.x -= Math.sin(a.yaw) * a.v * dt;
      a.z -= Math.cos(a.yaw) * a.v * dt;
    }
    // choose a clip from speed and mood
    if (a.mode === 'call' && a.v < 0.3) {
      const k = this.clipOf(a, 'trumpet');
      if (!a.sung) {
        a.sung = true;
        this.play(a, 'trumpet', 0.35, 0);
        a.timer = k.seconds / a.rate - 0.45;
      } else if (a.timer < 0) {
        a.mode = 'look';
        a.timer = this.r.range(1.5, 4);
      }
      if (a.mode === 'call') return;
    }
    if (a.hop) return;
    const v = a.v * a.k,
      f = a.clip.fast || 0;
    if (v > 0.3) {
      const k = v > (f > 1 ? h.runAt * 0.82 : h.runAt) ? h.gallop || 'gallop' : v > (f > 0 ? h.trotAt * 0.82 : h.trotAt) ? 'trot' : 'walk';
      this.play(a, k, 0.35);
    } else if (a.mode === 'look' || (this.route && d < h.alarm && c.v > 4)) this.play(a, 'look', 0.5, this.lookPhase(a, c.p.x, c.p.z));
    else this.play(a, a.mode === 'walk' || a.mode === 'call' ? 'graze' : a.mode, 0.9, this.does ? 0 : undefined);
  }
  steer(a, dx, dz, dt) {
    const w = wrapAngle(Math.atan2(-dx, -dz) - a.yaw),
      m = this.h.turn * (0.4 + Math.min(1, a.v / 4)) * dt;
    a.yaw += clamp(w, -m, m);
    if (Math.abs(w) > 1.2) a.want *= 0.6;
  }
  update(dt, t, cameras) {
    dt = Math.min(dt, 0.1);
    const c = watchCar(t, dt),
      V = this.views.set(cameras);
    if (this.halt > 0) this.halt -= dt;
    if (this.spur > 0) this.spur = Math.max(0, this.spur - dt * 0.3);
    for (const w of this.crowds) w.begin(V);
    if (this.trigger && this.route) {
      const a0 = this.list[0],
        d = c.on ? Math.hypot(c.p.x - a0.x, c.p.z - a0.z) : 1e9;
      if (!this.running) {
        if (d < this.trigger) {
          this.running = true;
          for (const a of this.list) a.delay = a.seed * 0.012;
        }
      } else if (d > Math.max(260, this.trigger * 1.6) && a0.L > this.route.L * 0.5 && V.see(a0.x, a0.y, a0.z, 40) < 0) this.reset();
    }
    for (const a of this.list) {
      this.think(a, dt, t, c);
      const step = q => (q.stride ? Math.min(a.v / (q.stride * a.s), 3.8 * a.k) : a.rate / q.seconds) * dt;
      if (a.A.loop) {
        a.pa += step(a.A);
        if (a.pa >= 1) {
          a.pa %= 1;
          if (this.h.leap && !a.B) this.stride(a);
        }
      }
      if (a.mix > 0 || a.B) {
        if (a.B?.loop) a.pb = (a.pb + step(a.B)) % 1;
        if (a.B) {
          a.mix += dt / a.fade;
          if (a.mix >= 1) {
            a.A = a.B;
            a.pa = a.pb;
            a.B = null;
            a.mix = 0;
          }
        }
      }
      const lk = a.B?.name === 'look' ? 'pb' : a.A.name === 'look' ? 'pa' : null;
      if (lk && c.on) a[lk] += (this.lookPhase(a, c.p.x, c.p.z) - a[lk]) * Math.min(1, dt * 5);
      const gy = a.ry ?? this.gy(a.x, a.z);
      a.y = this.ground ? damp(a.y, gy, 14, dt) : gy;
      if (this.ground && !this.spots) {
        const l = this.h.half ?? 0.6,
          sx = -Math.sin(a.yaw) * l,
          sz = -Math.cos(a.yaw) * l,
          p = Math.atan2(this.gy(a.x + sx, a.z + sz) - this.gy(a.x - sx, a.z - sz), 2 * l);
        a.pitch = damp(a.pitch, clamp(p, -0.5, 0.5), 8, dt);
      }
      const rig = this.crowds[a.c].asset.rig,
        m = a.B ? a.mix * a.mix * (3 - 2 * a.mix) : 0;
      const L = this.crowds[a.c].add(
        a.x,
        a.y,
        a.z,
        a.yaw,
        a.pitch,
        a.s,
        rig.frame(a.A, a.pa),
        a.B ? rig.frame(a.B, a.pb) : 0,
        m,
        a.flags,
        a.col[0],
        a.col[1],
        a.col[2],
      );
      if (this.fx && L >= 0) this.raise(a, L, dt, rig);
    }
    for (const w of this.crowds) w.end();
  }
  /** dust from running feet, and the red cloud an elephant throws over its own back */
  raise(a, L, dt, rig) {
    const o = this.puff,
      r = this.r,
      T = a.A.toss,
      sy = Math.sin(a.yaw),
      cy = Math.cos(a.yaw),
      big = a.s * this.crowds[a.c].asset.height;
    if (a.v > 3.2) {
      if ((a.kick -= a.v * dt) > 0) return;
      a.kick = r.range(2.4, 5) * this.thin * (L > 1 ? 1.8 : 1);
      const k = Math.min(1.4, a.v / 12),
        back = big * 0.22;
      o.size = (0.55 + big * 0.34) * (L > 1 ? 1.5 : 1) * r.range(0.7, 1.2);
      o.n = 1;
      o.spread = 0.7;
      o.life = 1.5 + big * 0.5;
      o.ground = a.y;
      this.fx.spawn(
        'dust',
        a.x + sy * back + r.range(-0.2, 0.2),
        a.y + 0.12,
        a.z + cy * back + r.range(-0.2, 0.2),
        -sy * a.v * 0.22,
        0.5 + k * 0.9,
        -cy * a.v * 0.22,
        o,
      );
    } else if (T && !a.B && a.pa > T[0] && a.pa < T[1]) {
      if ((a.kick -= dt * 26) > 0) return;
      a.kick = 1;
      const u = (a.pa - T[0]) / (T[1] - T[0]),
        sp = this.crowds[a.c].asset.sp;
      tip(rig, sp.tip, rig.frame(a.A, a.pa), _q, _p);
      const x = _p[0] * a.s,
        y = _p[1] * a.s,
        z = _p[2] * a.s,
        v = (3.4 - 1.6 * u) * Math.sqrt(a.s);
      o.size = (0.5 + u * 0.7) * big * 0.3;
      o.n = 1;
      o.spread = 0.5;
      o.life = 2.8;
      o.ground = a.y;
      this.fx.spawn('dust', a.x + x * cy + z * sy, a.y + y, a.z - x * sy + z * cy, sy * v, 1.5 - u * 1.1, cy * v, o);
    }
  }
  dispose() {
    for (const c of this.crowds) c.dispose();
    this.group.removeFromParent();
  }
}
