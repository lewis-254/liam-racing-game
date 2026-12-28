// The racing line: the smoothest path that fits between the edges, and how fast each metre of it can be taken.
import { clamp, mod } from '../core/math.js';
export function racingLine(track, { margin = 1.7, step = 6 } = {}) {
  const N = Math.floor(track.length / step),
    D = new Float64Array(N),
    X = new Float64Array(N),
    Z = new Float64Array(N),
    Y = new Float64Array(N),
    idx = i => Math.floor((i * step) / track.ds) % track.n;
  const place = i => {
    const k = idx(i);
    X[i] = track.px[k] + track.rx[k] * D[i];
    Y[i] = track.py[k] + track.ry[k] * D[i];
    Z[i] = track.pz[k] + track.rz[k] * D[i];
  };
  for (let i = 0; i < N; i++) place(i);
  // relax bending energy (not length: that would just hug the inside), coarse spans first
  const E = 0.035,
    sweeps = [
      [14, 160],
      [8, 160],
      [5, 160],
      [3, 160],
      [2, 120],
      [1, 80],
    ];
  for (const [span, count] of sweeps)
    for (let it = 0; it < count; it++)
      for (let q = 0; q < N; q++) {
        const i = it & 1 ? N - 1 - q : q,
          a = mod(i - span, N),
          b = (i + span) % N,
          a2 = mod(i - 2 * span, N),
          b2 = (i + 2 * span) % N,
          k = idx(i);
        const T = A => ((4 * (A[a] + A[b]) - A[a2] - A[b2]) / 6) * (1 - E) + ((A[a] + A[b]) / 2) * E - A[i];
        const mx = T(X),
          my = T(Y),
          mz = T(Z);
        let lo = -(track.hw[k] - margin),
          hi = track.hw[k] - margin;
        for (const o of track.islands) {
          const g = track.gap(o.s, i * step);
          if (g > -25 && g < o.len + 10) {
            if (o.d <= 0) lo = Math.max(lo, o.d + o.w / 2 + margin);
            else hi = Math.min(hi, o.d - o.w / 2 - margin);
          }
        }
        D[i] = clamp(D[i] + (mx * track.rx[k] + my * track.ry[k] + mz * track.rz[k]) * 0.8, lo, hi);
        place(i);
      }
  const K = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = mod(i - 2, N),
      b = (i + 2) % N,
      x1 = X[i] - X[a],
      y1 = Y[i] - Y[a],
      z1 = Z[i] - Z[a],
      x2 = X[b] - X[i],
      y2 = Y[b] - Y[i],
      z2 = Z[b] - Z[i],
      l1 = Math.hypot(x1, y1, z1) || 1,
      l2 = Math.hypot(x2, y2, z2) || 1,
      k = idx(i);
    K[i] = ((x2 / l2 - x1 / l1) * track.rx[k] + (y2 / l2 - y1 / l1) * track.ry[k] + (z2 / l2 - z1 / l1) * track.rz[k]) / ((l1 + l2) / 2);
  } // sideways bend measured in the road's own surface, so loops and rolls count as straight
  const at = (A, s) => {
    const x = track.wrap(s) / step,
      i = Math.floor(x) % N,
      j = (i + 1) % N,
      f = x - Math.floor(x);
    return A[i] * (1 - f) + A[j] * f;
  };
  return {
    step,
    D,
    K,
    n: N,
    d: s => at(D, s),
    k: s => at(K, s),
    /** fastest safe speed at every node for a car with this grip, top speed, brakes and pull */
    speeds(spec, { grip = 1, brake = 26, look = 1 } = {}) {
      const v = new Float64Array(N),
        g = spec.grip * grip;
      for (let i = 0; i < N; i++) {
        const k = idx(i),
          sf = SURF[track.surf[k]],
          load = Math.max(0.35, 1 + track.kv[k] * 14);
        v[i] = Math.min(spec.vmax, Math.sqrt((g * sf * load) / Math.max(1e-4, Math.abs(K[i]))));
      }
      for (let r = 0; r < 2; r++)
        for (let i = N - 1; i >= 0; i--) {
          const j = (i + 1) % N;
          v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * brake * (0.4 + 0.6 * SURF[track.surf[idx(i)]]) * step));
        }
      return s => at(v, s + look);
    },
  };
}
import { SURFACES, SURF_NAMES } from './track.js';
const SURF = SURF_NAMES.map(n => SURFACES[n].grip);
