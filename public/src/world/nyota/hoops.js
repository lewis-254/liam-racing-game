// Rings of light: beads, petals and triangles from the border of a kanga, bent round into a hoop. They stand across the road and turn slowly.
import * as THREE from 'three';
import { Kit, propMaterial } from '../kit.js';
import { quality } from '../../core/quality.js';
import { GOLD, ROSE, CREAM } from './lap.js';

const TAU = Math.PI * 2;
export const hoopMaterial = () => propMaterial({ double: true, wind: 0, rough: 0.5 });

/** Flat shape facing the road, `out` metres from the middle, repeated round the hoop. */
function around(k, count, out, points, phase = 0) {
  for (let i = 0; i < count; i++) {
    const a = ((i + phase) / count) * TAU;
    k.group({ rz: a }, () =>
      k.slab(
        points.map(([x, y]) => [x, y + out]),
        0.12,
        { z: -0.06 },
      ),
    );
  }
}
const petal = (w, l) => [
  [0, 0],
  [w * 0.7, l * 0.3],
  [w, l * 0.55],
  [w * 0.55, l * 0.85],
  [0, l],
  [-w * 0.55, l * 0.85],
  [-w, l * 0.55],
  [-w * 0.7, l * 0.3],
];
const tooth = (w, l) => [
  [-w, 0],
  [w, 0],
  [0, l],
];

/** Three designs. main and second are the colours of the threads. */
export function hoop(radius, design = 'petals', main = GOLD, second = ROSE) {
  const k = new Kit(),
    fine = { low: 0.5, medium: 0.75 }[quality.tier] || 1,
    seg = Math.round((60 + radius) * fine);
  const thick = 0.1 + radius * 0.009,
    count = Math.round(Math.min(radius * 2.2, 120) * fine) & ~1;
  k.paint(new THREE.Color(main).lerp(new THREE.Color(CREAM), 0.4), { glow: 2 }).torus(radius, thick, { seg, sides: 6 });
  if (design === 'petals') {
    k.paint(second, { glow: 0.7 });
    around(k, count, radius + thick * 2, petal(radius * 0.055, radius * 0.16));
    k.paint(CREAM, { glow: 1.1 });
    around(k, count, radius + thick * 2, petal(radius * 0.018, radius * 0.1), 0.5);
    k.paint(second, { glow: 0.8 }).torus(radius * 0.93, thick * 0.5, { seg, sides: 4 });
  } else if (design === 'teeth') {
    k.paint(second, { glow: 0.7 });
    around(k, count, radius + thick, tooth(radius * 0.06, radius * 0.13));
    k.paint(main, { glow: 1 });
    around(k, count, -radius * 0.985, tooth(radius * 0.035, radius * 0.06));
    k.paint(second, { glow: 0.8 }).torus(radius * 1.17, thick * 0.5, { seg, sides: 4 });
  } else {
    k.paint(CREAM, { glow: 1.9 });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU,
        big = i % 4 === 0;
      k.ball(radius * (big ? 0.035 : 0.018), { x: Math.cos(a) * radius * 1.07, y: Math.sin(a) * radius * 1.07, seg: 8, rows: 5 });
    }
    k.paint(second, { glow: 0.85 }).torus(radius * 1.14, thick * 0.6, { seg, sides: 4 });
  }
  return k.build();
}

/** Hoops that turn about the direction of the road. add(object, speed), then update(dt). */
export class Turning {
  constructor() {
    this.list = [];
  }
  add(object, speed) {
    object.rotationAutoUpdate = true;
    this.list.push([object, speed]);
    return object;
  }
  update(dt) {
    for (const [object, speed] of this.list) object.rotateZ(speed * dt);
  }
}

/** One hoop as a mesh that throws no shadow. */
export function hoopMesh(geometry, name = 'hoop') {
  const m = new THREE.Mesh(geometry, hoopMaterial());
  m.name = name;
  return m;
}
