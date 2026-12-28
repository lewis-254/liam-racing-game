// Air and dynamics for whole stems: generated rooms, wrap-around convolution, tempo echo, kick pump, limiter.
// Everything here treats the buffer as a circle, so reverb and echo tails from the last bar are already ringing in the first.
import { TAU, biquad, filt, fft, noise, rand, eq, soft } from './dsp.js';

// ---------------------------------------------------------------- places
// t: decay (s) in the middle, lo / hi: decay ratio of lows and highs, pre: ms, er: early reflection level and spread (ms), slap: [[ms, gain], ...] far walls
const PLACES = {
  room: { t: 0.42, lo: 0.8, hi: 0.7, pre: 1, er: [0.9, 26], hp: 160, seed: 11 },
  court: { t: 0.95, lo: 0.7, hi: 0.8, pre: 6, er: [0.8, 42], hp: 190, seed: 12 }, // lime-washed coral walls
  alley: { t: 0.8, lo: 0.9, hi: 0.75, pre: 4, er: [1, 60], hp: 200, seed: 13, slap: [[118, 0.35]] }, // wet concrete under a flyover
  plate: { t: 1.3, lo: 0.75, hi: 0.85, pre: 10, er: [0.2, 20], hp: 240, seed: 14 },
  hall: { t: 2, lo: 0.95, hi: 0.55, pre: 22, er: [0.5, 70], hp: 170, seed: 15 },
  plain: {
    t: 1.7,
    lo: 0.8,
    hi: 0.5,
    pre: 30,
    er: [0.25, 80],
    hp: 190,
    seed: 16,
    slap: [
      [230, 0.3],
      [420, 0.16],
    ],
  }, // open land, one far kopje
  lake: { t: 2.7, lo: 0.8, hi: 0.6, pre: 28, er: [0.3, 90], hp: 220, seed: 17 },
  gorge: {
    t: 1.4,
    lo: 0.9,
    hi: 0.6,
    pre: 12,
    er: [0.7, 60],
    hp: 170,
    seed: 18,
    slap: [
      [164, 0.45],
      [292, 0.3],
      [455, 0.18],
    ],
  },
  summit: { t: 3.1, lo: 0.6, hi: 0.75, pre: 40, er: [0.2, 110], hp: 260, seed: 19, slap: [[520, 0.12]] },
  sky: { t: 3.6, lo: 0.75, hi: 0.7, pre: 34, er: [0.25, 100], hp: 230, seed: 20 },
};
const irs = new Map();
/** Stereo impulse response of a place at rate sr, each side scaled to unit energy. */
export function impulse(name, sr) {
  const key = name + sr;
  let out = irs.get(key);
  if (out) return out;
  const P = PLACES[name];
  if (!P) throw new Error('no place ' + name);
  const n = Math.ceil((P.t * 1.05 + P.pre / 1000 + 0.06) * sr),
    pre = ((P.pre / 1000) * sr) | 0,
    bands = [
      [180, P.lo],
      [420, (1 + P.lo) / 2],
      [1000, 1],
      [2300, (1 + P.hi) / 2],
      [5200, P.hi],
      [9500, P.hi * 0.7],
    ].filter(b => b[0] < sr * 0.46);
  const side = c => {
    const o = new Float32Array(n),
      r = rand(P.seed * 97 + c * 13),
      body = new Float32Array(n - pre);
    bands.forEach(([f, k], i) => {
      const x = noise(body.length, P.seed * 1000 + i * 77 + (i < 1 ? 0 : c * 501)),
        T = P.t * k;
      if (i === 0) filt(x, biquad('lp', f * 1.4, 0.7, 0, sr));
      else if (i === bands.length - 1) filt(x, biquad('hp', f * 0.7, 0.7, 0, sr));
      else filt(x, biquad('bp', f, 0.8, 0, sr));
      const g = 1 / Math.sqrt(i === 0 ? f * 1.4 : f * 1.2),
        d = Math.exp(-6.908 / (T * sr)),
        att = 0.016 * sr;
      let e = g;
      for (let j = 0; j < body.length; j++) {
        body[j] += x[j] * e * (j < att ? 0.35 + (0.65 * j) / att : 1);
        e *= d;
      }
    });
    let en = 0;
    for (const v of body) en += v * v;
    const k = 1 / Math.sqrt(en);
    for (let j = 0; j < body.length; j++) o[j + pre] = body[j] * k;
    const [eg, spread] = P.er,
      taps = 11;
    for (let i = 0; i < taps; i++) {
      const t = (((3 + ((i + r() * 0.8) / taps) * spread) / 1000) * sr) | 0,
        g = eg * (r() < 0.5 ? -1 : 1) * Math.pow(0.8, i) * 0.3;
      for (let j = 0; j < 5 && t + j < n; j++) o[t + j] += g * [0.2, 0.5, 0.5, 0.25, 0.1][j];
    }
    for (const [ms, g] of P.slap || []) {
      const t0 = (((ms + (c ? 9 : 0)) / 1000) * sr) | 0,
        w = (0.035 * sr) | 0;
      for (let j = 0; j < w && t0 + j < n; j++) o[t0 + j] += r.bi() * g * 0.16 * Math.sin((Math.PI * j) / w);
    }
    eq(o, [['hp', P.hp, 0.7]], sr);
    en = 0;
    for (const v of o) en += v * v;
    const q = 1 / Math.sqrt(en);
    for (let j = 0; j < n; j++) o[j] *= q;
    return o;
  };
  irs.set(key, (out = [side(0), side(1)]));
  return out;
}

