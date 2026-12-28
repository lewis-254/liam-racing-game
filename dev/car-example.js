// The worked example from the top of car/models/toolkit.js, kept runnable: /dev/car.html?id=example
import { Net, fromTop, rect, rim, arches, roundLamp, wing, plate, plateArt, pipe, cabin, driver, egg } from '/src/car/models/toolkit.js';
export const dims = { length: 3.6, width: 1.7, height: 1.2, wheelbase: 2.2, track: 1.44 };
export function build(k) {
  k.dims = { ...dims };
  k.wheels({ style: { rim: 'mesh', color: '#d8d2c4' }, front: { r: 0.32, w: 0.2, x: 0.72, z: -1.1 }, rear: { r: 0.32, w: 0.24, x: 0.72, z: 1.1 } });
  const body = new Net({
    lines: ['sill', 'waist', 'shoulder', 'deck', 'centre'],
    wrap: 'both',
    crease: { shoulder: 0.7 },
    rows: [
      // both: closed at nose and tail
      [-1.8, [0, 0.24], [0, 0.32], [0, 0.42], [0, 0.44], [0, 0.45]], // a closed end has x = 0 on every line
      [-1.72, [0.5, 0.22], [0.55, 0.32], [0.52, 0.44], [0.35, 0.47], [0, 0.48]], // [z, sill, waist, shoulder, deck, centre], each [x, y] or [x, y, dz]
      [-1.1, [0.78, 0.2], [0.84, 0.36], [0.84, 0.81], [0.62, 0.84], [0, 0.69]], // keep the shoulder well above the tyre, or the arch cuts through it
      [0.0, [0.76, 0.2], [0.81, 0.36], [0.82, 0.62], [0.66, 0.69], [0, 0.72]],
      [1.1, [0.78, 0.2], [0.85, 0.36], [0.85, 0.83], [0.64, 0.87], [0, 0.79]],
      [1.7, [0.6, 0.3], [0.7, 0.42], [0.66, 0.66], [0.45, 0.72], [0, 0.74]],
      [1.8, [0, 0.34], [0, 0.44], [0, 0.62], [0, 0.68], [0, 0.7]],
    ],
  });
  let skin = arches(k, body.skin({ size: k.hi ? 0.14 : 0.4, turn: k.hi ? 0.26 : 0.5 }), { min: 0.5 }); // always give 'low' a coarser size
  const hole = skin.cut(fromTop(rect(0, 0.12, 1.16, 0.86, 0.16)), 0.06);
  k.mat('paint').skin(hole.out);
  for (const l of hole.loops)
    k.mat('black').skin(
      rim(l, [
        [0, 0],
        [0.02, -0.015],
        [0.03, 0.05],
      ]),
    );
  const t = skin.rear(0.42, 0.56),
    h = skin.front(0.4, 0.38);
  k.pair(() => {
    roundLamp(k, { at: t, r: 0.07 });
    roundLamp(k, { at: h, r: 0.06, kind: 'head' });
  }); // set on the panel, whatever its curve
  for (const s of [-1, 1]) k.lampAt('tail', s * 0.42, 0.56, t[2]).lampAt('head', s * 0.4, 0.38, h[2]); // where the game puts glows and beams
  wing(k, { y: 1.02, z: 1.62, w: 1.4, stays: [0.4], stayY: 0.7 });
  plate(k, { y: 0.45, z: 1.8 });
  pipe(k, { x: 0.2, y: 0.32, z: 1.78 });
  cabin(k, { back: 0.5, half: 0.56, belt: 0.68, dashZ: -0.34, dashW: 1.0, seatX: 0.28 });
  driver(k, { x: 0.28, y: 0.56, z: 0.14, wheel: [0.28, 0.66, -0.2] });
  egg(k, { x: -0.28, y: 0.72, z: 0.14 });
  const band = (a, b) => [
    [-0.2, a],
    [0.2, a],
    [0.2, b],
    [-0.2, b],
  ]; // one stripe, painted in all three views it crosses
  k.livery(d => {
    d.side(b =>
      b
        .circle(0, 0.44, 0.14, '#FFFDF6')
        .text(d.number, 0, 0.44, 0.16, '#17153B')
        .gap([
          [-0.5, 0.22],
          [-0.5, 0.66],
        ]),
    );
    d.top(b => b.poly(band(-1.9, 1.9), d.second));
    d.front(b => b.poly(band(0, 1), d.second));
    d.rear(b => plateArt(b.poly(band(0, 0.9), d.second), d, { y: 0.45 }));
  });
}
