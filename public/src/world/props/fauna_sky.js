// Small companies of birds: wheeling on a thermal, streaming past in a flock, hanging on the sea wind, or sitting about until a car comes.
import * as THREE from 'three';
import { rng, clamp, lerp, wrapAngle, damp } from '../../core/math.js';
import { Crowd, Views, watchCar } from './fauna_crowd.js';

const TAU = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos,
  sm = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
const A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  C = new THREE.Vector3();

const PATHS = {
  // one thermal, everyone turning the same way at a different height
  soar(o, b, t, p) {
    const a = b.a + b.w * t,
      r = b.r * (1 + 0.16 * sin(t * 0.07 + b.s));
    return p.set(
      o.at.x + o.r * 0.22 * sin(t * 0.021 + b.s * 0.3) + cos(a) * r,
      o.at.y + b.h + o.r * 0.06 * sin(t * 0.09 + b.s * 2),
      o.at.z + o.r * 0.22 * cos(t * 0.017 + b.s * 0.2) + sin(a) * r,
    );
  },
  // a tight flock on a winding closed course; every bird follows the leader's track a little later and breathes in and out
  stream(o, b, t, p) {
    const q = ((t - b.lag) * o.speed) / (o.r * 1.75) + o.ph,
      d = o.spread * (0.65 + 0.35 * sin(t * 0.9 - b.lag * 2.2)) * (1 + 1.7 * o.open),
      a = b.a + t * b.w;
    return p.set(
      o.at.x + o.r * sin(q) + d * b.ox + d * 0.3 * sin(a),
      o.at.y + o.r * 0.12 * sin(q * 3 + 0.7) + d * 0.55 * b.oy + d * 0.2 * cos(a * 1.3),
      o.at.z + o.r * 0.62 * sin(q * 2 + 0.5) + d * b.oz + d * 0.3 * cos(a),
    );
  },
  // each on its own lazy figure, rising into the wind and sliding down it
  wheel(o, b, t, p) {
    const a = b.a + b.w * t;
    return p.set(
      o.at.x + b.cx + b.r * sin(a),
      o.at.y + b.h + b.r * 0.13 * sin(a * 2 + b.s) + 1.1 * sin(t * 0.5 + b.s) + o.open * (1 + (b.s % 3)),
      o.at.z + b.cz + b.r * 0.72 * sin(a + 0.9 + 0.6 * sin(a * 0.5 + b.s)),
    );
  },
};

