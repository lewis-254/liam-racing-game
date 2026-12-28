// Seven kanga patterns for the road of light, one for each world and one for the stars.
// Each tile is the right half of the road, mirrored by the shader: 9 m from the middle to the edge, 36 m along.
// Red is the first thread, green the second; the shader gives them their colours.
import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { STRETCHES } from './lap.js';

export const TILE = 36;
const SMALL = 0.84; // of the size the shapes are drawn at
const WIDE = 9,
  MAIN = '#f00',
  SECOND = '#0f0',
  BARE = '#000',
  TAU = Math.PI * 2;

function shape(c, points, fill) {
  c.fillStyle = fill;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function oval(c, x, y, rx, ry, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}
function ring(c, x, y, rx, ry, width, stroke) {
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.stroke();
}
function star(c, x, y, rx, ry, points, waist, fill) {
  shape(
    c,
    Array.from({ length: points * 2 }, (_, i) => {
      const a = (i / (points * 2)) * TAU,
        k = i % 2 ? waist : 1;
      return [x + Math.sin(a) * rx * k, y - Math.cos(a) * ry * k];
    }),
    fill,
  );
}
function petals(c, x, y, rx, ry, count, wide, fill) {
  for (let i = 0; i < count; i++) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    c.rotate((i / count) * TAU);
    oval(c, 0, -0.62, wide, 0.38, fill);
    c.restore();
  }
}
/** A pointed leaf along the road. */
function leaf(c, x, y, w, l, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(x, y - l);
  c.quadraticCurveTo(x + w * 1.6, y, x, y + l);
  c.quadraticCurveTo(x - w * 1.6, y, x, y - l);
  c.fill();
}
const diamond = (c, x, y, w, l, fill) =>
  shape(
    c,
    [
      [x, y - l],
      [x + w, y],
      [x, y + l],
      [x - w, y],
    ],
    fill,
  );

/** Running border between the two lines at the road's edge: draw(y, step) is repeated along the tile. */
function border(c, count, draw) {
  const step = TILE / count;
  for (let i = 0; i < count; i++) draw((i + 0.5) * step, step);
}
/** Staggered field between the medallions: the shapes, and small seeds sown between them. */
function field(c, columns, rows, draw) {
  const step = TILE / rows,
    open = (x, y) => x < 6 && Math.hypot(x / 4.7, (y - TILE / 2) / 8.6) > 1;
  for (let r = 0; r < rows; r++)
    for (let k = 0; k <= columns; k++) {
      const x = ((k + (r % 2 ? 0.5 : 0)) * 6.2) / columns,
        y = (r + 0.5) * step,
        seed = x + 3.1 / columns;
      if (open(x, y)) {
        c.save();
        c.translate(x, y);
        c.scale(SMALL, SMALL);
        draw(0, 0, (r + k) % 2);
        c.restore();
      }
      if (open(seed, y)) oval(c, seed, y, 0.1, 0.2, (r + k) % 2 ? MAIN : SECOND);
    }
}
/** The round heart of the cloth. Long along the road, because it is seen from low down. */
const HEART = [0, TILE / 2];

