// CAR TOOLKIT. A car is one file that exports dims and build(k). Metres, Y up, nose at -Z, right side +X, origin on the ground midway between the axles.
//
// How to build one, in the order that works:
//  1. PROPORTIONS. k.dims = { ...dims } comes first: it also lays out the livery sheet, and artwork outside that length, width or height is cut off. Then k.wheels(): tyre size,
//     track, wheelbase. Look at ?sheet=ortho&debug=clay before you add anything else.
//  2. SURFACE. A Net is a cage: named lines from the sill up to the centre line, one row per station from nose to tail. Give the right half only. The skin
//     hangs smoothly inside the cage (it only touches points on creases), so few points give clean reflections. Check them with ?debug=zebra.
//  3. HOLES. arches() opens the wheel wells, recess() sinks grilles and lamp slots, skin.cut(shape) takes out windows. Shapes: circle, rect, oval, poly, seen
//     fromSide(z, y), fromTop(x, z) or fromFront(x, y). cut() returns { out, in, loops }: put glass in `in`, give the edge thickness with rim(loop, profile).
//  4. PARTS. roundLamp, stripLamp, mirrors, pipe, plate, louvres, diffuser, wing, lampPod, wiper, mudflap, spare, cabin, driver, egg (parts.js), and every
//     primitive of world/kit.js (box, cyl, ball, tube, lathe, slab, torus, group). k.pair(fn) does a thing on both sides. sweep() pulls a trim along body.along('sill'), taper lets its ends melt away.
//  5. PAINT. k.livery(d => ...) draws in metres on the finished car: d.side, d.top, d.rear, d.front. Each panel takes the view its normal faces, so carry a band
//     on over the nose by painting it in both views. gap() draws shut lines that stay sharp close up; strand() and blob() draw smooth shapes.
//
//   export const dims = { length: 3.6, width: 1.7, height: 1.2, wheelbase: 2.2, track: 1.44 };
//   export function build(k) {
//     k.dims = { ...dims }; k.wheels({ style: { rim: 'mesh', color: '#d8d2c4' }, front: { r: .32, w: .2, x: .72, z: -1.1 }, rear: { r: .32, w: .24, x: .72, z: 1.1 } });
//     const body = new Net({ lines: ['sill', 'waist', 'shoulder', 'deck', 'centre'], wrap: 'both', crease: { shoulder: .7 }, rows: [      // both: closed at nose and tail
//       [-1.80, [0, .24], [0, .32], [0, .42], [0, .44], [0, .45]],                         // a closed end has x = 0 on every line
//       [-1.72, [.50, .22], [.55, .32], [.52, .44], [.35, .47], [0, .48]],                 // [z, sill, waist, shoulder, deck, centre], each [x, y] or [x, y, dz]
//       [-1.10, [.78, .20], [.84, .36], [.84, .81], [.62, .84], [0, .69]],                 // keep the shoulder well above the tyre, or the arch cuts through it
//       [ 0.00, [.76, .20], [.81, .36], [.82, .62], [.66, .69], [0, .72]],
//       [ 1.10, [.78, .20], [.85, .36], [.85, .83], [.64, .87], [0, .79]],
//       [ 1.70, [.60, .30], [.70, .42], [.66, .66], [.45, .72], [0, .74]],
//       [ 1.80, [0, .34], [0, .44], [0, .62], [0, .68], [0, .70]] ] });
//     let skin = arches(k, body.skin({ size: k.hi ? .14 : .4, turn: k.hi ? .26 : .5 }), { min: .5 });                  // always give 'low' a coarser size
//     const hole = skin.cut(fromTop(rect(0, .12, 1.16, .86, .16)), .06); k.mat('paint').skin(hole.out); for (const l of hole.loops) k.mat('black').skin(rim(l, [[0, 0], [.02, -.015], [.03, .05]]));
//     const t = skin.rear(.42, .56), h = skin.front(.40, .38); k.pair(() => { roundLamp(k, { at: t, r: .07 }); roundLamp(k, { at: h, r: .06, kind: 'head' }); });          // set on the panel, whatever its curve
//     for (const s of [-1, 1]) k.lampAt('tail', s * .42, .56, t[2]).lampAt('head', s * .40, .38, h[2]);                 // where the game puts glows and beams
//     wing(k, { y: 1.02, z: 1.62, w: 1.4, stays: [.4], stayY: .70 }); plate(k, { y: .45, z: 1.80 }); pipe(k, { x: .2, y: .32, z: 1.78 });
//     cabin(k, { back: .5, half: .56, belt: .68, dashZ: -.34, dashW: 1.0, seatX: .28 }); driver(k, { x: .28, y: .56, z: .14, wheel: [.28, .66, -.20] }); egg(k, { x: -.28, y: .72, z: .14 });
//     const band = (a, b) => [[-.2, a], [.2, a], [.2, b], [-.2, b]];                     // one stripe, painted in all three views it crosses
//     k.livery(d => { d.side(b => b.circle(0, .44, .14, '#FFFDF6').text(d.number, 0, .44, .16, '#17153B').gap([[-.5, .22], [-.5, .66]])); d.top(b => b.poly(band(-1.9, 1.9), d.second)); d.front(b => b.poly(band(0, 1), d.second)); d.rear(b => plateArt(b.poly(band(0, .9), d.second), d, { y: .45 })); });
//   }
//
// Traps: cut two windows one after the other, never with one f that jumps between them, or the pillar in between is eaten. A front cut also reaches the tail: fromFront(shape, z)
//   stops it at z. On a tail panel give recess() { view: 'side' } so deck stripes do not land on its lips. Thin stalks and wires: k.mat('black', { shade: false }).
//   On a tail, put lamps in a dark recess, not on the paint: they read twice as well from the chase camera.
//   The body is a thin shell that cannot be seen from inside. Look past every edge (?sheet=low,wheel,cabin,deck) and close what shows daylight with a dark panel.
// Finishes: k.mat('paint' | 'second' | 'black' | 'gloss' | 'carbon' | 'mesh' | 'chrome' | 'steel' | 'gold' | 'rubber' | 'glass' ...), see MATS. A lamp: channel makes anything glow: LAMP.head, tail, brake, hazard, boost, led, on.
//   'paint' takes the livery; with a lamp channel its artwork itself glows (LED signs). A second colour that should follow the player's choice is 'second' or d.second, never a hex.
// Wheels are a must: without k.wheels() the game shows the stand-in. Name every exhaust (pipe() does it, or k.exhaust(x, y, z)) and lampAt() too: boost flames, light trails and beams start there.
// Moving parts: k.link({ axle, at, hub, r, coil }) draws suspension that works. k.openWheels() for cars without arches. k.underglow(colour). k.option('pod', fn) for optional pieces.
// Budgets: high 45,000 triangles and 12 draw calls, low 9,000 and 5. Check both: /dev/car.html?id=yours&sheet=form, &detail=low, &wire=1, then window.__info().
// The player sees this car from behind and slightly above all game long. Make that the best view: ?sheet=chase, ?sheet=rear.
import * as THREE from 'three';
import { Kit } from '../../world/kit.js';
import { quality } from '../../core/quality.js';
import { clamp, lerp, sat, smooth, damp } from '../../core/math.js';
import {
  Net,
  Skin,
  rim,
  sweep,
  sheet,
  fill,
  inset,
  circle,
  oval,
  rect,
  poly,
  grow,
  both,
  any,
  without,
  fillet,
  fromSide,
  fromTop,
  fromFront,
} from './skin.js';
import { KIND, LAMP, DEBUG, carUniforms, bodyMaterial, glassMaterial, eggMaterial, blurMaterial, shadowMaterial } from './paint.js';
import { Atlas, Livery, loadFonts, FONTS, light } from './livery.js';
import { wheelSet } from './wheels.js';
export * from './parts.js';
export { RIMS } from './wheels.js';
export {
  Net,
  Skin,
  rim,
  sheet,
  fill,
  inset,
  circle,
  oval,
  rect,
  poly,
  grow,
  both,
  any,
  without,
  fillet,
  fromSide,
  fromTop,
  fromFront,
  KIND,
  LAMP,
  DEBUG,
  FONTS,
  light,
  clamp,
  lerp,
  sat,
  smooth,
};

