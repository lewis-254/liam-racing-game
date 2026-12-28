// The smoke workshop. Small 3D clouds are grown and lit in code, once, and flattened into two little textures:
//   A.rgb  how much light reaches the eye when it comes from the right, from above, from the front.   A.a  how deep the cloud is here
//   B.rgb  the same for light from the left, from below, from behind.                                 B.a  fine breakup noise
// A sprite then mixes those six by the real sun direction, so puffs are shaded like volumes for the price of two lookups.
import * as THREE from 'three';
import { rng } from '../core/math.js';

const T = 112,
  COLS = 4,
  ROWS = 2,
  D = 34;
export const ATLAS = { cols: COLS, rows: ROWS };

let nz = null;
/** Smooth 3D value noise that wraps every 32 cells. */
function noise() {
  if (nz) return nz;
  const N = 32,
    M = 31,
    a = new Float32Array(N * N * N),
    r = rng(77);
  for (let i = 0; i < a.length; i++) a[i] = r();
  return (nz = (x, y, z) => {
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z);
    let u = x - X,
      v = y - Y,
      w = z - Z;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    w = w * w * (3 - 2 * w);
    const x0 = X & M,
      x1 = (X + 1) & M,
      y0 = (Y & M) << 5,
      y1 = ((Y + 1) & M) << 5,
      z0 = (Z & M) << 10,
      z1 = ((Z + 1) & M) << 10;
    const A = a[x0 + y0 + z0],
      B = a[x1 + y0 + z0],
      C = a[x0 + y1 + z0],
      E = a[x1 + y1 + z0],
      F = a[x0 + y0 + z1],
      G = a[x1 + y0 + z1],
      H = a[x0 + y1 + z1],
      I = a[x1 + y1 + z1];
    const p = A + (B - A) * u,
      q = C + (E - C) * u,
      s = F + (G - F) * u,
      t = H + (I - H) * u;
    const m = p + (q - p) * v,
      n = s + (t - s) * v;
    return m + (n - m) * w;
  });
}

