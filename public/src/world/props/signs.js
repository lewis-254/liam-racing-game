// Everything with print on it, and the tools the other built things share: one atlas (shop signs, neon, billboards, matatu art,
// kangas), PaintKit (Kit plus atlas prints, chamfered blocks, cloth, walls, sweeps) and the three materials that draw it all.
import * as THREE from 'three';
import { Kit, InstancedField } from '../kit.js';
import { patch, GLSL_NOISE, G } from '../../render/shared.js';
import { quality } from '../../core/quality.js';
import { rng, clamp, lerp, smooth, hash, TAU } from '../../core/math.js';

// ---------------------------------------------------------------- colours and type
export const PAINT = {
  ink: '#17153B',
  chalk: '#FFFDF6',
  yolk: '#FFB21A',
  red: '#E0221B',
  teal: '#12B5AE',
  coral: '#FF6A4D',
  sea: '#0B4F6C',
  jaca: '#7A5BE0',
  leaf: '#2F7D3B',
  murram: '#C2451E',
  sky: '#2F8FD0',
  pink: '#FF7E98',
  maroon: '#7A1F2B',
  cream: '#F6E7C8',
  orange: '#FF9A3D',
  neon: '#20E3A2',
};
const { ink, chalk, yolk, red, teal, coral, sea, jaca, leaf, murram, sky, pink, maroon, cream, orange, neon } = PAINT;
const TAC = '"TD Tac"',
  DAN = '"TD Danfo"',
  CON = '"TD Cond"',
  SEMI = '"TD Semi"';
const FONTS = [
  ['TD Tac', 'tac-one-400'],
  ['TD Danfo', 'danfo-400'],
  ['TD Cond', 'barlow-cond-800i'],
  ['TD Semi', 'barlow-semi-800'],
];
let fontsReady;
const loadFonts = () =>
  (fontsReady ||= Promise.all(
    FONTS.map(async ([n, f]) => {
      try {
        const x = new FontFace(n, `url(${new URL(`../../../fonts/${f}.woff2`, import.meta.url)})`);
        document.fonts.add(await x.load());
        await document.fonts.load(`40px "${n}"`);
      } catch (e) {
        console.warn('sign font missing', n);
      }
    }),
  ));

// ---------------------------------------------------------------- drawing helpers (canvas 2D)
/** Lettering stretched to fill a box centred on x,y. block: [dx,dy,colour] painted shade. line / line2: [width, colour] outlines, line2 outermost. */
function T(c, s, x, y, w, h, o = {}) {
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  if (o.skew) c.transform(1, 0, -o.skew, 1, 0, 0);
  c.font = `100px ${o.font || TAC}`;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.lineJoin = o.join || 'round';
  if ('letterSpacing' in c) c.letterSpacing = (o.track || 0) + 'px';
  const m = c.measureText(s),
    mw = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
    mh = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
  let kx = w / mw,
    ky = h / mh;
  const st = o.stretch ?? 1.25;
  kx = Math.min(kx, ky * st);
  ky = Math.min(ky, kx * st);
  const ax = o.ax || 0,
    x0 = (ax < 0 ? -w / 2 : ax > 0 ? w / 2 - mw * kx : (-mw * kx) / 2) + m.actualBoundingBoxLeft * kx,
    y0 = (mh * ky) / 2 - m.actualBoundingBoxDescent * ky,
    lk = 1 / Math.sqrt(kx * ky);
  const go = (dx, dy, fill, st, lw) => {
    c.save();
    c.translate(x0 + dx, y0 + dy);
    c.scale(kx, ky);
    if (st) {
      c.strokeStyle = st;
      c.lineWidth = lw * 2 * lk;
      c.strokeText(s, 0, 0);
    }
    if (fill) {
      c.fillStyle = fill;
      c.fillText(s, 0, 0);
    }
    c.restore();
  };
  if (o.block) {
    const [dx, dy, col] = o.block,
      n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
    for (let i = n; i > 0; i--) go((dx * i) / n, (dy * i) / n, col, o.line && col, o.line?.[0]);
  }
  if (o.line2) go(0, 0, null, o.line2[1], o.line2[0]);
  if (o.line) go(0, 0, null, o.line[1], o.line[0]);
  let f = o.fill || chalk;
  if (Array.isArray(f)) {
    const g = c.createLinearGradient(0, -m.actualBoundingBoxAscent, 0, m.actualBoundingBoxDescent);
    f.forEach((k, i) => (Array.isArray(k) ? g.addColorStop(k[0], k[1]) : g.addColorStop(i / (f.length - 1), k)));
    f = g;
  }
  go(0, 0, f);
  c.restore();
  return mw * kx;
}
const circ = (c, x, y, r, f, ry = r) => {
  c.fillStyle = f;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, 7);
  c.fill();
};
const ring = (c, x, y, r, w, s, a = 0, b = 7) => {
  c.strokeStyle = s;
  c.lineWidth = w;
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.stroke();
};
const poly = (c, p, f) => {
  c.fillStyle = f;
  c.beginPath();
  p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
  c.closePath();
  c.fill();
};
const line = (c, p, w, s, cap = 'round') => {
  c.strokeStyle = s;
  c.lineWidth = w;
  c.lineCap = cap;
  c.lineJoin = 'round';
  c.beginPath();
  p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
  c.stroke();
};
const P = (c, d, f, s, w) => {
  const p = new Path2D(d);
  if (f) {
    c.fillStyle = f;
    c.fill(p);
  }
  if (s) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.lineCap = c.lineJoin = 'round';
    c.stroke(p);
  }
};
const bg = (c, w, h, f) => {
  c.fillStyle = f;
  c.fillRect(-9, -9, w + 18, h + 18);
};
const grad = (c, x0, y0, x1, y1, ...cs) => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  cs.forEach((k, i) => g.addColorStop(i / (cs.length - 1), k));
  return g;
};
const frame = (c, w, h, i, lw, s) => {
  c.strokeStyle = s;
  c.lineWidth = lw;
  c.strokeRect(i, i, w - 2 * i, h - 2 * i);
};
const at = (c, x, y, s, fn, rot = 0) => {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.scale(s, Math.abs(s));
  fn(c);
  c.restore();
};
const star = (c, x, y, r, f, n = 5, k = 0.42, rot = 0) =>
  poly(
    c,
    Array.from({ length: n * 2 }, (_, i) => {
      const a = rot - Math.PI / 2 + (i * Math.PI) / n,
        q = i & 1 ? r * k : r;
      return [x + Math.cos(a) * q, y + Math.sin(a) * q];
    }),
    f,
  );
const rays = (c, x, y, r0, r1, n, f, duty = 0.5, rot = 0) => {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU,
      b = a + (TAU / n) * duty;
    poly(
      c,
      [
        [x + Math.cos(a) * r0, y + Math.sin(a) * r0],
        [x + Math.cos(a) * r1, y + Math.sin(a) * r1],
        [x + Math.cos(b) * r1, y + Math.sin(b) * r1],
        [x + Math.cos(b) * r0, y + Math.sin(b) * r0],
      ],
      f,
    );
  }
};
/** A hand did this: brush streaks, sun fade, a few chips along the edges. */
function aged(c, w, h, seed, k = 1) {
  const r = rng(hash(seed));
  c.save();
  for (let i = 0; i < 46 * k; i++) {
    const y = r() * h,
      x = r() * w,
      l = r.range(0.1, 0.5) * w;
    c.globalAlpha = r.range(0.02, 0.07) * k;
    c.fillStyle = r.chance(0.5) ? '#fff' : '#2a1a10';
    c.fillRect(x, y, l, r.range(1, 3));
  }
  c.globalAlpha = 0.1 * k;
  c.fillStyle = grad(c, 0, 0, 0, h, '#fff', '#fff0', '#3a2414');
  c.fillRect(-8, -8, w + 16, h + 16);
  for (let i = 0; i < 16 * k; i++) {
    const e = r.chance(0.6),
      x = e ? r() * w : r.chance(0.5) ? r() * 8 : w - r() * 8,
      y = e ? (r.chance(0.6) ? h - r() * 7 : r() * 6) : r() * h,
      q = r.range(1, 4.5);
    c.globalAlpha = r.range(0.35, 0.8);
    poly(
      c,
      [
        [x - q, y],
        [x, y - q * 0.8],
        [x + q * 1.3, y + q * 0.2],
        [x + q * 0.3, y + q],
      ],
      r.pick(['#8a6a4c', '#6e4a34', '#a99a86']),
    );
  }
  c.restore();
}

// little pictures, about 100 units across, centred on 0,0
const ART = {
  chapati: c => {
    for (let i = 0; i < 3; i++) {
      circ(c, 0, 26 - i * 13, 46, '#a8641f', 15);
      circ(c, 0, 22 - i * 13, 46, '#e8b45c', 14);
    }
    for (const [x, y, r] of [
      [-20, -6, 6],
      [8, -9, 8],
      [24, -2, 5],
      [-4, 1, 5],
      [-32, -2, 4],
    ])
      circ(c, x, y, r, '#b9782f', r * 0.4);
    steam(c, 0, -20, '#fff');
  },
  mug: c => {
    P(c, 'M24 -14 a16 16 0 0 1 0 34', null, '#fff', 8);
    P(c, 'M-30 -26 L28 -26 L25 30 Q-1 40 -27 30 Z', '#fdfaf0');
    P(c, 'M-30 -26 L28 -26 L27.4 -19 L-29.5 -19 Z', '#2456a8');
    circ(c, -1, -26, 29, '#2456a8', 7);
    circ(c, -1, -25, 25, '#a8602a', 5);
    steam(c, -1, -34, '#fff');
  },
  cup: c => {
    circ(c, 0, 34, 44, '#fff3dc', 9);
    P(c, 'M26 -8 a12 12 0 0 1 -4 24', null, '#fff3dc', 6);
    P(c, 'M-28 -14 L28 -14 Q26 28 0 30 Q-26 28 -28 -14 Z', '#fff3dc');
    circ(c, 0, -14, 28, '#e9d3b0', 7);
    circ(c, 0, -13, 24, '#5a2f16', 5);
    steam(c, 0, -22, '#fff3dc');
  },
  tomato: c => {
    circ(c, 0, 4, 34, '#d8301f', 30);
    circ(c, -10, -6, 9, '#f2705a', 6);
    star(c, 0, -22, 17, '#3c8a34', 6, 0.3);
  },
  cabbage: c => {
    circ(c, 0, 4, 38, '#5da043', 33);
    for (let i = 0; i < 5; i++) P(c, `M0 34 Q${-34 + i * 17} 6 ${-26 + i * 13} -22`, null, '#b7dd8a', 3.5);
    circ(c, -8, -4, 15, '#8cc861', 13);
  },
  carrot: c => {
    P(c, 'M-14 -16 Q0 -26 14 -16 Q10 26 0 44 Q-10 26 -14 -16 Z', '#f2801f');
    for (const a of [-0.5, 0, 0.5]) at(c, 0, -18, 1, k => P(k, 'M0 0 Q-7 -16 0 -30 Q7 -16 0 0', '#3f9a3a'), a);
  },
  mango: c => {
    P(c, 'M-6 -30 C30 -36 46 6 20 32 C-4 50 -38 32 -36 4 C-35 -14 -22 -28 -6 -30 Z', '#f58f1e');
    P(c, 'M-4 -28 C-26 -24 -36 -6 -34 8 C-24 -4 -12 -16 -4 -28 Z', '#d8402a');
    P(c, 'M-4 -30 Q14 -52 34 -44 Q20 -26 -4 -30 Z', '#3f8f3c');
  },
  banana: c => {
    for (const a of [-0.35, 0, 0.35]) at(c, 0, 0, 1, k => P(k, 'M-6 -36 C-34 -10 -30 26 6 40 C-10 20 -8 -10 4 -34 Z', '#f7c52b', '#a87812', 1.5), a);
    P(c, 'M-8 -42 L8 -42 L5 -30 L-6 -30 Z', '#6e5218');
  },
  fish: c => {
    P(c, 'M-46 0 C-24 -30 18 -28 34 -2 L52 -22 L50 24 L33 4 C16 28 -24 28 -46 0 Z', '#dfe9ee');
    P(c, 'M-46 0 C-24 -30 18 -28 34 -2 C10 -12 -24 -10 -46 0 Z', '#5d8ea8');
    circ(c, -30, -3, 4.5, '#152a3a');
    P(c, 'M-18 -16 Q-10 0 -18 16', null, '#5d8ea8', 3);
    P(c, 'M-4 -20 L10 -34 L16 -18 Z', '#5d8ea8');
  },
  phone: c => {
    at(
      c,
      0,
      0,
      1,
      k => {
        k.fillStyle = '#17181f';
        k.beginPath();
        k.roundRect(-22, -42, 44, 84, 8);
        k.fill();
        k.fillStyle = '#7fe0ff';
        k.fillRect(-18, -34, 36, 64);
        P(k, 'M-18 -8 L-4 2 L-10 12 L4 22 L0 30', null, '#fff', 2.5);
        circ(k, 0, 36, 3, '#aaa');
      },
      -0.15,
    );
  },
  comb: c => {
    P(c, 'M-40 -14 h80 v10 h-80 Z', '#17153B');
    for (let i = 0; i < 12; i++) {
      c.fillStyle = '#17153B';
      c.fillRect(-39 + i * 6.8, -6, 3.4, 24);
    }
  },
  scissors: c => {
    ring(c, -26, 22, 11, 6, '#c8322a');
    ring(c, 26, 22, 11, 6, '#c8322a');
    P(c, 'M-20 14 L22 -44 L28 -40 L-14 18 Z M20 14 L-22 -44 L-28 -40 L14 18 Z', '#c9d2da');
    circ(c, 0, -14, 4, '#667');
  },
  lady: c => {
    circ(c, -6, -14, 34, '#1b1216');
    circ(c, -32, 8, 14, '#1b1216');
    P(c, 'M-2 -22 C22 -22 26 -8 26 2 L34 10 L26 14 L26 24 Q22 32 8 28 L8 46 L-22 46 L-20 12 Z', '#8a4f2c');
    circ(c, 0, 14, 5, '#ffc83d');
    P(c, 'M22 16 q8 1 5 6', null, '#d8304a', 4);
  },
  man: c => {
    P(c, 'M-20 -36 h34 a8 8 0 0 1 8 8 v8 h-46 v-8 a6 6 0 0 1 4 -8 Z', '#17110f');
    P(c, 'M-22 -22 L22 -22 L22 -4 L30 6 L22 10 L22 24 Q14 34 0 30 L0 46 L-24 46 L-22 10 Z', '#6e3d22');
    P(c, 'M-26 -22 h6 v22 h-6 Z', '#17110f');
    circ(c, -6, 6, 6, '#6e3d22', 8);
  },
  moon: c => {
    circ(c, 0, 0, 34, '#ffe9a8');
    circ(c, 14, -8, 30, '#17153B');
    star(c, 24, -6, 12, '#ffe9a8');
  },
  flame: c => {
    P(c, 'M0 46 C-40 40 -40 4 -16 -12 C-18 4 -8 6 -8 -4 C-10 -26 4 -40 14 -48 C10 -26 40 -10 34 18 C32 38 18 46 0 46 Z', '#e8401c');
    P(c, 'M2 42 C-20 36 -20 12 -6 4 C-4 14 4 12 4 2 C16 8 24 18 20 30 C18 38 10 42 2 42 Z', '#ffc02e');
  },
  cane: c => {
    for (const [x, r] of [
      [-16, -0.18],
      [0, 0.02],
      [17, 0.2],
    ])
      at(
        c,
        x,
        0,
        1,
        k => {
          k.fillStyle = '#7fae2e';
          k.fillRect(-6, -46, 12, 92);
          k.fillStyle = '#d4e27a';
          for (let y = -34; y < 46; y += 18) k.fillRect(-7, y, 14, 3);
        },
        r,
      );
  },
  coconut: c => {
    circ(c, 0, 4, 38, '#2f8a48');
    P(c, 'M-26 -20 Q0 -36 26 -20 Q20 -8 0 -8 Q-20 -8 -26 -20 Z', '#fffdf0');
    circ(c, 0, -19, 12, '#cfe6d2', 5);
    line(
      c,
      [
        [4, -18],
        [22, -52],
      ],
      4,
      '#e0221b',
    );
  },
  bike: c => {
    const k = '#17153B';
    ring(c, -30, 16, 20, 5, k);
    ring(c, 30, 16, 20, 5, k);
    line(
      c,
      [
        [-30, 16],
        [-12, -16],
        [20, -16],
        [2, 16],
        [-30, 16],
      ],
      5,
      '#e0221b',
    );
    line(
      c,
      [
        [-12, -16],
        [2, 16],
      ],
      5,
      '#e0221b',
    );
    line(
      c,
      [
        [30, 16],
        [18, -28],
        [30, -32],
      ],
      5,
      '#e0221b',
    );
    line(
      c,
      [
        [-20, -26],
        [-4, -26],
      ],
      7,
      k,
    );
    line(
      c,
      [
        [-12, -16],
        [-13, -26],
      ],
      5,
      k,
    );
  },
  shoe: c => {
    P(c, 'M-44 -20 L-16 -24 Q-6 -4 22 2 Q46 6 46 22 L-44 22 Z', '#c8322a');
    P(c, 'M-46 20 h92 v10 h-92 Z', '#fffdf6');
    for (let i = 0; i < 4; i++)
      line(
        c,
        [
          [-14 + i * 9, -14 + i * 5],
          [-4 + i * 9, -20 + i * 5],
        ],
        3.5,
        '#fffdf6',
      );
  },
  camera: c => {
    c.fillStyle = '#17181f';
    c.beginPath();
    c.roundRect(-44, -22, 88, 56, 8);
    c.fill();
    c.fillRect(-16, -34, 32, 14);
    circ(c, 0, 6, 23, '#c9d2da');
    circ(c, 0, 6, 17, '#1d3a5a');
    circ(c, -6, 0, 5, '#bfe0ff');
    circ(c, 32, -12, 4, '#ff5a3a');
  },
  books: c => {
    const q = ['#c8322a', '#2f6fb0', '#f2b134', '#2f7d3b', '#7a3f8a'];
    q.forEach((k, i) => {
      c.fillStyle = k;
      c.fillRect(-42 + i * 17, -34 + (i % 3) * 5, 15, 70 - (i % 3) * 5);
      c.fillStyle = '#fff6';
      c.fillRect(-42 + i * 17, -20, 15, 4);
    });
  },
  cross: c => {
    c.fillStyle = '#1f9a55';
    c.fillRect(-14, -40, 28, 80);
    c.fillRect(-40, -14, 80, 28);
  },
  bubbles: c => {
    for (const [x, y, r] of [
      [-20, 8, 22],
      [16, 16, 16],
      [10, -18, 19],
      [-26, -24, 9],
      [34, -6, 8],
    ]) {
      ring(c, x, y, r, 3.5, '#eaffff');
      circ(c, x - r * 0.35, y - r * 0.35, r * 0.18, '#fff');
    }
  },
  speaker: c => {
    circ(c, 0, 0, 46, '#0e0d14');
    ring(c, 0, 0, 42, 5, '#8d93a5');
    circ(c, 0, 0, 30, '#24222e');
    ring(c, 0, 0, 24, 3, '#3a3746');
    circ(c, 0, 0, 13, '#8d93a5');
    circ(c, -4, -4, 5, '#e9edf5');
  },
  cloth: c => {
    ['#e0221b', '#ffb21a', '#12b5ae', '#5b3fd0'].forEach((k, i) => {
      c.fillStyle = k;
      c.fillRect(-44, -34 + i * 18, 88, 16);
      c.fillStyle = '#fff8';
      for (let x = -38; x < 40; x += 12) c.fillRect(x, -28 + i * 18, 5, 4);
    });
  },
  bolt: c => P(c, 'M12 -48 L-26 8 L-4 8 L-14 48 L28 -12 L4 -12 Z', '#ffe23a'),
  car: c => {
    P(c, 'M-50 8 C-46 -4 -30 -6 -20 -8 C-12 -18 0 -22 14 -21 C26 -20 34 -10 40 -7 C50 -5 52 0 51 10 L50 16 L-49 16 Z', '#e0221b');
    P(c, 'M-14 -9 C-8 -16 0 -18 8 -18 L10 -9 Z M14 -18 C22 -17 28 -12 31 -9 L14 -9 Z', '#17153B');
    circ(c, -29, 15, 10, '#17131c');
    circ(c, 31, 15, 10, '#17131c');
    circ(c, -29, 15, 5, '#c9ccd6');
    circ(c, 31, 15, 5, '#c9ccd6');
  },
  palm: c => {
    P(c, 'M-4 46 Q-10 4 6 -20 L12 -18 Q0 6 6 46 Z', '#7a4a2a');
    for (const [x, y, q] of [
      [-44, -14, -30],
      [-34, -38, -34],
      [2, -50, -44],
      [38, -40, -36],
      [48, -12, -30],
      [30, 8, -14],
      [-22, 8, -16],
    ])
      P(c, `M8 -20 Q${x * 0.55} ${q - 14} ${x} ${y} Q${x * 0.4} ${q + 8} 8 -20 Z`, '#2f8a48');
  },
  dhow: c => {
    P(c, 'M-46 22 Q0 34 48 14 L36 38 Q0 46 -34 38 Z', '#6e3d22');
    line(
      c,
      [
        [2, 26],
        [8, -34],
      ],
      4,
      '#4a2a18',
    );
    P(c, 'M-34 20 Q-20 -30 26 -50 Q30 -10 38 14 Q0 26 -34 20 Z', '#fffdf6');
  },
  bird: c => sunbird(c, '#ffb21a', '#e0221b', '#17153B'),
};
function steam(c, x, y, f) {
  c.save();
  c.globalAlpha *= 0.85;
  for (const d of [-14, 0, 14]) P(c, `M${x + d} ${y} q-7 -8 0 -15 q7 -7 0 -15`, null, f, 4);
  c.restore();
}
/** The rally's own mark: a sunbird, wings up, long tail. */
function sunbird(c, a = yolk, b = red, d = ink) {
  P(c, 'M-10 14 C-26 28 -40 34 -52 52 C-34 46 -22 42 -13 34 C-20 44 -26 50 -31 60 C-14 50 -4 38 0 24 Z', b);
  P(
    c,
    'M4 -8 C-2 -30 -20 -48 -50 -56 C-44 -49 -41 -44 -39 -40 C-46 -41 -52 -40 -58 -38 C-48 -32 -42 -27 -36 -21 C-42 -21 -47 -19 -52 -16 C-38 -8 -24 -2 -12 14 C0 10 6 2 4 -8 Z',
    a,
  );
  P(c, 'M8 -10 C14 -34 32 -44 52 -46 C46 -40 44 -37 42 -33 C46 -33 50 -32 53 -30 C44 -24 38 -20 34 -14 C30 -8 22 0 12 4 Z', a);
  P(c, 'M-12 16 C-12 2 0 -12 12 -14 C15 -24 30 -26 34 -15 C40 -13 48 -9 57 3 C48 -3 42 -5 35 -5 C32 2 30 10 22 16 C12 24 -4 26 -12 16 Z', b);
  circ(c, 27, -14, 2.6, chalk);
  P(c, 'M6 10 C12 8 18 4 21 -2 C24 8 14 18 2 18 Z', a);
}
const logo = (c, x, y, r) => {
  circ(c, x, y, r, ink);
  circ(c, x, y, r * 0.93, yolk);
  rays(c, x, y, 0, r * 0.93, 16, '#ffd06a', 0.5);
  circ(c, x, y + r * 0.1, r * 0.62, chalk);
  at(c, x, y, r / 72, k => sunbird(k, orange, red, ink));
  ring(c, x, y, r * 0.96, r * 0.07, ink);
};