// ---------------------------------------------------------------- partitioned convolution
const B = 8192,
  N = B * 2,
  cache = new Map(),
  re = new Float32Array(N),
  im = new Float32Array(N);
// Spectra of a stereo block packed as l + i·r, unpacked to two half spectra laid out [Lre, Lim, Rre, Rim]
function split(o) {
  const H = B + 1;
  for (let k = 0; k < H; k++) {
    const j = (N - k) & (N - 1),
      a = re[k],
      b = im[k],
      c = re[j],
      d = im[j];
    o[k] = (a + c) * 0.5;
    o[k + H] = (b - d) * 0.5;
    o[k + 2 * H] = (b + d) * 0.5;
    o[k + 3 * H] = (c - a) * 0.5;
  }
  return o;
}
function parts(name, sr) {
  const key = name + sr;
  let p = cache.get(key);
  if (p) return p;
  const [l, r] = impulse(name, sr);
  p = [];
  for (let o = 0; o < l.length; o += B) {
    re.fill(0);
    im.fill(0);
    re.set(l.subarray(o, o + B));
    im.set(r.subarray(o, o + B));
    fft(re, im);
    p.push(split(new Float32Array(4 * (B + 1))));
  }
  cache.set(key, p);
  return p;
}
const silent = (a, b, s, e) => {
  for (let i = s; i < e; i++) if (a[i] > 1e-6 || a[i] < -1e-6 || b[i] > 1e-6 || b[i] < -1e-6) return false;
  return true;
};
/** Convolve [l, r] with a place and ADD the result to [ol, or]. loop: tails wrap round to the start. */
export function reverb(name, sr, l, r, ol, or, gain = 1, loop = true) {
  const len = l.length,
    H = parts(name, sr),
    P = H.length,
    Q = B + 1,
    X = new Array(P).fill(null),
    sum = new Float32Array(4 * Q),
    blocks = Math.ceil(len / B),
    g = gain / N;
  for (let k = 0; k < blocks + P; k++) {
    let x = null;
    const s = k * B,
      e = Math.min(len, s + B);
    if (s < len && !silent(l, r, s, e)) {
      re.fill(0);
      im.fill(0);
      re.set(l.subarray(s, e));
      im.set(r.subarray(s, e));
      fft(re, im);
      x = split(X[k % P] || new Float32Array(4 * Q));
    }
    X[k % P] = x;
    sum.fill(0);
    let any = false;
    for (let p = 0; p < P; p++) {
      const a = X[(((k - p) % P) + P) % P];
      if (!a || k - p < 0) continue;
      any = true;
      const h = H[p];
      for (let c = 0; c < 4; c += 2) {
        const o = c * Q,
          q = o + Q;
        for (let i = 0; i < Q; i++) {
          const ar = a[o + i],
            ai = a[q + i],
            br = h[o + i],
            bi = h[q + i];
          sum[o + i] += ar * br - ai * bi;
          sum[q + i] += ar * bi + ai * br;
        }
      }
    }
    if (!any) continue;
    const m = 2 * Q,
      w = 3 * Q;
    for (let i = 0; i < Q; i++) {
      const a = sum[i],
        b = sum[Q + i],
        c = sum[m + i],
        d = sum[w + i];
      re[i] = a - d;
      im[i] = b + c;
      if (i && i < B) {
        re[N - i] = a + d;
        im[N - i] = c - b;
      }
    }
    fft(re, im, true);
    if (loop) {
      let j = s % len;
      for (let i = 0; i < N; i++) {
        ol[j] += re[i] * g;
        or[j] += im[i] * g;
        if (++j === len) j = 0;
      }
    } else
      for (let i = 0, j = s; i < N && j < ol.length; i++, j++) {
        ol[j] += re[i] * g;
        or[j] += im[i] * g;
      }
  }
}

