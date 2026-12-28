// Where the lava runs. One river: it falls off the eastern cliffs, runs beside the road to the broken bridge, passes under it, winds through the
// middle of the loop and fills the lake under the start line. Everything else in this world asks how far away it is.
import * as THREE from 'three';
import { smooth } from '../../core/math.js';

export const LAVA_Y = -1; // height of the surface; the road is 9 m above it at its lowest

// [x, z, half width], from the foot of the fall to the far end of the lake
const COURSE = [
  [1148, -154, 20],
  [1108, -141, 26],
  [1050, -132, 29],
  [985, -116, 30],
  [928, -94, 30],
  [884, -50, 30],
  [866, 10, 29],
  [820, 72, 33],
  [738, 116, 34],
  [642, 118, 32],
  [556, 142, 36],
  [464, 160, 50],
  [362, 140, 68],
  [272, 92, 68],
  [206, 20, 66],
  [176, -62, 60],
  [166, -150, 58],
  [172, -226, 44],
  [190, -282, 16],
];

const curve = new THREE.CatmullRomCurve3(
  COURSE.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal',
);
const STEPS = 150;

/** The river as evenly spaced samples: { x, z, w (half width), nx, nz (unit vector to its right), s (metres from the fall) }. */
export const RIVER = (() => {
  const out = [];
  let s = 0;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS,
      p = curve.getPoint(t),
      d = curve.getTangent(t),
      k = t * (COURSE.length - 1);
    const a = Math.min(COURSE.length - 2, Math.floor(k)),
      w = COURSE[a][2] + (COURSE[a + 1][2] - COURSE[a][2]) * smooth(0, 1, k - a);
    if (i) s += Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z);
    out.push({ x: p.x, z: p.z, w, nx: -d.z, nz: d.x, s });
  }
  return out;
})();

/** Metres from (x, z) to the edge of the lava; negative on it. */
export function lavaDistance(x, z) {
  let best = 1e9;
  for (let i = 1; i < RIVER.length; i++) {
    const a = RIVER[i - 1],
      b = RIVER[i],
      dx = b.x - a.x,
      dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - (a.w + (b.w - a.w) * t);
    if (d < best) best = d;
  }
  return best;
}
