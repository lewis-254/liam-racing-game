// Something worth seeing behind each parcel: a nut as big as a door for Kivuli's bolt, and Bibi Nuru's own corner with the kettle on.
// (Sable's flask hangs in the tail of the comet, and that is enough.)
import * as THREE from 'three';
import { hoopMaterial } from './hoops.js';
import { Kit } from '../kit.js';
import { prop, place, structMaterial } from '../props/signs.js';
import { onRoad, roadSpot } from './frame.js';
import { cloudIsle } from './clouds.js';

/** A six-sided nut of light, standing beside the very top of the loop. */
function nut(ctx) {
  const k = new Kit(),
    six = r => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r]);
  const round = Array.from({ length: 20 }, (_, i) => [Math.cos((-i / 10) * Math.PI) * 1.5, Math.sin((-i / 10) * Math.PI) * 1.5]);
  k.paint('#ffc83d', { glow: 0.7, gloss: 0.6 }).slab(six(2.9), 0.9, { holes: [round], bevel: 0.16, z: -0.45 });
  for (const r of [1.62, 1.8])
    k.paint('#fff1d6', { glow: 1.7 }).torus(r, 0.05, { z: 0.64, seg: 28, sides: 4 }).torus(r, 0.05, { z: -0.64, seg: 28, sides: 4 });
  const mesh = new THREE.Mesh(k.build(), hoopMaterial()),
    s = ctx.track.sAt(5.98);
  mesh.name = 'golden nut';
  ctx.add(onRoad(ctx.track, mesh, s, -14.2, 1.6));
  ctx.update(dt => mesh.rotateZ(dt * 0.35));
}

/** A stool, a table with a kettle and two cups, a lantern, on a small kanga, on a small cloud. */
function corner() {
  const draw = lod => k => {
    const seg = lod ? 8 : 16;
    k.print('kanga:jua', 4.6, 3.1, { y: 0.03, rx: -Math.PI / 2 });
    k.paint('#8a5a33', { gloss: 0.2 }).cyl(0.62, 0.56, 0.07, { y: 0.52, seg }).cyl(0.09, 0.13, 0.5, { y: 0.03, seg: 8 });
    for (const x of [-1.25, 1.25]) {
      k.paint('#6e4226').cyl(0.36, 0.3, 0.1, { x, y: 0.4, z: 0.2, seg });
      for (let i = 0; i < 3; i++) k.cyl(0.035, 0.05, 0.42, { x: x + Math.cos(i * 2.1) * 0.2, y: 0, z: 0.2 + Math.sin(i * 2.1) * 0.2, seg: 5 });
    }
    k.paint('#12b5ae', { gloss: 0.7 }).lathe(
      [
        [0, 0],
        [0.2, 0],
        [0.25, 0.1],
        [0.2, 0.24],
        [0.07, 0.3],
        [0.03, 0.36],
        [0, 0.37],
      ],
      { y: 0.59, seg },
    );
    if (!lod)
      k.paint('#12b5ae', { gloss: 0.7 })
        .tube(
          [
            [0.2, 0.7, 0],
            [0.34, 0.78, 0],
            [0.4, 0.88, 0],
          ],
          [0.04, 0.02],
          { sides: 5 },
        )
        .torus(0.17, 0.018, { y: 0.86, seg: 14, sides: 4 });
    for (const [x, z] of [
      [-0.36, 0.2],
      [0.12, 0.38],
    ])
      k.paint('#fff6e4', { gloss: 0.5 }).cyl(0.075, 0.05, 0.1, { x, y: 0.59, z, seg: 9 });
    k.paint('#c8952a', { gloss: 0.6 }).cyl(0.17, 0.2, 0.08, { x: 1.9, z: -0.9, seg: 9 }).cone(0.2, 0.16, { x: 1.9, y: 0.56, z: -0.9, seg: 9 });
    k.paint('#ffb04a', { glow: 2.2 }).cyl(0.14, 0.14, 0.46, { x: 1.9, y: 0.09, z: -0.9, seg: 9 });
  };
  return prop(
    [
      [draw(0), 60],
      [draw(1), 400],
    ],
    { material: structMaterial({ double: true }) },
  );
}

export function presents(ctx) {
  nut(ctx);
  const { track } = ctx,
    spot = roadSpot(track, track.sAt(34.62), -15, -0.35, { ry: -Math.PI / 2 - 0.3 });
  ctx.field(cloudIsle(3), [{ ...spot, rx: 0, rz: 0, y: spot.y + 0.05, s: 5 }], { cast: false, receive: false });
  ctx.add(place(corner(), { x: spot.x, y: spot.y, z: spot.z, ry: spot.ry, s: 1.7 }));
}
