// Small maths toolbox shared by everything. No dependencies.
export const TAU = Math.PI * 2,
  DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, v) => (v - a) / (b - a);
export const remap = (v, a, b, c, d) => c + (d - c) * sat((v - a) / (b - a));
export const smooth = (a, b, v) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const approach = (a, b, step) => (a < b ? Math.min(a + step, b) : Math.max(a - step, b));
export const wrapAngle = a => {
  a = (a + Math.PI) % TAU;
  return (a < 0 ? a + TAU : a) - Math.PI;
};
export const mod = (a, n) => ((a % n) + n) % n;
const inOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const ease = {
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inCubic: t => t * t * t,
  inOut,
  inOutCubic: inOut,
  outBack: t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};
export const hash = str => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Seeded random source: r() -> 0..1, with helpers. Same seed, same world. */
export function rng(seed = 1) {
  let s = (typeof seed === 'string' ? hash(seed) : seed) >>> 0 || 1;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(r.range(a, b + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.chance = p => r() < p;
  r.gauss = () => (r() + r() + r() + r() - 2) / 2;
  r.shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return r;
}

/** Seeded 2D/3D gradient noise in -1..1, plus fbm and ridged variants for terrain. */
export function makeNoise(seed = 1) {
  const r = rng(seed),
    p = new Uint8Array(512),
    perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const f = t => t * t * t * (t * (t * 6 - 15) + 10);
  const g2 = (h, x, y) => {
    switch (h & 7) {
      case 0:
        return x + y;
      case 1:
        return x - y;
      case 2:
        return -x + y;
      case 3:
        return -x - y;
      case 4:
        return 1.4142 * x;
      case 5:
        return -1.4142 * x;
      case 6:
        return 1.4142 * y;
      default:
        return -1.4142 * y;
    }
  };
  const g3 = (h, x, y, z) => {
    h &= 15;
    const u = h < 8 ? x : y,
      v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  };
  const n2 = (x, y) => {
    const X = Math.floor(x),
      Y = Math.floor(y);
    x -= X;
    y -= Y;
    const a = X & 255,
      b = Y & 255,
      u = f(x),
      v = f(y),
      A = p[a] + b,
      B = p[a + 1] + b;
    return lerp(lerp(g2(p[A], x, y), g2(p[B], x - 1, y), u), lerp(g2(p[A + 1], x, y - 1), g2(p[B + 1], x - 1, y - 1), u), v) * 0.9;
  };
  const n3 = (x, y, z) => {
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z);
    x -= X;
    y -= Y;
    z -= Z;
    const a = X & 255,
      b = Y & 255,
      c = Z & 255,
      u = f(x),
      v = f(y),
      w = f(z);
    const A = p[a] + b,
      AA = p[A] + c,
      AB = p[A + 1] + c,
      B = p[a + 1] + b,
      BA = p[B] + c,
      BB = p[B + 1] + c;
    return lerp(
      lerp(lerp(g3(p[AA], x, y, z), g3(p[BA], x - 1, y, z), u), lerp(g3(p[AB], x, y - 1, z), g3(p[BB], x - 1, y - 1, z), u), v),
      lerp(
        lerp(g3(p[AA + 1], x, y, z - 1), g3(p[BA + 1], x - 1, y, z - 1), u),
        lerp(g3(p[AB + 1], x, y - 1, z - 1), g3(p[BB + 1], x - 1, y - 1, z - 1), u),
        v,
      ),
      w,
    );
  };
  const fbm = (x, y, oct = 5, lac = 2, gain = 0.5) => {
    let a = 1,
      s = 0,
      t = 0;
    for (let i = 0; i < oct; i++) {
      s += a * n2(x, y);
      t += a;
      a *= gain;
      x = x * lac + 17.3;
      y = y * lac - 9.1;
    }
    return s / t;
  };
  const ridged = (x, y, oct = 5, lac = 2, gain = 0.5) => {
    let a = 1,
      s = 0,
      t = 0,
      pr = 1;
    for (let i = 0; i < oct; i++) {
      let n = 1 - Math.abs(n2(x, y));
      n *= n;
      s += a * n * pr;
      pr = n;
      t += a;
      a *= gain;
      x = x * lac + 11.7;
      y = y * lac + 5.3;
    }
    return s / t;
  };
  return { n2, n3, fbm, ridged };
}

/** Critically-damped-ish spring for cameras, chassis and UI values. */
export class Spring {
  constructor(value = 0, stiffness = 120, damping = 18) {
    this.x = value;
    this.v = 0;
    this.k = stiffness;
    this.c = damping;
    this.target = value;
  }
  step(dt, target = this.target) {
    this.target = target;
    const n = Math.max(1, Math.ceil(dt / 0.008)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((target - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  kick(v) {
    this.v += v;
  }
  set(x) {
    this.x = this.target = x;
    this.v = 0;
  }
}
