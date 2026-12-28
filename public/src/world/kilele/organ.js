// The Organ: halfway down, the road slips behind a waterfall that froze while it was falling. Black rock overhead,
// pipes of blue ice on the open side, and the light coming through them.
import * as THREE from 'three';
import { propMaterial } from '../kit.js';
import { G } from '../../render/shared.js';
import { makeNoise, rng, smooth, lerp } from '../../core/math.js';
import { alpineMaterial } from './alpine.js';
import { within } from './near.js';

const FROM = 7.62,
  TO = 7.98;
const ROOF = 12.2; // height of the rock over the road
const PIPES = -14.6; // where the row of ice pillars stands: metres left of the middle of the road

/** The overhang: thin at both ends, heavy in the middle, growing out of the hill on the right. */
function overhang(ctx, s0, length) {
  const n = makeNoise(612),
    rock = new THREE.Color('#37323f'),
    blue = new THREE.Color('#1f86d8');
  const body = [
    [52, -14],
    [39, 4],
    [25, 15],
    [9, 20],
    [-4, 19],
    [-13, 17],
    [-18.5, 13.6],
  ];
  const belly = [
    [-16.5, 10.9],
    [-9, 12.4],
    [0, 12.9],
    [9, 11.6],
    [14, 8.4],
    [15, 3],
    [15.6, -4],
  ];
  ctx.ribbon({
    name: 'overhang',
    from: FROM,
    to: TO,
    side: 0,
    base: 'centre',
    step: 2.2,
    chunk: 80,
    material: alpineMaterial({ snow: 0.16, facet: 1, double: true }),
    // the water found its way through the roof before it froze: veins of blue ice run across the rock
    colors: (s, seg, d, h, c) => {
      const vein = smooth(0.1, 0.24, n.fbm(s * 0.09 + d * 0.05, d * 0.11)) + smooth(-6, -15, d) * 0.7;
      const under = h < ROOF + 1 && d < 14,
        face = smooth(0.16, 0.22, n.fbm(s * 0.02 + 7, d * 0.16));
      c.copy(rock).lerp(blue, under ? Math.min(1, vein) : face);
    },
    profile: s => {
      const t = (s - s0) / length,
        heavy = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.55);
      return [...body.map(([d, h]) => [d, d > 30 ? h : lerp(ROOF + 0.9, h, 0.12 + 0.88 * heavy)]), ...belly];
    },
    warp: (v, s, j) => {
      const rough = j < body.length ? 2.4 : 1;
      v.y += (n.ridged(v.x * 0.11, v.z * 0.11 + j) - 0.4) * rough;
      v.x += n.fbm(v.z * 0.13, j * 1.7) * rough * 0.8;
      v.z += n.fbm(v.x * 0.13, j * 2.3 + 9) * rough * 0.8;
    },
  });
}

/** A pillar or an icicle: rings of rippled ice from top to foot. thick(t): its radius from 0, the top, to 1. */
function ice(out, r, { x, z, top, foot, thick, sides = 9 }) {
  const rows = Math.max(3, Math.round((top - foot) / 1.3)),
    first = out.pos.length / 3,
    twist = r() * 6;
  const deep = new THREE.Color('#0b57a4'),
    pale = new THREE.Color('#c9ecff'),
    c = new THREE.Color();
  for (let i = 0; i <= rows; i++)
    for (let k = 0; k <= sides; k++) {
      const t = i / rows,
        a = (k / sides) * Math.PI * 2,
        flute = 0.5 + 0.5 * Math.sin(a * 4 + twist + Math.sin(t * 5 + twist) * 0.8);
      const rad = thick(t) * (0.78 + 0.3 * flute) * (1 + 0.13 * Math.sin(t * rows * 2.1 + twist));
      out.pos.push(x + Math.cos(a) * rad, lerp(top, foot, t), z + Math.sin(a) * rad);
      c.copy(deep).lerp(pale, smooth(0.25, 1, flute) * 0.75 + 0.2 * smooth(0.25, 0, t));
      out.col.push(c.r, c.g, c.b);
      out.fx.push(0.5, 0, 0.9, 0);
    }
  const w = sides + 1;
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < sides; k++) {
      const a = first + i * w + k;
      out.index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
}

