// The sound workshop: a small chainable toolkit for building sounds in plain JS, away from the audio thread.
// sfx.js, voice.js and ambience.js describe sounds with it; worker.js runs it in the background; the bench runs it in Node.
//   new Mix(1.2).add(noise(.4).lp(t => 4000 * Math.exp(-t * 9)).perc(.002, .1), { at: .1, g: .7, pan: -.2 }).verb({ mix: .2 }).out(-8)
export const SR = 44100,
  TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  sat = v => clamp(v, 0, 1);
export const db = d => Math.pow(10, d / 20),
  mtof = m => 440 * Math.pow(2, (m - 69) / 12),
  semi = s => Math.pow(2, s / 12);
export const smooth = (a, b, v) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const soft = x => (x < -3 ? -1 : x > 3 ? 1 : (x * (27 + x * x)) / (27 + 9 * x * x));

/* ---------- chance: every sound is rendered from a seed, so it is the same everywhere */
let S = 1;
export const seed = s => {
  S = Math.imul(s | 0 || 1, 2654435761) | 0;
};
export const bi = () => (S = (Math.imul(S, 1664525) + 1013904223) | 0) * 4.656612873e-10; // -1..1
export const uni = () => bi() * 0.5 + 0.5,
  range = (a, b) => a + (b - a) * uni(),
  pick = a => a[Math.min(a.length - 1, (uni() * a.length) | 0)];

/* ---------- curves: seg(t, v, t, v...) straight lines, xseg the same but exponential (for pitch and cutoff) */
const curve = (p, ip) => {
  const n = p.length / 2;
  let k = 0;
  return t => {
    if (t <= p[0]) {
      k = 0;
      return p[1];
    }
    if (k > n - 2 || t < p[k * 2]) k = 0;
    while (k < n - 1 && t > p[k * 2 + 2]) k++;
    if (k >= n - 1) return p[n * 2 - 1];
    const a = p[k * 2],
      b = p[k * 2 + 2];
    return ip(p[k * 2 + 1], p[k * 2 + 3], (t - a) / (b - a));
  };
};
export const seg = (...p) => curve(p, lerp),
  xseg = (...p) => curve(p, (a, b, u) => a * Math.pow(b / a, u)),
  sseg = (...p) => curve(p, (a, b, u) => a + (b - a) * u * u * (3 - 2 * u));
/** A slow random walk with about `hz` turns a second, -1..1. */
export const drift = (hz, sec = 12) => {
  const n = Math.ceil(sec * hz) + 4,
    a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = bi();
  return t => {
    const x = (((t * hz) % (n - 3)) + n - 3) % (n - 3),
      i = Math.floor(x),
      u = x - i,
      s = u * u * (3 - 2 * u);
    return a[i] + (a[i + 1] - a[i]) * s;
  };
};
const fn = f => (typeof f === 'function' ? f : () => f),
  BL = 16;

