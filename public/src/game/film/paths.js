// Where every car was, thirty times a second, for the whole race. The scout writes it; the cutting room reads it to rehearse a camera
// against a moment long before the moment is shown. paths.at(t, car) gives a figure with the same fields a camera reads from a real car.
import * as THREE from 'three';
import { Track } from '../../track/track.js';
import { lerp, wrapAngle } from '../../core/math.js';

export const STEP = 1 / 30;
/** What a car is doing, one bit each. */
export const FLAG = { grounded: 1, drifting: 2, sunbird: 4, out: 8, spinning: 16, boosting: 32, falling: 64 };

/** A car as a camera sees it. */
export class Figure {
  constructor(info) {
    this.info = info;
    this.index = info.index;
    this.half = info.half;
    this.f = Track.frame();
    this.pos = new THREE.Vector3();
    this.fwd = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.s = this.d = this.y = this.v = this.psi = this.phi = 0;
    this.out = false;
  }
}

export class Paths {
  constructor(track, cars) {
    this.track = track;
    this.cars = cars;
    this.time = [];
    this.rows = cars.map(() => ({ way: [], d: [], y: [], v: [], psi: [], phi: [], flags: [], place: [] }));
    this.others = []; // traffic close to a player: [[index, s, d], ...] for every sample
    this.gap = []; // metres between the player and the storm, where there is one
  }
  get length() {
    return this.time.length;
  }
  get from() {
    return this.time[0] ?? 0;
  }
  get to() {
    return this.time.at(-1) ?? 0;
  }

  /** Write down this instant. */
  add(t, session, storm) {
    this.time.push(t);
    session.cars.forEach((c, i) => {
      const r = this.rows[i];
      r.way.push(c.progress);
      r.d.push(c.d);
      r.y.push(c.y);
      r.v.push(c.v);
      r.psi.push(c.psi);
      r.phi.push(c.phi);
      r.place.push(c.place || 0);
      r.flags.push(
        (c.grounded ? 1 : 0) |
          (c.drifting ? 2 : 0) |
          (c.sunT > 0 ? 4 : 0) |
          (c.out ? 8 : 0) |
          (c.spinT > 0 ? 16 : 0) |
          (c.boosting ? 32 : 0) |
          (c.falling > 0 ? 64 : 0),
      );
    });
    const near = [];
    session.traffic.forEach((o, i) => {
      for (const p of session.players) {
        const g = this.track.gap(p.s, o.s);
        if (g < -45 || g > 90) continue;
        near.push([i, o.s, o.d]);
        break;
      }
    });
    this.others.push(near);
    this.gap.push(storm ? storm.gap : 1e9);
  }

  /** Number of the last sample at or before t. */
  index(t) {
    const T = this.time,
      n = T.length;
    let i = Math.max(0, Math.min(n - 1, Math.floor((t - this.from) / STEP)));
    while (i > 0 && T[i] > t) i--;
    while (i < n - 1 && T[i + 1] <= t) i++;
    return i;
  }
  flag(t, car, bit) {
    return (this.rows[car].flags[this.index(t)] & bit) !== 0;
  }
  value(t, car, name) {
    const i = this.index(t),
      A = this.rows[car][name],
      j = Math.min(i + 1, A.length - 1),
      T = this.time;
    const k = j === i ? 0 : Math.min(1, Math.max(0, (t - T[i]) / (T[j] - T[i] || 1)));
    return A[i] + (Math.abs(A[j] - A[i]) > 60 ? 0 : (A[j] - A[i]) * k);
  }

  /** The car at time t, as a figure. Pass the figure you were given before to use it again. */
  at(t, car, out = new Figure(this.cars[car])) {
    const T = this.time,
      i = this.index(t),
      j = Math.min(i + 1, T.length - 1),
      r = this.rows[car];
    const jump = Math.abs(r.way[j] - r.way[i]) > 12; // put back on the road: no in-between
    const k = j === i || jump ? 0 : Math.min(1, Math.max(0, (t - T[i]) / (T[j] - T[i] || 1)));
    const mix = A => lerp(A[i], A[j], k),
      turn = A => wrapAngle(A[i] + wrapAngle(A[j] - A[i]) * k);
    out.way = mix(r.way);
    out.s = this.track.wrap(out.way);
    out.d = mix(r.d);
    out.y = mix(r.y);
    out.v = mix(r.v);
    out.psi = turn(r.psi);
    out.phi = turn(r.phi);
    out.place = r.place[i];
    out.grounded = (r.flags[i] & FLAG.grounded) !== 0;
    out.drifting = (r.flags[i] & FLAG.drifting) !== 0;
    out.sunT = r.flags[i] & FLAG.sunbird ? 1 : 0;
    out.boosting = (r.flags[i] & FLAG.boosting) !== 0;
    out.out = (r.flags[i] & FLAG.out) !== 0;
    const f = this.track.at(out.s, out.f),
      rise = (r.y[j] - r.y[i]) / STEP;
    out.pos.copy(f.p).addScaledVector(f.r, out.d).addScaledVector(f.u, out.y);
    out.up.copy(f.u);
    out.fwd.copy(f.t).multiplyScalar(Math.cos(out.psi)).addScaledVector(f.r, Math.sin(out.psi));
    out.vel
      .copy(f.t)
      .multiplyScalar(Math.cos(out.phi) * out.v)
      .addScaledVector(f.r, Math.sin(out.phi) * out.v)
      .addScaledVector(f.u, jump ? 0 : rise);
    return out;
  }
  /** Everybody at time t: { you, cars, traffic }, reusing what is passed in. */
  cast(t, star, out = { cars: this.cars.map(c => new Figure(c)) }) {
    out.cars.forEach((f, i) => this.at(t, i, f));
    out.you = out.cars[star];
    out.traffic = this.others[this.index(t)] || [];
    out.time = t;
    return out;
  }
}
