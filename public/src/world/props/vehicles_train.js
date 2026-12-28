// The ALFAJIRI ("dawn"), the train that crosses Nyika: a streamlined locomotive and its coaches, and the class that runs them along a line.
import * as THREE from 'three';
import { prop, LightPools, Batch } from './signs.js';
import { rng, lerp, clamp, smooth, TAU } from '../../core/math.js';
import { G } from '../../render/shared.js';
const TEAL = '#0b5a5e',
  DEEP = '#083f47',
  CREAM = '#fff3dc',
  DAWN = ['#FFB21A', '#FF7A3A', '#E0303A'],
  DARK = '#22242c',
  STEEL = '#8d939c',
  GLASS = '#10202a',
  HEAD = '#fff3d6',
  TAIL = '#d81e10';
const bar = (k, a, b, r = 0.03, sides = 5) => k.tube([a, b], r, { sides, seg: 1, cap: false, straight: true });
/** Half outline of the body, belt to roof: [x, y, colour of the face above it]. */
const SIDE = [
    [1.36, 0.74, DEEP],
    [1.5, 1.16, TEAL],
    [1.5, 1.36, DAWN[2]],
    [1.5, 1.5, DAWN[1]],
    [1.5, 1.64, DAWN[0]],
    [1.5, 1.76, TEAL],
    [1.5, 3.12, TEAL],
    [1.38, 3.62, CREAM],
    [0.98, 3.96, CREAM],
    [0, 4.1, CREAM],
  ],
  FAR = [SIDE[0], SIDE[1], SIDE[5], SIDE[6], SIDE[8]];
/** Body lofted through stations [z, width scale, top height, bottom lift]. */
function shell(k, half, st, { gloss = 0.55, caps = true } = {}) {
  const pts = [
      ...half.map(([x, y, c]) => [x, y, c]),
      ...half
        .slice(0, half.at(-1)[0] ? undefined : -1)
        .reverse()
        .map(([x, y]) => [-x, y, null]),
    ],
    n = pts.length,
    H = half.length,
    pos = [],
    col = [],
    P = (s, i) => {
      const [x, y] = pts[i],
        t = clamp((y - 1.16) / 2.94, 0, 1);
      return [x * s[1] * (1 - (s[4] || 0) * t), y < 1.16 ? y + (s[3] * (1.16 - y)) / 0.42 : 1.16 + (s[2] - 1.16) * t, s[0]];
    },
    tone = i => half[Math.min(i, n - 2 - i)][2];
  for (let j = 0; j < st.length - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = P(st[j], i),
        b = P(st[j + 1], i),
        c = P(st[j + 1], i + 1),
        d = P(st[j], i + 1);
      pos.push(...a, ...d, ...c, ...a, ...c, ...b);
      const t = tone(i);
      col.push(t, t);
    }
  const from = k.P.length;
  let f = 0;
  k.paint('#fff', { gloss }).raw(pos, { crease: 44 });
  k.faces(from, (x, y, z, c) => c.set(col[f++]).multiplyScalar(1));
  void H;
  if (caps)
    for (const [s, front] of [
      [st[0], true],
      [st.at(-1), false],
    ]) {
      const q = [],
        m = P(s, 0),
        z = s[0];
      for (let i = 0; i < n - 1; i++) {
        const a = P(s, i),
          b = P(s, i + 1),
          c = [0, m[1], z];
        front ? q.push(...c, ...b, ...a) : q.push(...c, ...a, ...b);
      }
      k.paint(DEEP, { gloss: 0.3 }).raw(q, { crease: 1 });
    }
  return k;
}
const room = (y0, y1) => (x, y, z, c) => c.multiplyScalar(lerp(0.62, 1.3, clamp((y - y0) / (y1 - y0), 0, 1)));
const wall = (k, s, y0, y1, z0, z1, color, o = {}, out = 0.012, x = 1.5, shade = null) => {
  const X = s * (x + out);
  k.paint(color, o);
  return k.raw(
    s > 0 ? [X, y0, z1, X, y0, z0, X, y1, z0, X, y0, z1, X, y1, z0, X, y1, z1] : [X, y0, z0, X, y0, z1, X, y1, z1, X, y0, z0, X, y1, z1, X, y1, z0],
    { crease: 1, shade },
  );
};
function bogie(k, z, lod) {
  if (lod > 1) return k.paint(DARK).box(2.1, 0.7, 3.0, { y: 0.1, z });
  k.paint(DARK, { gloss: 0.1 });
  for (const s of [-1, 1]) k[lod ? 'box' : 'block'](0.2, 0.3, 2.9, { b: 0.05, x: s * 1.06, y: 0.42, z });
  k.box(1.9, 0.24, 0.5, { y: 0.5, z });
  for (const d of [-0.95, 0.95]) {
    if (lod) {
      k.paint(STEEL).cyl(0.45, 0.45, 1.6, { rz: Math.PI / 2, x: 0.8, y: 0.46, z: z + d, seg: 7 });
      continue;
    }
    for (const s of [-1, 1]) {
      k.paint(STEEL, { gloss: 0.5 }).cyl(0.46, 0.46, 0.13, { rz: Math.PI / 2, x: s * 0.78 + 0.065, y: 0.46, z: z + d, seg: 14 });
      k.paint('#5d6068').cyl(0.16, 0.16, 0.1, { rz: Math.PI / 2, x: s * 1.18 + 0.05, y: 0.46, z: z + d, seg: 7 });
    }
  }
  return k;
}
/** People looking out: head and shoulders against the light of the window. */
const rider = (k, s, z, y, q) => {
  const X = s * 1.54,
    h = q.range(-0.06, 0.08),
    o = { glow: -0.9, gloss: 0.4 };
  k.paint(q.pick(['#1a120c', '#241812', '#2b1a14']), o);
  const c = [X, y + 0.44 + h, z],
    n = 7,
    p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      b = ((i + 1) / n) * TAU,
      A = [X, c[1] + Math.sin(a) * 0.13, z + Math.cos(a) * 0.105 * -s],
      B = [X, c[1] + Math.sin(b) * 0.13, z + Math.cos(b) * 0.105 * -s];
    p.push(...c, ...A, ...B);
  }
  k.raw(p, { crease: 1 });
  k.paint(q.pick(['#5a2a18', '#1d3f4a', '#5a4a1c', '#3a1f3f', '#4a4a44']), o);
  const w = 0.24;
  const a = [X, y, z + s * w],
    b = [X, y, z - s * w],
    d = [X, y + 0.22 + h, z + s * 0.19],
    e = [X, y + 0.22 + h, z - s * 0.19],
    f = [X, y + 0.33 + h, z];
  k.raw([...a, ...b, ...e, ...a, ...e, ...d, ...d, ...e, ...f], { crease: 1 });
};

