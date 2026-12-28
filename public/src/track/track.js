// A track: a closed smooth curve sampled every metre, with a frame (position, tangent, right, up) at every sample.
// Everything that touches the road (physics, AI, meshes, scenery, minimap) asks this class.
//
// def = {
//   points: [[x, z, y, { w, wl, wr, bank, up }], ...]   control points in plan; the curve passes near them (cubic B-spline: always smooth)
//   width: half width of the road,  wall: distance from road edge to wall (both sides) unless a point says otherwise,
//   surface, off,                    default road surface and the ground beside it
//   bank: how strongly corners tilt (0..1), maxBank (degrees),
//   zones: [{ from, to, surface, off, tags: ['bridge','tunnel','town','mag','edgeL','edgeR','float','gap','flat','nodrift'], wl, wr, w }]
//   ramps: [{ at, d, w, len, h }], pads: [{ at, d }], coins: [{ at, d, n, gap, to }], nitros: [{ at, d }], eggs: [{ at, d }], vents: [{ at, d, r }], islands: [{ at, d, len, w }]
// }
// Every `at`, `from`, `to` is measured in control points: 3.5 is half way between points 3 and 4. So features stay put when you reshape the road.
import * as THREE from 'three';
import { clamp, lerp, mod, sat, DEG, smooth } from '../core/math.js';

export const SURFACES = {
  // grip: cornering, drag: extra slowing, slide: how lazily the car follows its nose, top: share of top speed
  asphalt: { grip: 1, drag: 0, slide: 1, top: 1 },
  cobble: { grip: 0.95, drag: 0, slide: 1.05, top: 0.985 },
  dirt: { grip: 0.84, drag: 0.4, slide: 1.75, top: 0.97 },
  gravel: { grip: 0.78, drag: 5, slide: 1.7, top: 0.72 },
  sand: { grip: 0.8, drag: 6, slide: 1.7, top: 0.68 },
  grass: { grip: 0.78, drag: 6, slide: 1.6, top: 0.68 },
  water: { grip: 0.86, drag: 1.4, slide: 1.35, top: 0.95 },
  snow: { grip: 0.72, drag: 0.8, slide: 1.95, top: 0.95 },
  ice: { grip: 0.46, drag: 0, slide: 3.0, top: 1 },
  light: { grip: 1.08, drag: 0, slide: 0.95, top: 1.04 },
};
export const SURF_NAMES = Object.keys(SURFACES);
const SID = Object.fromEntries(SURF_NAMES.map((n, i) => [n, i]));
const V = () => new THREE.Vector3();

