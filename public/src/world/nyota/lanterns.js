// Paper lanterns that drift up out of the clouds, glow for a while and fade among the stars. Whole swarms in one draw call.
import * as THREE from 'three';
import { G } from '../../render/shared.js';
import { Kit } from '../kit.js';
import { rng } from '../../core/math.js';
import { quality } from '../../core/quality.js';

let shape, material;
function lantern() {
  if (shape) return shape.clone();
  const k = new Kit();
  // hundreds are in the air at once, so each is only a paper shell of five rings
  k.paint('#ffb04a').lathe(
    [
      [0.27, 0],
      [0.38, 0.2],
      [0.5, 0.6],
      [0.4, 0.98],
      [0, 1.18],
    ],
    { seg: 7 },
  );
  return (shape = k.build()).clone();
}
function paper() {
  return (material ||= new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: G.uTime },
    vertexShader: `attribute vec4 aHome,aWay;varying float vH,vGlow,vEdge,vRib;varying vec3 vTint;uniform float uTime;
void main(){
  float t=fract(aWay.x+uTime*aWay.y),turn=uTime*.3+aWay.x*40.;
  float sway=min(3.,.3+aHome.w*.03);
  vec3 c=aHome.xyz+vec3(sin(uTime*.35+aWay.x*30.)*sway,t*aHome.w,cos(uTime*.28+aWay.x*21.)*sway);
  float grow=smoothstep(0.,.08,t)*smoothstep(1.,.86,t)*aWay.z;
  mat2 spin=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
  vec3 p=position,n=normal;p.xz=spin*p.xz;n.xz=spin*n.xz;
  vH=position.y;vGlow=.8+.2*sin(uTime*3.+aWay.x*60.);
  // paper lit from inside: brightest where you look straight at it, deeper towards the rim, with a bamboo rib at every corner
  vEdge=1.-abs(normalize(mat3(viewMatrix)*n).z);
  vRib=cos(atan(position.z,position.x)*7.);
  vTint=mix(vec3(1.,.62,.24),vec3(1.,.42,.50),step(.66,aWay.w));
  gl_Position=projectionMatrix*viewMatrix*vec4(c+p*grow,1.);
}`,
    fragmentShader: `varying float vH,vGlow,vEdge,vRib;varying vec3 vTint;
void main(){
  float flame=smoothstep(1.,.05,vH)*(1.-.65*vEdge*vEdge);
  vec3 c=mix(vTint*vec3(.8,.42,.4),vTint*vec3(1.4,1.12,.62),flame)*(.86+.14*vRib);
  gl_FragColor=vec4(c*vGlow*1.15,1.);}`,
  }));
}

/** One draw call of lanterns: four numbers each for where it starts and how far it climbs, and for how it goes. */
function swarm(ctx, homes, ways, name) {
  const g = new THREE.InstancedBufferGeometry().copy(lantern()),
    box = new THREE.Box3(),
    v = new THREE.Vector3();
  for (let i = 0; i < homes.length; i += 4) {
    box.expandByPoint(v.set(homes[i], homes[i + 1], homes[i + 2]));
    box.expandByPoint(v.set(homes[i], homes[i + 1] + homes[i + 3], homes[i + 2]));
  }
  g.instanceCount = homes.length / 4;
  g.setAttribute('aHome', new THREE.InstancedBufferAttribute(new Float32Array(homes), 4));
  g.setAttribute('aWay', new THREE.InstancedBufferAttribute(new Float32Array(ways), 4));
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  g.boundingSphere.radius += 6;
  const m = new THREE.Mesh(g, paper());
  m.name = name;
  m.userData.ghost = true;
  return ctx.add(m);
}

/** home: r => [x, y, z] chooses where one starts; they climb `rise` metres in about `seconds`. */
export function lanterns(ctx, { count, home, rise = 90, seconds = 40, size = [0.9, 1.8], seed = 5 }) {
  const r = rng(seed),
    n = Math.round(count * Math.min(1, quality.particles)),
    homes = [],
    ways = [];
  for (let i = 0; i < n; i++) {
    homes.push(...home(r), rise * (0.7 + r() * 0.5));
    ways.push(r(), 1 / (seconds * (0.8 + r() * 0.5)), size[0] + r() * (size[1] - size[0]), r());
  }
  return swarm(ctx, homes, ways, 'lanterns');
}

/** Lanterns that stay where they are put and only breathe: spots [[x, y, z], ...]. Every `rose`-th one is rose, the others gold. */
export function garland(ctx, spots, { size = 2, rose = 3, seed = 8 } = {}) {
  const r = rng(seed),
    homes = [],
    ways = [];
  spots.forEach(([x, y, z], i) => {
    homes.push(x, y, z, 0);
    // fully grown, and no climbing
    ways.push(0.3 + r() * 0.4, 0, size * (0.85 + r() * 0.3), i % rose ? 0.2 : 0.9);
  });
  return swarm(ctx, homes, ways, 'garland');
}
