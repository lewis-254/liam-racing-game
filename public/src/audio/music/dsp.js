// DSP toolbox for the music renderer. Plain JS on typed arrays: runs the same in a worker, on the page and in Node.
export const TAU = Math.PI * 2;
export const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
export const db = d => Math.pow(10, d / 20);
export const toDb = a => 20 * Math.log10(Math.max(1e-9, a));
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Seeded random 0..1 with a few helpers. */
export function rand(seed) {
  let s = seed >>> 0 || 1;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.bi = () => r() * 2 - 1;
  r.range = (a, b) => a + (b - a) * r();
  r.gauss = () => (r() + r() + r() + r() - 2) * 0.866;
  r.pick = a => a[Math.floor(r() * a.length)];
  return r;
}
export const hashStr = str => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** Fast white noise, -1..1. */
export function noise(n, seed = 1) {
  const o = new Float32Array(n);
  let s = seed | 0 || 1;
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    o[i] = s * 4.656612873077393e-10;
  }
  return o;
}

// ---------------------------------------------------------------- FFT
const ffts = new Map();
/** In-place complex FFT of a power-of-two size (radix-4 passes over bit-reversed data, cached tables). */
export function fft(re, im, inverse = false) {
  const n = re.length;
  let T = ffts.get(n);
  if (!T) ffts.set(n, (T = fftTables(n)));
  if (inverse) {
    const t = re;
    re = im;
    im = t;
  }
  const { rev, cos, sin } = T;
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  let h = 1;
  if (T.odd) {
    for (let i = 0; i < n; i += 2) {
      const a = re[i],
        b = im[i],
        c = re[i + 1],
        d = im[i + 1];
      re[i] = a + c;
      im[i] = b + d;
      re[i + 1] = a - c;
      im[i + 1] = b - d;
    }
    h = 2;
  }
  for (; h < n; h *= 4) {
    const q = n / (4 * h),
      h2 = h * 2,
      h3 = h * 3,
      step = h * 4;
    for (let j = 0; j < h; j++) {
      const k = j * q,
        c1 = cos[k],
        s1 = sin[k],
        c2 = cos[2 * k],
        s2 = sin[2 * k],
        c3 = cos[3 * k],
        s3 = sin[3 * k];
      for (let i = j; i < n; i += step) {
        const i1 = i + h,
          i2 = i + h2,
          i3 = i + h3;
        const br = re[i1] * c2 - im[i1] * s2,
          bi = re[i1] * s2 + im[i1] * c2,
          cr = re[i2] * c1 - im[i2] * s1,
          ci = re[i2] * s1 + im[i2] * c1,
          dr = re[i3] * c3 - im[i3] * s3,
          di = re[i3] * s3 + im[i3] * c3;
        const ar = re[i],
          ai = im[i],
          pr = ar + br,
          pi = ai + bi,
          mr = ar - br,
          mi = ai - bi,
          qr = cr + dr,
          qi = ci + di,
          nr = ci - di,
          ni = dr - cr;
        re[i] = pr + qr;
        im[i] = pi + qi;
        re[i1] = mr + nr;
        im[i1] = mi + ni;
        re[i2] = pr - qr;
        im[i2] = pi - qi;
        re[i3] = mr - nr;
        im[i3] = mi - ni;
      }
    }
  }
}
function fftTables(n) {
  const bits = Math.log2(n),
    rev = new Uint32Array(n),
    cos = new Float32Array(n),
    sin = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    rev[i] = (rev[i >> 1] >> 1) | ((i & 1) << (bits - 1));
    cos[i] = Math.cos((TAU * i) / n);
    sin[i] = -Math.sin((TAU * i) / n);
  }
  return { rev, cos, sin, odd: bits % 2 === 1 };
}