// ---------------------------------------------------------------- the atlas: cells are declared, packed once, drawn when the fonts are in
export const ATLAS = { w: 2048, h: 0, cells: new Map(), canvas: null, texture: null, scale: 1 };
const PAD = 6;
// how densely each family is drawn (pixels per authored unit): things seen close get more
const DENSE = {
  mat: 0.86,
  matrear: 0.84,
  led: 1,
  bill: 0.86,
  kanga: 0.82,
  shop: 0.86,
  neon: 0.86,
  warn: 0.74,
  in: 0.8,
  road: 0.8,
  truck: 0.74,
  ws: 0.84,
  dist: 0.8,
  fan: 0.8,
  sign: 0.8,
  dhow: 0.9,
  flag: 0.8,
};
const cell = (name, w, h, draw) => {
  const d = DENSE[name.split(':')[0]] || 1;
  ATLAS.cells.set(name, { name, dw: w, dh: h, w: Math.round(w * d), h: Math.round(h * d), draw });
};

// ----- plain and patterned surfaces
cell('white', 24, 24, (c, w, h) => bg(c, w, h, '#fff'));
cell('lattice', 128, 128, (c, w, h) => {
  bg(c, w, h, '#1b0f0a');
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x = 16 + i * 32,
        y = 16 + j * 32;
      for (const [a, b] of [
        [-16, -16],
        [16, -16],
      ])
        line(
          c,
          [
            [x + a, y + b],
            [x - a, y - b],
          ],
          6,
          '#7d4a28',
          'butt',
        );
      ring(c, x, y, 8.5, 5, '#96602f');
    }
  for (let i = 0; i <= 4; i++) {
    line(
      c,
      [
        [i * 32, 0],
        [i * 32, 128],
      ],
      5,
      '#6b3d20',
      'butt',
    );
    line(
      c,
      [
        [0, i * 32],
        [128, i * 32],
      ],
      5,
      '#6b3d20',
      'butt',
    );
  }
});
cell('door', 160, 256, (c, w, h) => {
  bg(c, w, h, '#4d2a16');
  for (const s of [0, 80]) {
    c.fillStyle = '#5f3519';
    c.fillRect(s + 5, 6, 70, 244);
    for (let y = 0; y < 4; y++) {
      c.fillStyle = '#6f4222';
      c.fillRect(s + 12, 14 + y * 60, 56, 50);
      c.strokeStyle = '#35190c';
      c.lineWidth = 2.5;
      c.strokeRect(s + 12, 14 + y * 60, 56, 50);
      const X = s + 40,
        Y = 39 + y * 60;
      if (y % 2) {
        star(c, X, Y, 20, '#8a552b', 8, 0.55);
        star(c, X, Y, 11, '#c08a45', 8, 0.5);
      } else {
        circ(c, X, Y, 9, '#e3b45a');
        circ(c, X - 2, Y - 2, 4, '#fff0c0');
        for (const [a, b] of [
          [-20, -17],
          [20, -17],
          [-20, 17],
          [20, 17],
        ]) {
          circ(c, X + a, Y + b, 4.5, '#d9a64c');
          circ(c, X + a - 1, Y + b - 1, 1.8, '#fff0c0');
        }
      }
    }
  }
  c.fillStyle = '#35190c';
  c.fillRect(75, 0, 10, 256);
  c.fillStyle = '#a06a34';
  c.fillRect(77, 0, 6, 256);
  for (let y = 8; y < 256; y += 14) star(c, 80, y, 4.5, '#e3b45a', 4, 0.5);
});
cell('carved', 256, 48, (c, w, h) => {
  bg(c, w, h, '#5a3118');
  for (let x = 0; x < 9; x++) {
    const X = 16 + x * 28;
    at(c, X, 24, 0.3, k => {
      for (let i = 0; i < 6; i++) at(k, 0, 0, 1, q => P(q, 'M0 0 Q-16 -26 0 -50 Q16 -26 0 0', '#a8703a', '#3a1d0e', 4), (i * TAU) / 6);
      circ(k, 0, 0, 12, '#e3b45a');
    });
    if (x < 8) P(c, `M${X + 14} 6 q7 18 0 36 q-7 -18 0 -36`, '#8a5528');
  }
  c.fillStyle = '#d9a64c';
  c.fillRect(-8, 1, w + 16, 2.5);
  c.fillRect(-8, 44.5, w + 16, 2.5);
});
cell('louvre', 64, 128, (c, w, h) => {
  bg(c, w, h, '#d8d8d8');
  c.fillStyle = '#fff';
  c.fillRect(-9, -9, w + 18, 17);
  c.fillRect(-9, 120, w + 18, 20);
  c.fillRect(-9, -9, 16, h + 18);
  c.fillRect(57, -9, 16, h + 18);
  c.fillRect(-9, 60, w + 18, 8);
  for (const [a, b] of [
    [9, 60],
    [69, 119],
  ])
    for (let y = a; y < b - 2; y += 6.3) {
      c.fillStyle = '#f4f4f4';
      c.fillRect(8, y, 48, 3.4);
      c.fillStyle = '#6a6a6a';
      c.fillRect(8, y + 3.4, 48, 2.9);
    }
});
cell('planks', 128, 128, (c, w, h) => {
  const r = rng(11);
  for (let i = 0; i < 6; i++) {
    const x = i * 21.4,
      v = r.range(178, 232) | 0;
    c.fillStyle = `rgb(${v},${v},${v})`;
    c.fillRect(x - (i ? 0 : 9), -9, 32, h + 18);
    for (let k = 0; k < 9; k++) {
      c.fillStyle = `rgba(60,40,30,${r.range(0.05, 0.2)})`;
      c.fillRect(x + r() * 20, -9, 1.2, h + 18);
    }
    c.fillStyle = 'rgba(20,10,5,.75)';
    c.fillRect(x - 0.9, -9, 1.8, h + 18);
    circ(c, x + 10, 12, 1.6, '#4448');
    circ(c, x + 10, 116, 1.6, '#4448');
  }
});
cell('stone', 192, 128, (c, w, h) => {
  const r = rng(21);
  bg(c, w, h, '#8d8478');
  for (let j = -1; j < 6; j++) {
    let x = -20 - r() * 20;
    while (x < w + 9) {
      const q = r.range(26, 52),
        v = r.range(188, 240) | 0;
      c.fillStyle = `rgb(${v},${(v - 5) | 0},${(v - 14) | 0})`;
      c.beginPath();
      c.roundRect(x + 1.4, j * 22 + 1.4, q - 2.8, 19.4, 5);
      c.fill();
      c.fillStyle = '#ffffff30';
      c.fillRect(x + 4, j * 22 + 3, q - 9, 3);
      x += q;
    }
  }
});
cell('thatch', 256, 128, (c, w, h) => {
  const r = rng(7);
  bg(c, w, h, '#8a6a42');
  for (let row = 0; row < 5; row++) {
    const y0 = row * 26 - 6;
    c.fillStyle = 'rgba(40,22,8,.42)';
    c.fillRect(-8, y0 - 4, w + 16, 12);
    for (let i = 0; i < 190; i++) {
      const x = r() * (w + 10) - 5,
        l = r.range(16, 30);
      line(
        c,
        [
          [x, y0 + r.range(-3, 3)],
          [x + r.range(-3, 3), y0 + l],
        ],
        r.range(1.2, 2.8),
        r.pick(['#b8935c', '#c9a76c', '#9a7748', '#7a5a36', '#d8ba82', '#a5824e']),
      );
    }
  }
});
// balcony fronts, to be tinted: breeze blocks, bars, diamonds, fans
const railing = (id, n, hole) =>
  cell('rail:' + id, 192, 64, (c, w, h) => {
    bg(c, w, h, '#f2f2f2');
    const s = w / n;
    for (let i = 0; i < n; i++) at(c, (i + 0.5) * s, 34, 1, k => hole(k, s, i));
    c.fillStyle = '#fff';
    c.fillRect(-9, -9, w + 18, 17);
    c.fillStyle = '#0003';
    c.fillRect(-9, 8, w + 18, 2.4);
    c.fillStyle = '#d4d4d4';
    c.fillRect(-9, 58, w + 18, 16);
  });
railing('block', 6, (c, s) => {
  c.fillStyle = '#3c3c40';
  c.fillRect(-s / 2 + 2.5, -23, s - 5, 46);
  circ(c, 0, 0, 15.5, '#e6e6e6');
  circ(c, 0, 0, 9, '#2c2c30');
  line(
    c,
    [
      [-s / 2, -23],
      [s / 2, 23],
    ],
    4,
    '#e6e6e6',
    'butt',
  );
  line(
    c,
    [
      [s / 2, -23],
      [-s / 2, 23],
    ],
    4,
    '#e6e6e6',
    'butt',
  );
  circ(c, 0, 0, 7.5, '#2c2c30');
});
railing('bars', 22, (c, s) => {
  c.fillStyle = '#34343a';
  c.fillRect(-s / 2 + 1.2, -24, s - 3.4, 48);
});
railing('diamond', 8, (c, s, i) => {
  c.fillStyle = '#38383e';
  c.fillRect(-s / 2, -24, s, 48);
  poly(
    c,
    [
      [0, -23],
      [s / 2, 0],
      [0, 23],
      [-s / 2, 0],
    ],
    '#f0f0f0',
  );
  poly(
    c,
    [
      [0, -13],
      [s / 2 - 5, 0],
      [0, 13],
      [-s / 2 + 5, 0],
    ],
    i & 1 ? '#8c8c92' : '#4a4a50',
  );
});
railing('fan', 5, (c, s) => {
  c.fillStyle = '#3a3a40';
  c.fillRect(-s / 2 + 2, -23, s - 4, 47);
  for (let j = 0; j < 7; j++) {
    const a = Math.PI * (j / 6);
    line(
      c,
      [
        [0, 22],
        [Math.cos(a) * 40, 22 - Math.sin(a) * 40],
      ],
      2.6,
      '#eeeeee',
      'butt',
    );
  }
  for (const q of [14, 27]) ring(c, 0, 22, q, 2.6, '#eeeeee');
});
cell('mabati', 128, 96, (c, w, h) => {
  for (let x = -8; x < w + 8; x++) {
    const v = Math.sin((x / 128) * TAU * 8) * 0.5 + 0.5;
    c.fillStyle = `rgb(${(150 + v * 78) | 0},${(152 + v * 78) | 0},${(156 + v * 76) | 0})`;
    c.fillRect(x, -8, 1.2, h + 16);
  }
  const r = rng(3);
  for (let i = 0; i < 26; i++) {
    c.globalAlpha = r.range(0.06, 0.3);
    c.fillStyle = r.pick(['#8a4a22', '#a86030', '#6e3a1c']);
    const x = r() * w,
      y = r.chance(0.6) ? h - r() * 24 : r() * h;
    c.fillRect(x, y, r.range(3, 14), r.range(4, 34));
  }
  c.globalAlpha = 1;
  c.fillStyle = '#0003';
  c.fillRect(-8, 46, w + 16, 3);
});
cell('cheque', 128, 128, (c, w, h) => {
  for (let i = -1; i < 9; i++)
    for (let j = -1; j < 9; j++) {
      c.fillStyle = (i + j) & 1 ? chalk : '#15131f';
      c.fillRect(i * 16, j * 16, 16.5, 16.5);
    }
});
cell('chevron', 192, 96, (c, w, h) => {
  bg(c, w, h, red);
  for (const x of [-26, 42, 110])
    poly(
      c,
      [
        [x, -8],
        [x + 34, -8],
        [x + 74, 48],
        [x + 34, 104],
        [x, 104],
        [x + 40, 48],
      ],
      chalk,
    );
  c.globalAlpha = 0.7;
  aged(c, w, h, 'chev', 0.6);
});
cell('straw', 128, 96, (c, w, h) => {
  const r = rng(5);
  bg(c, w, h, '#cfa650');
  for (let i = 0; i < 520; i++) {
    const x = r() * (w + 20) - 10,
      y = r() * (h + 10) - 5,
      l = r.range(10, 34),
      a = r.range(-0.35, 0.35);
    line(
      c,
      [
        [x, y],
        [x + Math.cos(a) * l, y + Math.sin(a) * l],
      ],
      r.range(1, 2.4),
      r.pick(['#e6c474', '#d9b25c', '#b98f3c', '#f2dc98', '#a87c30', '#dcb762']),
    );
  }
});
cell('strawend', 128, 128, (c, w, h) => {
  bg(c, w, h, '#b98f3c');
  const r = rng(6);
  for (let i = 0; i < 46; i++) {
    const q = 2 + i * 1.36;
    ring(c, 64, 64, q, 1.5, r.pick(['#e6c474', '#d9b25c', '#a87c30', '#f2dc98', '#c99f48']), r() * 6, r() * 6 + 5);
  }
});
// shelves and counters seen through shop openings
const shelf = (name, base, item) =>
  cell('in:' + name, 192, 128, (c, w, h) => {
    const r = rng(hash(name));
    bg(c, w, h, base);
    c.fillStyle = grad(c, 0, 0, 0, h, '#fff3', '#0000', '#0007');
    c.fillRect(-8, -8, w + 16, h + 16);
    item(c, w, h, r);
  });
const boxes = (c, w, y, hh, r, cols) => {
  let x = -4;
  while (x < w) {
    const q = r.range(7, 17),
      k = r.range(0.55, 1) * hh;
    c.fillStyle = r.pick(cols);
    if (r.chance(0.4)) {
      c.beginPath();
      c.roundRect(x, y - k, q, k, 3);
      c.fill();
    } else c.fillRect(x, y - k, q, k);
    c.fillStyle = '#fff9';
    c.fillRect(x + 1.5, y - k * 0.62, q - 3, k * 0.22);
    x += q + r.range(0.5, 2);
  }
  c.fillStyle = '#5a3a22';
  c.fillRect(-8, y, w + 16, 4);
};
shelf('goods', '#f3cf8e', (c, w, h, r) => {
  for (const y of [28, 58, 88]) boxes(c, w, y, 25, r, ['#e0221b', '#2f8fd0', '#ffb21a', '#1f9a55', '#ff6a4d', '#fffdf6', '#7a3f8a', '#ff7e98']);
  c.fillStyle = '#8a5a30';
  c.fillRect(-8, 98, w + 16, 40);
  boxes(c, w, 98, 12, r, ['#fffdf6', '#ffb21a', '#e0221b']);
});
shelf('cloth', '#ffe2b8', (c, w, h, r) => {
  for (let i = 0; i < 11; i++) {
    const k = r.pick(['#e0221b', '#12b5ae', '#ffb21a', '#5b3fd0', '#ff6a4d', '#1f9a55', '#ff7e98']),
      q = r.pick(['#fffdf6', '#17153B', '#ffb21a']);
    c.fillStyle = k;
    c.fillRect(i * 18 - 4, 8, 16, 84);
    c.fillStyle = q;
    for (let y = 14; y < 88; y += 11) {
      circ(c, i * 18 + 4, y, 3, q);
    }
    c.fillRect(i * 18 - 4, 84, 16, 3);
  }
  boxes(c, w, 116, 18, r, ['#e0221b', '#12b5ae', '#ffb21a', '#5b3fd0', '#ff6a4d']);
});
shelf('fruit', '#ffe0a0', (c, w, h, r) => {
  for (let q = 0; q < 6; q++) {
    const x = 16 + q * 32,
      k = [
        ['#f58f1e', '#ffb648'],
        ['#d8301f', '#f2705a'],
        ['#5da043', '#9ad06a'],
        ['#f7c52b', '#ffe27a'],
        ['#7a3f8a', '#b070c0'],
        ['#e86a2a', '#ffa060'],
      ][q];
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 5 - row; i++) {
        const X = x + (i - (4 - row) / 2) * 7,
          Y = 104 - row * 7;
        circ(c, X, Y, 5, k[0]);
        circ(c, X - 1.5, Y - 1.5, 1.8, k[1]);
      }
  }
  c.fillStyle = '#7d4f28';
  c.fillRect(-8, 108, w + 16, 30);
  for (let i = 0; i < 7; i++) at(c, 14 + i * 28, 30, 0.34, ART.banana);
});
shelf('salon', '#ffd0dc', (c, w, h, r) => {
  for (let i = 0; i < 3; i++) {
    const x = 34 + i * 62;
    c.fillStyle = '#7a1f2b';
    c.fillRect(x - 24, 14, 48, 62);
    c.fillStyle = grad(c, x - 20, 18, x + 20, 72, '#cfeaf5', '#9cc4d8', '#e9f7fc');
    c.fillRect(x - 20, 18, 40, 54);
    at(c, x, 48, 0.42, i & 1 ? ART.man : ART.lady);
    for (let b = 0; b < 5; b++) circ(c, x - 20 + b * 10, 10, 3.2, '#fff6cf');
  }
  boxes(c, w, 98, 14, r, ['#e0221b', '#12b5ae', '#ffb21a', '#fffdf6', '#5b3fd0']);
});
shelf('phones', '#bfe6ff', (c, w, h, r) => {
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 11; x++) {
      c.fillStyle = '#15161f';
      c.beginPath();
      c.roundRect(6 + x * 17, 8 + y * 32, 12, 24, 2);
      c.fill();
      c.fillStyle = r.pick(['#7fe0ff', '#ff7e98', '#ffe27a', '#8cffcf', '#b9a4ff']);
      c.fillRect(7.5 + x * 17, 11 + y * 32, 9, 18);
    }
  c.fillStyle = '#17324a';
  c.fillRect(-8, 106, w + 16, 40);
  c.fillStyle = '#9fe4ff';
  c.fillRect(-8, 104, w + 16, 4);
});
shelf('cafe', '#e8a860', (c, w, h, r) => {
  c.fillStyle = '#6b3a1e';
  c.fillRect(-8, 84, w + 16, 60);
  c.fillStyle = '#8a5030';
  c.fillRect(-8, 80, w + 16, 6);
  for (let i = 0; i < 4; i++) {
    const x = 26 + i * 46;
    line(
      c,
      [
        [x, -8],
        [x, 14],
      ],
      2,
      '#2a160c',
    );
    poly(
      c,
      [
        [x - 11, 22],
        [x - 5, 12],
        [x + 5, 12],
        [x + 11, 22],
      ],
      '#e0221b',
    );
    circ(c, x, 23, 5, '#fff3b0');
  }
  for (const [x, s] of [
    [30, 1],
    [76, -1],
    [124, 1],
    [166, -1],
  ]) {
    circ(c, x, 50, 8, '#5a321c');
    P(c, `M${x - 14} 84 Q${x - 13} 60 ${x} 60 Q${x + 13} 60 ${x + 14} 84 Z`, s > 0 ? teal : coral);
  }
  for (const x of [52, 100, 146]) at(c, x, 76, 0.18, ART.mug);
});
shelf('barber', '#d8f0e4', (c, w, h, r) => {
  for (const [x, a] of [
    [40, 'man'],
    [96, 'man'],
    [152, 'lady'],
  ]) {
    c.fillStyle = '#17324a';
    c.fillRect(x - 22, 12, 44, 60);
    c.fillStyle = '#ffe9c0';
    c.fillRect(x - 18, 16, 36, 52);
    at(c, x, 42, 0.46, ART[a]);
  }
  boxes(c, w, 100, 16, r, ['#e0221b', '#2f8fd0', '#fffdf6']);
});
shelf('choma', '#c2551e', (c, w, h, r) => {
  c.fillStyle = '#2a120c';
  c.fillRect(-8, 78, w + 16, 60);
  for (let i = 0; i < 9; i++) at(c, 12 + i * 21, 82, 0.3 + r() * 0.14, ART.flame);
  line(
    c,
    [
      [0, 26],
      [w, 26],
    ],
    3,
    '#3a1c10',
  );
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 31;
    line(
      c,
      [
        [x, 26],
        [x, 36],
      ],
      2,
      '#ddd',
    );
    P(c, `M${x - 9} 36 Q${x - 12} 60 ${x} 66 Q${x + 12} 60 ${x + 8} 36 Z`, '#8a2a1c', '#f2c0a0', 2);
  }
});

// ----- shop signs
const shop = (id, w, h, draw) =>
  cell('shop:' + id, w, h, c => {
    draw(c, w, h);
    aged(c, w, h, id);
  });
