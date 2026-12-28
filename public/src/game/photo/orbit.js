// The camera of photo mode: it walks round the car on an arm, and always has somewhere to stand.
//   const o = new Orbit({ centre, turn, half });    centre of the car, which way it stands (Quaternion), half its size
//   o.among(collect(...))                           what it may not walk through (solid.js)
//   o.from(camera, aspect)                          begin exactly where another camera is
//   o.to.yaw += .1 ...                              wishes. Everything follows them softly.
//   o.update(dt, aspect);  o.write(camera)
// What is wished for: yaw and pitch round the car, scope (metres of picture around it), lens (the angle it sees),
// x and y (where in the picture the car stands, -1 to 1) and roll. A longer lens steps back, so the car stays the same size.
// Pure numbers, no page and no renderer: see tests/photo.test.mjs.
import * as THREE from 'three';
import { clamp, damp, TAU, DEG } from '../../core/math.js';

export const BALL = 0.3; // the room a lens needs around it, in metres
const FAR = 44; // the longest arm
const SKIN = 0.3; // how close it may come to the paint
const TOP = 88 * DEG,
  BOTTOM = -30 * DEG; // straight down is as high as it goes
const WIDEST = Math.tan(50 * DEG); // half the picture's height at one metre, at most
const ROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
];
export const LENS = { wide: 80 * DEG, long: 11 * DEG, plain: 36 * DEG };
export const SCOPE = { near: 1, far: 34 };

const V = () => new THREE.Vector3();
const _d = V(),
  _p = V(),
  _c = V(),
  _l = V(),
  _m = new THREE.Matrix4(),
  UP = new THREE.Vector3(0, 1, 0);

/** How far the arm can reach in every direction, looked up instead of measured. Kept as 1 / metres: between two directions that is exact for a flat surface. */
class Reach {
  constructor(solid, centre) {
    this.solid = solid;
    this.centre = centre;
    this.next = 0;
    this.ready = false;
    this.v = new Float32Array(YAWS * PITCHES).fill(1 / FAR);
  }
  /** Measure for so many milliseconds. */
  think(ms) {
    const until = performance.now() + ms,
      N = YAWS * PITCHES;
    while (this.next < N) {
      const i = this.next++;
      heading((i % YAWS) * STEP, LOWEST + Math.floor(i / YAWS) * RISE, _d);
      this.v[i] = 1 / Math.max(0.05, this.solid.ray(this.centre, _d, FAR, BALL));
      if (!(i & 15) && performance.now() > until) return;
    }
    this.smooth();
    this.ready = true;
  }
  /** Poles and branches do not count, and the arm draws in before a corner, not at it. */
  smooth() {
    const { v } = this,
      at = (y, p) => v[clamp(p, 0, PITCHES - 1) * YAWS + ((y + YAWS) % YAWS)],
      w = v.slice();
    for (let p = 0; p < PITCHES; p++)
      for (let y = 0; y < YAWS; y++) w[p * YAWS + y] = middle([at(y - 2, p), at(y - 1, p), at(y, p), at(y + 1, p), at(y + 2, p)]);
    v.set(w);
    for (let p = 0; p < PITCHES; p++) for (let y = 0; y < YAWS; y++) w[p * YAWS + y] = middle([at(y, p - 1), at(y, p), at(y, p + 1)]);
    v.set(w);
    const give = 9 * STEP; // metres it may change from one direction to the next
    for (let p = 0; p < PITCHES; p++)
      for (const way of [1, -1])
        for (let k = 0; k < YAWS * 2; k++) {
          const y = (((way * k) % YAWS) + YAWS) % YAWS,
            i = p * YAWS + y,
            j = p * YAWS + ((y - way + YAWS) % YAWS);
          v[i] = Math.max(v[i], 1 / (1 / v[j] + give));
        }
  }
  /** Metres of arm in this direction. */
  at(yaw, pitch) {
    const y = (((yaw / STEP) % YAWS) + YAWS) % YAWS,
      p = clamp((pitch - LOWEST) / RISE, 0, PITCHES - 1.001);
    const y0 = Math.floor(y) % YAWS,
      y1 = (y0 + 1) % YAWS,
      p0 = Math.floor(p) * YAWS,
      fy = y - Math.floor(y),
      fp = p - Math.floor(p),
      v = this.v;
    const low = v[p0 + y0] * (1 - fy) + v[p0 + y1] * fy,
      high = v[p0 + YAWS + y0] * (1 - fy) + v[p0 + YAWS + y1] * fy;
    return 1 / (low * (1 - fp) + high * fp);
  }
}
const YAWS = 96,
  PITCHES = 30,
  STEP = TAU / YAWS,
  LOWEST = BOTTOM,
  RISE = (TOP - BOTTOM) / (PITCHES - 1);