/** Named finishes. rough and metal as usual; coat: clear lacquer 0..1; kind: see paint.js. Override any field: k.mat('black', { rough: .3 }). */
export const MATS = {
  plain: { color: '#888888', rough: 0.7, metal: 0, coat: 0 },
  paint: { color: '#ffffff', rough: 0.42, metal: 0, coat: 1, kind: KIND.paint },
  second: { color: '#ffffff', rough: 0.42, metal: 0, coat: 1, kind: KIND.second },
  black: { color: '#18181c', rough: 0.58, metal: 0, coat: 0.12 },
  gloss: { color: '#08080b', rough: 0.35, metal: 0, coat: 1 },
  rubber: { color: '#141416', rough: 0.92, metal: 0, coat: 0 },
  dark: { color: '#0c0b0e', rough: 0.95, metal: 0, coat: 0 },
  cloth: { color: '#26242c', rough: 0.95, metal: 0, coat: 0, inside: 1 },
  cabin: { color: '#1b1a20', rough: 0.85, metal: 0, coat: 0, inside: 1 },
  belt: { color: '#b3261c', rough: 0.8, metal: 0, coat: 0, inside: 1 },
  carbon: { color: '#26262b', rough: 0.42, metal: 0.1, coat: 0.9, kind: KIND.carbon },
  mesh: { color: '#3a3a40', rough: 0.5, metal: 0.4, coat: 0.3, kind: KIND.mesh },
  chrome: { color: '#e6e8ec', rough: 0.1, metal: 1, coat: 0.55 },
  steel: { color: '#8d9198', rough: 0.42, metal: 1, coat: 0 },
  alloy: { color: '#c3c6cb', rough: 0.3, metal: 1, coat: 0.25 },
  gold: { color: '#C8923A', rough: 0.34, metal: 1, coat: 0.3 },
  iron: { color: '#4a4744', rough: 0.6, metal: 1, coat: 0 },
  white: { color: '#f2efe6', rough: 0.45, metal: 0, coat: 0.6 },
  glass: { color: '#0b0d12', rough: 0.1, metal: 0, coat: 1, glass: true },
  lensRed: { color: '#5c0606', rough: 0.2, metal: 0, coat: 1, kind: KIND.lens, lamp: LAMP.tail },
  lensClear: { color: '#cfd6dd', rough: 0.14, metal: 0.35, coat: 1, kind: KIND.lens, lamp: LAMP.head },
  lensAmber: { color: '#a24a06', rough: 0.2, metal: 0, coat: 1, kind: KIND.lens, lamp: LAMP.hazard },
};

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _v = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _n3 = new THREE.Matrix3(),
  _uv = [0, 0],
  _col = new THREE.Color();
const place = (o = {}) =>
  _m
    .compose(
      _p.set(o.x || 0, o.y || 0, o.z || 0),
      _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')),
      Array.isArray(o.s) ? _s.set(...o.s) : _s.setScalar(o.s ?? 1),
    )
    .clone();