const strip = (c, w, h, s, f, col, k = 0.24, font = SEMI) => {
  const y = h * (1 - k);
  c.fillStyle = f;
  c.fillRect(-8, y, w + 16, h * k + 8);
  T(c, s, w / 2, y + h * k * 0.5, w * 0.88, h * k * 0.5, { font, fill: col, stretch: 1.1, track: 6 });
};
shop('mama-pima', 384, 112, (c, w, h) => {
  bg(c, w, h, yolk);
  rays(c, 56, 48, 0, 460, 36, '#ffc24a', 0.5);
  T(c, 'MAMA PIMA', 236, 45, 262, 58, { fill: red, block: [4, 5, maroon], line: [1.5, chalk] });
  strip(c, w, h, 'CHAPATI · CHAI · MAHARAGWE', red, chalk);
  at(c, 56, 48, 0.84, ART.chapati);
});
shop('kasi-fm', 320, 128, (c, w, h) => {
  bg(c, w, h, grad(c, 0, 0, w, h, '#2a1470', '#5b1fa8'));
  for (let i = 1; i < 7; i++) ring(c, 52, 60, i * 15, 5, i & 1 ? '#20e3a2' : '#ff4fa0', -1, 1);
  circ(c, 52, 60, 9, yolk);
  T(c, 'KASI FM', 208, 50, 196, 56, { font: DAN, fill: ['#b8ffe4', '#20e3a2'], block: [4, 5, '#12062e'] });
  strip(c, w, h, 'REDIO YA MTAA', '#12062e', yolk, 0.22);
});
shop('duka-usiku', 384, 96, (c, w, h) => {
  bg(c, w, h, '#17153B');
  const r = rng(5);
  for (let i = 0; i < 26; i++) star(c, r() * w, r() * h, r.range(1.5, 4), '#ffe9a8', 4, 0.3);
  at(c, 48, 46, 0.86, ART.moon);
  T(c, 'DUKA LA USIKU', 232, 40, 276, 48, { fill: yolk, block: [3, 4, '#c2451e'] });
  T(c, 'TUKO WAZI HADI ASUBUHI', 232, 79, 250, 14, { font: SEMI, fill: '#9fd8ff', track: 6 });
  frame(c, w, h, 5, 2.5, yolk);
});
shop('salon-zuri', 384, 112, (c, w, h) => {
  bg(c, w, h, '#ff9db4');
  c.fillStyle = '#ffd3dc';
  for (let x = 0; x < w; x += 24) c.fillRect(x, -8, 12, h + 16);
  c.fillStyle = maroon;
  c.beginPath();
  c.roundRect(98, 10, 276, 66, 12);
  c.fill();
  T(c, 'Salon ya Zuri', 236, 43, 252, 46, { font: DAN, fill: '#ffe27a' });
  T(c, 'BRAIDS · DREADS · MANICURE', 236, 93, 264, 17, { font: SEMI, fill: maroon, track: 5 });
  at(c, 50, 58, 1.05, ART.lady);
});
shop('mbogamboga', 384, 96, (c, w, h) => {
  bg(c, w, h, '#2f7d3b');
  c.fillStyle = '#256830';
  for (let i = 0; i < 9; i++)
    poly(
      c,
      [
        [i * 48 - 24, 100],
        [i * 48, 50],
        [i * 48 + 24, 100],
      ],
      '#28702f',
    );
  T(c, 'MBOGAMBOGA', 216, 40, 268, 50, { fill: chalk, block: [3, 5, '#143d1c'] });
  T(c, 'FRESH KILA SIKU', 216, 80, 200, 15, { font: SEMI, fill: yolk, track: 6 });
  at(c, 28, 60, 0.5, ART.tomato);
  at(c, 62, 36, 0.52, ART.cabbage);
  at(c, 360, 50, 0.74, ART.carrot, 0.35);
  frame(c, w, h, 4, 3, yolk);
});
shop('hoteli-jirani', 512, 96, (c, w, h) => {
  bg(c, w, h, chalk);
  c.fillStyle = teal;
  c.fillRect(-8, -8, w + 16, 16);
  c.fillRect(-8, 86, w + 16, 20);
  c.fillStyle = red;
  c.fillRect(-8, 11, w + 16, 4);
  T(c, 'HOTELI YA JIRANI', 256, 49, 352, 46, { fill: '#0b6f76', block: [3, 4, '#ffb21a'] });
  T(c, 'PILAU', 38, 50, 58, 18, { font: SEMI, fill: red, rot: -0.2 });
  T(c, 'UGALI', 38, 72, 50, 14, { font: SEMI, fill: ink, rot: -0.2 });
  circ(c, 474, 48, 34, teal);
  at(c, 474, 54, 0.52, ART.mug);
});
shop('fundi-simu', 320, 128, (c, w, h) => {
  bg(c, w, h, '#1f6fc0');
  poly(
    c,
    [
      [0, 128],
      [0, 60],
      [120, 128],
    ],
    '#ffb21a',
  );
  poly(
    c,
    [
      [-8, 136],
      [-8, 84],
      [80, 136],
    ],
    red,
  );
  T(c, 'FUNDI', 204, 34, 190, 44, { fill: chalk, block: [3, 4, '#0c2c58'] });
  T(c, 'WA SIMU', 204, 82, 190, 38, { fill: '#ffe27a', block: [3, 4, '#0c2c58'] });
  T(c, 'PAPO HAPO', 210, 115, 150, 13, { font: SEMI, fill: '#cfeaff', track: 8 });
  at(c, 56, 58, 1.05, ART.phone);
});
shop('kahawa-tamu', 384, 112, (c, w, h) => {
  bg(c, w, h, '#4a2414');
  for (let i = 0; i < 5; i++) ring(c, 58, 58, 30 + i * 16, 5, '#5f3019');
  T(c, 'Kahawa Tamu', 238, 50, 262, 54, { font: DAN, fill: ['#fff3dc', '#f2b45e'], block: [3, 4, '#1e0c06'] });
  T(c, 'MOTO MOTO · TANGU ALFAJIRI', 238, 94, 240, 14, { font: SEMI, fill: '#e8a860', track: 5 });
  at(c, 56, 60, 0.92, ART.cup);
  frame(c, w, h, 5, 2.5, '#e8a860');
});
shop('kinyozi', 256, 160, (c, w, h) => {
  bg(c, w, h, chalk);
  c.save();
  c.beginPath();
  c.rect(-8, 112, w + 16, 60);
  c.clip();
  for (let x = -60; x < w + 60; x += 48) {
    poly(
      c,
      [
        [x, 170],
        [x + 60, 110],
        [x + 76, 110],
        [x + 16, 170],
      ],
      red,
    );
    poly(
      c,
      [
        [x + 24, 170],
        [x + 84, 110],
        [x + 100, 110],
        [x + 40, 170],
      ],
      '#1f5fb0',
    );
  }
  c.restore();
  T(c, 'KINYOZI', 128, 34, 220, 44, { fill: '#1f5fb0', block: [3, 3, '#ffb21a'] });
  T(c, 'SAFI', 128, 84, 78, 34, { fill: red });
  at(c, 42, 86, 0.6, ART.man);
  at(c, 214, 86, -0.6, ART.man);
});
shop('samaki', 384, 96, (c, w, h) => {
  bg(c, w, h, '#0f7f9c');
  for (let y = 0; y < 3; y++) {
    let d = '';
    for (let x = -20; x < w + 40; x += 40) d += `${d ? '' : `M${x} ${70 + y * 12}`} q10 -12 20 0 t20 0`;
    P(c, d, null, '#3fb6cc', 4);
  }
  T(c, 'SAMAKI SAFI', 244, 42, 250, 54, { fill: chalk, block: [4, 5, '#07384a'] });
  at(c, 62, 46, 0.98, ART.fish);
});
shop('vitambaa', 512, 96, (c, w, h) => {
  bg(c, w, h, red);
  for (let x = 0; x < w; x += 32) {
    poly(
      c,
      [
        [x, -8],
        [x + 32, -8],
        [x + 16, 14],
      ],
      yolk,
    );
    poly(
      c,
      [
        [x, 104],
        [x + 32, 104],
        [x + 16, 82],
      ],
      yolk,
    );
  }
  for (let i = 0; i < 26; i++) circ(c, 10 + i * 20, 48 + (i & 1 ? 12 : -12), 4, '#ff7a5c');
  T(c, 'VITAMBAA VYA HALIMA', 256, 48, 456, 44, { fill: chalk, line: [4, '#5a0f16'], block: [2, 4, '#5a0f16'] });
});
shop('miwa', 320, 96, (c, w, h) => {
  bg(c, w, h, '#cfe25a');
  T(c, 'JUISI YA MIWA', 192, 40, 232, 46, { fill: '#2f6a1c', block: [3, 3, chalk] });
  T(c, 'BARIDI SANA', 192, 79, 150, 15, { font: SEMI, fill: '#7a3a10', track: 6 });
  at(c, 40, 48, 0.92, ART.cane);
});
shop('baiskeli', 384, 96, (c, w, h) => {
  bg(c, w, h, cream);
  T(c, 'BAISKELI', 262, 30, 214, 38, { fill: red, block: [3, 3, '#e8b45c'] });
  T(c, '& PIKIPIKI · SPARES', 262, 71, 214, 22, { font: SEMI, fill: ink });
  at(c, 72, 46, 1.02, ART.bike);
  frame(c, w, h, 5, 3, red);
});
shop('choma', 384, 112, (c, w, h) => {
  bg(c, w, h, '#1c0d0a');
  for (let i = 0; i < 15; i++) at(c, i * 28 - 4, 104 - (i % 3) * 6, 0.55 + (i % 4) * 0.1, ART.flame);
  T(c, 'NYAMA CHOMA', 192, 44, 340, 56, { fill: ['#ffe27a', '#ff8a2a'], line: [4, '#1c0d0a'], block: [3, 5, '#7a1408'] });
});
shop('mitumba', 384, 96, (c, w, h) => {
  bg(c, w, h, chalk);
  const s = 'MITUMBA',
    k = [red, sky, leaf, orange, jaca, teal, coral];
  [...s].forEach((q, i) => T(c, q, 40 + i * 50.6, 38, 42, 50, { fill: k[i], block: [2, 3, ink], rot: ((i % 3) - 1) * 0.06 }));
  T(c, 'BEI POA · KARIBU', 192, 80, 260, 15, { font: SEMI, fill: ink, track: 8 });
});
shop('cyber', 256, 128, (c, w, h) => {
  bg(c, w, h, '#0c2c58');
  for (let x = 0; x < w; x += 16)
    line(
      c,
      [
        [x, 0],
        [128 + (x - 128) * 2.4, 128],
      ],
      1.2,
      '#2f8fd0',
    );
  for (let y = 0; y < 6; y++)
    line(
      c,
      [
        [-8, 60 + y * y * 3],
        [264, 60 + y * y * 3],
      ],
      1.2,
      '#2f8fd0',
    );
  T(c, 'CYBER', 128, 40, 212, 50, { fill: '#7fe0ff', block: [3, 4, '#04142c'] });
  T(c, 'YA KONA', 128, 94, 170, 32, { font: DAN, fill: '#ffe27a' });
});
shop('viatu', 320, 96, (c, w, h) => {
  bg(c, w, h, orange);
  circ(c, 58, 48, 42, '#ffc07a');
  T(c, 'VIATU ORIGINAL', 206, 48, 200, 46, { fill: ink, block: [2, 3, '#ffd9a8'] });
  at(c, 58, 50, 0.86, ART.shoe);
});
shop('madafu', 256, 128, (c, w, h) => {
  bg(c, w, h, teal);
  rays(c, 58, 64, 0, 300, 24, '#25c6be', 0.5);
  T(c, 'MADAFU', 176, 44, 138, 42, { fill: chalk, block: [3, 4, '#0b4f6c'] });
  T(c, 'BARIDI', 176, 90, 120, 26, { font: DAN, fill: '#ffe27a' });
  at(c, 56, 66, 1, ART.coconut);
});
shop('picha', 320, 112, (c, w, h) => {
  bg(c, w, h, '#f2d43a');
  T(c, 'STUDIO YA PICHA', 200, 38, 214, 42, { fill: ink, block: [2, 3, '#fff'] });
  T(c, 'PASIPOTI · HARUSI · KUMBUKUMBU', 200, 82, 216, 15, { font: SEMI, fill: maroon, track: 2 });
  at(c, 48, 54, 0.84, ART.camera);
  frame(c, w, h, 5, 3, ink);
});
shop('vitabu', 320, 96, (c, w, h) => {
  bg(c, w, h, '#e9d6b0');
  at(c, 48, 50, 0.78, ART.books);
  T(c, 'VITABU VYA ZAMANI', 200, 48, 212, 34, { fill: '#4a2414', stretch: 1.6 });
  frame(c, w, h, 6, 2, '#4a2414');
});
shop('dawa', 320, 96, (c, w, h) => {
  bg(c, w, h, chalk);
  circ(c, 48, 48, 36, '#d6f2e0');
  at(c, 48, 48, 0.62, ART.cross);
  T(c, 'DUKA LA DAWA', 200, 40, 216, 40, { fill: '#14703c' });
  T(c, 'AFYA KWANZA', 200, 78, 150, 14, { font: SEMI, fill: red, track: 6 });
  frame(c, w, h, 4, 4, '#1f9a55');
});
shop('osha', 320, 96, (c, w, h) => {
  bg(c, w, h, sky);
  at(c, 48, 48, 0.9, ART.bubbles);
  at(c, 284, 40, 0.5, ART.bubbles);
  T(c, 'OSHA GARI', 178, 46, 176, 48, { font: DAN, fill: chalk, block: [3, 4, '#0c3a68'] });
});
shop('ngoma', 320, 128, (c, w, h) => {
  bg(c, w, h, '#e8401c');
  at(c, 46, 64, 0.8, ART.speaker);
  at(c, 274, 64, 0.8, ART.speaker);
  T(c, 'NGOMA', 160, 44, 138, 50, { fill: chalk, block: [3, 4, '#5a0f0a'] });
  T(c, 'SOUND', 160, 94, 118, 30, { font: DAN, fill: yolk });
});
shop('barafu', 256, 128, (c, w, h) => {
  bg(c, w, h, '#8fdcf2');
  for (let i = 0; i < 7; i++) star(c, 18 + i * 38, 16 + (i % 2) * 90, 9, chalk, 6, 0.3);
  T(c, 'BARAFU', 128, 48, 214, 50, { fill: '#1f5fb0', block: [3, 4, chalk] });
  T(c, 'YA ASHA', 128, 98, 130, 24, { font: DAN, fill: red });
});
shop('gereji-nuru', 512, 144, (c, w, h) => {
  bg(c, w, h, '#1d5a7a');
  c.fillStyle = cream;
  c.fillRect(10, 10, w - 20, h - 20);
  c.fillStyle = '#1d5a7a';
  c.fillRect(15, 15, w - 30, h - 30);
  T(c, 'GEREJI YA NURU', 316, 58, 356, 62, { fill: yolk, block: [4, 5, '#7a1f2b'] });
  T(c, 'TUNATENGENEZA CHOCHOTE', 316, 111, 330, 18, { font: SEMI, fill: cream, track: 6 });
  at(c, 80, 78, 1.05, ART.car);
  star(c, 80, 32, 13, yolk);
  c.globalAlpha = 0.8;
  aged(c, w, h, 'nuru2', 1.4);
});
shop('tukutane', 384, 96, (c, w, h) => {
  bg(c, w, h, '#5b3fd0');
  T(c, 'Tukutane Cafe', 214, 42, 296, 48, { font: DAN, fill: chalk, block: [3, 4, '#24146a'] });
  T(c, 'WI-FI · KEKI · STORI', 214, 81, 210, 14, { font: SEMI, fill: neon, track: 6 });
  at(c, 40, 52, 0.68, ART.cup);
});
shop('mandazi', 256, 128, (c, w, h) => {
  bg(c, w, h, coral);
  poly(
    c,
    [
      [-8, 136],
      [264, 136],
      [264, 92],
      [-8, 104],
    ],
    maroon,
  );
  T(c, 'MANDAZI', 128, 44, 220, 46, { fill: chalk, block: [3, 4, maroon] });
  T(c, 'NA CHAI', 128, 112, 150, 20, { font: SEMI, fill: yolk, track: 6 });
});
shop('basi', 192, 192, (c, w, h) => {
  bg(c, w, h, '#0c5a9c');
  c.fillStyle = chalk;
  c.beginPath();
  c.roundRect(12, 12, 168, 168, 16);
  c.fill();
  c.fillStyle = '#0c5a9c';
  c.beginPath();
  c.roundRect(20, 20, 152, 152, 12);
  c.fill();
  c.fillStyle = chalk;
  c.beginPath();
  c.roundRect(44, 44, 104, 72, 10);
  c.fill();
  c.fillStyle = '#0c5a9c';
  c.fillRect(54, 54, 84, 28);
  circ(c, 64, 118, 11, chalk);
  circ(c, 128, 118, 11, chalk);
  T(c, 'STENI', 96, 152, 110, 24, { fill: yolk });
});

// ----- neon: single-stroke letters, so they look bent out of glass tube
const TUBE = {
  A: [4, 'M0 6L2 0L4 6M.75 3.9H3.25'],
  B: [3.7, 'M0 3H2.2A1.5 1.5 0 0 0 2.2 0H0V6H2.3A1.5 1.5 0 0 0 2.3 3'],
  C: [3.8, 'M3.8 1A2.3 3 0 1 0 3.8 5'],
  D: [3.9, 'M0 0V6H1.4A2.5 3 0 0 0 1.4 0Z'],
  E: [3.2, 'M3.2 0H0V6H3.2M0 3H2.6'],
  F: [3.2, 'M3.2 0H0V6M0 3H2.6'],
  G: [4, 'M3.8 1A2.3 3 0 1 0 4 4V3.3H2.4'],
  H: [3.8, 'M0 0V6M3.8 0V6M0 3H3.8'],
  I: [0.1, 'M0 0V6'],
  J: [2.8, 'M2.8 0V4.3A1.4 1.7 0 0 1 0 4.3'],
  K: [3.8, 'M0 0V6M3.6 0L0 3.7M1.3 2.6L3.8 6'],
  L: [3.1, 'M0 0V6H3.1'],
  M: [4.8, 'M0 6V0L2.4 3.8L4.8 0V6'],
  N: [4, 'M0 6V0L4 6V0'],
  O: [4.4, 'M2.2 0A2.2 3 0 1 0 2.21 0Z'],
  P: [3.6, 'M0 6V0H2A1.6 1.65 0 0 1 2 3.3H0'],
  R: [3.7, 'M0 6V0H2A1.6 1.6 0 0 1 2 3.2H0M1.6 3.2L3.7 6'],
  S: [3.5, 'M3.3 .9A1.75 1.5 0 1 0 1.75 3A1.75 1.5 0 1 1 .1 5.1'],
  T: [3.8, 'M0 0H3.8M1.9 0V6'],
  U: [3.8, 'M0 0V4A1.9 2 0 0 0 3.8 4V0'],
  V: [4, 'M0 0L2 6L4 0'],
  W: [5.4, 'M0 0L1.4 6L2.7 1.6L4 6L5.4 0'],
  X: [3.8, 'M0 0L3.8 6M3.8 0L0 6'],
  Y: [4, 'M0 0L2 3L4 0M2 3V6'],
  Z: [3.6, 'M0 0H3.6L0 6H3.6'],
  2: [3.4, 'M.1 1.3A1.6 1.4 0 1 1 3 2.6L0 6H3.4'],
  4: [3.6, 'M2.7 6V0L0 4H3.6'],
  7: [3.2, 'M0 0H3.2L1 6'],
  ' ': [2, ''],
};
const glow = (c, d, col, w) => {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = col;
  c.globalAlpha = 0.1;
  c.lineWidth = w * 5;
  c.stroke(p);
  c.globalAlpha = 0.18;
  c.lineWidth = w * 3;
  c.stroke(p);
  c.globalAlpha = 1;
  c.lineWidth = w;
  c.stroke(p);
  c.strokeStyle = '#fff';
  c.globalAlpha = 0.62;
  c.lineWidth = w * 0.36;
  c.stroke(p);
  c.globalAlpha = 1;
};
const tubeText = (c, s, x, y, h, col, w = 5, gap = 1.35) => {
  const k = h / 6;
  let W = -gap;
  for (const q of s) W += TUBE[q][0] + gap;
  let X = x - (W * k) / 2;
  for (const q of s) {
    const [gw, d] = TUBE[q];
    if (d) {
      const p = new Path2D();
      p.addPath(new Path2D(d), new DOMMatrix([k, 0, 0, k, X, y - h / 2]));
      glow(c, p, col, w);
    }
    X += (gw + gap) * k;
  }
};
const neonCell = (id, w, h, draw) =>
  cell('neon:' + id, w, h, c => {
    bg(c, w, h, '#0b0912');
    c.strokeStyle = '#1d1926';
    c.lineWidth = 3;
    for (const x of [w * 0.2, w * 0.8]) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, h);
      c.stroke();
    }
    draw(c, w, h);
  });
const PK = '#ff3f8e',
  CY = '#38d6ff',
  OR = '#ff8a24',
  GN = '#2bffa4',
  VI = '#a86bff',
  YL = '#ffc53a',
  RD = '#ff3a2e';
neonCell('kasi', 288, 128, (c, w, h) => {
  tubeText(c, 'KASI', 98, 56, 54, GN, 6);
  tubeText(c, 'FM', 232, 56, 40, PK, 5);
  for (const r of [1, 2]) glow(c, `M${20 - r * 2} ${100} q90 ${10 + r * 6} 190 0`, r & 1 ? PK : VI, 3.4);
});
neonCell('wazi', 288, 96, (c, w, h) => {
  tubeText(c, 'WAZI', 104, 46, 48, CY, 5.4);
  tubeText(c, '24', 232, 46, 48, PK, 5.4);
  glow(c, 'M14 84H274', YL, 3.4);
});
neonCell('hoteli', 96, 352, (c, w, h) => {
  [...'HOTELI'].forEach((q, i) => tubeText(c, q, 48, 74 + i * 50, 34, OR, 5));
  const p = Array.from({ length: 11 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      r = i & 1 ? 8 : 20;
    return `${i ? 'L' : 'M'}${48 + Math.cos(a) * r} ${28 + Math.sin(a) * r}`;
  }).join('');
  glow(c, p, YL, 4);
});
neonCell('kahawa', 160, 160, c => {
  glow(c, 'M36 74H112Q110 126 74 128Q38 126 36 74ZM110 84a16 15 0 0 1 -6 28', OR, 5);
  glow(c, 'M28 142H120', PK, 4);
  for (const x of [58, 76, 94]) glow(c, `M${x} 60q-9 -11 0 -21q9 -10 0 -21`, CY, 3.6);
});
neonCell('muziki', 320, 96, c => {
  tubeText(c, 'MUZIKI', 186, 48, 48, VI, 5.4);
  glow(c, 'M34 70a10 8 0 1 0 .1 0M44 64V24L70 18V58M60 66a10 8 0 1 0 .1 0', PK, 4.4);
});
neonCell('palm', 160, 208, c => {
  glow(c, 'M78 190Q68 130 88 82', OR, 5);
  for (const d of ['M88 82Q60 52 26 66', 'M88 82Q70 38 40 32', 'M88 82Q92 40 108 22', 'M88 82Q112 46 142 48', 'M88 82Q124 72 140 96'])
    glow(c, d, GN, 5);
  glow(c, 'M112 170a28 28 0 1 1 .1 0', PK, 4);
});
neonCell('samaki', 256, 112, c => {
  glow(c, 'M24 56C60 12 140 14 176 52L224 20L216 92L176 60C140 100 60 98 24 56Z', CY, 5.4);
  glow(c, 'M62 46a4 4 0 1 0 .1 0M92 32Q108 56 92 82M122 30Q136 56 122 84', OR, 4);
});
neonCell('nyota', 128, 128, c => {
  const s = r =>
    Array.from({ length: 11 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5,
        q = i & 1 ? r * 0.45 : r;
      return `${i ? 'L' : 'M'}${64 + Math.cos(a) * q} ${68 + Math.sin(a) * q}`;
    }).join('');
  glow(c, s(52), YL, 5);
  glow(c, s(30), PK, 4);
});
neonCell('disko', 256, 96, c => {
  tubeText(c, 'DISKO', 128, 46, 50, PK, 5.6);
  glow(c, 'M20 84H60M76 84H116M132 84H172M188 84H236', CY, 4);
});
neonCell('chapo', 256, 112, c => {
  tubeText(c, 'CHAPO', 128, 70, 48, OR, 5.6);
  for (const x of [92, 128, 164]) glow(c, `M${x} 38q-7 -7 0 -14q7 -7 0 -14`, YL, 3.4);
});
neonCell('mshale', 256, 80, c => {
  for (let i = 0; i < 4; i++) glow(c, `M${24 + i * 54} 14L${54 + i * 54} 40L${24 + i * 54} 66`, [PK, OR, YL, GN][i], 6);
});
neonCell('karibu', 320, 96, c => {
  tubeText(c, 'KARIBU', 160, 44, 48, RD, 5.6);
  glow(c, 'M24 82Q160 98 296 82', YL, 4);
});
neonCell('ndege', 224, 224, c => {
  at(c, 112, 112, 1.7, k => {
    glow(
      k,
      'M4 -8C-2 -30 -20 -48 -50 -56C-44 -49 -41 -44 -39 -40C-46 -41 -52 -40 -58 -38C-48 -32 -42 -27 -36 -21C-42 -21 -47 -19 -52 -16C-38 -8 -24 -2 -12 14',
      YL,
      2.6,
    );
    glow(k, 'M10 -12C14 -34 32 -44 52 -46C46 -40 44 -37 42 -33C46 -33 50 -32 53 -30C44 -24 38 -20 34 -14', OR, 2.6);
    glow(k, 'M-12 16C-12 2 0 -12 12 -14C15 -24 30 -26 34 -15C40 -13 48 -9 57 3C48 -3 42 -5 35 -5C32 2 30 10 22 16C12 24 -4 26 -12 16Z', RD, 2.6);
    glow(k, 'M-10 20C-26 30 -40 36 -52 54M-4 24C-14 36 -20 46 -31 60', PK, 2.4);
  });
});
neonCell('basi', 224, 96, c => {
  tubeText(c, 'BASI', 112, 48, 52, GN, 5.6);
});