function pipes(ctx, s0, length) {
  const r = rng(77),
    out = { pos: [], col: [], fx: [], index: [] },
    low = ctx.quality.tier === 'low';
  // pillars from the lip of the rock to the snow, in clumps, with windows between them
  let s = s0 + 4,
    k = 0;
  while (s < s0 + length - 3) {
    const big = k % 3 === 0,
      R = big ? r.range(1.1, 1.7) : r.range(0.4, 0.8),
      p = ctx.beside(0, { s, d: PIPES - r.range(0, 1.6) });
    ice(out, r, {
      x: p.x,
      z: p.z,
      top: p.y + ROOF + 0.6,
      foot: p.y - 3,
      sides: low ? 6 : 10,
      thick: t => R * (0.62 + 1.1 * Math.pow(Math.abs(t * 1.7 - 0.8), 2.4)),
    });
    s += R + (k % 4 === 3 ? r.range(4.2, 6) : r.range(1.3, 2.4));
    k++;
  }
  // icicles hanging along the lip and over both mouths, none of them lower than eight metres
  const hang = (at, d, long, fat) => {
    const p = ctx.beside(0, { s: at, d });
    ice(out, r, { x: p.x, z: p.z, top: p.y + ROOF + 0.8, foot: p.y + ROOF - long, sides: 5, thick: t => fat * (1.02 - t) });
  };
  for (let q = s0 + 1; q < s0 + length; q += low ? 2.4 : 1.2) hang(q, PIPES + r.range(-1.6, 1), r.range(1, 4), r.range(0.16, 0.4));
  for (const end of [s0 + 1.4, s0 + length - 1.4])
    for (let d = -14; d < 12; d += low ? 1.7 : 0.85) {
      hang(end + r.range(-0.5, 0.5), d, r.range(0.6, 3.6) * smooth(-2, 9, Math.abs(d)) + 0.5, r.range(0.12, 0.34));
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  g.setAttribute('aFx', new THREE.Float32BufferAttribute(out.fx, 4));
  g.setIndex(out.index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, propMaterial({ rough: 0.22, double: true, wind: 0 }));
  mesh.name = 'organ pipes';
  mesh.castShadow = mesh.receiveShadow = true;
  within(ctx, mesh, 420);
}

/** What comes through the pipes lies blue on the road. */
function blueLight(ctx) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    uniforms: { uNight: G.uNight },
    vertexShader: 'attribute vec3 color;varying vec3 vC;void main(){vC=color;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vC;uniform float uNight;
      void main(){
        float a=smoothstep(0.,14.,vC.x)*smoothstep(0.,14.,vC.z)*smoothstep(6.,-11.,vC.y);
        gl_FragColor=vec4(vec3(.03,.17,.42)*a*a*(.35+.65*uNight),1.);}`,
  });
  const s0 = ctx.track.sAt(FROM),
    s1 = ctx.track.sAt(TO);
  const sheet = ctx.ribbon({
    name: 'organ light',
    from: FROM,
    to: TO,
    side: 0,
    base: 'centre',
    step: 3,
    smooth: true,
    cast: false,
    material,
    profile: [
      [7, 0.05],
      [-2, 0.05],
      [-11.4, 0.05],
    ],
    colors: (s, seg, d, h, c) => c.setRGB(s - s0, d, s1 - s),
  });
  sheet.traverse(o => {
    o.receiveShadow = false;
    o.userData.ghost = true;
    o.renderOrder = 2;
  });
}

export function organ(ctx) {
  const s0 = ctx.track.sAt(FROM),
    length = ctx.track.sAt(TO) - s0;
  overhang(ctx, s0, length);
  pipes(ctx, s0, length);
  blueLight(ctx);
}
