// Race furniture for every world, and Pwani: the coral-stone town, its fort, lighthouse, jetty and market. (Part of structures.js.)
import * as THREE from 'three';
import {
  PaintKit,
  structMaterial,
  plant,
  place,
  prop,
  solid,
  archPts,
  bannerTexture,
  paintKanga,
  KANGA_IDS,
  KANGA_COLORS,
  PAINT,
  FACADES,
  STREET,
  loadSigns,
  setFanName,
  printNames,
  aspectOf,
} from './signs.js';
import { rng, lerp, clamp, smooth, hash, TAU } from '../../core/math.js';
import { WORLDS } from '../info.js';
import { G } from '../../render/shared.js';
export { plant, place, solid, loadSigns, setFanName, STREET };
const { ink, chalk, yolk, red, teal, coral, sea, jaca, leaf, murram, sky, cream, orange } = PAINT;
const STEEL = '#8f98a3',
  DARK = '#23262e',
  TIMBER = '#7a4e2c',
  OLDWOOD = '#8a7358',
  LAMP = '#ffb458',
  CONC = '#b9b3a8',
  RUBBER = '#1d1c20';
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

// ---------------------------------------------------------------- small shared pieces
/** Straight round bar between two points. */
const bar = (k, a, b, r = 0.05, sides = 6) => k.tube([a, b], r, { sides, seg: 1, cap: false, straight: true });
/** Four-chord lattice mast from a to b (points), width w0 to w1. */
function mast(k, a, b, w0, w1, n, r = 0.06, main = null, brace = null) {
  const c = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    at = (i, t) => {
      const w = lerp(w0, w1, t) / 2;
      return [lerp(a[0], b[0], t) + c[i][0] * w, lerp(a[1], b[1], t), lerp(a[2], b[2], t) + c[i][1] * w];
    };
  if (main) k.paint(main, { gloss: 0.35 });
  for (let i = 0; i < 4; i++) bar(k, at(i, 0), at(i, 1), r, 5);
  if (brace) k.paint(brace, { gloss: 0.3 });
  for (let j = 0; j < n; j++)
    for (let i = 0; i < 4; i++) {
      const t0 = j / n,
        t1 = (j + 1) / n,
        q = (i + 1) % 4;
      bar(k, at((i + j) % 2 ? i : q, t0), at((i + j) % 2 ? q : i, t1), r * 0.5, 3);
      bar(k, at(i, t1), at(q, t1), r * 0.5, 3);
    }
}
const bolt = (k, x, y, z, r = 0.03) => k.cyl(r, r, 0.02, { x, y, z, rx: Math.PI / 2, seg: 5 });
/** Lamp body that is plain by day and glows at night. */
const bulb = (k, x, y, z, r = 0.09, col = LAMP, g = -7) => k.paint(col, { glow: g }).ball(r, { x, y, z, ico: 0 });

// ---------------------------------------------------------------- race furniture
const GATE_CLOTH = {
  pwani: ['wave', 'fish', 'dhow'],
  nyika: ['tri', 'leaf', 'sun'],
  jiji: ['dot', 'star', 'star'],
  ziwa: ['wave', 'cashew', 'flower'],
  moto: ['tri', 'dots', 'sun'],
  kilele: ['tri', 'star', 'star'],
  nyota: ['dot', 'star', 'sun'],
};
const DISC = () => {
  const g = new THREE.SphereGeometry(0.34, 14, 5, 0, TAU, 0, Math.PI * 0.34);
  g.rotateX(Math.PI / 2);
  return g;
};
/** The start (and finish) line. Cars pass under it travelling −Z. width is the clear gap between the legs.
 *  setLights(n): n red lamps lit (3, 2, 1 as race:light counts down), 0 = go, null = off.  showFinish(on): chequered cloth instead of the world's kanga. */
export class StartGate {
  constructor({ world = 'pwani', width = 22 } = {}) {
    const W = WORLDS[world] || WORLDS.pwani,
      p = W.palette,
      X = width / 2 + 0.7,
      g = (this.group = new THREE.Group());
    g.name = 'start-gate';
    const k = new PaintKit(),
      c = new PaintKit(),
      H = 8.9,
      rise = 1.7,
      light = world === 'nyota';
    const main = { pwani: '#12908b', nyika: '#b23c1a', jiji: '#4a33b4', ziwa: '#d95a78', moto: '#3a3040', kilele: '#1d437c', nyota: '#c8952a' }[
        world
      ],
      acc = { pwani: coral, nyika: yolk, jiji: orange, ziwa: '#ffe9d2', moto: '#ff5a1f', kilele: '#ff8c69', nyota: '#fff0c0' }[world];
    for (const s of [-1, 1]) {
      mast(k, [s * (X + 0.5), 0.7, 0], [s * X, H, 0], 1.7, 0.95, 6, 0.085, main, chalk);
      k.paint(CONC, { gloss: -0.8 }).block(2.7, 0.75, 2.7, { b: 0.12, x: s * (X + 0.5), y: 0 });
      k.print(
        'kanga:' + { pwani: 'bahari', nyika: 'jua', jiji: 'zambarau', ziwa: 'pink', moto: 'haraka', kilele: 'kaniki', nyota: 'nyota' }[world],
        2.4,
        0.42,
        { x: s * (X + 0.5), y: 0.36, z: 1.36, crop: [0, 0, 1, 0.15] },
      );
      for (let i = 0; i < 7; i++)
        k.paint(i % 2 ? '#b89b72' : '#a98b62', { gloss: -0.5 }).block(0.72, 0.26, 0.42, {
          b: 0.12,
          x: s * (X + 0.5) + ((i % 4) - 1.5) * 0.74,
          y: i > 3 ? 0.24 : 0,
          z: 1.75 + (i > 3 ? 0.04 : 0),
          ry: (((i * 7) % 5) - 2) * 0.05,
        });
      k.group({ x: s * (X - 0.8), y: 3.9, z: 0.3, rx: 0.1, ry: -s * 0.3 }, () => {
        k.paint('#15151b').block(0.84, 1.25, 0.62, { b: 0.05 });
        for (const [y, r] of [
          [0.42, 0.3],
          [0.95, 0.17],
        ]) {
          k.paint('#5c5d69', { gloss: 0.5 }).cyl(r, r, 0.03, { y, z: 0.3, rx: Math.PI / 2, seg: 14 });
          k.paint('#23232b').cyl(r * 0.82, r * 0.82, 0.03, { y, z: 0.306, rx: Math.PI / 2, seg: 14 });
          k.paint('#8b8d9b', { gloss: 0.6 }).ball(r * 0.32, { y, z: 0.33, seg: 8, s: [1, 1, 0.5] });
        }
      });
      k.paint(chalk, { gloss: 0.4 }).cyl(0.035, 0.05, 3.4, { x: s * X, y: H, seg: 6 });
      k.paint(yolk, { gloss: 0.7 }).ball(0.1, { x: s * X, y: H + 3.45, ico: 1 });
      c.cloth(s < 0 ? 'flag:rally' : 'flag:teal', 2.5, 1.65, { kind: 'flag', x: s * X + 0.05, y: H + 2.45 });
      c.bunting([s * X, H, 0.5], [s * (X + 9), 0.6, 3.6], { sag: 0.8 });
      c.bunting([s * X, H, -0.5], [s * (X + 9), 0.6, -3.6], { sag: 0.8, start: 2 });
    }
    // arched three-chord truss
    const n = 16,
      arc = (t, dy, z) => [lerp(-X, X, t), H - 0.5 + Math.sin(Math.PI * t) * rise + dy, z],
      chord = (dy, z, r) => {
        k.paint(main, { gloss: 0.35 }).tube(
          Array.from({ length: n + 1 }, (_, i) => arc(i / n, dy, z)),
          r,
          { sides: 5, seg: n, straight: true, cap: false },
        );
      };
    chord(0, 0.42, 0.075);
    chord(0, -0.42, 0.075);
    chord(1, 0, 0.085);
    k.paint(chalk, { gloss: 0.3 });
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n,
        m = (a + b) / 2;
      for (const z of [0.42, -0.42]) {
        bar(k, arc(a, 0, z), arc(m, 1, 0), 0.038, 3);
        bar(k, arc(m, 1, 0), arc(b, 0, z), 0.038, 3);
      }
      bar(k, arc(a, 0, 0.42), arc(b, 0, -0.42), 0.035, 3);
    }
    // sunrise crown
    const cy = H + rise + 0.55;
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.06 + (0.88 * i) / 10),
        lo = 1.52,
        hi = i % 2 ? 2.55 : 3.15,
        w = 0.17;
      k.paint(i % 2 ? acc : yolk, { gloss: 0.3 }).slab(
        [
          [-w * 0.6, lo],
          [w * 0.6, lo],
          [w * 1.5, hi - 0.2],
          [0, hi],
          [-w * 1.5, hi - 0.2],
        ],
        0.1,
        { y: cy, z: -0.05, rz: a - Math.PI / 2 },
      );
      bulb(k, Math.cos(a) * (hi + 0.12), cy + Math.sin(a) * (hi + 0.12), 0, 0.085);
    }
    k.paint(ink, { gloss: 0.3 }).cyl(1.5, 1.5, 0.2, { y: cy, z: -0.1, rx: Math.PI / 2, seg: 28 });
    for (const s of [0, Math.PI])
      (k.group({ y: cy, ry: s }, () => k.paint(yolk).geo(new THREE.RingGeometry(1.3, 1.5, 28), { z: 0.115 })),
        k.group({ y: cy, ry: s }, () => k.disc('emblem', 1.32, { z: 0.13, glow: -0.7, fill: 0.485, sides: 28 })));
    // lamp housing
    k.paint(light ? '#3d2a9c' : '#17171d', { gloss: 0.3 }).block(3.9, 1.12, 0.5, { b: 0.1, y: 4.75 });
    k.paint(yolk).block(4.06, 0.1, 0.56, { b: 0.03, y: 5.84 });
    for (const x of [-1.5, 1.5]) bar(k, [x, 5.9, 0], [x, 7.7, 0], 0.035, 4);
    for (const z of [1, -1])
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 1.2;
        k.paint('#0c0c10').cyl(0.47, 0.47, 0.22, { x, y: 5.31, z: z * 0.25, rx: (z * Math.PI) / 2, seg: 16, open: true });
        k.paint('#2b2b33').geo(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12, 1, true, Math.PI * 0.5, Math.PI), {
          x,
          y: 5.31,
          z: z * 0.42,
          rx: Math.PI / 2,
          rz: 0,
        });
      }
    k.ground(1.4, 0.35);
    g.add(solid(k.build()));
    g.add(solid(c.build(), structMaterial({ cloth: true })));
    // banner: the world's kanga, and a chequered one for the end
    const bw = width - 3.4,
      bh = 2.75,
      cloth = draw => {
        const t = bannerTexture(1280, 192, draw),
          b = new PaintKit();
        for (const ry of [0, Math.PI])
          b.cloth('full', bw, bh, {
            kind: 'taut',
            seg: [32, 5],
            amp: 0.36,
            y: H - 1.95,
            z: 0.55,
            ry,
            phase: 0,
            glow: -0.42,
            curve: (v, s) => {
              v.y += Math.sin(Math.PI * lerp((1 - bw / (2 * X)) / 2, 1 - (1 - bw / (2 * X)) / 2, s)) * rise;
            },
          });
        // printed on both sides, each drawn only from its own: the word can be read coming and going
        const m = solid(b.build(), structMaterial({ atlas: t, cloth: true, double: false, wind: 0.8 }));
        g.add(m);
        return [m, t];
      };
    const kg = ['', p.a, p.c, p.ink, ...GATE_CLOTH[world], ''];
    const title = W.name.toUpperCase();
    [this.banner, this.t0] = cloth((x, w, h, q) => {
      paintKanga(x, w, h, kg, { title: 760 });
      q.T(x, title, w / 2, h * 0.5, 660, h * 0.6, { fill: p.c, line: [5, p.ink], block: [5, 7, p.ink], stretch: 2.1, track: 12 });
      for (const s of [-1, 1]) {
        q.circ(x, w / 2 + s * 440, h / 2, h * 0.3, p.ink);
        q.logo(x, w / 2 + s * 440, h / 2, h * 0.27);
      }
    });
    [this.fin, this.t1] = cloth((x, w, h, q) => {
      x.fillStyle = red;
      x.fillRect(0, 0, w, h);
      const s = h / 6;
      for (let j = 0; j < 6; j++)
        for (let i = 0; i < w / s; i++) {
          if (i > 11 && i < w / s - 12) continue;
          x.fillStyle = (i + j) & 1 ? chalk : '#15131f';
          x.fillRect(i * s, j * s, s + 0.5, s + 0.5);
        }
      q.T(x, 'MWISHO', w / 2, h * 0.42, 470, h * 0.56, { fill: chalk, block: [5, 6, '#7a1f2b'], stretch: 1.8, track: 10 });
      q.T(x, 'FINISH', w / 2, h * 0.85, 260, h * 0.15, { font: q.fonts.SEMI, fill: yolk, track: 16 });
    });
    this.fin.visible = false;
    for (const m of [this.banner, this.fin]) m.castShadow = true;
    // lamps and running bulbs
    const lm = (this.lamps = new THREE.InstancedMesh(DISC(), new THREE.MeshBasicMaterial(), 6)),
      M = new THREE.Matrix4();
    for (let i = 0; i < 6; i++) {
      M.makeRotationY(i < 3 ? 0 : Math.PI).setPosition(((i % 3) - 1) * 1.2 * (i < 3 ? 1 : -1), 5.31, (i < 3 ? 1 : -1) * 0.3);
      lm.setMatrixAt(i, M);
      lm.setColorAt(i, new THREE.Color(0));
    }
    lm.frustumCulled = false;
    g.add(lm);
    const nb = 26,
      bl = (this.bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 1), new THREE.MeshBasicMaterial(), nb * 2));
    for (let i = 0; i < nb * 2; i++) {
      const q = arc(((i % nb) + 0.5) / nb, -0.12, i < nb ? 0.46 : -0.46);
      lm && bl.setMatrixAt(i, M.makeTranslation(q[0], q[1], q[2]));
      bl.setColorAt(i, new THREE.Color(1, 0.7, 0.3));
    }
    bl.frustumCulled = false;
    g.add(bl);
    this.n = null;
    this.go = 0;
    this.light = light;
    this.col = new THREE.Color();
    this.setLights(null);
    this.update(0, 0);
  }
  setLights(n) {
    this.n = n;
    if (n === 0) this.go = 4;
    for (let i = 0; i < 6; i++) {
      const on = n > 0 && i % 3 < n;
      this.lamps.setColorAt(
        i,
        n === 0 ? this.col.setRGB(0.04, 3.4, 0.75) : on ? this.col.setRGB(3.6, 0.07, 0.03) : this.col.setRGB(0.05, 0.012, 0.01),
      );
    }
    this.lamps.instanceColor.needsUpdate = true;
  }
  showFinish(on) {
    this.fin.visible = on;
    this.banner.visible = !on;
  }
  update(dt, t) {
    this.go = Math.max(0, this.go - dt);
    const N = this.bulbs.count / 2,
      nt = 0.25 + 1.1 * G.uNight.value,
      run = this.go > 0;
    if (!run && this.idle === ((nt * 20) | 0) && (this.tick = (this.tick || 0) + dt) < 0.12) return;
    this.tick = 0;
    this.idle = (nt * 20) | 0;
    for (let i = 0; i < N * 2; i++) {
      const j = i % N,
        w = run ? (Math.sin(t * 16 - Math.abs(j - N / 2 + 0.5) * 0.9) > 0 ? 4.5 : 0.3) : nt * (0.75 + 0.5 * Math.max(0, Math.sin(t * 2.2 - j * 0.5)));
      this.bulbs.setColorAt(i, this.col.setRGB(1.05 * w, 0.66 * w, 0.24 * w));
    }
    this.bulbs.instanceColor.needsUpdate = true;
    if (this.n === 0 && !run) this.setLights(null);
  }
  dispose() {
    this.group.traverse(o => o.geometry?.dispose());
    this.t0.dispose();
    this.t1.dispose();
    this.lamps.material.dispose();
    this.bulbs.material.dispose();
  }
}