// ----- billboards
const bill = (id, draw) => cell('bill:' + id, 512, 256, c => draw(c, 512, 256));
bill('rally', (c, w, h) => {
  bg(c, w, h, grad(c, 0, 0, 0, h, '#ff8a3d', '#ffc45a', '#ffe9b0'));
  rays(c, 330, 176, 0, 520, 28, '#fff4', 0.5, 0.06);
  circ(c, 330, 150, 62, '#fff3cf');
  poly(
    c,
    [
      [186, 200],
      [262, 112],
      [304, 138],
      [352, 62],
      [420, 128],
      [470, 108],
      [520, 160],
      [520, 200],
    ],
    '#7a3b5e',
  );
  poly(
    c,
    [
      [352, 62],
      [326, 97],
      [342, 92],
      [352, 104],
      [364, 90],
      [383, 92],
    ],
    chalk,
  );
  poly(
    c,
    [
      [-8, 200],
      [520, 186],
      [520, 264],
      [-8, 264],
    ],
    teal,
  );
  P(c, 'M-8 214 q32 -14 64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 V264 H-8 Z', '#0b6f86');
  T(c, 'RIFT RALLY', 158, 66, 286, 76, { fill: red, line: [4, chalk], block: [5, 6, ink] });
  T(c, 'BAHARI HADI', 92, 122, 150, 23, { font: SEMI, fill: ink, track: 3 });
  T(c, 'THELUJI', 70, 150, 100, 23, { font: SEMI, fill: ink, track: 3 });
  at(c, 392, 196, 1.5, ART.car);
  T(c, 'SEA TO SNOW', 140, 236, 230, 20, { font: SEMI, fill: chalk, track: 8 });
});
bill('eclipse', (c, w, h) => {
  bg(c, w, h, '#050509');
  const g = c.createRadialGradient(368, 120, 60, 368, 120, 200);
  g.addColorStop(0, '#27324a');
  g.addColorStop(1, '#05050900');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  circ(c, 368, 122, 82, '#e9f0ff');
  circ(c, 376, 118, 82, '#050509');
  T(c, 'ECLIPSE', 138, 84, 216, 40, { font: SEMI, fill: '#f2f5ff', track: 18 });
  T(c, 'Hakuna dereva. Hakuna kosa.', 138, 138, 216, 17, { font: SEMI, fill: '#9fb0d0' });
  T(c, 'No driver. No mistake.', 128, 168, 196, 14, { font: SEMI, fill: '#5f6c88' });
});
bill('kasi', (c, w, h) => {
  bg(c, w, h, grad(c, 0, 0, w, h, '#ff2f7e', '#7a1fd0', '#2a1470'));
  for (let i = 1; i < 12; i++) ring(c, 120, 140, 40 + i * 26, 9, i & 1 ? '#ffffff1c' : '#20e3a233');
  circ(c, 118, 98, 60, '#120824');
  circ(c, 118, 134, 50, '#8a4f2c', 58);
  P(c, 'M40 280 Q46 200 118 198 Q192 200 200 280 Z', yolk);
  P(c, 'M62 132 A58 62 0 0 1 174 132', null, neon, 13);
  c.fillStyle = neon;
  c.beginPath();
  c.roundRect(48, 116, 24, 46, 10);
  c.roundRect(164, 116, 24, 46, 10);
  c.fill();
  c.fillStyle = '#120824';
  c.beginPath();
  c.roundRect(80, 112, 34, 20, 8);
  c.roundRect(122, 112, 34, 20, 8);
  c.fill();
  c.fillRect(108, 117, 20, 5);
  P(c, 'M100 164 Q118 180 138 164', null, '#fff', 6);
  T(c, 'KASI FM', 346, 78, 290, 78, { font: DAN, fill: chalk, block: [5, 7, '#1c0a4a'] });
  T(c, 'ACHIENG USIKU WOTE', 346, 150, 280, 28, { font: CON, fill: yolk });
  T(c, 'RALLY LIVE · 24', 346, 200, 200, 24, { font: SEMI, fill: neon, track: 4 });
});
bill('ukwaju', (c, w, h) => {
  bg(c, w, h, '#c2451e');
  rays(c, 400, 128, 0, 600, 26, '#d8602a', 0.5);
  c.save();
  c.translate(400, 132);
  c.rotate(0.12);
  P(c, 'M-34 118 L-34 -20 Q-34 -46 -14 -62 L-14 -104 L14 -104 L14 -62 Q34 -46 34 -20 L34 118 Z', '#5a1c10');
  P(c, 'M-34 0 h68 v66 h-68 Z', yolk);
  T(c, 'UKWAJU', 0, 33, 60, 26, { fill: maroon });
  c.fillStyle = '#ffffff40';
  c.fillRect(-26, -20, 8, 134);
  c.fillStyle = chalk;
  c.fillRect(-16, -112, 32, 14);
  c.restore();
  T(c, 'UKWAJU BARIDI', 170, 84, 300, 66, { fill: '#ffe27a', block: [4, 6, '#5a1c10'] });
  T(c, 'Joto? Pole.', 160, 164, 240, 44, { font: DAN, fill: chalk });
});
bill('jiji', (c, w, h) => {
  bg(c, w, h, grad(c, 0, 0, 0, h, '#2a1470', '#7a5be0', '#ff9a8a'));
  const r = rng(12);
  for (let i = 0; i < 26; i++) {
    const x = i * 21,
      q = r.range(50, 150);
    c.fillStyle = '#1c1048';
    c.fillRect(x, 220 - q, 19, q + 50);
    c.fillStyle = '#ffd98a';
    for (let y = 230 - q; y < 214; y += 9) for (let k = 0; k < 3; k++) if (r.chance(0.45)) c.fillRect(x + 3 + k * 5, y, 3, 4);
  }
  for (let i = 0; i < 46; i++) circ(c, r() * w, r() * h, r.range(2, 6), '#c9a4ff');
  T(c, 'KARIBU JIJI', 256, 78, 400, 86, { fill: chalk, block: [5, 6, '#1c1048'] });
  T(c, 'MTAA HAULALI', 256, 148, 240, 24, { font: SEMI, fill: '#ffe27a', track: 8 });
});
bill('chai', (c, w, h) => {
  bg(c, w, h, '#1f8a5a');
  circ(c, 112, 134, 84, '#ffd06a');
  rays(c, 112, 134, 92, 116, 20, '#ffd06a', 0.5);
  at(c, 112, 142, 1.45, ART.mug);
  T(c, 'CHAI YA BIBI', 366, 86, 258, 66, { fill: chalk, block: [4, 6, '#0c4a30'] });
  T(c, 'Moto kama jua', 366, 162, 236, 38, { font: DAN, fill: '#ffe27a' });
});

// ----- road signs
const roadPanel = (id, w, h, f, draw) =>
  cell('road:' + id, w, h, c => {
    bg(c, w, h, f);
    c.strokeStyle = chalk;
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(6, 6, w - 12, h - 12, 12);
    c.stroke();
    draw(c, w, h);
  });
const arrow = (c, x, y, s, rot = 0) => at(c, x, y, s, k => P(k, 'M0 -44 L30 -8 L12 -8 L12 44 L-12 44 L-12 -8 L-30 -8 Z', chalk), rot);
roadPanel('kati', 384, 160, '#0d6b4a', (c, w) => {
  T(c, 'Jiji Kati', 160, 56, 230, 52, { font: SEMI, stretch: 1.1 });
  T(c, 'City centre', 160, 108, 200, 26, { font: SEMI, fill: '#bfe8d4', stretch: 1.1 });
  arrow(c, 330, 80, 1.05);
});
roadPanel('ziwa', 384, 160, '#0d6b4a', (c, w) => {
  [
    ['Ziwa', '90'],
    ['Moto', '140'],
    ['Kilele', '265'],
  ].forEach(([a, b], i) => {
    T(c, a, 110, 38 + i * 42, 170, 30, { font: SEMI, ax: -1, stretch: 1.1 });
    T(c, b, 306, 38 + i * 42, 90, 30, { font: SEMI, fill: yolk, ax: 1, stretch: 1.1 });
  });
});
roadPanel('rally', 384, 160, '#C2451E', (c, w) => {
  logo(c, 70, 80, 52);
  T(c, 'Rift Rally', 246, 58, 210, 44, { font: SEMI, stretch: 1.1 });
  T(c, 'Njia ya mbio', 246, 108, 190, 26, { font: SEMI, fill: '#ffe2c0', stretch: 1.1 });
});
roadPanel('bahari', 384, 160, '#0c5a9c', (c, w) => {
  T(c, 'Pwani', 220, 54, 220, 46, { font: SEMI, stretch: 1.1 });
  T(c, 'Kilele 4,985 m', 220, 108, 240, 28, { font: SEMI, fill: '#cfe6ff', stretch: 1.1 });
  arrow(c, 54, 80, 1, -0.7);
});
cell('road:led', 384, 96, (c, w, h) => led(c, w, h, ['BARABARA TELEZI', 'POLE POLE'], '#ffb02e'));
const DOTS = {
  A: '7e1111117e',
  B: '7f49494936',
  C: '3e41414122',
  D: '7f4141221c',
  E: '7f49494941',
  F: '7f09090901',
  G: '3e4149497a',
  H: '7f0808087f',
  I: '00417f4100',
  J: '2040413f01',
  K: '7f08142241',
  L: '7f40404040',
  M: '7f020c027f',
  N: '7f0408107f',
  O: '3e4141413e',
  P: '7f09090906',
  R: '7f09192946',
  S: '4649494931',
  T: '01017f0101',
  U: '3f4040403f',
  V: '1f2040201f',
  W: '3f4038403f',
  Y: '0708700807',
  Z: '6151494543',
  0: '3e5149453e',
  1: '00427f4000',
  2: '4261514946',
  4: '1814127f10',
  7: '0171090503',
  9: '064949291e',
};
/** Dot-matrix sign: rows of text in a 5x7 dot font, as big as fits. */
function led(c, w, h, rows, col, back = '#07060a') {
  bg(c, w, h, back);
  const n = Math.max(...rows.map(s => s.length)),
    p = Math.min(w / (n * 6 + 2), h / (rows.length * 9 + 1)),
    W = Math.floor(w / p),
    H = Math.floor(h / p),
    ox = (w - W * p) / 2,
    oy = (h - H * p) / 2,
    on = new Set();
  rows.forEach((s, j) => {
    const x0 = Math.floor((W - s.length * 6 + 1) / 2),
      y0 = Math.floor((H - rows.length * 9 + 2) / 2) + j * 9;
    [...s].forEach((q, i) => {
      const d = DOTS[q];
      if (d)
        for (let k = 0; k < 5; k++) {
          const v = parseInt(d.substr(k * 2, 2), 16);
          for (let b = 0; b < 7; b++) if ((v >> b) & 1) on.add((y0 + b) * W + x0 + i * 6 + k);
        }
    });
  });
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const l = on.has(j * W + i);
      c.fillStyle = l ? col : '#1c1613';
      c.beginPath();
      c.arc(ox + (i + 0.5) * p, oy + (j + 0.5) * p, p * (l ? 0.47 : 0.24), 0, 7);
      c.fill();
    }
}
const warn = (id, sw, draw) =>
  cell('warn:' + id, 160, 192, (c, w, h) => {
    bg(c, w, h, yolk);
    frame(c, w, h, 5, 6, ink);
    c.save();
    c.beginPath();
    c.rect(8, 8, 144, 124);
    c.clip();
    draw(c, w, h);
    c.restore();
    c.fillStyle = ink;
    c.fillRect(8, 134, 144, 50);
    T(c, sw, 80, 159, 128, 30, { fill: yolk, stretch: 1.5 });
    aged(c, w, h, id, 0.8);
  });
warn('mvuke', 'MVUKE', c => {
  for (const x of [44, 80, 116]) P(c, `M${x} 124 q-18 -20 0 -40 q18 -20 0 -40 q-10 -12 -2 -22`, null, ink, 11);
});
warn('hatari', 'HATARI', c => {
  poly(
    c,
    [
      [80, 20],
      [144, 126],
      [16, 126],
    ],
    ink,
  );
  poly(
    c,
    [
      [80, 42],
      [126, 118],
      [34, 118],
    ],
    yolk,
  );
  c.fillStyle = ink;
  c.fillRect(73, 62, 14, 32);
  circ(c, 80, 106, 8, ink);
});
warn('radi', 'RADI', c => at(c, 80, 72, 1.15, k => P(k, 'M12 -48 L-26 8 L-4 8 L-14 48 L28 -12 L4 -12 Z', ink)));
warn('tembo', 'TEMBO', c =>
  at(c, 80, 74, 1.14, k =>
    P(
      k,
      'M-46 42 V-6 C-46 -34 -20 -40 2 -36 C14 -44 34 -42 42 -26 C50 -16 50 0 48 12 C47 24 52 30 58 26 C56 38 42 38 38 26 C36 16 36 8 32 2 L30 4 V42 H14 V16 C4 20 -10 20 -20 16 V42 Z',
      ink,
    ),
  ),
);
warn('mawe', 'MAWE', c => {
  poly(
    c,
    [
      [8, 132],
      [8, 22],
      [60, 40],
      [84, 132],
    ],
    ink,
  );
  for (const [x, y, r] of [
    [92, 40, 11],
    [112, 72, 14],
    [94, 98, 9],
    [130, 112, 12],
  ])
    poly(
      c,
      Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * 1.05 + r) * r * (i & 1 ? 1 : 0.8), y + Math.sin(i * 1.05 + r) * r]),
      ink,
    );
});
warn('kona', 'KONA', c => P(c, 'M44 126 V96 Q44 70 80 70 Q112 70 112 44 M112 20 L136 52 L88 52 Z', null, ink, 15));
warn('barafu', 'BARAFU', c => {
  for (let i = 0; i < 6; i++)
    at(
      c,
      80,
      72,
      1,
      k => {
        line(
          k,
          [
            [0, 0],
            [0, -48],
          ],
          7,
          ink,
        );
        line(
          k,
          [
            [-14, -40],
            [0, -26],
            [14, -40],
          ],
          6,
          ink,
        );
      },
      (i * TAU) / 6,
    );
});
for (const n of [50, 100, 150, 200])
  cell('dist:' + n, 96, 128, (c, w, h) => {
    bg(c, w, h, chalk);
    c.fillStyle = red;
    c.fillRect(-8, -8, w + 16, 34);
    c.fillRect(-8, 104, w + 16, 40);
    T(c, String(n), 48, 65, 80, 60, { fill: ink, stretch: 1.6 });
    aged(c, w, h, 'd' + n, 0.5);
  });
cell('sign:kamera', 192, 128, (c, w, h) => {
  bg(c, w, h, chalk);
  at(c, 48, 62, 0.7, ART.camera);
  T(c, 'TABASAMU', 132, 46, 104, 30, { fill: red, stretch: 1.8 });
  T(c, 'KAMERA MBELE', 132, 84, 104, 16, { font: SEMI, fill: ink, stretch: 1.4 });
  frame(c, w, h, 5, 4, red);
});
cell('sign:hifadhi', 320, 128, (c, w, h) => {
  bg(c, w, h, '#4a3018');
  frame(c, w, h, 8, 3, cream);
  T(c, 'HIFADHI YA NYIKA', 160, 44, 268, 38, { fill: cream });
  T(c, 'WANYAMA WANA HAKI YA NJIA', 160, 92, 268, 18, { font: SEMI, fill: yolk });
});
cell('sign:uwanja', 320, 96, (c, w, h) => {
  bg(c, w, h, chalk);
  T(c, 'UWANJA WA NDEGE', 160, 36, 280, 34, { fill: murram });
  T(c, 'ALT 560 m · 780 m x 14', 160, 74, 250, 18, { font: SEMI, fill: ink });
});
cell('sign:kilele', 320, 160, (c, w, h) => {
  bg(c, w, h, '#6b4a2c');
  for (let y = 0; y < h; y += 32) {
    c.fillStyle = y % 64 ? '#74512f' : '#644327';
    c.fillRect(-8, y, w + 16, 30);
  }
  T(c, 'KILELE', 160, 48, 250, 54, { fill: '#ffe27a' });
  T(c, '4,985 m', 160, 116, 210, 44, { fill: chalk });
});
cell('sign:mlima', 256, 96, (c, w, h) => {
  bg(c, w, h, '#12305E');
  T(c, 'KIBANDA CHA MLIMA', 128, 36, 220, 26, { fill: chalk });
  T(c, '4,200 m', 128, 72, 130, 22, { font: SEMI, fill: '#cfeaf5' });
});

// ----- flags, banners, the rally's own marks
cell('emblem', 160, 160, (c, w, h) => {
  bg(c, w, h, yolk);
  logo(c, 80, 80, 78);
});
cell('flag:rally', 192, 128, (c, w, h) => {
  bg(c, w, h, red);
  c.fillStyle = yolk;
  c.fillRect(-8, 84, w + 16, 60);
  c.fillStyle = chalk;
  c.fillRect(-8, 80, w + 16, 8);
  logo(c, 96, 60, 46);
});
cell('flag:teal', 192, 128, (c, w, h) => {
  bg(c, w, h, teal);
  poly(
    c,
    [
      [-8, -8],
      [80, 64],
      [-8, 136],
    ],
    ink,
  );
  T(c, 'RIFT', 132, 44, 96, 34, { fill: chalk });
  T(c, 'RALLY', 132, 88, 96, 34, { fill: yolk });
});
cell('banner:finish', 1024, 96, (c, w, h) => {
  bg(c, w, h, red);
  for (let i = -1; i < 9; i++)
    for (let j = -1; j < 5; j++)
      for (const x of [0, w - 160]) {
        c.fillStyle = (i + j) & 1 ? chalk : '#15131f';
        c.fillRect(x + i * 20, j * 20, 20.5, 20.5);
      }
  T(c, 'MWISHO', 400, 48, 330, 66, { fill: chalk, block: [4, 5, maroon] });
  T(c, 'FINISH', 700, 48, 230, 46, { fill: yolk, block: [3, 4, maroon] });
});
cell('banner:check', 1024, 96, (c, w, h) => {
  bg(c, w, h, teal);
  for (let x = 0; x < w; x += 32) {
    poly(
      c,
      [
        [x, -8],
        [x + 32, -8],
        [x + 16, 12],
      ],
      yolk,
    );
    poly(
      c,
      [
        [x, 104],
        [x + 32, 104],
        [x + 16, 84],
      ],
      yolk,
    );
  }
  T(c, 'KITUO', 372, 48, 250, 58, { fill: chalk, block: [4, 5, '#0b4f6c'] });
  T(c, 'CHECKPOINT', 684, 48, 300, 40, { fill: '#ffe27a', block: [3, 4, '#0b4f6c'] });
});
const NAME = { v: 'LIAM' };
const sheet = (id, draw) =>
  cell('fan:' + id, 384, 104, (c, w, h) => {
    bg(c, w, h, '#f4efe2');
    c.save();
    c.globalAlpha = 0.07;
    for (let i = 0; i < 6; i++) {
      c.fillStyle = '#3a2c20';
      c.fillRect(i * 66 + 20, -8, 3, h + 16);
    }
    c.restore();
    draw(c, w, h);
    aged(c, w, h, id, 0.4);
  });
sheet('twende', (c, w, h) => {
  T(c, 'TWENDE ' + NAME.v, w / 2, 52, 350, 74, { fill: red, block: [3, 3, yolk], rot: -0.015, stretch: 1.9 });
});
sheet('name', (c, w, h) => {
  c.fillStyle = yolk;
  c.fillRect(-8, -8, w + 16, h + 16);
  star(c, 42, 54, 34, red);
  star(c, w - 42, 54, 34, red);
  T(c, NAME.v, w / 2, 54, 236, 76, { fill: ink, block: [3, 4, chalk], stretch: 1.9 });
});
sheet('haraka', (c, w, h) => {
  const s = 'HARAKA',
    k = [red, teal, orange, jaca, leaf, coral];
  [...s].forEach((q, i) => T(c, q, 48 + i * 58, 52 + (i & 1 ? 4 : -4), 50, 68, { fill: k[i], rot: ((i % 3) - 1) * 0.07 }));
});
sheet('mbio', (c, w, h) => {
  c.fillStyle = '#12305E';
  c.fillRect(-8, -8, w + 16, h + 16);
  T(c, 'MBIO MBIO', 240, 52, 262, 62, { fill: chalk, rot: 0.02 });
  at(c, 52, 54, 0.84, ART.car);
});