/* ---------- a mono signal */
export class Sig {
  constructor(sec) {
    this.x = sec instanceof Float32Array ? sec : new Float32Array(Math.max(1, Math.ceil(sec * SR)));
  }
  get n() {
    return this.x.length;
  }
  get dur() {
    return this.x.length / SR;
  }
  copy() {
    return new Sig(this.x.slice());
  }
  /** Sweepable resonant filter. mode 0 low, 1 band (unity at the centre), 2 high. f and q: number or fn(t). */
  svf(mode, f, q = 0.707) {
    const x = this.x,
      n = x.length,
      F = fn(f),
      Q = fn(q),
      fixed = typeof f !== 'function' && typeof q !== 'function';
    let a = 0,
      b = 0,
      k = 1,
      a1 = 0,
      a2 = 0,
      a3 = 0;
    for (let i = 0; i < n; i++) {
      if (i === 0 || (!fixed && i % BL === 0)) {
        const t = i / SR,
          g = Math.tan((Math.PI * clamp(F(t), 8, SR * 0.47)) / SR);
        k = 1 / Math.max(0.05, Q(t));
        a1 = 1 / (1 + g * (g + k));
        a2 = g * a1;
        a3 = g * a2;
      }
      const v3 = x[i] - b,
        v1 = a1 * a + a2 * v3,
        v2 = b + a2 * a + a3 * v3;
      a = 2 * v1 - a;
      b = 2 * v2 - b;
      x[i] = mode === 0 ? v2 : mode === 1 ? v1 * k : x[i] - k * v1 - v2;
    }
    return this;
  }
  lp(f, q) {
    return this.svf(0, f, q);
  }
  bp(f, q) {
    return this.svf(1, f, q);
  }
  hp(f, q) {
    return this.svf(2, f, q);
  }
  /** Gentle one-pole tilt filters. */
  dull(f) {
    const x = this.x,
      k = 1 - Math.exp((-TAU * f) / SR);
    let y = 0;
    for (let i = 0; i < x.length; i++) x[i] = y += k * (x[i] - y);
    return this;
  }
  thin(f) {
    const x = this.x,
      k = 1 - Math.exp((-TAU * f) / SR);
    let y = 0;
    for (let i = 0; i < x.length; i++) {
      y += k * (x[i] - y);
      x[i] -= y;
    }
    return this;
  }
  /** Add resonances: ring([[hz, q, gain], ...], dry). hz may be a function. */
  ring(list, dry = 1) {
    const src = this.x.slice(),
      o = this.x;
    for (let i = 0; i < o.length; i++) o[i] *= dry;
    for (const [f, q, g] of list) {
      const y = new Sig(src.slice()).bp(f, q).x;
      for (let i = 0; i < o.length; i++) o[i] += y[i] * g;
    }
    return this;
  }
  /** Multiply by a curve of time. */
  env(f) {
    const x = this.x,
      F = fn(f);
    let a = F(0);
    for (let i = 0; i < x.length; i += 8) {
      const b = F((i + 8) / SR),
        m = Math.min(8, x.length - i);
      for (let j = 0; j < m; j++) x[i + j] *= a + ((b - a) * j) / 8;
      a = b;
    }
    return this;
  }
  /** Struck envelope: attack seconds, then decay with time constant d. */
  perc(a, d, hold = 0) {
    return this.env(t => (t < a ? t / a : Math.exp(-Math.max(0, t - a - hold) / d)));
  }
  gain(g) {
    const x = this.x;
    for (let i = 0; i < x.length; i++) x[i] *= g;
    return this;
  }
  mul(o) {
    const x = this.x,
      y = o.x;
    for (let i = 0; i < x.length; i++) x[i] *= y[i] || 0;
    return this;
  }
  add(o, at = 0, g = 1) {
    const x = this.x,
      y = o.x,
      d = Math.round(at * SR),
      m = Math.min(y.length, x.length - d);
    for (let i = Math.max(0, -d); i < m; i++) x[i + d] += y[i] * g;
    return this;
  }
  sat(d, bias = 0) {
    const x = this.x,
      o = soft(bias * d),
      k = 1 / soft(d);
    for (let i = 0; i < x.length; i++) x[i] = (soft((x[i] + bias) * d) - o) * k;
    return bias ? this.thin(20) : this;
  }
  reverse() {
    this.x.reverse();
    return this;
  }
  /** Read the signal along another clock: at(t) says which second to play. For doppler, tape stops, dives. */
  warp(sec, at) {
    const y = new Float32Array(Math.ceil(sec * SR)),
      x = this.x;
    for (let i = 0; i < y.length; i++) {
      const p = at(i / SR) * SR,
        k = Math.floor(p),
        u = p - k;
      y[i] = k >= 0 && k + 1 < x.length ? x[k] * (1 - u) + x[k + 1] * u : 0;
    }
    this.x = y;
    return this;
  }
  echo(time, fb = 0.4, mix = 0.4, n = 6) {
    const d = Math.round(time * SR),
      src = this.x.slice(),
      o = this.x;
    let g = mix;
    for (let k = 1; k <= n; k++) {
      for (let i = d * k; i < o.length; i++) o[i] += src[i - d * k] * g;
      g *= fb;
    }
    return this;
  }
  peak() {
    let p = 0;
    for (const v of this.x) {
      const a = v < 0 ? -v : v;
      if (a > p) p = a;
    }
    return p;
  }
  norm(p = 1) {
    return this.gain(p / (this.peak() || 1));
  }
  rms() {
    let s = 0;
    for (const v of this.x) s += v * v;
    return Math.sqrt(s / this.x.length);
  }
  level(r) {
    return this.gain(r / (this.rms() || 1));
  }
  fade(a = 0.003, b = 0.01) {
    const x = this.x,
      n = x.length,
      A = Math.min(n, (a * SR) | 0),
      B = Math.min(n, (b * SR) | 0);
    for (let i = 0; i < A; i++) x[i] *= i / A;
    for (let i = 0; i < B; i++) x[n - 1 - i] *= i / B;
    return this;
  }
}