const WEAVES = {
  /** waves, fish and a sun over the sea */
  pwani(c) {
    border(c, 12, (y, l) => {
      for (const [x, w, fill] of [
        [7.1, 1.35, MAIN],
        [7.1, 0.72, BARE],
        [7.1, 0.4, SECOND],
      ]) {
        c.fillStyle = fill;
        c.beginPath();
        c.ellipse(x, y, w, (l * 0.46 * w) / 1.35, 0, -Math.PI / 2, Math.PI / 2);
        c.fill();
      }
    });
    field(c, 3, 14, (x, y, odd) => {
      leaf(c, x, y - 0.15, 0.5, 0.95, odd ? SECOND : MAIN);
      shape(
        c,
        [
          [x, y + 0.55],
          [x + 0.5, y + 1.25],
          [x - 0.5, y + 1.25],
        ],
        odd ? SECOND : MAIN,
      );
      oval(c, x, y - 0.5, 0.13, 0.2, BARE);
    });
    ring(c, ...HEART, 4.1, 7.6, 0.3, SECOND);
    star(c, ...HEART, 3.7, 6.9, 16, 0.72, MAIN);
    oval(c, ...HEART, 2.3, 4.3, BARE);
    for (const k of [1.9, 1.25]) ring(c, ...HEART, k, k * 1.86, 0.28, SECOND);
    oval(c, ...HEART, 0.7, 1.3, MAIN);
  },
  /** triangles, acacia leaves and a shield */
  nyika(c) {
    border(c, 16, (y, l) => {
      shape(
        c,
        [
          [7.05, y - l * 0.48],
          [8.5, y],
          [7.05, y + l * 0.48],
        ],
        MAIN,
      );
      shape(
        c,
        [
          [7.25, y - l * 0.2],
          [7.85, y],
          [7.25, y + l * 0.2],
        ],
        SECOND,
      );
    });
    field(c, 3, 12, (x, y, odd) => {
      if (odd) diamond(c, x, y, 0.5, 1, SECOND);
      else
        for (const s of [-1, 1])
          for (const k of [-0.6, 0, 0.6]) {
            leaf(c, x + s * 0.36, y + k, 0.16, 0.34, MAIN);
          }
      oval(c, x, y, 0.12, 0.24, odd ? BARE : MAIN);
    });
    leaf(c, ...HEART, 3.9, 8, MAIN);
    leaf(c, ...HEART, 3.2, 6.8, BARE);
    leaf(c, ...HEART, 2.7, 5.8, SECOND);
    leaf(c, ...HEART, 1.7, 4.2, BARE);
    for (const y of [-2.2, 0, 2.2]) diamond(c, 0, TILE / 2 + y, 0.8, 0.95, MAIN);
  },
  /** city zigzag, jacaranda flowers and a lit window */
  jiji(c) {
    border(c, 12, (y, l) => {
      const h = l / 2;
      shape(
        c,
        [
          [7.1, y - h],
          [8.4, y],
          [7.1, y + h],
          [7.1, y + h * 0.45],
          [7.75, y],
          [7.1, y - h * 0.45],
        ],
        MAIN,
      );
      oval(c, 8.35, y - h, 0.24, 0.36, SECOND);
    });
    field(c, 3, 12, (x, y, odd) => {
      petals(c, x, y, 0.72, 1.25, 5, 0.3, odd ? MAIN : SECOND);
      oval(c, x, y, 0.16, 0.28, odd ? SECOND : MAIN);
    });
    for (const [k, fill] of [
      [4.2, MAIN],
      [3.75, BARE],
      [3.2, SECOND],
      [2.7, BARE],
      [2.1, MAIN],
      [1.5, BARE],
      [0.9, SECOND],
    ]) {
      diamond(c, ...HEART, k, k * 1.95, fill);
    }
  },
  /** ripples, feathers and a water lily */
  ziwa(c) {
    border(c, 18, (y, l) => {
      leaf(c, 7.75, y, 0.42, l * 0.46, MAIN);
      oval(c, 7.02, y + l / 2, 0.16, 0.3, SECOND);
      oval(c, 8.48, y + l / 2, 0.16, 0.3, SECOND);
    });
    field(c, 3, 12, (x, y, odd) => {
      leaf(c, x, y, 0.42, 1.25, odd ? SECOND : MAIN);
      shape(
        c,
        [
          [x - 0.04, y - 1],
          [x + 0.04, y - 1],
          [x + 0.05, y + 1.5],
          [x - 0.05, y + 1.5],
        ],
        BARE,
      );
      for (const k of [-0.4, 0.1, 0.6])
        shape(
          c,
          [
            [x, y + k + 0.1],
            [x + 0.5, y + k - 0.28],
            [x + 0.5, y + k - 0.14],
          ],
          BARE,
        );
    });
    petals(c, ...HEART, 4.1, 7.7, 12, 0.17, SECOND);
    petals(c, ...HEART, 3, 5.6, 12, 0.2, MAIN);
    oval(c, ...HEART, 1.25, 2.3, BARE);
    star(c, ...HEART, 1.1, 2.1, 8, 0.5, SECOND);
  },
  /** flames, basalt and a burning wheel */
  moto(c) {
    border(c, 14, (y, l) => {
      shape(
        c,
        [
          [7, y + l * 0.48],
          [7, y - l * 0.1],
          [8.55, y - l * 0.5],
          [7.95, y + l * 0.48],
        ],
        MAIN,
      );
      shape(
        c,
        [
          [7.15, y + l * 0.36],
          [7.15, y + l * 0.05],
          [7.85, y - l * 0.1],
          [7.5, y + l * 0.36],
        ],
        SECOND,
      );
    });
    field(c, 3, 14, (x, y, odd) => {
      const six = k => Array.from({ length: 6 }, (_, i) => [x + Math.cos((i * TAU) / 6) * 0.72 * k, y + Math.sin((i * TAU) / 6) * 1.2 * k]);
      shape(c, six(1), odd ? MAIN : SECOND);
      shape(c, six(0.62), BARE);
      if (odd) oval(c, x, y, 0.16, 0.28, SECOND);
    });
    star(c, ...HEART, 4.2, 8, 14, 0.62, MAIN);
    oval(c, ...HEART, 2.35, 4.4, BARE);
    star(c, ...HEART, 2.15, 4.1, 10, 0.5, SECOND);
    oval(c, ...HEART, 0.75, 1.4, BARE);
  },
  /** teeth of the summit, snow stars and a sunrise */
  kilele(c) {
    border(c, 12, (y, l) => {
      shape(
        c,
        [
          [7, y - l * 0.5],
          [8.5, y - l * 0.12],
          [7.65, y + l * 0.05],
          [8.1, y + l * 0.24],
          [7, y + l * 0.5],
        ],
        MAIN,
      );
      oval(c, 8.4, y + l * 0.42, 0.17, 0.3, SECOND);
    });
    field(c, 3, 12, (x, y, odd) => {
      star(c, x, y, 0.78, 1.35, 6, 0.2, odd ? SECOND : MAIN);
      oval(c, x, y, 0.14, 0.25, BARE);
    });
    star(c, ...HEART, 4.2, 8, 24, 0.74, SECOND);
    oval(c, ...HEART, 2.9, 5.4, BARE);
    star(c, ...HEART, 2.8, 5.2, 6, 0.24, MAIN);
    star(c, HEART[0], HEART[1], 1.5, 2.8, 6, 0.4, SECOND);
  },
  /** stars, and the bird with its wings open */
  nyota(c) {
    border(c, 12, (y, l) => {
      star(c, 7.75, y, 0.75, l * 0.44, 8, 0.42, MAIN);
      oval(c, 7.75, y + l / 2, 0.2, 0.34, SECOND);
    });
    field(c, 3, 12, (x, y, odd) => (odd ? star(c, x, y, 0.6, 1.1, 4, 0.24, MAIN) : oval(c, x, y, 0.2, 0.36, SECOND)));
    // the Sunbird from above: each rib of the wing is a feather
    for (let i = 0; i < 9; i++) {
      const a = 0.16 + i * 0.21,
        l = 4.6 - Math.abs(i - 4) * 0.22;
      c.save();
      c.translate(0.35, TILE / 2 - 1);
      c.scale(1, 1.75);
      c.rotate(a);
      leaf(c, 0, -l * 0.55, 0.22, l * 0.45, i % 2 ? SECOND : MAIN);
      c.restore();
    }
    leaf(c, 0, TILE / 2, 0.75, 4.2, MAIN);
    for (const [x, l] of [
      [0, 4.4],
      [0.5, 3.7],
      [1, 2.9],
    ])
      leaf(c, x, TILE / 2 + 4 + l * 0.5, 0.24, l * 0.6, SECOND);
  },
};

