// The pitched instruments. Each one renders a single note (or, for singing lines, a whole phrase) into Float32Arrays.
//   note instruments:   fn({ m, dur, vel, sr, seed, o }) -> { l, r? }        m: MIDI pitch (may be fractional), dur: seconds, vel: 0..1
//   phrase instruments: fn({ notes: [{ t, d, m, v, slur }], sr, seed, o })   t, d in seconds from the phrase start
// Level: a hard note peaks near 1. The mixer applies velocity and balance.
import { TAU, mtof, rand, noise, biquad, filt, eq, svf, fft, wave, TABLE, soft, drive, norm, peak, scale, tail, halve, clamp, lerp } from './dsp.js';

// ================================================================ plucked strings
/** One string: a tuned delay loop with frequency-dependent loss, plucked at `pos` along its length. */
function string({ f, sr, n, t60, t60h, fh = 3000, pos = 0.2, bright = 2000, grit = 0.3, seed = 1 }) {
  const P = sr / f,
    w = (TAU * f) / sr,
    g = Math.pow(10, (-3 * P) / (sr * t60)),
    R = Math.min(0.9999, Math.pow(10, (-3 * P) / (sr * t60h)) / g),
    cw = Math.cos((TAU * Math.min(fh, sr * 0.4)) / sr),
    R2 = R * R,
    q = 1 - R2 * cw,
    a = R > 0.9998 ? 0 : (q - Math.sqrt(Math.max(0, q * q - (1 - R2) * (1 - R2)))) / (1 - R2);
  const lag = Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w;
  let D = Math.floor(P - lag - 0.1);
  const fr = P - lag - D,
    c = Math.sin(((1 - fr) * w) / 2) / Math.sin(((1 + fr) * w) / 2);
  // excitation: the two travelling corners of a plucked string, softened by the finger or pick, plus a little scrape
  const L = Math.max(8, Math.ceil(P)),
    ex = new Float32Array(Math.min(n, L * 3)),
    nz = noise(L, seed),
    gap = Math.max(1, Math.round(P * pos));
  ex[0] += 1;
  if (gap < ex.length) ex[gap] -= 1;
  for (let i = 0; i < L && i < ex.length; i++) {
    const v = nz[i] * grit * 0.5 * Math.exp(-i / (L * 0.4));
    ex[i] += v;
    if (i + gap < ex.length) ex[i + gap] -= v;
  }
  const k = 1 - Math.exp((-TAU * bright) / sr);
  let s1 = 0,
    s2 = 0;
  for (let i = 0; i < ex.length; i++) {
    s1 += (ex[i] - s1) * k;
    s2 += (s1 - s2) * Math.min(1, k * 2.2);
    ex[i] = s2;
  }
  const o = new Float32Array(n),
    line = new Float32Array(D);
  let p = 0,
    lp = 0,
    x1 = 0,
    y1 = 0;
  const ga = g * (1 - a),
    en = ex.length;
  for (let i = 0; i < n; i++) {
    const d = line[p];
    lp = ga * d + a * lp;
    const y = c * lp + x1 - c * y1;
    x1 = lp;
    y1 = y;
    const v = i < en ? y + ex[i] : y;
    line[p] = v;
    if (++p === D) p = 0;
    o[i] = v;
  }
  return o;
}
const damp = (x, sr, dur, tau) => {
  const s = Math.floor(dur * sr);
  if (s >= x.length) return x;
  const d = Math.exp(-1 / (tau * sr));
  let e = 1;
  for (let i = s; i < x.length; i++) {
    x[i] *= e;
    e *= d;
  }
  return x;
};
const noteLen = (sr, dur, ring, rel) => Math.max(64, Math.ceil(Math.min(dur + rel, ring) * sr));

