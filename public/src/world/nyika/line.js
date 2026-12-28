// The railway's route through Nyika and the river's, shared by everything that has to keep out of their way.
import * as THREE from 'three';

/** Top of the rails, [x, z, y]. It comes down from the north, runs beside the train straight, swings west over the road, crosses
 *  the plain and leaves over the last bend. */
const RAILS = [
  [978, -1190, 25],
  [950, -980, 24.5],
  [922, -760, 23.5],
  [909, -560, 22.5],
  [907, -400, 21.5],
  [907, -240, 20.2],
  ...swing([800, -86], 106, 0, 100, 9, 19, 17.9),
  [700, -6, 16.8],
  [600, -14, 14.4],
  [470, 22, 10.8],
  [330, 58, 8.6],
  [190, 84, 9.2],
  [50, 102, 14.2],
  [-60, 104, 17],
  [-115, 102, 17.6],
  [-200, 96, 17.6],
  [-360, 60, 17],
  [-610, -26, 16],
];

function swing([cx, cz], r, from, to, n, y0, y1) {
  return Array.from({ length: n }, (_, i) => {
    const a = THREE.MathUtils.degToRad(from + ((to - from) * i) / (n - 1));
    return [cx + r * Math.cos(a), cz + r * Math.sin(a), y0 + ((y1 - y0) * i) / (n - 1)];
  });
}

const curve = new THREE.CatmullRomCurve3(
  RAILS.map(([x, z, y]) => new THREE.Vector3(x, y, z)),
  false,
  'centripetal',
);
export const railPoints = curve.getSpacedPoints(340);

/** Where the road passes under the line: under the train at 21.24, and on the way home at 28.66. */
export const CROSSINGS = [
  [789, 19],
  [-115, 102],
];

/** Middle of the river, upstream first: a green pool on the plain, the ford, then away to the south. */
export const RIVER = [
  [668, -52],
  [664, -14],
  [640, 36],
  [628, 84],
  [606, 138],
  [622, 214],
  [690, 300],
  [706, 410],
  [640, 540],
  [610, 700],
];
export const WATER_Y = 3.04;

/** Distance in plan from (x, z) to a line of points. */
export function distanceTo(points, x, z) {
  let best = 1e9;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1],
      ax = a.x ?? a[0],
      az = a.z ?? a[1],
      bx = (b.x ?? b[0]) - ax,
      bz = (b.z ?? b[1]) - az;
    const k = Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
    best = Math.min(best, Math.hypot(x - ax - bx * k, z - az - bz * k));
  }
  return best;
}

const railCoarse = railPoints.filter((_, i) => i % 6 === 0);
export const railDistance = (x, z) => distanceTo(railCoarse, x, z);
export const riverDistance = (x, z) => distanceTo(RIVER, x, z);