const middle = list => list.sort((a, b) => a - b)[list.length >> 1];
/** The direction with this yaw and pitch, seen from the car. */
export const heading = (yaw, pitch, out) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

export class Orbit {
  constructor({ centre, turn = new THREE.Quaternion(), half = new THREE.Vector3(1, 0.7, 2.1) }) {
    this.centre = centre.clone();
    this.back = turn.clone().invert();
    this.half = half.clone().addScalar(SKIN);
    this.solid = null;
    this.reach = null;
    this.aspect = 1.6;
    this.at = { yaw: 0, pitch: 0.15, scope: 4, lens: LENS.plain, x: 0, y: 0, roll: 0 };
    this.to = { ...this.at };
    this.speed = 14; // how eagerly it follows
    this.flick = { yaw: 0, pitch: 0 }; // what is left of a throw of the thumb
    this.lift = 0;
    this.climb = 0;
    this.arm = 6;
    this.eye = V();
    this.last = V();
    this.right = V();
    this.up = V();
    this.aim = V();
    this.tan = 0.3;
    this.near = 0.1;
    this.moving = 0;
    this.stuck = 0; // seconds it has been standing in front of something
    this.idle = 0;
    this.asked = 0; // seconds since the last wish, and all wishes in one number: it changes when any of them does
    this.patience = 4; // after so many seconds without one it stands still, whatever is in its way
  }

  /** What it may not walk through: see solid.js. */
  among(solid) {
    this.solid = solid;
    this.reach = new Reach(solid, this.centre);
    return this;
  }

  /** Begin where another camera is, so that nothing jumps. */
  from(camera, aspect) {
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements,
      t = Math.tan((camera.fov * DEG) / 2),
      a = this.at;
    this.aspect = aspect;
    this.aim.set(e[8], e[9], e[10]);
    a.yaw = Math.atan2(this.aim.x, this.aim.z);
    a.pitch = Math.asin(clamp(this.aim.y, -1, 1));
    axes(a.yaw, a.pitch, 0, this.right, this.up);
    a.roll = Math.atan2(e[0] * this.up.x + e[1] * this.up.y + e[2] * this.up.z, e[0] * this.right.x + e[1] * this.right.y + e[2] * this.right.z);
    axes(a.yaw, a.pitch, a.roll, this.right, this.up);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.tan = t;
    _p.copy(this.eye).sub(this.centre);
    const depth = Math.max(1, _p.dot(this.aim)),
      m = this.part();
    a.x = clamp(-_p.dot(this.right) / (depth * t * aspect), -1.2, 1.2);
    a.y = clamp(-_p.dot(this.up) / (depth * t), -1.2, 1.2);
    a.scope = 2 * depth * t * m;
    a.lens = 2 * Math.atan(t * m);
    this.lift = 0;
    this.climb = 0;
    this.arm = _p.length();
    Object.assign(this.to, a, { roll: 0 });
  }

  /** On an upright picture the car has to fit across, not down: the share of the picture's height that counts. */
  part(aspect = this.aspect) {
    return Math.min(1, aspect / 1.5);
  }

  /** How much of a picture the car would fill from where the camera is going: [across, down, x, y].
   *  across, down: 1 is all of the picture. x, y: where the middle of what is seen of it lies, in halves of the picture
   *  from where its centre is: the near end of a car looks larger than the far end.
   *  corners: the corners of its box. scope: metres of picture round it. aspect: the shape of the picture. */
  share(corners, scope = this.to.scope, aspect = this.aspect) {
    const t = this.to,
      m = this.part(aspect),
      high = scope / m;
    const tan = Math.min(WIDEST, Math.tan(t.lens / 2) / m);
    const right = V(),
      up = V(),
      aim = heading(t.yaw, t.pitch, V());
    axes(t.yaw, t.pitch, t.roll, right, up);
    let left = 1e9,
      most = -1e9,
      low = 1e9,
      top = -1e9;
    for (const corner of corners) {
      _p.copy(corner).sub(this.centre);
      const half = Math.max(0.1, high / 2 - _p.dot(aim) * tan); // half the height of the picture, as far away as this corner is
      const x = _p.dot(right) / (half * aspect),
        y = _p.dot(up) / half;
      left = Math.min(left, x);
      most = Math.max(most, x);
      low = Math.min(low, y);
      top = Math.max(top, y);
    }
    return [(most - left) / 2, (top - low) / 2, (most + left) / 2, (top + low) / 2];
  }