// ----- kangas: border (pindo), field (mji), saying (jina)
const KANGAS = [
  ['haraka', red, chalk, ink, 'tri', 'cashew', 'sun', 'HARAKA HARAKA HAINA BARAKA'],
  ['bahari', teal, chalk, sea, 'wave', 'fish', 'dhow', 'PENYE NIA PANA NJIA'],
  ['jua', yolk, red, ink, 'tri', 'dots', 'sun', 'MVUMILIVU HULA MBIVU'],
  ['mango', '#1f8a5a', yolk, chalk, 'leaf', 'mango', 'mango', 'AKIBA HAIOZI'],
  ['nyota', '#2b2a78', yolk, coral, 'dot', 'star', 'star', 'PENYE WENGI PANA MENGI'],
  ['coral', coral, chalk, maroon, 'wave', 'dots', 'flower', 'HABA NA HABA HUJAZA KIBABA'],
  ['kaniki', chalk, ink, red, 'tri', 'leaf', 'flower', 'DAWA YA MOTO NI MOTO'],
  ['pink', pink, maroon, chalk, 'dot', 'cashew', 'flower', 'MAPENZI NI KIKOHOZI'],
  ['machungwa', orange, ink, chalk, 'leaf', 'star', 'sun', 'HAKUNA MAREFU YASIYO NA NCHA'],
  ['zambarau', jaca, chalk, yolk, 'tri', 'dots', 'star', 'MWENYE NGUVU MPISHE'],
];
export const KANGA_IDS = KANGAS.map(k => k[0]);
export const KANGA_COLORS = Object.fromEntries(KANGAS.map(k => [k[0], [k[1], k[2], k[3]]]));
const MOTIF = {
  cashew: (c, f) => P(c, 'M-2 -11 C10 -13 14 0 7 8 C1 14 -10 12 -10 4 C-10 0 -6 -1 -3 1 C0 3 4 1 3 -4 C2 -8 -2 -8 -2 -11 Z', f),
  dots: (c, f) => {
    circ(c, 0, 0, 5.5, f);
    for (let i = 0; i < 6; i++) circ(c, Math.cos(i * 1.047) * 10, Math.sin(i * 1.047) * 10, 1.9, f);
  },
  fish: (c, f) => P(c, 'M-11 0 C-4 -8 5 -7 8 0 L13 -6 L13 6 L8 0 C5 7 -4 8 -11 0 Z', f),
  star: (c, f) => star(c, 0, 0, 11, f, 8, 0.45),
  mango: (c, f) => P(c, 'M-2 -11 C10 -12 14 4 5 11 C-4 16 -13 8 -11 -1 C-10 -7 -6 -11 -2 -11 Z', f),
  leaf: (c, f) => {
    for (let i = 0; i < 4; i++) at(c, 0, 0, 1, k => P(k, 'M0 -2 Q-5 -8 0 -13 Q5 -8 0 -2', f), (i * TAU) / 4 + 0.78);
  },
  sun: (c, f, g) => {
    rays(c, 0, 0, 20, 38, 16, f, 0.5);
    circ(c, 0, 0, 20, f);
    circ(c, 0, 0, 13, g);
    circ(c, 0, 0, 7, f);
  },
  flower: (c, f, g) => {
    for (let i = 0; i < 8; i++) at(c, 0, 0, 1, k => P(k, 'M0 0 Q-13 -20 0 -38 Q13 -20 0 0', f), (i * TAU) / 8);
    circ(c, 0, 0, 11, g);
    circ(c, 0, 0, 5, f);
  },
  dhow: (c, f, g) => {
    P(c, 'M-34 18 Q0 28 36 12 L27 32 Q0 38 -25 32 Z', f);
    P(c, 'M-26 16 Q-14 -22 20 -38 Q24 -8 30 10 Q0 20 -26 16 Z', f);
  },
};
/** Paint a kanga of any size. Used for the atlas and for start-gate banners. */
export function paintKanga(c, w, h, [, a, b, d, border, field, centre, jina], { text, sub, title, k = 1 } = {}) {
  c.fillStyle = a;
  c.fillRect(-8, -8, w + 16, h + 16);
  const B = Math.round(h * 0.15),
    step = h * 0.125;
  c.fillStyle = b;
  c.fillRect(-8, -8, w + 16, B + 8);
  c.fillRect(-8, h - B, w + 16, B + 8);
  c.fillRect(-8, -8, B + 8, h + 16);
  c.fillRect(w - B, -8, B + 8, h + 16);
  const edge = (len, put) => {
    const n = Math.max(1, Math.round(len / (B * 1.05)));
    for (let i = 0; i < n; i++) put(((i + 0.5) * len) / n, len / n);
  };
  const unit = (c2, s) => {
    const q = B * 0.8;
    if (border === 'tri') {
      poly(
        c2,
        [
          [-s / 2, q / 2],
          [s / 2, q / 2],
          [0, -q / 2],
        ],
        a,
      );
      poly(
        c2,
        [
          [-s * 0.2, q / 2],
          [s * 0.2, q / 2],
          [0, 0],
        ],
        d,
      );
    } else if (border === 'wave') {
      P(c2, `M${-s / 2} ${q * 0.3} Q${-s / 4} ${-q * 0.7} 0 ${q * 0.1} T${s / 2} ${q * 0.1} L${s / 2} ${q * 0.5} L${-s / 2} ${q * 0.5} Z`, a);
      circ(c2, 0, -q * 0.32, q * 0.12, d);
    } else if (border === 'leaf') {
      P(c2, `M${-s * 0.44} 0 Q0 ${-q * 0.7} ${s * 0.44} 0 Q0 ${q * 0.7} ${-s * 0.44} 0 Z`, a);
      line(
        c2,
        [
          [-s * 0.3, 0],
          [s * 0.3, 0],
        ],
        q * 0.1,
        d,
      );
    } else {
      circ(c2, 0, 0, q * 0.36, a);
      circ(c2, 0, 0, q * 0.16, d);
      circ(c2, s / 2, 0, q * 0.12, d);
    }
  };
  edge(w - 2 * B, (x, s) => {
    at(c, B + x, B * 0.5, 1, k2 => unit(k2, s), Math.PI);
    at(c, B + x, h - B * 0.5, 1, k2 => unit(k2, s));
  });
  edge(h - 2 * B, (y, s) => {
    at(c, B * 0.5, B + y, 1, k2 => unit(k2, s), Math.PI / 2);
    at(c, w - B * 0.5, B + y, 1, k2 => unit(k2, s), -Math.PI / 2);
  });
  for (const [x, y] of [
    [B / 2, B / 2],
    [w - B / 2, B / 2],
    [B / 2, h - B / 2],
    [w - B / 2, h - B / 2],
  ]) {
    c.fillStyle = d;
    c.fillRect(x - B / 2, y - B / 2, B, B);
    star(c, x, y, B * 0.42, b, 8, 0.5);
  }
  c.strokeStyle = d;
  c.lineWidth = h * 0.014;
  c.strokeRect(B, B, w - 2 * B, h - 2 * B);
  c.save();
  c.beginPath();
  c.rect(B + 2, B + 2, w - 2 * B - 4, h - 2 * B - 4);
  c.clip();
  const jh = jina && !title ? h * 0.13 : 0,
    cy = (h - jh) / 2,
    R = h * 0.25,
    cw = title ? 0 : R * 1.25;
  let row = 0;
  for (let y = B + step * 0.7; y < h - B - jh; y += step, row++)
    for (let x = B + step * (row & 1 ? 0.6 : 1.2); x < w - B; x += step * 1.25) {
      if (Math.hypot(x - w / 2, y - cy) < cw || (title && Math.abs(x - w / 2) < title * 0.5 && Math.abs(y - h / 2) < h * 0.34)) continue;
      at(c, x, y, step / 34, k2 => MOTIF[field](k2, (row + Math.round(x / step)) % 3 ? b : d));
    }
  if (!title) {
    circ(c, w / 2, cy, R * 1.08, b);
    ring(c, w / 2, cy, R * 0.98, h * 0.014, d);
    at(c, w / 2, cy, R / 46, k2 =>
      MOTIF[centre].length > 2 ? MOTIF[centre](k2, d === chalk ? a : d, b) : at(k2, 0, 0, 3, q => MOTIF[centre](q, d === chalk ? a : d)),
    );
  }
  c.restore();
  if (jh) {
    c.fillStyle = b;
    c.fillRect(B, h - B - jh, w - 2 * B, jh);
    T(c, jina, w / 2, h - B - jh * 0.5, (w - 2 * B) * 0.92, jh * 0.56, { font: SEMI, fill: d === chalk ? a : d, stretch: 1.6 });
  }
}
for (const k of KANGAS) cell('kanga:' + k[0], 256, 176, (c, w, h) => paintKanga(c, w, h, k));
cell('kikoi', 192, 128, (c, w, h) => {
  bg(c, w, h, chalk);
  let x = -8;
  for (const [q, k] of [
    [20, teal],
    [6, chalk],
    [4, ink],
    [6, chalk],
    [26, orange],
    [6, chalk],
    [4, ink],
  ]) {
    c.fillStyle = k;
    c.fillRect(-8, x, w + 16, q);
    c.fillRect(-8, h - x - q, w + 16, q);
    x += q;
  }
});

// ----- matatus: side, rear and route sign for each livery
const GRAF = [
  {
    id: 'kasi',
    name: 'KASI',
    a: '#3a0f8a',
    b: '#c21fa0',
    halo: '#20e3a2',
    fill: ['#f4ffe9', '#6bffc8', '#0fae7a'],
    ext: '#160638',
    led: ['JIJI KATI'],
    ledc: '#2bffa4',
    rear: 'NIFUATE',
  },
  {
    id: 'simba',
    name: 'SIMBA',
    a: '#ffb21a',
    b: '#e8501c',
    halo: '#fff3cf',
    fill: ['#fff6cf', '#ffd23a', '#ff7a1a'],
    ext: '#5a1408',
    led: ['MTAA 9'],
    ledc: '#ffb02e',
    rear: 'MFALME WA BARABARA',
  },
  {
    id: 'malaika',
    name: 'MALAIKA',
    a: '#0f9fb8',
    b: '#1f4fb8',
    halo: '#ffffff',
    fill: ['#ffffff', '#ffe9f2', '#ff9ac0'],
    ext: '#0c1f5a',
    led: ['MALAIKA'],
    ledc: '#ff5fb0',
    rear: 'NAKUPENDA',
  },
  {
    id: 'tetemesha',
    name: 'TETEMESHA',
    a: '#14121c',
    b: '#3a3446',
    halo: '#ff2f4e',
    fill: ['#ffffff', '#c3cad8', '#6e7690'],
    ext: '#000000',
    led: ['BASS BASS'],
    ledc: '#ff3a3a',
    rear: 'SIKIA HII',
  },
  {
    id: 'bahari',
    name: 'BAHARI',
    a: '#062a5a',
    b: '#0f86b8',
    halo: '#aef4ff',
    fill: ['#f0ffff', '#7fe6ff', '#1f9fd8'],
    ext: '#03132e',
    led: ['PWANI 24'],
    ledc: '#5fd0ff',
    rear: 'POLE POLE NDIO MWENDO',
  },
  {
    id: 'moto',
    name: 'MOTO MOTO',
    a: '#1a0a0c',
    b: '#7a1010',
    halo: '#ff5a1f',
    fill: ['#fff7b0', '#ffc02e', '#ff4a1a'],
    ext: '#2a0204',
    led: ['USIKU WOTE'],
    ledc: '#ff7a2e',
    rear: 'USIGUSE',
  },
];
export const MATATU_IDS = GRAF.map(g => g.id);
/** Piece lettering: tilted overlapping letters, deep shade, halo, chrome-ish fade and a few sparks. */
function piece(c, s, x, y, w, h, g, seed) {
  const r = rng(seed),
    n = s.length,
    adv = w / n,
    L = [...s]
      .map((q, i) => ({
        q,
        x: x - w / 2 + adv * (i + 0.5),
        y: y + r.range(-0.05, 0.05) * h + (i & 1 ? h * 0.03 : -h * 0.03),
        rot: r.range(-0.1, 0.1),
        w: adv * 1.16,
        h: h * r.range(0.92, 1.08),
      }))
      .filter(l => l.q !== ' ');
  const each = o => L.forEach(l => T(c, l.q, l.x, l.y, l.w, l.h, { rot: l.rot, stretch: 2.2, font: g.font || TAC, ...o }));
  each({ fill: '#0000', line: [h * 0.16, g.halo] });
  each({ fill: g.ext, line: [h * 0.09, g.ext], block: [-h * 0.13, h * 0.13, g.ext] });
  each({ fill: g.fill, line: [h * 0.035, g.ext] });
  c.save();
  c.globalCompositeOperation = 'overlay';
  c.fillStyle = '#fff';
  c.globalAlpha = 0.4;
  c.fillRect(x - w / 2, y - h * 0.32, w, h * 0.07);
  c.restore();
  for (let i = 0; i < 4; i++) {
    const l = r.pick(L),
      X = l.x + r.range(-0.3, 0.3) * adv,
      Y = l.y + r.range(-0.45, -0.1) * h;
    star(c, X, Y, h * r.range(0.08, 0.15), '#fff', 4, 0.16);
  }
}
const splat = (c, x, y, r, f, seed) => {
  const q = rng(seed);
  circ(c, x, y, r, f);
  for (let i = 0; i < 12; i++) {
    const a = q() * TAU,
      d = r * q.range(0.9, 1.9);
    circ(c, x + Math.cos(a) * d, y + Math.sin(a) * d, r * q.range(0.06, 0.24), f);
  }
  for (let i = 0; i < 3; i++) {
    const X = x + q.range(-0.6, 0.6) * r,
      l = r * q.range(0.7, 1.6);
    c.fillStyle = f;
    c.fillRect(X, y, r * 0.12, l);
    circ(c, X + r * 0.06, y + l, r * 0.09, f);
  }
};
const halftone = (c, x, y, w, h, f, dir = 1) => {
  for (let j = 0; j < h; j += 9)
    for (let i = 0; i < w; i += 9) {
      const t = dir > 0 ? i / w : 1 - i / w;
      circ(c, x + i + ((j / 9) & 1 ? 4.5 : 0), y + j, 4.4 * (1 - t), f);
    }
};
function matBack(c, w, h, g) {
  bg(c, w, h, grad(c, 0, 0, w, h * 0.6, g.a, g.b));
  const r = rng(hash(g.id));
  if (g.id === 'kasi') {
    for (let i = 0; i < 9; i++)
      poly(
        c,
        [
          [i * 110 - 60, h + 8],
          [i * 110 + 60, -8],
          [i * 110 + 90, -8],
          [i * 110 - 30, h + 8],
        ],
        i & 1 ? '#ff2f9e66' : '#5b1fd066',
      );
    halftone(c, 0, h * 0.5, w * 0.4, h * 0.5, '#20e3a255');
    for (const x of [0.08, 0.93]) at(c, w * x, h * 0.4, h / 150, ART.bolt, 0.2);
  }
  if (g.id === 'simba') {
    rays(c, w * 0.5, h * 1.1, 0, w, 40, '#ffd45a', 0.5);
    halftone(c, w * 0.6, h * 0.55, w * 0.4, h * 0.5, '#c2301caa', -1);
    for (let i = 0; i < 5; i++) {
      const x = r() * w,
        y = h * r.range(0.7, 0.95);
      circ(c, x, y, 7, '#7a1f0a');
      for (const d of [-8, -3, 3, 8]) circ(c, x + d, y - 9 + Math.abs(d) * 0.4, 2.8, '#7a1f0a');
    }
  }
  if (g.id === 'malaika') {
    for (let i = 0; i < 40; i++) star(c, r() * w, r() * h, r.range(2, 7), '#fff', 4, 0.22);
    for (let i = 0; i < 7; i++) {
      const x = r() * w,
        y = h * r.range(0.75, 1.05);
      for (let k = 0; k < 5; k++) circ(c, x + (k - 2) * 17, y - (k % 2) * 9, 17, '#ffffff66');
    }
  }
  if (g.id === 'tetemesha') {
    for (let i = 0; i < 48; i++) {
      const q = r.range(0.15, 0.8) * h * (0.4 + 0.6 * Math.abs(Math.sin(i * 0.4)));
      for (let y = 0; y < q; y += 9) {
        c.fillStyle = y > h * 0.5 ? '#ffd23a' : y > h * 0.3 ? '#ff7a2e' : '#ff2f4e';
        c.globalAlpha = 0.75;
        c.fillRect((i * w) / 48 + 1, h - y - 8, w / 48 - 3, 6);
      }
    }
    c.globalAlpha = 1;
    splat(c, w * 0.3, h * 0.3, 22, '#ff2f4e', 5);
  }
  if (g.id === 'bahari') {
    for (let k = 0; k < 4; k++) {
      const y = h * (0.42 + k * 0.17);
      let d = `M-20 ${h + 20} L-20 ${y}`;
      for (let x = -20; x < w + 60; x += 64) d += ` c18 -30 40 -34 52 -14 c-14 -6 -20 4 -12 14 c10 4 18 4 24 0`;
      P(c, d + ` L${w + 60} ${h + 20} Z`, ['#1478b0', '#0d5a94', '#0a427a', '#062a5a'][k], '#dff8ff', 3);
    }
    at(c, w * 0.9, h * 0.26, 0.8, ART.fish);
  }
  if (g.id === 'moto') {
    for (let i = 0; i < 26; i++) {
      const x = (i * w) / 25,
        q = (h / 100) * r.range(0.8, 1.7);
      at(c, x, h - 30 * q, q, k =>
        P(
          k,
          'M0 46 C-40 40 -34 4 -14 -8 C-10 4 -6 -4 -6 -12 C-4 -30 6 -40 14 -48 C12 -26 38 -10 32 18 C30 38 18 46 0 46 Z',
          i & 1 ? '#c2200e' : '#ff5a1f',
        ),
      );
    }
    for (let i = 0; i < 18; i++) {
      const q = (h / 100) * r.range(0.5, 0.9);
      at(c, (i * w) / 17, h - 28 * q, q, k =>
        P(k, 'M0 46 C-40 40 -34 4 -14 -8 C-10 4 -6 -4 -6 -12 C-4 -30 6 -40 14 -48 C12 -26 38 -10 32 18 C30 38 18 46 0 46 Z', '#ffc02e'),
      );
    }
  }
}
function lion(c) {
  for (let i = 0; i < 18; i++) at(c, 0, 4, 1, k => P(k, 'M-9 -30 Q-12 -56 0 -66 Q12 -56 9 -30 Z', i & 1 ? '#8a2a0c' : '#c2501a'), (i * TAU) / 18);
  circ(c, -24, -26, 10, '#e8902a');
  circ(c, 24, -26, 10, '#e8902a');
  P(c, 'M-31 -14 C-30 -36 30 -36 31 -14 C32 10 22 34 0 38 C-22 34 -32 10 -31 -14 Z', '#ffc04a');
  P(c, 'M-9 -26 L9 -26 L13 10 L-13 10 Z', '#ffd887');
  P(c, 'M-25 -10 Q-15 -18 -8 -7 Q-16 -3 -25 -10 Z M25 -10 Q15 -18 8 -7 Q16 -3 25 -10 Z', '#fff');
  circ(c, -14, -9, 3.6, '#1a0a04');
  circ(c, 14, -9, 3.6, '#1a0a04');
  circ(c, 0, 20, 17, '#fff0cc', 13);
  P(c, 'M-9 7 H9 L0 17 Z', '#3a1208');
  P(c, 'M0 17 V24 M-11 24 Q-5 31 0 24 Q5 31 11 24', null, '#3a1208', 3);
  P(c, 'M-26 -20 L-7 -14 M26 -20 L7 -14', null, '#5a1c08', 5);
}
function wings(c, f = '#fff') {
  for (const s of [-1, 1])
    at(c, 0, 0, 1, k => {
      k.scale(s, 1);
      for (let i = 0; i < 6; i++)
        P(
          k,
          `M10 ${-4 + i * 7} Q${64 - i * 6} ${-46 + i * 12} ${104 - i * 13} ${-24 + i * 15} Q${60 - i * 6} ${-4 + i * 10} 10 ${4 + i * 7} Z`,
          f,
          '#1f4fb8',
          1.6,
        );
    });
}
for (const [i, g] of GRAF.entries()) {
  cell('mat:' + g.id, 768, 256, (c, w, h) => {
    matBack(c, w, h, g);
    if (g.id === 'malaika') {
      c.save();
      c.translate(w * 0.5, h * 0.5);
      c.scale(3.5, 2.5);
      wings(c);
      c.restore();
    }
    if (g.id === 'simba') at(c, 92, 128, 1.55, lion);
    if (g.id === 'tetemesha') for (const x of [70, 700]) at(c, x, 150, 1.3, ART.speaker);
    piece(
      c,
      g.name,
      g.id === 'simba' ? w * 0.57 : w * 0.5,
      h * 0.6,
      w * (g.id === 'malaika' ? 0.54 : g.name.length > 6 ? 0.74 : 0.62),
      h * 0.5,
      g,
      i + 3,
    );
    T(c, 'ABIRIA 33', 96, h - 14, 90, 10, { font: SEMI, fill: '#ffffffb0' });
    c.globalAlpha = 0.5;
    aged(c, w, h, g.id, 0.5);
  });
  cell('matrear:' + g.id, 256, 288, (c, w, h) => {
    matBack(c, w, h, g);
    c.fillStyle = '#0a0a12';
    c.beginPath();
    c.roundRect(22, 34, 212, 104, 14);
    c.fill();
    c.fillStyle = grad(c, 22, 34, 234, 138, '#2a3350', '#0c0f1c', '#1c2238');
    c.beginPath();
    c.roundRect(28, 40, 200, 92, 10);
    c.fill();
    const top = {
      kasi: k => ART.bolt(k),
      simba: lion,
      malaika: k =>
        at(k, 0, 0, 0.8, q => {
          wings(q);
          P(q, 'M0 26 C-30 4 -20 -20 0 -6 C20 -20 30 4 0 26 Z', '#ff4f8e');
        }),
      tetemesha: ART.speaker,
      bahari: ART.fish,
      moto: ART.flame,
    }[g.id];
    if (g.id === 'tetemesha') {
      at(c, 80, 86, 0.92, top);
      at(c, 176, 86, 0.92, top);
    } else at(c, 128, 88, 1.12, top);
    T(c, g.rear, 128, 172, 214, g.rear.length > 14 ? 30 : 44, { font: DAN, fill: g.fill, line: [4, g.ext], line2: [7, g.halo], stretch: 1.7 });
    c.fillStyle = '#d8b23a';
    c.beginPath();
    c.roundRect(78, 222, 100, 28, 4);
    c.fill();
    T(c, ['LIAM 01', 'MTAA 9', 'KBR 77', 'BASS 3', 'PWA 12', 'JIJI 44'][i], 128, 236, 84, 17, { font: SEMI, fill: '#17130a' });
  });
  cell('led:' + g.id, 256, 40, (c, w, h) => led(c, w, h, g.led, g.ledc));
}
for (const [k, s] of [
  ['teksi', ' TEKSI '],
  ['basi', 'UWANJA 40'],
  ['shule', 'SHULE YA NYIKA'],
])
  cell('led:' + k, 256, 40, (c, w, h) =>
    k === 'shule'
      ? (bg(c, w, h, yolk), T(c, s, 128, 20, 230, 22, { font: SEMI, fill: ink }))
      : led(c, w, h, [s], k === 'teksi' ? '#ffd23a' : '#ffb02e'),
  );
cell('truck:kasuku', 512, 192, (c, w, h) => {
  bg(c, w, h, '#1f8a5a');
  poly(
    c,
    [
      [-8, 200],
      [-8, 120],
      [520, 60],
      [520, 200],
    ],
    yolk,
  );
  poly(
    c,
    [
      [-8, 200],
      [-8, 150],
      [520, 96],
      [520, 200],
    ],
    red,
  );
  T(c, 'MZIGO MWEPESI', 256, 58, 420, 56, { fill: chalk, block: [4, 5, '#0c4a30'] });
  T(c, 'TUNAFIKA TU', 330, 156, 260, 28, { font: SEMI, fill: chalk, track: 5 });
});
cell('truck:maji', 512, 192, (c, w, h) => {
  bg(c, w, h, '#0f7f9c');
  P(c, 'M-8 128 q32 -26 64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 V210 H-8 Z', '#8fe0ee');
  T(c, 'MAJI SAFI', 256, 70, 360, 78, { fill: chalk, block: [4, 6, '#07384a'] });
});
cell('truck:ndizi', 512, 192, (c, w, h) => {
  bg(c, w, h, cream);
  for (let i = 0; i < 5; i++) at(c, 60 + i * 98, 130, 0.9, ART.banana, ((i % 3) - 1) * 0.3);
  T(c, 'NDIZI NA NDUGU', 256, 50, 430, 56, { font: DAN, fill: leaf, block: [3, 4, yolk] });
});
cell('tuk', 192, 96, (c, w, h) => {
  bg(c, w, h, yolk);
  for (let x = 0; x < w; x += 24)
    poly(
      c,
      [
        [x, 104],
        [x + 24, 104],
        [x + 12, 78],
      ],
      red,
    );
  T(c, 'POLE POLE', 96, 38, 160, 38, { font: DAN, fill: ink });
});
// ----- transport names
cell('train:name', 384, 64, (c, w, h) => {
  bg(c, w, h, '#0b5a5e');
  T(c, 'ALFAJIRI', 216, 33, 300, 40, { fill: '#fff3dc', track: 14 });
  logo(c, 34, 32, 27);
});
for (const [i, s] of ['NURU YA BAHARI', 'UPEPO', 'MASHALLAH', 'BINTI WA MAWIMBI', 'TUTAFIKA', 'SUBIRA'].entries())
  cell('dhow:' + i, 192, 40, (c, w, h) => {
    bg(c, w, h, ['#0b6f76', '#1f4f8a', '#7a1f2b', '#2f6a3c', '#c2451e', '#17153B'][i]);
    T(c, s, 96, 20, 172, 24, { fill: ['#ffe27a', chalk, '#ffd06a', chalk, chalk, yolk][i], stretch: 1.5 });
  });
