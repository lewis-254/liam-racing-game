// Helpers for the two big ones, Tembo and Nganya: a livery sheet that suits a tall body, tyres with real tread blocks, windows, cans, and pieces that move on their own.
import * as THREE from 'three';
import { Atlas } from './livery.js';
import { Pile, CarKit, rim } from './toolkit.js';
import { wheelSet } from './wheels.js';

/**
 * The stock sheet stacks every view of a car in one column, which leaves a tall body few pixels upright.
 * This one packs the views side by side and gives each its own scale: the tail, which the player looks at all race, gets the most.
 * low: where the sheet starts above the ground.
 */
export class TallAtlas extends Atlas {
  constructor(d, { low = 0, scale = {} } = {}) {
    super(d);
    const L = this.L,
      W = this.W,
      H = (this.H = d.height - low + 2 * this.m),
      k = (this.k = { right: 1, left: 1, top: 0.5, rear: 1.45, front: 0.8, ...scale });
    this.low = low;
    // sides stacked on the left with the roof under them; tail and nose in a column on the right
    const col = Math.max(k.right, k.left) * L;
    this.TW = col + Math.max(k.rear, k.front) * W;
    this.TH = Math.max((k.right + k.left) * H + k.top * W, (k.rear + k.front) * H);
    this.at = {
      right: [0, 0, L, H],
      left: [0, k.right * H, L, H],
      rear: [col, 0, W, H],
      front: [col, k.rear * H, W, H],
      top: [0, (k.right + k.left) * H, L, W],
    };
  }
  uv(view, x, y, z, o) {
    const [X, Y, , h] = this.at[view],
      k = this.k[view];
    const a = view === 'top' || view === 'left' ? z - this.z0 : view === 'right' ? this.z1 - z : this.W / 2 + (view === 'rear' ? x : -x);
    const b = view === 'top' ? this.W / 2 - x : h - (y - this.low + this.m);
    o[0] = (X + a * k) / this.TW;
    o[1] = 1 - (Y + b * k) / this.TH;
    return o;
  }
  frame(ctx, view, w, h) {
    const [X, Y, vw, vh] = this.at[view],
      k = this.k[view],
      sx = w / this.TW,
      sy = h / this.TH,
      up = vh - this.m + this.low;
    ctx.setTransform(sx * k, 0, 0, sy * k, X * sx, Y * sy);
    ctx.beginPath();
    ctx.rect(0, 0, vw, vh);
    ctx.clip();
    if (view === 'right') {
      ctx.translate(this.z1, up);
      return (z, y) => [-z, -y];
    }
    if (view === 'left') {
      ctx.translate(-this.z0, up);
      return (z, y) => [z, -y];
    }
    if (view === 'top') {
      ctx.translate(-this.z0, this.W / 2);
      ctx.rotate(-Math.PI / 2);
      return (x, z) => [x, z];
    }
    ctx.translate(this.W / 2, up);
    return view === 'rear' ? (x, y) => [x, -y] : (x, y) => [-x, -y];
  }
}

/**
 * One ring of tread blocks round the x axis. x0..x1 across the tyre, r0..r1 from groove to road, len: share of the pitch filled,
 * skew: how far one end leads, in radians, drop: how much lower the x1 end sits, taper: size of a block's top against its foot.
 */