/** One lit cloud. balls: how it billows; rag: how torn its surface is; soft: how thin its skin is. */
function cloud(out, tile, o) {
  const r = rng(o.seed),
    n3 = noise(),
    W = T,
    S = W * W,
    den = new Float32Array(S * D),
    balls = [],
    sx = 2 / W,
    sz = (2 / D) * o.depth;
  for (let i = 0; i < o.big; i++) {
    const a = r() * 6.283,
      e = Math.sqrt(r()) * o.spread;
    balls.push([Math.cos(a) * e, Math.sin(a) * e * 0.92, r.gauss() * 0.5, r.range(...o.r0)]);
  }
  const n0 = balls.length;
  for (let i = 0; i < o.small; i++) {
    const b = balls[r.int(0, n0 - 1)],
      a = r() * 6.283,
      z = r.range(-1, 1),
      q = Math.sqrt(1 - z * z),
      k = b[3] * r.range(0.75, 1.05);
    balls.push([b[0] + Math.cos(a) * q * k, b[1] + Math.sin(a) * q * k, b[2] + z * k * 0.8, r.range(...o.r1)]);
  }
  for (const b of balls) {
    const R = b[3],
      i0 = Math.max(0, ((b[0] - R + 1) / sx) | 0),
      i1 = Math.min(W - 1, ((b[0] + R + 1) / sx + 1) | 0),
      j0 = Math.max(0, ((b[1] - R + 1) / sx) | 0),
      j1 = Math.min(W - 1, ((b[1] + R + 1) / sx + 1) | 0);
    for (let k = 0; k < D; k++) {
      const z = (k + 0.5) * sz - o.depth - b[2] * o.depth;
      if (z * z > R * R) continue;
      for (let j = j0; j <= j1; j++) {
        const y = (j + 0.5) * sx - 1 - b[1];
        for (let i = i0; i <= i1; i++) {
          const x = (i + 0.5) * sx - 1 - b[0],
            f = 1 - (x * x + y * y + z * z) / (R * R);
          if (f > 0) {
            const q = i + j * W + k * S;
            if (f > den[q]) den[q] = f;
          }
        }
      }
    }
  }
  const sd = o.seed * 3.7;
  for (let k = 0, q = 0; k < D; k++) {
    const z = (k + 0.5) * sz;
    for (let j = 0; j < W; j++) {
      const y = (j + 0.5) * sx;
      for (let i = 0; i < W; i++, q++) {
        let f = den[q];
        if (f <= 0) continue;
        const x = (i + 0.5) * sx,
          ex = x - 1,
          ey = y - 1,
          edge = 1 - Math.min(1, Math.max(0, (Math.sqrt(ex * ex + ey * ey) - 0.72) / 0.24));
        const n = n3(x * 3.1 + sd, y * 3.1, z * 3.1) * 0.6 + n3(x * 7.3, y * 7.3 + sd, z * 7.3) * 0.28 + n3(x * 15, y * 15, z * 15 + sd) * 0.12;
        f = f * edge - (1 - n) * o.rag;
        den[q] = f <= 0 ? 0 : f >= o.soft ? 1 : f / o.soft;
      }
    }
  }
  // Light walks in from each side and thins as it goes. A little of it scatters on, so shade is never black.
  const lit = Array.from({ length: 5 }, () => new Float32Array(S * D)),
    ax = o.sigma * sx,
    az = o.sigma * sz,
    deep = a => Math.exp(-a) * 0.72 + Math.exp(-a * 0.22) * 0.28;
  for (let k = 0; k < D; k++) {
    for (let j = 0; j < W; j++) {
      const q = j * W + k * S;
      let a = 0;
      for (let i = W - 1; i >= 0; i--) {
        a += den[q + i] * ax;
        lit[0][q + i] = deep(a);
      }
      a = 0;
      for (let i = 0; i < W; i++) {
        a += den[q + i] * ax;
        lit[1][q + i] = deep(a);
      }
    }
    for (let i = 0; i < W; i++) {
      const q = i + k * S;
      let a = 0;
      for (let j = W - 1; j >= 0; j--) {
        a += den[q + j * W] * ax;
        lit[2][q + j * W] = deep(a);
      }
      a = 0;
      for (let j = 0; j < W; j++) {
        a += den[q + j * W] * ax;
        lit[3][q + j * W] = deep(a);
      }
    }
  }
  for (let q = 0; q < S; q++) {
    let a = 0;
    for (let k = 0; k < D; k++) {
      a += den[q + k * S] * az;
      lit[4][q + k * S] = deep(a);
    }
  }
  const X = (tile % COLS) * T,
    Y = ((tile / COLS) | 0) * T,
    w = COLS * T,
    v = new Float32Array(6);
  for (let j = 0; j < W; j++)
    for (let i = 0; i < W; i++) {
      const p = i + j * W;
      let see = 1,
        sum = 0,
        thick = 0;
      v.fill(0);
      for (let k = D - 1; k >= 0; k--) {
        const q = p + k * S,
          d = den[q];
        if (d <= 0) continue;
        const a = 1 - Math.exp(-d * az * 1.25),
          g = see * a,
          front = see * 0.72 + Math.pow(see, 0.22) * 0.28;
        see *= 1 - a;
        sum += g;
        thick += d * sz;
        v[0] += lit[0][q] * g;
        v[1] += lit[2][q] * g;
        v[2] += front * g;
        v[3] += lit[1][q] * g;
        v[4] += lit[3][q] * g;
        v[5] += lit[4][q] * g;
      }
      const e = (X + i + (Y + j) * w) * 4,
        s = sum > 1e-4 ? 255 / sum : 0;
      if (s) {
        out.A[e] = v[0] * s;
        out.A[e + 1] = v[1] * s;
        out.A[e + 2] = v[2] * s;
        out.B[e] = v[3] * s;
        out.B[e + 1] = v[4] * s;
        out.B[e + 2] = v[5] * s;
      } else {
        out.A[e] = out.A[e + 1] = out.A[e + 2] = out.B[e] = out.B[e + 1] = 215;
        out.B[e + 2] = 235;
      }
      out.A[e + 3] = 255 * (1 - Math.exp(-thick * o.dense));
    }
}