// ----- the workshop
cell('ws:board', 512, 320, (c, w, h) => {
  bg(c, w, h, '#2f7f86');
  c.globalAlpha = 0.5;
  aged(c, w, h, 'wsb', 2);
  c.globalAlpha = 1;
  const sh = '#1c545b';
  const o = (x, y, s, d, rot = 0) => at(c, x, y, s, k => P(k, d, sh), rot);
  for (let i = 0; i < 7; i++) o(44 + i * 40, 66 + i * 3, 0.9 - i * 0.06, 'M-9 -50 A14 14 0 1 1 9 -50 L7 38 A13 13 0 1 1 -7 38 Z');
  o(372, 70, 1, 'M-34 -46 H34 V-26 H8 V50 H-8 V-26 H-34 Z');
  o(456, 74, 1, 'M-18 -50 H18 V-20 L6 -8 V52 H-6 V-8 L-18 -20 Z');
  for (let i = 0; i < 5; i++) o(60 + i * 36, 214, 0.9, 'M-4 -44 H4 V8 H9 V48 H-9 V8 H-4 Z');
  o(290, 214, 1.1, 'M-40 -30 Q0 -52 40 -30 L40 -14 Q0 -34 -40 -14 Z');
  o(372, 220, 1, 'M-20 -46 L0 -10 L20 -46 L28 -40 L8 2 L22 46 L8 46 L0 10 L-8 46 L-22 46 L-8 2 L-28 -40 Z');
  o(456, 216, 1, 'M-26 -40 h52 v80 h-52 Z');
  T(c, 'KILA KITU MAHALI PAKE', 256, 294, 420, 22, { font: SEMI, fill: '#ffe9b8', track: 4 });
});
cell('ws:poster', 192, 272, (c, w, h) => {
  bg(c, w, h, '#f2d79a');
  circ(c, 96, 120, 70, '#e8641c');
  poly(
    c,
    [
      [-8, 200],
      [60, 110],
      [92, 150],
      [130, 92],
      [200, 200],
    ],
    '#6b2a3a',
  );
  at(c, 100, 190, 1.35, ART.car);
  c.fillStyle = '#17153B';
  c.fillRect(-8, 214, w + 16, 70);
  T(c, 'RIFT RALLY', 96, 36, 168, 40, { fill: maroon });
  T(c, '1977', 96, 240, 130, 40, { fill: '#f2d79a' });
  c.globalAlpha = 1;
  aged(c, w, h, 'poster', 1.6);
});
cell('ws:photo', 160, 112, (c, w, h) => {
  bg(c, w, h, '#d9c39a');
  c.fillStyle = '#b09468';
  c.fillRect(-8, 70, w + 16, 60);
  at(c, 96, 74, 0.9, k => {
    k.filter = 'none';
    P(k, 'M-50 8 C-46 -4 -30 -6 -20 -8 C-12 -18 0 -22 14 -21 C26 -20 34 -10 40 -7 C50 -5 52 0 51 10 L50 16 L-49 16 Z', '#5a4630');
    circ(k, -29, 15, 10, '#2e2216');
    circ(k, 31, 15, 10, '#2e2216');
  });
  circ(c, 34, 44, 9, '#5a4028');
  P(c, 'M20 96 Q20 56 34 56 Q48 56 48 96 Z', '#efe0bd');
  P(c, 'M24 40 Q34 26 45 42 L46 52 L42 42 Q34 38 26 44 Z', '#7a4a30');
  line(
    c,
    [
      [46, 62],
      [58, 42],
    ],
    5,
    '#5a4028',
  );
  poly(
    c,
    [
      [52, 26],
      [66, 26],
      [62, 40],
      [56, 40],
    ],
    '#8a6a34',
  );
  frame(c, w, h, 4, 8, '#f7eed8');
});
cell('ws:calendar', 128, 176, (c, w, h) => {
  bg(c, w, h, chalk);
  c.fillStyle = teal;
  c.fillRect(-8, -8, w + 16, 84);
  at(c, 64, 40, 0.74, ART.dhow);
  T(c, 'DESEMBA', 64, 92, 96, 16, { fill: red });
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 7; i++) {
      c.fillStyle = i === 6 ? red : ink;
      c.fillRect(13 + i * 15.4, 108 + j * 12.5, 8, 6);
    }
  ring(c, 63.5, 136, 9, 2.5, red);
});
cell('ws:radio', 256, 128, (c, w, h) => {
  bg(c, w, h, '#8a2f22');
  c.fillStyle = '#e8d6ae';
  c.fillRect(14, 14, 228, 58);
  c.fillStyle = '#5a4a34';
  for (let i = 0; i < 26; i++) c.fillRect(22 + i * 8.2, 18, 3.4, 50);
  c.fillStyle = '#ffe2a0';
  c.fillRect(14, 80, 150, 22);
  for (let i = 0; i < 15; i++) {
    c.fillStyle = '#5a3a1c';
    c.fillRect(22 + i * 9.6, 84, 1.8, i % 3 ? 6 : 11);
  }
  c.fillStyle = red;
  c.fillRect(96, 80, 3, 22);
  circ(c, 194, 98, 15, '#e8d6ae');
  circ(c, 228, 98, 12, '#e8d6ae');
  circ(c, 194, 98, 5, '#5a4a34');
  T(c, 'KASI', 52, 114, 50, 11, { font: DAN, fill: '#e8d6ae' });
});

(function pack() {
  // MaxRects, best short side, biggest first; grow the sheet until everything fits
  const L = [...ATLAS.cells.values()].sort((a, b) => b.w * b.h - a.w * a.h),
    area = L.reduce((t, q) => t + (q.w + PAD * 2) * (q.h + PAD * 2), 0);
  for (let H = Math.ceil(area / ATLAS.w / 64) * 64; ; H += 64) {
    let free = [[0, 0, ATLAS.w, H]],
      ok = true;
    for (const q of L) {
      const w = q.w + PAD * 2,
        h = q.h + PAD * 2;
      let best = null,
        bs = 1e9;
      for (const f of free)
        if (f[2] >= w && f[3] >= h) {
          const s = Math.min(f[2] - w, f[3] - h) * 4096 + Math.max(f[2] - w, f[3] - h);
          if (s < bs) {
            bs = s;
            best = f;
          }
        }
      if (!best) {
        ok = false;
        break;
      }
      const [X, Y] = best;
      q.x = X + PAD;
      q.y = Y + PAD;
      const out = [];
      for (const f of free) {
        const [x, y, fw, fh] = f;
        if (X >= x + fw || X + w <= x || Y >= y + fh || Y + h <= y) {
          out.push(f);
          continue;
        }
        if (X > x) out.push([x, y, X - x, fh]);
        if (X + w < x + fw) out.push([X + w, y, x + fw - X - w, fh]);
        if (Y > y) out.push([x, y, fw, Y - y]);
        if (Y + h < y + fh) out.push([x, Y + h, fw, y + fh - Y - h]);
      }
      free = out.filter(
        (f, i) =>
          !out.some(
            (g, j) =>
              j !== i &&
              g[0] <= f[0] &&
              g[1] <= f[1] &&
              g[0] + g[2] >= f[0] + f[2] &&
              g[1] + g[3] >= f[1] + f[3] &&
              (j < i || g[2] * g[3] > f[2] * f[3]),
          ),
      );
    }
    if (ok) {
      ATLAS.h = H;
      return;
    }
  }
})();
/** Atlas rectangle in texture space: [u0, v0, u1, v1], v0 at the bottom. */
export const uvOf = name => {
  if (name === 'full') return [0, 0, 1, 1];
  const q = ATLAS.cells.get(name);
  if (!q) {
    console.warn('no print called', name);
    return uvOf('white');
  }
  return [q.x / ATLAS.w, 1 - (q.y + q.h) / ATLAS.h, (q.x + q.w) / ATLAS.w, 1 - q.y / ATLAS.h];
};
export const aspectOf = name => {
  if (name === 'full') return 4;
  const q = ATLAS.cells.get(name);
  return q ? q.dw / q.dh : 1;
};
export const printNames = prefix => [...ATLAS.cells.keys()].filter(k => k.startsWith(prefix));
const drawCell = (c, q, S) => {
  const sx = q.w / q.dw,
    sy = q.h / q.dh;
  c.save();
  c.setTransform(S * sx, 0, 0, S * sy, q.x * S, q.y * S);
  c.beginPath();
  c.rect(-PAD / sx, -PAD / sy, q.dw + (PAD * 2) / sx, q.dh + (PAD * 2) / sy);
  c.clip();
  try {
    q.draw(c, q.dw, q.dh);
  } catch (e) {
    console.error('sign ' + q.name, e);
  }
  c.restore();
};
function atlasTexture() {
  if (ATLAS.texture) return ATLAS.texture;
  const S = (ATLAS.scale = { low: 0.5, medium: 0.75 }[quality.tier] || 1),
    cv = (ATLAS.canvas = document.createElement('canvas'));
  cv.width = ATLAS.w * S;
  cv.height = ATLAS.h * S;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, cv.width, cv.height);
  const t = (ATLAS.texture = new THREE.CanvasTexture(cv));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}
let atlasReady;
/** Draw the atlas once the fonts are in. Everything can be built before this resolves; await it before showing the world so the writing is there. */
export function loadSigns() {
  return (atlasReady ||= (async () => {
    const t = atlasTexture();
    await loadFonts();
    const c = ATLAS.canvas.getContext('2d');
    for (const q of ATLAS.cells.values()) drawCell(c, q, ATLAS.scale);
    t.needsUpdate = true;
    return t;
  })());
}
/** Put the player's name on the banners in the crowd. */
export async function setFanName(name) {
  NAME.v = (name || 'Liam').toUpperCase().slice(0, 12);
  if (!atlasReady) return;
  await atlasReady;
  const c = ATLAS.canvas.getContext('2d');
  for (const k of ['fan:twende', 'fan:name']) drawCell(c, ATLAS.cells.get(k), ATLAS.scale);
  ATLAS.texture.needsUpdate = true;
}