  // ── what a player can do ───────────────────────────────────────────────────
  /** Walk round and over, in radians. */
  look(yaw, pitch) {
    const t = this.to;
    if (Math.abs(t.yaw + yaw - this.at.yaw) < 2.4) t.yaw += yaw; // never too far ahead of the picture
    t.pitch = clamp(t.pitch + pitch, BOTTOM, TOP);
    this.speed = 14;
  }
  /** Let go while still moving: it glides to a stop. In radians a second. */
  throw(yaw, pitch) {
    this.flick.yaw = clamp(yaw, -5, 5);
    this.flick.pitch = clamp(pitch, -3, 3);
  }
  /** Closer (k < 1) or further away. */
  closer(k) {
    this.to.scope = clamp(this.to.scope * k, SCOPE.near, SCOPE.far);
    this.speed = 14;
  }
  /** Slide the car about in the picture, in halves of the picture. */
  move(x, y) {
    this.to.x = clamp(this.to.x + x, -0.85, 0.85);
    this.to.y = clamp(this.to.y + y, -0.85, 0.85);
    this.speed = 14;
  }
  /** Tilt the horizon, in radians. */
  lean(roll) {
    this.to.roll = roll;
    this.speed = 14;
  }
  /** Another lens: the angle it sees, in radians. */
  zoom(lens) {
    this.to.lens = clamp(lens, LENS.long, LENS.wide);
    this.speed = 14;
  }

  // ── every frame ────────────────────────────────────────────────────────────
  update(dt, aspect = this.aspect) {
    const a = this.at,
      t = this.to,
      f = this.flick,
      was = this.tan;
    this.aspect = aspect;
    if (this.reach && !this.reach.ready) this.reach.think(5);
    if (f.yaw || f.pitch) {
      this.look(f.yaw * dt, f.pitch * dt);
      const k = Math.exp(-4.5 * dt);
      f.yaw = Math.abs(f.yaw) < 0.03 ? 0 : f.yaw * k;
      f.pitch = Math.abs(f.pitch) < 0.03 ? 0 : f.pitch * k;
    }
    const asked = t.yaw + t.pitch * 3 + t.scope * 5 + t.lens * 7 + t.x * 11 + t.y * 13 + t.roll * 17 + aspect * 19;
    this.idle = asked === this.asked ? this.idle + dt : 0;
    this.asked = asked;
    if (this.idle > this.patience && (!this.reach || this.reach.ready)) {
      this.moving = 0;
      return;
    }
    const old = a.yaw,
      s = this.speed;
    a.yaw = damp(a.yaw, t.yaw, s, dt);
    a.pitch = damp(a.pitch, t.pitch, s, dt);
    for (const k of ['scope', 'lens']) a[k] = Math.exp(damp(Math.log(a[k]), Math.log(t[k]), s * 0.7, dt));
    for (const k of ['x', 'y', 'roll']) a[k] = damp(a[k], t[k], s * 0.8, dt);
    this.last.copy(this.eye);
    this.settle(dt, old);
    // Standing still short of where it was sent: something is in the way for good, so that wish is forgotten.
    const blocked = Math.abs(t.yaw - a.yaw) > 0.002 && this.last.distanceTo(this.eye) < 2e-4;
    this.stuck = blocked ? this.stuck + dt : 0;
    if (this.stuck > 0.6) t.yaw = a.yaw;
    this.moving =
      this.last.distanceTo(this.eye) +
      Math.abs(this.tan - was) +
      Math.abs(t.roll - a.roll) +
      Math.abs(t.x - a.x) +
      Math.abs(t.y - a.y) +
      Math.abs(t.yaw - a.yaw) * 0.5;
  }

  /** Find a place to stand for what is wished for: as wished, or a little higher, or closer. When there is none yet, wait and climb. */
  settle(dt, old) {
    const a = this.at,
      low = this.climb * Math.exp(-1.6 * dt),
      n = this.wanted(a.pitch + this.lift);
    if (this.reach?.ready) this.lift = damp(this.lift, this.higher(n.yaw, n.pitch - this.lift, n.arm), 9, dt);
    // It sinks back from a climb, but not where that brings it closer to the car. Closer means a wider lens, a wider lens points the arm
    // lower, and lower is closer again: it would run in to the car, climb, come back, and never rest.
    const up = this.climb + 0.5 * dt,
      places = [
        [a.yaw, low],
        [a.yaw, this.climb],
        [old, this.climb],
      ];
    if (this.climb > 0) places.unshift([a.yaw, low, true], [a.yaw, this.climb, true], [a.yaw, up, true]);
    for (const [yaw, climb, whole] of places) {
      if (!this.stand(yaw, a.pitch + this.lift + climb, dt, whole)) continue;
      this.climb = climb < 1e-3 ? 0 : climb;
      a.yaw = yaw;
      return;
    }
    this.climb = Math.min(this.climb + 2.4 * dt, TOP - BOTTOM);
    a.yaw = old;
  }

