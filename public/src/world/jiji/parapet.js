// The nearest thing to the driver on the raised road: a painted kanga border running along both walls, tall kanga flags in groups on top of them,
// and strings of paper lanterns hung from wall to wall. This is what streams past and makes the empty height feel fast.
import * as THREE from 'three';
import * as B from '../props/structures.js';
import { live, roadside } from '../props/scenes.js';
import { prop, structMaterial } from '../props/signs.js';
import { quality } from '../../core/quality.js';
import { TAU } from '../../core/math.js';
import { Track } from '../../track/track.js';
import { REACH } from './thrift.js';

/** The road is divided into stretches of one colour, this many metres long: orange, violet, teal, and round again. */
export const STRETCH = 210;
export const stretchAt = (ctx, s) => (ctx.track.wrap(s - ctx.track.sAt(21)) / STRETCH) % 3;

const REPEAT = 4.8; // metres of wall for one repeat of the pattern
const W = 1024,
  H = 128;

/** Where the border is painted: [from, to, how far in front of the wall, foot, top]. Between them hang the painted boards of the start and the curve. */
const BORDERS = [
  [21, 23.45, -0.43, 0.03, 0.53],
  [0.75, 3.3, -0.43, 0.03, 0.53],
  [4.2, 8, -0.43, 0.03, 0.53],
  [8, 9.2, -0.03, 0.14, 0.74],
  [17, 17.6, -0.03, 0.14, 0.74],
  [20.62, 21, -0.03, 0.14, 0.74],
];

/** One pattern for each colour of the light above it: ground, big teeth, small teeth, dots. Large shapes, because they go by at 200 km/h. */
const PATTERNS = [
  ['#8f2418', '#ffb21a', '#e8551f', '#fff0d0'],
  ['#2b1c78', '#e0468f', '#5b3fd0', '#ffd9f0'],
  ['#0b4f5c', '#ffb21a', '#12a59e', '#fffdf6'],
];

function borderTexture() {
  const canvas = document.createElement('canvas'),
    tooth = W / 4;
  canvas.width = W;
  canvas.height = H * PATTERNS.length;
  const c = canvas.getContext('2d');
  const triangle = (x, foot, tip, half, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - half, foot);
    c.lineTo(x + half, foot);
    c.lineTo(x, tip);
    c.fill();
  };
  PATTERNS.forEach(([field, big, small, dot], row) => {
    c.save();
    c.translate(0, row * H);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    c.fillStyle = field;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i <= 4; i++) {
      triangle(i * tooth, 0, 88, tooth * 0.42, small);
      triangle((i + 0.5) * tooth, H, 26, tooth * 0.44, big);
      triangle((i + 0.5) * tooth, H, 74, tooth * 0.2, field);
      c.fillStyle = dot;
      c.beginPath();
      c.arc(i * tooth, 30, 13, 0, TAU);
      c.fill();
    }
    c.restore();
  });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** The painted border itself, in pieces of about a hundred metres. */
export function kangaBorder(ctx) {
  const map = borderTexture(),
    T = ctx.track,
    v = new THREE.Vector3(),
    group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.5 });
  const CHUNK = 60;
  for (const [from, to, out, foot, top] of BORDERS) {
    const start = T.sAt(from),
      long = T.wrap(T.sAt(to) - start),
      tiles = Math.round(long / REPEAT),
      step = long / tiles;
    for (let first = 0; first < tiles; first += CHUNK) {
      const pos = [],
        uv = [],
        index = [];
      for (const side of [1, -1])
        for (let i = first; i < Math.min(tiles, first + CHUNK); i++) {
          const row = Math.floor(stretchAt(ctx, start + (i + 0.5) * step)),
            a = pos.length / 3;
          for (const e of [0, 1])
            for (const [h, w] of [
              [foot, 0.02],
              [top, 0.98],
            ]) {
              const s = T.wrap(start + (i + e) * step);
              T.toWorld(s, side * (wallAt(T, s, side) + out), h, v);
              pos.push(v.x, v.y, v.z);
              uv.push(e, 1 - (row + 1 - w) / PATTERNS.length);
            }
          if (side < 0) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          else index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      group.add(new THREE.Mesh(g, material));
    }
  }
  group.name = 'kanga border';
  ctx.add(group);
  ctx.onDispose(() => {
    map.dispose();
    material.dispose();
  });
}

const frame = Track.frame();
/** Metres from the middle of the road to its wall. */
function wallAt(track, s, side) {
  track.at(s, frame);
  return side > 0 ? frame.wr : frame.wl;
}

/** Tall flags in groups of five or six with air between the groups. [from, to, side]: mostly on the outside of the long curve, where the eye looks for the road. */
const FLAGS = [
  [21.55, 21.95, 1],
  [21.55, 21.95, -1],
  [22.75, 23.1, 1],
  [1.95, 2.3, -1],
  [2.45, 3.05, 1],
  [4.5, 4.9, 1],
  [5.45, 5.8, 1],
  [5.45, 5.75, -1],
  [6.75, 7.15, 1],
  [7.45, 7.9, 1],
  [8.05, 8.4, -1],
];
const CLOTHS = ['jua', 'bahari', 'mango', 'pink', 'nyota', 'machungwa', 'coral', 'zambarau'];