/** A growing pile of vertices with every attribute the car shader reads. */
export class Pile {
  constructor() {
    this.P = [];
    this.N = [];
    this.U = [];
    this.C = [];
    this.M = [];
    this.F = [];
    this.I = [];
    this.thin = [];
  }
  get count() {
    return this.P.length / 3;
  }
  v(x, y, z, nx, ny, nz, u, w, c, st) {
    this.P.push(x, y, z);
    this.N.push(nx, ny, nz);
    this.U.push(u, w);
    this.C.push(c.r, c.g, c.b);
    this.M.push(st.rough ?? 0.5, st.metal || 0, st.coat || 0, st.ao ?? 1);
    this.F.push(st.lamp || 0, st.kind || 0, st.inside || 0, st.dirt ?? -1);
    return this.P.length / 3 - 1;
  }
  geometry() {
    const g = new THREE.BufferGeometry(),
      n = this.count,
      b = (a, k = 255) => {
        const o = new Uint8Array(a.length);
        for (let i = 0; i < a.length; i++) o[i] = clamp(Math.round(a[i] * k), 0, 255);
        return o;
      };
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aMat', new THREE.BufferAttribute(b(this.M), 4, true));
    const f = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      f[i * 4] = this.F[i * 4];
      f[i * 4 + 1] = this.F[i * 4 + 1];
      f[i * 4 + 2] = clamp(this.F[i * 4 + 2] * 255, 0, 255);
      f[i * 4 + 3] = clamp(Math.max(0, this.F[i * 4 + 3]) * 255, 0, 255);
    }
    g.setAttribute('aFx', new THREE.BufferAttribute(f, 4, false));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** The kit a car file builds with. Everything from world/kit.js works here too (box, cyl, ball, lathe, torus, tube, slab, quad, group); mat() picks a finish. */
export class CarKit extends Kit {
  constructor({ id, detail = 'high', dims, opts = {} }) {
    super();
    this.id = id;
    this.hi = detail !== 'low';
    this.detail = detail;
    this.opts = opts;
    this.solid = new Pile();
    this.clear = new Pile();
    this.dims = dims;
    this.exhausts = [];
    this.lamps = { head: [], tail: [] };
    this.axles = null;
    this.extras = [];
    this.hooks = [];
    this.options = {};
    this.links = [];
    this.under = null;
    this.paintFn = null;
    this.eggAt = null;
    this.mat('black');
  }
  /** The car's size in metres. It also lays out the livery sheet, so set it before drawing anything. */
  get dims() {
    return this._dims;
  }
  set dims(d) {
    if (this.solid.count) console.warn(`${this.id}: set k.dims before drawing, or paint already laid lands in the wrong place`);
    this._dims = { wheelbase: 2.5, track: 1.6, ...d };
    this.atlas = new Atlas(this._dims);
  }
  /** Choose a finish by name, with overrides { color, rough, metal, coat, lamp, inside, ao, dirt, view }. view forces one livery view. shade: false keeps a thin piece (a stalk, a wire) out of the baked shade, where it would smudge the panel it stands on. */
  mat(name, o = {}) {
    const b = MATS[name] || MATS.black;
    let st = { ...b, ...o };
    if (st.glass && !this.hi) st = { ...MATS.gloss, color: '#0d1016', ...o };
    this.st = { ...st, color: new THREE.Color(st.color), base: name };
    return this;
  }
  paint(name, o) {
    return this.mat(MATS[name] ? name : 'paint', MATS[name] ? o : { ...o });
  }
  get pile() {
    return this.st.glass ? this.clear : this.solid;
  }
  geo(g, o = {}) {
    if (o.x || o.y || o.z || o.rx || o.ry || o.rz || o.s !== undefined) g.applyMatrix4(place(o));
    if (o.warp) {
      const a = g.attributes.position;
      for (let i = 0; i < a.count; i++) {
        _v.fromBufferAttribute(a, i);
        o.warp(_v);
        a.setXYZ(i, _v.x, _v.y, _v.z);
      }
      g.computeVertexNormals();
    }
    if (this.st.flat || o.flat) {
      if (g.index) g = g.toNonIndexed();
      g.computeVertexNormals();
    }
    const sk = new Skin(),
      a = g.attributes.position,
      b = g.attributes.normal,
      t = o.lens ? null : g.attributes.uv;
    for (let i = 0; i < a.count; i++) {
      let u = t ? t.getX(i) : 0,
        w = t ? t.getY(i) : 0;
      if (o.lens) {
        u = a.getX(i) / o.lens;
        w = a.getY(i) / o.lens;
      }
      sk.vert(a.getX(i), a.getY(i), a.getZ(i), b.getX(i), b.getY(i), b.getZ(i), u, w);
    }
    if (g.index) sk.T = Array.from(g.index.array);
    else {
      const map = new Map(),
        X = sk.X;
      for (let i = 0; i < a.count; i++) {
        const k = `${(X[i * 8] * 1e4) | 0},${(X[i * 8 + 1] * 1e4) | 0},${(X[i * 8 + 2] * 1e4) | 0},${(X[i * 8 + 3] * 50) | 0},${(X[i * 8 + 4] * 50) | 0},${(X[i * 8 + 5] * 50) | 0},${(X[i * 8 + 6] * 500) | 0},${(X[i * 8 + 7] * 500) | 0}`;
        let e = map.get(k);
        if (e === undefined) map.set(k, (e = i));
        sk.T.push(e);
      }
    }
    g.dispose();
    return this.put(sk.T.length ? sk.pick(sk.T) : sk, false);
  }
  /** Lay a Skin in the current finish. mirror: also on the other side of the car. view: force one livery view. */
  skin(sk, { mirror = true, view } = {}) {
    view ??= undefined;
    this.put(sk, false, view);
    if (mirror) this.put(sk, true, view);
    return this;
  }
  put(sk, mirror, view = this.st.view || null) {
    const st = this.st,
      pile = this.pile,
      M = this.stack[this.stack.length - 1],
      flip = M.determinant() < 0 !== mirror,
      X = sk.X,
      n = X.length / 8,
      W = new Float64Array(n * 6);
    _n3.getNormalMatrix(M);
    for (let i = 0; i < n; i++) {
      const o = i * 8;
      _v.set(mirror ? -X[o] : X[o], X[o + 1], X[o + 2]).applyMatrix4(M);
      _n.set(mirror ? -X[o + 3] : X[o + 3], X[o + 4], X[o + 5])
        .applyMatrix3(_n3)
        .normalize();
      W.set([_v.x, _v.y, _v.z, _n.x, _n.y, _n.z], i * 6);
    }
    const map = new Map(),
      art = st.kind === KIND.paint,
      metres = st.kind === KIND.carbon || st.kind === KIND.mesh,
      at = (i, vw) => {
        const key = i * 8 + (vw ? VIEWS[vw] : 0);
        let j = map.get(key);
        if (j !== undefined) return j;
        const o = i * 6;
        let u = X[i * 8 + 6],
          w = X[i * 8 + 7];
        if (vw) {
          if (metres) {
            [u, w] = vw === 'top' ? [W[o], W[o + 2]] : vw === 'rear' || vw === 'front' ? [W[o], W[o + 1]] : [W[o + 2], W[o + 1]];
          } else {
            this.atlas.uv(vw, W[o], W[o + 1], W[o + 2], _uv);
            u = _uv[0];
            w = _uv[1];
          }
        }
        j = pile.v(W[o], W[o + 1], W[o + 2], W[o + 3], W[o + 4], W[o + 5], u, w, st.color, st);
        map.set(key, j);
        return j;
      };
    if (st.shade === false) pile.thin.push([pile.I.length, pile.I.length + sk.T.length]);
    for (let i = 0; i < sk.T.length; i += 3) {
      const a = sk.T[i],
        b = sk.T[i + (flip ? 2 : 1)],
        c = sk.T[i + (flip ? 1 : 2)];
      let vw = null;
      if (art || metres) {
        if (view) vw = view === 'side' ? (W[a * 6] + W[b * 6] + W[c * 6] > 0 ? 'right' : 'left') : view;
        else {
          const m = k => W[a * 6 + k] + W[b * 6 + k] + W[c * 6 + k];
          _n.set(m(3), m(4), m(5)).normalize();
          vw = this.atlas.view(_n.x, _n.y, _n.z);
        }
      }
      pile.I.push(at(a, vw), at(b, vw), at(c, vw));
    }
    return this;
  }
  /** Do the same on both sides of the car. fn(side) with side 1 on the right, -1 on the left. */
  pair(fn) {
    fn(1);
    this.group({ s: [-1, 1, 1] }, () => fn(-1));
    return this;
  }
  /** Wheels: { style, front: { r, w, x, z }, rear: {...} }. See wheels.js for styles. */
  wheels(o) {
    this.axles = o;
    return this;
  }
  /** Paint the livery: fn(d) with d.side(b => ...), d.top, d.rear, d.front and d.main, d.second, d.number, d.plate. */
  livery(fn) {
    this.paintFn = fn;
    return this;
  }
  /** An optional piece (lamp pod, roof rack). Costs one draw call when shown: createCar(id, { pod: true }) or car.show('pod', true). */
  option(name, fn) {
    const keep = this.solid;
    this.solid = new Pile();
    fn(this);
    this.options[name] = this.solid;
    this.solid = keep;
    return this;
  }
  /** A rod or spring from the body to a wheel, on both sides, that moves as the suspension works: at is a point on the body, hub a point next to the wheel's centre [in (-x) / up / back].
   *  { axle: 'front'|'rear', at: [x, y, z], hub: [x, y, z], r, coil: true for a spring, color } All of a car's links cost one or two draw calls. */
  link(o) {
    this.links.push({ axle: 'front', hub: [0, 0, 0], r: 0.018, color: '#b9b4a8', ...o });
    return this;
  }
  /** Coloured light on the ground under the car, brighter as the lights come on. */
  underglow(color, amount = 1) {
    this.under = new THREE.Color(color).multiplyScalar(amount);
    return this;
  }
  /** Add a finished geometry (one with the car attributes, such as a wheel from wheelSet) in place: { x, y, z, rx, ry, rz, s }. */
  append(g, o = {}) {
    const P = this.solid,
      M = new THREE.Matrix4().multiplyMatrices(this.stack[this.stack.length - 1], place(o)),
      a = g.attributes,
      n0 = P.count;
    _n3.getNormalMatrix(M);
    for (let i = 0; i < a.position.count; i++) {
      _v.fromBufferAttribute(a.position, i).applyMatrix4(M);
      _n.fromBufferAttribute(a.normal, i).applyMatrix3(_n3).normalize();
      P.P.push(_v.x, _v.y, _v.z);
      P.N.push(_n.x, _n.y, _n.z);
      P.U.push(a.uv.getX(i), a.uv.getY(i));
      P.C.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i));
      P.M.push(a.aMat.getX(i), a.aMat.getY(i), a.aMat.getZ(i), a.aMat.getW(i));
      P.F.push(a.aFx.getX(i), a.aFx.getY(i), a.aFx.getZ(i) / 255, a.aFx.getW(i) / 255);
    }
    for (const i of g.index.array) P.I.push(i + n0);
    return this;
  }
  exhaust(x, y, z) {
    this.exhausts.push(new THREE.Vector3(x, y, z));
    return this;
  }
  lampAt(kind, x, y, z) {
    this.lamps[kind].push(new THREE.Vector3(x, y, z));
    return this;
  }
  /** Anything that needs its own object or animation. fn(model, state) runs on every set(). */
  extra(obj) {
    this.extras.push(obj);
    return this;
  }
  onSet(fn) {
    this.hooks.push(fn);
    return this;
  }
  /** For cars without wheel arches: keeps the tops of the tyres in the light. */
  openWheels() {
    this.open = true;
    return this;
  }
  get triangles() {
    return (this.solid.I.length + this.clear.I.length) / 3;
  }
  /** Note the triangle count under a name; window.__carStats shows where a budget goes. */
  tally(name) {
    const t = this.triangles,
      now = performance.now();
    (this.stats ||= {})[name] = [t - (this._t || 0), Math.round(now - (this._ms ||= now))];
    this._t = t;
    this._ms = now;
    return this;
  }
}
const VIEWS = { right: 1, left: 2, top: 3, rear: 4, front: 5 };

