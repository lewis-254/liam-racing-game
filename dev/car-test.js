// Exercises the moving and glowing parts of the car toolkit: suspension links, coil springs, underglow, lit artwork, spare wheel, lamp pod. /dev/car.html?id=test
import { Net, wing, spare, lampPod, driver, egg, sweep, LAMP } from '/src/car/models/toolkit.js';
export function build(k) {
  k.dims = { length: 3.5, width: 1.9, height: 1.4, wheelbase: 2.3, track: 1.6 };
  k.wheels({
    style: { rim: 'steel', color: '#e8e2d2' },
    front: { r: 0.38, w: 0.24, x: 0.82, z: -1.15 },
    rear: { r: 0.38, w: 0.28, x: 0.82, z: 1.15 },
  });
  k.openWheels();
  k.underglow('#20E3A2', 1.4);
  const n = new Net({
    lines: ['sill', 'waist', 'deck', 'centre'],
    wrap: 'both',
    rows: [
      [-1.7, [0, 0.4], [0, 0.5], [0, 0.58], [0, 0.6]],
      [-1.6, [0.3, 0.38], [0.36, 0.5], [0.28, 0.6], [0, 0.63]],
      [-0.4, [0.5, 0.36], [0.56, 0.55], [0.5, 0.72], [0, 0.74]],
      [0.8, [0.5, 0.36], [0.56, 0.55], [0.48, 0.8], [0, 0.84]],
      [1.5, [0.36, 0.42], [0.42, 0.55], [0.36, 0.72], [0, 0.76]],
      [1.6, [0, 0.45], [0, 0.55], [0, 0.68], [0, 0.72]],
    ],
  });
  k.mat('paint').skin(n.skin({ size: 0.15 }));
  for (const axle of ['front', 'rear']) {
    const z = axle === 'front' ? -1.15 : 1.15;
    for (const dz of [-0.22, 0.22]) {
      k.link({ axle, at: [0.42, 0.42, z + dz], hub: [-0.14, -0.1, 0], r: 0.02 });
      k.link({ axle, at: [0.42, 0.58, z + dz], hub: [-0.14, 0.12, 0], r: 0.016 });
    }
    k.link({ axle, at: [0.46, 0.92, z * 0.92], hub: [-0.16, -0.06, 0], r: 0.045, coil: true, color: '#E0221B' });
  }
  wing(k, { y: 1.3, z: 1.6, w: 1.5, flap: 0.25, stays: [0.45], stayY: 0.8 });
  spare(k, { x: 0, y: 1.0, z: 1.1, rz: Math.PI / 2, s: 0.8 });
  lampPod(k, { y: 0.66, z: -1.3 });
  k.mat('paint', { lamp: LAMP.led, coat: 0.3 }).box(0.9, 0.16, 0.03, { x: 0, y: 0.62, z: 1.66, base: false });
  driver(k, { x: 0.24, y: 0.8, z: 0 });
  egg(k, { x: -0.24, y: 0.92, z: 0 });
  k.livery(d =>
    d.rear(b =>
      b
        .poly(
          [
            [-0.45, 0.54],
            [0.45, 0.54],
            [0.45, 0.7],
            [-0.45, 0.7],
          ],
          '#050507',
        )
        .text('KASI FM', 0, 0.62, 0.09, '#FFB21A'),
    ),
  );
}
