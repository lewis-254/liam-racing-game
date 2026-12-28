// Percussion. hit(name, { vel, sr, seed, tune, dur }) -> { l, r? }. Skins are modal with a pitch drop, rattles are clouds of tiny collisions, metal is inharmonic.
// tune: semitones. dur: seconds, only for risers and drops. A hard hit peaks near 1.
import { TAU, rand, noise, biquad, filt, eq, svf, soft, drive, norm, peak, scale, tail, clamp, lerp } from './dsp.js';

const semis = t => Math.pow(2, (t || 0) / 12);
/** Modes of one skin sharing a falling pitch. modes: [[ratio, amp, t60], ...], bends: [[amount, tau], ...] as multiples of f. */
function skin(f, modes, bends, sr, n, at = 0.0012) {
  const o = new Float32Array(n),
    ph = new Float64Array(n);
  let p = 0;
  const B = bends.map(([a, t]) => [a, Math.exp(-1 / (t * sr))]);
  for (let i = 0; i < n; i++) {
    let g = 1;
    for (const b of B) {
      g += b[0];
      b[0] *= b[1];
    }
    p += (f * g) / sr;
    ph[i] = p;
  }
  modes.forEach(([r, a, t], k) => {
    const d = Math.exp(-6.908 / (t * sr)),
      m = Math.min(n, Math.ceil(t * 1.2 * sr));
    let e = a;
    for (let i = 0; i < m; i++) {
      o[i] += Math.sin(TAU * r * ph[i] + k * 0.9) * e;
      e *= d;
    }
  });
  const A = Math.max(1, at * sr);
  for (let i = 0; i < A && i < n; i++) o[i] *= i / A;
  return o;
}
/** Filtered noise with an exponential fall, added to x. shape: [[level, tau], ...] */
function puff(x, sr, seed, bands, shape, at = 0.0006) {
  const n = Math.min(x.length, Math.ceil(Math.max(...shape.map(s => s[1])) * 7 * sr)),
    z = noise(n, seed);
  for (const [t, f, q, g] of bands) filt(z, biquad(t, f, q, g, sr));
  const E = shape.map(([a, t]) => [a, Math.exp(-1 / (t * sr))]),
    A = at * sr;
  for (let i = 0; i < n; i++) {
    let e = 0;
    for (const s of E) {
      e += s[0];
      s[0] *= s[1];
    }
    x[i] += z[i] * e * (i < A ? i / A : 1);
  }
  return x;
}
/** Seeds, beads and jingles: many short pings through a few resonances, scattered left and right. env(t) is density and force. */
function rattle({ sr, n, seed, count, env, res, dec, spread = 1 }) {
  const l = new Float32Array(n),
    q = new Float32Array(n),
    r = rand(seed);
  for (let k = 0; k < count; k++) {
    let t;
    do {
      t = r();
    } while (r() > env(t));
    const i = Math.floor(t * n * 0.92),
      a = (0.35 + 0.65 * r()) * env(t) * (r() < 0.5 ? -1 : 1),
      p = 0.5 + (r() - 0.5) * spread;
    l[i] += a * (1 - p) * 2;
    q[i] += a * p * 2;
  }
  const out = [l, q].map((x, c) => {
    const y = new Float32Array(n);
    for (const [f, g] of res) {
      const w = (TAU * f * (1 + c * 0.013)) / sr,
        d = Math.exp(-1 / (dec * sr)),
        c1 = 2 * d * Math.cos(w),
        c2 = d * d;
      let a = 0,
        b = 0;
      for (let i = 0; i < n; i++) {
        const v = x[i] * g + c1 * a - c2 * b;
        b = a;
        a = v;
        y[i] += v;
      }
    }
    return y;
  });
  return { l: out[0], r: out[1] };
}
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
/** Six clashing square waves, high-passed: hats. */
function metal(sr, n, seed, hp, tune, env) {
  const r = rand(seed),
    x = new Float32Array(n),
    z = noise(n, seed + 1);
  for (const f of METAL) {
    let p = r();
    const d = (f * 1.62 * tune) / sr;
    for (let i = 0; i < n; i++) {
      p += d;
      if (p >= 1) p -= 1;
      x[i] += p < 0.5 ? 0.17 : -0.17;
    }
  }
  for (let i = 0; i < n; i++) x[i] += z[i] * 0.5;
  filt(x, biquad('hp', hp, 0.8, 0, sr));
  filt(x, biquad('hp', hp * 0.7, 0.7, 0, sr));
  filt(x, biquad('lp', 11500, 0.6, 0, sr));
  filt(x, biquad('hs', 11000, 0.7, -4, sr));
  for (let i = 0; i < n; i++) x[i] *= env(i / sr);
  return x;
}
/** Cymbal wash: noise plus a dense field of partials. */
function wash(sr, n, seed, { t, lo, hi, bell = 0, hit = 0.5 }) {
  const mk = c => {
    const r = rand(seed + c * 31),
      x = new Float32Array(n);
    for (let k = 0; k < 34; k++) {
      const f = lo * Math.pow(hi / lo, Math.pow(r(), 0.75)),
        a = 0.11 * (0.4 + r()),
        T = t * (0.35 + 0.8 * r()) * Math.pow(2000 / Math.max(2000, f), 0.45),
        w = (TAU * f) / sr,
        d = Math.pow(10, -3 / (T * sr));
      if (w > 2.9) continue;
      const cs = Math.cos(w) * d,
        sn = Math.sin(w) * d;
      let u = a * Math.cos(k),
        v = a * Math.sin(k);
      const e = Math.min(n, (T * 1.2 * sr) | 0);
      for (let i = 0; i < e; i++) {
        x[i] += v;
        const q = u * cs - v * sn;
        v = u * sn + v * cs;
        u = q;
      }
    }
    if (bell)
      for (const [f, a, T] of [
        [bell, 0.5, 0.8],
        [bell * 1.48, 0.3, 0.6],
        [bell * 2.31, 0.25, 0.45],
      ]) {
        const w = (TAU * f) / sr,
          d = Math.exp(-6.9 / (T * sr));
        let e = a;
        for (let i = 0; i < n; i++) {
          x[i] += Math.sin(w * i) * e;
          e *= d;
        }
      }
    const z = noise(n, seed + 7 + c);
    filt(z, biquad('hp', 3200, 0.6, 0, sr));
    let a = 0.5,
      b = hit;
    const da = Math.exp(-1 / (t * 0.16 * sr)),
      db_ = Math.exp(-1 / (0.012 * sr));
    for (let i = 0; i < n; i++) {
      x[i] += z[i] * (a + b);
      a *= da;
      b *= db_;
    }
    return x;
  };
  return { l: mk(0), r: mk(1) };
}
const V = {
  // ------------------------------------------------ kicks
  kick: ({ sr, vel, seed, k }) => {
    const n = (0.5 * sr) | 0,
      x = skin(
        48 * k,
        [
          [1, 1, 0.42],
          [2, 0.1, 0.09],
        ],
        [
          [2.6, 0.02],
          [7, 0.0034],
        ],
        sr,
        n,
        0.0008,
      );
    puff(x, sr, seed, [['hp', 2600, 0.7]], [[0.16 * vel, 0.0018]]);
    drive(x, 2.1);
    filt(x, biquad('lp', 7200, 0.7, 0, sr));
    return x;
  }, // club
  kicklive: ({ sr, vel, seed, k }) => {
    const n = (0.36 * sr) | 0,
      x = skin(
        61 * k,
        [
          [1, 1, 0.27],
          [1.9, 0.22, 0.1],
        ],
        [
          [1.1, 0.018],
          [3, 0.003],
        ],
        sr,
        n,
      );
    puff(x, sr, seed, [['bp', 3300, 0.8]], [[0.5 * vel, 0.0028]]);
    puff(x, sr, seed + 1, [['lp', 420, 0.7]], [[0.6, 0.012]]);
    drive(x, 1.6);
    return x;
  },
  kicksoft: ({ sr, k }) => {
    const n = (0.6 * sr) | 0,
      x = skin(45 * k, [[1, 1, 0.5]], [[0.7, 0.035]], sr, n, 0.007);
    return filt(x, biquad('lp', 260, 0.7, 0, sr));
  }, // heartbeat
  kickpunch: ({ sr, vel, seed, k }) => {
    const n = (0.3 * sr) | 0,
      x = skin(
        54 * k,
        [
          [1, 1, 0.24],
          [3.4, 0.2, 0.06],
        ],
        [
          [2.1, 0.013],
          [6, 0.0028],
        ],
        sr,
        n,
        0.0006,
      );
    puff(x, sr, seed, [['bp', 4200, 0.7]], [[0.55 * vel, 0.0024]]);
    drive(x, 2.2);
    return x;
  },
  // ------------------------------------------------ snares, sticks, hands
  snare: ({ sr, vel, seed, k }) => {
    const n = (0.34 * sr) | 0,
      x = skin(
        186 * k,
        [
          [1, 0.62, 0.15],
          [1.78, 0.4, 0.09],
          [2.6, 0.16, 0.06],
        ],
        [[0.5, 0.012]],
        sr,
        n,
      );
    puff(
      x,
      sr,
      seed,
      [
        ['hp', 1000, 0.6],
        ['peak', 3900, 0.8, 5],
        ['lp', 9500, 0.6],
      ],
      [
        [0.34 + 0.3 * vel, 0.028],
        [0.18 * (0.3 + vel), 0.075],
      ],
    );
    drive(x, 1.5);
    return x;
  },
  snaretight: ({ sr, vel, seed, k }) => {
    const n = (0.24 * sr) | 0,
      x = skin(
        222 * k,
        [
          [1, 0.7, 0.09],
          [1.7, 0.42, 0.05],
        ],
        [[0.9, 0.008]],
        sr,
        n,
      );
    puff(
      x,
      sr,
      seed,
      [
        ['hp', 1300, 0.7],
        ['peak', 4600, 0.8, 5],
        ['lp', 9500, 0.6],
      ],
      [
        [0.55 + 0.25 * vel, 0.022],
        [0.14, 0.055],
      ],
    );
    drive(x, 2);
    return x;
  },
  rim: ({ sr, vel, seed, k }) => {
    const n = (0.11 * sr) | 0,
      x = skin(
        455 * k,
        [
          [1, 0.6, 0.045],
          [3.72, 0.9, 0.03],
          [5.9, 0.4, 0.018],
        ],
        [[0.05, 0.004]],
        sr,
        n,
        0.0003,
      );
    return puff(x, sr, seed, [['bp', 3200, 0.8]], [[0.5 * vel, 0.0022]]);
  },
  clap: ({ sr, vel, seed }) => {
    const n = (0.32 * sr) | 0,
      mk = c => {
        const x = new Float32Array(n),
          r = rand(seed + c * 5),
          hits = [0, 0.0095 + r() * 0.002, 0.019 + r() * 0.003, 0.0285 + r() * 0.002];
        hits.forEach((t, i) => {
          const o = (t * sr) | 0,
            last = i === 3,
            z = noise(n - o, seed + i * 11 + c * 101),
            d = Math.exp(-1 / ((last ? 0.042 : 0.0042) * sr));
          let e = last ? 0.8 : 0.95;
          for (let j = 0; j < z.length; j++) {
            x[o + j] += z[j] * e;
            e *= d;
          }
        });
        return eq(
          x,
          [
            ['hp', 620, 0.7],
            ['bp', 1250, 0.55],
            ['peak', 2600, 1, 3],
          ],
          sr,
        );
      };
    return { l: mk(0), r: mk(1) };
  },
  snap: ({ sr, vel, seed }) => {
    const n = (0.12 * sr) | 0,
      x = new Float32Array(n);
    puff(
      x,
      sr,
      seed,
      [['bp', 2300, 1.6]],
      [
        [1, 0.009],
        [0.3, 0.03],
      ],
    );
    return x;
  },
  // ------------------------------------------------ metal
  hat: ({ sr, vel, seed, k }) => {
    const t = lerp(0.011, 0.021, vel);
    return metal(sr, (0.13 * sr) | 0, seed, 5400, k, u => Math.exp(-u / t));
  },
  hatopen: ({ sr, vel, seed, k }) =>
    metal(sr, (0.5 * sr) | 0, seed, 5000, k, u => Math.min(1, u / 0.001) * (0.7 * Math.exp(-u / 0.1) + 0.3 * Math.exp(-u / 0.02))),
  hatfoot: ({ sr, seed, k }) => metal(sr, (0.09 * sr) | 0, seed, 4300, k * 0.9, u => Math.min(1, u / 0.004) * Math.exp(-u / 0.012)),
  ride: ({ sr, vel, seed }) => {
    const w = wash(sr, (1.3 * sr) | 0, seed, { t: 1.3, lo: 620, hi: 9800, bell: 0, hit: 0.7 });
    for (const x of [w.l, w.r]) {
      const n = x.length;
      puff(x, sr, seed + 3, [['bp', 5200, 1.2]], [[1.1 * vel, 0.004]]);
      filt(x, biquad('hp', 420, 0.7, 0, sr));
    }
    return w;
  },
  ridebell: ({ sr, seed }) => {
    const w = wash(sr, (1.1 * sr) | 0, seed, { t: 1.1, lo: 900, hi: 9000, bell: 760, hit: 0.5 });
    for (const x of [w.l, w.r]) filt(x, biquad('hp', 420, 0.7, 0, sr));
    return w;
  },
  crash: ({ sr, seed }) => {
    const w = wash(sr, (2.1 * sr) | 0, seed, { t: 2.2, lo: 480, hi: 13000, hit: 1 });
    for (const x of [w.l, w.r]) filt(x, biquad('hp', 380, 0.7, 0, sr));
    return w;
  },
  // ------------------------------------------------ rattles
  shaker: ({ sr, vel, seed, k }) => {
    const n = (0.11 * sr) | 0,
      at = lerp(0.02, 0.012, vel),
      mk = c => {
        const z = noise(n, seed + c * 17);
        eq(
          z,
          [
            ['hp', 3600 * k, 0.7],
            ['peak', 6800 * k, 0.9, 7],
            ['lp', 13500, 0.7],
          ],
          sr,
        );
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          z[i] *= t < at ? Math.sin(((Math.PI / 2) * t) / at) ** 2 : Math.exp(-(t - at) / lerp(0.012, 0.021, vel));
        }
        return z;
      },
      l = mk(0),
      b = mk(1),
      r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      r[i] = l[i] * 0.55 + b[i] * 0.8;
    }
    return { l, r };
  },
  kayamba: ({ sr, vel, seed, k }) => {
    const n = ((0.15 + 0.05 * vel) * sr) | 0,
      w = rattle({
        sr,
        n,
        seed,
        count: 150,
        env: t => (t < 0.22 ? 0.3 + 3.1 * t : Math.exp(-(t - 0.22) * 4.6)),
        res: [
          [2250 * k, 0.5],
          [3700 * k, 0.8],
          [6100 * k, 0.7],
          [8600 * k, 0.35],
        ],
        dec: 0.0011,
        spread: 0.9,
      });
    for (const x of [w.l, w.r]) {
      puff(x, sr, seed + 5, [['bp', 420, 1.5]], [[1.1 * vel, 0.008]], 0.004);
      filt(x, biquad('hp', 300, 0.7, 0, sr));
    }
    return w;
  }, // seeds in a reed raft
  tamb: ({ sr, vel, seed, k }) => {
    const n = (0.22 * sr) | 0,
      w = rattle({
        sr,
        n,
        seed,
        count: 70,
        env: t => (t < 0.04 ? 1 : 0.75 * Math.exp(-t * 5)),
        res: [
          [4700 * k, 0.55],
          [6300 * k, 0.8],
          [7900 * k, 0.7],
          [9900 * k, 0.45],
        ],
        dec: 0.007,
        spread: 0.7,
      });
    for (const x of [w.l, w.r]) filt(x, biquad('hp', 3000, 0.7, 0, sr));
    return w;
  },
  anklet: ({ sr, vel, seed, k }) => {
    const n = (0.2 * sr) | 0,
      w = rattle({
        sr,
        n,
        seed,
        count: 80,
        env: t => (t < 0.06 ? 0.8 : 0.8 * Math.exp(-t * 5)),
        res: [
          [2700 * k, 0.6],
          [3900 * k, 0.9],
          [5300 * k, 0.7],
          [7400 * k, 0.4],
        ],
        dec: 0.009,
        spread: 1,
      });
    for (const x of [w.l, w.r]) filt(x, biquad('hp', 1800, 0.7, 0, sr));
    return w;
  }, // dancers' leg bells
  // ------------------------------------------------ wood and iron
  block: ({ sr, vel, seed, k }) => {
    const n = (0.14 * sr) | 0,
      x = skin(
        790 * k,
        [
          [1, 1, 0.06],
          [1.47, 0.5, 0.04],
          [2.6, 0.3, 0.02],
        ],
        [[0.03, 0.003]],
        sr,
        n,
        0.0004,
      );
    return puff(x, sr, seed, [['bp', 2400, 1]], [[0.3 * vel, 0.002]]);
  },
  bell: ({ sr, vel, k }) => {
    const n = (0.42 * sr) | 0;
    return skin(
      588 * k,
      [
        [1, 0.7, 0.3],
        [1.504, 0.8, 0.22],
        [2.66, 0.45 * (0.4 + vel), 0.13],
        [3.94, 0.3 * vel, 0.08],
        [5.41, 0.22 * vel, 0.05],
      ],
      [[0.01, 0.004]],
      sr,
      n,
      0.0003,
    );
  },
  // ------------------------------------------------ skins
  // ngoma: low / mid / high, open strokes, plus slap and mute
  ngoma: ({ sr, vel, seed, k }) => {
    const n = (0.75 * sr) | 0,
      x = skin(
        74 * k,
        [
          [1, 1, 0.55],
          [1.59, 0.34, 0.26],
          [2.14, 0.2 * vel, 0.16],
          [2.65, 0.12 * vel, 0.1],
          [3.5, 0.08 * vel, 0.07],
        ],
        [
          [0.34 * (0.5 + vel), 0.03],
          [1.2 * vel, 0.004],
        ],
        sr,
        n,
      );
    puff(x, sr, seed, [['bp', 520, 0.7]], [[0.55 * vel, 0.009]]);
    puff(x, sr, seed + 2, [['bp', 2100, 0.8]], [[0.22 * vel, 0.004]]);
    drive(x, 1.5);
    return x;
  },
  ngomamid: ({ sr, vel, seed, k }) => {
    const n = (0.5 * sr) | 0,
      x = skin(
        148 * k,
        [
          [1, 1, 0.34],
          [1.59, 0.5, 0.18],
          [2.14, 0.3 * vel, 0.11],
          [2.92, 0.18 * vel, 0.07],
        ],
        [
          [0.18, 0.02],
          [0.6 * vel, 0.003],
        ],
        sr,
        n,
      );
    puff(x, sr, seed, [['bp', 1100, 0.7]], [[0.5 * vel, 0.006]]);
    drive(x, 1.4);
    return x;
  },
  ngomahigh: ({ sr, vel, seed, k }) => {
    const n = (0.36 * sr) | 0,
      x = skin(
        262 * k,
        [
          [1, 1, 0.22],
          [1.59, 0.55, 0.12],
          [2.3, 0.32 * vel, 0.08],
          [3.1, 0.2 * vel, 0.05],
        ],
        [[0.1, 0.012]],
        sr,
        n,
      );
    puff(x, sr, seed, [['bp', 1900, 0.7]], [[0.5 * vel, 0.0045]]);
    return x;
  },
  slap: ({ sr, vel, seed, k }) => {
    const n = (0.2 * sr) | 0,
      x = skin(
        330 * k,
        [
          [1, 0.5, 0.06],
          [2.2, 0.7, 0.055],
          [3.3, 0.6, 0.045],
          [4.9, 0.4, 0.03],
        ],
        [[0.1, 0.006]],
        sr,
        n,
        0.0004,
      );
    puff(
      x,
      sr,
      seed,
      [
        ['hp', 1300, 0.7],
        ['peak', 3000, 1, 5],
      ],
      [
        [0.75 * vel, 0.0065],
        [0.12, 0.025],
      ],
    );
    drive(x, 1.6);
    return x;
  },
  mute: ({ sr, vel, seed, k }) => {
    const n = (0.1 * sr) | 0,
      x = skin(
        196 * k,
        [
          [1, 1, 0.05],
          [1.6, 0.5, 0.03],
        ],
        [[0.3, 0.008]],
        sr,
        n,
      );
    return puff(x, sr, seed, [['bp', 1300, 0.7]], [[0.6 * vel, 0.0045]]);
  },
  // goblet drum for the taarab bars
  doum: ({ sr, vel, seed, k }) => {
    const n = (0.5 * sr) | 0,
      x = skin(
        88 * k,
        [
          [1, 1, 0.36],
          [2.1, 0.3, 0.12],
          [3.2, 0.16 * vel, 0.06],
        ],
        [
          [0.22, 0.025],
          [0.8, 0.003],
        ],
        sr,
        n,
      );
    return puff(x, sr, seed, [['bp', 800, 0.8]], [[0.3 * vel, 0.005]]);
  },
  tek: ({ sr, vel, seed, k }) => {
    const n = (0.16 * sr) | 0,
      x = skin(
        610 * k,
        [
          [1, 0.6, 0.07],
          [1.71, 0.8, 0.055],
          [2.83, 0.6, 0.035],
          [4.2, 0.4, 0.02],
        ],
        [[0.03, 0.004]],
        sr,
        n,
        0.0003,
      );
    return puff(x, sr, seed, [['hp', 2200, 0.7]], [[0.6 * vel, 0.003]]);
  },
  // big drums and hard toms
  bigdrum: ({ sr, vel, seed, k }) => {
    const n = (1.2 * sr) | 0,
      x = skin(
        51 * k,
        [
          [1, 1, 0.85],
          [1.59, 0.4, 0.4],
          [2.14, 0.26, 0.24],
          [2.92, 0.16 * vel, 0.15],
          [4.1, 0.1 * vel, 0.08],
        ],
        [
          [0.5 * (0.4 + vel), 0.035],
          [1.6 * vel, 0.004],
        ],
        sr,
        n,
        0.0015,
      );
    puff(x, sr, seed, [['lp', 700, 0.7]], [[0.9 * vel, 0.014]]);
    puff(x, sr, seed + 1, [['bp', 1700, 0.7]], [[0.35 * vel, 0.005]]);
    drive(x, 1.9);
    return x;
  },
  tom: ({ sr, vel, seed, k }) => {
    const n = (0.7 * sr) | 0,
      x = skin(
        98 * k,
        [
          [1, 1, 0.44],
          [1.52, 0.36, 0.2],
          [2.1, 0.2 * vel, 0.12],
          [3.1, 0.14 * vel, 0.06],
        ],
        [
          [0.45, 0.04],
          [1.8, 0.0035],
        ],
        sr,
        n,
      );
    puff(x, sr, seed, [['bp', 2600, 0.7]], [[0.55 * vel, 0.0038]]);
    puff(x, sr, seed + 4, [['bp', 480, 0.6]], [[0.45 * vel, 0.015]]);
    drive(x, 2.4);
    return x;
  },
  // ------------------------------------------------ effects
  sub: ({ sr, dur }) => {
    const d = dur || 1.4,
      n = (d * sr) | 0,
      x = new Float32Array(n);
    let p = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      p += (34 + 62 * Math.exp(-t * 4.5)) / sr;
      x[i] = Math.sin(TAU * p) * Math.min(1, i / (0.004 * sr)) * Math.pow(1 - t, 1.4);
    }
    return x;
  },
  riser: ({ sr, dur, seed }) => {
    const d = dur || 2,
      n = (d * sr) | 0,
      mk = c => {
        const z = noise(n, seed + c * 3);
        svf(z, i => 380 * Math.pow(24, Math.pow(i / n, 1.25)), 1.6, sr, 1);
        for (let i = 0; i < n; i++) {
          const t = i / n;
          z[i] *= Math.pow(t, 2.1) * (t > 0.985 ? (1 - t) / 0.015 : 1);
        }
        return z;
      };
    return { l: mk(0), r: mk(1) };
  },
  reverse: ({ sr, seed, dur }) => {
    const n = ((dur || 1.6) * sr) | 0,
      w = wash(sr, n, seed, { t: 2.4, lo: 500, hi: 12500, hit: 0 });
    for (const x of [w.l, w.r]) {
      filt(x, biquad('hp', 420, 0.7, 0, sr));
      filt(x, biquad('lp', 8500, 0.6, 0, sr));
      x.reverse();
      for (let i = 0; i < n; i++) x[i] *= Math.pow(i / n, 1.7) * (i > n - 0.01 * sr ? (n - i) / (0.01 * sr) : 1);
    }
    return w;
  },
  impact: ({ sr, seed, vel }) => {
    const n = (1.7 * sr) | 0,
      x = skin(
        41,
        [
          [1, 1, 1.1],
          [1.6, 0.4, 0.4],
          [2.3, 0.2, 0.2],
        ],
        [
          [1.4, 0.05],
          [3, 0.005],
        ],
        sr,
        n,
        0.001,
      ),
      w = wash(sr, n, seed, { t: 1.5, lo: 420, hi: 9000, hit: 1.4 });
    drive(x, 1.8);
    for (let i = 0; i < n; i++) {
      w.l[i] = w.l[i] * 0.3 + x[i];
      w.r[i] = w.r[i] * 0.3 + x[i];
    }
    return w;
  },
  hiss: ({ sr, vel, seed, k, dur }) => {
    const d = dur || 0.05,
      n = (d * 1.6 * sr) | 0,
      x = new Float32Array(n),
      r = rand(seed),
      step = sr / Math.min(sr / 2, 7800 * k);
    let v = 0,
      at = 0;
    for (let i = 0; i < n; i++) {
      if (i >= at) {
        v = r() < 0.5 ? -1 : 1;
        at += step;
      }
      x[i] = v * Math.max(0, Math.round(15 * Math.exp(-i / (d * 0.32 * sr))) / 15);
    }
    return x;
  }, // a games machine has one drum
  gust: ({ sr, dur, seed }) => {
    const d = dur || 6,
      n = (d * sr) | 0,
      mk = c => {
        const z = noise(n, seed + c * 7),
          r = rand(seed + c);
        const a = r() * 6,
          b = r() * 6;
        svf(
          z,
          i => {
            const t = (i / n) * TAU;
            return 520 * Math.pow(2, 0.8 * Math.sin(t * 2 + a) + 0.45 * Math.sin(t * 5 + b));
          },
          2.4,
          sr,
          1,
        );
        for (let i = 0; i < n; i++) {
          const t = i / n;
          z[i] *= (0.45 + 0.35 * Math.sin(TAU * t * 3 + a)) * Math.min(1, Math.min(t, 1 - t) * 6);
        }
        return z;
      };
    return { l: mk(0), r: mk(1) };
  },
};
export const DRUMS = Object.keys(V);
/** Render one hit. */
export function hit(name, { vel = 0.8, sr, seed = 1, tune = 0, dur = 0 }) {
  const f = V[name];
  if (!f) throw new Error('no drum ' + name);
  let s = f({ sr, vel, seed, k: semis(tune), dur });
  if (s instanceof Float32Array) s = { l: s };
  tail(s.l, sr, 0.006);
  if (s.r) tail(s.r, sr, 0.006);
  return norm(s.l, s.r, 0.95);
}