export function lugs(k, { n = 20, x0, x1, r0, r1, len = 0.6, skew = 0, phase = 0, drop = 0, taper = 0.82 }) {
  const { solid: P, st } = k,
    e = k.stack.at(-1).elements,
    step = (Math.PI * 2) / n,
    half = (step * len) / 2;
  const at = (x, r, a) => {
    const y = Math.cos(a) * r,
      z = Math.sin(a) * r;
    return [0, 1, 2].map(i => e[i] * x + e[4 + i] * y + e[8 + i] * z + e[12 + i]);
  };
  const face = (a, b, c, d, ao0, ao1 = ao0) => {
    const u = b.map((v, i) => v - a[i]),
      v = d.map((w, i) => w - a[i]),
      m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      l = Math.hypot(...m) || 1;
    const q = [a, b, c, d].map((p, i) => P.v(...p, m[0] / l, m[1] / l, m[2] / l, 0, 0, st.color, { ...st, ao: i < 2 ? ao0 : ao1 }));
    P.I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  };
  const ring = (r, a, h) => [
    at(x0, r, a - skew / 2 - h),
    at(x1, r - drop, a + skew / 2 - h),
    at(x1, r - drop, a + skew / 2 + h),
    at(x0, r, a - skew / 2 + h),
  ];
  for (let i = 0; i < n; i++) {
    const a = i * step + phase,
      B = ring(r0, a, half),
      T = ring(r1, a, half * taper);
    face(T[0], T[3], T[2], T[1], 1);
    face(B[0], T[0], T[1], B[1], 0.5);
    face(B[2], T[2], T[3], B[3], 0.5);
    face(B[1], T[1], T[2], B[2], 0.6);
    face(B[3], T[3], T[0], B[0], 0.45);
  }
  return k;
}

/**
 * Gives a car's wheels a tread you can see: sinks the smooth tyre by `deep`, then lays blocks(kit, R, w, floor) on it.
 * Works on the shared wheel set, so give the style a `tread` name of its own.
 */
export function treadWheels(k, blocks, { deep = 0.024 } = {}) {
  const set = wheelSet(k.axles, k.detail);
  if (set.tread) return set;
  set.tread = true;
  const g = set.spin,
    p = g.attributes.position,
    f = g.attributes.aFx,
    uv = g.attributes.uv,
    R = set.r;
  for (let i = 0; i < p.count; i++) {
    if (f.getY(i) !== 4) continue;
    const y = p.getY(i),
      z = p.getZ(i),
      r = Math.hypot(y, z),
      t = Math.min(1, Math.max(0, (r - R + 0.075) / 0.05)),
      q = (r - deep * t) / r;
    p.setY(i, y * q);
    p.setZ(i, z * q);
    if (uv.getY(i) > 1.2) uv.setY(i, 0);
  }
  // the inner side of the tyre and rim only ever faces the chassis
  const inner = i => p.getX(i) < -set.w * 0.3 && Math.hypot(p.getY(i), p.getZ(i)) < R * 0.9,
    T = g.index.array,
    seen = [];
  for (let i = 0; i < T.length; i += 3) if (!(inner(T[i]) && inner(T[i + 1]) && inner(T[i + 2]))) seen.push(T[i], T[i + 1], T[i + 2]);
  g.setIndex(seen);
  const kit = new CarKit({ id: 'wheel', detail: k.detail, dims: { length: 1, width: 1, height: 1 } });
  kit.append(g);
  kit.mat('rubber', { color: '#1d1c1d', dirt: 0.8 });
  blocks(kit, R, set.w, R - deep);
  set.spin = kit.solid.geometry();
  return set;
}

/** A spare tyre built light, because a whole wheel costs three thousand triangles. Its axle points along +z; put it in a group to turn it. middle(k, R): what fills the hole. */
export function spareTyre(k, { R = 0.4, w = 0.22, n = 18, seg = 18, middle = null } = {}) {
  const h = w / 2,
    s = k.hi ? seg : 10,
    inR = R * 0.6;
  k.mat('rubber', { color: '#1a191b', dirt: 0.5 }).lathe(
    [
      [inR, -h * 0.8],
      [R * 0.74, -h],
      [R * 0.92, -h * 0.9],
      [R * 0.955, -h * 0.6],
      [R * 0.955, h * 0.6],
      [R * 0.92, h * 0.9],
      [R * 0.74, h],
      [inR, h * 0.8],
    ],
    { seg: s, rx: Math.PI / 2 },
  );
  if (k.hi)
    k.group({ ry: -Math.PI / 2 }, () => {
      for (const q of [-1, 1])
        lugs(k, {
          n,
          x0: q > 0 ? h * 0.16 : -h * 1.0,
          x1: q > 0 ? h * 1.0 : -h * 0.16,
          r0: R * 0.94,
          r1: R,
          len: 0.58,
          skew: q * 0.1,
          phase: (q * Math.PI) / n / 2,
        });
    });
  middle?.(k, R);
  return k;
}

