// The two take-offs: wedges of deep indigo with golden arrows running up them.
import * as THREE from 'three';
import { G, patch } from '../../render/shared.js';
import { GOLD, ROSE } from './lap.js';

const STEPS = 12;

/** Same shape as the ramp the cars drive on: h · t^1.4, square at the end. */
function wedge(track, ramp) {
  const pos = [],
    uv = [],
    ix = [],
    v = new THREE.Vector3(),
    half = ramp.w / 2;
  const put = (x, d, h, u, w) => {
    track.toWorld(ramp.s + x, ramp.d + d, h, v);
    pos.push(v.x, v.y, v.z);
    uv.push(u, w);
  };
  const height = t => ramp.h * Math.pow(t, 1.4) + 0.02;
  const quad = q => ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    put(t * ramp.len, -half, height(t), -half, t * ramp.len);
    put(t * ramp.len, half, height(t), half, t * ramp.len);
    if (i) quad((i - 1) * 2);
  }
  // the sides and the back glow evenly: v below zero tells the shader
  const wall = points => {
    const at = pos.length / 3;
    points.forEach(([x, d, h]) => put(x, d, h, d, -1));
    quad(at);
  };
  for (const d of [-half, half])
    for (let i = 0; i < STEPS; i++) {
      const a = i / STEPS,
        b = (i + 1) / STEPS;
      wall([
        [a * ramp.len, d, height(a)],
        [b * ramp.len, d, height(b)],
        [a * ramp.len, d, -0.3],
        [b * ramp.len, d, -0.3],
      ]);
    }
  wall([
    [ramp.len, -half, ramp.h],
    [ramp.len, half, ramp.h],
    [ramp.len, -half, -0.3],
    [ramp.len, half, -0.3],
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPlace', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

function arrows(length) {
  const m = new THREE.MeshStandardMaterial({ color: '#2a1470', roughness: 0.55, side: THREE.DoubleSide });
  const u = { uGold: { value: new THREE.Color(GOLD) }, uRose: { value: new THREE.Color(ROSE) }, uLen: { value: length } };
  return patch(m, 'nyota-ramp', s => {
    Object.assign(s.uniforms, u, { uTime: G.uTime });
    s.vertexShader =
      'attribute vec2 aPlace;varying vec2 vPlace;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vPlace=aPlace;');
    s.fragmentShader =
      'varying vec2 vPlace;uniform vec3 uGold,uRose;uniform float uLen,uTime;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `float d=abs(vPlace.x),x=vPlace.y;vec3 g=vec3(.10,.03,.30);
 if(x<-.5)g=mix(uRose,uGold,.3)*.55;
 else{float a=(x+d*.62)/4.6-uTime*1.1,f=fract(a),w=fwidth(a);
  float bar=smoothstep(.0,w*1.5+.02,f)*(1.-smoothstep(.46-w,.46+w,f)),core=bar*smoothstep(.0,.2,f)*smoothstep(.46,.26,f);
  float inside=1.-smoothstep(8.4,8.6,d);g+=mix(uRose,uGold,x/uLen)*(bar*.38+core*.9)*inside;
  g+=uGold*(smoothstep(uLen-.55,uLen-.4,x)*1.5+smoothstep(9.,9.15,d)*.7);}
 totalEmissiveRadiance+=g;`,
      );
  });
}

/** Dress the wedges that the road builder made. */
export function ramps(track, road) {
  let i = 0;
  road.traverse(o => {
    if (o.name !== 'ramp') return;
    const ramp = track.ramps[i++];
    o.geometry.dispose();
    o.geometry = wedge(track, ramp);
    o.material = arrows(ramp.len);
    o.castShadow = false;
  });
}
