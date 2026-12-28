// Beams of light in wet air: headlamps, party lights, the crown of the round tower.
// They only add light to the picture, so they never hide anything, and the whole set is one draw call.
import * as THREE from 'three';
import { notInPuddles } from './thrift.js';

const VERTEX = `varying float vAlong, vEdge; varying vec3 vTint;
  void main() {
    vAlong = uv.y;
    #ifdef USE_INSTANCING_COLOR
      vTint = instanceColor;
    #else
      vTint = vec3(1.);
    #endif
    vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.);
    vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
    vEdge = abs(dot(n, normalize(cameraPosition - p.xyz)));
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;
const FRAGMENT = `uniform float uPower; varying float vAlong, vEdge; varying vec3 vTint;
  void main() { gl_FragColor = vec4(vTint * pow(vEdge, 2.) * pow(1. - vAlong, 1.5) * uPower, 1.); }`;

const UP = new THREE.Vector3(0, 1, 0);

/**
 * count beams, each `length` metres long, `narrow` wide at the lamp and `wide` at the far end.
 * aim(i, from, towards, colour) points one of them; call done() after aiming. power: how bright.
 */
export function lightBeams(ctx, count, { length = 60, narrow = 0.3, wide = 4, power = 0.2, name = 'beams' } = {}) {
  const shape = new THREE.CylinderGeometry(wide, narrow, length, 10, 1, true).translate(0, length / 2, 0);
  const power01 = { value: power };
  const material = new THREE.ShaderMaterial({
    uniforms: { uPower: power01 },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.InstancedMesh(shape, material, count),
    spot = new THREE.Object3D(),
    way = new THREE.Vector3(),
    tint = new THREE.Color();
  mesh.frustumCulled = false;
  mesh.name = name;
  for (let i = 0; i < count; i++) mesh.setColorAt(i, tint.set('#ffffff'));
  ctx.add(notInPuddles(mesh));
  ctx.onDispose(() => {
    material.dispose();
    shape.dispose();
  });
  return {
    mesh,
    power: power01,
    aim(i, from, towards, colour) {
      spot.position.set(from.x, from.y, from.z);
      spot.quaternion.setFromUnitVectors(UP, way.set(towards.x, towards.y, towards.z).normalize());
      spot.updateMatrix();
      mesh.setMatrixAt(i, spot.matrix);
      if (colour) mesh.setColorAt(i, tint.set(colour));
    },
    done() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
