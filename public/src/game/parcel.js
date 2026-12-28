// A small bundle knotted up in a kanga. One shape, printed in any world's colours.
import * as THREE from 'three';
import { Kit } from '../world/kit.js';
import { patch } from '../render/shared.js';
import { WORLDS } from '../world/info.js';

let shape = null;
const materials = {};

/** A smooth outline through a few points: [[radius, height], ...] */
const outline = (points, n) => new THREE.SplineCurve(points.map(p => new THREE.Vector2(...p))).getPoints(n).map(v => [Math.max(0, v.x), v.y]);

/** One corner of the cloth: comes out of the knot, stands up a little, then falls over. */
function corner(turn, long, lift) {
  const N = 9,
    M = 6,
    pos = [],
    ix = [],
    c = Math.cos(turn),
    s = Math.sin(turn);
  for (let i = 0; i <= N; i++) {
    const u = i / N,
      out = 0.05 + long * u * (1 - 0.18 * u),
      up = 0.7 + lift * Math.sin(u * 2.2) - 0.16 * u * u * u;
    const half = 0.02 + 0.135 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - 0.25 * u);
    for (let j = 0; j <= M; j++) {
      const w = (j / M) * 2 - 1,
        across = w * half,
        cup = (w * w * 0.3 + Math.sin(w * 3.1 + turn) * 0.1) * half * 1.6;
      pos.push(c * out - s * across, up + cup, s * out + c * across);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j,
        b = a + M + 1;
      ix.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** About 0.9 m wide and 1 m tall, standing on y = 0. Vertex colour says which part of the cloth it is: red the printed body, green plain, blue the border colour. */
export function parcelGeometry() {
  if (shape) return shape;
  const k = new Kit();
  // the body: heavy at the bottom, gathered at the neck, with folds that deepen toward the knot
  k.paint('#ff0000');
  k.lathe(
    [
      [0, 0],
      ...outline(
        [
          [0.24, 0],
          [0.38, 0.035],
          [0.455, 0.15],
          [0.45, 0.3],
          [0.37, 0.45],
          [0.24, 0.56],
          [0.13, 0.625],
          [0.085, 0.67],
        ],
        22,
      ),
    ],
    {
      seg: 48,
      warp: v => {
        const a = Math.atan2(v.z, v.x),
          up = Math.min(1, Math.max(0, (v.y - 0.1) / 0.5)),
          sag = 1 + Math.cos(a * 2 + 0.7) * 0.035;
        const fold = sag + Math.cos(a * 11 + v.y * 4) * 0.085 * up * up + Math.cos(a * 5 + 1) * 0.035 * up;
        v.x *= fold;
        v.z *= fold;
        v.y *= 1 + Math.cos(a - 1) * 0.03;
      },
    },
  );
  // the knot: two turns of cloth pulled tight, and the four corners coming out of it
  k.paint('#00ff00');
  k.torus(0.095, 0.042, { y: 0.665, rx: Math.PI / 2, rz: 0.12, seg: 20, sides: 8 });
  k.ball(0.105, {
    seg: 16,
    y: 0.735,
    warp: v => {
      v.y = 0.735 + (v.y - 0.735) * 0.72;
      v.x *= 1.12;
    },
  });
  k.paint('#0000ff');
  k.torus(0.088, 0.034, { y: 0.715, rx: Math.PI / 2 + 0.35, ry: 0.2, seg: 20, sides: 8 });
  [
    [0.35, 0.37, 0.15],
    [1.95, 0.3, 0.2],
    [3.45, 0.4, 0.12],
    [5.05, 0.31, 0.18],
  ].forEach(([turn, long, lift], i) => {
    k.paint(i % 2 ? '#0000ff' : '#00ff00');
    k.geo(corner(turn, long, lift));
  });
  return (shape = k.build());
}

/** The cloth: saw-tooth hem, rows of dots, in the colours of a world. */
export function parcelMaterial(world) {
  if (materials[world]) return materials[world];
  const { a, b, c, ink } = WORLDS[world].palette;
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  const u = {
    uA: { value: new THREE.Color(a) },
    uB: { value: new THREE.Color(b) },
    uC: { value: new THREE.Color(c) },
    uInk: { value: new THREE.Color(ink) },
  };
  return (materials[world] = patch(m, 'parcel-v1', s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vCloth;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vCloth = position;');
    s.fragmentShader =
      `varying vec3 vCloth; uniform vec3 uA, uB, uC, uInk;
vec3 cloth(vec3 p){
  float turn = atan(p.z, p.x) / 6.28318, h = p.y;
  // the field: offset rows of dots, each with a small ring round it
  vec2 q = vec2(turn * 14., h * 9.5); q.x += mod(floor(q.y), 2.) * .5; vec2 f = fract(q) - .5;
  float r = length(f * vec2(1., 1.1)), w = fwidth(r) + .01;
  vec3 col = mix(uA, uC, smoothstep(.20 + w, .20 - w, r)); col = mix(col, uB, smoothstep(.10 + w, .10 - w, r));
  // the hem: ink line, saw-tooth, band
  float saw = abs(fract(turn * 22.) - .5) * 2., e = fwidth(h) + .004;
  float tooth = .115 + saw * .075;
  col = mix(uB, col, smoothstep(tooth - e, tooth + e, h));
  col = mix(uInk, col, smoothstep(.095 - e, .095 + e, h));
  col = mix(uC, col, smoothstep(.075 - e, .075 + e, h));
  return col * mix(1., .72, smoothstep(.40, .62, h));                    // the folds gather shadow at the neck
}
` +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
  vec3 part = vColor.rgb;
  float far = length(vCloth.xz), hem = smoothstep(.225, .235, far) * step(.66, vCloth.y);      // the corners carry a strip of the border
  diffuseColor.rgb = part.r > .5 ? cloth(vCloth) : mix(part.b > .5 ? uB : uA, uC, hem);
  if (part.r < .5) diffuseColor.rgb *= mix(.68, 1., smoothstep(.05, .20, far));`,
      );
  }));
}

/** One bundle, ready to put somewhere. */
export function parcelMesh(world) {
  const m = new THREE.Mesh(parcelGeometry(), parcelMaterial(world));
  m.castShadow = m.receiveShadow = true;
  return m;
}