// ── Baked shade ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Fill a coarse grid with the car, then look around from every vertex and see how much is in the way.
function bakeShade(pile, axles, dims, { dirs = 13, cell = 0.055 } = {}) {
  const hw = dims.width / 2 + 0.3,
    z0 = (dims.z0 ?? -dims.length / 2) - 0.3,
    L = dims.length + 0.6,
    H = dims.height + 0.4,
    nx = Math.ceil((hw * 2) / cell),
    ny = Math.ceil(H / cell),
    nz = Math.ceil(L / cell),
    occ = new Float32Array(nx * ny * nz),
    P = pile.P,
    N = pile.N,
    I = pile.I;
  const put = (x, y, z, a = 1) => {
    const i = ((x + hw) / cell) | 0,
      j = (y / cell) | 0,
      k = ((z - z0) / cell) | 0;
    if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) {
      const q = i + nx * (j + ny * k);
      if (occ[q] < a) occ[q] = a;
    }
  };
  for (let t = 0, w = 0; t < I.length; t += 3) {
    while (w < pile.thin.length && t >= pile.thin[w][1]) w++;
    if (w < pile.thin.length && t >= pile.thin[w][0]) continue;
    const a = I[t] * 3,
      b = I[t + 1] * 3,
      c = I[t + 2] * 3,
      ux = P[b] - P[a],
      uy = P[b + 1] - P[a + 1],
      uz = P[b + 2] - P[a + 2],
      vx = P[c] - P[a],
      vy = P[c + 1] - P[a + 1],
      vz = P[c + 2] - P[a + 2],
      n = Math.max(1, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz)) / (cell * 0.7)));
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        const u = i / n,
          v = j / n;
        put(P[a] + ux * u + vx * v, P[a + 1] + uy * u + vy * v, P[a + 2] + uz * u + vz * v);
      }
  }
  if (axles)
    for (const w of [axles.front, axles.rear])
      for (const s of [-1, 1])
        for (let x = -w.w / 2; x <= w.w / 2; x += cell * 0.8)
          for (let r = cell; r <= w.r; r += cell * 0.8)
            for (let a = 0; a < 6.28; a += (cell * 0.8) / r) put(s * (w.x + x), w.r + Math.sin(a) * r, w.z + Math.cos(a) * r);
  // two coarser copies for looking further away
  const half = (g, X, Y, Z) => {
    const x = (X + 1) >> 1,
      y = (Y + 1) >> 1,
      z = (Z + 1) >> 1,
      o = new Float32Array(x * y * z);
    for (let k = 0; k < Z; k++)
      for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) o[(i >> 1) + x * ((j >> 1) + y * (k >> 1))] += g[i + X * (j + Y * k)] * 0.25;
    for (let i = 0; i < o.length; i++) if (o[i] > 1) o[i] = 1;
    return [o, x, y, z];
  };
  const G0 = [occ, nx, ny, nz],
    G1 = half(...G0),
    G2 = half(...G1),
    at = ([g, X, Y, Z], c, x, y, z) => {
      x = (x + hw) / c - 0.5;
      y = y / c - 0.5;
      z = (z - z0) / c - 0.5;
      const i = Math.floor(x),
        j = Math.floor(y),
        k = Math.floor(z);
      if (i < 0 || j < 0 || k < 0 || i >= X - 1 || j >= Y - 1 || k >= Z - 1) return 0;
      x -= i;
      y -= j;
      z -= k;
      const q = i + X * (j + Y * k),
        r = q + X * Y;
      return (
        ((g[q] * (1 - x) + g[q + 1] * x) * (1 - y) + (g[q + X] * (1 - x) + g[q + X + 1] * x) * y) * (1 - z) +
        ((g[r] * (1 - x) + g[r + 1] * x) * (1 - y) + (g[r + X] * (1 - x) + g[r + X + 1] * x) * y) * z
      );
    };
  const D = [];
  for (let i = 0; i < dirs; i++) {
    const u = (i + 0.5) / dirs,
      r = Math.sqrt(u),
      a = i * 2.399963;
    D.push([Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]);
  }
  const A = new Float32Array(pile.count),
    steps = [
      [G0, cell, 0.03],
      [G0, cell, 0.085],
      [G1, cell * 2, 0.16],
      [G1, cell * 2, 0.27],
      [G2, cell * 4, 0.44],
      [G2, cell * 4, 0.7],
    ],
    out = pile.M,
    memo = new Map();
  for (let i = 0; i < pile.count; i++) {
    const x = P[i * 3],
      y = P[i * 3 + 1],
      z = P[i * 3 + 2],
      nX = N[i * 3],
      nY = N[i * 3 + 1],
      nZ = N[i * 3 + 2],
      key = `${(Math.abs(x) * 200) | 0},${(y * 200) | 0},${(z * 200) | 0},${(Math.abs(nX) * 6) | 0},${(nY * 6) | 0},${(nZ * 6) | 0}`;
    let a = memo.get(key);
    if (a === undefined) {
      const s = nZ >= 0 ? 1 : -1,
        p = -1 / (s + nZ),
        q = nX * nY * p,
        t1 = [1 + s * nX * nX * p, s * q, -s * nX],
        t2 = [q, s + nY * nY * p, -nY];
      const ox = x + nX * cell * 1.5,
        oy = y + nY * cell * 1.5,
        oz = z + nZ * cell * 1.5;
      a = 0;
      for (const d of D) {
        const dx = t1[0] * d[0] + t2[0] * d[1] + nX * d[2],
          dy = t1[1] * d[0] + t2[1] * d[1] + nY * d[2],
          dz = t1[2] * d[0] + t2[2] * d[1] + nZ * d[2];
        let T = 1;
        for (const [g, c, t] of steps) {
          const py = oy + dy * t;
          if (py < 0) break;
          T *= 1 - 0.92 * at(g, c, ox + dx * t, py, oz + dz * t);
          if (T < 0.03) break;
        }
        if (dy < -0.02) {
          const t = oy / -dy,
            gx = Math.abs(ox + dx * t) - dims.width * 0.5,
            gz = Math.abs(oz + dz * t - (z0 + L / 2)) - dims.length * 0.5;
          T *= lerp(0.16, 0.74, smooth(-0.35, 0.5, Math.max(gx, gz)));
        }
        a += T;
      }
      a /= dirs;
      memo.set(key, a);
    }
    A[i] = a;
  }
  // a corner of a panel that is tucked under the next one sees nothing at all, and would smear black over the part that shows: give it the light of its neighbours
  const S = new Float32Array(A.length),
    C = new Uint16Array(A.length);
  for (let t = 0; t < I.length; t += 3)
    for (let q = 0; q < 3; q++) {
      const i = I[t + q],
        kind = pile.F[i * 4 + 1];
      if (A[i] > 0.24 || (kind !== KIND.paint && kind !== KIND.second)) continue;
      for (let r = 1; r < 3; r++) {
        const o = A[I[t + ((q + r) % 3)]];
        if (o > 0.24) {
          S[i] += o;
          C[i]++;
        }
      }
    }
  for (let i = 0; i < A.length; i++) {
    const l = C[i] ? S[i] / C[i] : 0;
    out[i * 4 + 3] *= clamp(0.06 + (l > 0.42 ? l * 0.86 : A[i]) * 1.06, 0, 1);
  }
}
// Where dust and mud settle: low down, behind each wheel and all over the tail.
function bakeDirt(pile, axles, dims) {
  const P = pile.P,
    N = pile.N,
    F = pile.F,
    z1 = dims.z1 ?? dims.length / 2;
  for (let i = 0; i < pile.count; i++) {
    if (F[i * 4 + 3] >= 0) continue;
    const y = P[i * 3 + 1],
      z = P[i * 3 + 2],
      ny = N[i * 3 + 1],
      nz = N[i * 3 + 2];
    let w = smooth(0.95, 0.12, y) * 0.72;
    if (axles)
      for (const a of [axles.front, axles.rear]) {
        const dz = z - a.z;
        w += 0.5 * Math.exp(-(((dz - 0.5) / 0.42) ** 2) - ((y - 0.38) / 0.26) ** 2) + 0.25 * Math.exp(-((dz / 0.5) ** 2) - ((y - 0.5) / 0.3) ** 2);
      }
    w += smooth(z1 - 0.7, z1, z) * (0.22 + 0.3 * sat(nz));
    w *= ny > 0.5 ? 0.55 : 1;
    F[i * 4 + 3] = clamp(w, 0, 1);
  }
}

