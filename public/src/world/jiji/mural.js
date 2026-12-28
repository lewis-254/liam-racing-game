// The painting in the tunnel: one long kanga that tells the whole journey, from the coast to the summit, and the bird above it all.
// Six panels, each eight times as wide as high, drawn once into a canvas. Big flat shapes only: it is read at two hundred kilometres an hour.
import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { rng, TAU } from '../../core/math.js';

const W = 2048,
  H = 256,
  BAND = 30;
export const PANELS = 6;

const shape = (c, color, points) => {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
};
const disc = (c, color, x, y, r) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};
const oval = (c, color, x, y, rx, ry, turn = 0) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
  c.fill();
};
const line = (c, color, width, points) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
};
const at = (c, x, y, scale, fn, flip = 1) => {
  c.save();
  c.translate(x, y);
  c.scale(scale * flip, scale);
  fn();
  c.restore();
};

/** The border of a kanga: a running row of teeth and dots, top and bottom. */
function border(c, ground, teeth, dots) {
  for (const top of [true, false]) {
    const y = top ? 0 : H - BAND,
      tip = top ? BAND : 0,
      foot = top ? 0 : BAND;
    c.fillStyle = ground;
    c.fillRect(0, y, W, BAND);
    for (let x = 0; x < W; x += 64) {
      shape(c, teeth, [
        [x, y + foot],
        [x + 64, y + foot],
        [x + 32, y + tip * 0.8 + foot * 0.2],
      ]);
      disc(c, dots, x, y + BAND / 2, 6);
    }
  }
}

const sun = (c, x, y, r, a, b) => {
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * TAU;
    shape(c, a, [
      [x + Math.cos(t - 0.1) * r * 1.1, y + Math.sin(t - 0.1) * r * 1.1],
      [x + Math.cos(t) * r * 1.65, y + Math.sin(t) * r * 1.65],
      [x + Math.cos(t + 0.1) * r * 1.1, y + Math.sin(t + 0.1) * r * 1.1],
    ]);
  }
  disc(c, a, x, y, r);
  disc(c, b, x, y, r * 0.72);
  disc(c, a, x, y, r * 0.4);
};

