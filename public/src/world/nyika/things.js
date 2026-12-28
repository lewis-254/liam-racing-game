// Things that only Nyika has: a little bush plane, thatched houses, the log gate of the reserve and a goal for a football pitch.
import * as THREE from 'three';
import { PaintKit, prop, solid } from '../props/signs.js';

const WHITE = '#f4ecda',
  RED = '#d8431f',
  YOLK = '#ffb21a',
  TEAL = '#129a92',
  DARK = '#2a2c36',
  LOG = '#7d5a3a',
  THATCH = '#c29a56';

/** Bush plane with a high wing and fat tyres. Nose toward -Z, wheels on y = 0. group, spin (the propeller), update(dt, revs). */
export function bushPlane() {
  const k = new PaintKit(),
    body = t => 0.2 + 0.62 * Math.sin((Math.min(1, 0.16 + t * 1.5) * Math.PI) / 2) * (1 - Math.max(0, t - 0.38) * 1.15);
  k.paint(WHITE, { gloss: 0.45 }).tube(
    [
      [0, 1.55, -3],
      [0, 1.6, -1.6],
      [0, 1.66, 0],
      [0, 1.72, 2],
      [0, 1.86, 4.4],
    ],
    body,
    { seg: 12, rings: 16 },
  );
  k.paint(RED, { gloss: 0.45 }).tube(
    [
      [0, 1.36, -2.7],
      [0, 1.34, -1.4],
      [0, 1.4, 0.2],
      [0, 1.62, 2.4],
      [0, 1.84, 4.42],
    ],
    t => body(t) * 0.9,
    { seg: 12, rings: 14 },
  );
  k.paint(DARK, { gloss: 0.9 }).block(1.22, 0.62, 1.5, { b: 0.2, y: 1.86, z: -0.75 });
  k.paint(WHITE, { gloss: 0.4 }).block(1.1, 0.16, 1.6, { b: 0.06, y: 2.44, z: -0.65 });
  // wing: cream with a yolk tip and a red band
  for (const s of [-1, 1]) {
    k.paint(WHITE, { gloss: 0.4 }).block(3.4, 0.16, 1.5, { b: 0.06, x: s * 1.9, y: 2.52, z: -0.6 });
    k.paint(RED, { gloss: 0.4 }).block(0.6, 0.165, 1.5, { b: 0.06, x: s * 3.9, y: 2.52, z: -0.6 });
    k.paint(YOLK, { gloss: 0.4 }).block(1.2, 0.16, 1.4, { b: 0.06, x: s * 4.8, y: 2.52, z: -0.58 });
    k.paint(DARK).tube(
      [
        [s * 0.55, 1.2, -0.7],
        [s * 2.7, 2.54, -0.6],
      ],
      0.045,
      { seg: 5 },
    );
    k.paint(DARK).tube(
      [
        [s * 0.5, 1.05, -1.1],
        [s * 1.25, 0.42, -1.2],
      ],
      0.07,
      { seg: 6 },
    );
    k.paint('#23232b').cyl(0.4, 0.4, 0.3, { x: s * 1.3, y: 0.4, z: -1.2, rz: Math.PI / 2, seg: 14 });
    k.paint(RED).block(1.5, 0.1, 0.8, { b: 0.04, x: s * 0.8, y: 1.9, z: 4.1 });
  }
  k.paint(RED, { gloss: 0.4 }).slab(
    [
      [-0.55, 0],
      [0.55, 0],
      [0.62, 1.35],
      [0.05, 1.4],
    ],
    0.1,
    { x: 0, y: 1.86, z: 4.15, ry: -Math.PI / 2, bevel: 0.03 },
  );
  for (const s of [-1, 1]) k.print('kanga:jua', 0.62, 0.5, { x: s * 0.075, y: 2.7, z: 4.2, ry: (s * Math.PI) / 2 });
  k.paint('#23232b')
    .cyl(0.14, 0.14, 0.12, { y: 0.95, z: 4.5, rz: Math.PI / 2, seg: 10 })
    .tube(
      [
        [0, 1.75, 4.3],
        [0, 1, 4.5],
      ],
      0.035,
      { seg: 5 },
    );
  k.paint(YOLK, { gloss: 0.5 }).cone(0.24, 0.5, { y: 1.55, z: -3.35, rx: -Math.PI / 2, seg: 12 });
  const group = new THREE.Group(),
    blades = new PaintKit();
  group.add(solid(k.build()));
  group.name = 'bush plane';
  for (const a of [0, Math.PI / 2])
    blades.paint('#3a3038', { gloss: 0.4 }).block(0.14, 2.1, 0.05, {
      b: 0.02,
      y: -1.05 * Math.cos(a),
      x: 1.05 * Math.sin(a),
      rz: a,
    });
  const spin = solid(blades.build(), undefined, { cast: false });
  spin.position.set(0, 1.55, -3.28);
  group.add(spin);
  return {
    group,
    spin,
    update(dt, revs) {
      spin.rotation.z += dt * revs;
    },
  };
}