/** All seven tiles as one array texture, in the order of STRETCHES. */
export async function kangaTexture(ctx) {
  const [w, h] = { low: [192, 512], medium: [256, 768] }[quality.tier] || [512, 1536];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d', { willReadFrequently: true }),
    data = new Uint8Array(w * h * 2 * STRETCHES.length);
  for (const [layer, { id }] of STRETCHES.entries()) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = BARE;
    c.fillRect(0, 0, w, h);
    c.setTransform(w / WIDE, 0, 0, h / TILE, 0, 0);
    WEAVES[id](c);
    // the two lines that hold the border
    c.fillStyle = SECOND;
    c.fillRect(6.62, 0, 0.13, TILE);
    c.fillStyle = MAIN;
    c.fillRect(8.68, 0, 0.16, TILE);
    const px = c.getImageData(0, 0, w, h).data,
      at = layer * w * h * 2;
    // the canvas runs down, the road runs up: turn the rows round so that points show the way
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const from = ((h - 1 - y) * w + x) * 4,
          to = at + (y * w + x) * 2;
        data[to] = px[from];
        data[to + 1] = px[from + 1];
      }
    await ctx.step(0.06 + layer * 0.02);
  }
  const t = new THREE.DataArrayTexture(data, w, h, STRETCHES.length);
  t.format = THREE.RGFormat;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = quality.tier === 'low' ? 4 : 12;
  t.needsUpdate = true;
  return t;
}