/** Puffy arch for mid-lap timing. Returns a prop (it sways, so plant or place it like the rest). */
export function checkpointArch({ width = 18, colors = [teal, yolk] } = {}) {
  const X = width / 2 + 0.7,
    H = 6.6,
    path = new THREE.CatmullRomCurve3(
      [
        [-X, 0, 0],
        [-X, 3.2, 0],
        [-X + 0.12, 5.1, 0],
        [-X + 1.5, H, 0],
        [0, H + 0.25, 0],
        [X - 1.5, H, 0],
        [X - 0.12, 5.1, 0],
        [X, 3.2, 0],
        [X, 0, 0],
      ].map(p => new THREE.Vector3(...p)),
      false,
      'centripetal',
    );
  const draw = lod => k => {
    const np = 15,
      q = lod ? 2 : 5;
    for (let j = 0; j < np; j++) {
      k.paint(colors[j % colors.length], { gloss: 0.35, sway: (x, y) => smooth(0, 7, y) * 0.22 });
      k.tube(
        Array.from({ length: q + 1 }, (_, i) => path.getPointAt((j + i / q) / np)),
        t => 0.78 * (1 - (lod ? 0 : 0.12) * Math.pow(Math.abs(2 * t - 1), 5)),
        { seg: q, sides: lod ? 6 : 14, cap: false, straight: true },
      );
    }
    for (const s of [0, 1])
      k.group({ ry: s * Math.PI }, () =>
        k.print('banner:check', Math.min(width - 4, 11), 0.98, {
          y: H + 0.16,
          z: 0.8,
          sway: 0.21,
          glow: -0.35,
          seg: [lod ? 2 : 14, lod ? 1 : 4],
          curve: (v, a, b) => {
            const q = (b - 0.5) * 1.25;
            v.y = Math.sin(q) * 0.81 + 0.16 * (1 - (v.x / 6) ** 2);
            v.z = (Math.cos(q) - 1) * 0.81 + 0.035;
          },
        }),
      );
    if (lod) return;
    for (const s of [-1, 1]) {
      k.paint('#33353d').block(1.9, 0.22, 1.9, { b: 0.06, x: s * X });
      k.paint(orange, { gloss: 0.4 }).block(0.6, 0.5, 0.5, { b: 0.06, x: s * (X + 1.5), z: 0.3 });
      k.paint(DARK).cyl(0.16, 0.16, 0.1, { x: s * (X + 1.5), y: 0.25, z: 0.56, rx: Math.PI / 2, seg: 10 });
      k.paint(orange, { gloss: 0.3 }).tube(
        [
          [s * (X + 1.2), 0.25, 0.3],
          [s * (X + 0.9), 0.3, 0.2],
          [s * (X + 0.5), 0.45, 0],
        ],
        0.13,
        { sides: 6, seg: 4 },
      );
      k.paint(chalk);
      for (const z of [-3, 3]) k.cable([s * X, 4.6, 0], [s * (X + 2.6), 0, z], 0.05, 0.014);
    }
  };
  return prop([
    [draw(0), 130],
    [draw(1), 700],
  ]);
}
/** Chevron board for the outside of a bend. dir 1: the road bends right. */
export function cornerBoard({ dir = 1 } = {}) {
  const draw = lod => k => {
    if (!lod) {
      for (const x of [-0.72, 0.72]) k.paint('#e9e5da').block(0.09, 1.75, 0.09, { b: 0.015, x, z: -0.08 });
      k.paint('#8e1512').block(1.98, 1.06, 0.05, { b: 0.02, y: 0.72, z: -0.03 });
    }
    k.print('chevron', 1.9, 0.98, { y: 1.25, z: 0.005, mirror: dir < 0, glow: -0.55 });
    k.group({ ry: Math.PI }, () => k.paint('#5a5550').geo(new THREE.PlaneGeometry(1.9, 0.98), { y: 1.25, z: 0.06 }));
    k.ground(0.5, 0.4);
  };
  return prop([
    [draw(0), 90],
    [draw(1), 450],
  ]);
}
/** Braking board: n = 50, 100, 150 or 200. */
export function distanceBoard({ n = 100 } = {}) {
  const draw = lod => k => {
    if (!lod) {
      k.paint('#d8d2c4').block(0.1, 1.1, 0.1, { b: 0.015, z: -0.06 });
      k.paint('#8e1512').block(1.02, 1.36, 0.05, { b: 0.02, y: 0.9, z: -0.03 });
    }
    k.print('dist:' + n, 0.96, 1.28, { y: 1.58, z: 0.005, glow: -0.5 });
    k.group({ ry: Math.PI }, () => k.paint('#5a5550').geo(new THREE.PlaneGeometry(0.96, 1.28), { y: 1.58, z: 0.06 }));
    k.ground(0.4, 0.4);
  };
  return prop([
    [draw(0), 90],
    [draw(1), 400],
  ]);
}
/** Stack of tyres. Instance colour paints the band. */
export function tyreStack({ high = 3 } = {}) {
  const T = 0.23,
    R = 0.34,
    draw = lod => k => {
      if (lod) {
        k.paint('#26252a').cyl(R, R, T * high, { seg: 7 });
        k.paint('#fff', { tint: 1 }).cyl(R + 0.012, R + 0.012, T * 0.8, { y: T * (high - 1) + 0.02, seg: 7, open: true });
        return;
      }
      for (let i = 0; i < high; i++) {
        const y = i * T,
          top = i === high - 1;
        k.paint(top ? '#fff' : RUBBER, { gloss: 0.12, tint: top ? 1 : 0 }).lathe(
          [
            [R - 0.05, y],
            [R, y + 0.05],
            [R, y + T - 0.05],
            [R - 0.05, y + T],
            [R - 0.13, y + T + 0.002],
          ],
          { seg: 14, x: (((i * 37) % 5) - 2) * 0.008, z: (((i * 53) % 5) - 2) * 0.008 },
        );
      }
      k.paint('#121114').lathe(
        [
          [R - 0.13, T * high],
          [R - 0.15, T * high - 0.1],
          [R - 0.15, 0.1],
        ],
        { seg: 14 },
      );
      k.ground(0.4, 0.35);
    };
  return prop([
    [draw(0), 55],
    [draw(1), 260],
  ]);
}
export function strawBale({ round = false } = {}) {
  const cols = ['#d9b25c', '#e6c474', '#c99f48'],
    draw = lod => k => {
      const n = lod ? 8 : 20;
      if (round) {
        const R = 0.75,
          W = 1.3;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU,
            b = ((i + 1) / n) * TAU,
            p = (x, q) => [x, R + Math.sin(q) * R, Math.cos(q) * R];
          k.panel('straw', p(-W / 2, a), p(W / 2, a), p(W / 2, b), p(-W / 2, b), { crop: [(i % 3) * 0.1, (i % 5) * 0.2, 0.9, (i % 5) * 0.2 + 0.2] });
        }
        for (const s of [-1, 1]) k.disc('strawend', R, { x: (s * W) / 2, y: R, ry: (s * Math.PI) / 2, sides: n });
      } else {
        const X = 0.625,
          Y = 0.55,
          Z = 0.31,
          b = 0.035;
        for (const [ry, w, d] of [
          [0, X, Z],
          [Math.PI / 2, Z, X],
          [Math.PI, X, Z],
          [-Math.PI / 2, Z, X],
        ])
          k.group({ ry }, () => {
            k.panel('straw', [-w + b, 0, d], [w - b, 0, d], [w - b, Y - b, d], [-w + b, Y - b, d], { crop: [0, 0, w * 0.8, 0.6] });
            k.panel('straw', [-w + b, Y - b, d], [w - b, Y - b, d], [w - b, Y, d - b], [-w + b, Y, d - b], {
              crop: [0, 0.6, w * 0.8, 0.7],
              color: '#fff6dc',
            });
          });
        k.panel('straw', [-X + b, Y, Z - b], [X - b, Y, Z - b], [X - b, Y, -Z + b], [-X + b, Y, -Z + b], { crop: [0, 0, 1, 0.55] });
      }
      if (lod) return;
      k.paint('#c8452c');
      if (round) for (const x of [-0.35, 0, 0.35]) k.cyl(0.757, 0.757, 0.03, { rz: Math.PI / 2, y: 0.75, x: x + 0.015, seg: 20, open: true });
      else for (const x of [-0.32, 0.32]) k.block(0.025, 0.56, 0.635, { b: 0.04, x });
      const r = rng(4);
      for (let i = 0; i < 26; i++) {
        const s = r.sign(),
          x = r.range(-0.6, 0.6),
          y = r.range(0.02, round ? 1.3 : 0.5),
          z = round ? Math.sqrt(Math.max(0.02, 0.56 - (y - 0.75) ** 2)) * s : s * 0.31;
        k.paint(r.pick(cols));
        bar(k, [x, y, z], [x + r.range(-0.1, 0.1), y + r.range(-0.05, 0.1), z + s * r.range(0.04, 0.11)], 0.008, 3);
      }
      k.ground(0.35, 0.45);
    };
  return prop([
    [draw(0), 60],
    [draw(1), 300],
  ]);
}
/** Speed trap with a sense of humour. flash() fires it. */
export class SpeedCamera {
  constructor() {
    const k = new PaintKit();
    k.paint('#d9d6cc').cyl(0.07, 0.09, 2.5, { seg: 8 });
    k.paint(yolk, { gloss: 0.3 }).block(0.62, 0.8, 0.5, { b: 0.06, y: 2.45 });
    k.paint(ink).block(0.66, 0.12, 0.54, { b: 0.02, y: 2.72 });
    k.paint('#101218', { gloss: 0.9 }).cyl(0.17, 0.17, 0.08, { y: 2.64, z: 0.25, rx: Math.PI / 2, seg: 14 });
    k.paint('#39414f', { gloss: 1 }).ball(0.12, { y: 2.64, z: 0.3, s: [1, 1, 0.5], seg: 10 });
    k.paint(chalk).block(0.72, 0.04, 0.7, { b: 0.015, y: 3.27, z: 0.06 });
    k.print('sign:kamera', 1.05, 0, { y: 1.72, z: 0.09, glow: -0.4 });
    k.paint(CONC, { gloss: -0.6 }).block(0.5, 0.16, 0.5, { b: 0.04 });
    k.ground(0.5, 0.4);
    this.group = new THREE.Group();
    this.group.add(solid(k.build()));
    this.lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.16).translate(0, 3.02, 0.262), new THREE.MeshBasicMaterial());
    this.lamp.material.color.setRGB(0.35, 0.37, 0.4);
    this.group.add(this.lamp);
    this.t = 0;
  }
  flash() {
    this.t = 1;
  }
  update(dt) {
    if (this.t <= 0) return;
    this.t = Math.max(0, this.t - dt * 3.2);
    const v = 0.35 + 26 * this.t * this.t;
    this.lamp.material.color.setRGB(v, v, v * 1.05);
  }
}
/** Marshal's post: a little deck with an awning, a number and a flag. Stand a marshal on spot. */
export function marshalPost({ n = 1, color = '#ff7a1a' } = {}) {
  const draw = lod => k => {
    k.paint(OLDWOOD, { gloss: -0.5 });
    k.block(2.4, 0.16, 2, { b: 0.02, y: 0.95 });
    if (!lod) {
      for (const x of [-1.05, 1.05]) for (const z of [-0.85, 0.85]) k.block(0.12, 3.3, 0.12, { b: 0.015, x, z });
      for (const z of [-0.95, 0.95]) if (z < 0) k.block(2.3, 0.08, 0.06, { b: 0.01, y: 1.95, z });
      for (const x of [-1.15, 1.15]) k.block(0.06, 0.08, 1.9, { b: 0.01, x, y: 1.95 });
      for (let i = 0; i < 3; i++) k.block(0.9, 0.06, 0.28, { b: 0.01, x: -1.55 - (2 - i) * 0.26, y: 0.22 + i * 0.28, ry: Math.PI / 2 });
    } else for (const x of [-1.05, 1.05]) for (const z of [-0.85, 0.85]) k.box(0.12, 3.3, 0.12, { x, z });
    k.paint(color, { gloss: 0.15 });
    const y = 3.25;
    k.raw(
      [
        [-1.5, y, 1.3, 1.5, y, 1.3, 0, y + 0.95, 0],
        [1.5, y, 1.3, 1.5, y, -1.3, 0, y + 0.95, 0],
        [1.5, y, -1.3, -1.5, y, -1.3, 0, y + 0.95, 0],
        [-1.5, y, -1.3, -1.5, y, 1.3, 0, y + 0.95, 0],
      ].flat(),
      { crease: 10 },
    );
    k.raw(
      [
        [-1.5, y, 1.3, 0, y + 0.95, 0, 1.5, y, 1.3],
        [1.5, y, 1.3, 0, y + 0.95, 0, 1.5, y, -1.3],
        [1.5, y, -1.3, 0, y + 0.95, 0, -1.5, y, -1.3],
        [-1.5, y, -1.3, 0, y + 0.95, 0, -1.5, y, 1.3],
      ].flat(),
      { crease: 10 },
    );
    if (!lod)
      for (const [x0, z0, x1, z1] of [
        [-1.5, 1.3, 1.5, 1.3],
        [1.5, 1.3, 1.5, -1.3],
        [1.5, -1.3, -1.5, -1.3],
        [-1.5, -1.3, -1.5, 1.3],
      ])
        for (let i = 0; i < 7; i++) {
          const a = i / 7,
            b = (i + 1) / 7,
            m = (a + b) / 2,
            P = t => [lerp(x0, x1, t), lerp(z0, z1, t)];
          const [ax, az] = P(a),
            [bx, bz] = P(b),
            [mx, mz] = P(m);
          k.paint(i % 2 ? chalk : color);
          k.raw([ax, y, az, mx, y - 0.3, mz, bx, y, bz, ax, y, az, bx, y, bz, mx, y - 0.3, mz]);
        }
    k.paint(chalk).block(1.5, 0.74, 0.05, { b: 0.015, y: 1.12, z: 0.98 });
    k.print('flag:rally', 1.4, 0.66, { y: 1.49, z: 1.012 });
    k.ground(1.2, 0.45);
  };
  return {
    ...prop([
      [draw(0), 90],
      [draw(1), 420],
    ]),
    spot: { x: 0, y: 1.11, z: 0.2 },
  };
}
/** Cross-sections for the road builder: [x, y] in metres, listed up the left side, over the top, down the right. Drawn for the right-hand edge of the road, so the road is on the −x side; negate x and reverse the list for the left. every/post: posts to stand along it. Use run() below, PaintKit.sweep, or your own extruder. */
export const PROFILES = {
  guardrail: {
    pts: [
      [-0.02, 0.48],
      [-0.09, 0.52],
      [-0.09, 0.57],
      [-0.02, 0.63],
      [-0.02, 0.67],
      [-0.09, 0.73],
      [-0.09, 0.78],
      [-0.02, 0.82],
      [0.0, 0.82],
      [0.0, 0.48],
    ],
    color: '#c9ced6',
    gloss: 0.55,
    closed: true,
    every: 2,
    post: k => k.paint('#9aa1ab', { gloss: 0.4 }).block(0.12, 0.86, 0.16, { b: 0.015, x: 0.1 }),
  },
  barrier: {
    pts: [
      [-0.31, 0],
      [-0.31, 0.08],
      [-0.13, 0.34],
      [-0.09, 0.84],
      [-0.05, 0.88],
      [0.05, 0.88],
      [0.09, 0.84],
      [0.13, 0.34],
      [0.31, 0.08],
      [0.31, 0],
    ],
    color: '#cfc9bd',
    gloss: -0.8,
    every: 0,
  },
  kerb: {
    pts: [
      [-0.28, 0],
      [-0.24, 0.07],
      [0.2, 0.1],
      [0.28, 0.06],
      [0.28, 0],
    ],
    color: '#f4efe4',
    gloss: -0.3,
    stripe: { every: 1.6, colors: [red, chalk] },
  },
  causeway: {
    pts: [
      [-0.34, -1.2],
      [-0.34, 0.72],
      [-0.42, 0.76],
      [-0.42, 0.9],
      [-0.3, 1.02],
      [0, 1.07],
      [0.3, 1.02],
      [0.42, 0.9],
      [0.42, 0.76],
      [0.34, 0.72],
      [0.34, -1.2],
    ],
    color: '#f3ecdc',
    gloss: -1,
    every: 9,
    post: k => {
      k.paint('#f7f1e3', { gloss: -1 }).block(1.05, 2.7, 1.05, { b: 0.07, y: -1.2 });
      k.paint('#fffaf0', { gloss: -0.6 }).block(1.24, 0.16, 1.24, { b: 0.05, y: 1.5 });
      k.lathe(
        [
          [0.44, 1.66],
          [0.42, 1.8],
          [0.28, 1.98],
          [0.1, 2.1],
          [0, 2.2],
        ],
        { seg: 10 },
      );
    },
  },
  deck: {
    pts: [
      [-0.62, -1.7],
      [-0.62, 0.1],
      [-0.5, 0.16],
      [-0.36, 0.22],
      [-0.27, 0.98],
      [-0.2, 1.06],
      [0.12, 1.06],
      [0.2, 0.98],
      [0.24, 0.1],
      [0.24, -0.35],
      [0.6, -0.62],
      [0.6, -0.8],
      [-0.2, -1.7],
    ],
    color: '#a9a59d',
    gloss: -0.8,
    every: 0,
  },
  oldstone: {
    pts: [
      [-0.3, 0],
      [-0.27, 0.7],
      [-0.33, 0.74],
      [-0.33, 0.84],
      [0.33, 0.84],
      [0.33, 0.74],
      [0.27, 0.7],
      [0.3, 0],
    ],
    color: '#a9957a',
    gloss: -1,
    every: 0,
  },
  rope: {
    pts: [
      [-0.02, 0.9],
      [0, 0.93],
      [0.02, 0.9],
      [0, 0.87],
    ],
    color: '#d9b98a',
    gloss: 0,
    closed: true,
    every: 3,
    post: k => {
      k.paint(TIMBER, { gloss: -0.4 }).cyl(0.05, 0.06, 1.05, { seg: 6 });
      k.paint(red).cyl(0.055, 0.055, 0.14, { y: 0.82, seg: 6, open: true });
    },
  },
};
/** Draw a run of any profile along points, posts included. */
export function run(k, name, path, { posts = true, left = false } = {}) {
  const p = PROFILES[name],
    pts = left ? p.pts.map(([x, y]) => [-x, y]).reverse() : p.pts;
  k.paint(p.color, { gloss: p.gloss || 0 }).sweep(pts, path, { caps: !p.closed, ring: !!p.closed });
  if (!posts || !p.every) return k;
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i],
      b = path[i + 1],
      L = Math.hypot(b[0] - a[0], b[2] - a[2]),
      ry = Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]));
    for (; acc < L; acc += p.every) {
      const t = acc / L;
      k.group({ x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), z: lerp(a[2], b[2], t), ry }, p.post);
    }
    acc -= L;
  }
  return k;
}
/** Tiered stand. seats: where people sit or stand, ready for Crowd. */
export function stand({ width = 16, rows = 5, roof = true, colors = [teal, yolk, coral], seed = 1 } = {}) {
  const r = rng(seed),
    D = 0.85,
    U = 0.46,
    seats = [];
  for (let j = 0; j < rows; j++)
    for (let x = -width / 2 + 0.5; x < width / 2 - 0.3; x += 0.62)
      if (r() < 0.86) seats.push({ x: x + r.range(-0.1, 0.1), y: 0.55 + j * U, z: -0.35 - j * D + r.range(-0.08, 0.08), ry: r.range(-0.2, 0.2) });
  const back = -rows * D - 0.3,
    top = 0.55 + rows * U;
  const draw = lod => k => {
    for (let j = 0; j < rows; j++) {
      k.paint(colors[j % colors.length], { gloss: 0.1 })[lod ? 'box' : 'block'](width, 0.09, 0.5, { b: 0.02, y: 0.9 + j * U, z: -0.55 - j * D });
      k.paint('#a89c8a')[lod ? 'box' : 'block'](width, 0.07, D, { b: 0.01, y: 0.48 + j * U, z: -0.42 - j * D });
      if (lod && j) continue;
      k.paint('#6b6156').box(width, 0.42, 0.04, { y: 0.08 + j * U, z: -0.02 - j * D });
    }
    const n = Math.round(width / 4);
    k.paint(STEEL, { gloss: 0.4 });
    for (let i = 0; i <= n; i++) {
      const x = -width / 2 + (i * width) / n;
      if (!lod) {
        bar(k, [x, 0.5, 0.05], [x, top, back], 0.05, 4);
        bar(k, [x, 0, back], [x, roof ? top + 2.9 : top + 1.1, back], 0.07, 5);
        bar(k, [x, 0, back], [x, 0.5, 0.05], 0.04, 4);
      } else k.box(0.1, roof ? top + 2.9 : top + 1, 0.1, { x, z: back });
      if (roof) bar(k, [x, top + 2.9, back], [x, top + 3.35, 0.9], 0.06, 4);
    }
    k.paint(chalk).box(width, 0.06, 0.06, { y: 1.35, z: 0.22 });
    for (let i = 0; i < Math.round(width / 1.78); i++)
      k.print('kanga:' + KANGA_IDS[(i * 3 + seed) % KANGA_IDS.length], 1.74, 1.05, { x: -width / 2 + 0.89 + i * 1.78, y: 0.72, z: 0.24 });
    if (roof) {
      const m = Math.round(width / 1.6);
      for (let i = 0; i < m; i++) {
        const x0 = -width / 2 - 0.3 + (i * (width + 0.6)) / m,
          x1 = x0 + (width + 0.6) / m;
        k.paint(i % 2 ? chalk : colors[0], { gloss: 0.15 });
        const a = [x0, top + 2.95, back - 0.4],
          b = [x1, top + 2.95, back - 0.4],
          c = [x1, top + 3.42, 1.2],
          d = [x0, top + 3.42, 1.2];
        k.raw([...d, ...c, ...b, ...d, ...b, ...a, ...d, ...b, ...c, ...d, ...a, ...b]);
        const mx = (x0 + x1) / 2;
        k.raw([...d, mx, top + 3.05, 1.24, ...c, ...d, ...c, mx, top + 3.05, 1.2]);
      }
    }
    k.ground(1.6, 0.4);
  };
  return {
    ...prop([
      [draw(0), 120],
      [draw(1), 700],
    ]),
    seats,
  };
}
/** Loose flags on poles for the roadside. */
export function flagPole({ print = 'flag:rally', h = 5.5 } = {}) {
  const M = structMaterial({ cloth: true }),
    draw = lod => k => {
      k.paint('#ece7da').cyl(0.03, 0.05, h, { seg: lod ? 3 : 6 });
      if (!lod) k.paint(yolk, { gloss: 0.5 }).ball(0.08, { y: h, ico: 1 });
      k.cloth(print, 1.9, 1.27, { kind: 'flag', x: 0.04, y: h - 0.72, phase: 0, seg: lod ? [3, 1] : [9, 4] });
    };
  return prop(
    [
      [draw(0), 90],
      [draw(1), 420],
    ],
    { material: M },
  );
}
/** String of pennants across span metres, centred, ends at y = 0. */
export function buntingLine({ span = 16, sag = 1.1, seed = 0 } = {}) {
  return prop([[k => k.bunting([-span / 2, 0, 0], [span / 2, 0, 0], { sag, start: seed }), 160]], { material: structMaterial({ cloth: true }) });
}