// ── The finished car ────────────────────────────────────────────────────────────────────────────────────────────────

const built = new Map(),
  ZERO = {};
/** Geometry is made once per car and detail level, then shared by every copy. */
export function construct(id, build, detail, dims) {
  const key = id + '|' + detail;
  let b = built.get(key);
  if (b) return b;
  const k = new CarKit({ id, detail, dims: dims || { length: 4.3, width: 1.9, height: 1.2 } });
  const T0 = performance.now();
  k.tally('start');
  build(k);
  if (!k.axles) throw new Error(`${id} has no wheels: build() must call k.wheels({ front, rear })`);
  const T1 = performance.now();
  const d = k.dims,
    options = {},
    tail = d.z1 ?? d.length / 2,
    nose = d.z0 ?? -d.length / 2;
  // the game hangs flames, glows and beams on these, so a car that names none still gets some
  if (!k.exhausts.length) k.exhaust(0, 0.32, tail);
  for (const [kind, z] of [
    ['tail', tail],
    ['head', nose],
  ])
    if (!k.lamps[kind].length) for (const s of [-1, 1]) k.lampAt(kind, s * d.width * 0.34, d.height * 0.45, z);
  bakeShade(k.solid, k.axles, d, detail === 'low' ? { dirs: 9, cell: 0.08 } : {});
  bakeDirt(k.solid, k.axles, d);
  for (const n in k.options) {
    const p = k.options[n];
    bakeDirt(p, null, d);
    options[n] = p.geometry();
  }
  if (k.clear.count) bakeDirt(k.clear, null, d);
  b = {
    id,
    detail,
    dims: d,
    atlas: k.atlas,
    paintFn: k.paintFn,
    solid: k.solid.geometry(),
    clear: k.clear.count ? k.clear.geometry() : null,
    wheels: k.axles ? wheelSet(k.axles, detail) : null,
    axles: k.axles,
    exhausts: k.exhausts,
    lamps: k.lamps,
    eggAt: k.eggAt,
    extras: k.extras,
    options,
    hooks: k.hooks,
    links: k.links,
    linkGeo: k.links.length ? linkGeometry(k) : null,
    under: k.under,
    open: !!k.open,
    tris: k.triangles,
    stats: k.stats,
    ms: [Math.round(T1 - T0), Math.round(performance.now() - T1)],
  };
  built.set(key, b);
  return b;
}

