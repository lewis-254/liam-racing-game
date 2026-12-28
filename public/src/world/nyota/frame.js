// Placing things along a road that loops and rolls: "up" is wherever the road says it is.
import * as THREE from 'three';
import { Track } from '../../track/track.js';

const f = Track.frame(),
  basis = new THREE.Matrix4(),
  turn = new THREE.Matrix4(),
  back = new THREE.Vector3();
const angles = new THREE.Euler(0, 0, 0, 'YXZ');

/** Matrix of a spot on the road at `s` metres: x right, y up, −z along the road, like a car. */
export function roadMatrix(track, s, d = 0, h = 0, out = new THREE.Matrix4()) {
  track.at(track.wrap(s), f);
  back.copy(f.t).negate();
  out.makeBasis(f.r, f.u, back);
  return out.setPosition(f.p.x + f.r.x * d + f.u.x * h, f.p.y + f.r.y * d + f.u.y * h, f.p.z + f.r.z * d + f.u.z * h);
}

/** The same spot as an item for InstancedField, turned by `ry` around the road's own up. */
export function roadSpot(track, s, d, h, { ry = 0, rx = 0, rz = 0, size = 1, ...more } = {}) {
  roadMatrix(track, s, d, h, basis);
  const x = basis.elements[12],
    y = basis.elements[13],
    z = basis.elements[14];
  basis.multiply(turn.makeRotationFromEuler(angles.set(rx, ry, rz, 'YXZ')));
  const e = new THREE.Euler().setFromRotationMatrix(basis, 'YXZ');
  return { x, y, z, rx: e.x, ry: e.y, rz: e.z, s: size, ...more };
}

/** Stand an object on the road's frame. */
export function onRoad(track, object, s, d = 0, h = 0) {
  roadMatrix(track, s, d, h, basis);
  basis.decompose(object.position, object.quaternion, back.set(1, 1, 1));
  return object;
}