// ---------------------------------------------------------------- geometry helpers
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _n = new THREE.Vector3();
/** Smooth forms with crisp edges: average face normals only across edges softer than `deg`. Takes and returns non-indexed geometry. */
export function crease(g, deg = 38) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position.array,
    n = p.length / 3,
    F = new Float32Array(n),
    cos = Math.cos((deg * Math.PI) / 180),
    map = new Map(),
    N = new Float32Array(p.length);
  for (let i = 0; i < n; i += 3) {
    _a.fromArray(p, i * 3);
    _b.fromArray(p, i * 3 + 3).sub(_a);
    _d.fromArray(p, i * 3 + 6).sub(_a);
    _n.crossVectors(_b, _d);
    F[i] = _n.x;
    F[i + 1] = _n.y;
    F[i + 2] = _n.z;
  }
  for (let i = 0; i < n; i++) {
    const k = (Math.round(p[i * 3] * 2e3) * 73856093) ^ (Math.round(p[i * 3 + 1] * 2e3) * 19349663) ^ (Math.round(p[i * 3 + 2] * 2e3) * 83492791);
    const l = map.get(k);
    if (l) l.push(i);
    else map.set(k, [i]);
  }
  for (const l of map.values())
    for (const i of l) {
      const f = i - (i % 3),
        ax = F[f],
        ay = F[f + 1],
        az = F[f + 2],
        al = Math.hypot(ax, ay, az) || 1;
      let x = 0,
        y = 0,
        z = 0;
      for (const j of l) {
        const e = j - (j % 3),
          bx = F[e],
          by = F[e + 1],
          bz = F[e + 2],
          bl = Math.hypot(bx, by, bz) || 1;
        if ((ax * bx + ay * by + az * bz) / (al * bl) >= cos) {
          x += bx;
          y += by;
          z += bz;
        }
      }
      const q = Math.hypot(x, y, z) || 1;
      N[i * 3] = x / q;
      N[i * 3 + 1] = y / q;
      N[i * 3 + 2] = z / q;
    }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return g;
}
const rawGeo = (pos, deg) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return crease(g, deg);
};
/** Box with chamfered edges and corner normals that make the chamfer look round. 24 vertices, 44 triangles. */
function chamfer(w, h, d, b, skip = '') {
  b = Math.min(b, w * 0.49, h * 0.49, d * 0.49);
  const X = w / 2,
    Y = h / 2,
    Z = d / 2,
    P = [],
    N = [],
    I = [];
  const S = [-1, 1],
    id = {};
  for (const sx of S)
    for (const sy of S)
      for (const sz of S)
        for (let f = 0; f < 3; f++) {
          id[[sx, sy, sz, f]] = P.length / 3;
          P.push(sx * (f ? X - b : X), sy * (f === 1 ? Y : Y - b), sz * (f === 2 ? Z : Z - b));
          N.push(f ? 0 : sx, f === 1 ? sy : 0, f === 2 ? sz : 0);
        }
  const tri = (a, b2, c) => {
      _a.fromArray(P, a * 3);
      _b.fromArray(P, b2 * 3).sub(_a);
      _d.fromArray(P, c * 3).sub(_a);
      _n.crossVectors(_b, _d);
      _n.x * (P[a * 3] + P[b2 * 3] + P[c * 3]) +
        _n.y * (P[a * 3 + 1] + P[b2 * 3 + 1] + P[c * 3 + 1]) +
        _n.z * (P[a * 3 + 2] + P[b2 * 3 + 2] + P[c * 3 + 2]) >
      0
        ? I.push(a, b2, c)
        : I.push(a, c, b2);
    },
    quad = (a, b2, c, e) => {
      tri(a, b2, c);
      tri(a, c, e);
    };
  const nm = [
    ['l', 'r'],
    ['b', 't'],
    ['k', 'f'],
  ];
  for (let f = 0; f < 3; f++)
    for (const s of S) {
      if (skip.includes(nm[f][s > 0 ? 1 : 0])) continue;
      const g = (u, v) => id[f === 0 ? [s, u, v, 0] : f === 1 ? [u, s, v, 1] : [u, v, s, 2]];
      quad(g(-1, -1), g(1, -1), g(1, 1), g(-1, 1));
    }
  for (const u of S)
    for (const v of S) {
      quad(id[[u, v, -1, 0]], id[[u, v, 1, 0]], id[[u, v, 1, 1]], id[[u, v, -1, 1]]);
      quad(id[[u, -1, v, 0]], id[[u, 1, v, 0]], id[[u, 1, v, 2]], id[[u, -1, v, 2]]);
      quad(id[[-1, u, v, 1]], id[[1, u, v, 1]], id[[1, u, v, 2]], id[[-1, u, v, 2]]);
    }
  for (const a of S) for (const e of S) for (const c of S) tri(id[[a, e, c, 0]], id[[a, e, c, 1]], id[[a, e, c, 2]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}
/** Outline of an opening, bottom left, over the top, bottom right. kind: flat round seg pointed ogee cusp. */
export function archPts(x, y, w, h, kind = 'round', n = 8) {
  const L = x - w / 2,
    R = x + w / 2,
    out = [[L, y]];
  if (kind === 'flat') {
    out.push([L, y + h], [R, y + h]);
  } else {
    const rise = { round: w / 2, seg: w * 0.2, pointed: w * 0.72, ogee: w * 0.78, cusp: w * 0.62 }[kind],
      sp = y + Math.max(0.05, h - rise),
      hh = y + h - sp;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        a = Math.PI * (1 - t),
        u = Math.cos(a);
      let X = u,
        Y = Math.sin(a);
      if (kind === 'pointed') {
        const s = Math.abs(u);
        Y = Math.sqrt(Math.max(0, 1 - (s * 0.5 + 0.5) ** 2)) / Math.sqrt(0.75);
      }
      if (kind === 'ogee') {
        const s = 1 - Math.abs(u);
        Y = s < 0.55 ? Math.sin(((s / 0.55) * Math.PI) / 2) * 0.7 : 0.7 + 0.3 * ((s - 0.55) / 0.45) ** 1.8;
      }
      if (kind === 'cusp') Y = Math.sin(a) * 0.8 + 0.2 * Math.abs(Math.sin(a * 2.5));
      out.push([x + (X * w) / 2, sp + Y * hh]);
    }
  }
  out.push([R, y]);
  return out.filter((p, i) => !i || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 1e-4);
}
const area2 = p => {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s;
};
/** Fast vertex weld on quantised attributes. */
function weldFast(list) {
  const n = list[0][1].length / list[0][2],
    K = list.reduce((s, l) => s + l[2], 0),
    Q = new Int32Array(n * K);
  let o = 0;
  for (const [, a, s] of list) {
    for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) Q[i * K + o + j] = Math.round(a[i * s + j] * 1000);
    o += s;
  }
  let size = 1;
  while (size < n * 2) size <<= 1;
  const T = new Int32Array(size).fill(-1),
    idx = new Uint32Array(n),
    keep = [];
  for (let i = 0; i < n; i++) {
    let h = 2166136261;
    const b = i * K;
    for (let j = 0; j < K; j++) h = Math.imul(h ^ Q[b + j], 16777619);
    h = (h ^ (h >>> 15)) & (size - 1);
    for (;;) {
      const e = T[h];
      if (e < 0) {
        T[h] = keep.length;
        idx[i] = keep.length;
        keep.push(i);
        break;
      }
      const c = keep[e] * K;
      let same = true;
      for (let j = 0; j < K; j++)
        if (Q[c + j] !== Q[b + j]) {
          same = false;
          break;
        }
      if (same) {
        idx[i] = e;
        break;
      }
      h = (h + 1) & (size - 1);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [nm, a, s] of list) {
    const out = new Float32Array(keep.length * s);
    for (let i = 0; i < keep.length; i++) for (let j = 0; j < s; j++) out[i * s + j] = a[keep[i] * s + j];
    g.setAttribute(nm, new THREE.BufferAttribute(out, s));
  }
  g.setIndex(new THREE.BufferAttribute(keep.length > 65535 ? idx : new Uint16Array(idx), 1));
  return g;
}
const _w = uvOf('white'),
  WU = (_w[0] + _w[2]) / 2,
  WV = (_w[1] + _w[3]) / 2;

/** Kit with prints, chamfers, cloth and window walls. Same calls as Kit, plus the ones below. Use with structMaterial().
 *  Paint extras: sway -4 makes a lamp pulse slowly (beacons). glow <= -1 means a lamp that only comes on at night (-1..0: lit by warm lamps at night); gloss < 0 means weathered plaster or stone. */
export class PaintKit extends Kit {
  constructor() {
    super();
    this.U = [];
    this.W = null;
    this.Q = null;
  }
  pad() {
    const n = this.P.length / 3;
    while (this.U.length < n * 2) this.U.push(WU, WV);
    if (this.W) while (this.W.length < n * 2) this.W.push(0, 0);
    if (this.Q) while (this.Q.length < n * 4) this.Q.push(0, 0, 0, 0);
    return this;
  }
  geo(g, o) {
    super.geo(g, o);
    return this.pad();
  }
  /** Add non-indexed geometry with per-vertex extras (arrays in vertex order): uv, fac [style, seed], cloth [mode, a, b, phase]. */
  emit(g, o, uv, fac, cloth) {
    if (fac && !this.W) {
      this.W = [];
      this.pad();
    }
    if (cloth && !this.Q) {
      this.Q = [];
      this.pad();
    }
    const n0 = this.P.length / 3,
      f = this.st.flat;
    this.st.flat = false;
    Kit.prototype.geo.call(this, g, o);
    this.st.flat = f;
    const n = this.P.length / 3 - n0,
      flip = this.stack.at(-1).determinant() < 0;
    for (let i = 0; i < n; i++) {
      const k = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i;
      if (uv) this.U.push(uv[k * 2], uv[k * 2 + 1]);
      if (fac) this.W.push(fac[0], fac[1]);
      if (cloth) this.Q.push(cloth[k * 4], cloth[k * 4 + 1], cloth[k * 4 + 2], cloth[k * 4 + 3]);
    }
    return this.pad();
  }
  /** Chamfered block. b: chamfer in metres. taper: top scale. no: faces to leave out (l r b t k f). */
  block(w, h, d, o = {}) {
    const g = chamfer(w, h, d, o.b ?? 0.04, o.no);
    if (o.taper !== undefined) {
      const a = g.attributes.position,
        t = Array.isArray(o.taper) ? o.taper : [o.taper, o.taper];
      for (let i = 0; i < a.count; i++) {
        const u = a.getY(i) / h + 0.5;
        a.setX(i, a.getX(i) * (1 + (t[0] - 1) * u));
        a.setZ(i, a.getZ(i) * (1 + (t[1] - 1) * u));
      }
    }
    if (o.base !== false) g.translate(0, h / 2, 0);
    return this.geo(g, { smooth: true, ...o });
  }
  /** Any loose triangles, smoothed across soft edges. */
  raw(pos, o = {}) {
    return this.geo(rawGeo(pos, o.crease ?? 38), { smooth: true, ...o });
  }
  /** A flat print from the atlas, centred, facing +Z. w metres wide; h defaults to the print's own shape. two: readable from both sides. crop [u0,v0,u1,v1]. curve(v) bends it. */
  print(name, w, h, o = {}) {
    h = h || w / aspectOf(name);
    const [nx, ny] = o.seg || [1, 1],
      [u0, v0, u1, v1] = uvOf(name),
      c = o.crop || [0, 0, 1, 1],
      pos = [],
      uv = [],
      ix = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const s = i / nx,
          t = j / ny;
        _a.set((s - 0.5) * w, (t - 0.5) * h, 0);
        if (o.curve) o.curve(_a, s, t);
        pos.push(_a.x, _a.y, _a.z);
        const S = o.mirror ? 1 - s : s;
        uv.push(lerp(u0, u1, lerp(c[0], c[2], S)), lerp(v0, v1, lerp(c[1], c[3], t)));
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        ix.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
      }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    g = g.toNonIndexed();
    const U = g.attributes.uv.array;
    g.deleteAttribute('uv');
    const keep = { ...this.st },
      back = o.two ? g.clone() : null;
    Object.assign(this.st, {
      color: new THREE.Color(o.color || '#fff'),
      glow: o.glow || 0,
      sway: o.sway || 0,
      gloss: o.gloss || 0,
      tint: o.tint || 0,
      jitter: 0,
    });
    this.emit(g, o, U);
    if (back)
      this.group({ x: o.x || 0, y: o.y || 0, z: o.z || 0, rx: o.rx || 0, ry: o.ry || 0, rz: o.rz || 0 }, () =>
        this.emit(back, { ry: Math.PI, z: -(o.thick || 0.02) }, U),
      );
    this.st = keep;
    return this;
  }
  /** A print stretched between four corners: bottom left, bottom right, top right, top left as seen from the front. */
  panel(name, a, b, c, d, o = {}) {
    const [u0, v0, u1, v1] = uvOf(name),
      q = o.crop || [0, 0, 1, 1],
      U = [lerp(u0, u1, q[0]), lerp(u0, u1, q[2])],
      V = [lerp(v0, v1, q[1]), lerp(v0, v1, q[3])],
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    g.computeVertexNormals();
    const keep = { ...this.st };
    Object.assign(this.st, {
      color: new THREE.Color(o.color || '#fff'),
      glow: o.glow || 0,
      sway: o.sway || 0,
      gloss: o.gloss || 0,
      tint: o.tint || 0,
      jitter: 0,
    });
    this.emit(g, o, [U[0], V[0], U[1], V[0], U[1], V[1], U[0], V[0], U[1], V[1], U[0], V[1]]);
    this.st = keep;
    return this;
  }
  /** Colour whole faces drawn since vertex index `from` (= this.P.length earlier): fn(cx, cy, cz, color). Crisp edges between colours. */
  faces(from, fn) {
    const c = new THREE.Color();
    for (let i = from; i < this.P.length; i += 9) {
      c.setRGB(this.C[i], this.C[i + 1], this.C[i + 2]);
      fn(
        (this.P[i] + this.P[i + 3] + this.P[i + 6]) / 3,
        (this.P[i + 1] + this.P[i + 4] + this.P[i + 7]) / 3,
        (this.P[i + 2] + this.P[i + 5] + this.P[i + 8]) / 3,
        c,
      );
      for (let j = 0; j < 9; j += 3) {
        this.C[i + j] = c.r;
        this.C[i + j + 1] = c.g;
        this.C[i + j + 2] = c.b;
      }
    }
    return this;
  }
  /** Round print, facing +Z. */
  disc(name, r, o = {}) {
    const [u0, v0, u1, v1] = uvOf(name),
      n = o.sides || 24,
      k = o.fill || 0.5,
      pos = [],
      uv = [],
      U = (u0 + u1) / 2,
      V = (v0 + v1) / 2,
      W = (u1 - u0) * k,
      H = (v1 - v0) * k;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        b = ((i + 1) / n) * TAU;
      pos.push(0, 0, 0, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0);
      uv.push(U, V, U + Math.cos(a) * W, V + Math.sin(a) * H, U + Math.cos(b) * W, V + Math.sin(b) * H);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const keep = { ...this.st };
    Object.assign(this.st, {
      color: new THREE.Color(o.color || '#fff'),
      glow: o.glow || 0,
      sway: o.sway || 0,
      gloss: o.gloss || 0,
      tint: 0,
      jitter: 0,
    });
    this.emit(g, o, uv);
    this.st = keep;
    return this;
  }
  /** String of pennants from a to b. Needs the cloth material to flutter. */
  bunting(
    a,
    b,
    {
      sag = 0.6,
      size = 0.55,
      gap = 0.3,
      colors = ['#E0221B', '#FFB21A', '#12B5AE', '#FFFDF6', '#FF6A4D', '#5B3FD0'],
      start = 0,
      line: ln = '#e8e0d0',
    } = {},
  ) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      n = Math.max(2, Math.floor(L / (size + gap))),
      pt = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
    this.paint(ln).cable(a, b, sag, 0.018, { seg: Math.max(4, Math.round(L / 3)) });
    const hx = (b[0] - a[0]) / L,
      hz = (b[2] - a[2]) / L;
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) / n,
        w = size / L / 2,
        p = pt(c - w),
        q = pt(c + w),
        m = pt(c),
        len = size * 1.35,
        ph = i * 1.7 + a[0];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...p, m[0], m[1] - len, m[2], ...q], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([-hz, 0, hx, -hz, 0, hx, -hz, 0, hx], 3));
      this.paint(colors[(i + start) % colors.length]);
      this.emit(g, {}, [WU, WV, WU, WV, WU, WV], null, [2, 0, -size / 2, ph, 2, len, 0, ph, 2, 0, size / 2, ph]);
    }
    return this;
  }
  /** Cloth that moves in the wind. rot: turn the print a quarter turn. kind: 'flag' (pinned at x=0, streams along the wind), 'hang' (pinned along the top edge at y=0; heavy 0..1 swings less), 'taut' (pinned round the edge, breathes). */
  cloth(name, w, h, o = {}) {
    const kind = o.kind || 'hang',
      nx = o.seg?.[0] || Math.max(2, Math.round(w * 3)),
      ny = o.seg?.[1] || Math.max(2, Math.round(h * 2.5)),
      U0 = name && !name.startsWith('#') ? uvOf(name) : null,
      c = o.crop || [0, 0, 1, 1],
      R = o.rot,
      pos = [],
      uv = [],
      cl = [],
      ix = [],
      mode = { flag: 1, hang: 2 + (o.heavy || 0) * 0.45, taut: 3 }[kind],
      ph = o.phase ?? (this.P.length * 0.137) % 6.28;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const s = i / nx,
          t = j / ny;
        let hh = h;
        if (o.point) hh = h * (1 - s * o.point);
        const X = kind === 'flag' ? s * w : (s - 0.5) * w,
          Y = kind === 'flag' ? (t - 0.5) * hh : kind === 'hang' ? (t - 1) * h : (t - 0.5) * h;
        _a.set(X, Y, 0);
        if (o.curve) o.curve(_a, s, t);
        pos.push(_a.x, _a.y, _a.z);
        if (U0) uv.push(lerp(U0[0], U0[2], lerp(c[0], c[2], R ? 1 - t : s)), lerp(U0[1], U0[3], lerp(c[1], c[3], R ? s : t)));
        else uv.push(WU, WV);
        cl.push(
          mode,
          kind === 'flag' ? s * w : kind === 'hang' ? (1 - t) * h : Math.sin(Math.PI * s) * Math.sin(Math.PI * t) * (o.amp ?? 0.3),
          X,
          ph,
        );
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        ix.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
      }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('q', new THREE.Float32BufferAttribute(cl, 4));
    g.setIndex(ix);
    g.computeVertexNormals();
    g = g.toNonIndexed();
    const U = g.attributes.uv.array,
      Q = g.attributes.q.array;
    g.deleteAttribute('uv');
    g.deleteAttribute('q');
    const keep = { ...this.st };
    Object.assign(this.st, {
      color: new THREE.Color(name && name.startsWith('#') ? name : o.color || '#fff'),
      glow: o.glow || 0,
      sway: 0,
      gloss: 0,
      tint: o.tint || 0,
      jitter: 0,
    });
    this.emit(g, o, U, null, Q);
    this.st = keep;
    return this;
  }
  /** Flat wall facing +Z at z=0. holes: outlines from archPts. Openings are cut `deep` metres back with a soft worn edge. */
  wall(outline, holes = [], { deep = 0.4, bevel = 0.05, crease: cr = 40, ...o } = {}) {
    if (area2(outline) < 0) outline = outline.slice().reverse();
    const pos = [],
      cont = outline.map(p => new THREE.Vector2(p[0], p[1])),
      grown = holes.map(h => {
        const cw = area2(h) > 0 ? h.slice().reverse() : h;
        return cw;
      }),
      off = grown.map(h =>
        h.map((p, i) => {
          const a = h[(i + h.length - 1) % h.length],
            b = h[(i + 1) % h.length];
          let x1 = p[0] - a[0],
            y1 = p[1] - a[1],
            x2 = b[0] - p[0],
            y2 = b[1] - p[1];
          const l1 = Math.hypot(x1, y1) || 1,
            l2 = Math.hypot(x2, y2) || 1;
          let nx = -(y1 / l1 + y2 / l2),
            ny = x1 / l1 + x2 / l2;
          const l = Math.hypot(nx, ny) || 1,
            k = bevel / Math.max(0.4, l / 2);
          return [p[0] + (nx / l) * k, p[1] + (ny / l) * k];
        }),
      );
    const hv = off.map(h => h.map(p => new THREE.Vector2(p[0], p[1]))),
      all = cont.concat(...hv),
      T = THREE.ShapeUtils.triangulateShape(cont, hv);
    for (const [a, b, c] of T) {
      const A = all[a],
        B = all[b],
        C = all[c];
      if ((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0) pos.push(A.x, A.y, 0, B.x, B.y, 0, C.x, C.y, 0);
      else pos.push(A.x, A.y, 0, C.x, C.y, 0, B.x, B.y, 0);
    }
    grown.forEach((h, q) => {
      const H = off[q],
        n = h.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          a = H[i],
          b = H[j],
          c = h[i],
          d = h[j];
        pos.push(
          a[0],
          a[1],
          0,
          d[0],
          d[1],
          -bevel,
          b[0],
          b[1],
          0,
          a[0],
          a[1],
          0,
          c[0],
          c[1],
          -bevel,
          d[0],
          d[1],
          -bevel,
          c[0],
          c[1],
          -bevel,
          d[0],
          d[1],
          -deep,
          d[0],
          d[1],
          -bevel,
          c[0],
          c[1],
          -bevel,
          c[0],
          c[1],
          -deep,
          d[0],
          d[1],
          -deep,
        );
      }
    });
    return this.raw(pos, { crease: cr, ...o });
  }
  /** Window wall: an outline in plan [[x,z],...] (anticlockwise seen from above) raised from y0 to y1. style: see FACADES. bay and storey in metres. */
  tower(plan, y0, y1, style, { seed = 1, bay, storey, closed = true, roof = true, taper = 1, ...o } = {}) {
    const S = FACADES[style],
      bw = bay || S.bay,
      sh = storey || S.storey,
      nv = Math.max(1, Math.round((y1 - y0) / sh)),
      n = plan.length,
      pos = [],
      uv = [],
      v0 = Math.round(y0 / sh);
    let u = 0;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = plan[i],
        b = plan[(i + 1) % n],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        nu = Math.max(1, Math.round(L / bw)) * (L < bw * 0.5 ? L / bw : 1),
        t = taper;
      pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0] * t, y1, b[1] * t, a[0], y0, a[1], b[0] * t, y1, b[1] * t, a[0] * t, y1, a[1] * t);
      uv.push(u, v0, u + nu, v0, u + nu, v0 + nv, u, v0, u + nu, v0 + nv, u, v0 + nv);
      u += Math.ceil(nu);
    }
    const g = rawGeo(pos, o.crease ?? 24);
    this.emit(g, { smooth: true, ...o }, uv, [S.i + 1, seed % 97]);
    if (roof) {
      const c = plan.map(p => new THREE.Vector2(p[0] * taper, p[1] * taper)),
        T = THREE.ShapeUtils.triangulateShape(c, []),
        q = [];
      for (const f of T) {
        const [A, B, C] = f.map(i => c[i]);
        (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) < 0
          ? q.push(A.x, y1, A.y, B.x, y1, B.y, C.x, y1, C.y)
          : q.push(A.x, y1, A.y, C.x, y1, C.y, B.x, y1, B.y);
      }
      this.geo(rawGeo(q, 1), { smooth: true, ...o });
    }
    return this;
  }
  /** Extrude a profile [[x,y],...] along points [[x,y,z],...]. Profile x is to the right of travel; list it up the left side, over the top, down the right. closed: join the path's ends. ring: join the profile's ends. */
  sweep(profile, path, o = {}) {
    return this.geo(sweepGeo(profile, path, o), { smooth: true, shade: o.shade });
  }
  /** Rope or wire hanging between two points. */
  cable(a, b, sag = 0.5, r = 0.03, o = {}) {
    const n = o.seg || 6,
      p = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      p.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]);
    }
    return this.tube(p, r, { sides: 3, seg: n, cap: false, straight: true, ...o });
  }
  /** Darken toward the ground, a little toward the inside of the form, for everything drawn so far. */
  ground(h = 1.2, k = 0.45, from = 0) {
    return this.shade((x, y, z, nx, ny, nz, c) => c.multiplyScalar(1 - k * (1 - smooth(from, from + h, y)) * (ny > 0.7 ? 0.6 : 1)));
  }
  /** Paint the warm light of a lamp at (x,y,z) onto what was drawn since vertex number `from` (this.P.length / 3 earlier). Only shows at night. The surface needs a fair number of vertices. both: light it from behind too (cloth). */
  lamplight(x, y, z, { r = 2.4, k = 0.9, from = 0, both = false } = {}) {
    _d.set(x, y, z).applyMatrix4(this.stack.at(-1));
    for (let i = from; i < this.P.length / 3; i++) {
      const g = this.F[i * 4];
      if (g > 0 || g <= -0.99) continue;
      _a.fromArray(this.P, i * 3);
      _b.copy(_d).sub(_a);
      const d = _b.length() || 1,
        e = (_b.x * this.N[i * 3] + _b.y * this.N[i * 3 + 1] + _b.z * this.N[i * 3 + 2]) / d,
        q = (both ? Math.abs(e) : Math.max(0, e)) * 0.8 + 0.2;
      this.F[i * 4] = -Math.min(0.98, -g + (k * q) / (1 + (d / r) ** 2));
    }
    return this;
  }
  /** Merge everything from another kit, transformed by t. */
  add(kit, t = {}) {
    const M = new THREE.Matrix4()
        .compose(
          new THREE.Vector3(t.x || 0, t.y || 0, t.z || 0),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ')),
          new THREE.Vector3().setScalar(t.s ?? 1),
        )
        .premultiply(this.stack.at(-1)),
      N = new THREE.Matrix3().getNormalMatrix(M);
    if (kit.W && !this.W) {
      this.W = [];
      this.pad();
    }
    if (kit.Q && !this.Q) {
      this.Q = [];
      this.pad();
    }
    for (let i = 0; i < kit.P.length; i += 3) {
      _a.fromArray(kit.P, i).applyMatrix4(M);
      this.P.push(_a.x, _a.y, _a.z);
      _a.fromArray(kit.N, i).applyMatrix3(N).normalize();
      this.N.push(_a.x, _a.y, _a.z);
      this.C.push(kit.C[i], kit.C[i + 1], kit.C[i + 2]);
    }
    for (const k of ['F', 'U']) for (const v of kit[k] || []) this[k].push(v);
    if (kit.W) for (const v of kit.W) this.W.push(v);
    if (kit.Q) for (const v of kit.Q) this.Q.push(v);
    return this.pad();
  }
  build() {
    this.pad();
    const L = [
      ['position', this.P, 3],
      ['normal', this.N, 3],
      ['color', this.C, 3],
      ['aFx', this.F, 4],
      ['uv', this.U, 2],
    ];
    if (this.W) L.push(['aFac', this.W, 2]);
    if (this.Q) L.push(['aCloth', this.Q, 4]);
    const g = weldFast(L);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
/** Geometry for a profile swept along points (see PaintKit.sweep). */
export function sweepGeo(profile, path, { closed = false, crease: cr = 34, caps = false, ring = false } = {}) {
  const V = path.map(p => (p.isVector3 ? p : new THREE.Vector3(...p))),
    n = V.length,
    R = [],
    pos = [],
    m = profile.length;
  for (let i = 0; i < n; i++) {
    const a = V[closed ? (i + n - 1) % n : Math.max(0, i - 1)],
      b = V[closed ? (i + 1) % n : Math.min(n - 1, i + 1)],
      t = b.clone().sub(a).normalize(),
      r = new THREE.Vector3(-t.z, 0, t.x).normalize();
    R.push([r, new THREE.Vector3().crossVectors(r, t)]);
  }
  const at = (i, j) => _a.copy(V[i]).addScaledVector(R[i][0], profile[j][0]).addScaledVector(R[i][1], profile[j][1]).toArray();
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const k = (i + 1) % n;
    for (let j = 0; j < (ring ? m : m - 1); j++) {
      const l = (j + 1) % m,
        a = at(i, j),
        b = at(k, j),
        c = at(k, l),
        d = at(i, l);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  if (caps) {
    const T = THREE.ShapeUtils.triangulateShape(
      profile.map(p => new THREE.Vector2(...p)),
      [],
    );
    for (const [i, f] of [
      [0, 1],
      [n - 1, 0],
    ])
      for (const t of T) {
        const q = f ? t : [t[0], t[2], t[1]];
        for (const j of q) pos.push(...at(i, j));
      }
  }
  return rawGeo(pos, cr);
}

// ---------------------------------------------------------------- materials
/** Window-wall styles. win: x0,x1,y0,y1 of the glass in one bay. bars: glazing bars across and up. lit: share of rooms lit at night. same: how much a whole floor is lit together. warm: 1 warm .. 0 cool. glass: day colour. shine: mirror amount. */
const FAC = [
  [
    'grid',
    { bay: 3.2, storey: 3.4, win: [0.12, 0.88, 0.24, 0.84], bars: [2, 1], lit: 0.46, same: 0.35, warm: 0.75, glass: '#2a3a48', shine: 0.25, gain: 1 },
  ],
  [
    'strip',
    { bay: 3.0, storey: 3.6, win: [0.0, 1, 0.34, 0.86], bars: [2, 1], lit: 0.5, same: 0.75, warm: 0.45, glass: '#24384a', shine: 0.4, gain: 1.1 },
  ],
  [
    'curtain',
    {
      bay: 2.4,
      storey: 3.6,
      win: [0.03, 0.97, 0.05, 0.95],
      bars: [1, 2],
      lit: 0.42,
      same: 0.55,
      warm: 0.4,
      glass: '#2f6076',
      shine: 0.72,
      gain: 0.95,
    },
  ],
  [
    'flats',
    {
      bay: 3.6,
      storey: 3.0,
      win: [0.18, 0.62, 0.1, 0.82],
      bars: [2, 1],
      lit: 0.52,
      same: 0.05,
      warm: 0.9,
      glass: '#33404a',
      shine: 0.15,
      gain: 1.05,
    },
  ],
  [
    'fins',
    { bay: 1.8, storey: 3.4, win: [0.3, 0.8, 0.1, 0.92], bars: [1, 1], lit: 0.5, same: 0.5, warm: 0.62, glass: '#263a4a', shine: 0.3, gain: 1.05 },
  ],
  [
    'punch',
    {
      bay: 2.8,
      storey: 3.2,
      win: [0.28, 0.72, 0.28, 0.78],
      bars: [2, 2],
      lit: 0.42,
      same: 0.15,
      warm: 0.85,
      glass: '#2c3844',
      shine: 0.15,
      gain: 1.1,
    },
  ],
  [
    'gold',
    { bay: 2.6, storey: 3.6, win: [0.04, 0.96, 0.1, 0.94], bars: [2, 1], lit: 0.4, same: 0.6, warm: 0.95, glass: '#8a5a24', shine: 0.7, gain: 0.95 },
  ],
  [
    'shop',
    {
      bay: 4.0,
      storey: 4.2,
      win: [0.06, 0.94, 0.06, 0.74],
      bars: [3, 1],
      lit: 0.85,
      same: 0.2,
      warm: 0.8,
      glass: '#33404a',
      shine: 0.15,
      gain: 1.35,
    },
  ],
];
export const FACADES = Object.fromEntries(FAC.map(([k, v], i) => [k, { i, ...v }]));
const facArr = () =>
  FAC.flatMap(([, f]) => {
    const c = new THREE.Color(f.glass);
    return [
      new THREE.Vector4(...f.win),
      new THREE.Vector4(f.bars[0], f.bars[1], f.lit, f.same),
      new THREE.Vector4(c.r, c.g, c.b, f.shine),
      new THREE.Vector4(f.bay, f.storey, f.warm, f.gain),
    ];
  });
/** Light spilling up from a busy street at night (0 off, 1 downtown). The city world sets it; everything here picks it up. */
export const STREET = { value: 0 };
const VERT_MOVE = /* glsl */ `
uniform vec4 uWind;uniform float uTime,uWindK;
#ifdef CLOTH
attribute vec4 aCloth;
void clothMove(inout vec3 p,inout vec3 n,mat3 m,vec3 ip){
 if(aCloth.x<.5)return;
 vec3 wl=vec3(uWind.x,0.,uWind.y)*m/max(dot(m[0],m[0]),1e-4);
 float ph=aCloth.w+dot(ip.xz,vec2(.13,.17)),st=uWind.z*uWindK,W=clamp(st*(1.05+.3*sin(uTime*.7+ph)+.18*sin(uTime*1.9+ph*1.7)),.06,1.5);
 if(aCloth.x<1.5){float f=aCloth.y;vec3 q=p-vec3(f,0.,0.);vec3 dir=normalize(vec3(wl.x,0.,wl.z)+vec3(1e-4,0.,0.)),sd=vec3(-dir.z,0.,dir.x);float lift=smoothstep(.02,.7,W),k=2.7,arg=f*k-uTime*(4.+6.*W)+ph+q.y*.7,amp=.17*min(f,1.7)*(.35+.65*lift);
  p=q+dir*f*mix(.4,.96,lift)+sd*(sin(arg)*amp+sin(arg*1.9+q.y*2.)*amp*.25)+vec3(0.,-1.,0.)*f*(1.-lift)*.82+vec3(0.,sin(arg*.5)*amp*.35,0.);
  n=normalize(sd-dir*cos(arg)*k*amp+vec3(0.,-cos(arg)*.7*amp,0.));}
 else if(aCloth.x<2.5){float h=aCloth.y,x=aCloth.z,fr=1.-(aCloth.x-2.)*2.;float th=fr*clamp(wl.z*W*.95+(.1+.16*st)*sin(uTime*1.6+ph)+.06*sin(uTime*3.7+ph*2.),-1.25,1.25);float g=smoothstep(0.,.7,h)*(.35+W*.8);
  float r=(sin(x*3.1+uTime*2.2+ph)*.085+sin(x*5.9-uTime*3.3+h*2.3+ph)*.045)*g,dr=(cos(x*3.1+uTime*2.2+ph)*.264+cos(x*5.9-uTime*3.3+h*2.3+ph)*.266)*g;
  float a=th*(.55+.45*smoothstep(0.,1.4,h));p.z+=sin(a)*h+r;p.y+=(1.-cos(a))*h;p.x+=wl.x*W*h*.16*fr;n=normalize(vec3(-dr,sin(a),cos(a)));}
 else{float a=aCloth.y,x=aCloth.z;float d=dot(wl,n);p+=n*a*(d*W+.22*sin(uTime*2.6+x*1.3+ph)*(.3+W)+.09*sin(uTime*6.1-x*3.1+ph)*W);n=normalize(n+vec3(-cos(uTime*2.6+x*1.3+ph)*.3*a*(.3+W),0.,0.));}
}
#endif
#ifdef BOB
void bob(inout vec3 p,inout vec3 n,vec3 ip){float h=dot(ip.xz,vec2(.37,.23)),r=sin(uTime*.9+h)*.05,q=sin(uTime*.7+h*1.7)*.032,cr=cos(r),sr=sin(r),cq=cos(q),sq=sin(q);mat3 R=mat3(cr,sr,0.,-sr,cr,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cq,sq,0.,-sq,cq);p=R*p;n=R*n;p.y+=sin(uTime*.8+h*.6)*.13;}
#endif
void moveAll(inout vec3 p,inout vec3 n,mat3 m,vec3 ip,float sway){
#ifdef CLOTH
 clothMove(p,n,m,ip);
#endif
 if(sway>0.){float ph=dot(ip.xz,vec2(.09,.07));float g=sin(uTime*1.3+ph)*.55+sin(uTime*2.9+ph*2.3+p.y*.5)*.3+sin(uTime*7.+p.x*1.7+p.z)*.1;p+=(vec3(uWind.x,0.,uWind.y)*(g+.35)*uWind.z*sway*uWindK)*m/max(dot(m[0],m[0]),1e-4);}
#ifdef BOB
 bob(p,n,ip);
#endif
}
#ifdef USE_BATCHING
 #define MM mat3(modelMatrix)*mat3(batchingMatrix)
 #define IP (modelMatrix*vec4(batchingMatrix[3].xyz,1.)).xyz
#elif defined(USE_INSTANCING)
 #define MM mat3(modelMatrix)*mat3(instanceMatrix)
 #define IP (modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz
#else
 #define MM mat3(modelMatrix)
 #define IP vec3(modelMatrix[3])
#endif`;
const FRAG_FAC = /* glsl */ `
uniform vec4 uFac[${FAC.length * 4}];
float pulse(float x,float a,float b,float w){float p=x-.5*w,q=x+.5*w,L=b-a;return clamp((floor(q)*L+clamp(fract(q)-a,0.,L)-floor(p)*L-clamp(fract(p)-a,0.,L))/w,0.,1.);}
struct Win{float cover;vec3 day;vec3 glow;float shine;};
Win facade(vec2 uv,float style,float seed,vec3 N,vec3 V){int i=int(style-.5)*4;vec4 r=uFac[i],b=uFac[i+1],g=uFac[i+2],m=uFac[i+3];Win o;vec2 aa=max(fwidth(uv),vec2(1e-4)),c=floor(uv),f=fract(uv);
 float cov=pulse(uv.x,r.x,r.y,aa.x)*pulse(uv.y,r.z,r.w,aa.y);vec2 q=(f-r.xz)/(r.yw-r.xz),ba=aa/(r.yw-r.xz);
 float bx=b.x>1.?pulse(q.x*b.x+.5,.5-.022*b.x,.5+.022*b.x,ba.x*b.x):0.,by=b.y>1.?pulse(q.y*b.y+.5,.5-.02*b.y,.5+.02*b.y,ba.y*b.y):0.;float bars=max(bx,by)*step(0.,q.x)*step(q.x,1.);
 float far=smoothstep(.3,1.1,max(aa.x,aa.y));vec2 id=c+vec2(seed*7.3,seed*3.1);float h=hash21(id),hf=hash21(vec2(floor(c.y),seed*5.7+floor(c.x*.125)));float on=1.-smoothstep(b.z-.02,b.z+.02,mix(h,hf,b.w*step(.12,h)));
 float k=hash21(id+31.7);vec3 warmC=mix(vec3(1.,.55,.2),vec3(1.,.78,.46),k),coolC=mix(vec3(.62,.82,1.),vec3(.95,.97,1.),k);vec3 lc=mix(coolC,warmC,step(k*.999,m.z));if(k>.965)lc=vec3(.25,.5,1.)*(.7+.3*sin(uTime*9.+h*40.)*sin(uTime*3.1+h*17.));
 float bright=(.45+.75*hash21(id+5.3))*m.w;vec3 room=lc*bright;
#ifndef LOWFI
 if(far<.98){vec3 T=normalize(cross(vec3(0.,1.,0.),N)+vec3(1e-5,0.,0.));vec3 d=vec3(dot(V,T),V.y,max(-dot(V,N),.08));vec2 S=vec2(m.x,m.y);vec3 p=vec3(f*S,0.);float D=3.2+2.*k;
  float tx=((d.x>0.?S.x:0.)-p.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.?S.y:0.)-p.y)/(abs(d.y)<1e-4?1e-4:d.y),tz=D/d.z,t=min(tz,min(tx,ty));vec3 e=p+d*t;float fall=1.-.55*e.z/D;vec3 rc;
  if(t==tz){float furn=step(e.y,.8+.5*hash21(vec2(floor(e.x*1.4),h*91.)));rc=lc*(.62-.4*furn)*(1.+.2*step(.5,fract(k*13.))*step(1.4,e.y)*step(e.y,2.2)*step(.35,fract(e.x*.7+k))*step(fract(e.x*.7+k),.75));}
  else if(t==ty)rc=d.y>0.?lc*(.75+1.9*step(.3,fract(e.x*.62+.1))*step(fract(e.x*.62+.1),.72)*step(.35,fract(e.z*.5))*step(fract(e.z*.5),.7)):lc*.3;else rc=lc*.5;
  float bl=hash21(id+77.);float cur=bl<.3?step(1.-bl*2.6,q.y):0.;float drape=step(.72,bl)*step(.55,abs(q.x-.5)*2.);rc=mix(rc*fall,lc*(.5+.12*sin(q.x*60.)),max(cur,drape));room=mix(rc*bright*1.25,room*.62,far);}
#else
 room*=.62;
#endif
 float litAvg=b.z*.95;on=mix(on,litAvg,far*.75);o.cover=cov*(1.-bars*.85);o.glow=room*on;o.day=g.rgb*(.55+.5*h);o.shine=g.a;return o;}`;
const mats = new Map();
/** The one material for everything PaintKit makes. cloth: flags, kangas, sails. facade: window walls. bob: things that float. Share it. ext and fresh: used by people.js. */
export function structMaterial({
  atlas = null,
  cloth = false,
  facade = false,
  bob = false,
  double = cloth,
  rough = 0.88,
  metal = 0,
  wind = 1,
  transparent = false,
  opacity = 1,
  ext = null,
  fresh = false,
} = {}) {
  const low = quality.tier === 'low',
    key = [
      'struct',
      +cloth,
      +facade,
      +bob,
      +double,
      rough,
      metal,
      wind,
      +transparent,
      opacity,
      +low,
      ext ? ext.key : '',
      atlas ? atlas.uuid : '',
    ].join('|');
  if (!fresh && mats.has(key)) return mats.get(key);
  loadSigns();
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: rough,
    metalness: metal,
    side: double ? THREE.DoubleSide : THREE.FrontSide,
    transparent,
    opacity,
  });
  const D = (m.defines = { ...m.defines });
  if (cloth) D.CLOTH = 1;
  if (facade) D.FACADE = 1;
  if (bob) D.BOB = 1;
  if (low) D.LOWFI = 1;
  m.userData.wind = { value: wind };
  const at = { value: atlas || atlasTexture() },
    pk = key.replace(atlas?.uuid || '-', ''),
    fac = facade && { value: facArr() };
  patch(m, pk, s => {
    s.uniforms.uAtlas = at;
    s.uniforms.uWindK = m.userData.wind;
    s.uniforms.uStreet = STREET;
    if (fac) s.uniforms.uFac = fac;
    if (ext) Object.assign(s.uniforms, ext.uniforms);
    s.vertexShader =
      'attribute vec4 aFx;varying vec4 vFx;varying float vUp;varying vec2 vAt;varying vec3 vOb,vON,vWN,vWP;\n#ifdef FACADE\nattribute vec2 aFac;varying vec2 vFac;\n#endif\n' +
      VERT_MOVE +
      '\n' +
      (ext ? ext.pars : '') +
      '\n' +
      s.vertexShader
        .replace(
          '#include <color_vertex>',
          ext
            ? ext.color
            : `vFx=aFx;if(aFx.y<-3.5)vFx.x*=.12+pow(.5+.5*sin(uTime*2.3+position.x*.9+position.y*.21),5.);vAt=uv;vColor=vec4(color,1.);\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb*=mix(vec3(1.),instanceColor.rgb,aFx.w);\n#endif\n#ifdef USE_BATCHING_COLOR\n vec4 bc=getBatchingColor(getIndirectIndex(gl_DrawID));vColor.rgb*=mix(vec3(1.),bc.rgb,aFx.w);if(aFx.y<-.5&&aFx.y>-3.5){float sg=floor(bc.a+.5)-1.,on=aFx.y>-1.5?mod(sg,2.):aFx.y>-2.5?mod(floor(sg*.5),2.):floor(sg*.25);if(on>.5)vFx.x=aFx.y>-1.5?7.:7.*step(.5,fract(uTime*1.5));}\n#endif\n#ifdef FACADE\n vFac=aFac;\n#endif`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 objectNormal=normal;vec3 mvd=position;mat3 mm=MM;vec3 ipos=IP;${ext ? ext.move : 'moveAll(mvd,objectNormal,mm,ipos,aFx.y);'}vOb=position;vON=normal;vWN=normalize(mm*objectNormal);vUp=vWN.y;`,
        )
        .replace('#include <begin_vertex>', 'vec3 transformed=mvd;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n vWP=ipos+mm*transformed;');
    s.fragmentShader =
      `varying vec4 vFx;varying float vUp;varying vec2 vAt;varying vec3 vOb,vON,vWN,vWP;uniform sampler2D uAtlas;uniform float uWet,uSnow,uNight,uStreet,uTime;vec3 gGlow;float gLamp;\n#ifdef FACADE\nvarying vec2 vFac;\n#endif\n` +
      GLSL_NOISE +
      '\n' +
      (facade ? FRAG_FAC : '') +
      '\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
 vec3 ink=texture2D(uAtlas,vAt).rgb;gGlow=vec3(0.);gLamp=smoothstep(.03,.45,uNight);float glassy=max(vFx.z,0.),worn=max(-vFx.z,0.),shine=0.;diffuseColor.rgb*=vColor.rgb;
#ifdef FACADE
 float fc=0.;if(vFac.x>.5)ink=vec3(1.);
#endif
 diffuseColor.rgb*=ink;
#ifndef LOWFI
 if(worn>.01){vec3 q=vOb;vec3 an=abs(vON);vec2 w=an.y>.7?q.xz:(an.x>an.z?q.zy:q.xy);float side=1.-smoothstep(.5,.8,an.y);
  float a=vnoise(w*.42+3.)*.6+vnoise(w*1.3+11.)*.4,b=vnoise(w*vec2(5.,6.)),st=vnoise(vec2(w.x*2.6,w.y*.19+4.))*.65+vnoise(vec2(w.x*7.,w.y*.4))*.35;
  diffuseColor.rgb*=1.+worn*((a-.5)*.26+(b-.5)*.07-side*smoothstep(.56,.86,st)*.2);
  float foot=(1.-smoothstep(0.,.35+a*2.3,q.y))*side;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.56,.47,.38),foot*min(worn,1.)*.8);
  float chip=smoothstep(0.,.03,vnoise(w*1.15+37.)*.55+vnoise(w*4.1+5.)*.45-mix(.80,.70,1.-smoothstep(.4,4.5,q.y)))*side*step(.55,worn);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.335,.25)*(.75+.5*b),chip*.8);}