const dhow = c => {
  shape(c, '#FFFDF6', [
    [-8, -14],
    [74, -34],
    [10, -150],
  ]);
  shape(c, '#E0221B', [
    [-1, -44],
    [55, -45],
    [48, -57],
    [1, -66],
  ]);
  line(c, '#4a1a1a', 6, [
    [0, 0],
    [2, -120],
  ]);
  line(c, '#4a1a1a', 5, [
    [-14, -8],
    [16, -158],
  ]);
  shape(c, '#4a1a1a', [
    [-80, -16],
    [96, -22],
    [66, 14],
    [-56, 14],
  ]);
  shape(c, '#FFB21A', [
    [-76, -8],
    [90, -13],
    [84, -5],
    [-70, 0],
  ]);
};
const fish = (c, a, b) => {
  oval(c, a, 0, 0, 34, 17);
  shape(c, a, [
    [-26, 0],
    [-56, -19],
    [-56, 19],
  ]);
  disc(c, '#FFFDF6', 17, -4, 6);
  line(c, b, 6, [
    [-4, -14],
    [-4, 14],
  ]);
  line(c, b, 6, [
    [-17, -11],
    [-17, 11],
  ]);
};
const elephant = (c, a) => {
  oval(c, a, 0, -72, 66, 44);
  oval(c, a, 66, -92, 34, 33);
  for (const x of [-48, -20, 18, 42]) {
    c.fillStyle = a;
    c.fillRect(x, -56, 21, 56);
  }
  line(c, a, 17, [
    [88, -92],
    [106, -64],
    [104, -30],
    [116, -14],
  ]);
  oval(c, '#C2451E', 52, -92, 20, 28, 0.2);
  shape(c, '#FFFDF6', [
    [92, -70],
    [126, -66],
    [94, -58],
  ]);
  disc(c, '#FFFDF6', 78, -102, 4);
  line(c, a, 5, [
    [-64, -84],
    [-78, -52],
  ]);
};
const acacia = (c, a, b) => {
  line(c, b, 13, [
    [0, 0],
    [4, -70],
    [-34, -116],
  ]);
  line(c, b, 11, [
    [4, -66],
    [42, -114],
  ]);
  oval(c, a, 0, -128, 92, 21);
  oval(c, a, 14, -144, 58, 16);
};
const giraffe = (c, a, b) => {
  line(c, a, 21, [
    [28, -84],
    [62, -166],
  ]);
  oval(c, a, 0, -84, 42, 23);
  for (const x of [-32, -16, 16, 30])
    line(c, a, 9, [
      [x, -74],
      [x, 0],
    ]);
  oval(c, a, 76, -170, 21, 10, 0.3);
  for (const [x, y] of [
    [-20, -88],
    [2, -80],
    [20, -92],
    [38, -108],
    [48, -134],
    [56, -154],
  ])
    disc(c, b, x, y, 7);
};
const bus = c => {
  c.fillStyle = '#12B5AE';
  c.beginPath();
  c.roundRect(-92, -74, 184, 62, 14);
  c.fill();
  c.fillStyle = '#FFB21A';
  c.fillRect(-92, -40, 184, 11);
  c.fillStyle = '#17153B';
  for (const x of [-78, -36, 6, 48]) {
    c.beginPath();
    c.roundRect(x, -66, 34, 21, 5);
    c.fill();
  }
  for (const x of [-54, 52]) {
    disc(c, '#17153B', x, -10, 18);
    disc(c, '#FFFDF6', x, -10, 7);
  }
};
const flamingo = (c, a) => {
  oval(c, a, 0, -88, 32, 18, -0.12);
  line(c, a, 10, [
    [24, -96],
    [44, -118],
    [30, -142],
    [42, -164],
    [58, -160],
  ]);
  shape(c, '#17153B', [
    [54, -166],
    [74, -152],
    [58, -152],
  ]);
  line(c, '#7A1F2B', 5, [
    [-4, -74],
    [-4, 0],
  ]);
  line(c, '#7A1F2B', 5, [
    [8, -74],
    [22, -42],
    [6, -34],
  ]);
};
const groundsel = c => {
  line(c, '#5a3a5a', 17, [
    [0, 0],
    [0, -62],
    [-22, -92],
  ]);
  line(c, '#5a3a5a', 14, [
    [0, -58],
    [26, -100],
  ]);
  for (const [x, y] of [
    [-24, -104],
    [28, -112],
  ])
    for (let i = 0; i < 9; i++) {
      const t = (-Math.PI * i) / 8;
      line(c, '#8FBF6A', 8, [
        [x, y],
        [x + Math.cos(t) * 33, y + Math.sin(t) * 30],
      ]);
    }
};
/** The Sunbird, wings open. */
const sunbird = c => {
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const t = i / 8,
        a = -0.25 - t * 0.95,
        l = 190 - t * 62;
      shape(c, ['#FFB21A', '#FF6A4D', '#FFFDF6'][i % 3], [
        [s * 14, -6 + i * 2],
        [s * Math.cos(a + 0.09) * l * 0.9, Math.sin(a + 0.09) * l * 0.9 + 40],
        [s * Math.cos(a) * l * 1.12, Math.sin(a) * l * 1.12 + 40],
        [s * Math.cos(a - 0.09) * l * 0.9, Math.sin(a - 0.09) * l * 0.9 + 40],
      ]);
    }
  for (let i = -2; i <= 2; i++)
    shape(c, i % 2 ? '#FF6A4D' : '#FFB21A', [
      [-5, 20],
      [i * 24 - 9, 92],
      [i * 24 + 9, 92],
      [5, 20],
    ]);
  oval(c, '#E0221B', 0, 6, 20, 40);
  disc(c, '#FFB21A', 0, -38, 16);
  line(c, '#17153B', 5, [
    [8, -44],
    [34, -62],
  ]);
  disc(c, '#17153B', 5, -41, 4);
};

