// The light of the street lamps, laid properly on a road that leans into its bends.
import * as THREE from 'three';
import { Track } from '../../track/track.js';

/** Street lamps put flat pools of light on the ground; on a banked road half of each would vanish into the asphalt. This tilts them to match.
 *  The light is a little rosy and stays under its lamp: a wide amber one turns the violet asphalt to mud. */
export function leanPools(ctx, lamps, { size = 0.82, color = '#ff8a66', power = 0.42 } = {}) {
  const T = ctx.track,
    near = T.field([]),
    f = Track.frame(),
    up = new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    lean = new THREE.Quaternion();
  const mesh = lamps.pools.mesh;
  const tint = new THREE.Color(color).multiplyScalar(power);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    s.multiplyScalar(size);
    T.at(near(p.x, p.z).i * T.ds, f);
    // height of the road's own plane at this spot
    p.y = f.p.y - ((p.x - f.p.x) * f.u.x + (p.z - f.p.z) * f.u.z) / f.u.y + 0.06;
    mesh.setColorAt(i, tint);
    mesh.setMatrixAt(i, m.compose(p, lean.setFromUnitVectors(up, f.u).multiply(q), s));
  }
  mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  return lamps;
}