/** Round house: smoothed earth walls with a painted band, a door, and a deep thatched roof. seed picks the band. */
export function hut({ seed = 1 } = {}) {
  const wall = ['#b8693c', '#c98a58', '#a65a34'][seed % 3],
    band = [
      ['#f4ecda', '#7a2f1c'],
      ['#12908a', '#f4ecda'],
      ['#ffb21a', '#7a2f1c'],
    ][seed % 3];
  const draw = lod => k => {
    const seg = lod ? 9 : 20;
    k.paint(wall, { gloss: -0.6 }).cyl(2.25, 2.38, 2.3, { y: 1.15, seg, open: true });
    k.paint(band[0], { gloss: -0.5 }).cyl(2.31, 2.33, 0.42, { y: 1.05, seg, open: true });
    if (!lod)
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        k.paint(band[1], { gloss: -0.5 }).block(0.3, 0.3, 0.05, { b: 0.02, x: Math.sin(a) * 2.33, y: 0.9, z: Math.cos(a) * 2.33, ry: a, rz: 0 });
      }
    k.paint('#3a2418').block(0.95, 1.75, 0.16, { b: 0.05, y: 0, z: 2.27 });
    k.paint(LOG).block(1.2, 0.14, 0.2, { b: 0.03, y: 1.76, z: 2.3 });
    k.paint(THATCH, { gloss: -0.8 }).lathe(
      [
        [3.35, 1.95],
        [3.3, 2.12],
        [2.5, 2.75],
        [1.4, 3.7],
        [0.35, 4.6],
        [0.1, 4.9],
        [0, 4.92],
      ],
      { seg },
    );
    k.paint('#8a6a38').cyl(3.3, 2.2, 0.3, { y: 1.95, seg, open: true });
    if (!lod)
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + seed;
        k.paint(i % 2 ? '#b0873f' : '#d2ac68').tube(
          [
            [Math.sin(a) * 3.36, 1.9, Math.cos(a) * 3.36],
            [Math.sin(a) * 1.5, 3.66, Math.cos(a) * 1.5],
            [Math.sin(a) * 0.2, 4.8, Math.cos(a) * 0.2],
          ],
          0.06,
          { seg: 4 },
        );
      }
    k.ground(1, 0.4);
  };
  return prop([
    [draw(0), 70],
    [draw(1), 700],
  ]);
}

/** The way into the reserve: two pillars of stone, logs across, and the board hanging high over the road. span: clear width.
 *  Faces +Z (cars come from there). */
export function reserveGate({ span = 31 } = {}) {
  const X = span / 2 + 1.1,
    draw = lod => k => {
      for (const s of [-1, 1]) {
        k.paint('#a98a6c', { gloss: -0.8 }).block(2.4, 3.6, 2.4, { b: 0.16, x: s * X, taper: 0.82 });
        if (!lod)
          for (let i = 0; i < 22; i++) {
            const a = i * 2.4,
              y = 0.2 + (i % 6) * 0.56;
            k.paint(['#b89a7c', '#957558', '#c4a88c'][i % 3], { gloss: -0.8 }).block(0.7 + (i % 3) * 0.16, 0.46, 0.24, {
              b: 0.09,
              x: s * X + Math.sin(a) * 0.5,
              y,
              z: (i % 2 ? 1 : -1) * (1.2 - y * 0.06),
            });
          }
        for (const [dx, dz] of [
          [-0.55, -0.55],
          [0.55, -0.55],
          [-0.55, 0.55],
          [0.55, 0.55],
        ])
          k.paint(LOG, { gloss: -0.4, jitter: 0.1 }).tube(
            [
              [s * X + dx, 3.4, dz],
              [s * X + dx * 0.8, 10.4, dz * 0.8],
            ],
            0.17,
            { seg: lod ? 5 : 8 },
          );
        k.paint(THATCH, { gloss: -0.8 }).lathe(
          [
            [1.9, 10],
            [1.85, 10.2],
            [1, 11.1],
            [0.1, 12.1],
            [0, 12.1],
          ],
          { x: s * X, seg: lod ? 8 : 14 },
        );
        k.paint(LOG).tube(
          [
            [s * X, 6.2, 0],
            [s * (X - 4.6), 9.8, 0],
          ],
          0.14,
          { seg: 6 },
        );
        if (!lod) for (const z of [-1.24, 1.24]) k.group({ x: s * X, y: 2.35, z, ry: z < 0 ? Math.PI : 0 }, () => k.print('warn:tembo', 1.1, 1.32));
      }
      for (const [y, r] of [
        [10, 0.24],
        [9.35, 0.17],
      ])
        k.paint(LOG, { gloss: -0.4 }).tube(
          [
            [-X - 0.9, y, 0],
            [0, y + 0.22, 0],
            [X + 0.9, y, 0],
          ],
          r,
          { seg: lod ? 5 : 9, rings: 10 },
        );
      k.paint('#4a3018', { gloss: -0.2 }).block(6.9, 2.55, 0.16, { b: 0.05, y: 6.72, z: 0 });
      for (const z of [0.1, -0.1]) k.group({ y: 8, z, ry: z < 0 ? Math.PI : 0 }, () => k.print('sign:hifadhi', 6.6, 2.4));
      for (const x of [-2.9, 2.9])
        k.paint('#4a3a2c').tube(
          [
            [x, 9.2, 0],
            [x, 10, 0],
          ],
          0.05,
          { seg: 5 },
        );
      k.ground(2.4, 0.45);
    };
  return prop([
    [draw(0), 160],
    [draw(1), 900],
  ]);
}