/** The shape of something thrown: narrow where it left the tyre (below), spreading and breaking into fingers. The shader fills it with drops or grains. */
function fan(out, tile, o) {
  const n3 = noise(),
    w = COLS * T,
    X = (tile % COLS) * T,
    Y = ((tile / COLS) | 0) * T,
    ss = (a, b, v) => {
      const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
  for (let j = 0; j < T; j++)
    for (let i = 0; i < T; i++) {
      const e = (X + i + (Y + j) * w) * 4,
        x = ((i + 0.5) / T) * 2 - 1,
        y = ((j + 0.5) / T) * 2 - 1,
        up = y + 1.12,
        r = Math.hypot(x, up) / 2.05,
        a = Math.atan2(x, up),
        f = n3(a * o.f + o.seed, r * 1.7 + 9, o.seed) * 0.62 + n3(a * o.f * 2.4 + 20, r * 4.4 + 3, o.seed + 4) * 0.38;
      const d =
        (1 - ss(0.18 + 0.3 * f, 0.5 + 0.36 * f, Math.abs(a))) *
        ss(0.06, 0.3, r) *
        (1 - ss(0.45 + 0.45 * f, 0.72 + 0.3 * f, r)) *
        ss(o.lo, o.hi, f) *
        (1 - ss(0.78, 0.97, Math.max(Math.abs(x), Math.abs(y))));
      out.A[e] = out.A[e + 1] = out.A[e + 2] = out.B[e] = out.B[e + 1] = out.B[e + 2] = 220;
      out.A[e + 3] = 255 * Math.min(1, d);
    }
}

let made = null;
/** Tiles: 0-2 billows, 3 wisps, 4 torn splash, 5 fuller splash, 6 thrown grit, 7 powder. Made once per page. */
export function puffAtlas() {
  if (made) return made;
  const w = COLS * T,
    h = ROWS * T,
    out = { A: new Uint8Array(w * h * 4), B: new Uint8Array(w * h * 4) };
  const billow = { big: 9, small: 46, spread: 0.36, r0: [0.3, 0.44], r1: [0.12, 0.24], rag: 0.34, soft: 0.3, sigma: 6.5, dense: 2.2, depth: 0.85 };
  cloud(out, 0, { ...billow, seed: 11 });
  cloud(out, 1, { ...billow, seed: 29, big: 7, small: 54, r1: [0.1, 0.22] });
  cloud(out, 2, { ...billow, seed: 53, big: 11, spread: 0.42, r0: [0.24, 0.38], rag: 0.4 });
  cloud(out, 3, { ...billow, seed: 71, big: 12, small: 20, spread: 0.44, r0: [0.26, 0.42], rag: 0.62, soft: 0.62, sigma: 3.2, dense: 1.7 });
  fan(out, 4, { seed: 5, f: 7, lo: 0.3, hi: 0.66 });
  fan(out, 5, { seed: 8, f: 4.5, lo: 0.2, hi: 0.7 });
  fan(out, 6, { seed: 15, f: 3.2, lo: 0.18, hi: 0.7 });
  cloud(out, 7, {
    ...billow,
    seed: 97,
    big: 10,
    small: 70,
    spread: 0.4,
    r0: [0.2, 0.36],
    r1: [0.07, 0.16],
    rag: 0.5,
    soft: 0.22,
    sigma: 4.5,
    dense: 2.6,
  });
  const n3 = noise();
  for (let j = 0, e = 3; j < h; j++)
    for (let i = 0; i < w; i++, e += 4)
      out.B[e] = 255 * (n3(i * 0.09, j * 0.09, 3) * 0.55 + n3(i * 0.21, j * 0.21, 9) * 0.3 + n3(i * 0.5, j * 0.5, 5) * 0.15);
  const tex = d => {
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  return (made = { A: tex(out.A), B: tex(out.B), noise: noiseTexture() });
}

/** A small tiling noise for flames, ribbons and light on the road. r: soft clouds, g: finer, b: ridges, a: white grain. */
let nt = null;
export function noiseTexture() {
  if (nt) return nt;
  const N = 128,
    d = new Uint8Array(N * N * 4),
    n3 = noise(),
    r = rng(3),
    at = (u, v, f, z) => n3(u * f, v * f, z); // f is a power of two up to 32, so every octave wraps
  for (let j = 0, e = 0; j < N; j++)
    for (let i = 0; i < N; i++, e += 4) {
      const u = i / N,
        v = j / N,
        w = f => at(u, v, 32, f);
      const a = tile(n3, u, v, 4, 1) * 0.55 + tile(n3, u, v, 8, 2) * 0.28 + tile(n3, u, v, 16, 3) * 0.17,
        b = tile(n3, u, v, 8, 5) * 0.5 + tile(n3, u, v, 16, 6) * 0.3 + tile(n3, u, v, 32, 7) * 0.2,
        c = 1 - Math.abs(tile(n3, u, v, 4, 9) * 2 - 1) * 0.6 - Math.abs(tile(n3, u, v, 8, 10) * 2 - 1) * 0.4;
      d[e] = 255 * a;
      d[e + 1] = 255 * b;
      d[e + 2] = 255 * c;
      d[e + 3] = 255 * r();
    }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return (nt = t);
}
/** Noise that repeats after f cells: blend four copies across the seam. */
const tile = (n, u, v, f, z) => {
  const x = u * f,
    y = v * f,
    a = n(x, y, z),
    b = n(x - f, y, z),
    c = n(x, y - f, z),
    d = n(x - f, y - f, z);
  const s = u * u * (3 - 2 * u),
    t = v * v * (3 - 2 * v);
  const m = (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t;
  return Math.min(1, Math.max(0, (m - 0.5) * (1 + 0.6 * (1 - Math.abs(2 * u - 1)) * 0.5 + 0.4) + 0.5));
};