export class SkyFlock {
  /** at: [x, y, z] middle of the company, r: how far it ranges. mode: 'soar' | 'stream' | 'wheel' | 'perch' | 'flit' (chosen by kind if left out).
   *  spots: [[x, y, z, yaw], ...] places to sit (mode 'perch' or 'flit'); trigger: metres at which a car puts them up; feed: they peck about on the ground. */
  constructor({
    asset,
    count = 8,
    at = [0, 40, 0],
    r = 40,
    mode,
    seed = 1,
    spots = null,
    trigger = 38,
    feed = false,
    speed,
    spread,
    scale = 1,
    dir = 0,
    cast,
  } = {}) {
    const sp = asset.sp,
      h = sp.habits,
      q = rng(seed * 6151 + 11);
    this.mode = mode = spots && !(mode === 'flit' || h.mode === 'flit') ? 'perch' : mode || h.mode || 'soar';
    if (spots) count = Math.min(count === 8 ? spots.length : count, mode === 'flit' ? count : spots.length);
    this.count = count;
    this.at = at.isVector3 ? at.clone() : new THREE.Vector3(...at);
    this.r = r;
    this.speed = speed ?? h.speed;
    this.spread = spread ?? Math.max(1.2, Math.cbrt(count) * sp.scale * 5.2);
    this.ph = q() * TAU;
    this.sail = h.sail;
    this.beat = h.beat;
    this.rig = asset.rig;
    this.trigger = trigger;
    this.feed = feed;
    this.spots = spots;
    this.views = new Views();
    this.q = q;
    this.burst = this.open = 0;
    this.group = new THREE.Group();
    this.group.name = 'birds:' + asset.kind;
    this.crowd = new Crowd(asset, count, { cast: cast ?? (mode === 'perch' || mode === 'flit'), name: asset.kind });
    this.group.add(this.crowd.group);
    this.group.matrixAutoUpdate = false;
    const way = dir || (q() < 0.5 ? 1 : -1);
    this.list = [];
    for (let i = 0; i < count; i++) {
      const v = sp.variants ? sp.variants(q, i) : {},
        k = q.range(0.93, 1.06),
        a = q() * TAU,
        d = Math.cbrt(q()),
        e = Math.acos(2 * q() - 1),
        b = {
          a,
          s: q() * 40,
          sc: sp.scale * scale * q.range(0.92, 1.07) * (v.s || 1),
          col: [(v.col?.[0] ?? 1) * k, (v.col?.[1] ?? 1) * k, (v.col?.[2] ?? 1) * k],
          p: q(),
          g: q(),
          fl: 0,
          roll: 0,
          rate: q.range(0.92, 1.1),
          r: 0,
          w: 0,
          h: 0,
          lag: 0,
          ox: d * sin(e) * cos(a),
          oy: d * cos(e),
          oz: d * sin(e) * sin(a),
          cx: 0,
          cz: 0,
          up: -1,
          T: 1,
          x: 0,
          y: 0,
          z: 0,
          yaw: q() * TAU,
          home: i,
          to: i,
          wait: q.range(1, 7),
          th: 0,
          sg: 1,
        };
      if (mode === 'soar') {
        b.r = r * q.range(0.32, 1);
        b.w = (way * this.speed * q.range(0.9, 1.1)) / b.r;
        b.h = r * 0.3 * (q() - 0.5) * 2;
      } else if (mode === 'stream') {
        b.lag = (i / count) * Math.max(0.4, count * 0.035) + q() * 0.3;
        b.w = q.range(0.5, 1.2) * q.sign();
      } else if (mode === 'wheel') {
        const c = Math.sqrt(q()) * r * 0.6;
        b.cx = c * sin(a * 3);
        b.cz = c * cos(a * 3);
        b.r = r * q.range(0.28, 0.6);
        b.w = (q.sign() * this.speed * 0.8) / b.r;
        b.h = r * 0.16 * (q() - 0.5) * 2;
      } else {
        const s = this.spot(b.home);
        b.x = s[0];
        b.y = s[1];
        b.z = s[2];
        b.yaw = s[3] ?? b.yaw;
      }
      this.list.push(b);
    }
  }
  spot(i) {
    const S = this.spots;
    if (S) {
      const s = S[i % S.length];
      return s.isVector3 ? [s.x, s.y, s.z] : s;
    }
    this._gen ||= [];
    if (!this._gen[i]) {
      const q = this.q,
        a = q() * TAU,
        d = Math.sqrt(q()) * this.r;
      this._gen[i] = [this.at.x + sin(a) * d, this.at.y + q.range(-0.1, 0.25) * this.r, this.at.z + cos(a) * d, q() * TAU];
    }
    return this._gen[i];
  }
  /** The car sounds its horn: horn(car) or horn(position). Sitting birds go up; a flock on the wing bursts apart and closes again. */
  horn(at, radius = 80) {
    const p = at.pos || at;
    if (this.mode === 'perch' || this.mode === 'flit') return this.disturb(p, radius);
    if (Math.hypot(this.at.x - p.x, this.at.z - p.z) > radius + this.r * 1.6) return 0;
    this.burst = 1;
    return this.count;
  }
  /** Put every sitting bird within radius of pos into the air. */
  disturb(pos, radius = 30) {
    let n = 0;
    for (const b of this.list)
      if (b.up < 0 && Math.hypot(b.x - pos.x, b.z - pos.z) < radius && !(b.wait < 0)) {
        b.alarm = this.q.range(0, 0.5) + (Math.hypot(b.x - pos.x, b.z - pos.z) / radius) * 0.5;
        n++;
      }
    return n;
  }
  update(dt, t, cameras) {
    const { crowd, rig, list, mode } = this,
      car = watchCar(t, dt);
    this.views.set(cameras);
    crowd.begin(this.views);
    if (this.burst > 0 || this.open > 0.001) {
      this.burst -= dt * 1.6;
      this.open = damp(this.open, this.burst > 0 ? 1 : 0, this.burst > 0 ? 4.5 : 0.9, dt);
    }
    const sit = mode === 'perch' || mode === 'flit';
    if (sit && car.on && this.trigger > 0) {
      const lead = Math.min(car.v * 0.8, 34),
        k = car.v > 0.5 ? lead / car.v : 0;
      for (const b of list)
        if (b.up < 0 && !(b.alarm > 0) && Math.hypot(b.x - car.p.x - car.vx * k, b.z - car.p.z - car.vz * k) < this.trigger && car.v > 3)
          b.alarm = this.q.range(0.02, 0.55);
    }
    for (const b of list) {
      if (sit) this.hop(b, dt, t);
      else this.fly(b, dt, t, PATHS[mode]);
    }
    crowd.end();
  }
  /** birds that are always on the wing */
  fly(b, dt, t, path) {
    path(this, b, t, A);
    path(this, b, t + 0.14, B);
    path(this, b, t + 0.28, C);
    const vx = (B.x - A.x) / 0.14,
      vy = (B.y - A.y) / 0.14,
      vz = (B.z - A.z) / 0.14,
      ax = ((C.x - B.x) / 0.14 - vx) / 0.14,
      az = ((C.z - B.z) / 0.14 - vz) / 0.14,
      v = Math.hypot(vx, vz) || 1,
      yaw = Math.atan2(-vx, -vz),
      side = ax * cos(yaw) - az * sin(yaw);
    b.roll = damp(b.roll, -clamp(Math.atan(side / 9.8), -1, 1), 4, dt);
    const n = sin(t * 0.55 + b.s) * 0.5 + sin(t * 1.31 + b.s * 1.7) * 0.3 + sin(t * 0.23 + b.s * 3.1) * 0.2;
    const want = vy > 0.9 || n > lerp(-1, 0.92, this.sail) ? 1 : 0;
    b.fl = damp(b.fl, want, 5, dt);
    b.p = (b.p + dt * this.beat * b.rate * (1 + clamp(vy * 0.08, -0.2, 0.35))) % 1;
    b.g = (b.g + dt / 7) % 1;
    b.x = A.x;
    b.y = A.y;
    b.z = A.z;
    this.crowd.add(
      A.x,
      A.y,
      A.z,
      yaw,
      Math.atan2(vy, v) * 0.8,
      b.sc,
      this.rig.frame('glide', b.g),
      this.rig.frame('flap', b.p),
      sm(0.02, 0.98, b.fl),
      0.5,
      b.col[0],
      b.col[1],
      b.col[2],
      b.roll,
    );
  }
  /** birds that sit, fly off and settle again; flitting ones move from flower to flower and hang in front of each */
  hop(b, dt, t) {
    const { rig, crowd, mode } = this,
      c = rig.clips;
    if (b.up < 0) {
      b.g = (b.g + (dt / c.perch.seconds) * b.rate) % 1;
      b.wait -= dt;
      let go = false;
      if (b.alarm > 0) {
        b.alarm -= dt;
        go = b.alarm <= 0;
      } else if (mode === 'flit' && b.wait < 0) {
        go = true;
      } else if (mode === 'perch' && b.wait < 0) {
        b.wait = this.q.range(3, 11);
        b.eat = this.feed && this.q() < 0.7;
      }
      if (go) {
        b.alarm = 0;
        b.up = 0;
        b.sx = b.x;
        b.sy = b.y;
        b.sz = b.z;
        const car = watchCar.car;
        if (mode === 'flit') {
          const n = this.spots ? this.spots.length : Math.max(5, this.count * 3);
          b.to = Math.floor(this.q() * n);
          const s = this.spot(b.to);
          b.T = Math.hypot(s[0] - b.x, s[1] - b.y, s[2] - b.z) / this.speed + 2.6 + this.q() * 1.6;
        } else {
          b.to = b.home;
          b.T = this.q.range(7, 12);
          const away = car.on ? Math.atan2(b.x - car.p.x, b.z - car.p.z) : this.q() * TAU;
          b.th = away + this.q.range(-0.6, 0.6);
          b.sg = this.q.sign();
          b.r = ((b.T * this.speed) / TAU) * 0.8;
          b.h = this.q.range(0.5, 1) * Math.min(9, b.r * 0.8);
        }
      } else {
        const eat = b.eat || (this.feed && b.eat === undefined);
        crowd.add(
          b.x,
          b.y,
          b.z,
          b.yaw,
          0,
          b.sc,
          rig.frame(eat ? 'peck' : 'perch', eat ? (b.g * c.perch.seconds) / c.peck.seconds : b.g),
          0,
          0,
          0.5,
          b.col[0],
          b.col[1],
          b.col[2],
        );
        return;
      }
    }
    b.up += dt;
    const u = Math.min(1, b.up / b.T);
    this.arc(b, u, A);
    this.arc(b, Math.min(1, u + 0.012), B);
    this.arc(b, Math.max(0, u - 0.012), C);
    const h = (Math.min(1, u + 0.012) - Math.max(0, u - 0.012)) * b.T || 1,
      vx = (B.x - C.x) / h,
      vy = (B.y - C.y) / h,
      vz = (B.z - C.z) / h,
      v = Math.hypot(vx, vz),
      s = this.spot(b.to);
    const hang = mode === 'flit' ? sm(b.T - 3, b.T - 2.4, b.up) * (1 - sm(b.T - 0.7, b.T - 0.35, b.up)) : 0;
    if (v > 0.4) b.head = Math.atan2(-vx, -vz);
    const wantYaw = u > 0.97 || hang > 0.5 ? (s[3] ?? b.head ?? b.yaw) : (b.head ?? b.yaw),
      turn = wrapAngle(wantYaw - b.yaw);
    b.yaw += turn * (1 - Math.exp(-dt * 7));
    b.roll = damp(b.roll, clamp(-turn * -1.6, -0.9, 0.9) * sm(1, 4, v), 5, dt);
    b.p = (b.p + dt * this.beat * (1.1 - 0.15 * u)) % 1;
    b.x = A.x;
    b.y = A.y;
    b.z = A.z;
    const on = sm(0, 0.16, b.up),
      off = sm(b.T - 0.28, b.T, b.up),
      near = on * (1 - off),
      pitch = clamp(Math.atan2(vy, Math.max(1.5, v)), -0.7, 0.9) * near + 0.5 * sm(b.T - 0.9, b.T - 0.3, b.up) * (1 - off) * (hang > 0.1 ? 0 : 1);
    const fly = hang > 0.5 && c.hover ? 'hover' : 'flap';
    crowd.add(
      A.x,
      A.y,
      A.z,
      b.yaw,
      hang > 0.5 && c.hover ? 0 : pitch,
      b.sc,
      rig.frame(fly, b.p),
      rig.frame('perch', b.g),
      near > 0.5 ? 0 : 1 - near * 2,
      0.5,
      b.col[0],
      b.col[1],
      b.col[2],
      b.roll * near,
    );
    if (u >= 1) {
      b.up = -1;
      b.home = b.to;
      b.x = s[0];
      b.y = s[1];
      b.z = s[2];
      b.roll = 0;
      b.wait = this.q.range(mode === 'flit' ? 0.4 : 3, mode === 'flit' ? 4 : 10);
    }
  }
  arc(b, u, p) {
    const s = this.spot(b.to);
    if (this.mode === 'flit') {
      const e = sm(0, 1 - 2.9 / b.T, u),
        k = sm(1 - 0.7 / b.T, 1, u),
        d = Math.hypot(s[0] - b.sx, s[2] - b.sz),
        y = s[3] ?? 0;
      const hx = s[0] + sin(y) * 0.34,
        hz = s[2] + cos(y) * 0.34,
        hy = s[1] + 0.1 + 0.02 * sin(u * 40);
      p.set(lerp(b.sx, hx, e), lerp(b.sy, hy, e) + sin(Math.PI * e) * (0.3 + d * 0.12), lerp(b.sz, hz, e));
      p.x += (s[0] - hx) * k;
      p.y += (s[1] - hy) * k;
      p.z += (s[2] - hz) * k;
      return p;
    }
    const e = (u - (sin(TAU * u) / TAU) * 0.55) * TAU,
      f = b.r * sin(e),
      g = b.r * (1 - cos(e)) * b.sg,
      st = sin(b.th),
      ct = cos(b.th);
    return p.set(
      s[0] + st * f + ct * g,
      s[1] + b.h * Math.pow(Math.max(0, sin(Math.PI * u)), 0.75) * (1 + 0.15 * sin(e * 3)),
      s[2] + ct * f - st * g,
    );
  }
  info() {
    return { birds: this.count, drawn: [...this.crowd.n] };
  }
  dispose() {
    this.crowd.dispose();
  }
}
