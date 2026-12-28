// Records a lap as a few numbers every six metres. Used for ghosts, lap deltas, and for Kivuli, who drives what you drove.
import { CarSim } from '../car/physics.js';
import { lerp } from '../core/math.js';
const STEP = 6,
  r2 = x => Math.round(x * 100) / 100;
export class Recorder {
  constructor(track) {
    this.track = track;
    this.n = Math.floor(track.length / STEP);
    this.reset();
  }
  reset() {
    this.i = -1;
    this.d = [];
    this.v = [];
    this.t = [];
    this.y = [];
    this.a = [];
    this.whole = false;
  }
  start() {
    this.reset();
    this.whole = true;
  }
  tick(car, time) {
    if (!this.whole) return;
    const i = Math.min(this.n - 1, Math.floor(car.s / STEP));
    if (i < this.i || i > this.i + 12) return;
    while (this.i < i) {
      this.i++;
      this.d.push(r2(car.d));
      this.v.push(r2(car.v));
      this.t.push(Math.round(time * 1000) / 1000);
      this.y.push(r2(car.y));
      this.a.push(r2(car.psi));
    }
  }
  take(time) {
    const ok = this.whole && this.i >= this.n - 3;
    const out = ok ? { step: STEP, n: this.d.length, time, d: this.d, v: this.v, t: this.t, y: this.y, a: this.a } : null;
    this.start();
    return out;
  }
}
/** Was this lap driven on the road as it is now? A road that has been built anew since then would lead the ghost through its walls. A lap knows how long its road was; older ones only how many samples it took. */
export const fits = (rec, track) =>
  !!rec?.n &&
  rec.n * STEP > track.length - 3 * STEP - 1 &&
  rec.n * STEP <= track.length + 1 &&
  (rec.length == null || Math.abs(rec.length - track.length) <= 1);
/** seconds into the recorded lap at which it passed s */
export const timeAt = (rec, s) => {
  const x = s / rec.step,
    i = Math.min(rec.n - 1, Math.floor(x)),
    j = Math.min(rec.n - 1, i + 1);
  return lerp(rec.t[i], rec.t[j], x - Math.floor(x));
};
/** A see-through car that replays a recorded lap. */
export class GhostSim extends CarSim {
  constructor(track, spec, rec) {
    super(track, spec, {});
    this.rec = rec;
    this.k = 0;
    this.warmth = 0.4;
    this.isGhost = true;
  }
  at(time, dt) {
    const R = this.rec,
      n = R.n,
      last = R.t[n - 1];
    if (time < R.t[this.k]) this.k = 0;
    while (this.k < n - 2 && R.t[this.k + 1] < time) this.k++;
    const k = this.k,
      f = Math.min(1, Math.max(0, (time - R.t[k]) / Math.max(1e-3, R.t[k + 1] - R.t[k])));
    const home = time > last ? Math.min(1, (time - last) / Math.max(1e-3, R.time - last)) : 0; // from the last sample to the line
    this.s = Math.min(this.track.length - 0.01, lerp((k + f) * R.step, this.track.length, home));
    this.d = lerp(R.d[k], R.d[k + 1], f);
    this.v = lerp(R.v[k], R.v[k + 1], f);
    this.y = lerp(R.y[k], R.y[k + 1], f);
    this.psi = this.phi = lerp(R.a[k], R.a[k + 1], f);
    this.grounded = this.y < 0.1;
    this.hidden = time > R.time + 0.2;
    this.pose(dt);
  }
}