const ART = [
  // the coast
  c => {
    c.fillStyle = '#12B5AE';
    c.fillRect(0, 0, W, H);
    sun(c, 1010, 128, 52, '#FFB21A', '#FF6A4D');
    for (let row = 0; row < 3; row++)
      for (let x = -40; x < W + 60; x += 80) {
        disc(c, ['#0F8F9C', '#0B6B84', '#0B4F6C'][row], x + row * 27, 212 + row * 22, 42);
        line(
          c,
          '#FFFDF6',
          4,
          Array.from({ length: 7 }, (_, i) => [
            x + row * 27 + Math.cos(Math.PI * (1 + i / 6)) * 38,
            212 + row * 22 + Math.sin(Math.PI * (1 + i / 6)) * 38,
          ]),
        );
      }
    for (const [x, s, f] of [
      [230, 0.95, 1],
      [620, 0.75, 1],
      [1400, 1, -1],
      [1790, 0.8, -1],
    ])
      at(c, x, 176, s, () => dhow(c), f);
    for (const [x, y] of [
      [430, 208],
      [800, 214],
      [1190, 210],
      [1610, 214],
    ])
      at(c, x, y, 0.7, () => fish(c, '#FF6A4D', '#FFFDF6'));
  },
  // the wild
  c => {
    c.fillStyle = '#FFB52E';
    c.fillRect(0, 0, W, H);
    sun(c, 560, 132, 58, '#E0221B', '#FF6A4D');
    shape(c, '#C2451E', [
      [0, 214],
      [420, 200],
      [980, 216],
      [1500, 200],
      [W, 214],
      [W, H],
      [0, H],
    ]);
    for (const [x, s] of [
      [150, 1],
      [1180, 1.05],
      [1900, 0.95],
    ])
      at(c, x, 214, s, () => acacia(c, '#2F5D3B', '#4a1a1a'));
    for (const [x, s] of [
      [360, 1.05],
      [800, 1.2],
      [1010, 0.72],
    ])
      at(c, x, 220, s, () => elephant(c, '#5a1f2e'));
    for (const [x, s] of [
      [1420, 1],
      [1560, 0.84],
      [1700, 1.02],
    ])
      at(c, x, 218, s, () => giraffe(c, '#7A1F2B', '#FFD36A'));
  },
  // the city
  c => {
    const r = rng(4);
    c.fillStyle = '#4a33b4';
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) disc(c, '#FFFDF6', r() * W, 36 + r() * 90, 2 + r() * 3);
    for (let x = 0; x < W;) {
      const w = r.range(48, 92),
        h = r.range(50, 150);
      c.fillStyle = r.pick(['#17153B', '#7A1F2B', '#0B4F6C', '#2a1d6b']);
      c.fillRect(x, 226 - h, w - 6, h);
      c.fillStyle = '#FFB21A';
      for (let a = 8; a < w - 18; a += 16) for (let b = 10; b < h - 14; b += 19) if (r() < 0.6) c.fillRect(x + a, 226 - h + b, 8, 10);
      x += w;
    }
    c.fillStyle = '#FF9A3D';
    c.fillRect(1008, 74, 32, 152);
    shape(c, '#FFFDF6', [
      [988, 82],
      [972, 60],
      [1076, 60],
      [1060, 82],
    ]);
    line(c, '#FFFDF6', 5, [
      [1024, 60],
      [1024, 36],
    ]);
    c.fillStyle = '#17153B';
    c.fillRect(0, 214, W, 20);
    for (const [x, s, f] of [
      [320, 0.95, 1],
      [760, 0.9, 1],
      [1350, 1, 1],
      [1760, 0.9, 1],
    ])
      at(c, x, 226, s, () => bus(c), f);
  },
  // the lake
  c => {
    c.fillStyle = '#FFD9D0';
    c.fillRect(0, 0, W, H);
    sun(c, 1500, 120, 46, '#FF7E98', '#FFFDF6');
    for (let y = 170; y < 230; y += 14)
      for (let x = (y * 7) % 90; x < W; x += 150)
        line(c, '#7FB9CC', 6, [
          [x, y],
          [x + 88, y],
        ]);
    for (let i = 0; i < 17; i++)
      at(
        c,
        70 + i * 121 + (i % 3) * 18,
        222 - (i % 2) * 14,
        i % 3 === 1 ? 0.86 : 1,
        () => flamingo(c, i % 2 ? '#FF7E98' : '#E8476E'),
        i % 5 === 2 ? -1 : 1,
      );
  },
  // the fire
  c => {
    c.fillStyle = '#4B1B3C';
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 27; i++) {
      const x = i * 78,
        h = 78 + ((i * 37) % 60);
      shape(c, i % 2 ? '#2B1830' : '#3a2038', [
        [x, 230],
        [x, 230 - h],
        [x + 20, 218 - h],
        [x + 58, 218 - h],
        [x + 78, 230 - h],
        [x + 78, 230],
      ]);
    }
    for (let row = 0; row < 3; row++)
      shape(c, ['#E0221B', '#FF6A1F', '#FFD23A'][row], [
        [0, H],
        ...Array.from({ length: 65 }, (_, i) => [i * 32, 178 + row * 17 + Math.sin(i * 0.75 + row) * 15]),
        [W, H],
      ]);
    for (const x of [300, 980, 1640])
      shape(c, '#FFD23A', [
        [x, 34],
        [x + 48, 34],
        [x + 20, 88],
        [x + 52, 88],
        [x - 26, 172],
        [x, 108],
        [x - 28, 108],
      ]);
  },
  // the summit, and the bird
  c => {
    const r = rng(9);
    c.fillStyle = '#12305E';
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) disc(c, '#FFFDF6', r() * W, 34 + r() * 100, 2 + r() * 3);
    for (const [x, h, w] of [
      [260, 140, 330],
      [760, 108, 300],
      [1330, 112, 300],
      [1800, 144, 340],
    ]) {
      shape(c, '#0a1c40', [
        [x - w, 230],
        [x - w * 0.16, 230 - h * 0.86],
        [x, 230 - h * 1.12],
        [x + w * 0.1, 230 - h * 0.8],
        [x + w * 0.22, 230 - h],
        [x + w, 230],
      ]);
      shape(c, '#FFFDF6', [
        [x - w * 0.3, 230 - h * 0.7],
        [x - w * 0.16, 230 - h * 0.86],
        [x, 230 - h * 1.12],
        [x + w * 0.1, 230 - h * 0.8],
        [x + w * 0.22, 230 - h],
        [x + w * 0.38, 230 - h * 0.72],
        [x + w * 0.2, 230 - h * 0.62],
        [x + w * 0.06, 230 - h * 0.72],
        [x - w * 0.1, 230 - h * 0.56],
      ]);
    }
    shape(c, '#CFEAF5', [
      [0, 222],
      [500, 208],
      [1020, 220],
      [1540, 206],
      [W, 220],
      [W, H],
      [0, H],
    ]);
    for (const x of [90, 520, 660, 1440, 1590, 1980]) at(c, x, 226, 0.8, () => groundsel(c));
    at(c, 1040, 122, 1.02, () => sunbird(c));
  },
];
const BORDERS = [
  ['#FFFDF6', '#E0221B', '#0B4F6C'],
  ['#7A1F2B', '#FFFDF6', '#FFB52E'],
  ['#FF9A3D', '#17153B', '#FFFDF6'],
  ['#E8476E', '#FFFDF6', '#17153B'],
  ['#FF6A1F', '#17153B', '#FFD23A'],
  ['#FFB21A', '#E0221B', '#FFFDF6'],
];

/** The whole painting on one sheet, the panels stacked from the top down. */
export function muralTexture() {
  const k = { low: 0.5, medium: 0.75 }[quality.tier] || 1,
    canvas = document.createElement('canvas');
  canvas.width = W * k;
  canvas.height = H * PANELS * k;
  const c = canvas.getContext('2d');
  ART.forEach((draw, i) => {
    c.save();
    c.scale(k, k);
    c.translate(0, i * H);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    draw(c);
    border(c, ...BORDERS[i]);
    c.restore();
  });
  // the joints between the tiles
  c.fillStyle = 'rgba(20,12,40,.16)';
  for (let x = 0; x < W; x += 22) c.fillRect(x * k, 0, Math.max(1, 1.6 * k), canvas.height);
  for (let y = 0; y < H * PANELS; y += 21.33) c.fillRect(0, y * k, canvas.width, Math.max(1, 1.6 * k));
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.ClampToEdgeWrapping;
  return t;
}
