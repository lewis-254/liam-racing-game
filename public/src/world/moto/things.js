// Things made only for this gorge: tall stacks, floodlights, the steam arches, the towers of the broken bridge, tents and lanterns.
import { PaintKit, prop } from '../props/signs.js';

const STEEL = '#8d8a92',
  RUST = '#b3502a',
  YOLK = '#ffc02e',
  INK = '#2b2430',
  SILVER = '#b9bac0';

/** A round cooling stack, narrow in the waist, with a lit ring under the lip. The origin is on the ground. */
export function stack({ h = 42, r = 11 } = {}) {
  const shape = [
    [1, 0],
    [0.86, 0.2],
    [0.74, 0.45],
    [0.68, 0.7],
    [0.7, 0.88],
    [0.76, 1],
  ].map(([a, b]) => [a * r, b * h]);
  const draw = lod => k => {
    const seg = lod ? 12 : 28;
    k.paint('#a58f88', { gloss: -0.6 }).lathe([...shape, [0.7 * r, h], [0.62 * r, h * 0.8]], { seg });
    for (const [y, c] of [
      [0.86, '#d9542a'],
      [0.93, '#efe2d2'],
    ])
      k.paint(c).lathe(
        [
          [0.715 * r, y * h - h * 0.034],
          [0.735 * r, y * h],
          [0.745 * r, y * h + h * 0.034],
        ].map(([a, b]) => [a + 0.08, b]),
        { seg },
      );
    k.paint('#ff5a24', { glow: 3 });
    for (let i = 0; i < 6; i++) k.ball(0.32, { x: Math.cos(i * 1.047) * r * 0.78, y: h * 0.985, z: Math.sin(i * 1.047) * r * 0.78, seg: 5, rows: 4 });
    k.ground(9, 0.5);
  };
  return prop([
    [draw(0), 260],
    [draw(1), 2200],
  ]);
}

/** Floodlight on a lattice mast, facing +Z. */
export function floodlight({ h = 15 } = {}) {
  const draw = lod => k => {
    k.paint(STEEL, { gloss: 0.3 });
    for (const [x, z] of [
      [-0.4, -0.35],
      [0.4, -0.35],
      [0, 0.4],
    ])
      k.cyl(0.05, 0.08, h, { x, z, seg: 5 });
    if (!lod)
      for (let y = 0.8; y < h; y += 1.5)
        k.box(0.86, 0.05, 0.05, { y, z: -0.35, rz: 0.5 }).box(0.86, 0.05, 0.05, { y: y + 0.7, z: 0, ry: 1, rz: -0.5 });
    k.paint(INK).box(3.2, 1.7, 0.22, { y: h, rx: 0.38, base: false });
    k.paint('#fff0cf', { glow: 4.5 });
    for (let i = 0; i < 6; i++)
      k.cyl(0.36, 0.36, 0.06, {
        x: ((i % 3) - 1) * 1,
        y: h + (i > 2 ? 0.36 : -0.42) + 0.02,
        z: 0.16 + (i > 2 ? 0.14 : -0.16),
        rx: Math.PI / 2 + 0.38,
        seg: 9,
        base: false,
      });
  };
  return prop([
    [draw(0), 120],
    [draw(1), 700],
  ]);
}