// ---------------------------------------------------------------- Pwani: the coral-stone town
export const LIME = ['#ebe4d4', '#f0eadc', '#e8dbc2', '#efd2b2', '#e6decd', '#edc9b4', '#d2dfd8', '#ecd7a2', '#f1ece0', '#eee7d8'];
const SHUTTER = [teal, '#1c7a88', '#2f86c4', '#3d7f4c', '#8a4a2a', '#d9573d', '#2b5f7a', '#b8862e'],
  ROOM = '#6b4524';
const FLOWER = [
  ['#e0317f', '#c81f6c', '#f0609f', '#ff86b8'],
  ['#ff7a3c', '#f2592a', '#ffa066', '#ffc08a'],
  ['#fbf4ea', '#ffe3ee', '#ffffff', '#f7c9dc'],
];
/** Papery blossom and leaves: loose triangles with outward normals, so a few hundred read as a soft mass. */
function petals(k, cx, cy, cz, rx, ry, rz, n, colors, r, size = 0.2, sway = 0.06) {
  const c = new THREE.Vector3(),
    u = new THREE.Vector3(),
    v = new THREE.Vector3(),
    nn = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU,
      z = r.range(-1, 1),
      q = Math.sqrt(1 - z * z),
      d = r.range(0.72, 1.05);
    nn.set(Math.cos(a) * q, z, Math.sin(a) * q);
    c.set(cx + nn.x * rx * d, cy + nn.y * ry * d, cz + nn.z * rz * d);
    nn.x += r.range(-0.5, 0.5);
    nn.y += r.range(-0.4, 0.6);
    nn.z += r.range(-0.5, 0.5);
    nn.normalize();
    u.crossVectors(Math.abs(nn.y) > 0.9 ? u.set(1, 0, 0) : up, nn).normalize();
    v.crossVectors(nn, u);
    const s = size * r.range(0.6, 1.35),
      t = r() * TAU,
      P = [],
      N = [];
    for (let j = 0; j < 3; j++) {
      const b = t + (j * TAU) / 3 + r.range(-0.3, 0.3);
      P.push(
        c.x + (u.x * Math.cos(b) + v.x * Math.sin(b)) * s,
        c.y + (u.y * Math.cos(b) + v.y * Math.sin(b)) * s,
        c.z + (u.z * Math.cos(b) + v.z * Math.sin(b)) * s,
      );
      N.push(nn.x, nn.y + 0.25, nn.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    k.paint(r.pick(colors), { sway });
    k.emit(g, {}, null);
  }
  return k;
}
/** Bougainvillea spilling over an edge at y, hanging down `drop` metres, in front of a wall facing +Z. */
export function bougainvillea(k, x, y, z, w, drop, r, lod = 0) {
  const cols = r.pick(FLOWER),
    n = lod ? 5 : 8,
    q = lod ? 7 : 44,
    leafs = ['#4c8a3e', '#3b7434', '#6aa04a'];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      X = x + r.range(-0.5, 0.5) * w * (1 - t * 0.7),
      Y = y + 0.25 - t * drop,
      s = lerp(0.62, 0.28, t) * (lod ? 1.2 : 1);
    petals(k, X + r.range(-0.2, 0.2), Y - 0.06, z + 0.02, s * 1.2, s * 0.92, s * 0.42, (q * 0.4) | 0, leafs, r, lod ? 0.36 : 0.2);
    petals(k, X, Y, z + 0.14, s * 1.1, s * 0.85, s * 0.5, q, cols, r, lod ? 0.36 : 0.125);
  }
  return k;
}
const planeAt = (k, w, h, o) => k.geo(new THREE.PlaneGeometry(w, h), o);
/** A window you can see lamplight through: brighter toward the ceiling. */
const LITS = ['#7d4a1e', '#8a5a26', '#74401c', '#8f6a34', '#6a4a3a'];
const pane = (k, w, h, o, lit, r) => {
  k.paint(lit ? r.pick(LITS) : ROOM, { glow: lit ? -r.range(4.2, 6.6) : 0 });
  return k.geo(new THREE.PlaneGeometry(w, h), {
    ...o,
    shade: (x, y, z, c) => {
      const t = clamp((y - (o.y || 0)) / h + 0.5, 0, 1);
      c.multiplyScalar(lit ? lerp(0.34, 1.15, t) : lerp(0.8, 0.5, t));
    },
  });
};
const MERLON = [
  [-0.27, 0],
  [-0.27, 0.42],
  [-0.15, 0.58],
  [0, 0.84],
  [0.15, 0.58],
  [0.27, 0.42],
  [0.27, 0],
];
function merlons(k, x0, x1, y, z, lod, gap = 0.78) {
  const n = Math.max(1, Math.round((x1 - x0) / gap));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
    if (lod) {
      k.raw([
        x - 0.27,
        y,
        z,
        x + 0.27,
        y,
        z,
        x + 0.1,
        y + 0.8,
        z,
        x - 0.27,
        y,
        z,
        x + 0.1,
        y + 0.8,
        z,
        x - 0.1,
        y + 0.8,
        z,
        x + 0.27,
        y,
        z - 0.24,
        x - 0.27,
        y,
        z - 0.24,
        x,
        y + 0.84,
        z - 0.24,
      ]);
    } else k.slab(MERLON, 0.24, { x, y, z: z - 0.24 });
  }
}
/** Palm-thatch roof on poles: w × d, eaves at y, ridge h higher. Layered skirts with ragged edges. */
export function makuti(k, w, d, y, h, { lod = 0, poles = true, over = 0.55, floor = 0 } = {}) {
  const L = lod ? 1 : 3,
    R = Math.max(0, w - d) / 2 + 0.15,
    X = w / 2 + over,
    Z = d / 2 + over;
  if (poles) {
    k.paint(OLDWOOD, { gloss: -0.3 });
    for (const x of [-1, 0, 1])
      for (const z of [-1, 1]) if (x || w > 4.5) k.cyl(0.07, 0.09, y - floor + 0.3, { x: (x * w) / 2, y: floor, z: (z * d) / 2, seg: lod ? 3 : 6 });
  }
  for (let i = 0; i < L; i++) {
    const t0 = i / L - (i ? 0.09 : 0),
      t1 = (i + 1) / L,
      up = i * 0.06,
      at = t => [lerp(X, R, t), lerp(Z, 0.04, t), y - 0.15 + h * Math.pow(t, 0.88) + up],
      [x0, z0, y0] = at(t0),
      [x1, z1, y1] = at(t1),
      v = i / 3;
    const sides = [
      [
        [-x0, z0],
        [x0, z0],
        [x1, z1],
        [-x1, z1],
      ],
      [
        [x0, z0],
        [x0, -z0],
        [x1, -z1],
        [x1, z1],
      ],
      [
        [x0, -z0],
        [-x0, -z0],
        [-x1, -z1],
        [x1, -z1],
      ],
      [
        [-x0, -z0],
        [-x0, z0],
        [-x1, z1],
        [-x1, -z1],
      ],
    ];
    for (const [a, b, c, e] of sides) {
      const l = Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / 5);
      k.panel('thatch', [a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [e[0], y1, e[1]], {
        crop: [0, v * 0.5, l, v * 0.5 + 0.45],
        color: ['#cbb594', '#e0cba8', '#efdcba'][i] || '#e0cba8',
      });
      if (!lod)
        k.panel('thatch', [a[0], y0 - 0.28, a[1]], [b[0], y0 - 0.28, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]], {
          crop: [0, 0.02, l, 0.19],
          color: '#a08a66',
        });
    }
  }
  k.paint('#b59d74').block(R * 2 + 0.5, 0.22, 0.34, { b: 0.08, y: y + h + (lod ? -0.2 : 0.02) });
  if (!lod) {
    k.paint('#3a2c1c');
    k.raw([-X, y - 0.2, -Z, X, y - 0.2, -Z, X, y - 0.2, Z, -X, y - 0.2, -Z, X, y - 0.2, Z, -X, y - 0.2, Z]);
  }
  return k;
}
/** Striped awning over an opening, facing +Z. */
export function awning(k, w, depth, y, c1, c2, { drop = 0.55, lod = 0 } = {}) {
  const n = Math.max(3, Math.round(w / 0.5));
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + (i * w) / n,
      b = a + w / n,
      m = (a + b) / 2;
    k.paint(i % 2 ? c2 : c1, { sway: 0 });
    k.raw([a, y - drop, depth, b, y - drop, depth, b, y, 0.02, a, y - drop, depth, b, y, 0.02, a, y, 0.02], { crease: 5 });
    if (lod) continue;
    k.raw([a, y - drop, depth, m, y - drop - 0.24, depth + 0.02, b, y - drop, depth]);
    k.paint(mix(i % 2 ? c2 : c1, '#3a2c20', 0.45));
    k.raw(
      [a, y - drop - 0.01, depth, b, y - 0.01, 0.02, b, y - drop - 0.01, depth, a, y - drop - 0.01, depth, a, y - 0.01, 0.02, b, y - 0.01, 0.02],
      { crease: 5 },
    );
  }
  if (!lod) {
    k.paint(TIMBER);
    for (const s of [-1, 1]) bar(k, [s * (w / 2 - 0.08), y - drop, depth - 0.05], [s * (w / 2 - 0.08), y - drop - 0.75, 0.02], 0.025, 4);
  }
  return k;
}
/** Heap of round goods in a shallow basket. */
export function basket(k, x, y, z, color, r, { rad = 0.34, lod = 0, n = 9 } = {}) {
  k.paint('#b98a4e', { gloss: -0.3 }).lathe(
    [
      [rad * 0.72, 0],
      [rad, 0.2],
      [rad * 1.05, 0.22],
      [rad * 0.93, 0.18],
    ],
    { x, y, z, seg: lod ? 6 : 10 },
  );
  if (lod) {
    k.paint(color).ball(rad * 0.85, { x, y: y + 0.16, z, seg: 6, rows: 4, s: [1, 0.6, 1] });
    return;
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      q = Math.sqrt(i / n) * rad * 0.74;
    k.paint(color, { jitter: 0.16, gloss: 0.2 }).ball(0.105, {
      x: x + Math.cos(a) * q,
      y: y + 0.27 - (q / rad) ** 2 * 0.1,
      z: z + Math.sin(a) * q,
      ico: 0,
    });
  }
}
/** Clay water jar. */
export const jar = (k, x, y, z, s = 1, lod = 0, color = '#b5623a') =>
  k.paint(color, { gloss: -0.35, jitter: 0.12 }).lathe(
    [
      [0.05, 0],
      [0.16, 0.02],
      [0.29, 0.24],
      [0.31, 0.42],
      [0.22, 0.6],
      [0.12, 0.7],
      [0.12, 0.78],
      [0.17, 0.82],
      [0.13, 0.83],
      [0.09, 0.76],
    ],
    { x, y, z, s, seg: lod ? 6 : 12 },
  );