  /** The arm as wished: its direction and length when the camera looks down at this pitch. */
  wanted(pitch) {
    const { tan, dist } = this.optics();
    axes(this.at.yaw, pitch, this.at.roll, this.right, this.up);
    const L = this.shape(this.at.yaw, pitch, tan);
    return { yaw: Math.atan2(_d.x, _d.z), pitch: Math.asin(clamp(_d.y, -1, 1)), arm: dist * L };
  }
  /** Half the picture's height at one metre, how far away that puts the camera, and how high the picture is at the car. */
  optics(aspect = this.aspect) {
    const m = this.part(aspect),
      high = this.at.scope / m,
      tan = Math.min(WIDEST, Math.tan(this.at.lens / 2) / m);
    return { tan, high, dist: high / (2 * tan) };
  }
  /** Leaves the direction of the arm in _d and returns its length for every metre of distance: longer when the car stands off centre. */
  shape(yaw, pitch, tan) {
    heading(yaw, pitch, _d)
      .addScaledVector(this.right, -this.at.x * tan * this.aspect)
      .addScaledVector(this.up, -this.at.y * tan);
    const L = _d.length();
    _d.multiplyScalar(1 / L);
    return L;
  }

  /** How much higher the arm should go for a free view. Climbing costs a little, coming closer costs a little, and the cheaper one wins. */
  higher(yaw, pitch, arm) {
    let lift = 0;
    for (let k = -8; k <= 8; k++) lift = Math.max(lift, this.best(yaw + k * STEP, pitch, arm) - Math.abs(k) * STEP * 1.3); // begin to climb before the wall is there
    return lift || this.best(yaw, pitch, arm);
  }
  best(yaw, pitch, arm) {
    const need = this.body(heading(yaw, pitch, _d)) + 0.15;
    const cost = p => {
      const r = this.reach.at(yaw, p),
        rise = p - pitch;
      return Math.abs(rise) * (rise < 0 ? 5 : 2.9) + 1.44 * Math.log(arm / Math.min(arm, r)) + (r < need ? (6 * (need - r)) / need : 0);
    };
    let at = pitch,
      least = cost(pitch);
    if (least < 0.01) return 0;
    for (let p = Math.max(BOTTOM, pitch - 40 * DEG); p <= TOP; p += 3 * DEG) {
      const c = cost(p);
      if (c < least) {
        least = c;
        at = p;
      }
    }
    for (let step = 1.5 * DEG; step > 0.1 * DEG; step /= 2)
      for (const p of [at - step, at + step]) {
        const c = cost(p);
        if (p <= TOP && c < least) {
          least = c;
          at = p;
        }
      }
    return at - pitch;
  }

  /** From the middle of the car to just outside its paint, in this direction. */
  body(dir) {
    _l.copy(dir).applyQuaternion(this.back);
    const h = this.half,
      p = 8;
    return Math.pow(Math.pow(Math.abs(_l.x) / h.x, p) + Math.pow(Math.abs(_l.y) / h.y, p) + Math.pow(Math.abs(_l.z) / h.z, p), -1 / p);
  }

  /** Try to stand here. Sets the eye and the lens and says true, or leaves everything as it was and says false.
   *  whole: only if the arm does not get shorter than it is and than it is meant to be. */
  stand(yaw, pitch, dt, whole = false) {
    const { tan: wide, high, dist } = this.optics(),
      old = [this.right.clone(), this.up.clone()];
    pitch = clamp(pitch, BOTTOM, TOP);
    let tan = wide,
      L = 1,
      low = 0,
      room = FAR,
      arm = 0,
      want = 0;
    for (let i = 0; i < 3; i++) {
      // the arm's direction depends a little on the lens, and the lens on the length of the arm
      axes(yaw, pitch, this.at.roll, this.right, this.up);
      L = this.shape(yaw, pitch, tan);
      low = this.body(_d);
      if (this.reach?.ready) {
        // a promise, not a wall: the arm draws in towards it, and free() has the last word
        room = this.reach.at(Math.atan2(_d.x, _d.z), Math.asin(clamp(_d.y, -1, 1)));
        room = Math.max(room, damp(this.arm, room, 16, dt));
      }
      want = Math.max(low, Math.min(dist * L, FAR));
      arm = Math.max(low, Math.min(damp(this.arm, want, this.speed * 0.75, dt), room));
      tan = Math.min(WIDEST, (high * L) / (2 * arm));
    }
    const ok = this.free(yaw, pitch, tan, arm, low);
    if (!ok || (whole && ok.arm < Math.min(this.arm, want) - 0.005)) {
      this.right.copy(old[0]);
      this.up.copy(old[1]);
      return false;
    }
    this.arm = ok.arm;
    this.eye.copy(this.centre).addScaledVector(_d, ok.arm);
    this.tan = Math.min(WIDEST, (high * ok.L) / (2 * ok.arm));
    heading(yaw, ok.pitch, this.aim);
    const gap = this.solid ? this.solid.touch(this.eye.x, this.eye.y, this.eye.z, 1.2) : 1.2;
    this.near = clamp(Math.min(gap, ok.arm - low + SKIN) * 0.42, 0.06, 0.5);
    return true;
  }

