// The ridge: air on both sides. A rope along the left, snow smoking across the road, and at the end of it the Eye,
// a window of black rock.
import * as THREE from 'three';
import { G, GLSL_NOISE } from '../../render/shared.js';
import { ropeLine } from '../props/structures.js';
import { makeNoise } from '../../core/math.js';
import { alpineMaterial } from './alpine.js';
import { within, withinEach } from './near.js';

/** Snow blown over the edge and across the road, ankle deep. from, to: control points. */
function spindrift(ctx, from, to) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: G.uTime, uSunCol: G.uSunCol, uSkyZenith: G.uSkyZenith, uNight: G.uNight },
    vertexShader:
      'varying vec3 vC,vP;attribute vec3 color;void main(){vC=color;vP=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vC,vP;uniform float uTime,uNight;uniform vec3 uSunCol,uSkyZenith;${GLSL_NOISE}
      void main(){
        vec2 q=vec2(vC.x*.09+vC.y*.025,vC.y*.05-uTime*.62);
        float smoke=fbm3(q*vec2(3.2,1.1)+fbm3(q*1.7)*1.4),gust=vnoise(vec2(vC.x*.012+uTime*.05,uTime*.22));
        float a=smoothstep(.40,.78,smoke)*smoothstep(.25,.75,gust)*smoothstep(17.,9.,abs(vC.y))*vC.z;
        float close=smoothstep(3.,14.,length(vP-cameraPosition));
        vec3 c=uSunCol*.34+uSkyZenith*.9+vec3(.05,.07,.12)*uNight;
        gl_FragColor=vec4(c,a*.55*close);}`,
  });
  const sheet = ctx.ribbon({
    name: 'spindrift',
    from,
    to,
    side: 0,
    base: 'centre',
    smooth: true,
    step: 6,
    material,
    cast: false,
    profile: [
      [-17, -0.6],
      [-11, 0.35],
      [-4, 0.55],
      [4, 0.55],
      [11, 0.35],
      [17, -0.6],
    ],
    colors: (s, seg, d, h, c) => {
      const a = ctx.track.sAt(from),
        b = ctx.track.sAt(to);
      c.setRGB(s, d, Math.min(1, (s - a) / 60, (b - s) / 60));
    },
  });
  sheet.traverse(o => {
    o.receiveShadow = false;
    o.userData.ghost = true;
    o.renderOrder = 4;
  });
  withinEach(ctx, sheet, 520);
}

/** A window worn through a fin of rock. The road goes through it, and at dawn the sun stands in it. */
function eye(ctx, at) {
  const n = makeNoise(77),
    p = ctx.beside(at),
    WIDE = 17.5,
    TALL = 15,
    segs = 46,
    sides = 15;
  const pos = [],
    col = [],
    c = new THREE.Color(),
    v = new THREE.Vector3(),
    g = new THREE.BufferGeometry();
  const ring = i => {
    const t = i / segs,
      a = Math.PI * (1.12 - 1.24 * t),
      foot = Math.pow(Math.abs(t * 2 - 1), 3);
    const lean = 3.4 * Math.sin(t * Math.PI),
      r = 3.3 + 5.4 * foot + (t > 0.5 ? 1.8 : 0) * foot + n.fbm(t * 6, 2) * 1.2;
    return { x: Math.cos(a) * (WIDE + r * 0.72), y: Math.sin(a) * (TALL + r * 0.7) - 1.5, z: lean, r, a };
  };
  const point = (i, j) => {
    const q = ring(i),
      b = (j / sides) * Math.PI * 2,
      out = Math.cos(b),
      deep = Math.sin(b);
    const rough = 0.74 + n.ridged(q.x * 0.13 + deep, q.y * 0.13 + out * 0.9) * 0.62 + n.fbm(i * 0.9, j * 1.3) * 0.34;
    return v.set(q.x + Math.cos(q.a) * out * q.r * rough, q.y + Math.sin(q.a) * out * q.r * rough * 0.92, q.z + deep * q.r * 1.25 * rough);
  };
  const grid = [];
  for (let i = 0; i <= segs; i++) for (let j = 0; j < sides; j++) grid.push(point(i, j).clone());
  const tri = (a, b, d) => {
    for (const k of [a, b, d]) {
      const q = grid[k];
      pos.push(q.x, q.y, q.z);
      c.set('#2f2b36').multiplyScalar(0.85 + 0.3 * n.fbm(q.x * 0.2, q.y * 0.2));
      col.push(c.r, c.g, c.b);
    }
  };
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides),
        d = a + sides,
        e = b + sides;
      tri(a, d, b);
      tri(b, d, e);
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, alpineMaterial({ snow: 0.06, facet: 1, double: true }));
  mesh.name = 'the eye';
  mesh.position.set(p.x, p.y, p.z);
  mesh.rotation.y = p.ry;
  mesh.castShadow = mesh.receiveShadow = true;
  within(ctx, mesh, 620);
}

export function ridge(ctx) {
  spindrift(ctx, 0.5, 3.3);
  if (ctx.quality.tier === 'high') spindrift(ctx, 3.3, 6.9);
  eye(ctx, 3.12);
  const { track } = ctx,
    a = track.sAt(0.86),
    b = track.sAt(2.86),
    posts = [];
  for (let s = a; s <= b; s += 8.5) {
    const p = ctx.beside(0, { s, side: -1, past: 0.5 });
    posts.push([p.x, p.y - 0.2, p.z]);
  }
  for (let i = 0; i < posts.length - 1; i += 12) within(ctx, ropeLine(posts.slice(i, i + 13)), 260);
}