const lantern = (k, x, y, z, s = 1, lod = 0) =>
  k.group({ x, y, z, s }, () => {
    if (!lod) {
      k.paint('#7a5a2a', { gloss: 0.55 })
        .cone(0.13, 0.12, { y: 0.18, seg: 6 })
        .cyl(0.11, 0.08, 0.04, { y: -0.2, seg: 6 })
        .torus(0.035, 0.01, { y: 0.33, seg: 6, sides: 3 });
    }
    k.paint('#ff9d3c', { glow: -4.6 }).cyl(0.1, 0.075, 0.34, { y: -0.16, seg: 6 });
  });

/** Swahili town house. Same seed, same house. opts: w, d, storeys, wall, shutter, shop, balcony, crown ('crenel'|'plain'|'posts'), thatch, flowers. */
export function house(o = {}) {
  const seed = o.seed ?? 1,
    r0 = rng(seed * 7919 + 13),
    w = o.w ?? r0.pick([6.4, 7.4, 8.4, 9.6]),
    d = o.d ?? r0.range(8, 11),
    n = o.storeys ?? r0.pick([2, 2, 3]),
    sh = r0.range(3.15, 3.45),
    H = n * sh,
    nb = Math.max(2, Math.round(w / 2.35)),
    bw = w / nb,
    wall = o.wall ?? r0.pick(LIME),
    shut = o.shutter ?? r0.pick(SHUTTER),
    kind = r0.pick(['flat', 'flat', 'pointed', 'round', 'cusp']);
  const shop = o.shop ?? r0.chance(0.34),
    door = shop ? (r0.chance(0.5) ? 0 : nb - 1) : r0.int(0, nb - 1),
    balc = o.balcony ?? r0.pick([null, null, 'one', 'wide', 'one']),
    crown = o.crown ?? r0.pick(['crenel', 'crenel', 'plain', 'posts']),
    thatch = o.thatch ?? r0.chance(0.3),
    flowers = o.flowers ?? r0.chance(0.4),
    band = r0.chance(0.6),
    balBay = r0.int(0, nb - 1),
    balStorey = 1,
    dado = r0.chance(0.35) ? r0.pick([teal, '#e2a05a', '#c96a4a', '#7fb0a8']) : null,
    awn = r0.pick([
      [red, chalk],
      [teal, chalk],
      [yolk, chalk],
      [coral, cream],
    ]),
    sign = r0.pick([
      'mama-pima',
      'samaki',
      'vitambaa',
      'madafu',
      'duka-usiku',
      'mbogamboga',
      'kahawa-tamu',
      'kinyozi',
      'mandazi',
      'picha',
      'salon-zuri',
      'baiskeli',
      'dawa',
      'vitabu',
      'barafu',
      'hoteli-jirani',
    ]),
    goods =
      {
        'mama-pima': 'cafe',
        samaki: 'goods',
        vitambaa: 'cloth',
        madafu: 'fruit',
        mbogamboga: 'fruit',
        'kahawa-tamu': 'cafe',
        kinyozi: 'barber',
        mandazi: 'cafe',
        'salon-zuri': 'salon',
        'hoteli-jirani': 'cafe',
      }[sign] || 'goods';
  const X = i => -w / 2 + (i + 0.5) * bw;
  const draw = lod => k => {
    const r = rng(seed * 31 + 7),
      P = { gloss: -1, tint: 1 },
      holes = [],
      fill = [],
      W2 = w / 2,
      c = 0.09;
    for (let f = 0; f < n; f++)
      for (let i = 0; i < nb; i++) {
        const x = X(i),
          y = f * sh;
        if (!f) {
          if (i === door) {
            holes.push(archPts(x, 0, 1.42, 2.72, kind === 'flat' ? 'cusp' : kind, 8));
            fill.push(['door', x, 0]);
          } else if (shop && Math.abs(i - door) >= 1) {
            const q = Math.min(bw - 0.5, 2);
            holes.push(archPts(x, 0.85, q, 1.75, 'flat'));
            fill.push(['shop', x, 0.85, q, 1.75]);
          } else {
            const q = 0.62;
            holes.push(archPts(x, 1.55, q, 0.95, kind === 'flat' ? 'flat' : 'pointed', 5));
            fill.push(['small', x, 1.55, q, 0.95]);
          }
        } else {
          const out = balc && f === balStorey && (balc === 'wide' || i === balBay),
            q = out ? 1.05 : 0.92,
            h = out ? 2.25 : 1.62,
            y0 = y + (out ? 0.12 : 0.82);
          holes.push(archPts(x, y0, q, h, kind, 5));
          fill.push([out ? 'french' : 'win', x, y0, q, h]);
        }
      }
    k.paint(wall, P);
    if (lod < 1) {
      k.wall(
        [
          [-W2 + c, -0.8],
          [W2 - c, -0.8],
          [W2 - c, H],
          [-W2 + c, H],
        ],
        holes,
        { deep: 0.36, bevel: 0.045 },
      );
    } else
      k.wall(
        [
          [-W2 + c, -0.8],
          [W2 - c, -0.8],
          [W2 - c, H],
          [-W2 + c, H],
        ],
        [],
      );
    for (const s of [-1, 1]) {
      k.paint(wall, P);
      const a = [s * (W2 - c), 0],
        b = [s * W2, -c],
        pos = [a[0], -0.8, a[1], b[0], -0.8, b[1], b[0], H, b[1], a[0], -0.8, a[1], b[0], H, b[1], a[0], H, a[1]],
        nor = [0, 0, 1, s, 0, 0, s, 0, 0, 0, 0, 1, s, 0, 0, 0, 0, 1],
        g = new THREE.BufferGeometry();
      if (s < 0)
        for (const q of [pos, nor])
          for (let i = 0; i < 18; i += 9) for (let j = 0; j < 3; j++) [q[i + 3 + j], q[i + 6 + j]] = [q[i + 6 + j], q[i + 3 + j]];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      k.geo(g);
      k.group({ x: s * W2, z: -(d + c) / 2, ry: (s * Math.PI) / 2 }, () => {
        const hs = [];
        if (!lod) for (let f = 1; f < n; f++) for (const q of [-0.27, 0.2]) if (r.chance(0.8)) hs.push([q * d, f * sh + 0.95]);
        k.paint(wall, P).wall(
          [
            [-(d - c) / 2, -0.8],
            [(d - c) / 2, -0.8],
            [(d - c) / 2, H],
            [-(d - c) / 2, H],
          ],
          hs.map(q => archPts(q[0], q[1], 0.7, 1.25, kind === 'flat' ? 'flat' : 'pointed', 4)),
          { deep: 0.3 },
        );
        for (const q of hs) pane(k, 0.72, 1.27, { x: q[0], y: q[1] + 0.63, z: -0.29 }, r.chance(0.5), r);
      });
    }
    k.paint(wall, P);
    k.group({ z: -d, ry: Math.PI }, () => planeAt(k, w, H + 0.8, { y: H / 2 - 0.4 }));
    k.paint('#cfc4ae', { gloss: -0.8 });
    k.raw([-W2, H, 0, W2, H, 0, W2, H, -d, -W2, H, 0, W2, H, -d, -W2, H, -d]);
    // parapet and mouldings
    const ph = crown === 'plain' ? 0.85 : crown === 'posts' ? 0.6 : 0.42,
      t = 0.26,
      B = lod > 1 ? 'box' : 'block';
    k.paint(wall, P);
    k[B](w + 0.16, ph + 0.08, t, { b: 0.04, y: H - 0.08, z: -t / 2 + 0.08 });
    k[B](w + 0.16, ph + 0.08, t, { b: 0.04, y: H - 0.08, z: -d + t / 2 - 0.08 });
    for (const s of [-1, 1]) k[B](t, ph + 0.08, d - 0.1, { b: 0.04, x: s * (W2 - t / 2 + 0.08), y: H - 0.08, z: -d / 2 });
    if (band && lod < 2) for (let f = 1; f < n; f++) k[lod ? 'box' : 'block'](w + 0.1, 0.13, 0.12, { b: 0.03, y: f * sh - 0.02, z: 0.03 });
    if (crown === 'crenel' && lod < 2) {
      merlons(k, -W2, W2, H + ph, 0.08, lod);
      if (!lod)
        for (const s of [-1, 1]) k.group({ x: s * (W2 + 0.08), z: -d / 2, ry: (s * Math.PI) / 2 }, () => merlons(k, -d / 2, d / 2, H + ph, 0, 1));
    }
    if (crown === 'posts' && lod < 2)
      for (let i = 0; i <= nb; i++) {
        k.block(0.36, ph + 0.45, 0.36, { b: 0.05, x: -W2 + i * bw, y: H, z: -0.05 });
        if (!lod) k.ball(0.19, { x: -W2 + i * bw, y: H + ph + 0.57, z: -0.05, seg: 6, rows: 3 });
      }
    if (dado && lod < 2) {
      k.paint(dado, { gloss: -0.9 });
      const dx = X(door);
      for (const [a, b] of [
        [-W2 - 0.012, dx - 0.72],
        [dx + 0.72, W2 + 0.012],
      ])
        if (b - a > 0.3) planeAt(k, b - a, shop ? 0.8 : 1.1, { x: (a + b) / 2, y: shop ? 0.4 : 0.55, z: 0.018 });
    }
    // what is in the openings
    for (const [q, x, y, ww, hh] of fill) {
      const lit = r.chance(0.6);
      if (q === 'door') {
        if (lod > 1) {
          k.print('door', 1.3, 2.4, { x, y: 1.2, z: 0.04 });
          continue;
        }
        k.print('door', 1.44, 2.2, { x, y: 1.1, z: lod ? 0.03 : -0.2 });
        if (!lod) {
          k.print('lattice', 1.44, 0.62, { x, y: 2.48, z: -0.21, crop: [0, 0, 1, 0.45] });
          k.paint('#5a3118');
          for (const s of [-1, 1])
            (k.block(0.2, 2.3, 0.16, { b: 0.02, x: x + s * 0.86, z: 0.05 }),
              k.print('carved', 2.2, 0.17, { x: x + s * 0.86, y: 1.15, z: 0.135, rz: Math.PI / 2, crop: [0, 0, 1, 1] }));
          k.block(2.05, 0.34, 0.2, { b: 0.03, x, y: 2.82, z: 0.05 });
          k.print('carved', 1.95, 0.28, { x, y: 2.99, z: 0.155 });
          k.paint('#cbbfa8', { gloss: -0.8 }).block(1.9, 0.18, 0.62, { b: 0.04, x, z: 0.3 });
          lantern(k, x + 1.18, 2.35, 0.24);
          bar(k.paint('#3a2c20'), [x + 1.18, 2.62, 0], [x + 1.18, 2.62, 0.26], 0.02, 4);
        }
      } else if (q === 'shop') {
        k.print('in:' + goods, ww + 0.04, hh + 0.04, { x, y: y + hh / 2, z: lod ? 0.02 : -0.32, glow: -1.1 });
        if (!lod) {
          k.paint(TIMBER, { gloss: -0.2 }).block(ww + 0.16, 0.09, 0.5, { b: 0.02, x, y: y - 0.09, z: 0.05 });
          if (goods === 'fruit')
            for (let i = 0; i < 3; i++)
              basket(k, x - 0.6 + i * 0.6, y, 0.1, r.pick(['#f58f1e', '#d8301f', '#f7c52b', '#7fae2e']), r, { rad: 0.24, n: 6 });
        }
      } else {
        pane(k, ww + 0.02, hh + 0.02, { x, y: y + hh / 2, z: lod ? 0.022 : -0.33 }, lit, r);
        if (lod > 1) continue;
        if (!lod) {
          k.paint('#2e2119');
          if (q !== 'french') {
            for (const s of [-0.25, 0, 0.25]) planeAt(k, 0.035, hh - 0.12, { x: x + s * ww, y: y + hh / 2 - 0.05, z: -0.16 });
            for (const s of [0.3, 0.62]) planeAt(k, ww, 0.035, { x, y: y + hh * s, z: -0.155 });
            k.paint(wall, { gloss: -0.7, tint: 1 }).box(ww + 0.34, 0.1, 0.2, { x, y: y - 0.1, z: 0.07 });
          }
        }
        if (q !== 'small') {
          const lw = ww * 0.54,
            shy = kind === 'flat' ? hh : hh - ww * 0.35;
          for (const s of [-1, 1]) {
            const open = r.chance(0.8) ? 0 : r.range(0.5, 1.3);
            k.group({ x: x + s * (ww / 2 + 0.02), y, z: 0.035, ry: -s * open }, () => {
              k.print('louvre', lw, shy, { x: (s * lw) / 2, y: shy / 2, z: 0.03, color: shut });
              if (!lod) {
                k.paint(mix(shut, '#000000', 0.35));
                planeAt(k, 0.05, shy, { x: s * lw, y: shy / 2, z: 0, ry: (s * Math.PI) / 2 });
                planeAt(k, lw, 0.05, { x: (s * lw) / 2, y: shy, z: 0, rx: -Math.PI / 2 });
                if (open) planeAt(k, lw, shy, { x: (s * lw) / 2, y: shy / 2, z: 0.0, ry: Math.PI });
              }
            });
          }
        }
      }
    }
    if (shop && lod < 2) {
      const xs = [...Array(nb).keys()].filter(i => i !== door).map(X),
        a = Math.min(...xs) - bw / 2 + 0.2,
        b = Math.max(...xs) + bw / 2 - 0.2;
      k.group({ x: (a + b) / 2 }, () => {
        awning(k, b - a, 1.25, sh - 0.28, awn[0], awn[1], { lod });
        const sw = Math.min(b - a + 0.3, 0.95 * aspectOf('shop:' + sign)),
          hh = sw / aspectOf('shop:' + sign);
        if (!lod) k.paint('#4a2f1c').block(sw + 0.12, hh + 0.12, 0.06, { b: 0.02, y: sh + 0.12, z: 0.05 });
        k.print('shop:' + sign, sw, hh, { y: sh + 0.18 + hh / 2, z: 0.085, glow: -0.8 });
      });
    }
    // balcony
    if (balc && lod < 2) {
      const a = balc === 'wide' ? 0 : X(balBay),
        bwid = balc === 'wide' ? w - 0.7 : 1.95,
        y = balStorey * sh,
        D = 1.05;
      k.paint('#6b4427', { gloss: -0.2 })[lod ? 'box' : 'block'](bwid, 0.13, D, { b: 0.02, x: a, y: y - 0.02, z: D / 2 });
      const np = Math.max(1, Math.round(bwid / 1));
      for (let i = 0; i < np; i++)
        k.print('lattice', bwid / np, 0.95, { x: a - bwid / 2 + ((i + 0.5) * bwid) / np, y: y + 0.6, z: D, crop: [0, 0, 1, 0.92] });
      for (const s of [-1, 1]) k.print('lattice', D, 0.95, { x: a + (s * bwid) / 2, y: y + 0.6, z: D / 2, ry: (s * Math.PI) / 2 });
      if (!lod) {
        k.paint('#7d4f2c');
        k.block(bwid + 0.08, 0.08, 0.1, { b: 0.02, x: a, y: y + 1.07, z: D });
        for (let i = 0; i <= np; i++) {
          const x = a - bwid / 2 + (i * bwid) / np;
          k.box(0.09, 2.35, 0.09, { x, y, z: D - 0.02 });
          k.slab(
            [
              [0, 0],
              [0, -0.72],
              [0.12, -0.5],
              [0.6, -0.08],
              [0.85, 0],
            ],
            0.1,
            { x: x + 0.05, y: y - 0.02, ry: -Math.PI / 2 },
          );
        }
        for (let i = 0; i < np; i++)
          k.print('lattice', bwid / np - 0.1, 0.4, { x: a - bwid / 2 + ((i + 0.5) * bwid) / np, y: y + 2.14, z: D - 0.02, crop: [0, 0, 1, 0.4] });
      }
      k.paint(mix('#9a5a3a', shut, 0.12), { gloss: -0.6 });
      const y2 = y + 2.36;
      k.raw([
        a - bwid / 2 - 0.15,
        y2,
        D + 0.22,
        a + bwid / 2 + 0.15,
        y2,
        D + 0.22,
        a + bwid / 2 + 0.15,
        y2 + 0.42,
        0,
        a - bwid / 2 - 0.15,
        y2,
        D + 0.22,
        a + bwid / 2 + 0.15,
        y2 + 0.42,
        0,
        a - bwid / 2 - 0.15,
        y2 + 0.42,
        0,
      ]);
      k.paint('#4a3020');
      k.raw([
        a - bwid / 2 - 0.15,
        y2 - 0.03,
        D + 0.22,
        a + bwid / 2 + 0.15,
        y2 + 0.39,
        0,
        a + bwid / 2 + 0.15,
        y2 - 0.03,
        D + 0.22,
        a - bwid / 2 - 0.15,
        y2 - 0.03,
        D + 0.22,
        a - bwid / 2 - 0.15,
        y2 + 0.39,
        0,
        a + bwid / 2 + 0.15,
        y2 + 0.39,
        0,
      ]);
    }
    // stone bench, jars, roof life
    if (!lod && !shop) {
      const dx = X(door);
      for (const [a, b] of [
        [-W2 + 0.15, dx - 1.15],
        [dx + 1.6, W2 - 0.15],
      ])
        if (b - a > 0.9) k.paint(mix(wall, '#cbb999', 0.35), { gloss: -0.9 }).block(b - a, 0.46, 0.46, { b: 0.07, x: (a + b) / 2, z: 0.22 });
      if (r.chance(0.6)) jar(k, -W2 + 0.5, 0.45, 0.28, 0.62);
    }
    if (thatch && lod < 2)
      k.group({ x: r.range(-0.12, 0.12) * w, z: -d * 0.55 }, () => makuti(k, w * 0.62, d * 0.5, H + 2.5, 1.7, { lod, floor: H }));
    else if (thatch) k.paint('#c2a878').cyl(0.3, w * 0.42, 1.6, { y: H + 2.3, z: -d * 0.55, seg: 4, ry: Math.PI / 4 });
    else if (lod < 1) {
      k.paint('#2a2c33', { gloss: 0.1 }).cyl(0.55, 0.55, 1.15, { x: W2 - 1.4, y: H + 0.5, z: -d * 0.7, seg: 10 });
      k.cone(0.55, 0.2, { x: W2 - 1.4, y: H + 1.65, z: -d * 0.7, seg: 10 });
      k.paint(CONC).box(1.2, 0.5, 1.2, { x: W2 - 1.4, y: H, z: -d * 0.7 });
      const a = [-W2 + 0.6, H + 1.9, -1.1],
        b = [W2 - 2.4, H + 1.9, -1.1];
      k.paint(OLDWOOD);
      for (const q of [a, b]) bar(k, [q[0], H, q[2]], q, 0.035, 4);
      k.paint('#ddd').cable(a, b, 0.12, 0.012);
      const q = Math.floor((b[0] - a[0]) / 1.05);
      for (let i = 0; i < q; i++)
        k.print(r.pick(['kanga:' + r.pick(KANGA_IDS), 'kikoi', 'white']), 0.85, r.range(0.6, 1), {
          x: a[0] + 0.55 + i * 1.05,
          y: H + 1.36,
          z: -1.1,
          two: true,
          thick: 0.01,
          sway: 0.12,
        });
    }
    if (flowers && lod < 2) bougainvillea(k, (r.chance(0.5) ? -1 : 1) * (W2 - 0.9), H + ph * 0.6, 0.1, 1.7, r.range(2.2, 4.2), r, lod);
  };
  return prop(
    [
      [draw(0), 75],
      [draw(1), 230],
      [draw(2), 1200],
    ],
    { front: w, storeys: n, roof: H, open: !thatch },
  );
}
/** A room built over the street. The road passes along Z through an opening span wide and clear high. */
export function streetArch({ span = 15, clear = 7.2, depth = 3.6, seed = 1, wall = null } = {}) {
  const r0 = rng(seed + 90),
    W = wall || r0.pick(LIME),
    kind = r0.pick(['pointed', 'seg', 'cusp']),
    pw = 1.5,
    X = span / 2 + pw,
    H = clear + 3.9,
    shut = r0.pick(SHUTTER),
    P = { gloss: -1 };
  const draw = lod => k => {
    const r = rng(seed * 13),
      nb = Math.round(span / 2.6),
      v0 = k.P.length / 3;
    for (const s of [0, 1])
      k.group({ ry: s * Math.PI }, () =>
        k.group({ z: depth / 2 }, () => {
          const holes = [archPts(0, -0.8, span, clear + 0.8, kind, lod ? 8 : 16)],
            xs = Array.from({ length: nb }, (_, i) => -span / 2 + ((i + 0.5) * span) / nb);
          if (!lod) for (const x of xs) holes.push(archPts(x, clear + 1.25, 0.85, 1.6, 'pointed', 5));
          k.paint(W, P).wall(
            [
              [-X, -1.4],
              [X, -1.4],
              [X, H],
              [-X, H],
            ],
            holes,
            { deep: depth / 2, bevel: 0.08 },
          );
          k.paint(mix(W, '#c9b795', 0.45), { gloss: -0.8 });
          const arc = holes[0].slice(1, -1).map(([x, y]) => [x * (1 + 0.5 / span), y + 0.12, 0.05]);
          if (!lod) k.tube(arc, 0.13, { seg: arc.length - 1, sides: 5, straight: true, cap: false });
          k.paint(W, P)[lod ? 'box' : 'block'](X * 2 + 0.2, 0.16, 0.2, { b: 0.04, y: clear + 0.78, z: 0.04 });
          for (const x of xs) {
            pane(k, 0.9, 1.62, { x, y: clear + 2.05, z: lod ? 0.02 : -0.4 }, r.chance(0.6), r);
            for (const q of [-1, 1]) k.print('louvre', 0.46, 1.35, { x: x + q * 0.68, y: clear + 1.95, z: 0.04, color: shut });
          }
          k.paint(W, P)[lod ? 'box' : 'block'](X * 2 + 0.2, 0.5, 0.3, { b: 0.05, y: H - 0.1, z: -0.08 });
          if (!lod) merlons(k, -X, X, H + 0.38, 0.06, 0);
        }),
      );
    k.paint('#cfc4ae', { gloss: -0.8 }).box(X * 2, 0.1, depth, { y: H - 0.1 });
    k.paint(W, P);
    for (const s of [-1, 1]) k.group({ x: s * X, ry: (s * Math.PI) / 2 }, () => planeAt(k, depth, H + 0.8, { y: H / 2 - 0.4 }));
    for (const x of [-span / 4, span / 4]) {
      k.lamplight(x, clear - 1.4, 0, { r: 2.6, k: 1.2, from: v0 });
      if (lod) continue;
      bar(k.paint(DARK), [x, clear + 0.3, 0], [x, clear - 0.9, 0], 0.015, 3);
      lantern(k, x, clear - 1.2, 0, 1.6);
    }
  };
  return {
    ...prop([
      [draw(0), 130],
      [draw(1), 900],
    ]),
    opening: { w: span, h: clear, depth },
  };
}
/** The big ochre fort. The road runs along Z through an arch; the outside faces +Z. gate: [width, height] of the arch. wing: length of the walls on each side. foot: how far the walls go down below the road. Returns { group, gate }. */
export function fort({ wing = 34, seed = 3, gate: [GW, GH] = [18, 9], foot = 1.4 } = {}) {
  const k = new PaintKit(),
    c = new PaintKit(),
    r = rng(seed),
    O = '#d18a45',
    O2 = '#bf7636',
    S = '#e8bd84',
    P = { gloss: -1 },
    e = GW / 2 - 9,
    u = GH - 9,
    D = 13,
    X = 15.5 + e,
    H = 13.4 + u,
    F = -Math.max(1.4, foot),
    gate = archPts(0, -0.8, GW, GH + 0.8, 'seg', 18);
  for (const s of [0, 1])
    k.group({ z: s ? -D : 0, ry: s * Math.PI }, () => {
      k.paint(O, P).wall(
        [
          [-X, F],
          [X, F],
          [X, H],
          [-X, H],
        ],
        [gate, ...[-12 - e, 12 + e].map(x => archPts(x, 6, 0.7, 1.9, 'pointed', 5))],
        { deep: 0.7, bevel: 0.14 },
      );
      for (const x of [-12 - e, 12 + e]) (k.paint('#2a1408'), planeAt(k, 0.8, 2, { x, y: 7, z: -0.5 }));
      const n = gate.length - 1,
        A = (i, g) => {
          const [x, y] = gate[i],
            l = Math.hypot(x, y - 4.5) || 1;
          return [x + (x / l) * g, y + (y > 6 ? ((y - 4.5) / l) * g : 0)];
        };
      for (let i = 1; i < n - 1; i++) {
        const a = A(i, 0.16),
          b = A(i + 1, 0.16),
          e = A(i, 1.05),
          f = A(i + 1, 1.05);
        k.paint(i % 2 ? S : O2, { gloss: -0.9 });
        k.raw(
          [
            a[0],
            a[1],
            0.14,
            b[0],
            b[1],
            0.14,
            f[0],
            f[1],
            0.14,
            a[0],
            a[1],
            0.14,
            f[0],
            f[1],
            0.14,
            e[0],
            e[1],
            0.14,
            e[0],
            e[1],
            0.14,
            f[0],
            f[1],
            0.14,
            f[0],
            f[1],
            0,
            e[0],
            e[1],
            0.14,
            f[0],
            f[1],
            0,
            e[0],
            e[1],
            0,
          ],
          { crease: 5 },
        );
      }
      k.paint(S, { gloss: -0.8 }).block(X * 2 + 0.3, 0.42, 0.5, { b: 0.1, y: 10.9 + u, z: 0.05 });
      k.paint(O, P).block(X * 2 + 0.3, 0.7, 0.9, { b: 0.08, y: H - 0.15, z: -0.3 });
      merlonsBig(k, -X, X, H + 0.5, 0.14, 1.7);
    });
  // tunnel: rings of vertices so the light can pool under the lamps
  const tun = k.P.length / 3;
  {
    const n = 8,
      pos = [],
      col = z => 0.3 + 0.7 * Math.pow(Math.abs(z / (D / 2)), 2.2);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < gate.length - 1; i++) {
        const z0 = -0.7 - (j * (D - 1.4)) / n,
          z1 = -0.7 - ((j + 1) * (D - 1.4)) / n,
          a = gate[i],
          b = gate[i + 1];
        pos.push(a[0], a[1], z0, b[0], b[1], z1, b[0], b[1], z0, a[0], a[1], z0, a[0], a[1], z1, b[0], b[1], z1);
      }
    k.paint(O, { gloss: -0.7 }).raw(pos, {
      crease: 45,
      shade: (x, y, z, q) => {
        const w = col(z + D / 2),
          lamp = Math.max(0, 1 - Math.abs(Math.abs(z + D / 2) - 2.6) / 2.4);
        q.multiplyScalar(w);
        q.r += 0.2 * lamp;
        q.g += 0.075 * lamp;
        q.b += 0.012 * lamp;
      },
    });
  }
  const xl = GW * 0.278;
  for (const x of [-xl, xl])
    for (const z of [-3.9, -9.1]) {
      bar(k.paint(DARK), [x, 9.2 + u, z], [x, 7.2 + u, z], 0.025, 3);
      k.paint('#ff9d3c', { glow: 1.3 }).cyl(0.22, 0.16, 0.6, { x, y: 6.55 + u, z, seg: 6 });
      k.paint('#ff9d3c', { glow: -3 }).cyl(0.225, 0.165, 0.5, { x, y: 6.6 + u, z, seg: 6 });
      k.paint('#3a2a1a', { gloss: 0.3 }).cone(0.3, 0.24, { x, y: 7.13 + u, z, seg: 6 });
    }
  for (const s of [-1, 1]) {
    k.group({ x: s * (GW / 2 - 0.22), z: -4.4, ry: (-s * Math.PI) / 2 }, () => {
      k.paint('#4a2814').block(5.6, 7.2, 0.3, { b: 0.05 });
      for (const x of [-1.38, 1.38]) for (const y of [1.8, 5.3]) k.print('door', 2.6, 3.3, { x, y, z: 0.17 });
      k.paint(DARK, { gloss: 0.4 });
      for (const y of [0.6, 3.55, 6.7]) k.block(5.7, 0.22, 0.1, { b: 0.03, y: y - 0.1, z: 0.18 });
    });
    for (const z of [-3.9, -9.1]) k.lamplight(s * xl, 6.6 + u, z, { r: 3.6, k: 1.05, from: tun });
    k.paint(O, P);
    k.raw(s > 0 ? [X, F, 0, X, F, -D, X, H, -D, X, F, 0, X, H, -D, X, H, 0] : [-X, F, 0, -X, H, -D, -X, F, -D, -X, F, 0, -X, H, 0, -X, H, -D]);
  }
  k.paint('#b98a55', { gloss: -0.8 }).box(X * 2, 0.1, D, { y: H - 0.1, z: -D / 2 });
  // round bastions with sentry turrets
  const bast = (x, z, R, h) =>
    k.group({ x, z }, () => {
      k.paint(O, P).lathe(
        [
          [R + 1.5 - (F + 1) * 0.1, Math.min(-1.01, F)],
          [R + 1.5, -1],
          [R + 0.7, h * 0.5],
          [R + 0.15, h * 0.82],
          [R + 0.55, h * 0.84],
          [R + 0.6, h * 0.875],
          [R + 0.1, h * 0.9],
          [R + 0.05, h],
          [R - 0.75, h],
          [R - 0.8, h - 0.6],
          [0, h - 0.62],
        ],
        { seg: 28 },
      );
      const n = Math.round(R * 2.6);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        k.group({ ry: a }, () =>
          k.slab(
            [
              [-0.62, 0],
              [-0.62, 0.8],
              [-0.4, 1.05],
              [0, 1.35],
              [0.4, 1.05],
              [0.62, 0.8],
              [0.62, 0],
            ],
            0.6,
            { y: h - 0.05, z: R - 0.62, bevel: 0.05 },
          ),
        );
      }
      k.paint('#23180f');
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.42;
        k.group({ ry: a }, () => {
          planeAt(k, 0.9, 0.7, { y: h * 0.66, z: R + 0.62 });
        });
      }
    });
  for (const s of [-1, 1]) {
    bast(s * (21.5 + e), 1.5, 6.6, 12.6);
    k.group({ x: s * (21.5 + e), z: 1.5 }, () => {
      for (const a of [-0.42, 0, 0.42])
        k.group({ ry: a + s * 0.42 }, () => {
          k.paint('#2c2f34', { gloss: 0.45 })
            .cyl(0.17, 0.26, 2, { y: 8.35, z: 6.2, rx: Math.PI / 2 - 0.04, seg: 9 })
            .torus(0.2, 0.06, { y: 8.28, z: 8.15, seg: 10, sides: 4 });
        });
      k.paint(chalk).cyl(0.05, 0.08, 6, { y: 12, seg: 6 });
      c.cloth(s < 0 ? 'flag:rally' : 'flag:teal', 3.6, 2.4, { kind: 'flag', x: s * (21.5 + e) + 0.08, y: 16.7, z: 1.5, seg: [12, 5] });
    });
    // curtain walls, battered, with a walk along the top
    const x0 = 27 + e,
      x1 = 27 + e + wing,
      h = 9.6;
    k.paint(O, P);
    const f = (a, b, z0, z1, y0, y1) =>
      s > 0
        ? [a, y0, z0, b, y0, z0, b, y1, z1, a, y0, z0, b, y1, z1, a, y1, z1]
        : [-b, y0, z0, -a, y0, z0, -a, y1, z1, -b, y0, z0, -a, y1, z1, -b, y1, z1];
    k.raw(f(x0, x1, 1.2, 0.2, -1, h));
    if (F < -1.4) k.raw(f(x0, x1, 1.2 - (F + 1) * 0.1, 1.2, F, -1));
    k.group({ z: -3.4, ry: Math.PI }, () => planeAt(k, wing, h - F, { x: (-s * (x0 + x1)) / 2, y: (h + F) / 2 }));
    k.paint('#b98a55', { gloss: -0.8 });
    k.box(wing, 0.1, 3.4, { x: (s * (x0 + x1)) / 2, y: h - 0.1, z: -1.7 });
    k.paint(S, { gloss: -0.8 }).block(wing, 0.34, 0.4, { b: 0.08, x: (s * (x0 + x1)) / 2, y: h - 1.3, z: 0.34 });
    k.paint(O, P);
    k.group({ x: (s * (x0 + x1)) / 2 }, () => merlonsBig(k, -wing / 2, wing / 2, h - 0.05, 0.2, 1.9));
    for (let i = 0; i < 4; i++) {
      k.paint('#2a1408');
      planeAt(k, 0.5, 1.5, { x: s * (x0 + 4 + (i * (wing - 8)) / 3), y: 5.2, z: 0.72, rx: -0.1 });
    }
    bast(s * (x1 + 4), 0, 5.6, 11);
    c.cloth('kanga:' + (s < 0 ? 'haraka' : 'bahari'), 3.1, 5.2, {
      rot: true,
      heavy: 0.8,
      x: s * (12.2 + e),
      y: 10.6 + u,
      z: 0.7,
      seg: [7, 12],
      phase: s,
    });
    k.paint(TIMBER).cyl(0.08, 0.08, 3.6, { rz: Math.PI / 2, x: s * (12.2 + e) + 1.8, y: 10.62 + u, z: 0.66, seg: 6 });
  }
  k.paint(S, { gloss: -0.6 }).cyl(1.55, 1.7, 0.4, { y: 11.95 + u, z: 0.1, rx: Math.PI / 2, seg: 26 });
  k.disc('emblem', 1.36, { y: 11.95 + u, z: 0.52, fill: 0.485, sides: 26, color: '#fff2dc', glow: -0.5 });
  k.shade((x, y, z, nx, ny, nz, q) => {
    if (Math.abs(x) > GW / 2 + 0.1 || Math.abs(z + D / 2) > D / 2 - 0.2) q.multiplyScalar(0.74 + 0.26 * smooth(-0.5, 3.4, y));
  });
  const g = new THREE.Group();
  g.name = 'fort';
  g.add(solid(k.build()), solid(c.build(), structMaterial({ cloth: true })));
  return { group: g, gate: { w: GW, h: GH, depth: D }, triangles: k.triangles + c.triangles };
}
function merlonsBig(k, x0, x1, y, z, gap) {
  const n = Math.max(1, Math.round((x1 - x0) / gap));
  for (let i = 0; i < n; i++)
    k.slab(
      [
        [-0.55, 0],
        [-0.55, 0.8],
        [-0.34, 1.02],
        [0, 1.3],
        [0.34, 1.02],
        [0.55, 0.8],
        [0.55, 0],
      ],
      0.5,
      { x: x0 + ((i + 0.5) * (x1 - x0)) / n, y, z: z - 0.55, bevel: 0.05 },
    );
}
/** White tower with coral bands and a turning light. { group, update(dt, t) }. */
export class Lighthouse {
  constructor({ h = 27 } = {}) {
    const k = new PaintKit(),
      R = y => lerp(3.9, 2.35, Math.pow(y / h, 0.8));
    this.group = new THREE.Group();
    this.h = h;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i * h) / n,
        b = ((i + 1) * h) / n;
      k.paint(i % 2 ? '#e2583f' : '#efe8d9', { gloss: -0.9 }).lathe(
        [
          [R(a), a - (i ? 0 : 1)],
          [R((a + b) / 2), (a + b) / 2],
          [R(b), b],
        ],
        { seg: 24 },
      );
    }
    k.paint('#d8ccb6', { gloss: -0.9 }).lathe(
      [
        [6.4, -1],
        [6.3, 0.7],
        [6, 0.85],
        [0, 0.86],
      ],
      { seg: 24 },
    );
    for (let i = 0; i < 4; i++) {
      const y = 3.6 + i * 5.6,
        a = i * 1.3;
      k.group({ ry: a }, () => {
        k.paint(ROOM, { glow: -5 });
        planeAt(k, 0.7, 1.3, { y, z: R(y) + 0.03 });
        k.paint('#d8ccb6', { gloss: -0.6 })
          .block(1, 0.14, 0.3, { b: 0.03, y: y - 0.8, z: R(y) + 0.06 })
          .block(1, 0.14, 0.3, { b: 0.03, y: y + 0.66, z: R(y) + 0.06 });
      });
    }
    k.print('door', 1.3, 2.3, { y: 2, z: 3.88 });
    k.paint('#d8ccb6', { gloss: -0.6 }).block(1.9, 0.22, 0.5, { b: 0.04, y: 3.2, z: 3.8 });
    k.paint('#efe8d9', { gloss: -0.6 }).lathe(
      [
        [2.35, h],
        [3.4, h + 0.7],
        [3.5, h + 0.8],
        [3.5, h + 1],
        [0, h + 1],
      ],
      { seg: 24 },
    );
    k.paint(ink, { gloss: 0.3 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      bar(k, [Math.cos(a) * 3.3, h + 1, Math.sin(a) * 3.3], [Math.cos(a) * 3.3, h + 2, Math.sin(a) * 3.3], 0.035, 3);
    }
    for (const y of [1.5, 2]) k.torus(3.3, 0.045, { y: h + y, rx: Math.PI / 2, seg: 24, sides: 4 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      bar(k, [Math.cos(a) * 1.75, h + 1, Math.sin(a) * 1.75], [Math.cos(a) * 1.75, h + 4.1, Math.sin(a) * 1.75], 0.06, 4);
    }
    k.paint('#dff2ee', { gloss: 0.95 }).cyl(0.95, 0.95, 2.3, { y: h + 1.4, seg: 12 });
    k.paint('#ffe2a0', { glow: 3 }).cyl(0.55, 0.55, 1.5, { y: h + 1.8, seg: 10 });
    k.paint('#ffe2a0', { glow: -5 }).cyl(0.98, 0.98, 1.6, { y: h + 1.75, seg: 12 });
    k.paint('#e2583f', { gloss: 0.4 }).lathe(
      [
        [2.1, h + 4.05],
        [2, h + 4.35],
        [1.5, h + 5],
        [0.7, h + 5.5],
        [0.2, h + 5.65],
        [0.16, h + 6.1],
        [0.3, h + 6.35],
        [0, h + 6.6],
      ],
      { seg: 16 },
    );
    this.group.add(solid(k.build()));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: true,
      defines: { FOG_FADE: 1 },
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader:
        'varying vec2 vU;\n#include <fog_pars_vertex>\nvoid main(){vU=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader:
        'varying vec2 vU;uniform float uNight;\n#include <fog_pars_fragment>\nvoid main(){float e=1.-abs(vU.x*2.-1.);float a=pow(1.-vU.y,1.6)*e*e*.42*smoothstep(.05,.5,uNight);gl_FragColor=vec4(vec3(1.,.86,.55)*a,a);\n#include <fog_fragment>\n}',
    });
    const L = 95,
      w = 8,
      pos = [],
      uv = [];
    for (const s of [1, -1])
      for (const tilt of [0, 1]) {
        const e = tilt ? [0, 1] : [1, 0];
        pos.push(
          -0.5 * e[0],
          -0.5 * e[1],
          0,
          0.5 * e[0],
          0.5 * e[1],
          0,
          w * e[0],
          w * e[1],
          s * L,
          -0.5 * e[0],
          -0.5 * e[1],
          0,
          w * e[0],
          w * e[1],
          s * L,
          -w * e[0],
          -w * e[1],
          s * L,
        );
        uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.beam = new THREE.Mesh(g, m);
    this.beam.position.y = h + 2.6;
    this.beam.frustumCulled = false;
    this.group.add(this.beam);
  }
  update(dt, t) {
    this.beam.rotation.y = t * 0.55;
    this.beam.visible = G.uNight.value > 0.04;
  }
}
/** Wooden jetty running from the shore at the origin out along −Z. Deck top is at y = 0; piles reach down `depth` metres. */
export function jetty({ length = 26, width = 3, depth = 4.5, seed = 1 } = {}) {
  const draw = lod => k => {
    const r = rng(seed),
      n = Math.round(length / 2);
    for (let i = 0; i < n; i++) {
      const z0 = -i * 2,
        z1 = z0 - 1.96;
      k.panel('planks', [width / 2, 0, z0], [width / 2, 0, z1], [-width / 2, 0, z1], [-width / 2, 0, z0], {
        color: r.pick(['#a89272', '#b49c7a', '#9a8566']),
      });
      if (!lod) {
        k.paint('#6e5a42', { gloss: -0.3 });
        for (const s of [-1, 1]) k.box(0.07, 0.1, 1.98, { x: s * (width / 2 - 0.02), y: -0.11, z: z0 - 0.99 });
      }
    }
    k.paint('#3f3226');
    k.raw([
      -width / 2,
      -0.02,
      0,
      width / 2,
      -0.02,
      -length,
      width / 2,
      -0.02,
      0,
      -width / 2,
      -0.02,
      0,
      -width / 2,
      -0.02,
      -length,
      width / 2,
      -0.02,
      -length,
    ]);
    const m = Math.round(length / 3.25);
    for (let i = 0; i <= m; i++) {
      const z = -0.4 - (i * (length - 0.8)) / m;
      for (const s of [-1, 1]) {
        const top = !lod && i % 2 === 0 ? 0.95 : 0.12;
        k.paint('#7d6850', { gloss: -0.4 }).cyl(0.12, 0.15, depth + top, {
          x: s * (width / 2 + 0.08),
          y: -depth,
          z,
          seg: lod ? 4 : 7,
          shade: (x, y, z2, c) => {
            if (y < -0.9) c.multiplyScalar(0.45 + 0.1 * Math.sin(y * 9));
          },
        });
        if (!lod && top > 0.5) k.paint(chalk).cyl(0.125, 0.125, 0.16, { x: s * (width / 2 + 0.08), y: 0.72, z, seg: 7, open: true });
      }
      if (!lod) {
        k.paint('#6e5a42', { gloss: -0.3 });
        bar(k, [-width / 2, -0.3, z], [width / 2, -1.9, z], 0.06, 4);
        bar(k, [width / 2, -0.3, z], [-width / 2, -1.9, z], 0.06, 4);
      }
    }
    if (lod) return;
    for (let i = 0; i < m; i += 2)
      if (i + 2 <= m)
        for (const s of [-1, 1])
          if (s > 0 || i % 4 === 0)
            k.paint('#d9c08c').cable(
              [s * (width / 2 + 0.08), 0.82, -0.4 - (i * (length - 0.8)) / m],
              [s * (width / 2 + 0.08), 0.82, -0.4 - ((i + 2) * (length - 0.8)) / m],
              0.26,
              0.028,
              { seg: 7 },
            );
    for (let i = 0; i < 3; i++)
      k.paint(RUBBER).torus(0.3, 0.11, { x: width / 2 + 0.26, y: -0.45, z: -length * (0.3 + i * 0.28), ry: Math.PI / 2, seg: 12, sides: 6 });
    for (let i = 0; i < 3; i++) {
      const z = -length + 2.2 + i * 0.95,
        x = -width / 2 + 0.5;
      crate(k, x, 0, z, 0.62, r);
    }
    basket(k, width / 2 - 0.55, 0, -length * 0.55, '#9fb8c6', r, { n: 12 });
    basket(k, width / 2 - 0.55, 0, -length * 0.55 - 0.85, '#c9d6dc', r, { n: 12 });
    k.paint(TIMBER).cyl(0.06, 0.08, 3.2, { x: -width / 2 + 0.1, z: -length + 0.3, seg: 6 });
    lantern(k, -width / 2 + 0.38, 2.85, -length + 0.3, 1.3);
    bar(k.paint(TIMBER), [-width / 2 + 0.1, 3.15, -length + 0.3], [-width / 2 + 0.45, 3.28, -length + 0.3], 0.025, 4);
    for (let i = 0; i < 5; i++) k.paint('#8a7358').box(0.55, 0.05, 0.07, { x: width / 2 + 0.1, y: -0.35 - i * 0.4, z: -length + 2 });
  };
  return prop([
    [draw(0), 100],
    [draw(1), 900],
  ]);
}
/** Slatted crate. */
export function crate(k, x, y, z, s, r, color = null) {
  const c = color || r.pick(['#b08a5a', '#a37d4e', '#bb9a6c']);
  k.group({ x, y, z, ry: r.range(-0.2, 0.2), s }, () => {
    k.paint(mix(c, '#000000', 0.55)).box(0.92, 0.9, 0.92, { y: 0.04 });
    k.paint(c, { gloss: -0.3 });
    for (let i = 0; i < 3; i++)
      for (const [ry, q] of [
        [0, 1],
        [Math.PI / 2, 1],
        [Math.PI, 1],
        [-Math.PI / 2, 1],
      ])
        k.group({ ry }, () => k.box(1, 0.24, 0.05, { y: 0.06 + i * 0.32, z: 0.48 }));
  });
  return k;
}
/** Market stall: kanga awning, sloped table, heaped baskets. Stand a vendor on spot. */
export function stall({ seed = 1 } = {}) {
  const r0 = rng(seed * 17 + 5),
    W = r0.range(2.8, 3.6),
    kg = r0.pick(KANGA_IDS),
    theme = r0.pick(['fruit', 'fruit', 'cloth', 'pots', 'fish']),
    col = KANGA_COLORS[kg];
  const draw = lod => k => {
    const r = rng(seed);
    k.paint(OLDWOOD, { gloss: -0.4 });
    for (const x of [-1, 1])
      for (const [z, h] of [
        [-1.05, 2.75],
        [0.85, 2.35],
      ])
        k.cyl(0.045, 0.055, h, { x: (x * W) / 2, z, seg: lod ? 3 : 6 });
    const a = [-W / 2 - 0.25, 2.3, 1.25],
      b = [W / 2 + 0.25, 2.3, 1.25],
      c = [W / 2 + 0.25, 2.8, -1.25],
      d = [-W / 2 - 0.25, 2.8, -1.25],
      sag = lod ? 1 : 4;
    for (let i = 0; i < sag; i++) {
      const t = i / sag,
        u = (i + 1) / sag,
        y = q => -Math.sin(q * Math.PI) * 0.14,
        L = (p, q, v) => [lerp(p[0], q[0], v), lerp(p[1], q[1], v), lerp(p[2], q[2], v)],
        A = L(a, b, t),
        B = L(a, b, u),
        C = L(d, c, u),
        E = L(d, c, t);
      A[1] += y(t);
      B[1] += y(u);
      C[1] += y(u) * 0.6;
      E[1] += y(t) * 0.6;
      k.panel('kanga:' + kg, A, B, C, E, { crop: [t, 0, u, 1] });
      if (!lod) k.panel('kanga:' + kg, B, A, E, C, { crop: [u, 0, t, 1], color: '#9a8a86' });
    }
    if (!lod)
      for (let i = 0; i < 9; i++) {
        const x0 = lerp(a[0], b[0], i / 9),
          x1 = lerp(a[0], b[0], (i + 1) / 9),
          y = 2.3 - Math.sin(((i + 0.5) / 9) * Math.PI) * 0.13;
        k.paint(col[i % 3]);
        k.raw([x0, y, 1.26, (x0 + x1) / 2, y - 0.26, 1.27, x1, y, 1.26]);
      }
    if (theme === 'cloth') {
      for (let i = 0; i < 5; i++)
        k.print('kanga:' + r.pick(KANGA_IDS), 0.62, 1.5, {
          x: -W / 2 + 0.4 + (i * (W - 0.8)) / 4,
          y: 1.7,
          z: -0.98 + (i % 2) * 0.05,
          crop: [0, 0.0, 0.45, 1],
        });
      k.paint('#9a7748', { gloss: -0.3 }).block(W - 0.2, 0.08, 1.1, { b: 0.02, y: 0.78, z: 0.3 });
      if (!lod)
        for (let i = 0; i < 9; i++)
          for (let j = 0; j < 3; j++)
            k.paint(KANGA_COLORS[r.pick(KANGA_IDS)][r.int(0, 1)], { jitter: 0.1 }).block(0.3, 0.09, 0.42, {
              b: 0.03,
              x: -W / 2 + 0.35 + (i * (W - 0.7)) / 8,
              y: 0.86 + j * 0.092,
              z: 0.3,
              ry: r.range(-0.08, 0.08),
            });
    } else if (theme === 'pots') {
      for (let i = 0; i < (lod ? 5 : 11); i++) {
        const row = i % 3;
        jar(
          k,
          -W / 2 + 0.35 + (i / (lod ? 4 : 10)) * (W - 0.7),
          row === 0 ? 0 : 0.02,
          0.9 - row * 0.52,
          r.range(0.6, 1.05),
          lod,
          r.pick(['#b5623a', '#c47446', '#9a4c2e', '#d08a58']),
        );
      }
    } else {
      k.group({ y: 0.62, z: 0.25, rx: 0.22 }, () => {
        k.paint('#9a7748', { gloss: -0.3 })[lod ? 'box' : 'block'](W - 0.1, 0.07, 1.25, { b: 0.02 });
        const F =
          theme === 'fish'
            ? ['#9fb8c6', '#c9d6dc', '#7f9fb0', '#d8a08a']
            : ['#f58f1e', '#d8301f', '#f7c52b', '#7fae2e', '#c25a8a', '#8a4a2a', '#e8b04a'];
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 2; j++) basket(k, -W / 2 + 0.45 + (i * (W - 0.9)) / 3, 0.07, -0.28 + j * 0.62, r.pick(F), r, { rad: 0.33, lod, n: 6 });
      });
      if (theme === 'fruit')
        for (let i = 0; i < (lod ? 0 : 4); i++) {
          const x = -W / 2 + 0.5 + (i * (W - 1)) / 3;
          bar(k.paint('#5a4630'), [x, 2.45, 0.3], [x, 2.05, 0.3], 0.012, 3);
          for (let j = 0; j < 5; j++)
            k.paint('#f0c232', { jitter: 0.1 }).tube(
              [
                [0, 0, 0],
                [0.08, -0.14, 0],
                [0.05, -0.27, 0],
              ],
              [0.037, 0.02],
              { x, y: 2.08, z: 0.3, ry: j * 1.26, seg: 2, sides: 3, cap: false },
            );
        }
    }
    for (const x of [-1, 1]) for (const z of [-0.2, 0.75]) k.paint(OLDWOOD).box(0.07, 0.72, 0.07, { x: x * (W / 2 - 0.25), z });
    if (!lod) {
      crate(k, W / 2 + 0.1, 0, -0.5, 0.55, r);
      crate(k, W / 2 + 0.05, 0.5, -0.5, 0.5, r);
      lantern(k, 0, 2.05, 0.95, 0.9);
    }
    k.ground(0.8, 0.4);
  };
  return {
    ...prop([
      [draw(0), 60],
      [draw(1), 260],
    ]),
    spot: { x: 0, y: 0, z: -0.75 },
    theme,
  };
}
/** Kangas pegged on a line across the street: centred, line ends at y = 0. Moves in the wind. */
export function kangaLine({ span = 14, n = 5, seed = 1, size = 2.1, lamps = false } = {}) {
  const M = structMaterial({ cloth: true }),
    draw = lod => k => {
      const r = rng(seed * 101),
        sag = span * 0.045;
      k.paint('#efe6d2').cable([-span / 2, 0, 0], [span / 2, 0, 0], sag, 0.016, { seg: 8 });
      const ids = r.shuffle(KANGA_IDS);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n,
          x = lerp(-span / 2, span / 2, lerp(0.08, 0.92, t)),
          u = x / span + 0.5,
          w = size * r.range(0.85, 1.08),
          h = w * 0.69;
        k.cloth(r.chance(0.12) ? 'kikoi' : 'kanga:' + ids[i % ids.length], w, h, {
          x,
          y: -sag * 4 * u * (1 - u) + 0.01,
          seg: lod ? [3, 2] : [8, 5],
          rz: ((u - 0.5) * -sag * 8) / span,
        });
        if (!lod) {
          k.paint('#c9a070');
          for (const s of [-0.46, 0, 0.46]) k.box(0.035, 0.11, 0.05, { x: x + s * w, y: -sag * 4 * u * (1 - u) - 0.06 });
        }
      }
      if (lamps)
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            x = lerp(-span / 2, span / 2, lerp(0.04, 0.96, t)),
            u = x / span + 0.5;
          bulb(k, x, -sag * 4 * u * (1 - u) - 0.12, 0, 0.1);
        }
    };
  return prop(
    [
      [draw(0), 85],
      [draw(1), 320],
    ],
    { material: M },
  );
}
/** Paper lanterns and bulbs on a line. */
export function lanternLine({ span = 14, n = 9, seed = 1 } = {}) {
  const cols = ['#ff7a3c', '#ffc13c', '#ff5f6e', '#3cc8b8', '#fff0c8'];
  const draw = lod => k => {
    const r = rng(seed * 57),
      sag = span * 0.06;
    k.paint('#4a3a2a').cable([-span / 2, 0, 0], [span / 2, 0, 0], sag, 0.014, { seg: 8 });
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n,
        x = (u - 0.5) * span,
        y = -sag * 4 * u * (1 - u);
      k.paint(cols[(i + seed) % 5], { glow: -1.7, sway: 0.1 }).ball(0.22, { x, y: y - 0.3, s: [1, 1.12, 1], seg: lod ? 5 : 9, rows: lod ? 3 : 6 });
      if (!lod) k.paint('#3a2a1a', { sway: 0.1 }).cyl(0.08, 0.08, 0.05, { x, y: y - 0.1, seg: 6 });
    }
  };
  return prop(
    [
      [draw(0), 90],
      [draw(1), 420],
    ],
    { material: structMaterial({}) },
  );
}
/** Small pieces shared with the other structure files. */
export { mix, bar, mast, bolt, bulb, pane, planeAt, lantern, petals };