export class CarModel {
  constructor(id, b, { paint, paint2, number, plate = '', detail, egg = detail !== 'low', ...rest }) {
    this.id = id;
    this.b = b;
    this.detail = detail;
    this.U = carUniforms();
    this.root = new THREE.Group();
    this.root.name = 'car-' + id;
    this.root.userData.model = this;
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.dims = { ...b.dims };
    this.exhausts = b.exhausts;
    this.lamps = b.lamps;
    this.look = { main: paint, second: paint2, number, plate };
    this.s = { spin: 0, brake: 0, lights: 0, boost: 0, egg: 0, crack: 0, hazard: 0, gold: 0, time: 0, rate: 0 };
    const U = this.U,
      hi = detail !== 'low',
      A = b.axles;
    this.mats = [];
    const mk = m => (this.mats.push(m), m);
    this.solidMat = mk(bodyMaterial(U));
    const solid = (this.solid = new THREE.Mesh(b.solid, this.solidMat));
    this.solidMat.shadowSide = THREE.DoubleSide;
    solid.castShadow = solid.receiveShadow = true;
    this.body.add(solid);
    if (b.clear) {
      this.glass = new THREE.Mesh(b.clear, mk(glassMaterial(U)));
      this.glass.renderOrder = 3;
      this.body.add(this.glass);
    }
    this.wheels = [];
    if (A) {
      U.uHalf.value.set(b.dims.width / 2, b.dims.length / 2, ((b.dims.z0 ?? -b.dims.length / 2) + (b.dims.z1 ?? b.dims.length / 2)) / 2, A.front.r);
      U.uWell.value = b.open ? 0 : 1;
      U.uAxles.value.set(A.front.x, A.front.z, A.rear.x, A.rear.z);
      for (const [f, s] of [
        [1, -1],
        [1, 1],
        [0, -1],
        [0, 1],
      ]) {
        const a = f ? A.front : A.rear,
          pivot = new THREE.Group(),
          spin = new THREE.Object3D();
        pivot.position.set(s * a.x, a.r, a.z);
        pivot.add(spin);
        this.root.add(pivot);
        this.wheels.push({ pivot, spin, r: a.r, x: s * a.x, z: a.z, front: !!f, side: s, scale: [a.w / b.wheels.w, a.r / b.wheels.r] });
      }
      this.ring = new WheelMesh(b.wheels.spin, this.solidMat, this.wheels, true, b.dims);
      this.root.add(this.ring);
      if (b.wheels.still) {
        this.hub = new WheelMesh(b.wheels.still, this.solidMat, this.wheels, false, b.dims);
        this.root.add(this.hub);
      }
      if (b.wheels.blur) {
        this.smear = new WheelMesh(b.wheels.blur, mk(blurMaterial(U)), this.wheels, false, b.dims);
        this.smear.castShadow = this.smear.receiveShadow = false;
        this.smear.renderOrder = 2;
        this.smear.visible = false;
        this.root.add(this.smear);
      }
    }
    if (b.links.length)
      for (const kind of ['rod', 'coil']) {
        const L = b.links.filter(l => !!l.coil === (kind === 'coil'));
        if (L.length) {
          const m = new LinkMesh(b.linkGeo[kind], this.solidMat, L, this);
          m.kind = kind;
          this.root.add(m);
          (this.rods ||= []).push(m);
        }
      }
    if (egg && b.eggAt) {
      const e = b.eggAt;
      this.egg = new THREE.Mesh(eggGeometry(), mk(eggMaterial(U)));
      this.egg.position.set(e.x, e.y, e.z);
      this.egg.scale.setScalar(e.s || 1);
      this.egg.rotation.set(e.rx || 0, 0, e.rz || 0);
      U.uEggPos.value.copy(this.egg.position);
      this.body.add(this.egg);
    }
    if (b.light && quality.tier !== 'low') this.root.children.unshift(Object.assign(new Level(this), { parent: this.root }));
    const sh = (this.shadow = new THREE.Mesh(shadowPlane(), mk(shadowMaterial(U))));
    sh.scale.set(b.dims.width / 2 + 0.7, 1, b.dims.length / 2 + 0.7);
    sh.position.set(0, 0.025, U.uHalf.value.z);
    sh.renderOrder = -2;
    this.root.add(sh);
    this.shadow.onBeforeRender = () => {};
    const size = hi ? (quality.tier === 'low' || quality.tier === 'medium' ? 1024 : 2048) : 512;
    this.livery = new Livery(b.atlas, b.paintFn, size, hi ? 1024 : 0);
    U.uArt.value = this.livery.tex;
    if (this.livery.mtex) U.uMarks.value = this.livery.mtex;
    U.uTyre.value = b.wheels?.tyreTex || U.uTyre.value;
    this.repaint();
    loadFonts().then(() => this.livery && this.repaint());
    for (const x of b.extras) {
      const o = x.clone ? x.clone() : x;
      this.body.add(o);
    }
    this.parts = {};
    for (const n in b.options) if (rest[n]) this.show(n, true);
    this.set({ lights: 0 });
  }
  /** Which body to draw for this camera: the full one close by, the light one from far away and in mirrors. How large it looks decides, so a long lens gets the full one sooner. */
  seenFrom(cam) {
    const a = this.root.matrixWorld.elements,
      c = cam.matrixWorld.elements,
      k = cam.userData.coarse || 1,
      far = (Math.hypot(a[12] - c[12], a[13] - c[13], a[14] - c[14]) / Math.abs(cam.projectionMatrix.elements[5])) * k; // abs: the cube map's cameras look through a lens of -90 degrees
    // every kind of camera remembers its own choice: with one memory for all, a mirror drawn in between flipped the body in the main picture every frame
    const was = (this.was ||= {}),
      light = far > (SHARP[quality.tier] || 15) * (was[k] ? 0.92 : 1);
    was[k] = light;
    if (light !== !!this.isLight) this.wear(light);
  }
  /** While the shadows are drawn (true) and after (false): a silhouette does not need forty thousand triangles, so the light body casts it. The picture has already chosen its own body by then, see Stage.shadows. */
  shade(on) {
    if (on ? !this.b.light || this.isLight || this.shading : !this.shading) return;
    this.shading = on;
    this.wear(on);
  }
  wear(light) {
    this.isLight = light;
    const b = light ? this.b.light : this.b,
      put = (m, g) => {
        if (!m) return;
        if (g) m.geometry = g;
        m.layers.mask = g ? this.solid.layers.mask : 0;
      };
    this.solid.geometry = b.solid;
    if (this.veil) this.veil.geometry = b.solid;
    put(this.glass, b.clear);
    put(this.ring, b.wheels.spin);
    put(this.hub, b.wheels.still);
    put(this.smear, b.wheels.blur);
    (this.rods || []).forEach(m => put(m, b.linkGeo?.[m.kind]));
    for (const n in this.parts) put(this.parts[n], b.options[n]);
    for (const m of this.movers || []) m.layers.mask = light ? 0 : this.solid.layers.mask;
  }
  /** Show or hide an optional piece. */
  show(name, on = true) {
    let m = this.parts[name];
    if (!m) {
      if (!on || !this.b.options[name]) return;
      m = this.parts[name] = new THREE.Mesh(this.b.options[name], this.solidMat);
      m.castShadow = m.receiveShadow = true;
      m.layers.mask = this.solid.layers.mask;
      this.body.add(m);
      if (this.isLight) this.wear(true);
    }
    m.visible = on;
  }
  repaint() {
    const l = this.look;
    this.U.uMain.value.set(l.main);
    this.U.uSecond.value.set(l.second);
    this.livery.paint({ main: l.main, second: l.second, number: String(l.number ?? ''), plate: l.plate || '' });
  }
  setPaint(main, second) {
    if (main) this.look.main = main;
    if (second) this.look.second = second;
    this.repaint();
  }
  setNumber(n) {
    this.look.number = n;
    this.repaint();
  }
  /** Name on the number plate. */
  setPlate(t) {
    this.look.plate = t;
    this.repaint();
  }
  set(o = ZERO) {
    const s = this.s,
      U = this.U,
      L = U.uLamp.value;
    if (o.time !== undefined) s.time = o.time;
    if (o.steer !== undefined) for (const w of this.wheels) if (w.front) w.pivot.rotation.y = -o.steer;
    if (o.spin !== undefined) {
      const dt = o.dt || 1 / 60,
        d = Math.abs(o.spin - s.spin);
      if (o.dt || d < 3) s.rate = damp(s.rate, d / dt, 14, dt);
      s.spin = o.spin;
      for (const w of this.wheels) w.spin.rotation.x = -(o.spin % 6283.185307);
      const b = o.blur ?? smooth(16, 52, s.rate);
      U.uBlur.value = b;
      if (this.smear) this.smear.visible = b > 0.02;
    } else if (o.blur !== undefined) {
      U.uBlur.value = o.blur;
      if (this.smear) this.smear.visible = o.blur > 0.02;
    }
    for (const k of ['brake', 'lights', 'boost', 'egg', 'crack', 'hazard', 'gold', 'beat']) if (o[k] !== undefined) s[k] = o[k];
    if (o.dirt !== undefined) U.uDirt.value = o.dirt;
    if (o.dirtColor) U.uDirtCol.value.set(o.dirtColor);
    if (o.air !== undefined) {
      U.uAir.value = o.air;
      this.shadow.position.y = 0.025 - o.air;
    }
    if (o.debug !== undefined) U.uDebug.value = o.debug;
    const wink = s.hazard * (Math.sin(s.time * 8.5) > 0 ? 1 : 0);
    L[LAMP.head] = s.lights * 9;
    L[LAMP.tail] = s.lights * 2.6 + 0.12 + wink * 5;
    L[LAMP.brake] = Math.max(s.brake * 9, s.lights * 0.9);
    L[LAMP.reverse] = 0;
    L[LAMP.hazard] = wink * 9;
    L[LAMP.boost] = s.boost * 7;
    L[LAMP.pod] = s.lights > 0.5 ? (s.lights - 0.5) * 26 : 0;
    L[LAMP.led] = 1.5 + s.lights * 3;
    L[LAMP.under] = s.lights * 3;
    L[LAMP.on] = 1.6;
    L[LAMP.egg] = s.egg * 4;
    if (this.b.under) U.uUnder.value.copy(this.b.under).multiplyScalar(0.05 + s.lights * 0.2 + s.boost * 0.14);
    U.uEggGlow.value = s.egg;
    U.uCrack.value = s.crack;
    U.uGold.value = s.gold;
    if (o.ghost !== undefined && o.ghost !== U.uGhost.value) this.setGhost(o.ghost);
    for (const h of this.b.hooks) h(this, s, o);
    return this;
  }
  setGhost(g) {
    const was = this.U.uGhost.value > 0;
    this.U.uGhost.value = g;
    if (g > 0 === was) return;
    if (g > 0) {
      this.ghostMat ||= (() => {
        const m = bodyMaterial(this.U, { ghost: true });
        this.mats.push(m);
        return m;
      })();
    }
    const m = g > 0 ? this.ghostMat : this.solidMat;
    for (const x of [this.solid, this.ring, this.hub, ...(this.rods || []), ...Object.values(this.parts)])
      if (x) {
        x.material = m;
        x.castShadow = x.userData.cast = !(g > 0);
      }
    delete this.root.userData.casts;
    /* the stage says again who casts, see Stage.lean */ if (this.shadow) this.shadow.visible = !(g > 0);
    // lay down depth first, so a ghost is one clean shell and not an X-ray
    if (g > 0 && !this.veil) {
      const d = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
      this.mats.push(d);
      this.veil = new THREE.Mesh(this.b.solid, d);
      this.veil.renderOrder = -1;
      this.body.add(this.veil);
      this.veil.layers.mask = this.solid.layers.mask;
    }
    if (this.veil) this.veil.visible = g > 0;
  }
  dispose() {
    this.root.removeFromParent();
    for (const m of this.mats) m.dispose();
    for (const x of [this.ring, this.hub, this.smear, ...(this.rods || [])]) x?.dispose();
    this.livery.dispose();
    this.livery = null;
  }
}