/** Ping-pong tempo echo, added to [ol, or]. time: samples. */
export function echo(l, r, ol, or, { time, fb = 0.4, lp = 3200, hp = 260, gain = 1, spread = 1 }, sr, loop = true) {
  const n = l.length,
    D = Math.max(2, Math.round(time)),
    a = new Float32Array(D),
    b = new Float32Array(D),
    cl = biquad('lp', lp, 0.6, 0, sr),
    ch = biquad('hp', hp, 0.6, 0, sr);
  let p = 0;
  const Z = new Float64Array(8);
  const f = (v, o) => {
    let y = cl[0] * v + Z[o];
    Z[o] = cl[1] * v - cl[3] * y + Z[o + 1];
    Z[o + 1] = cl[2] * v - cl[4] * y;
    const w = ch[0] * y + Z[o + 2];
    Z[o + 2] = ch[1] * y - ch[3] * w + Z[o + 3];
    Z[o + 3] = ch[2] * y - ch[4] * w;
    return w;
  };
  const pre = loop ? Math.min(n, D * Math.ceil(Math.log(0.002) / Math.log(Math.max(0.05, fb)))) : 0;
  for (let i = -pre; i < n; i++) {
    const j = i < 0 ? i + n : i,
      x = a[p],
      y = b[p],
      m = (l[j] + r[j]) * 0.5;
    if (i >= 0) {
      ol[j] += x * gain;
      or[j] += y * gain;
    }
    a[p] = f(m * spread + l[j] * (1 - spread) + y * fb, 0);
    b[p] = f(r[j] * (1 - spread) + x * (spread + (1 - spread) * fb), 4);
    if (++p === D) p = 0;
  }
}

/** Add a half-rate stereo bus into a full-rate one (23-tap half-band interpolation). */
export function addUp2(x, y, g = 1, loop = true) {
  const n = x.length,
    h = [0.3154, -0.0966, 0.0469, -0.0233, 0.0104, -0.0034];
  let s = 0;
  for (const v of h) s += 2 * v;
  const k = h.map(v => (v / s) * g),
    [a, b, c, d, e, f] = k;
  const at = i => (loop ? x[((i % n) + n) % n] : i < 0 || i >= n ? 0 : x[i]),
    mid = i =>
      a * (at(i) + at(i + 1)) +
      b * (at(i - 1) + at(i + 2)) +
      c * (at(i - 2) + at(i + 3)) +
      d * (at(i - 3) + at(i + 4)) +
      e * (at(i - 4) + at(i + 5)) +
      f * (at(i - 5) + at(i + 6));
  for (let i = 0; i < n; i++) y[2 * i] += x[i] * g;
  const E = Math.max(6, n - 7);
  for (let i = 0; i < Math.min(6, n); i++) y[2 * i + 1] += mid(i);
  for (let i = E; i < n; i++) y[2 * i + 1] += mid(i);
  let q0 = x[1],
    q1 = x[2],
    q2 = x[3],
    q3 = x[4],
    q4 = x[5],
    q5 = x[6],
    q6 = x[7],
    q7 = x[8],
    q8 = x[9],
    q9 = x[10],
    q10 = x[11],
    q11 = x[12];
  for (let i = 6; i < E; i++) {
    y[2 * i + 1] += a * (q5 + q6) + b * (q4 + q7) + c * (q3 + q8) + d * (q2 + q9) + e * (q1 + q10) + f * (q0 + q11);
    q0 = q1;
    q1 = q2;
    q2 = q3;
    q3 = q4;
    q4 = q5;
    q5 = q6;
    q6 = q7;
    q7 = q8;
    q8 = q9;
    q9 = q10;
    q10 = q11;
    q11 = x[i + 7];
  }
}