/* ---------- sources */
export function noise(sec) {
  const s = new Sig(sec),
    x = s.x;
  for (let i = 0; i < x.length; i++) x[i] = bi();
  return s;
}
export function pink(sec) {
  const s = new Sig(sec),
    x = s.x;
  let a = 0,
    b = 0,
    c = 0;
  for (let i = 0; i < x.length; i++) {
    const w = bi();
    a = 0.99765 * a + w * 0.099046;
    b = 0.963 * b + w * 0.2965164;
    c = 0.57 * c + w * 1.0526913;
    x[i] = (a + b + c + w * 0.1848) * 0.22;
  }
  return s;
}
export function brown(sec) {
  const s = new Sig(sec),
    x = s.x;
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y = y * 0.996 + bi() * 0.06;
    x[i] = y * 1.6;
  }
  return s;
}
const phase = (s, f, cb) => {
  const x = s.x,
    F = fn(f);
  let p = 0,
    a = F(0) / SR;
  for (let i = 0; i < x.length; i += BL) {
    const b = F((i + BL) / SR) / SR,
      m = Math.min(BL, x.length - i);
    for (let j = 0; j < m; j++) {
      const d = a + ((b - a) * j) / BL;
      x[i + j] = cb(p, d);
      p += d;
      if (p >= 1) p -= 1;
    }
    a = b;
  }
  return s;
};
export const sine = (sec, f, ph = 0) => phase(new Sig(sec), f, p => Math.sin(TAU * (p + ph)));
export const tri = (sec, f) => phase(new Sig(sec), f, p => (p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4));
const blep = (p, d) => {
  if (p < d) {
    p /= d;
    return p + p - p * p - 1;
  }
  if (p > 1 - d) {
    p = (p - 1) / d;
    return p * p + p + p + 1;
  }
  return 0;
};
export const saw = (sec, f) => phase(new Sig(sec), f, (p, d) => 2 * p - 1 - blep(p, d));
export const pulse = (sec, f, w = 0.5) =>
  phase(new Sig(sec), f, (p, d) => {
    let q = p + 1 - w;
    if (q >= 1) q -= 1;
    return (p < w ? 1 : -1) + blep(p, d) - blep(q, d);
  });