  /** The exact answer: is the way there open, and is there room for the lens? Comes closer, or rises over what it stands on, until there is. */
  free(yaw, pitch, tan, arm, low) {
    const S = this.solid;
    let L = this.shape(yaw, pitch, tan);
    if (!S) return { arm, pitch, L };
    const open = this.open(arm);
    if (open < arm) arm = open - 0.02;
    for (let i = 0; i < 24 && arm >= low - 0.001; i++) {
      _p.copy(this.centre).addScaledVector(_d, arm);
      const gap = S.touch(_p.x, _p.y, _p.z, BALL);
      if (gap >= BALL - 0.004) return { arm, pitch, L };
      _c.set(_p.x - S.near.x, _p.y - S.near.y, _p.z - S.near.z).multiplyScalar(1 / Math.max(gap, 1e-4));
      if (_c.y > 0.5 && pitch < TOP) {
        // it touches the ground: a little higher
        pitch = Math.min(TOP, pitch + (BALL - gap + 0.012) / (arm * Math.max(0.35, Math.cos(pitch))));
        axes(yaw, pitch, this.at.roll, this.right, this.up);
        L = this.shape(yaw, pitch, tan);
        if (this.open(arm) < arm) return null;
      } else {
        const out = -_d.dot(_c);
        arm -= clamp(out > 0.2 ? (BALL - gap) / out : 0.12, 0.03, 0.5);
      }
    }
    return null;
  }
  /** How far the way in direction _d is open. What can be walked round (a mast, a palm, another car) does not close it:
   *  there only has to be a way past it, on the left, on the right or over the top. */
  open(arm) {
    const S = this.solid,
      straight = S.ray(this.centre, _d, arm + 0.02, 0);
    if (straight >= arm) return arm;
    const dir = _d.clone(),
      x = V().crossVectors(UP, dir).normalize(),
      y = V().crossVectors(dir, x),
      step = clamp(arm * 0.11, 0.45, 1.9);
    for (const [a, b] of ROUND) {
      _l.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b); // sideways, then back behind it
      _c.copy(dir).multiplyScalar(arm).addScaledVector(_l, step);
      const far = _c.length(),
        corner = V().copy(this.centre).add(_c);
      if (S.ray(this.centre, _c.multiplyScalar(1 / far), far, 0) < far - 0.001) continue;
      if (S.ray(corner, _l.negate(), step, 0) >= step - 0.001) return arm;
    }
    return straight;
  }

  // ── what the picture needs ─────────────────────────────────────────────────
  get fov() {
    return (2 * Math.atan(this.tan)) / DEG;
  }
  write(camera) {
    camera.position.copy(this.eye);
    camera.quaternion.setFromRotationMatrix(_m.makeBasis(this.right, this.up, this.aim));
    camera.fov = this.fov;
    camera.near = this.near;
    camera.aspect = this.aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  /** The direction in which a point of the picture lies (x, y from -1 to 1). */
  through(x, y, out = V()) {
    return out
      .copy(this.aim)
      .negate()
      .addScaledVector(this.right, x * this.tan * this.aspect)
      .addScaledVector(this.up, y * this.tan)
      .normalize();
  }
  /** How far in front of the lens something is. */
  depth(point) {
    return -_p.copy(point).sub(this.eye).dot(this.aim);
  }
}

/** Right and up of a camera that looks back along yaw and pitch, rolled by roll. */
function axes(yaw, pitch, roll, right, up) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    c = Math.cos(roll),
    s = Math.sin(roll);
  const rx = cy,
    rz = -sy,
    ux = -sp * sy,
    uy = cp,
    uz = -sp * cy;
  right.set(rx * c + ux * s, uy * s, rz * c + uz * s);
  up.set(ux * c - rx * s, uy * c, uz * c - rz * s);
}