/** Steam pipes that climb over the road as one great square arch. The road runs along Z; span is the clear width, clear the headroom. */
export function pipeArch({ span = 27, clear = 9.4, pipes = 3, lamp = '#ff4a1c' } = {}) {
  const bands = ['#ff7a3a', '#ffd23a', '#7fc4d8'];
  const draw = lod => k => {
    for (let i = 0; i < pipes; i++) {
      const r = [0.62, 0.44, 0.52][i % 3],
        z = (i - (pipes - 1) / 2) * 1.5,
        x = span / 2 + 1.1 + i * 0.25,
        y = clear + r + 0.3 + i * 0.45,
        c = 1.3;
      const path = [
        [-x - 6, 0.9, z],
        [-x - c, 0.9, z],
        [-x - 0.35, 1.2, z],
        [-x, 0.9 + c, z],
        [-x, y - c, z],
        [-x + 0.35, y - 0.35, z],
        [-x + c, y, z],
        [0, y, z],
        [x - c, y, z],
        [x - 0.35, y - 0.35, z],
        [x, y - c, z],
        [x, 0.9 + c, z],
        [x + 0.35, 1.2, z],
        [x + c, 0.9, z],
        [x + 6, 0.9, z],
      ];
      k.paint(i === 1 ? '#c9782f' : SILVER, { gloss: 0.55 }).tube(path, r, { sides: lod ? 6 : 12, seg: path.length - 1, straight: true, cap: false });
      if (lod) continue;
      k.paint(bands[i % 3], { gloss: 0.4 });
      for (const e of [-1, 1]) for (const h of [3.2, clear - 1.6]) k.cyl(r + 0.1, r + 0.1, 0.5, { x: e * x, y: h, z, seg: 12 });
      k.paint('#6d6862', { gloss: 0.3 });
      for (const q of [-0.32, 0, 0.32]) k.cyl(r + 0.16, r + 0.16, 0.16, { x: q * span, y, z, rz: Math.PI / 2, seg: 12, base: false });
    }
    // the yellow frame that carries them
    const X = span / 2 + 2.6,
      W = (pipes * 1.5) / 2 + 0.5;
    k.paint(YOLK, { gloss: 0.25 });
    for (const x of [-X, X]) {
      for (const z of [-W, W]) k.box(0.34, clear + 0.5, 0.34, { x, z });
      k.box(0.3, 0.3, W * 2, { x, y: clear, base: false });
      if (!lod)
        for (const s of [-1, 1])
          k.box(0.16, Math.hypot(clear * 0.8, W * 2), 0.16, { x, y: clear * 0.5, rx: s * Math.atan2(W * 2, clear * 0.8), base: false });
    }
    for (const z of [-W, W]) k.box(X * 2, 0.42, 0.3, { y: clear + 0.15, z, base: false });
    if (!lod)
      for (let i = 0; i < 9; i++)
        k.paint(i % 2 ? INK : YOLK, { gloss: 0.2 }).box(2, 0.36, 0.06, { x: (i - 4) * 2, y: clear + 0.16, z: W + 0.18, base: false });
    k.paint(lamp, { glow: 5 });
    for (const x of [-X, X]) k.ball(0.26, { x, y: clear + 0.95, z: W, seg: 8, rows: 6 });
    // valve wheels at the height of a hand
    if (!lod)
      for (const x of [-1, 1])
        k.group({ x: x * (span / 2 + 1.1), y: 1.9, z: W - 0.1 }, () => {
          k.paint('#e0301f', { gloss: 0.4 }).torus(0.55, 0.07, { sides: 6, seg: 18 });
          for (let i = 0; i < 3; i++) k.box(1.04, 0.07, 0.07, { rz: i * 1.047, base: false });
        });
    k.ground(2, 0.5);
  };
  return prop([
    [draw(0), 130],
    [draw(1), 700],
  ]);
}

/** One of the two towers of the old bridge: a steel portal that the road passes under, cables still hanging from it. foot: metres it goes down. */
export function bridgeTower({ span = 27, h = 27, foot = 16 } = {}) {
  const draw = lod => k => {
    const X = span / 2 + 1.3;
    for (const e of [-1, 1]) {
      k.paint(RUST, { gloss: 0.15 });
      for (const z of [-1.5, 1.5]) k.box(0.75, h + foot, 0.75, { x: e * X, y: -foot, z });
      if (!lod)
        for (let y = -foot + 2; y < h - 2; y += 4.2)
          k.box(0.22, 5.1, 0.22, { x: e * X, y: y + 2.1, rx: 0.62, base: false }).box(0.22, 5.1, 0.22, {
            x: e * X,
            y: y + 2.1,
            rx: -0.62,
            base: false,
          });
      k.box(1.3, 0.8, 4.6, { x: e * X, y: h });
      k.paint('#ff3b1c', { glow: 5, sway: 0 }).ball(0.36, { x: e * X, y: h + 1.2, seg: 8, rows: 6 });
      k.paint('#4a3a44').box(3, 1.2, 5.4, { x: e * X, y: -foot });
    }
    k.paint(RUST, { gloss: 0.15 });
    for (const y of [15.5, h - 1.4]) for (const z of [-1.5, 1.5]) k.box(X * 2, 0.8, 0.5, { y, z, base: false });
    if (!lod) for (let i = 0; i < 7; i++) k.box(0.22, 10.4, 0.22, { x: (i - 3) * X * 0.29, y: 20.4, rz: i % 2 ? 0.43 : -0.43, base: false });
  };
  return prop([
    [draw(0), 200],
    [draw(1), 1200],
  ]);
}