/** Sum of decaying partials: modes [[ratio, amp, t60, phase], ...] */
export function modal(sec, f, modes) {
  const s = new Sig(sec),
    o = s.x,
    n = o.length;
  for (const [ra, amp, t60, ph = 0] of modes) {
    const w = (TAU * f * ra) / SR;
    if (w > 2.9 || amp < 1e-4) continue;
    const r = Math.pow(10, -3 / (t60 * SR)),
      c = Math.cos(w) * r,
      q = Math.sin(w) * r;
    let x = amp * Math.cos(ph),
      y = amp * Math.sin(ph);
    const e = Math.min(n, Math.ceil(t60 * 1.35 * SR));
    for (let i = 0; i < e; i++) {
      o[i] += y;
      const z = x * c - y * q;
      y = x * q + y * c;
      x = z;
    }
  }
  return s;
}
/** Scattered little events. rate(t) per second; make(t) -> { f, d: decay s, a, ch: pitch change, nz: noisiness, p: pan } or null. Returns a stereo Mix. */
export function grains(sec, rate, make) {
  const m = new Mix(sec),
    R = fn(rate);
  let t = 0;
  for (;;) {
    const r = Math.max(0.01, R(t));
    t += -Math.log(Math.max(1e-6, uni())) / r;
    if (t >= sec) break;
    const g = make(t);
    if (g) grain(m, t, g);
  }
  return m;
}
function grain(m, t, { f = 1000, d = 0.01, a = 1, ch = 0, nz = 0, p = 0 }) {
  const at = (t * SR) | 0,
    n = Math.min(m.n - at, Math.ceil(d * 7 * SR)),
    A = Math.max(1, Math.min(30, d * SR * 0.12)),
    l = Math.cos(((p + 1) * Math.PI) / 4) * a,
    r = Math.sin(((p + 1) * Math.PI) / 4) * a,
    k = Math.exp(-1 / (d * SR));
  let e = 1,
    ph = 0,
    y = 0,
    b = 0;
  const g = 2 * Math.sin((Math.PI * Math.min(f, 9000)) / SR);
  for (let i = 0; i < n; i++) {
    ph += (TAU * f * (1 + (ch * i) / n)) / SR;
    let v = Math.sin(ph);
    if (nz) {
      b += g * (bi() - y - 0.5 * b);
      y += g * b;
      v = v * (1 - nz) + b * nz * 1.6;
    }
    v *= e * (i < A ? i / A : 1);
    e *= k;
    m.L[at + i] += v * l;
    m.R[at + i] += v * r;
  }
}

/* ---------- instruments the interface and the magic are made of */
/** Thumb piano: steel tongue on a gourd. */
export function kalimba(m, { v = 0.8, long = 1, sec } = {}) {
  const f = mtof(m),
    T = clamp(1.5 * Math.pow(400 / f, 0.5), 0.3, 2.2) * long,
    s = modal(sec || T, f, [
      [1, 1, T],
      [1.0014, 0.25, T * 0.8, 1],
      [2.003, 0.05, T * 0.4],
      [5.9 + 0.3 * Math.sin(m * 7), 0.24 * v * v, 0.1, 2],
      [14.9, 0.08 * v * v, 0.035, 1],
    ]);
  s.add(
    modal(0.09, 1, [
      [182, 0.22, 0.08],
      [340, 0.15, 0.05, 1],
    ]),
  );
  s.add(
    noise(0.012)
      .bp(2600, 1)
      .perc(0.0004, 0.002)
      .gain(0.4 * v),
  );
  return s.fade(0.0012, 0.03);
}
/** Marimba bar. */
export const marimba = (m, { v = 0.8, long = 1 } = {}) => {
  const f = mtof(m),
    T = clamp(0.8 * Math.pow(262 / f, 0.6), 0.15, 1.4) * long;
  return modal(T, f, [
    [1, 1, T],
    [3.95, 0.3 * v, T * 0.22],
    [9.4, 0.12 * v * v, 0.05, 1],
    [1.002, 0.2, T * 0.7, 1.5],
  ])
    .add(
      noise(0.02)
        .bp(900 + 900 * v, 0.8)
        .perc(0.0005, 0.004)
        .gain(0.35),
    )
    .fade(0.001, 0.02);
};
/** Struck bell / glass. hard brightens it. */
export const bell = (m, { sec = 2, hard = 0.5, odd = 0 } = {}) => {
  const f = mtof(m);
  return modal(sec, f, [
    [0.5, 0.22, sec * 0.9],
    [1, 1, sec * 0.8],
    [1.0022, 0.5, sec * 0.75, 1],
    [2 + odd * 0.03, 0.5 * hard + 0.18, sec * 0.5],
    [2.76 + odd * 0.1, 0.34 * hard, sec * 0.34, 2],
    [4.07, 0.24 * hard, sec * 0.22, 1],
    [5.41, 0.2 * hard, sec * 0.15],
    [8.2, 0.1 * hard * hard, sec * 0.07, 2],
  ]).fade(0.0015, 0.05);
};
/** Skin drum: ngoma, big or small. */
export const drum = (f, { sec = 0.5, bend = 0.6, slap = 0.4, tone = 0.5 } = {}) =>
  sine(sec, t => f * (1 + bend * Math.exp(-t * 38)))
    .perc(0.0015, sec * 0.3)
    .add(
      modal(sec, f, [
        [1.59, 0.32 * tone, sec * 0.5],
        [2.14, 0.22 * tone, sec * 0.34, 1],
        [2.65, 0.14 * tone, sec * 0.25, 2],
      ]),
    )
    .add(
      noise(0.06)
        .lp(xseg(0, 5200, 0.05, 700))
        .perc(0.0006, 0.011)
        .gain(slap),
    )
    .fade(0.0005, 0.02);