/** Bright clean electric guitar, benga style: hard pick near the bridge, two slightly different takes left and right. o.mute: palm mute 0..1 */
export function guitar({ m, dur, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    mute = o.mute || 0,
    t60 = lerp(clamp(3.4 * Math.pow(196 / f, 0.55), 0.9, 4), 0.16, mute),
    n = noteLen(sr, dur, t60 * 0.9, 0.09),
    r = rand(seed),
    br = (o.bright || 1) * lerp(1700, 4600, vel);
  const take = (cents, pos, sd) => {
    const x = string({
      f: f * Math.pow(2, cents / 1200),
      sr,
      n,
      t60,
      t60h: t60 * lerp(0.36, 0.5, mute),
      fh: 3200,
      pos,
      bright: br,
      grit: 0.28,
      seed: sd,
    });
    const gap = Math.max(1, Math.round((sr / f) * 0.13)),
      y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = x[i] - (i >= gap ? x[i - gap] * 0.82 : 0); // pickup position
    eq(
      y,
      [
        ['hp', 105, 0.7],
        ['ls', 260, 0.7, 2],
        ['peak', 3100, 0.8, 6],
        ['lp', 7600, 0.7],
      ],
      sr,
    );
    scale(y, 0.9 / (peak(y) || 1));
    drive(y, 1.1 + 0.9 * vel, 0.06);
    return damp(y, sr, dur, lerp(0.028, 0.012, mute));
  };
  const a = take(-2.6 + r.bi() * 0.5, 0.115, seed + 1),
    b = take(2.6 + r.bi() * 0.5, 0.135, seed + 2),
    l = new Float32Array(n),
    q = new Float32Array(n),
    dl = Math.round(0.0085 * sr);
  for (let i = 0; i < n; i++) {
    const B = i >= dl ? b[i - dl] : 0;
    l[i] = a[i] + B * 0.28;
    q[i] = B * 0.92 + a[i] * 0.34;
  }
  tail(l, sr);
  tail(q, sr);
  return norm(l, q, 0.95);
}
/** Overdriven rhythm guitar: root, fifth and octave through a hot amp, one take each side. o.mute: palm mute. */
export function crunch({ m, dur, vel, sr, seed, o = {} }) {
  const mute = o.mute ?? 0,
    f = mtof(m),
    t60 = lerp(3, 0.22, mute),
    n = noteLen(sr, dur, t60, 0.08),
    take = s => {
      const x = new Float32Array(n);
      [
        [1, 1],
        [1.4983, 0.8],
        [2, 0.6],
      ].forEach(([k, a], i) => {
        const y = string({
          f: f * k * (1 + (s ? 0.0012 : -0.0011)),
          sr,
          n,
          t60,
          t60h: t60 * 0.5,
          fh: 2600,
          pos: 0.16 + s * 0.03,
          bright: lerp(1500, 3600, vel),
          grit: 0.3,
          seed: seed + i * 7 + s * 91,
        });
        for (let j = 0; j < n; j++) x[j] += y[j] * a;
      });
      filt(x, biquad('hp', 130, 0.7, 0, sr));
      filt(x, biquad('peak', 750, 0.8, 5, sr));
      norm(x, null, 1);
      drive(x, 9, 0.07);
      eq(
        x,
        [
          ['hp', 95, 0.7],
          ['peak', 420, 1, -3],
          ['peak', 2300, 0.9, 4],
          ['lp', 4300, 0.8],
          ['lp', 5200, 0.7],
        ],
        sr,
      );
      return tail(damp(x, sr, dur, 0.02), sr);
    };
  return norm(take(0), take(1), 0.95);
}
/** Nylon-string guitar, played with the fingertips. o.oud: doubled gut courses, plectrum. */
export function nylon({ m, dur, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    t60 = clamp((o.oud ? 1.5 : 2.7) * Math.pow(196 / f, 0.6), 0.6, 3.6),
    n = noteLen(sr, dur, t60 * 0.9, 0.16),
    r = rand(seed),
    S = (c, s) =>
      string({
        f: f * Math.pow(2, c / 1200),
        sr,
        n,
        t60,
        t60h: t60 * (o.oud ? 0.2 : 0.16),
        fh: 2500,
        pos: o.oud ? 0.1 : 0.24,
        bright: lerp(700, o.oud ? 3200 : 2100, vel),
        grit: o.oud ? 0.5 : 0.16,
        seed: s,
      });
  const x = S(0, seed + 1),
    y = S(o.oud ? 5 + r() * 2 : 1.2, seed + 2),
    l = new Float32Array(n),
    q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    l[i] = x[i] + y[i] * 0.45;
    q[i] = x[i] * 0.5 + y[i] * 0.9;
  }
  const body = o.oud
    ? [
        ['hp', 95, 0.7],
        ['peak', 170, 2, 5],
        ['peak', 370, 2, 4],
        ['peak', 1500, 1, 3],
        ['lp', 5200, 0.7],
      ]
    : [
        ['hp', 75, 0.7],
        ['peak', 105, 2.2, 5],
        ['peak', 208, 2.4, 5],
        ['peak', 430, 2, 2.5],
        ['peak', 2300, 0.8, 2],
        ['lp', 5600, 0.7],
      ];
  const kn = noise(Math.min(n, (0.02 * sr) | 0), seed + 5);
  filt(kn, biquad('bp', o.oud ? 2600 : 1500, 0.8, 0, sr));
  const kt = 0.004 * sr;
  for (let i = 0; i < kn.length; i++) {
    const v = kn[i] * Math.exp(-i / kt) * 0.22 * (0.4 + vel);
    l[i] += v;
    q[i] += v;
  }
  for (const c of [l, q]) {
    eq(c, body, sr);
    damp(c, sr, dur, 0.06);
    tail(c, sr);
  }
  return norm(l, q, 0.95);
}
/** Upright bass: round, woody, a little growl. */
export function upright({ m, dur, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    t60 = clamp(2.1 * Math.pow(55 / f, 0.5), 0.8, 2.6),
    n = noteLen(sr, dur, t60, 0.1),
    x = string({ f, sr, n, t60, t60h: 0.34, fh: 900, pos: 0.3, bright: lerp(300, 820, vel), grit: 0.16, seed });
  norm(x, null, 0.62);
  const w = (TAU * f) / sr,
    dc = Math.pow(10, -3 / (t60 * 0.95 * sr));
  let e = 0.5;
  for (let i = 0; i < n; i++) {
    const a = Math.min(1, i / (0.012 * sr));
    x[i] += e * a * (Math.sin(w * i) + 0.3 * Math.sin(2 * w * i + 0.5));
    e *= dc;
  }
  const kn = noise(Math.min(n, (0.03 * sr) | 0), seed + 3);
  filt(kn, biquad('bp', 900, 0.7, 0, sr));
  for (let i = 0; i < kn.length; i++) x[i] += kn[i] * Math.exp(-i / (0.006 * sr)) * 0.24 * vel;
  eq(
    x,
    [
      ['hp', 32, 0.7],
      ['peak', 100, 1.2, 2],
      ['peak', 190, 1.6, 2],
      ['peak', 720, 0.9, 2.5],
      ['lp', 3000, 0.7],
    ],
    sr,
  );
  norm(x, null, 0.9);
  drive(x, 2, 0.1);
  damp(x, sr, dur, 0.035);
  return norm(tail(x, sr), null, 0.95);
}

// ================================================================ struck bars and tines
/** Sum of decaying partials: modes [[ratio, amp, t60, phase?], ...]. */
function modal(f, modes, sr, n, out = new Float32Array(n)) {
  for (const [ra, amp, t, ph = 0] of modes) {
    const w = (TAU * f * ra) / sr;
    if (w > Math.PI * 0.94 || amp < 1e-4) continue;
    const r = Math.pow(10, -3 / (t * sr)),
      c = Math.cos(w) * r,
      s = Math.sin(w) * r;
    let x = amp * Math.cos(ph),
      y = amp * Math.sin(ph);
    const e = Math.min(n, Math.ceil(t * 1.25 * sr));
    for (let i = 0; i < e; i++) {
      out[i] += y;
      const q = x * c - y * s;
      y = x * s + y * c;
      x = q;
    }
  }
  return out;
}
/** Kalimba: steel tine on a wooden box. Overtones are inharmonic and differ tine by tine. o.buzz: the rattle of mbira rings 0..1, o.wah: thumb over the sound hole. */
export function kalimba({ m, dur, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    T = clamp(2.5 * Math.pow(262 / f, 0.6), 0.55, 3.6) * (o.long || 1),
    rel = o.damp ? Math.min(T * 1.1, dur + 0.12) : T * 1.05,
    n = Math.ceil(rel * sr),
    tine = rand(Math.round(m) * 131 + 7),
    r = rand(seed),
    a2 = 5.75 + tine() * 0.6,
    a3 = 14.6 + tine() * 1.8,
    hard = 0.35 + 0.65 * vel;
  const x = modal(
    f,
    [
      [1, 1, T],
      [1.0011 + tine() * 0.0012, 0.22, T * 0.8, 1.2],
      [2.002, 0.035 * hard, T * 0.3],
      [a2, 0.26 * hard * hard, clamp(T * 0.13, 0.07, 0.3), r() * 6],
      [a3, 0.11 * hard * hard, 0.05, r() * 6],
    ],
    sr,
    n,
  );
  const bz = o.buzz || 0;
  if (bz) {
    const b = new Float32Array(n),
      nz = noise(n, seed + 9),
      th = 0.22;
    for (let i = 0; i < n; i++) {
      const v = x[i] - th;
      b[i] = v > 0 ? v * (1 + nz[i] * 0.8) * bz : 0;
    }
    filt(b, biquad('hp', 1500, 0.7, 0, sr));
    filt(b, biquad('bp', 3400, 0.55, 0, sr));
    for (let i = 0; i < n; i++) x[i] += b[i] * 1.6;
  }
  modal(
    1,
    [
      [178, 0.2 * hard, 0.09, 0],
      [331, 0.13 * hard, 0.06, 1],
    ],
    sr,
    Math.min(n, (0.1 * sr) | 0),
    x,
  ); // the box
  const kn = noise(Math.min(n, (0.012 * sr) | 0), seed + 3);
  filt(kn, biquad('bp', 2900, 1, 0, sr));
  for (let i = 0; i < kn.length; i++) x[i] += kn[i] * Math.exp(-i / (0.0022 * sr)) * 0.34 * hard;
  if (o.wah) for (let i = 0; i < n; i++) x[i] *= 1 - o.wah * 0.5 * (1 - Math.cos((TAU * 4.6 * i) / sr)) * Math.min(1, i / (0.35 * sr));
  const at = 0.0012 * sr;
  for (let i = 0; i < at; i++) x[i] *= i / at;
  if (o.damp) damp(x, sr, dur, 0.03);
  return norm(tail(x, sr, 0.03), null, 0.95);
}
/** Marimba: rosewood bar over a tuned tube. */
export function marimba({ m, dur, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    T = clamp(1.05 * Math.pow(262 / f, 0.75), 0.22, 1.9),
    n = Math.ceil(T * 1.05 * sr),
    hard = (0.25 + 0.75 * vel) * (o.hard || 1),
    x = modal(
      f,
      [
        [1, 1, T],
        [1.0014, 0.25, T * 0.7, 0.8],
        [3.96, 0.34 * hard, T * 0.24, 0.5],
        [9.6, 0.13 * hard * hard, 0.055, 1.1],
        [16.2, 0.04 * hard * hard, 0.025],
      ],
      sr,
      n,
    );
  const kn = noise(Math.min(n, (0.02 * sr) | 0), seed);
  filt(kn, biquad('bp', 700 + 900 * vel, 0.7, 0, sr));
  for (let i = 0; i < kn.length; i++) x[i] += kn[i] * Math.exp(-i / (0.0035 * sr)) * 0.3 * hard;
  const at = 0.0016 * sr;
  for (let i = 0; i < at; i++) x[i] *= i / at;
  return norm(tail(x, sr, 0.02), null, 0.95);
}
/** Small bright bells for stars and gold. */
export function glock({ m, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    T = clamp(2.6 * Math.pow(1046 / f, 0.5), 0.7, 3.4) * (o.long || 1),
    n = Math.ceil(T * sr),
    h = 0.3 + 0.7 * vel,
    x = modal(
      f,
      [
        [1, 1, T],
        [1.002, 0.3, T * 0.9, 1],
        [2.756, 0.3 * h, T * 0.4, 0.4],
        [5.404, 0.16 * h, T * 0.16, 1],
        [8.93, 0.06 * h, 0.06, 2],
      ],
      sr,
      n,
    );
  const at = 0.001 * sr;
  for (let i = 0; i < at; i++) x[i] *= i / at;
  return norm(tail(x, sr, 0.04), null, 0.95);
}
/** Log drum: a big hollow log with a falling pitch, half drum and half bass. */
export function logdrum({ m, dur, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    T = o.t60 || 0.95,
    n = Math.ceil(Math.min(T * 1.1, dur + 0.25) * sr),
    x = new Float32Array(n);
  let p = 0,
    p2 = 0;
  const tau = 0.021 * sr,
    a = Math.exp(-6.9 / (T * sr)),
    a2 = Math.exp(-6.9 / (0.1 * sr));
  let e = 1,
    e2 = 1;
  for (let i = 0; i < n; i++) {
    const g = 1 + 1.25 * Math.exp(-i / tau);
    p += (f * g) / sr;
    p2 += (f * 2.71 * g) / sr;
    const s = Math.sin(TAU * p);
    x[i] = soft((s * e + 0.34 * Math.sin(TAU * p2) * e2 * vel) * (1.7 + 1.3 * vel)) * (0.3 + 0.7 * e);
    e *= a;
    e2 *= a2;
  }
  const kn = noise(Math.min(n, (0.01 * sr) | 0), seed);
  for (let i = 0; i < kn.length; i++) x[i] += kn[i] * Math.exp(-i / (0.0016 * sr)) * 0.2 * vel;
  eq(
    x,
    [
      ['hp', 30, 0.7],
      ['peak', 420, 0.9, 2.5],
      ['lp', 3000, 0.7],
    ],
    sr,
  );
  const at = 0.0014 * sr;
  for (let i = 0; i < at; i++) x[i] *= i / at;
  damp(x, sr, dur + 0.05, 0.05);
  return norm(tail(x, sr, 0.02), null, 0.95);
}

// ================================================================ ensembles: many players as bands of noise around each harmonic
const banks = new Map(),
  long = sr => (sr > 26000 ? 131072 : 65536); // about three to four seconds of players before the recording repeats
/** A long circular recording of a section holding one note, in two colours a and b that share phases (so they cross-fade like one body of players).
 *  ampA / ampB(n, f): harmonic levels. bw: spread in cents. core: share of players dead in tune. live: least movement in Hz (vibrato shimmer rather than slow fading). Made every 3 semitones and re-pitched in between. */
function section(key, m, sr, size, ampA, ampB, bw, core = 0.6, live = 2.6) {
  const base = Math.round(m / 3) * 3,
    id = key + '|' + base + '|' + sr + '|' + size;
  let t = banks.get(id);
  if (t) return t;
  const f = mtof(base),
    re = new Float32Array(size),
    im = new Float32Array(size),
    r = rand(base * 7 + (size % 1000) + key.length),
    top = sr * 0.44,
    df = sr / size,
    N = size,
    P = [0, 0];
  for (let k = 1; k * f < top; k++) {
    const fc = f * k,
      A = ampA(k, fc),
      Bv = ampB ? ampB(k, fc) : A;
    if (A < 2e-4 && Bv < 2e-4) continue;
    const sg = Math.max(0.8, Math.hypot(live, (Math.pow(2, bw / 1200) - 1) * f * Math.pow(k, 0.85) * 0.5) / df),
      c = fc / df,
      ci = Math.round(c),
      a = Math.max(1, Math.ceil(c - 3 * sg)),
      b = Math.min(N / 2 - 1, Math.floor(c + 3 * sg)),
      g = Math.sqrt((1 - core) / (sg * 1.7725)),
      gc = Math.sqrt(core) * Math.min(1, 3 / Math.sqrt(k));
    for (let i = a; i <= b; i++) {
      const d = (i - c) / sg,
        v = g * Math.exp(-0.5 * d * d) + (i === ci ? gc : 0),
        p = TAU * r(),
        x = v * Math.cos(p),
        y = v * Math.sin(p),
        j = N - i;
      const ax = x * A,
        ay = y * A,
        q = ampB ? 0 : TAU * r(),
        bx = ampB ? x * Bv : v * A * Math.cos(q),
        by = ampB ? y * Bv : v * A * Math.sin(q);
      re[i] += ax - by;
      im[i] += ay + bx;
      re[j] += ax + by;
      im[j] += bx - ay;
      P[0] += ax * ax + ay * ay;
      P[1] += bx * bx + by * by;
    }
  }
  fft(re, im, true);
  scale(re, 0.25 / Math.sqrt(2 * P[0] + 1e-12));
  scale(im, 0.25 / Math.sqrt(2 * P[1] + 1e-12));
  banks.set(id, (t = { a: re, b: im, mask: size - 1, base, two: !!ampB }));
  return t;
}
export const clearBanks = () => banks.clear();
/** Play a section recording under an envelope. env(i) and mix(i) (colour a to b) are sampled every 32 samples. */
function bowSection(A, m, n, sr, seed, env, mix) {
  const r = rand(seed),
    M = A.mask,
    st = Math.pow(2, (m - A.base) / 12),
    l = new Float32Array(n),
    q = new Float32Array(n),
    S = 32,
    { a, b } = A;
  let p1 = r() * M,
    p2 = r() * M,
    e0 = env(0),
    m0 = mix ? mix(0) : 0;
  for (let i = 0; i < n; i += S) {
    const e1 = env(i + S),
      m1 = mix ? mix(i + S) : 0,
      de = (e1 - e0) / S,
      dm = (m1 - m0) / S;
    for (let k = 0, j = i; k < S && j < n; k++, j++) {
      const e = e0 + de * k,
        i1 = p1 | 0,
        i2 = p2 | 0,
        f1 = p1 - i1,
        f2 = p2 - i2,
        u1 = i1 & M,
        v1 = (i1 + 1) & M,
        u2 = i2 & M,
        v2 = (i2 + 1) & M;
      if (mix) {
        const w = m0 + dm * k,
          x1 = a[u1] + (a[v1] - a[u1]) * f1,
          y1 = b[u1] + (b[v1] - b[u1]) * f1,
          x2 = a[u2] + (a[v2] - a[u2]) * f2,
          y2 = b[u2] + (b[v2] - b[u2]) * f2;
        l[j] = (x1 + (y1 - x1) * w) * e;
        q[j] = (x2 + (y2 - x2) * w) * e;
      } else {
        l[j] = (a[u1] + (a[v1] - a[u1]) * f1) * e;
        q[j] = (b[u2] + (b[v2] - b[u2]) * f2) * e;
      }
      p1 += st;
      p2 += st;
    }
    e0 = e1;
    m0 = m1;
    p1 = p1 % (M + 1);
    p2 = p2 % (M + 1);
  }
  return { l, r: q };
}
/** Swell: attack and release times in seconds, optional rise over the note from `from` to 1. */
const swell = (sr, dur, att, rel, from = 1, shape = 1) => {
  const A = att * sr,
    D = dur * sr,
    R = rel * sr;
  return i => {
    const u = i < A ? Math.sin(((Math.PI / 2) * i) / A) : 1,
      g = from + (1 - from) * Math.pow(clamp(i / D, 0, 1), shape),
      v = i > D ? Math.pow(Math.max(0, 1 - (i - D) / R), 1.6) : 1;
    return u * u * g * v;
  };
};

const bump = (f, c, w) => Math.exp(-0.5 * ((f - c) / w) ** 2);
/** String orchestra section. o.att, o.rel, o.from (crescendo), o.short: spiccato bite. */
export function strings({ m, dur, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    tone = (tilt, cut) => (k, fc) =>
      (Math.pow(k, -tilt) * (1 + 0.8 * bump(fc, 480, 160) + 0.7 * bump(fc, 1150, 300) + 0.5 * bump(fc, 2700, 600))) / (1 + Math.pow(fc / cut, 3));
  if (o.short) {
    const A = section('spic', m, sr, 32768, tone(1.1, 2600), tone(0.85, 5200), 26, 0.55),
      T = clamp(0.34 * Math.pow(262 / f, 0.3), 0.16, 0.5),
      n = Math.ceil((Math.min(dur, 0.3) + T) * sr),
      at = 0.007 * sr,
      D = Math.min(dur, 0.22) * sr,
      d = T * sr * 0.22,
      bite = 0.05 * sr;
    const s = bowSection(
      A,
      m,
      n,
      sr,
      seed,
      i => Math.min(1, i / at) * (i < D ? 0.55 + 0.45 * Math.exp(-i / bite) : (0.55 + 0.45 * Math.exp(-D / bite)) * Math.exp(-(i - D) / d)),
      i => clamp(vel * 1.3 - 0.3, 0, 1) * (i < D ? 1 : Math.exp(-(i - D) / d)),
    );
    const kn = noise(Math.min(n, (0.05 * sr) | 0), seed + 2);
    filt(kn, biquad('bp', 2600, 0.6, 0, sr));
    for (let i = 0; i < kn.length; i++) {
      const v = kn[i] * Math.exp(-i / (0.012 * sr)) * 0.16 * vel;
      s.l[i] += v;
      s.r[i] += v * 0.8;
    }
    tail(s.l, sr, 0.02);
    tail(s.r, sr, 0.02);
    return norm(s.l, s.r, 0.95);
  }
  const att = o.att ?? 0.16,
    rel = o.rel ?? 0.32,
    n = Math.ceil((dur + rel) * sr),
    A = section('str', m, sr, long(sr), tone(1.35, 1700), tone(0.95, 4600), 30),
    lift = o.from !== undefined ? 0.5 : 0;
  const s = bowSection(A, m, n, sr, seed, swell(sr, dur, att, rel, o.from ?? 1, 1.4), i =>
    clamp(vel * (1 - lift + (lift * 1.6 * i) / (dur * sr)), 0, 1),
  );
  scale(s.l, 1.25);
  scale(s.r, 1.25);
  return s;
}
/** Warm analogue-style pad: soft saws under a blanket. o.bright 0..1 */
export function pad({ m, dur, vel, sr, seed, o = {} }) {
  const b = o.bright ?? 0.3,
    cut = lerp(420, 2600, b),
    A = section(
      'pad' + b.toFixed(2),
      m,
      sr,
      long(sr),
      (k, fc) => (Math.pow(k, -1.05) / (1 + Math.pow(fc / cut, 2.4))) * (k === 1 ? 1.15 : 1),
      null,
      34,
      0.6,
      1.1,
    ),
    n = Math.ceil((dur + (o.rel ?? 0.9)) * sr);
  return bowSection(A, m, n, sr, seed, swell(sr, dur, o.att ?? 0.5, o.rel ?? 0.9, o.from ?? 1));
}
/** Cold air with a pitch in it: breathy bands on the note, its fifth and high octaves. */
export function air({ m, dur, vel, sr, seed, o = {} }) {
  const A = section(
      'air',
      m,
      sr,
      long(sr),
      (k, fc) =>
        (k === 1 ? 0.8 : k === 2 ? 0.7 : k === 3 ? 0.4 : k === 4 ? 0.5 : k === 6 ? 0.22 : k === 8 ? 0.26 : k === 12 ? 0.1 : k === 16 ? 0.1 : 0) /
        (1 + (fc / 5200) ** 4),
      null,
      70,
      0.25,
      2,
    ),
    n = Math.ceil((dur + (o.rel ?? 1.8)) * sr);
  return bowSection(A, m, n, sr, seed, swell(sr, dur, o.att ?? 1.4, o.rel ?? 1.8, o.from ?? 1));
}
// Vowels as formants [Hz, level, width]. Men below middle C, women above.
const VOWEL = {
  ah: [
    [
      [660, 1, 85],
      [1080, 0.5, 95],
      [2550, 0.17, 150],
      [3250, 0.2, 190],
      [4300, 0.05, 260],
    ],
    [
      [880, 1, 95],
      [1270, 0.46, 110],
      [2900, 0.15, 170],
      [3700, 0.14, 230],
      [4900, 0.04, 300],
    ],
  ],
  oo: [
    [
      [320, 1, 70],
      [780, 0.16, 90],
      [2300, 0.02, 140],
      [3000, 0.03, 180],
    ],
    [
      [390, 1, 80],
      [900, 0.14, 100],
      [2700, 0.015, 160],
      [3400, 0.02, 200],
    ],
  ],
};
/** Choir. o.vowel 'ah' | 'oo', o.open: start on oo and open to ah. */
export function choir({ m, dur, vel, sr, seed, o = {} }) {
  const reg = clamp((m - 55) / 10, 0, 1),
    form = v => (k, fc) => {
      let s = 0;
      for (const [set, w] of [
        [VOWEL[v][0], 1 - reg],
        [VOWEL[v][1], reg],
      ])
        if (w > 0.01) for (const [c, a, b] of set) s += (w * a) / (1 + ((fc - c) / (b * 1.5)) ** 2);
      return (s + 0.012) * Math.pow(k, -0.35) * (k === 1 ? 1.5 : 1);
    };
  const A = section('choir', m, sr, long(sr), form('oo'), form('ah'), 30, 0.55, 2.8),
    n = Math.ceil((dur + (o.rel ?? 0.5)) * sr),
    env = swell(sr, dur, o.att ?? 0.28, o.rel ?? 0.5, o.from ?? 1),
    hold = o.vowel === 'oo' ? 0 : 1;
  const s = bowSection(A, m, n, sr, seed, env, o.open ? i => clamp(i / (dur * sr * 0.7), 0, 1) : () => hold);
  const br = noise(n, seed + 4);
  filt(br, biquad('bp', 4200, 0.5, 0, sr));
  let e = 0;
  const S = 64;
  for (let i = 0; i < n; i++) {
    if (i % S === 0) e = env(i) * 0.012 * (0.3 + 0.7 * hold);
    s.l[i] += br[i] * e;
    s.r[i] += br[n - 1 - i] * e;
  }
  return s;
}

// ================================================================ brass
/** Three horns. Brightness follows loudness; each player arrives a hair apart. o.fall: drop off at the end. */
export function brass({ m, dur, vel, sr, seed, o = {} }) {
  const f = mtof(m),
    rel = 0.11,
    n = Math.ceil((dur + rel) * sr),
    r = rand(seed),
    T = wave('saw', (sr * 0.45) / f),
    l = new Float32Array(n),
    q = new Float32Array(n),
    short = dur < 0.28;
  for (let p = 0; p < 3; p++) {
    const d = r() * 0.012 * sr,
      det = [-6, 1, 7][p] + r.bi() * 2,
      x = new Float32Array(n),
      A = (short ? 0.012 : 0.035) * sr,
      D = dur * sr,
      scoop = 45 + r() * 30,
      vr = 5 + r() * 0.5,
      vp = r() * 6;
    let ph = r();
    for (let i = 0; i < n; i++) {
      const t = i - d;
      if (t < 0) continue;
      const cents =
        det -
        scoop * Math.exp(-t / (0.018 * sr)) -
        (o.fall && t > D * 0.6 ? 500 * ((t - D * 0.6) / (D * 0.4 + rel * sr)) ** 2 : 0) +
        (t > 0.3 * sr ? 7 * Math.sin((TAU * vr * t) / sr + vp) : 0);
      ph += (f * (1 + cents * 0.00057779)) / sr;
      ph -= ph | 0;
      const z = ph * TABLE,
        k = z | 0,
        a = T[k] + (T[k + 1] - T[k]) * (z - k),
        u = t < A ? t / A : 1,
        e = u * (short ? 1 : 0.72 + 0.28 * Math.exp(-t / (0.09 * sr))) * (t > D ? Math.exp(-(t - D) / (0.028 * sr)) : 1);
      x[i] = a * e;
    }
    const bloom = lerp(1500, 4600, vel),
      hold = lerp(800, 2300, vel);
    svf(
      x,
      i => {
        const t = i - d;
        return t < 0
          ? 300
          : 260 + (hold + (bloom - hold) * Math.exp(-t / (0.08 * sr))) * Math.min(1, t / (A * 1.6)) * (t > D ? Math.exp(-(t - D) / (0.04 * sr)) : 1);
      },
      0.9,
      sr,
    );
    const gl = [0.95, 0.6, 0.25][p],
      gr = [0.25, 0.6, 0.95][p];
    for (let i = 0; i < n; i++) {
      l[i] += x[i] * gl;
      q[i] += x[i] * gr;
    }
  }
  for (const c of [l, q]) {
    eq(
      c,
      [
        ['hp', 130, 0.7],
        ['peak', 620, 1.1, 2],
        ['peak', 1500, 1, 2.5],
        ['lp', 8200, 0.7],
      ],
      sr,
    );
    tail(c, sr);
  }
  norm(l, q, 0.8);
  for (const c of [l, q]) {
    drive(c, 1.4);
    filt(c, biquad('hp', 110, 0.7, 0, sr));
  }
  return norm(l, q, 0.95);
}

// ================================================================ singing lines (phrases)
/** Pitch (Hz), level and age curves for a monophonic phrase, one value every 32 samples. */
function contour(
  notes,
  sr,
  n,
  { glide = 0.02, vib = 5.2, depth = 12, delay = 0.22, att = 0.02, rel = 0.08, dip = 0.5, seed = 1, scoop = 0, drift = 2 },
) {
  const S = 32,
    c = Math.ceil(n / S) + 2,
    hz = new Float32Array(c),
    amp = new Float32Array(c),
    age = new Float32Array(c),
    dt = S / sr,
    r = rand(seed);
  let j = -1,
    p = notes[0].m - scoop,
    a = 0,
    vph = r() * 6,
    wob = 0,
    tgt = 0;
  const kg = 1 - Math.exp(-dt / Math.max(0.001, glide)),
    ka = 1 - Math.exp(-dt / Math.max(0.002, att * 0.45)),
    kr = 1 - Math.exp(-dt / (rel * 0.35));
  for (let i = 0; i < c; i++) {
    const t = i * dt;
    while (j + 1 < notes.length && t >= notes[j + 1].t) {
      j++;
      if (j && !notes[j].slur) a *= 1 - dip;
    }
    const o = notes[Math.max(0, j)],
      on = j >= 0 && t < o.t + o.d,
      u = t - o.t;
    p += (o.m - p) * (j > 0 && !o.slur ? Math.min(1, kg * 3) : kg);
    if (on) tgt = o.v;
    a += ((on ? tgt : 0) - a) * (on ? ka : kr);
    vph += TAU * vib * (1 + 0.06 * wob) * dt;
    wob += (r.bi() - wob) * 0.05;
    const vd = o.d > delay ? clamp((u - delay) / 0.25, 0, 1) * depth : 0;
    hz[i] = mtof(p + (vd * Math.sin(vph) + drift * wob * 3) / 100);
    amp[i] = a * (1 + (vd / Math.max(1, depth)) * 0.07 * Math.sin(vph + 0.6));
    age[i] = u;
  }
  return { hz, amp, age, S };
}
const phraseLen = (notes, sr, rel) => Math.ceil((notes.at(-1).t + notes.at(-1).d + rel) * sr);
/** Read a wavetable along a pitch curve into x (added), returns end phase. */
function osc(x, tabFor, C, det, gain, ph = 0) {
  const { hz, amp, S } = C,
    n = x.length,
    k = Math.pow(2, det / 1200) / C.sr;
  for (let i = 0, b = 0; i < n; i += S, b++) {
    const f0 = hz[b] * k,
      df = (hz[b + 1] * k - f0) / S,
      a0 = amp[b] * gain,
      da = (amp[b + 1] * gain - a0) / S;
    if (a0 < 1e-5 && a0 + da * S < 1e-5) {
      ph += f0 * S;
      ph -= Math.floor(ph);
      continue;
    }
    const T = tabFor(hz[b]);
    for (let j = 0, q = i; j < S && q < n; j++, q++) {
      ph += f0 + df * j;
      if (ph >= 1) ph -= 1;
      const z = ph * TABLE,
        w = z | 0;
      x[q] += (T[w] + (T[w + 1] - T[w]) * (z - w)) * (a0 + da * j);
    }
  }
  return ph;
}
const custom = new Map();
/** A single-cycle table from a list of harmonic levels. */
function harm(list) {
  const key = list.join();
  let t = custom.get(key);
  if (t) return t;
  t = new Float32Array(TABLE + 1);
  for (let i = 0; i <= TABLE; i++) {
    let s = 0;
    for (let k = 0; k < list.length; k++) s += list[k] * Math.sin((TAU * (k + 1) * i) / TABLE + k * 0.7);
    t[i] = s;
  }
  const p = peak(t);
  scale(t, 1 / p);
  custom.set(key, t);
  return t;
}

/** Side-blown wooden flute (chivoti): breath, chiff, late vibrato. */
export function flute({ notes, sr, seed, o = {} }) {
  const n = phraseLen(notes, sr, 0.25),
    C = contour(notes, sr, n, { glide: 0.014, vib: 4.9, depth: 16, delay: 0.26, att: 0.055, rel: 0.14, dip: 0.42, seed, scoop: 0.35, drift: 2.5 });
  C.sr = sr;
  const x = new Float32Array(n),
    T = harm([1, 0.42, 0.2, 0.07, 0.035, 0.012]),
    U = harm([1, 0.16, 0.05, 0.02]);
  osc(x, () => T, C, 0, 0.62);
  osc(x, () => U, C, 0, 0.45, 0.13);
  const nz = noise(n, seed + 1),
    br = nz.slice();
  let l1 = 0,
    b1 = 0; // breath tuned to the note
  for (let i = 0; i < n; i++) {
    const b = i >> 5,
      f = C.hz[b],
      g = (TAU * f) / sr,
      u = C.age[b],
      ch = u < 0.07 ? 1.9 * Math.exp(-u / 0.024) : 0,
      a = C.amp[b];
    const hp = br[i] - l1 - 0.22 * b1;
    b1 += Math.min(0.9, g) * hp;
    l1 += Math.min(0.9, g) * b1;
    x[i] += b1 * a * (0.05 + 0.075 * ch);
  }
  filt(nz, biquad('bp', 5200, 0.5, 0, sr));
  for (let i = 0; i < n; i++) x[i] += nz[i] * C.amp[i >> 5] * 0.035;
  eq(
    x,
    [
      ['hp', 180, 0.7],
      ['peak', 900, 0.8, 1.5],
      ['hs', 5000, 0.7, -3],
    ],
    sr,
  );
  tail(x, sr, 0.03);
  return { l: scale(x, 0.95) };
}
/** One bowed string (orutu, fiddle, cello by register). o.dark 0..1 */
export function bowed({ notes, sr, seed, o = {} }) {
  const rel = o.rel ?? 0.3,
    n = phraseLen(notes, sr, rel + 0.1),
    C = contour(notes, sr, n, {
      glide: o.glide ?? 0.045,
      vib: 5.3,
      depth: o.depth ?? 15,
      delay: 0.3,
      att: o.att ?? 0.12,
      rel,
      dip: 0.22,
      seed,
      scoop: 0.5,
      drift: 3,
    });
  C.sr = sr;
  const x = new Float32Array(n),
    T = f => wave('saw', Math.min(60, (sr * 0.44) / f));
  osc(x, T, C, 0, 0.5);
  const nz = noise(n, seed + 1);
  filt(nz, biquad('bp', 2300, 0.5, 0, sr));
  for (let i = 0; i < n; i++) x[i] += nz[i] * C.amp[i >> 5] * 0.05;
  const d = o.dark ?? 0.4;
  eq(
    x,
    [
      ['hp', 120, 0.7],
      ['peak', 290, 2.2, 5],
      ['peak', 470, 2.5, 4],
      ['peak', 1100, 1.6, 2.5],
      ['peak', 2500, 1.4, 4 - 4 * d],
      ['lp', lerp(6000, 2400, d), 0.6],
    ],
    sr,
  );
  tail(x, sr, 0.03);
  return { l: norm(x, null, 0.9).l };
}
/** Taarab violins: five desks in unison, sliding and turning together. */
export function violins({ notes, sr, seed, o = {} }) {
  const n = phraseLen(notes, sr, 0.22),
    l = new Float32Array(n),
    q = new Float32Array(n),
    r = rand(seed);
  for (let v = 0; v < 5; v++) {
    const late = r() * 0.016,
      C = contour(
        notes.map((e, i) => ({ ...e, t: i || late ? e.t + late * (0.5 + r() * 0.5) : e.t })),
        sr,
        n,
        {
          glide: 0.024 + r() * 0.012,
          vib: 5.4 + r.bi() * 0.5,
          depth: 17,
          delay: 0.16,
          att: 0.045 + r() * 0.02,
          rel: 0.16,
          dip: 0.35,
          seed: seed + v * 7,
          scoop: 0.3,
          drift: 4,
        },
      );
    C.sr = sr;
    const p = [0.1, 0.9, 0.5, 0.28, 0.72][v],
      x = new Float32Array(n);
    osc(x, f => wave('saw', Math.min(70, (sr * 0.44) / f)), C, r.bi() * 7, 0.3, r());
    for (let i = 0; i < n; i++) {
      l[i] += x[i] * (1 - p);
      q[i] += x[i] * p;
    }
  }
  for (const c of [l, q]) {
    eq(
      c,
      [
        ['hp', 190, 0.7],
        ['peak', 320, 1.8, 3],
        ['peak', 520, 2, 3],
        ['peak', 1200, 1.4, 1.5],
        ['peak', 2900, 1.2, 2.5],
        ['lp', 6800, 0.6],
      ],
      sr,
    );
    tail(c, sr, 0.02);
  }
  return norm(l, q, 0.95);
}
/** Lead synth: five gently spread saws under a filter that breathes with each note. o.bright 0..1, o.soft */
export function lead({ notes, sr, seed, o = {} }) {
  const n = phraseLen(notes, sr, 0.2),
    l = new Float32Array(n),
    q = new Float32Array(n),
    r = rand(seed),
    C = contour(notes, sr, n, { glide: o.glide ?? 0.012, vib: 5.4, depth: 9, delay: 0.28, att: 0.012, rel: 0.12, dip: 0.3, seed, drift: 1 });
  C.sr = sr;
  const T = f => wave('saw', (sr * 0.43) / f),
    S = f => wave('sqr', (sr * 0.43) / f);
  [
    [-8, 0.82, 0.18],
    [-3.5, 0.62, 0.4],
    [0, 0.5, 0.5],
    [4, 0.4, 0.62],
    [8.5, 0.18, 0.82],
  ].forEach(([d, a, b], i) => {
    const x = new Float32Array(n);
    osc(x, i === 2 ? S : T, C, d, [0.17, 0.26, 0.5, 0.26, 0.17][i], r());
    for (let j = 0; j < n; j++) {
      l[j] += x[j] * a;
      q[j] += x[j] * b;
    }
  });
  const br = o.bright ?? 0.5,
    fc = i => {
      const b = Math.min(C.hz.length - 1, i >> 5),
        u = C.age[b];
      return Math.min(9000, C.hz[b] * lerp(1.6, 4, br) + lerp(300, 1500, br) + lerp(900, 3400, br) * Math.exp(-u / 0.13));
    };
  for (const c of [l, q]) {
    svf(c, fc, 0.85, sr);
    eq(
      c,
      [
        ['hp', 170, 0.7],
        ['peak', 1300, 0.8, 1.5],
      ],
      sr,
    );
    tail(c, sr, 0.02);
  }
  return norm(l, q, 0.95);
}
/** Synth bass. o.cut, o.env (filter), o.drive, o.sub, o.glide, o.q */
export function synthbass({ notes, sr, seed, o = {} }) {
  const n = phraseLen(notes, sr, 0.09),
    C = contour(notes, sr, n, {
      glide: o.glide ?? 0.012,
      vib: 5,
      depth: 0,
      delay: 9,
      att: 0.007,
      rel: o.rel ?? 0.05,
      dip: o.dip ?? 0.6,
      seed,
      drift: 0.6,
    });
  C.sr = sr;
  const x = new Float32Array(n),
    T = f => wave('saw', Math.min(120, (sr * 0.42) / f)),
    Q = f => wave('sqr', Math.min(120, (sr * 0.42) / f));
  osc(x, T, C, 0, 0.42);
  osc(x, Q, C, 0, 0.28);
  const cut = o.cut ?? 420,
    ev = o.env ?? 1200,
    dec = o.dec ?? 0.1;
  svf(
    x,
    i => {
      const b = Math.min(C.hz.length - 1, i >> 5);
      return cut + C.hz[b] * 1.2 + ev * Math.exp(-C.age[b] / dec) * C.amp[b];
    },
    o.q ?? 1.1,
    sr,
  );
  if (o.drive) {
    norm(x, null, 0.9);
    drive(x, o.drive, 0.08);
    filt(x, biquad('lp', o.lp ?? 3400, 0.7, 0, sr));
  }
  const s = new Float32Array(n);
  osc(s, () => harm([1, 0.06]), C, 0, o.sub ?? 0.55);
  const hp = biquad('hp', o.drive ? 85 : 60, 0.6, 0, sr);
  filt(x, hp);
  for (let i = 0; i < n; i++) x[i] = x[i] * (o.mid ?? 0.75) + s[i];
  tail(x, sr, 0.01);
  return { l: norm(x, null, 0.95).l };
}
/** Pure round sub bass with slides, for liquid grooves. */
export function subbass({ notes, sr, seed, o = {} }) {
  const n = phraseLen(notes, sr, 0.08),
    C = contour(notes, sr, n, { glide: o.glide ?? 0.03, vib: 5, depth: 0, delay: 9, att: 0.012, rel: 0.06, dip: 0.5, seed, drift: 0 });
  C.sr = sr;
  const x = new Float32Array(n);
  osc(x, () => harm([1, 0.22, 0.1, 0.03]), C, 0, 0.95);
  drive(x, 1.5, 0.12);
  eq(
    x,
    [
      ['hp', 28, 0.7],
      ['lp', 1100, 0.7],
    ],
    sr,
  );
  tail(x, sr, 0.01);
  return { l: norm(x, null, 0.95).l };
}

/** The sound chip of an old games machine: a square wave with sixteen steps of volume, or a staircase triangle that is only on or off. o.duty: .125 .25 .5, o.tri */
export function chip({ m, dur, vel, sr, o = {} }) {
  const n = Math.max(64, Math.round((dur + 0.012) * sr)),
    x = new Float32Array(n),
    duty = o.duty ?? 0.5,
    off = 2 * duty - 1,
    tick = sr / 60,
    gate = dur * sr;
  let p = 0;
  const blep = (t, d) => (t < d ? ((t /= d), t + t - t * t - 1) : t > 1 - d ? ((t = (t - 1) / d), t * t + t + t + 1) : 0);
  for (let i = 0; i < n; i++) {
    const t = i / sr,
      k = Math.floor(i / tick),
      f = mtof(m + (t > 0.22 && !o.tri ? 0.16 * Math.sin(TAU * 6 * t) : 0)) / sr;
    let e = i >= gate ? 0 : o.tri ? 1 : Math.round(15 * (0.42 + 0.58 * Math.exp(-k / 11))) / 15;
    if (i < 24) e *= i / 24;
    if (i > gate - 48) e *= Math.max(0, (gate - i) / 48);
    x[i] = e * (o.tri ? Math.round((4 * Math.abs(p - 0.5) - 1) * 7.5) / 7.5 : (p < duty ? 1 : -1) + blep(p, f) - blep((p + 1 - duty) % 1, f) - off);
    p += f;
    if (p >= 1) p -= 1;
  }
  return norm(x, null, 0.9);
}

export const PHRASED = new Set(['flute', 'bowed', 'violins', 'lead', 'synthbass', 'subbass']);
export const INST = {
  guitar,
  crunch,
  nylon,
  upright,
  kalimba,
  marimba,
  glock,
  logdrum,
  strings,
  pad,
  air,
  choir,
  brass,
  flute,
  bowed,
  violins,
  lead,
  synthbass,
  subbass,
  chip,
};
