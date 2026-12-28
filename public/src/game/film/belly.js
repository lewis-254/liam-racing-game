// The underside of a car. A race never shows it, so the models end at the sills; a film looks up at a car that flies overhead.
// A dark floor with its ribs goes under the body, and a backing plate behind every wheel, so that nobody sees the sky through a car.
import * as THREE from 'three';

// How high the floor of each car lies above the road, and how far short of its nose and its tail it stops.
// The buggy and the single-seater are not here: they are built all round.
const FLOORS = {
  farasi: { low: 0.22, nose: 0.2, tail: 0.3 },
  kifaru: { low: 0.22, nose: 0.24, tail: 0.3 },
  tembo: { low: 0.46, nose: 0.4, tail: 0.4 },
  nganya: { low: 0.27, nose: 0.26, tail: 0.26 },
  heroe: { low: 0.22, nose: 0.22, tail: 0.75 },
  kivuli: { low: 0.22, nose: 0.3, tail: 0.3 },
  yai: { low: 0.3, nose: 0.34, tail: 0.34 },
};
const THICK = 0.07;
const GAP = 0.05; // from the floor to a wheel

/** The outline seen from above: wide between the axles, narrow where the wheels are, rounded off at both ends. */
function outline({ z0, z1, half, front, rear }) {
  const waist = half * 0.84,
    nose = half * 0.66;
  const slim = w => Math.abs(w.x) - w.wide - GAP;
  const side = [
    [nose, z0],
    [Math.min(nose, slim(front)), front.z - front.r - GAP],
    [slim(front), front.z + front.r + GAP],
    [waist, front.z + front.r + GAP * 3],
    [waist, rear.z - rear.r - GAP * 3],
    [slim(rear), rear.z - rear.r - GAP],
    [slim(rear), rear.z + rear.r + GAP],
    [nose, z1],
  ];
  const points = [
    ...side,
    ...side
      .slice()
      .reverse()
      .map(([x, z]) => [-x, z]),
  ];
  return new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
}
/** A strip along the car, standing out below the floor. */
function rib(x, a, b, wide) {
  return new THREE.Shape(
    [
      [x - wide, a],
      [x + wide, a],
      [x + wide, b],
      [x - wide, b],
    ].map(p => new THREE.Vector2(...p)),
  );
}
/** Shapes are drawn on the wall; this lays them on the road with their upper side at y. */
function slab(shapes, y, thick) {
  const g = new THREE.ExtrudeGeometry(shapes, { depth: thick, bevelEnabled: false });
  return g.rotateX(Math.PI / 2).translate(0, y, 0);
}

/** Give a car model its underside: { show(on), remove() }, or null for a car that needs none. It costs nothing while the car has its wheels on the road. */
export function belly(model) {
  const { wheels, dims, body, id } = model;
  const floor = FLOORS[id];
  if (!floor || wheels.length < 4) return null;
  const wheel = w => ({ x: w.x, z: w.z, r: w.r, wide: Math.max(0.11, w.r * 0.4) });
  const plan = {
    z0: (dims.z0 ?? -dims.length / 2) + floor.nose,
    z1: (dims.z1 ?? dims.length / 2) - floor.tail,
    half: dims.width / 2,
    front: wheel(wheels[0]),
    rear: wheel(wheels[2]),
  };
  const dark = new THREE.MeshStandardMaterial({ color: '#17161b', roughness: 0.82, metalness: 0.1 });
  const ribs = new THREE.MeshStandardMaterial({ color: '#2b2a31', roughness: 0.55, metalness: 0.45 });
  const made = [],
    put = (geometry, material, parent) => {
      const m = new THREE.Mesh(geometry, material);
      parent.add(m);
      made.push(m);
      return m;
    };
  const { front, rear } = plan;
  put(slab([outline(plan)], floor.low + THICK, THICK), dark, body);
  const from = front.z + front.r * 0.4,
    to = rear.z - rear.r * 0.4;
  put(slab([rib(0, front.z - front.r, plan.z1 - 0.15, 0.09), rib(-0.34, from, to, 0.025), rib(0.34, from, to, 0.025)], floor.low, 0.035), ribs, body);
  for (const w of wheels) {
    const plate = put(new THREE.CircleGeometry(w.r * 0.74, 20), dark, w.pivot),
      inwards = -Math.sign(w.x);
    plate.rotation.y = (inwards * Math.PI) / 2;
    plate.position.x = inwards * wheel(w).wide * 0.8;
  }
  return {
    show(on) {
      for (const m of made) m.visible = on;
    },
    remove() {
      for (const m of made) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      dark.dispose();
      ribs.dispose();
    },
  };
}