#endif
#ifdef FACADE
 if(vFac.x>.5){Win w=facade(vAt,vFac.x,vFac.y,normalize(vWN),normalize(vWP-cameraPosition));fc=w.cover;float st=vnoise(vec2(vAt.x*1.7,vAt.y*.07))*.6+vnoise(vAt*vec2(.35,.5))*.4;diffuseColor.rgb*=.82+.32*st;diffuseColor.rgb=mix(diffuseColor.rgb,w.day,fc);gGlow=w.glow*fc*gLamp*1.55;shine=w.shine;}
#endif
 vec3 base=diffuseColor.rgb;float gl=vFx.x>=0.?vFx.x:-vFx.x*gLamp;gGlow+=base*gl*(vFx.x<0.&&vFx.x>-.995?vec3(1.3,.86,.5):vec3(1.));
#ifndef FACADE
 float fc=0.;
#endif
 float sn=uSnow*smoothstep(.35,.75,vUp);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.92,.98),sn);diffuseColor.rgb*=1.-.35*uWet*(1.-min(abs(vFx.x),1.))*(1.-fc);
 gGlow+=diffuseColor.rgb*vec3(1.,.56,.28)*uStreet*gLamp*(.62*exp(-max(vWP.y,0.)*.09)+.05)*(.7+.3*(1.-abs(vUp)));`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor=mix(roughness,.12,glassy);roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.38),uWet*.75);roughnessFactor=mix(roughnessFactor,.09,fc);`,
        )
        .replace('#include <metalnessmap_fragment>', `float metalnessFactor=mix(metalness,shine*.8,fc);`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=gGlow;`);
    if (cloth)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <lights_physical_pars_fragment>',
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(
          'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
          'reflectedLight.directDiffuse += ( irradiance * ( 1.0 - F ) + .62 * saturate( - dot( geometryNormal, directLight.direction ) ) * directLight.color ) * diffuseBRDF;',
        ),
      );
  });
  if (cloth || bob || ext) {
    const d = new THREE.MeshDepthMaterial();
    d.defines = { ...d.defines };
    if (cloth) d.defines.CLOTH = 1;
    if (bob) d.defines.BOB = 1;
    patch(d, pk + '|depth', s => {
      s.uniforms.uWindK = m.userData.wind;
      if (ext) Object.assign(s.uniforms, ext.uniforms);
      s.vertexShader =
        'attribute vec4 aFx;\n' +
        VERT_MOVE +
        '\n' +
        (ext ? ext.pars : '') +
        '\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          ext
            ? `vec3 mvd=position,objectNormal=normal;mat3 mm=MM;vec3 ipos=IP;${ext.move}vec3 transformed=mvd;`
            : 'vec3 transformed=position,nn=normal;moveAll(transformed,nn,MM,IP,aFx.y);',
        );
    });
    m.userData.depth = d;
  }
  if (!fresh && !atlas) mats.set(key, m);
  return m; // a banner's own picture belongs to that banner: kept here, every start gate ever built stayed in memory with both of its canvases
}
/** A texture for one special banner: draw(c, w, h). Use structMaterial({ atlas: tex, cloth: true }) and full 0..1 prints (name 'full'). */
export function bannerTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d'),
    t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const paint = () => {
    c.setTransform(1, 0, 0, 1, 0, 0);
    draw(c, w, h, { T, logo, star, circ, rays, poly, at, fonts: { TAC, DAN, CON, SEMI } });
    t.needsUpdate = true;
  };
  paint();
  loadFonts().then(paint);
  return t;
}
/** One mesh of a built geometry, shadows on. */
export function solid(geometry, material = structMaterial(), { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (material.userData.depth) m.customDepthMaterial = material.userData.depth;
  return m;
}
/** Plant many copies of a prop: InstancedField with the prop's own materials and moving shadows. Call field.update(cameras) each frame. */
export function plant(prop, items, opts = {}) {
  const f = new InstancedField({ lods: prop.lods, items, ...opts });
  f.meshes.forEach((m, i) => {
    const d = prop.lods[i].material.userData.depth;
    if (d) m.customDepthMaterial = d;
  });
  return f;
}
/** A single copy of a prop at full detail. */
export function place(prop, { x = 0, y = 0, z = 0, ry = 0, s = 1, lod = 0 } = {}) {
  const l = prop.lods[lod],
    m = solid(l.geometry, l.material);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.scale.setScalar(s);
  return m;
}
/** Make a prop from draw functions, one per detail level: prop([[drawNear, 90], [drawFar, 600]], { material, dims }). */
export function prop(levels, { material = structMaterial(), ...extra } = {}) {
  const lods = levels.map(([draw, to, mat]) => {
    const k = new PaintKit();
    draw(k);
    const g = k.build();
    return { geometry: g, material: mat || material, to, triangles: k.triangles };
  });
  const b = lods[0].geometry.boundingBox;
  return {
    lods,
    height: b.max.y,
    radius: Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z),
    dims: { w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z },
    ...extra,
  };
}
const POOL = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    fog: true,
    defines: { FOG_FADE: 1 },
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    vertexShader:
      'varying vec2 vU;varying vec3 vC;\n#include <fog_pars_vertex>\nvoid main(){vU=position.xz*2.;vC=instanceColor;vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader:
      'varying vec2 vU;varying vec3 vC;uniform float uNight,uWet;\n#include <fog_pars_fragment>\nvoid main(){float d=dot(vU,vU);float a=max(0.,1.-d);a=a*a*(.55+.45*a);a=mix(a,a*a*.75,uWet*.8);gl_FragColor=vec4(pow(vC,vec3(1.+.35*uWet))*a*smoothstep(.04,.5,uNight),1.);\n#include <fog_fragment>\n}',
  });
let poolMat = null;
/** Soft light lying on the ground at night (under street lamps, ahead of headlights). One draw call for the lot. items: [{ x, y, z, ry, rx, w, l, color, power }]; w across, l along. Pass a number instead to fill it yourself with put(). */
export class LightPools {
  constructor(items) {
    const n = typeof items === 'number' ? items : items.length;
    this.n = n;
    const g = new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(g, (poolMat ||= POOL()), Math.max(1, n));
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.count = 0;
    this.group = this.mesh;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.c = new THREE.Color();
    if (typeof items !== 'number') {
      for (const i of items)
        this.put(i.x, (i.y || 0) + 0.05, i.z, i.ry || 0, i.rx || 0, i.rz || 0, i.w ?? 9, i.l ?? 9, this.c.set(i.color || '#ffb566'), i.power ?? 0.5);
      this.done();
    }
  }
  begin() {
    this.mesh.count = 0;
    return this;
  }
  /** color: a THREE.Color, or a string such as '#ffd9a0' */
  put(x, y, z, ry, rx, rz, w, l, color, power = 1) {
    const i = this.mesh.count;
    if (i >= this.n) return;
    if (typeof color === 'string') color = this.c.set(color);
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ')), this.s.set(w, 1, l));
    this.mesh.setMatrixAt(i, this.m);
    const a = this.mesh.instanceColor.array;
    a[i * 3] = color.r * power;
    a[i * 3 + 1] = color.g * power;
    a[i * 3 + 2] = color.b * power;
    this.mesh.count = i + 1;
  }
  done() {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.visible = this.mesh.count > 0;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
const zeros = (g, names) => {
  const need = [...names].filter(([n]) => !g.attributes[n]);
  if (!need.length) return g;
  const o = new THREE.BufferGeometry();
  for (const n in g.attributes) o.setAttribute(n, g.attributes[n]);
  for (const [n, s] of need) o.setAttribute(n, new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * s), s));
  o.setIndex(g.index);
  return o;
};
/** Many different props in one draw call per material: a street of houses, a skyline, all the traffic. Each thing is culled and given its detail level on its own.
 *  const b = new Batch(); const it = b.add(house({ seed: 1 }), { x, y, z, ry, s, color }); scene.add(b.group);  then b.update(cameras) once a frame.
 *  min on an item: never finer than this level (a second row that is only seen between the houses in front).
 *  moving: true lets you change the items afterwards: x y z rx ry rz s, or q (a Quaternion) instead of the angles; visible: false hides one. brake (0..1) and turn (-1, 0, 1) work the lamps of vehicles. */
export class Batch {
  constructor({ moving = false, cast = true, receive = true, reach = 1, layer = 0, name = 'batch' } = {}) {
    Object.assign(this, { moving, cast, receive, reach, layer });
    this.group = new THREE.Group();
    this.group.name = name;
    this.group.matrixAutoUpdate = false;
    this.items = [];
    this.meshes = [];
    this.force = null;
    this.dirty = true;
    this.was = new Float32Array(6).fill(1e9);
    this.one = [null];
    this.M = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.E = new THREE.Euler(0, 0, 0, 'YXZ');
    this.V = new THREE.Vector3();
    this.S = new THREE.Vector3();
    this.K = new THREE.Color();
    this.V4 = new THREE.Vector4();
  }
  add(prop, at = {}) {
    const it = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, q: null, color: null, brake: 0, turn: 0, visible: true, ...at, prop, lod: -1, d: 0 };
    this.items.push(it);
    this.dirty = true;
    return it;
  }
  addAll(prop, items) {
    return items.map(i => this.add(prop, i));
  }
  remove(it) {
    const i = this.items.indexOf(it);
    if (i >= 0) {
      this.items.splice(i, 1);
      this.dirty = true;
    }
  }
  clear() {
    for (const m of this.meshes) {
      m.removeFromParent();
      m.dispose();
    }
    this.meshes = [];
  }
  build() {
    this.clear();
    this.dirty = false;
    const by = new Map(),
      tint = this.moving || this.items.some(i => i.color);
    for (const it of this.items) {
      const mine = new Set();
      for (const l of it.prop.lods) {
        let s = by.get(l.material);
        if (!s) by.set(l.material, (s = { geos: new Map(), n: 0 }));
        s.geos.set(l.geometry, 0);
        mine.add(s);
      }
      for (const s of mine) s.n++;
    }
    for (const [mat, s] of by) {
      let V = 0,
        I = 0;
      const names = new Map();
      for (const g of s.geos.keys()) {
        V += g.attributes.position.count;
        I += g.index.count;
        for (const n in g.attributes) names.set(n, g.attributes[n].itemSize);
      }
      const m = (s.mesh = new THREE.BatchedMesh(s.n, V, I, mat));
      m.name = this.group.name;
      m.sortObjects = false;
      m.frustumCulled = false;
      m.castShadow = this.cast;
      m.receiveShadow = this.receive;
      m.matrixAutoUpdate = false;
      m.layers.set(this.layer);
      if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth;
      for (const g of s.geos.keys()) s.geos.set(g, m.addGeometry(zeros(g, names)));
      this.group.add(m);
      this.meshes.push(m);
    }
    for (const it of this.items) {
      const ids = new Map();
      it.lod = -1;
      it.L = it.prop.lods.map(l => {
        const s = by.get(l.material),
          g = s.geos.get(l.geometry);
        if (!ids.has(s)) {
          const id = s.mesh.addInstance(g);
          s.mesh.setVisibleAt(id, false);
          if (tint) s.mesh.setColorAt(id, this.V4.set(1, 1, 1, 1));
          ids.set(s, id);
        }
        return { mesh: s.mesh, id: ids.get(s), g };
      });
      it.all = [...ids].map(([s, id]) => ({ mesh: s.mesh, id }));
      const b = it.prop.lods[0].geometry.boundingSphere;
      it.c = b.center;
      it.r = b.radius;
      this.put(it);
    }
    this.was.fill(1e9);
  }
  put(it) {
    this.M.compose(
      this.V.set(it.x, it.y, it.z),
      it.q || this.Q.setFromEuler(this.E.set(it.rx, it.ry, it.rz, 'YXZ')),
      this.S.set(it.sx ?? it.s, it.sy ?? it.s, it.sz ?? it.s),
    );
    for (const a of it.all) a.mesh.setMatrixAt(a.id, this.M);
    this.V.copy(it.c).applyMatrix4(this.M);
    it.X = this.V.x;
    it.Y = this.V.y;
    it.Z = this.V.z;
    const sig = 1 + (it.brake > 0.3 ? 1 : 0) + (it.turn < 0 ? 2 : it.turn > 0 ? 4 : 0);
    if (it.color !== it.kc || (this.moving && sig !== it.ks)) {
      it.kc = it.color;
      it.ks = sig;
      this.K.set(it.color || '#fff');
      for (const a of it.all) a.mesh.setColorAt(a.id, this.V4.set(this.K.r, this.K.g, this.K.b, sig));
    }
  }
  update(cams) {
    if (this.dirty) this.build();
    if (!Array.isArray(cams)) {
      this.one[0] = cams;
      cams = this.one;
    }
    const n = cams.length,
      w = this.was;
    let same = !this.moving;
    for (let i = 0; i < n; i++) {
      const e = cams[i].matrixWorld.elements;
      for (let j = 0; j < 3; j++)
        if (Math.abs(e[12 + j] - w[i * 3 + j]) > 2) {
          w[i * 3 + j] = e[12 + j];
          same = false;
        }
    }
    if (same) return;
    for (const it of this.items) {
      if (this.moving) this.put(it);
      let d = 1e18;
      for (let i = 0; i < n; i++) {
        const e = cams[i].matrixWorld.elements,
          x = e[12] - it.X,
          y = e[13] - it.Y,
          z = e[14] - it.Z;
        d = Math.min(d, x * x + y * y + z * z);
      }
      d = it.d = Math.max(0, Math.sqrt(d) - it.r * it.s * 0.6);
      let L = -1;
      const P = it.prop.lods;
      if (it.visible) {
        if (this.force != null) L = Math.min(this.force, P.length - 1);
        else
          for (let i = 0; i < P.length; i++)
            if (d < (P[i].to ?? 1e9) * this.reach) {
              L = Math.min(P.length - 1, Math.max(i, it.min || 0));
              break;
            }
      }
      if (L === it.lod) continue;
      const a = it.L[it.lod],
        b = it.L[L];
      it.lod = L;
      if (a && (!b || a.mesh !== b.mesh)) a.mesh.setVisibleAt(a.id, false);
      if (b) {
        b.mesh.setGeometryIdAt(b.id, b.g);
        b.mesh.setVisibleAt(b.id, true);
      }
    }
  }
  dispose() {
    this.clear();
    this.group.removeFromParent();
  }
}