/** Ridge tent with a lantern inside. */
export function tent({ color = '#d9622a', second = '#f0c078' } = {}) {
  const draw = lod => k => {
    const w = 1.9,
      h = 1.9,
      d = 2.3;
    k.paint(color, { glow: 0.1 }).quad([-w, 0, d], [-w * 0.9, 0, -d], [0, h, -d], [0, h, d], { two: true });
    k.paint(second, { glow: 0.1 }).quad([0, h, d], [0, h, -d], [w * 0.9, 0, -d], [w, 0, d], { two: true });
    k.paint(color, { glow: 0.06 }).quad([-w * 0.9, 0, -d], [w * 0.9, 0, -d], [0, h, -d], [0, h, -d], { two: true });
    k.paint('#ffb866', { glow: 0.8 }).quad([-w * 0.8, 0.02, d * 0.8], [w * 0.8, 0.02, d * 0.8], [0, h * 0.86, d * 0.8], [0, h * 0.86, d * 0.8], {
      two: true,
    });
    if (lod) return;
    k.paint(second, { glow: 0.08 }).quad([-w, 0, d], [-w * 0.35, 0, d + 0.25], [0, h, d], [0, h, d], { two: true });
    k.paint('#cfc4b4')
      .cyl(0.03, 0.03, h + 0.3, { z: d, seg: 5 })
      .cyl(0.03, 0.03, h + 0.3, { z: -d, seg: 5 });
  };
  return prop([
    [draw(0), 70],
    [draw(1), 500],
  ]);
}

/** Paraffin lantern on a hook. bulb: its size in metres. */
export function lanternPost({ h = 1.7, bulb = 0.17 } = {}) {
  const draw = lod => k => {
    k.paint('#4a3a34').cyl(0.04, 0.05, h, { seg: 5 });
    k.paint('#ffb54a', { glow: 5 }).ball(bulb, { x: 0.22, y: h - 0.3, seg: 7, rows: 5, s: [1, 1.3, 1] });
    if (!lod)
      k.paint('#4a3a34')
        .box(0.34, 0.04, 0.04, { x: 0.14, y: h - 0.03 })
        .cyl(0.02, bulb * 0.8, 0.1, { x: 0.22, y: h - 0.1, seg: 7 });
  };
  return prop([
    [draw(0), 60],
    [draw(1), bulb > 0.2 ? 700 : 320],
  ]);
}

/** Take-off ramp for stunts: scaffolding, planks and painted flames. It rises toward −Z. */
export function stuntRamp({ w = 5, l = 11, h = 3.4 } = {}) {
  const draw = lod => k => {
    const n = lod ? 3 : 9,
      at = t => [l / 2 - l * t, h * Math.pow(t, 1.6)];
    for (let i = 0; i < n; i++) {
      const [z0, y0] = at(i / n),
        [z1, y1] = at((i + 1) / n);
      k.paint(i % 2 ? '#ffd23a' : '#e2431c', { gloss: 0.2 }).quad([-w / 2, y0, z0], [w / 2, y0, z0], [w / 2, y1, z1], [-w / 2, y1, z1], {
        two: true,
      });
      if (!lod) {
        k.paint(STEEL, { gloss: 0.4 });
        for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) k.cyl(0.05, 0.05, Math.max(0.1, y1), { x, z: z1, seg: 5 });
      }
    }
    k.paint(INK).box(w, 0.3, 0.12, { y: h - 0.32, z: -l / 2 });
    if (!lod)
      k.paint(STEEL, { gloss: 0.4 })
        .box(0.06, Math.hypot(w, h), 0.06, { y: h / 2, z: -l / 2 + 0.1, rz: Math.atan2(w, h), base: false })
        .box(0.06, Math.hypot(w, h), 0.06, { y: h / 2, z: -l / 2 + 0.1, rz: -Math.atan2(w, h), base: false });
  };
  return prop([
    [draw(0), 90],
    [draw(1), 500],
  ]);
}

export { PaintKit };
