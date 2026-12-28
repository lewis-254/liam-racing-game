// Flying kangas: great cloths that float beside the grid like boats at a jetty, with everybody standing on them.
import { structMaterial, prop, KANGA_COLORS } from '../props/signs.js';

export const CARPET = { w: 11, l: 7.4 };

/** One cloth, its long side along X, with a rolled hem and tassels. The top is at y = 0. */
export function carpet(name) {
  const [main, second, third] = KANGA_COLORS[name],
    { w, l } = CARPET;
  const wave = (x, z) => 0.22 * Math.sin(x * 0.8) * Math.pow(Math.abs(z) / (l / 2), 3) + 0.5 * Math.pow(Math.abs(x) / (w / 2), 6);
  const draw = lod => k => {
    const columns = lod ? 4 : 10,
      rows = lod ? 2 : 4;
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < rows; j++) {
        const p = (a, b) => {
          const x = (a / columns - 0.5) * w,
            z = (b / rows - 0.5) * l;
          return [x, wave(x, z), z];
        };
        const at = [i / columns, 1 - (j + 1) / rows, (i + 1) / columns, 1 - j / rows];
        k.paint('#ffffff', { glow: 0.45 }).panel('kanga:' + name, p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j), { crop: at });
        k.paint(second, { glow: 0.16 }).raw([
          ...down(p(i, j)),
          ...down(p(i + 1, j)),
          ...down(p(i + 1, j + 1)),
          ...down(p(i, j)),
          ...down(p(i + 1, j + 1)),
          ...down(p(i, j + 1)),
        ]);
      }
    if (lod) return;
    for (const side of [-1, 1])
      for (let i = 0; i < 15; i++) {
        const z = (i / 14 - 0.5) * (l - 0.3),
          y = wave(w / 2, z);
        k.paint(i % 2 ? main : third, { glow: 0.5, sway: 0.25 }).cone(0.09, 0.95, {
          x: side * (w / 2 + 0.1),
          y: y - 0.02,
          z,
          rx: Math.PI,
          rz: side * 0.5,
          seg: 4,
        });
      }
  };
  return prop(
    [
      [draw(0), 150],
      [draw(1), 700],
    ],
    { material: structMaterial({ double: true }) },
  );
}
const down = ([x, y, z]) => [x, y - 0.12, z];