/** Passenger coach, 22 m, with people at the windows. seed changes who is on board. */
export function coach({ seed = 1 } = {}) {
  const L = 11;
  const draw = lod => k => {
    const q = rng(seed * 41);
    shell(
      k,
      lod > 1 ? FAR : SIDE,
      [
        [-L, 0.97, 4.02, 0.05],
        [-L + 0.5, 1, 4.1, 0],
        [L - 0.5, 1, 4.1, 0],
        [L, 0.97, 4.02, 0.05],
      ]
        .filter((_, i) => lod < 1 || i % 3 === 0)
        .map(s => (lod ? [s[0], 1, 4.1, 0] : s)),
    );
    for (const s of [-1, 1]) {
      wall(k, s, 1.96, 3.02, -L + 1.9, L - 1.9, GLASS, { gloss: 0.92, glow: lod > 1 ? -7 : 0 });
      if (lod > 1) {
        wall(k, s, 2.06, 2.92, -L + 2.1, L - 2.1, '#3d3222', { gloss: 0.9, glow: -9 }, 0.02);
        continue;
      }
      const n = lod ? 9 : 9,
        w = (2 * L - 4.4) / n;
      for (let i = 0; i < n; i++) {
        const z = -L + 2.2 + (i + 0.5) * w,
          warm = q.chance(0.86);
        wall(
          k,
          s,
          2.06,
          2.92,
          z - w / 2 + 0.09,
          z + w / 2 - 0.09,
          warm ? '#43361f' : '#232a30',
          { gloss: 0.9, glow: warm ? -10 : -3 },
          0.02,
          1.5,
          room(2.06, 2.92),
        );
        if (!lod) for (const o of [-0.62, 0, 0.62]) wall(k, s, 2.06, 2.36, z + o - 0.17, z + o + 0.17, '#2c1712', { gloss: 0.7, glow: -1.6 }, 0.03);
        if (!lod) for (const o of [-0.42, 0.4]) if (q.chance(0.55)) rider(k, s, z + o, 2.08, q);
      }
      for (const z of [-L + 1.25, L - 1.25]) {
        wall(k, s, 1.2, 3.1, z - 0.5, z + 0.5, DEEP, { gloss: 0.5 });
        wall(k, s, 1.95, 2.95, z - 0.28, z + 0.28, '#43361f', { gloss: 0.9, glow: -8 }, 0.02);
        if (!lod) {
          k.paint(CREAM, { gloss: 0.5 });
          bar(k, [s * 1.56, 1.4, z - 0.62], [s * 1.56, 2.4, z - 0.62], 0.022, 4);
        }
      }
      k.print('train:name', 2.7, 0.45, {
        x: s * 1.452,
        y: 3.37,
        z: s * 6.4,
        ry: (s * Math.PI) / 2,
        rx: 0,
        rz: 0,
        curve: v => {
          v.z -= v.y * 0.235;
        },
      });
      if (!lod)
        k.print('train:name', 2.7, 0.45, {
          x: s * 1.452,
          y: 3.37,
          z: -s * 6.4,
          ry: (s * Math.PI) / 2,
          curve: v => {
            v.z -= v.y * 0.235;
          },
        });
    }
    for (const z of [-7.4, 7.4]) bogie(k, z, lod);
    if (lod > 1) return;
    k.paint(DARK);
    for (const [z, l] of [
      [-3, 2.6],
      [0.4, 3.2],
      [3.6, 1.9],
    ])
      k[lod ? 'box' : 'block'](2.3, 0.5, l, { b: 0.06, y: 0.36, z });
    for (const s of [-1, 1]) k.box(1.9, 2.5, 0.5, { y: 1.15, z: s * (L + 0.2) });
    k.paint('#cfc6b2', { gloss: 0.1 });
    for (const z of [-5.6, 5.6]) k[lod ? 'box' : 'block'](1.7, 0.26, 3.4, { b: 0.08, y: 3.98, z });
    if (!lod) {
      k.paint('#b9ae98');
      for (const z of [-5.6, 5.6]) for (let i = 0; i < 5; i++) k.box(1.3, 0.03, 0.12, { y: 4.24, z: z - 1.2 + i * 0.6 });
      k.block(0.5, 0.16, 5, { b: 0.05, y: 4.02, z: 0 });
    }
    k.shade((x, y, z, nx, ny, nz, c) => {
      if (y < 1.5) c.lerp(DUST, 0.22 * (1 - smooth(0.6, 1.5, y)));
    });
  };
  return prop([
    [draw(0), 60],
    [draw(1), 240],
    [draw(2), 2600],
  ]);
}
const DUST = new THREE.Color('#a8765a');
/** Streamlined locomotive, 20 m, nose toward -Z. tail: true makes the rear unit (red lamps, no beam). */
export function locomotive({ tail = false } = {}) {
  const L = 10;
  const draw = lod => k => {
    const st = [
      [-L - 0.55, 0.56, 2.05, 0.3, 0.1],
      [-L - 0.3, 0.76, 2.5, 0.16, 0.12],
      [-L + 0.4, 0.9, 2.92, 0.04, 0.16],
      [-L + 1.5, 0.97, 3.45, 0, 0.12],
      [-L + 2.7, 1, 3.95, 0, 0.04],
      [-L + 3.8, 1, 4.1, 0, 0],
      [L - 0.4, 1, 4.1, 0, 0],
      [L, 0.97, 4.02, 0.05, 0],
    ];
    shell(k, lod > 1 ? FAR : SIDE, lod ? st.filter((_, i) => [0, 2, 4, 7].includes(i)) : st, { gloss: 0.62 });
    // windscreen and nose
    const scr = (x0, y0, z0, x1, y1, z1, c, o) => {
      k.paint(c, o);
      k.raw([x0, y0, z0, -x0, y0, z0, -x1, y1, z1, x0, y0, z0, -x1, y1, z1, x1, y1, z1], { crease: 1 });
    };
    scr(1.02, 2.98, -L + 0.38, 0.9, 3.78, -L + 2.14, GLASS, { gloss: 0.95, glow: tail ? 0 : -1.2 });
    if (!lod) scr(0.96, 3.03, -L + 0.44, 0.86, 3.62, -L + 1.72, '#1c3440', { gloss: 0.95, glow: -1.4 });
    if (lod < 2) {
      k.group({ y: 2.02, z: -L - 0.62, rx: -0.36, ry: Math.PI }, () => {
        k.disc('emblem', 0.36, { gloss: 0.5 });
      });
      for (const s of [-1, 1]) {
        k.paint(tail ? TAIL : HEAD, { glow: tail ? -6 : -14, gloss: 0.6 }).geo(new THREE.PlaneGeometry(0.5, 0.13), {
          x: s * 0.56,
          y: 1.62,
          z: -L - 0.66,
          ry: Math.PI - s * 0.18,
          rx: -0.05,
        });
        k.paint(tail ? TAIL : HEAD, { glow: tail ? -6 : -16, gloss: 0.6 }).geo(new THREE.CircleGeometry(0.13, 10), {
          x: s * 0.92,
          y: 1.2,
          z: -L - 0.46,
          ry: Math.PI - s * 0.3,
        });
      }
      if (!tail) k.paint(HEAD, { glow: -16 }).geo(new THREE.PlaneGeometry(0.55, 0.15), { y: 3.98, z: -L + 2.3, ry: Math.PI, rx: -0.5 });
      k.paint(DARK).block(2.3, 0.5, 0.5, { b: 0.1, y: 0.4, z: -L - 0.42, taper: [1, 0.8] });
      k.print('chevron', 2.2, 0.3, { y: 0.62, z: -L - 0.7, ry: Math.PI, color: '#ffd05a' });
    } else k.paint(tail ? TAIL : HEAD, { glow: -12 }).box(1.4, 0.2, 0.1, { y: 1.5, z: -L - 0.62 });
    for (const s of [-1, 1]) {
      wall(k, s, 2.18, 3.0, -L + 2.75, -L + 3.7, '#20323a', { gloss: 0.92, glow: -2 });
      if (lod < 2) {
        k.print('train:name', 7.2, 1.2, { x: s * 1.516, y: 2.44, z: -0.6, ry: (s * Math.PI) / 2, gloss: 0.4 });
        wall(k, s, 1.2, 3.05, -L + 4.1, -L + 4.95, DEEP, { gloss: 0.5 });
      }
      wall(k, s, 2.0, 2.94, 4.2, L - 1.0, '#12353a', { gloss: 0.1 });
      if (!lod) {
        k.paint('#0a272c');
        for (let i = 0; i < 9; i++) k.box(0.05, 0.045, 4.7, { x: s * 1.52, y: 2.06 + i * 0.1, z: 6.6 });
        k.paint(CREAM, { gloss: 0.5 });
        for (const z of [-L + 4.02, -L + 5.03]) bar(k, [s * 1.57, 1.2, z], [s * 1.57, 2.6, z], 0.024, 4);
        k.paint(DARK);
        for (let i = 0; i < 3; i++) k.box(0.3, 0.05, 0.5, { x: s * 1.42, y: 0.5 + i * 0.24, z: -L + 4.5 });
      }
    }
    for (const z of [-5.7, 6.1]) bogie(k, z, lod);
    if (lod > 1) return;
    k.paint(DARK, { gloss: 0.1 });
    k.block(2.5, 0.62, 4.6, { b: 0.1, y: 0.3, z: 0.3 });
    k.box(1.9, 2.5, 0.5, { y: 1.15, z: L + 0.2 });
    k.paint('#cfc6b2', { gloss: 0.1 }).block(1.9, 0.22, 6.5, { b: 0.07, y: 4.0, z: 3.6 });
    if (!lod) {
      k.paint('#33363f');
      for (let i = 0; i < 3; i++) k.cyl(0.62, 0.66, 0.12, { y: 4.2, z: 1.7 + i * 1.9, seg: 14 });
      k.paint(STEEL, { gloss: 0.6 });
      for (const s of [-1, 1]) k.cyl(0.05, 0.12, 0.5, { rx: -Math.PI / 2, x: s * 0.2, y: 4.2, z: -L + 4.6, seg: 7 });
    }
    k.shade((x, y, z, nx, ny, nz, c) => {
      if (y < 1.5) c.lerp(DUST, 0.22 * (1 - smooth(0.6, 1.5, y)));
    });
  };
  return prop([
    [draw(0), 70],
    [draw(1), 260],
    [draw(2), 2600],
  ]);
}
/** A line laid through points [x, y, z] (or Vector3), measured in metres: at(s, out) gives the place at distance s. */
export class RailPath {
  constructor(points, { loop = false } = {}) {
    const P = points.map(p => (p.isVector3 ? p.clone() : new THREE.Vector3(...p))),
      c = new THREE.CatmullRomCurve3(P, loop, 'centripetal'),
      n = Math.max(8, Math.round(c.getLength() / 2)),
      q = c.getSpacedPoints(n);
    this.loop = loop;
    this.n = n;
    this.a = new Float32Array((n + 1) * 3);
    q.forEach((p, i) => p.toArray(this.a, i * 3));
    this.length = c.getLength();
  }
  at(s, out) {
    const L = this.length;
    if (this.loop) s = ((s % L) + L) % L;
    const f = (s / L) * this.n,
      i = clamp(Math.floor(f), 0, this.n - 1),
      t = f - i,
      a = this.a;
    return out.set(lerp(a[i * 3], a[i * 3 + 3], t), lerp(a[i * 3 + 1], a[i * 3 + 4], t), lerp(a[i * 3 + 2], a[i * 3 + 5], t));
  }
  points(step = 8, from = 0, to = this.length) {
    const n = Math.max(1, Math.round((to - from) / step)),
      v = new THREE.Vector3();
    return Array.from({ length: n + 1 }, (_, i) => this.at(from + ((to - from) * i) / n, v).toArray());
  }
}
let LOCO, REAR, COACHES;
/** The whole train on a line. path: points along the top of the rails. s is where its nose is (metres along the line): it moves by itself at `speed`, or set s yourself to race the player.
 *  update(dt, t, cameras) once a frame. nose: Vector3 for sound. length: metres. */
