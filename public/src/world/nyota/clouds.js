// Clouds you could sit on: soft mounds with gold on the sunny side and indigo underneath. They carry everything that stands in this world.
import * as THREE from 'three';
import { mergeGeometries } from './merge.js';
import { G, GLSL_NOISE } from '../../render/shared.js';
import { quality } from '../../core/quality.js';
import { rng } from '../../core/math.js';

// Levels of detail, near to far: [roundness of the puffs, how far it reaches in multiples of the prop's own near distance].
// The last one goes on to the horizon.
const LEVELS = {
  low: [[1, 1], [0]],
  medium: [[2, 0.8], [1, 2.1], [0]],
}[quality.tier] || [[3, 1], [2, 2.6], [1, 5.5], [0]];

let material;
/** One material for every mound. */
export function cloudMaterial() {
  if (material) return material;
  material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...G,
      fogColor: { value: new THREE.Color() },
      fogDensity: { value: 0 },
      uLit: { value: new THREE.Color('#ffccc4') },
      uShade: { value: new THREE.Color('#7a50cc') },
      uUnder: { value: new THREE.Color('#b8519c') },
      uRim: { value: new THREE.Color('#ffe2b0') },
    },
    vertexShader: `varying vec3 vN,vW;varying float vLow;uniform float uTime;
#include <common>
#include <fog_pars_vertex>
void main(){
  mat4 M=modelMatrix;
  #ifdef USE_INSTANCING
  M=modelMatrix*instanceMatrix;
  #endif
  vec4 w=M*vec4(position,1.);
  vN=normalize(mat3(M)*(normal/vec3(dot(M[0].xyz,M[0].xyz),dot(M[1].xyz,M[1].xyz),dot(M[2].xyz,M[2].xyz))));
  vW=w.xyz;vLow=position.y;
  vec4 mvPosition=viewMatrix*w;
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `varying vec3 vN,vW;varying float vLow;uniform vec3 uLit,uShade,uUnder,uRim;uniform float uTime;
#include <common>
#include <fog_pars_fragment>
${GLSL_NOISE}
float fold(vec2 p){return sqrt(.02+abs(vnoise(p)*2.-1.));}
float billow(vec3 p){return fold(p.xz*.23+p.y*.17)*.55+fold(p.zy*.52+p.x*.31)*.3+fold(p.xy*1.1+p.z*.7)*.15;}
void main(){
  vec3 n=normalize(vN),ray=cameraPosition-vW,v=normalize(ray);
  // billows on the billows: a bump that softens with distance
  float e=.22,near=smoothstep(260.,20.,length(ray)),h=billow(vW);
  vec3 slope=vec3(billow(vW+vec3(e,0.,0.))-h,billow(vW+vec3(0.,e,0.))-h,billow(vW+vec3(0.,0.,e))-h)/e;
  n=normalize(n-(slope-dot(slope,n)*n)*(.3+.7*near)*.55);
  float sun=smoothstep(-.35,.95,dot(n,uSunDir)),up=n.y*.5+.5,edge=pow(1.-max(dot(normalize(vN),v),0.),3.5);
  vec3 c=mix(uShade,uLit,clamp(sun*.7+up*.34-.06+(h-.5)*.35,0.,1.));
  c=mix(c,uUnder,smoothstep(.42,0.,up)*.5);
  c+=uRim*edge*(.05+.35*sun);
  gl_FragColor=vec4(c*.72,1.);
  #include <fog_fragment>
}`,
  });
  return material;
}

/** Spheres pressed together: each [x, y, z, r]. Small ones are made with fewer triangles. */
function puffs(list, detail) {
  return mergeGeometries(
    list.map(([x, y, z, r]) => {
      const g = new THREE.IcosahedronGeometry(r, Math.max(0, detail - (r < 0.2 ? 1 : 0))),
        n = g.attributes.normal,
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r);
      g.scale(1, 0.78, 1);
      return g.translate(x, y, z);
    }),
  );
}
const asProp = (list, near, radius) => ({
  height: 1,
  radius,
  lods: LEVELS.map(([detail, reach]) => ({
    geometry: puffs(list, detail),
    to: reach ? near * reach : undefined,
    material: cloudMaterial(),
  })),
});

/** A mound about 2 across with its top near y = 0, broad enough to stand on, and curls all round its edge. */
export function cloudIsle(seed = 1) {
  const r = rng(seed * 77 + 5),
    list = [[0, -0.36, 0, 0.5]];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + r() * 0.4,
      k = 0.46 + r() * 0.2,
      size = 0.26 + r() * 0.1;
    list.push([Math.cos(a) * k, -size * 0.8 + (r() - 0.4) * 0.05, Math.sin(a) * k, size]);
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 6.283 + r() * 0.5,
      k = 0.72 + r() * 0.22,
      size = 0.08 + r() * 0.13;
    list.push([Math.cos(a) * k, -0.1 - r() * 0.24, Math.sin(a) * k, size]);
  }
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.283,
      k = r() * 0.45;
    list.push([Math.cos(a) * k, -0.52 - r() * 0.16 + k * 0.3, Math.sin(a) * k, 0.12 + r() * 0.14]);
  }
  return asProp(list, 70, 1);
}

/** A long loose bank about 2 across and 4 along, for the side of the road. */
export function cloudBank(seed = 1) {
  const r = rng(seed * 131 + 9),
    list = [];
  for (let i = 0; i < 13; i++) {
    const z = (i / 12 - 0.5) * 3.6,
      taper = 1 - Math.pow(Math.abs(z) / 2.1, 3),
      size = (0.3 + r() * 0.3) * taper + 0.08;
    list.push([(r() - 0.5) * 1.1, -size * 0.6 + r() * 0.16, z, size]);
    if (i % 2) list.push([(r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.4), -0.12 - r() * 0.1, z + r() * 0.3, 0.1 + r() * 0.1]);
  }
  return asProp(list, 34, 2);
}