export class Track {
  constructor(def) {
    this.def = def;
    const P = def.points,
      n = (this.nPts = P.length),
      W = def.width ?? 8,
      wall = def.wall ?? 3;
    const o = i => P[mod(i, n)][3] || {};
    const val = (i, k, dflt) => {
      const v = o(i)[k];
      return v === undefined ? dflt(i) : v;
    };
    const w = i => val(i, 'w', () => W),
      wl = i => val(i, 'wl', () => w(i) + wall),
      wr = i => val(i, 'wr', () => w(i) + wall),
      bk = i => val(i, 'bank', () => 0),
      hasUp = P.some(p => p[3]?.up);
    // 1. fine evaluation of the B-spline, 2. arc length, 3. even resampling
    const F = 40,
      M = n * F,
      fx = new Float64Array((M + 1) * 11);
    const B = t => {
      const a = 1 - t;
      return [(a * a * a) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, (t * t * t) / 6];
    };
    for (let k = 0; k <= M; k++) {
      const u = k / F,
        i = Math.floor(u),
        b = B(u - i),
        q = k * 11;
      for (let j = 0; j < 4; j++) {
        const ii = i - 1 + j,
          p = P[mod(ii, n)],
          c = b[j],
          up = o(ii).up || [0, 1, 0];
        fx[q] += p[0] * c;
        fx[q + 1] += (p[2] || 0) * c;
        fx[q + 2] += p[1] * c;
        fx[q + 3] += w(ii) * c;
        fx[q + 4] += wl(ii) * c;
        fx[q + 5] += wr(ii) * c;
        fx[q + 6] += bk(ii) * c;
        fx[q + 7] += up[0] * c;
        fx[q + 8] += up[1] * c;
        fx[q + 9] += up[2] * c;
      }
    }
    const cum = (this.cum = new Float64Array(M + 1));
    for (let k = 1; k <= M; k++) {
      const q = k * 11,
        r = q - 11;
      cum[k] = cum[k - 1] + Math.hypot(fx[q] - fx[r], fx[q + 1] - fx[r + 1], fx[q + 2] - fx[r + 2]);
    }
    this.F = F;
    const L = (this.length = cum[M]),
      N = (this.n = Math.round(L)),
      ds = (this.ds = L / N);
    const A = k => (this[k] = new Float32Array(N));
    for (const k of ['px', 'py', 'pz', 'tx', 'ty', 'tz', 'rx', 'ry', 'rz', 'ux', 'uy', 'uz', 'kh', 'kv', 'hw', 'wl', 'wr', 'bk']) A(k);
    this.surf = new Uint8Array(N);
    this.off = new Uint8Array(N);
    this.tags = {};
    const upv = hasUp ? new Float32Array(N * 3) : null;
    for (let i = 0, k = 0; i < N; i++) {
      const s = i * ds;
      while (cum[k + 1] < s) k++;
      const t = (s - cum[k]) / (cum[k + 1] - cum[k] || 1),
        a = k * 11,
        b = a + 11,
        g = j => lerp(fx[a + j], fx[b + j], t);
      this.px[i] = g(0);
      this.py[i] = g(1);
      this.pz[i] = g(2);
      this.hw[i] = g(3);
      this.wl[i] = g(4);
      this.wr[i] = g(5);
      this.bk[i] = g(6) * DEG;
      if (upv) {
        upv[i * 3] = g(7);
        upv[i * 3 + 1] = g(8);
        upv[i * 3 + 2] = g(9);
      }
    }
    this.surf.fill(SID[def.surface || 'asphalt']);
    this.off.fill(SID[def.off || 'grass']);
    for (const z of def.zones || [])
      this.range(z.from, z.to, i => {
        if (z.surface) this.surf[i] = SID[z.surface];
        if (z.off) this.off[i] = SID[z.off];
        for (const t of z.tags || []) this.tagArr(t)[i] = 1;
      });
    for (const z of def.zones || [])
      for (const k of ['wl', 'wr', 'w']) if (z[k] !== undefined) this.easeRange(k === 'w' ? this.hw : this[k], z.from, z.to, z[k], z.ease ?? 10);
    // plan curvature first (for automatic banking), then real frames
    const T = this.tangents(),
      kp = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = mod(i - 3, N),
        b = (i + 3) % N;
      const cr = T[a * 3 + 2] * T[b * 3] - T[a * 3] * T[b * 3 + 2];
      kp[i] = -Math.asin(clamp(cr, -1, 1)) / (6 * ds);
    }
    const ab = (def.bank ?? 0.35) * 1000 * DEG,
      mb = (def.maxBank ?? 9) * DEG;
    let bank = kp.map((k, i) => (this.tagged('flat', i) ? 0 : clamp(k * ab, -mb, mb)));
    bank = blur(bank, Math.round(14 / ds));
    for (let i = 0; i < N; i++) this.bk[i] += bank[i];
    const t = V(),
      u = V(),
      r = V();
    for (let i = 0; i < N; i++) {
      t.set(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]);
      upv ? u.set(upv[i * 3], upv[i * 3 + 1], upv[i * 3 + 2]) : u.set(0, 1, 0);
      r.crossVectors(t, u).normalize();
      u.crossVectors(r, t);
      const c = Math.cos(this.bk[i]),
        s = Math.sin(this.bk[i]);
      this.tx[i] = t.x;
      this.ty[i] = t.y;
      this.tz[i] = t.z;
      this.rx[i] = r.x * c - u.x * s;
      this.ry[i] = r.y * c - u.y * s;
      this.rz[i] = r.z * c - u.z * s;
      this.ux[i] = u.x * c + r.x * s;
      this.uy[i] = u.y * c + r.y * s;
      this.uz[i] = u.z * c + r.z * s;
    }
    for (let i = 0; i < N; i++) {
      const a = mod(i - 2, N),
        b = (i + 2) % N,
        h = 4 * ds,
        dx = (this.tx[b] - this.tx[a]) / h,
        dy = (this.ty[b] - this.ty[a]) / h,
        dz = (this.tz[b] - this.tz[a]) / h;
      this.kh[i] = dx * this.rx[i] + dy * this.ry[i] + dz * this.rz[i];
      this.kv[i] = dx * this.ux[i] + dy * this.uy[i] + dz * this.uz[i];
    }
    this.kh = blur(this.kh, 4);
    this.kv = blur(this.kv, 4);
    // the inside wall may never reach the centre of the bend
    for (let i = 0; i < N; i++) {
      const lim = 0.8 / Math.max(1e-4, Math.abs(this.kh[i]));
      if (this.kh[i] > 0) this.wr[i] = Math.min(this.wr[i], Math.max(this.hw[i], lim));
      else this.wl[i] = Math.min(this.wl[i], Math.max(this.hw[i], lim));
    }
    this.wl = blur(this.wl, 3);
    this.wr = blur(this.wr, 3);
    const bb = (this.box = new THREE.Box3());
    for (let i = 0; i < N; i++) bb.expandByPoint(t.set(this.px[i], this.py[i], this.pz[i]));
    // features, converted to metres
    const f = (list, fn) => (list || []).map(e => fn({ ...e, s: this.sAt(e.at) }));
    this.ramps = f(def.ramps, e => ({ d: 0, w: 5, len: 12, h: 1.8, ...e }));
    this.pads = f(def.pads, e => ({ d: 0, w: 3, len: 7, ...e }));
    this.nitros = f(def.nitros, e => ({ d: 0, ...e }));
    this.eggs = f(def.eggs, e => ({ d: 0, ...e }));
    this.vents = f(def.vents, e => ({ d: 0, r: 3.4, ...e }));
    this.islands = f(def.islands, e => ({ d: 0, w: 2, len: 20, ...e }));
    this.coins = [];
    for (const c of def.coins || []) {
      const s0 = this.sAt(c.at),
        m = c.n || 6,
        gap = c.gap || 7;
      for (let i = 0; i < m; i++) {
        const k = m > 1 ? i / (m - 1) : 0,
          s = this.wrap(s0 + i * gap);
        this.coins.push({ s, d: lerp(c.d || 0, c.to ?? c.d ?? 0, c.weave ? 0.5 - 0.5 * Math.cos(k * Math.PI * 2 * c.weave) : k), h: c.h || 0 });
      }
    }
  }
  tagArr(t) {
    return this.tags[t] || (this.tags[t] = new Uint8Array(this.n));
  }
  tagged(t, i) {
    const a = this.tags[t];
    return a ? a[mod(i, this.n)] === 1 : false;
  }
  has(t, s) {
    return this.tagged(t, Math.round(this.wrap(s) / this.ds));
  }
  /** metres from a control-point position */
  sAt(u) {
    const x = mod(u, this.nPts) * this.F,
      i = Math.floor(x);
    return lerp(this.cum[i], this.cum[Math.min(i + 1, this.cum.length - 1)], x - i);
  }
  range(from, to, fn) {
    const a = Math.round(this.sAt(from) / this.ds),
      L = Math.round(mod(this.sAt(to) - this.sAt(from), this.length) / this.ds) || (to - from >= this.nPts ? this.n : 0);
    for (let i = 0; i <= L; i++) fn((a + i) % this.n, i, L);
  }
  easeRange(arr, from, to, v, e) {
    this.range(from, to, (i, k, L) => {
      const g = Math.min(smooth(0, e, k), smooth(0, e, L - k));
      arr[i] = lerp(arr[i], v, g);
    });
  }
  tangents() {
    const { n: N, px, py, pz } = this,
      T = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = mod(i - 1, N),
        b = (i + 1) % N,
        x = px[b] - px[a],
        y = py[b] - py[a],
        z = pz[b] - pz[a],
        l = Math.hypot(x, y, z) || 1;
      T[i * 3] = x / l;
      T[i * 3 + 1] = y / l;
      T[i * 3 + 2] = z / l;
    }
    return T;
  }
  wrap(s) {
    const L = this.length;
    s %= L;
    return s < 0 ? s + L : s;
  }
  /** signed shortest way from a to b along the lap */
  gap(a, b) {
    const L = this.length;
    let g = (b - a) % L;
    if (g > L / 2) g -= L;
    else if (g < -L / 2) g += L;
    return g;
  }
  /** interpolated frame at s. out: { p, t, r, u, kh, kv, hw, wl, wr, i } */
  at(s, out) {
    const x = this.wrap(s) / this.ds,
      i = Math.floor(x) % this.n,
      j = (i + 1) % this.n,
      f = x - Math.floor(x),
      g = 1 - f;
    const m = (A, k) => A[i] * g + A[j] * f;
    out.p.set(m(this.px), m(this.py), m(this.pz));
    out.t.set(m(this.tx), m(this.ty), m(this.tz)).normalize();
    out.r.set(m(this.rx), m(this.ry), m(this.rz)).normalize();
    out.u.set(m(this.ux), m(this.uy), m(this.uz)).normalize();
    out.kh = m(this.kh);
    out.kv = m(this.kv);
    out.hw = m(this.hw);
    out.wl = m(this.wl);
    out.wr = m(this.wr);
    out.i = i;
    return out;
  }
  static frame() {
    return { p: V(), t: V(), r: V(), u: V(), kh: 0, kv: 0, hw: 8, wl: 10, wr: 10, i: 0 };
  }
  /** world position of (s along, d right, h up) */
  toWorld(s, d, h, out) {
    const f = this.at(s, this._f || (this._f = Track.frame()));
    return out.copy(f.p).addScaledVector(f.r, d).addScaledVector(f.u, h);
  }
  /** height and slopes of ramps on the road at (s, d). out: { h, hs } */
  ground(s, d, out) {
    out.h = 0;
    out.hs = 0;
    for (const r of this.ramps) {
      const x = this.gap(r.s, s);
      if (x < 0 || x > r.len) continue;
      const e = Math.abs(d - r.d) - r.w / 2;
      if (e > 0) continue;
      const t = x / r.len;
      out.h = r.h * Math.pow(t, 1.4);
      out.hs = (r.h * 1.4 * Math.pow(t, 0.4)) / r.len;
      out.ramp = r;
      return out;
    }
    out.ramp = null;
    return out;
  }
  surfaceAt(s, d) {
    const i = Math.round(this.wrap(s) / this.ds) % this.n;
    return SURF_NAMES[Math.abs(d) <= this.hw[i] + 0.6 ? this.surf[i] : this.off[i]];
  }
  /** Fast nearest-road lookup in plan for terrain and planting. Skips samples tagged with any of `skip`. */
  field(skip = ['bridge', 'float', 'gap'], cell = 6, margin = 700) {
    const key = skip.join() + cell;
    this._fields ||= {};
    if (this._fields[key]) return this._fields[key];
    const b = this.box,
      x0 = b.min.x - margin,
      z0 = b.min.z - margin,
      W = Math.ceil((b.max.x - b.min.x + 2 * margin) / cell),
      H = Math.ceil((b.max.z - b.min.z + 2 * margin) / cell),
      near = new Int32Array(W * H).fill(-1),
      { px, pz, n } = this;
    const ok = i => !skip.some(t => this.tagged(t, i));
    const D = (c, r, i) => {
      const dx = x0 + (c + 0.5) * cell - px[i],
        dz = z0 + (r + 0.5) * cell - pz[i];
      return dx * dx + dz * dz;
    };
    for (let i = 0; i < n; i++)
      if (ok(i)) {
        const c = Math.floor((px[i] - x0) / cell),
          r = Math.floor((pz[i] - z0) / cell),
          k = r * W + c;
        if (near[k] < 0 || D(c, r, i) < D(c, r, near[k])) near[k] = i;
      }
    const relax = (c, r, dc, dr) => {
      const C = c + dc,
        R = r + dr;
      if (C < 0 || R < 0 || C >= W || R >= H) return;
      const q = near[R * W + C];
      if (q < 0) return;
      const k = r * W + c;
      if (near[k] < 0 || D(c, r, q) < D(c, r, near[k])) near[k] = q;
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let r = 0; r < H; r++) {
        for (let c = 0; c < W; c++) {
          relax(c, r, -1, 0);
          relax(c, r, 0, -1);
          relax(c, r, -1, -1);
          relax(c, r, 1, -1);
        }
        for (let c = W - 1; c >= 0; c--) relax(c, r, 1, 0);
      }
      for (let r = H - 1; r >= 0; r--) {
        for (let c = W - 1; c >= 0; c--) {
          relax(c, r, 1, 0);
          relax(c, r, 0, 1);
          relax(c, r, 1, 1);
          relax(c, r, -1, 1);
        }
        for (let c = 0; c < W; c++) relax(c, r, -1, 0);
      }
    }
    const self = this,
      out = { i: 0, s: 0, d: 0, dist: 1e9, y: 0, side: 1 };
    const q = (x, z) => {
      const c = clamp(Math.floor((x - x0) / cell), 0, W - 1),
        r = clamp(Math.floor((z - z0) / cell), 0, H - 1);
      let bi = near[r * W + c];
      if (bi < 0) {
        out.dist = 1e9;
        return out;
      }
      let bd = 1e18;
      const tryI = i => {
        i = mod(i, n);
        const dx = x - px[i],
          dz = z - pz[i],
          d = dx * dx + dz * dz;
        if (d < bd) {
          bd = d;
          bi = i;
        }
      };
      const c0 = bi;
      for (let k = -7; k <= 7; k++) tryI(c0 + k);
      const dx = x - px[bi],
        dz = z - pz[bi],
        rx = self.rx[bi],
        rz = self.rz[bi],
        rl = Math.hypot(rx, rz) || 1;
      const side = (dx * rx + dz * rz) / rl;
      out.i = bi;
      out.s = bi * self.ds;
      out.dist = Math.sqrt(bd);
      out.side = side >= 0 ? 1 : -1;
      out.d = out.side * out.dist;
      out.y = self.py[bi] + self.ry[bi] * clamp(out.d, -self.wl[bi], self.wr[bi]);
      return out;
    };
    return (this._fields[key] = q);
  }
  /** points for the minimap, normalised to 0..1 with aspect kept */
  outline(count = 180) {
    const b = this.box,
      w = b.max.x - b.min.x,
      h = b.max.z - b.min.z,
      k = 1 / Math.max(w, h),
      ox = (1 - w * k) / 2,
      oz = (1 - h * k) / 2;
    this.mapXY = (x, z) => [(x - b.min.x) * k + ox, (z - b.min.z) * k + oz];
    const a = [];
    for (let i = 0; i < count; i++) {
      const j = Math.floor((i / count) * this.n);
      a.push(this.mapXY(this.px[j], this.pz[j]));
    }
    return a;
  }
}
export function blur(a, r) {
  const n = a.length,
    o = new Float32Array(n);
  let s = 0;
  const w = 2 * r + 1;
  for (let k = -r; k <= r; k++) s += a[mod(k, n)];
  for (let i = 0; i < n; i++) {
    o[i] = s / w;
    s += a[(i + r + 1) % n] - a[mod(i - r, n)];
  }
  return o;
}