/** A goal made from three crooked poles. */
export function goal() {
  return prop([
    [
      k =>
        k
          .paint('#e9dcc0', { gloss: -0.4 })
          .tube(
            [
              [-2.4, 0, 0],
              [-2.36, 2.2, 0],
            ],
            0.06,
            { seg: 6 },
          )
          .tube(
            [
              [2.4, 0, 0],
              [2.42, 2.25, 0.04],
            ],
            0.06,
            { seg: 6 },
          )
          .tube(
            [
              [-2.6, 2.16, 0],
              [0, 2.26, 0],
              [2.66, 2.2, 0],
            ],
            0.06,
            { seg: 6 },
          ),
      400,
    ],
  ]);
}

/** A place to rest: a plank on two stones, a tin teapot on a little fire, cups, and a railwayman's lantern on a post. Faces +Z. */
export function teaStop() {
  return prop([
    [
      k => {
        for (const x of [-0.85, 0.85]) k.paint('#a98a6c', { gloss: -0.8 }).block(0.5, 0.42, 0.46, { b: 0.1, x, ry: x * 0.3 });
        k.paint('#a5774a', { gloss: -0.3 })
          .block(2.5, 0.09, 0.5, { b: 0.03, y: 0.42 })
          .block(2.4, 0.08, 0.3, { b: 0.03, y: 0.88, z: -0.3, rx: -0.2 });
        for (const x of [-0.95, 0.95]) k.paint('#8a6240').block(0.09, 0.95, 0.09, { b: 0.02, x, z: -0.27 });
        for (let i = 0; i < 8; i++) {
          const a = i * 0.785;
          k.paint(['#8d7a68', '#a8927c'][i % 2], { gloss: -0.8 }).ball(0.14, {
            x: 1.9 + Math.sin(a) * 0.38,
            y: 0.06,
            z: 0.75 + Math.cos(a) * 0.38,
            seg: 7,
          });
        }
        k.paint('#ff8a2a', { glow: 1.4 }).cone(0.17, 0.34, { x: 1.9, y: 0.17, z: 0.75, seg: 6 });
        k.paint('#3a2a20').tube(
          [
            [1.45, 0, 0.75],
            [1.55, 0.95, 0.75],
            [2.25, 0.95, 0.75],
            [2.35, 0, 0.75],
          ],
          0.025,
          { seg: 5 },
        );
        k.paint('#2f8fd0', { gloss: 0.6 })
          .lathe(
            [
              [0, 0.42],
              [0.17, 0.42],
              [0.2, 0.5],
              [0.16, 0.66],
              [0.07, 0.72],
              [0.03, 0.77],
              [0, 0.78],
            ],
            { x: 1.9, z: 0.75, seg: 14 },
          )
          .tube(
            [
              [2.06, 0.52, 0.75],
              [2.2, 0.58, 0.75],
              [2.26, 0.68, 0.75],
            ],
            0.025,
            { seg: 6 },
          );
        for (const x of [-0.5, -0.15]) k.paint('#fffdf6', { gloss: 0.5 }).cyl(0.055, 0.045, 0.1, { x, y: 0.56, z: 0.06, seg: 10 });
        k.paint('#7d5a3a').tube(
          [
            [-1.75, 0, -0.1],
            [-1.72, 1.9, -0.1],
            [-1.35, 1.86, -0.1],
          ],
          0.05,
          { seg: 6 },
        );
        k.paint('#d8431f', { gloss: 0.4 })
          .cyl(0.09, 0.11, 0.07, { x: -1.38, y: 1.42, z: -0.1, seg: 10 })
          .cone(0.11, 0.1, { x: -1.38, y: 1.76, z: -0.1, seg: 10 });
        k.paint('#ffd27a', { glow: 1.2 }).cyl(0.075, 0.075, 0.24, { x: -1.38, y: 1.58, z: -0.1, seg: 10 });
        k.ground(0.5, 0.4);
      },
      160,
    ],
  ]);
}