/** Cut one window out of a skin: a rubber edge, and the pane set a little deeper. Returns the skin that is left. */
export function pane(k, skin, f, { size = 0.14, deep = 0.012, seal = 'gloss', edge = 0.016 } = {}) {
  const c = skin.cut(f, k.hi ? size : size * 2);
  if (k.hi)
    for (const l of c.loops)
      k.mat(seal, { ao: 0.8 }).skin(
        rim(l, [
          [-edge, -0.004],
          [0.002, -0.004],
          [0.002, deep],
        ]),
      );
  k.mat('glass').skin(c.in.offset(-deep * 0.8));
  return c.out;
}

/** A jerrycan or water can standing on its foot, broad face toward +z, with a pressed panel, three handles and a cap. */
export function can(k, { w = 0.34, h = 0.44, d = 0.15, finish = 'paint', o = {}, ...at } = {}) {
  k.group(at, () => {
    k.mat(finish, { rough: 0.5, coat: 0.5, dirt: 0.5, ...o }).box(w, h, d, { bevel: k.hi ? 0.028 : 0 });
    if (!k.hi) return;
    k.box(w * 0.7, h * 0.6, 0.012, { y: h * 0.16, z: d / 2 + 0.004, bevel: 0.005 });
    for (const x of [-0.045, 0, 0.045]) k.box(0.014, 0.034, d * 0.7, { x: x - w * 0.08, y: h, bevel: 0.004 });
    k.mat('black').cyl(0.026, 0.03, 0.034, { x: w * 0.32, y: h, seg: 9 });
  });
  return k;
}

/**
 * Lay the body paint with straight, clean borders between the views. The flanks (|z| < reach, beyond x) keep the side artwork even where an arch turns toward
 * the nose or the tail; past them everything below `nose` takes the front view and everything below `tail` the rear one.
 */
export function flanks(k, skin, { x = 0.8, reach = 2, nose = 1, tail = 1 } = {}) {
  const side = skin.cut((px, y, z) => Math.max(Math.abs(z) - reach, x - px)),
    back = side.out.cut((px, y, z) => Math.max(reach - z, y - tail)),
    front = back.out.cut((px, y, z) => Math.max(reach + z, y - nose));
  k.mat('paint').skin(side.in, { view: 'side' }).skin(back.in, { view: 'rear' }).skin(front.in, { view: 'front' }).skin(front.out);
}

/** Draw into a pile of its own and get the geometry back, for a piece that moves or lights up by itself. */
export function apart(k, fn) {
  const keep = k.solid;
  k.solid = new Pile();
  fn(k);
  const g = k.solid.geometry();
  k.solid = keep;
  return g;
}

/** A piece that moves by itself, in the car's own paint. One draw call each. place(mesh, state, time, car): called on every set(), time in seconds and never negative. */
export function moving(k, geometry, place) {
  const own = Symbol('moving');
  return k.onSet((car, state) => {
    let m = car[own];
    if (!m) {
      m = car[own] = new THREE.Mesh(geometry, car.solidMat);
      m.castShadow = m.receiveShadow = true;
      car.body.add(m);
      (car.movers ||= []).push(m);
    }
    if (m.material !== car.solid.material) m.material = car.solid.material; // follow the car when it turns into a ghost
    m.layers.mask = car.isLight ? 0 : car.solid.layers.mask;
    place(m, state, Math.max(0, state.time || 0), car);
  });
}