/** One wing beat of something very large: air pushed, then folded. */
export const wing = (sec = 0.5, f = 420) =>
  noise(sec)
    .lp(xseg(0, f * 0.5, sec * 0.22, f * 1.9, sec, f * 0.3), 0.8)
    .env(seg(0, 0, sec * 0.16, 1, sec * 0.34, 0.55, sec, 0))
    .add(
      sine(sec, xseg(0, 74, sec, 38))
        .env(seg(0, 0, sec * 0.14, 1, sec * 0.7, 0))
        .gain(0.6),
    );

/* ---------- a throat */
export const VOWELS = {
  a: [760, 1260, 2500, 3500],
  e: [500, 1850, 2550, 3550],
  i: [300, 2250, 3000, 3700],
  o: [490, 900, 2500, 3400],
  u: [330, 780, 2300, 3300],
  y: [320, 2050, 2700, 3500],
  A: [660, 1650, 2450, 3500],
  I: [410, 1950, 2600, 3500],
  O: [610, 960, 2500, 3400],
  U: [460, 1080, 2300, 3300],
  '@': [540, 1400, 2450, 3400],
  m: [260, 1050, 2200, 3200],
};
/** Glottal source. f0 number or fn(t). press 0 breathy .. 1 pressed. */
export function glottis(sec, f0, { press = 0.5, jitter = 0.008, breath = 0.06 } = {}) {
  const s = new Sig(sec),
    x = s.x,
    F = fn(f0),
    oq = lerp(0.82, 0.46, press),
    J = drift(26, sec + 1);
  let p = uni(),
    y = 0;
  const k = 1 - Math.exp((-TAU * lerp(1100, 3800, press)) / SR);
  let d = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 32 === 0) {
      const t = i / SR;
      d = (F(t) * (1 + jitter * J(t))) / SR;
    }
    p += d;
    if (p >= 1) p -= 1;
    const q = p / oq,
      g = q < 1 ? 2 * q - 3 * q * q : 0;
    y += k * (g - y);
    x[i] = y * 1.2 + bi() * breath * (q < 1 ? 1 : 0.35);
  }
  return s;
}
/** Shape a source with moving formants. at(t) -> [f1, f2, f3, f4]; size scales the whole throat; q sharpness. */
export function throat(s, at, { size = 1, q = 1, g = [1, 0.62, 0.34, 0.16] } = {}) {
  const src = s.x,
    o = new Float32Array(src.length);
  for (let k = 0; k < 4; k++) {
    const y = new Sig(src.slice()).bp(t => at(t)[k] * size, [7, 11, 14, 15][k] * q).x,
      gk = g[k] * 2.2;
    for (let i = 0; i < o.length; i++) o[i] += y[i] * gk;
  }
  s.x = o;
  return s;
}
/** A choir on one note: several throats, slightly apart, singing between two vowels. Mono; spread several for width. */
export function choir(sec, m, { v0 = 'u', v1 = 'a', n = 3, open = seg(0, 0, sec * 0.4, 1), breath = 0.1 } = {}) {
  const o = new Sig(sec),
    A = VOWELS[v0],
    B = VOWELS[v1];
  for (let i = 0; i < n; i++) {
    const vib = range(4.6, 5.7),
      ph = uni() * 6,
      det = bi() * 0.0045,
      w = drift(1.3, sec + 1);
    o.add(
      throat(
        glottis(sec, t => mtof(m) * (1 + det + 0.0045 * Math.sin(TAU * vib * t + ph) * sat(t * 2) + 0.003 * w(t)), {
          press: 0.22,
          breath,
          jitter: 0.004,
        }),
        t => {
          const u = open(t);
          return A.map((f, k) => f + (B[k] - f) * u);
        },
        { size: range(0.96, 1.12), q: 0.8 },
      ),
      0,
      1 / n,
    );
  }
  return o;
}