export class Train {
  constructor({ path, coaches = 7, speed = 30, loop = false, s = 0 } = {}) {
    LOCO ||= locomotive();
    REAR ||= locomotive({ tail: true });
    COACHES ||= [1, 2, 3].map(seed => coach({ seed }));
    this.path = path instanceof RailPath ? path : new RailPath(path, { loop });
    this.speed = speed;
    this.s = s;
    this.nose = new THREE.Vector3();
    this.batch = new Batch({ moving: true, name: 'train' });
    this.group = this.batch.group;
    this.lights = new LightPools(coaches * 2 + 6);
    this.group.add(this.lights.mesh);
    this.cars = [];
    let back = 10.7;
    const put = (p, half, flip) => {
      this.cars.push({ it: this.batch.add(p, { ry: 0 }), off: back, half, flip });
    };
    put(LOCO, 5.9, false);
    back += 10.4 + 11.25;
    for (let i = 0; i < coaches; i++) {
      put(COACHES[i % 3], 7.4, i % 2 === 1);
      back += 22.5;
    }
    back += -11.25 + 10.4;
    put(REAR, 5.9, true);
    this.length = back + 10.7;
    this.A = new THREE.Vector3();
    this.B = new THREE.Vector3();
    this.W = new THREE.Color('#ffc06a');
    this.H = new THREE.Color('#ffe9bd');
  }
  update(dt, t, cams) {
    this.s += this.speed * dt;
    const P = this.path,
      L = P.length;
    if (P.loop) this.s = ((this.s % L) + L) % L;
    else if (this.s - this.length > L && this.speed > 0) this.s = 0;
    P.at(clamp(this.s, 0, L), this.nose);
    const lit = G.uNight.value > 0.04,
      l = this.lights.begin();
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i],
        it = c.it,
        m = this.s - c.off;
      it.visible = P.loop || (m > c.half && m < L - c.half);
      if (!it.visible) continue;
      P.at(m + c.half, this.A);
      P.at(m - c.half, this.B);
      const dx = this.A.x - this.B.x,
        dy = this.A.y - this.B.y,
        dz = this.A.z - this.B.z,
        h = Math.hypot(dx, dz);
      it.x = (this.A.x + this.B.x) / 2;
      it.y = (this.A.y + this.B.y) / 2;
      it.z = (this.A.z + this.B.z) / 2;
      const ry = Math.atan2(-dx, -dz),
        rx = Math.atan2(dy, h);
      it.ry = c.flip ? ry + Math.PI : ry;
      it.rx = c.flip ? -rx : rx;
      it.rz = Math.sin(t * 2.1 + i * 1.7) * 0.004;
      if (lit) {
        for (const s of [-1, 1]) l.put(it.x + Math.cos(ry) * s * 3.4, it.y - 0.12, it.z - Math.sin(ry) * s * 3.4, ry, rx, 0, 5.4, 42, this.W, 0.24);
        if (!i) l.put(it.x - Math.sin(ry) * 27, it.y + 0.04, it.z - Math.cos(ry) * 27, ry, rx, 0, 6, 34, this.H, 0.8);
      }
    }
    l.done();
    if (cams) this.batch.update(cams);
  }
  dispose() {
    this.batch.dispose();
    this.lights.dispose();
  }
}