// ---------------------------------------------------------------- dynamics
/** Duck under the kick. hits: times in samples, depth dB, release samples. Starts 4 ms early so the kick lands in clear air. */
export function pump(chs, hits, depth, rel, sr) {
  const n = chs[0].length,
    S = 32,
    m = Math.ceil(n / S),
    c = new Float32Array(m + 1).fill(1),
    g0 = Math.pow(10, -depth / 20),
    lead = 0.004 * sr;
  for (const h of hits) {
    const s = Math.floor((h - lead) / S),
      e = Math.ceil((h + rel) / S);
    for (let i = s; i <= e; i++) {
      const t = i * S - h,
        u = t < 0 ? 1 + t / lead : t / rel,
        g = t < 0 ? 1 - (1 - g0) * Math.max(0, u) : g0 + (1 - g0) * (u >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * Math.pow(u, 0.8))),
        k = ((i % m) + m) % m;
      if (g < c[k]) c[k] = g;
    }
  }
  c[m] = c[0];
  for (const x of chs)
    for (let i = 0, j = 0; i < m; i++) {
      let g = c[i];
      const d = (c[i + 1] - g) / S;
      for (let k = 0; k < S && j < n; k++, j++) {
        x[j] *= g;
        g += d;
      }
    }
}
/** Look-ahead peak limiter on a circular (or one-shot) stereo buffer. ceil: linear peak. Returns the deepest reduction in dB. */
export function limit(chs, ceil, sr, { look = 0.004, rel = 0.09, loop = true } = {}) {
  const n = chs[0].length,
    S = 16,
    m = Math.ceil(n / S),
    need = new Float32Array(m),
    W = Math.ceil((look * sr) / S) + 1,
    rc = Math.exp(-S / (rel * sr));
  let worst = 1;
  for (let i = 0; i < m; i++) {
    let p = 0;
    for (const x of chs)
      for (let j = i * S, e = Math.min(n, j + S); j < e; j++) {
        const a = x[j] < 0 ? -x[j] : x[j];
        if (a > p) p = a;
      }
    need[i] = p > ceil ? ceil / p : 1;
    if (need[i] < worst) worst = need[i];
  }
  if (worst === 1) return 0;
  const hold = new Float32Array(m),
    at = i => (loop ? need[(i + m) % m] : i < m && i >= 0 ? need[i] : 1);
  for (let i = 0; i < m; i++) {
    let g = 1;
    for (let k = -1; k <= W; k++) {
      const v = at(i + k);
      if (v < g) g = v;
    }
    hold[i] = g;
  }
  let g = 1;
  const c = new Float32Array(m + 1);
  for (let pass = loop ? 0 : 1; pass < 2; pass++)
    for (let i = 0; i < m; i++) {
      const h = hold[i];
      g = h < g ? h : h + (g - h) * rc;
      c[i] = g;
    }
  // smooth the attack over the look-ahead window without ever rising above what is needed
  const o = new Float32Array(m + 1);
  let acc = 0;
  for (let k = 0; k < W; k++) acc += c[loop ? k % m : Math.min(m - 1, k)];
  for (let i = 0; i < m; i++) {
    o[i] = Math.min(acc / W, need[i]);
    acc += c[loop ? (i + W) % m : Math.min(m - 1, i + W)] - c[i];
  }
  o[m] = loop ? o[0] : 1;
  for (const x of chs)
    for (let i = 0, j = 0; i < m; i++) {
      const a = o[i],
        d = (o[i + 1] - a) / S;
      for (let k = 0; k < S && j < n; k++, j++) {
        const v = x[j] * (a + d * k);
        x[j] = v > ceil ? ceil : v < -ceil ? -ceil : v;
      }
    }
  return 20 * Math.log10(worst);
}
/** Gentle tape-like saturation: rounds peaks, keeps the level of quiet material. */
export function tape(chs, amt) {
  for (const x of chs) for (let i = 0; i < x.length; i++) x[i] = soft(x[i] * amt) / amt;
}
/** Keep everything below f in the middle, so phones and mono speakers keep the bass. */
export function monoLow(l, r, f, sr, pre = 0) {
  const n = l.length,
    s = new Float32Array(n);
  for (let i = 0; i < n; i++) s[i] = (l[i] - r[i]) * 0.5;
  filt(s, biquad('hp', f, 0.7, 0, sr), pre);
  for (let i = 0; i < n; i++) {
    const m = (l[i] + r[i]) * 0.5;
    l[i] = m + s[i];
    r[i] = m - s[i];
  }
}