/* ---------- a stereo canvas */
export class Mix {
  constructor(sec) {
    this.L = new Float32Array(Math.ceil(sec * SR));
    this.R = new Float32Array(this.L.length);
  }
  get n() {
    return this.L.length;
  }
  get dur() {
    return this.L.length / SR;
  }
  /** Lay a signal (or another Mix) down. pan -1..1, number or fn(t since its start). */
  add(s, { at = 0, g = 1, pan = 0 } = {}) {
    const d = Math.max(0, Math.round(at * SR)),
      L = this.L,
      R = this.R;
    if (s instanceof Mix) {
      const m = Math.min(s.n, L.length - d);
      for (let i = 0; i < m; i++) {
        L[i + d] += s.L[i] * g;
        R[i + d] += s.R[i] * g;
      }
      return this;
    }
    const x = s.x,
      m = Math.min(x.length, L.length - d),
      P = fn(pan);
    let a = 0,
      b = 0;
    for (let i = 0; i < m; i++) {
      if (i % 64 === 0) {
        const p = ((clamp(P(i / SR), -1, 1) + 1) * Math.PI) / 4;
        a = Math.cos(p) * g * 1.2;
        b = Math.sin(p) * g * 1.2;
      }
      L[i + d] += x[i] * a;
      R[i + d] += x[i] * b;
    }
    return this;
  }
  each(f) {
    const a = new Sig(this.L),
      b = new Sig(this.R);
    f(a, 0);
    f(b, 1);
    this.L = a.x;
    this.R = b.x;
    return this;
  }
  lp(f, q) {
    return this.each(s => s.lp(f, q));
  }
  hp(f, q) {
    return this.each(s => s.hp(f, q));
  }
  env(f) {
    return this.each(s => s.env(f));
  }
  sat(d, b) {
    return this.each(s => s.sat(d, b));
  }
  gain(g) {
    return this.each(s => s.gain(g));
  }
  /** Room: eight delay lines feeding each other through a mirror. t60 seconds, damp Hz, size metres-ish, pre seconds. */
  verb({ mix = 0.25, t60 = 1.2, damp = 4200, size = 1, pre = 0.012, low = 160, width = 1 } = {}) {
    const n = this.n,
      L = this.L,
      R = this.R,
      D = [1123, 1327, 1559, 1801, 2053, 2311, 2633, 2957].map(d => Math.max(16, Math.round(d * size))),
      B = D.map(d => new Float32Array(d)),
      G = D.map(d => Math.pow(10, (-3 * d) / (t60 * SR))),
      z = new Float32Array(8),
      y = new Float32Array(8),
      ix = new Int32Array(8),
      k = 1 - Math.exp((-TAU * damp) / SR),
      kl = 1 - Math.exp((-TAU * low) / SR),
      P = Math.round(pre * SR);
    let hl = 0,
      hr = 0;
    const ap = [142, 379, 107, 277].map(d => new Float32Array(d)),
      ai = [0, 0, 0, 0],
      dif = (x, j) => {
        const b = ap[j],
          i = ai[j],
          q = b[i],
          v = x - 0.6 * q;
        b[i] = v;
        ai[j] = i + 1 === b.length ? 0 : i + 1;
        return q + 0.6 * v;
      };
    const oL = new Float32Array(n),
      oR = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let a = i >= P ? L[i - P] : 0,
        b = i >= P ? R[i - P] : 0;
      hl += kl * (a - hl);
      hr += kl * (b - hr);
      a = dif(dif(a - hl, 0), 1);
      b = dif(dif(b - hr, 2), 3);
      let s = 0;
      for (let j = 0; j < 8; j++) {
        z[j] += k * (B[j][ix[j]] - z[j]);
        y[j] = z[j] * G[j];
        s += y[j];
      }
      s *= 0.25;
      for (let j = 0; j < 8; j++) {
        B[j][ix[j]] = y[j] - s + (j & 1 ? b : a) * 0.5;
        if (++ix[j] === D[j]) ix[j] = 0;
      }
      oL[i] = y[0] - y[2] + y[4] - y[6];
      oR[i] = y[1] - y[3] + y[5] - y[7];
    }
    for (let i = 0; i < n; i++) {
      const m = (oL[i] + oR[i]) * 0.5,
        d = (oL[i] - oR[i]) * 0.5 * width;
      L[i] += (m + d) * mix * 2;
      R[i] += (m - d) * mix * 2;
    }
    return this;
  }
  /** Turn the canvas into a seamless loop by folding the last xf seconds under the first. tone: a steady note whose waves line up at the seam. */
  loop(xf = 0.5, tone = false) {
    const k = Math.round(xf * SR),
      n = this.n - k;
    this.each(s => {
      const x = s.x,
        y = x.slice(0, n);
      for (let i = 0; i < k; i++) {
        const u = i / k,
          a = tone ? u : Math.sin((u * Math.PI) / 2),
          b = tone ? 1 - u : Math.cos((u * Math.PI) / 2);
        y[i] = x[i] * a + x[n + i] * b;
      }
      s.x = y;
    });
    this.looped = true;
    return this;
  }
  peak() {
    let p = 0;
    for (const c of [this.L, this.R])
      for (let i = 0; i < c.length; i++) {
        const a = c[i] < 0 ? -c[i] : c[i];
        if (a > p) p = a;
      }
    return p;
  }
  /** Finish: drop anything that is not a number (one would silence every speaker after it), remove rumble and DC, trim silence at the end, fade the edges, set the peak in dBFS. */
  out(peakDb = -8, { mono = false, hp = 28, a = 0.0008, b = 0.03 } = {}) {
    for (const c of [this.L, this.R]) for (let i = 0; i < c.length; i++) if (!(c[i] < 1e6 && c[i] > -1e6)) c[i] = 0;
    if (hp && !this.looped) this.each(s => s.hp(hp, 0.6));
    const g = db(peakDb) / (this.peak() || 1);
    this.gain(g);
    if (!this.looped) {
      let e = this.n;
      const th = db(-66);
      while (e > 64 && Math.abs(this.L[e - 1]) < th && Math.abs(this.R[e - 1]) < th) e--;
      e = Math.min(this.n, e + 64);
      this.L = this.L.slice(0, e);
      this.R = this.R.slice(0, e);
      this.each(s => s.fade(a, Math.min(b, (e / SR) * 0.3)));
    }
    if (mono) {
      const x = new Float32Array(this.n);
      for (let i = 0; i < x.length; i++) x[i] = (this.L[i] + this.R[i]) * 0.5;
      let p = 0;
      for (const v of x) p = Math.max(p, Math.abs(v));
      const k = db(peakDb) / (p || 1);
      for (let i = 0; i < x.length; i++) x[i] *= k;
      return [x];
    }
    return [this.L, this.R];
  }
}