const M1 = new THREE.Matrix4(),
  M2 = new THREE.Matrix4(),
  TURN = new THREE.Matrix4().makeRotationY(Math.PI);
/** How far away a car still gets its full body, in metres through a lens of 90 degrees (times 1.6 for the one you drive with). */
const SHARP = { medium: 10, high: 15, ultra: 26 };
/** Stands first in the car's group: three.js asks it once for every camera, before it looks at the rest of the car. */
class Level extends THREE.Object3D {
  constructor(car) {
    super();
    this.isLOD = this.autoUpdate = true;
    this.car = car;
    this.layers.enableAll();
  }
  update(cam) {
    this.car.seenFrom(cam);
  }
}
/** All four wheels in one draw call. Follows the pivot and spin objects, which stay plain Object3Ds for the game to move. */
class WheelMesh extends THREE.InstancedMesh {
  constructor(g, m, wheels, roll, dims) {
    super(g, m, wheels.length);
    this.wheels = wheels;
    this.roll = roll;
    this.castShadow = this.receiveShadow = true;
    this.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), Math.hypot(dims.length, dims.width) * 0.55 + 0.3);
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force);
    const W = this.wheels;
    for (let i = 0; i < W.length; i++) {
      const w = W[i];
      if (w.pivot.matrixAutoUpdate) w.pivot.updateMatrix();
      M1.copy(w.pivot.matrix);
      if (this.roll) {
        if (w.spin.matrixAutoUpdate) w.spin.updateMatrix();
        M1.multiply(w.spin.matrix);
      }
      if (w.side < 0) M1.multiply(TURN);
      M2.makeScale(w.scale[0], w.scale[1], w.scale[1]);
      M1.multiply(M2);
      this.setMatrixAt(i, M1);
    }
    this.instanceMatrix.needsUpdate = true;
  }
}
/** Suspension arms and springs, stretched between the body and the wheels every frame. */
class LinkMesh extends THREE.InstancedMesh {
  constructor(g, m, links, car) {
    super(g, m, links.length * 2);
    this.links = links;
    this.car = car;
    this.castShadow = this.receiveShadow = true;
    this.frustumCulled = false;
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const c = new THREE.Color();
    links.forEach((l, i) => {
      c.set(l.color);
      this.setColorAt(i * 2, c);
      this.setColorAt(i * 2 + 1, c);
    });
  }
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force);
    const car = this.car,
      B = car.body;
    if (B.matrixAutoUpdate) B.updateMatrix();
    for (let i = 0; i < this.links.length; i++) {
      const l = this.links[i];
      for (let q = 0; q < 2; q++) {
        const s = q ? 1 : -1,
          w = car.wheels[(l.axle === 'rear' ? 2 : 0) + q].pivot.position;
        _p.set(s * l.at[0], l.at[1], l.at[2]).applyMatrix4(B.matrix);
        _v.set(w.x + s * l.hub[0], w.y + l.hub[1], w.z + l.hub[2]).sub(_p);
        const len = _v.length() || 1;
        _v.multiplyScalar(1 / len);
        _n.set(0, 0, 1);
        if (Math.abs(_v.z) > 0.9) _n.set(1, 0, 0);
        _s.crossVectors(_v, _n).normalize();
        _n.crossVectors(_s, _v);
        M1.makeBasis(_s.multiplyScalar(l.r), _v.multiplyScalar(len), _n.multiplyScalar(l.r)).setPosition(_p);
        this.setMatrixAt(i * 2 + q, M1);
      }
    }
    this.instanceMatrix.needsUpdate = true;
  }
}
function linkGeometry(k) {
  const make = f => {
    const q = new CarKit({ id: 'link', detail: k.detail, dims: k.dims });
    f(q);
    return q.solid.geometry();
  };
  return {
    rod: make(q => q.mat('steel', { color: '#ffffff', rough: 0.45, dirt: 0.4 }).cyl(1, 1, 1, { seg: q.hi ? 8 : 4, open: true })),
    coil: make(q => {
      q.mat('white', { color: '#ffffff', dirt: 0.4 });
      const P = [],
        n = q.hi ? 40 : 18,
        t = q.hi ? 5 : 4;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2 * t;
        P.push([Math.cos(a), (i / n) * 6, Math.sin(a)]);
      }
      q.group({ s: [1, 1 / 6, 1] }, () => q.tube(P, 0.17, { sides: q.hi ? 5 : 3, seg: n }));
      q.mat('iron', { dirt: 0.4 }).cyl(0.42, 0.42, 1, { seg: 6, open: true });
    }),
  };
}
let eggG, planeG;
const eggGeometry = () =>
    (eggG ||= (() => {
      const pts = [];
      for (let i = 0; i <= 15; i++) {
        const t = (i / 15) * Math.PI,
          y = -Math.cos(t),
          r = Math.sin(t) * (1 - 0.17 * y);
        pts.push(new THREE.Vector2(Math.max(r, 0) * 0.138, y * 0.185));
      }
      return new THREE.LatheGeometry(pts, 24);
    })()),
  shadowPlane = () => (planeG ||= new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