// ---------------------------------------------------------------- filters
/** RBJ biquad coefficients [b0,b1,b2,a1,a2]. type: lp hp bp peak ls hs ap notch */
export function biquad(type, f, q = 0.707, gain = 0, sr = 48000) {
  f = Math.min(f, sr * 0.49);
  const w = (TAU * f) / sr,
    c = Math.cos(w),
    s = Math.sin(w),
    al = s / (2 * q),
    A = Math.pow(10, gain / 40),
    sq = 2 * Math.sqrt(A) * al;
  let b0, b1, b2, a0, a1, a2;
  switch (type) {
    case 'lp':
      b1 = 1 - c;
      b0 = b2 = b1 / 2;
      a0 = 1 + al;
      a1 = -2 * c;
      a2 = 1 - al;
      break;
    case 'hp':
      b1 = -(1 + c);
      b0 = b2 = (1 + c) / 2;
      a0 = 1 + al;
      a1 = -2 * c;
      a2 = 1 - al;
      break;
    case 'bp':
      b0 = al;
      b1 = 0;
      b2 = -al;
      a0 = 1 + al;
      a1 = -2 * c;
      a2 = 1 - al;
      break;
    case 'notch':
      b0 = 1;
      b1 = -2 * c;
      b2 = 1;
      a0 = 1 + al;
      a1 = -2 * c;
      a2 = 1 - al;
      break;
    case 'ap':
      b0 = 1 - al;
      b1 = -2 * c;
      b2 = 1 + al;
      a0 = 1 + al;
      a1 = -2 * c;
      a2 = 1 - al;
      break;
    case 'peak':
      b0 = 1 + al * A;
      b1 = -2 * c;
      b2 = 1 - al * A;
      a0 = 1 + al / A;
      a1 = -2 * c;
      a2 = 1 - al / A;
      break;
    case 'ls':
      b0 = A * (A + 1 - (A - 1) * c + sq);
      b1 = 2 * A * (A - 1 - (A + 1) * c);
      b2 = A * (A + 1 - (A - 1) * c - sq);
      a0 = A + 1 + (A - 1) * c + sq;
      a1 = -2 * (A - 1 + (A + 1) * c);
      a2 = A + 1 + (A - 1) * c - sq;
      break;
    case 'hs':
      b0 = A * (A + 1 + (A - 1) * c + sq);
      b1 = -2 * A * (A - 1 + (A + 1) * c);
      b2 = A * (A + 1 + (A - 1) * c - sq);
      a0 = A + 1 - (A - 1) * c + sq;
      a1 = 2 * (A - 1 - (A + 1) * c);
      a2 = A + 1 - (A - 1) * c - sq;
      break;
    default:
      throw new Error('biquad ' + type);
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/** Run a biquad over x in place. pre > 0: first run the last `pre` samples to prime the state, so a loop stays seamless. */
export function filt(x, c, pre = 0) {
  const [b0, b1, b2, a1, a2] = c,
    n = x.length;
  let z1 = 0,
    z2 = 0;
  if (pre)
    for (let i = n - Math.min(pre, n); i < n; i++) {
      const v = x[i],
        y = b0 * v + z1;
      z1 = b1 * v - a1 * y + z2;
      z2 = b2 * v - a2 * y;
    }
  for (let i = 0; i < n; i++) {
    const v = x[i],
      y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    x[i] = y;
  }
  return x;
}
/** Three biquads in one pass over the data. */
function filt3(x, A, B, C, pre) {
  const [a0, a1, a2, a3, a4] = A,
    [b0, b1, b2, b3, b4] = B,
    [c0, c1, c2, c3, c4] = C,
    n = x.length;
  let p = 0,
    q = 0,
    r = 0,
    s = 0,
    t = 0,
    u = 0;
  for (let i = pre ? n - Math.min(pre, n) : n; i < n; i++) {
    const v = x[i],
      y = a0 * v + p;
    p = a1 * v - a3 * y + q;
    q = a2 * v - a4 * y;
    const w = b0 * y + r;
    r = b1 * y - b3 * w + s;
    s = b2 * y - b4 * w;
    const z = c0 * w + t;
    t = c1 * w - c3 * z + u;
    u = c2 * w - c4 * z;
  }
  for (let i = 0; i < n; i++) {
    const v = x[i],
      y = a0 * v + p;
    p = a1 * v - a3 * y + q;
    q = a2 * v - a4 * y;
    const w = b0 * y + r;
    r = b1 * y - b3 * w + s;
    s = b2 * y - b4 * w;
    const z = c0 * w + t;
    t = c1 * w - c3 * z + u;
    u = c2 * w - c4 * z;
    x[i] = z;
  }
}
/** Chain of filters: [[type, f, q, gain], ...] */
export function eq(x, list, sr, pre = 0) {
  const c = list.map(([t, f, q, g]) => biquad(t, f, q, g, sr));
  let i = 0;
  for (; i + 2 < c.length; i += 3) filt3(x, c[i], c[i + 1], c[i + 2], pre);
  if (c.length - i === 2) filt3(x, c[i], c[i + 1], [1, 0, 0, 0, 0], pre);
  else if (c.length - i === 1) filt(x, c[i], pre);
  return x;
}
/** Resonant state-variable filter with a moving cutoff. fc(i) is sampled every 16 samples. mode 0 low, 1 band, 2 high. */
export function svf(x, fc, q, sr, mode = 0) {
  let a = 0,
    b = 0;
  const k = 1 / q,
    n = x.length;
  let g = 0,
    a1 = 0,
    a2 = 0,
    a3 = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) {
      g = Math.tan((Math.PI * Math.min(fc(i), sr * 0.47)) / sr);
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
  return x;
}

// ---------------------------------------------------------------- wavetables (band-limited saw / square / triangle)
const TAB = 2048,
  tabs = new Map();
/** One cycle with `h` harmonics, TAB+1 long for linear interpolation. */
export function wave(kind, h) {
  h = Math.max(1, Math.min(h, TAB / 2 - 1));
  const st = h > 24 ? Math.pow(2, Math.floor(Math.log2(h) * 4) / 4) | 0 : h | 0,
    key = kind + st;
  let t = tabs.get(key);
  if (t) return t;
  const re = new Float32Array(TAB),
    im = new Float32Array(TAB);
  for (let n = 1; n <= st; n++) {
    const w = Math.cos((Math.PI * 0.5 * n) / (st + 1)) ** 0.5,
      a = kind === 'saw' ? 1 / n : kind === 'sqr' ? (n & 1 ? 1 / n : 0) : n & 1 ? ((n >> 1) & 1 ? -1 : 1) / (n * n) : 0;
    im[n] = -a * w * 0.5;
    im[TAB - n] = a * w * 0.5;
  }
  fft(re, im, true);
  t = new Float32Array(TAB + 1);
  let pk = 0;
  for (let i = 0; i < TAB; i++) pk = Math.max(pk, Math.abs(re[i]));
  for (let i = 0; i < TAB; i++) t[i] = re[i] / pk;
  t[TAB] = t[0];
  tabs.set(key, t);
  return t;
}
export const TABLE = TAB;

// ---------------------------------------------------------------- shaping
/** Soft clip: linear when quiet, rounds off smoothly, never passes 1. */
export const soft = x => (x > 3 ? 1 : x < -3 ? -1 : (x * (27 + x * x)) / (27 + 9 * x * x));
export function drive(x, amt, bias = 0) {
  const o = soft(bias * amt),
    k = 1 / soft(amt);
  for (let i = 0; i < x.length; i++) x[i] = (soft((x[i] + bias) * amt) - o) * k;
  return x;
}
export function peak(x) {
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const a = x[i] < 0 ? -x[i] : x[i];
    if (a > p) p = a;
  }
  return p;
}
export function scale(x, g) {
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}
/** Scale so the loudest sample is `to`. Two channels keep their balance. */
export function norm(l, r, to = 1) {
  const p = Math.max(peak(l), r ? peak(r) : 0) || 1,
    g = to / p;
  scale(l, g);
  if (r) scale(r, g);
  return r ? { l, r } : { l };
}
/** Fade the last `sec` seconds so nothing clicks when a note is cut. */
export function tail(x, sr, sec = 0.01) {
  const n = Math.min(x.length, Math.max(1, (sec * sr) | 0)),
    o = x.length - n;
  for (let i = 0; i < n; i++) x[o + i] *= 0.5 + 0.5 * Math.cos((Math.PI * i) / n);
  return x;
}

// ---------------------------------------------------------------- resampling by 2 (23-tap half-band)
const HB = [0.3154, -0.0966, 0.0469, -0.0233, 0.0104, -0.0034];
{
  let s = 0.5;
  for (const h of HB) s += 2 * h;
  for (let i = 0; i < HB.length; i++) HB[i] /= s;
  HB.c = 0.5 / s;
}
/** Halve the sample rate of a one-shot buffer. */
export function halve(x) {
  const N = x.length,
    n = N >> 1,
    o = new Float32Array(n),
    [a, b, c, d, e, f] = HB,
    m = HB.c,
    g = i => (i < 0 || i >= N ? 0 : x[i]),
    E = Math.max(6, (N - 12) >> 1);
  const slow = i => {
    const k = i * 2;
    o[i] =
      x[k] * m +
      a * (g(k - 1) + g(k + 1)) +
      b * (g(k - 3) + g(k + 3)) +
      c * (g(k - 5) + g(k + 5)) +
      d * (g(k - 7) + g(k + 7)) +
      e * (g(k - 9) + g(k + 9)) +
      f * (g(k - 11) + g(k + 11));
  };
  for (let i = 0; i < Math.min(6, n); i++) slow(i);
  for (let i = 6; i < E; i++) {
    const k = i * 2;
    o[i] =
      x[k] * m +
      a * (x[k - 1] + x[k + 1]) +
      b * (x[k - 3] + x[k + 3]) +
      c * (x[k - 5] + x[k + 5]) +
      d * (x[k - 7] + x[k + 7]) +
      e * (x[k - 9] + x[k + 9]) +
      f * (x[k - 11] + x[k + 11]);
  }
  for (let i = E; i < n; i++) slow(i);
  return o;
}
/** Cut a note where it has fallen below `floor` (linear, against its own peak), with a short fade. */
export function trimTail(l, r, sr, floor = 0.0025) {
  const p = Math.max(peak(l), r ? peak(r) : 0) * floor;
  let n = l.length;
  while (n > 64 && l[n - 1] < p && l[n - 1] > -p && (!r || (r[n - 1] < p && r[n - 1] > -p))) n--;
  if (n > l.length * 0.96) return r ? { l, r } : { l };
  const a = l.slice(0, n);
  tail(a, sr, 0.02);
  if (!r) return { l: a };
  const b = r.slice(0, n);
  tail(b, sr, 0.02);
  return { l: a, r: b };
}

// ---------------------------------------------------------------- loudness (ITU-R BS.1770, gated) and simple meters
/** Integrated loudness in LUFS of [L, R?] at rate sr. */
export function lufs(ch, sr, parts = false) {
  const n = ch[0].length,
    hop = Math.round(sr * 0.1),
    blocks = Math.floor(n / hop),
    e = new Float64Array(blocks);
  // K-weighting built from its analogue prototypes so it is right at any sample rate
  const f0 = 1681.974450955533,
    G = 3.999843853973347,
    Q = 0.7071752369554196,
    K = Math.tan((Math.PI * f0) / sr),
    Vh = Math.pow(10, G / 20),
    Vb = Math.pow(Vh, 0.4996667741545416),
    a0 = 1 + K / Q + K * K;
  const s1 = [
    (Vh + (Vb * K) / Q + K * K) / a0,
    (2 * (K * K - Vh)) / a0,
    (Vh - (Vb * K) / Q + K * K) / a0,
    (2 * (K * K - 1)) / a0,
    (1 - K / Q + K * K) / a0,
  ];
  const f1 = 38.13547087602444,
    q1 = 0.5003270373238773,
    k1 = Math.tan((Math.PI * f1) / sr),
    a1 = 1 + k1 / q1 + k1 * k1,
    s2 = [1, -2, 1, (2 * (k1 * k1 - 1)) / a1, (1 - k1 / q1 + k1 * k1) / a1];
  for (const c of ch) {
    let z1 = 0,
      z2 = 0,
      y1 = 0,
      y2 = 0;
    for (let b = 0, i = 0; b < blocks; b++) {
      let s = 0;
      for (const end = i + hop; i < end; i++) {
        const v = c[i],
          y = s1[0] * v + z1;
        z1 = s1[1] * v - s1[3] * y + z2;
        z2 = s1[2] * v - s1[4] * y;
        const w = y + y1;
        y1 = -2 * y - s2[3] * w + y2;
        y2 = y - s2[4] * w;
        s += w * w;
      }
      e[b] += s / hop;
    }
  }
  if (ch.length === 1) for (let b = 0; b < blocks; b++) e[b] *= 2; // a mono stem plays on both speakers
  const L = v => -0.691 + 10 * Math.log10(v + 1e-15),
    g = [];
  for (let b = 0; b + 4 <= blocks; b++) g.push((e[b] + e[b + 1] + e[b + 2] + e[b + 3]) / 4);
  const mean = t => {
    let s = 0,
      c = 0;
    for (const v of g)
      if (L(v) > t) {
        s += v;
        c++;
      }
    return c ? s / c : 1e-15;
  };
  const I = L(mean(L(mean(-70)) - 10));
  if (!parts) return I;
  const st = [];
  for (let b = 0; b + 30 <= blocks; b += 5) {
    let s = 0;
    for (let k = 0; k < 30; k++) s += e[b + k];
    st.push(L(s / 30));
  }
  return { integrated: I, short: st };
}
