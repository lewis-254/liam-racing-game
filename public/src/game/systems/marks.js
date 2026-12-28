// Light painted on the road: circles that fill up as a warning before something happens there. Used by geysers, lightning and barrels.
import * as THREE from 'three';
import { Track } from '../../track/track.js';

const M = new THREE.Matrix4(),
  S = new THREE.Vector3(),
  Z = new THREE.Vector3(),
  F = Track.frame(),
  HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

const VS = /* glsl */ `
attribute vec4 aState;   // fill 0..1, strength 0..1, seed, style (0 ring, 1 bubbling water)
attribute vec3 aTint;
varying vec2 vP; varying vec4 vS; varying vec3 vC;
#include <fog_pars_vertex>
void main(){
  vP = position.xz; vS = aState; vC = aTint;
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mvPosition; gl_Position.z -= .0006 * gl_Position.w;
  #include <fog_vertex>
}`;
const FS = /* glsl */ `
uniform float uTime; varying vec2 vP; varying vec4 vS; varying vec3 vC;
#include <fog_pars_fragment>
void main(){
  float r = length(vP), a = atan(vP.y, vP.x), w = fwidth(r) * 1.5 + .004;
  if (r > 1.) discard;
  float rim = smoothstep(.86 - w, .86, r) * smoothstep(1., 1. - w, r);
  float dash = mix(1., smoothstep(-.15, .15, sin(a * 12. + uTime * 5.)), .75);
  float fill = smoothstep(vS.x * .86, vS.x * .86 - w, r);
  float grow = smoothstep(.10, .0, abs(r - vS.x * .86)) * step(.02, vS.x);
  float light = rim * (.55 + .75 * dash) + fill * .20 + grow * .9;
  if (vS.w > .5) {                                         // bubbles: rings that rise and pop
    for (int i = 0; i < 7; i++) {
      float k = float(i) + vS.z * 9., t = fract(uTime * (.8 + .11 * float(i)) + k * .37);
      vec2 c = vec2(sin(k * 12.9), cos(k * 7.7)) * (.2 + .55 * fract(k * .713));
      float d = length(vP - c), q = .05 + .20 * t; light += smoothstep(.035, 0., abs(d - q)) * (1. - t) * 1.1 * vS.x;
    }
  }
  float alpha = clamp(light, 0., 1.) * vS.y;
  gl_FragColor = vec4(vC * (light * 1.7) * vS.y, alpha * .55);
  #include <fog_fragment>
}`;

export class Marks {
  constructor(race, max = 8) {
    this.track = race.track;
    this.max = max;
    const disc = new THREE.PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    disc.setAttribute('aState', this.state);
    disc.setAttribute('aTint', this.tint);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: FS,
      fog: true,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogNear: { value: 0 }, fogFar: { value: 1 } },
      defines: { FOG_FADE: 1 },
    });
    this.mesh = new THREE.InstancedMesh(disc, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, HIDE);
    race.world.group.add(this.mesh);
  }
  /** circle i lies at (s, d) with radius r. fill grows to 1 when it is about to happen. */
  set(i, s, d, r, fill, strength, color, bubbles = 0) {
    this.track.at(s, F);
    Z.copy(F.t).negate();
    M.makeBasis(F.r, F.u, Z).scale(S.set(r, 1, r));
    M.setPosition(F.p.x + F.r.x * d + F.u.x * 0.05, F.p.y + F.r.y * d + F.u.y * 0.05, F.p.z + F.r.z * d + F.u.z * 0.05);
    this.mesh.setMatrixAt(i, M);
    this.state.setXYZW(i, fill, strength, i * 0.37, bubbles);
    this.tint.setXYZ(i, color.r, color.g, color.b);
    this.dirty();
  }
  hide(i) {
    this.mesh.setMatrixAt(i, HIDE);
    this.dirty();
  }
  dirty() {
    this.mesh.instanceMatrix.needsUpdate = this.state.needsUpdate = this.tint.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