/** A flag on a slim mast, taller than a car is long, with a small lamp at its foot. */
function flag(name) {
  const HIGH = 4.6,
    material = structMaterial({ cloth: true });
  return prop(
    [0, 1].map(lod => [
      k => {
        k.paint('#2f2a48', { gloss: 0.3 }).cyl(0.045, 0.07, HIGH, { seg: lod ? 4 : 7 });
        k.paint('#ffc27a', { glow: 3 }).ball(0.09, { y: HIGH + 0.06, ico: lod ? 0 : 1 });
        k.cloth(name, 1.25, 3.5, { kind: 'flag', rot: true, x: 0.06, y: HIGH - 1.86, glow: 0.32, phase: 0, seg: lod ? [2, 2] : [5, 7] });
      },
      [70, 420][lod],
    ]),
    { material },
  );
}

export function flags(ctx) {
  const R = roadside(ctx),
    batch = new B.Batch({ name: 'kanga flags', cast: false }),
    props = CLOTHS.map(id => flag('kanga:' + id));
  for (const [n, [from, to, side]] of FLAGS.entries()) {
    const [a, b] = R.span(from, to),
      many = Math.max(3, Math.round((b - a) / 7));
    for (let i = 0; i <= many; i++) {
      const p = R.stand(a + ((b - a) * i) / many, side, 1, 0.45);
      batch.add(props[(n + i) % props.length], { x: p.x, y: p.y + 0.5, z: p.z, ry: p.ry, s: 1 + 0.08 * (i % 3) });
    }
  }
  live(ctx, batch);
}

/** Lanterns across the road, three strings to a group: a ceiling of warm dots that you drive under. Middle of each group. */
const LANTERNS = [2.55, 4.72, 6.55, 22.35];

/** Pleated paper with a candle low inside it: bright at the bottom, its own deep colour at the top, a dark lid and a tassel. */
function paperLantern(k, color, x, y, big, lod) {
  const own = new THREE.Color(color),
    light = own.clone().lerp(new THREE.Color('#fff2c8'), 0.75),
    deep = own.clone().multiplyScalar(0.55),
    c = new THREE.Color();
  const from = k.P.length;
  k.paint(color, { glow: 1.25 }).ball(big, { x, y, s: [1, 1.12, 1], seg: lod ? 6 : 12, rows: lod ? 4 : 9 });
  k.faces(from, (cx, cy, cz, out) => {
    const up = (cy - y) / big / 1.12; // -1 at the bottom, 1 at the top
    c.copy(own).lerp(up < -0.1 ? light : deep, Math.min(1, Math.abs(up + 0.1) * (up < -0.1 ? 1.1 : 0.9)));
    return out.copy(c);
  });
  if (lod) return;
  k.paint('#2f1a30')
    .cyl(big * 0.34, big * 0.34, 0.07, { x, y: y + big * 1.06, seg: 8 })
    .cyl(big * 0.3, big * 0.3, 0.06, { x, y: y - big * 1.12, seg: 8 });
  k.paint(color, { glow: 0.4 }).cyl(0.05, 0.02, 0.42, { x, y: y - big * 1.12 - 0.42, seg: 5 });
}

/** Two masts behind the walls and a string of big paper lanterns between them. */
function lanternString(turn) {
  const HALF = 12.6,
    HIGH = 9.6,
    SAG = 1.5,
    COLORS = ['#ff7a3c', '#ffc13c', '#ff5f8e', '#3cc8b8', '#a98bff'];
  return prop(
    [0, 1].map(lod => [
      k => {
        k.paint('#2f2a48', { gloss: 0.3 });
        for (const s of [-1, 1]) k.cyl(0.07, 0.13, HIGH, { x: s * HALF, seg: lod ? 4 : 8 });
        k.cable([-HALF, HIGH, 0], [HALF, HIGH, 0], SAG * 1.0, 0.025, { seg: lod ? 6 : 12 });
        for (let i = 0; i < 11; i++) {
          const u = (i + 0.5) / 11,
            y = HIGH - 4 * SAG * u * (1 - u),
            big = 0.34 + 0.12 * ((i + turn) % 2);
          paperLantern(k, COLORS[(i + turn) % 5], (u - 0.5) * 2 * HALF, y - big - 0.1, big, lod);
        }
      },
      [80, 600][lod],
    ]),
  );
}

export function lanterns(ctx) {
  const R = roadside(ctx),
    batch = new B.Batch({ name: 'lantern strings', cast: false, reach: REACH }),
    strings = [0, 1, 2].map(lanternString);
  const row = quality.tier === 'low' ? [0] : [-1, 0, 1];
  for (const at of LANTERNS)
    for (const i of row) {
      const a = R.across(ctx.track.sAt(at) + i * 19);
      batch.add(strings[i + 1], { x: a.x, y: a.y, z: a.z, ry: a.ry });
    }
  live(ctx, batch);
}
