// The postcard: a printed card with a photograph in it. Seven worlds, seven designs, all cut from the same blocks as the interface.
//   cardFacts({ world, driver, date })     -> everything that is written on the card
//   cardLayout(world, tall)                -> { size: [w, h], window: [x, y, w, h], room: [x, y, w, h] } in card units
//                                             window: where the photograph shows. room: the part of it where the car can stand clear of stamp and name
//   drawCard(ctx, width, facts, tall)      -> prints the card. The window for the photograph is left open
// A card is 150 x 100 units, or 100 x 150 on a tall screen. Nothing here knows about three.js: any canvas will do.
import { WORLDS } from '../world/info.js';
import { inks, emblemOf } from '../ui/kanga.js';
import { Print, paint, poly, rect, ell, ring, star, curve, limb, xf, T } from '../ui/prints/pen.js';
import { PINDO } from '../ui/prints/borders.js';
import { baobab, elephant, flamingo, groundsel, sunbird } from '../ui/prints/emblems.js';

const TAU = Math.PI * 2,
  PI = Math.PI;
const DISPLAY = '400 #px "Tac One"',
  BUS = '400 #px "Danfo"',
  PLAIN = '600 #px "Barlow Semi Condensed"',
  HEAVY = '800 #px "Barlow Semi Condensed"';
const CREAM = '#FBF1DC'; // card: a little warmer than the paper white of the prints
const EDGE = 4.6; // the cream border, in card units
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const face = (font, size) => font.replace('#', size);
const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const path = (...d) => new Path2D(d.flat(9).join(''));
const polar = (x, y, r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
/** Our own dice, so a card comes out the same each time it is printed. */
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---- what is written on it ---- */

/** A name for a card: letters only, and never longer than the card can carry. Empty when there is none. */
export const cleanName = name =>
  String(name ?? '')
    .replace(/[^\p{L}\p{M} ]/gu, '')
    .replace(/ +/g, ' ')
    .trim()
    .slice(0, 16)
    .trim();

const LINE = {
  pwani: 'Where the road begins',
  nyika: 'Elephants have right of way',
  jiji: 'Every light is there twice',
  ziwa: 'A million flamingos',
  moto: 'The river is not water',
  kilele: 'Snow on the equator',
  nyota: 'Everyone is invited',
};
/** The value of the stamp climbs with the road, in the steps of real coins and notes. */
const VALUE = { pwani: 5, nyika: 10, ziwa: 20, jiji: 40, moto: 50, kilele: 100, nyota: 200 };

export function cardFacts({ world = 'pwani', driver = '', date = new Date() } = {}) {
  const w = WORLDS[world] || WORLDS.pwani;
  return {
    id: w.id,
    name: w.name,
    meaning: w.meaning,
    alt: w.alt,
    line: LINE[w.id],
    value: VALUE[w.id],
    driver: cleanName(driver),
    day: `${date.getDate()} ${MONTHS[date.getMonth()]}`,
    year: String(date.getFullYear()),
    file: `turbo-dash-${w.id}.jpg`,
  };
}

/* ---- the print shop: a canvas in card units and the tools to work on it ---- */

class Press {
  constructor(ctx, width, facts, tall) {
    this.ctx = ctx;
    this.facts = facts;
    this.tall = tall;
    this.W = tall ? 100 : 150;
    this.H = tall ? 150 : 100;
    this.u = width / this.W; // pixels in one card unit
    this.K = { ...inks(facts.id), cream: CREAM };
  }
  colour(ink) {
    return this.K[ink] || ink;
  }

  /** Print path data in one ink. */
  fill(ink, ...d) {
    this.ctx.fillStyle = this.colour(ink);
    this.ctx.fill(path(...d));
    return this;
  }

  /** Print a drawing: build(p) fills a Print. slip: how far the plates miss each other. rim: a cut-out edge, so it stands clear of the photograph. */
  print(build, { x = 0, y = 0, s = 1, r = 0, flip = 1, slip = 0.14, rim = 0, rimInk = 'cream' } = {}) {
    const p = new Print(),
      m = T(x, y, s, r, flip),
      c = this.ctx;
    build(p);
    if (rim) {
      c.save();
      c.transform(...m);
      c.lineJoin = c.lineCap = 'round';
      c.lineWidth = (rim * 2) / s;
      c.strokeStyle = this.colour(rimInk);
      for (const [, d] of p.L) c.stroke(path(d));
      c.restore();
    }
    paint(c, p, this.K, m, slip);
    return this;
  }

  /** One line of words. max: the widest it may be. Returns its width. */
  text(words, x, y, size, { ink = 'ink', font = DISPLAY, align = 'left', max = 0, r = 0 } = {}) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.font = face(font, size);
    c.textBaseline = 'alphabetic';
    c.textAlign = align;
    let w = c.measureText(words).width;
    if (max && w > max) {
      size *= max / w;
      w = max;
      c.font = face(font, size);
    }
    c.fillStyle = this.colour(ink);
    c.fillText(words, 0, 0);
    c.restore();
    return w;
  }
  plain(words, x, y, size, o = {}) {
    return this.text(words, x, y, size, { ...o, font: PLAIN });
  }

  /** How wide these words are. */
  width(words, size, font = DISPLAY) {
    const c = this.ctx;
    c.save();
    c.font = face(font, size);
    const w = c.measureText(words).width;
    c.restore();
    return w;
  }

  /** The size at which these words are exactly w wide. */
  sizeFor(words, w, font = DISPLAY) {
    const c = this.ctx;
    c.save();
    c.font = face(font, 100);
    const k = c.measureText(words).width / 100;
    c.restore();
    return w / k;
  }

  /** The name of the place: letters with a picture printed inside them, over a second plate that slipped.
   *  inside(press, w, size) prints in the letters' own space: 0,0 is the left end of the baseline, y runs down. */
  letters(words, x, y, w, { ink = 'paper', shade = 'ink', drop = [0.045, 0.05], font = DISPLAY, edge = 0, inside = null, r = 0 } = {}) {
    const size = this.sizeFor(words, w, font),
      pad = size * 0.16,
      up = size * 1.5,
      u = this.u,
      m = this.ctx;
    const layer = canvas((w + pad * 2) * u, (up + size * 0.4) * u),
      c = layer.getContext('2d');
    c.scale(u, u);
    c.translate(pad, up);
    c.font = face(font, size);
    c.textBaseline = 'alphabetic';
    c.fillStyle = this.colour(ink);
    c.fillText(words, 0, 0);
    if (inside) {
      c.globalCompositeOperation = 'source-atop';
      this.ctx = c;
      inside(this, w, size);
      this.ctx = m;
    }
    m.save();
    m.translate(x, y);
    m.rotate(r);
    m.font = face(font, size);
    m.textBaseline = 'alphabetic';
    m.lineJoin = 'round';
    if (shade) {
      const steps = Math.max(1, Math.ceil((Math.hypot(...drop) * size * u) / 2)); // close enough together to join into one solid block
      m.fillStyle = m.strokeStyle = this.colour(shade);
      m.lineWidth = size * edge * 2;
      for (let i = steps; i >= 0; i--) {
        const dx = (drop[0] * size * i) / steps,
          dy = (drop[1] * size * i) / steps;
        if (edge) m.strokeText(words, dx, dy);
        m.fillText(words, dx, dy);
      }
    }
    m.drawImage(layer, -pad, -up, layer.width / u, layer.height / u);
    m.restore();
    return size;
  }

  /** The world's border as a strip: the hem lies on the line, the pattern grows to the right of the way it runs. */
  hem(x, y, length, depth, turn = 0) {
    const S = PINDO[this.facts.id] || PINDO.farasi,
      k = depth / 100,
      n = Math.max(1, Math.round(length / (S.tile.w * k))),
      step = length / n,
      c = this.ctx;
    const strip = new Print(); // every tile of one ink in one path, so no seams show between them
    for (const [ink, d, mirrored] of S.tile.L) strip.L.push([ink, each(n, i => xf(d, T(i * S.tile.w))).join(''), mirrored]);
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.beginPath();
    c.rect(0, 0, length, depth);
    c.clip();
    paint(c, strip, this.K, [step / S.tile.w, 0, 0, k, 0, 0], 0.08);
    c.restore();
    return this;
  }
  /** The same border bent round a circle, hem outside. */
  hemArc(cx, cy, R, depth, a0, a1) {
    const S = PINDO[this.facts.id] || PINDO.farasi,
      k = depth / 100,
      n = Math.max(1, Math.round(((a1 - a0) * R) / (S.tile.w * k))),
      turn = (a1 - a0) / n / S.tile.w;
    for (let i = 0; i < n; i++) {
      const from = a0 + (i * (a1 - a0)) / n;
      const bend = d =>
        d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) =>
          polar(cx, cy, R - y * k, from + x * turn)
            .map(v => v.toFixed(3))
            .join(' '),
        );
      for (const [ink, d] of S.tile.L) this.fill(ink, bend(d));
    }
    return this;
  }

  /** Words bent round a circle. a: the middle of the words. inner: they stand inside the circle and read along the bottom. */
  round(words, x, y, R, a, size, { ink = 'ink', font = DISPLAY, inner = false } = {}) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.fillStyle = this.colour(ink);
    c.font = face(font, size);
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const gap = size * 0.08,
      W = [...words].map(q => c.measureText(q).width + gap);
    let at = -W.reduce((s, q) => s + q, 0) / 2;
    [...words].forEach((q, i) => {
      const t = (at + W[i] / 2) / R;
      at += W[i];
      c.save();
      c.rotate(inner ? a - t - PI / 2 : a + t + PI / 2);
      c.translate(0, inner ? R : -R);
      c.fillText(q, 0, 0);
      c.restore();
    });
    c.restore();
    return this;
  }

  /** Leave a hole for the photograph. */
  open(...d) {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.fill(path(...d));
    c.restore();
    return this;
  }

  /** Speckle and fibre: paper shows through the ink, ink sits unevenly on paper. Only where something is printed. */
  grain() {
    const c = this.ctx,
      p = c.createPattern(grainTile(), 'repeat');
    p.setTransform(new DOMMatrix([this.u / 16, 0, 0, this.u / 16, 0, 0]));
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = p;
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.restore();
  }
}

let tile = null;
/** 32 units of printed card, at 16 pixels to the unit. */
function grainTile() {
  if (tile) return tile;
  const n = 512,
    c = (tile = canvas(n, n)),
    x = c.getContext('2d'),
    r = dice(11);
  for (let i = 0; i < 5200; i++) {
    x.fillStyle = r() < 0.55 ? `rgba(255,248,228,${0.05 + r() * 0.13})` : `rgba(40,20,30,${0.02 + r() * 0.06})`;
    const s = 0.8 + r() * 1.5;
    x.fillRect(r() * n, r() * n, s, s);
  }
  for (let i = 0; i < 70; i++) {
    x.fillStyle = `rgba(255,246,222,${0.2 + r() * 0.35})`;
    const s = 0.8 + r() * 1.8;
    x.beginPath();
    x.ellipse(r() * n, r() * n, s, s * (0.5 + r() * 0.5), r() * 3, 0, TAU);
    x.fill();
  }
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU,
      l = 6 + r() * 16,
      px = r() * n,
      py = r() * n;
    x.strokeStyle = `rgba(90,60,40,${0.05 + r() * 0.08})`;
    x.beginPath();
    x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + 2, py + Math.sin(a) * l * 0.5 - 2, px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  return c;
}

/* ---- stamp and postmark ---- */

/** A shape torn along its perforations: every side of the polygon gets a row of small round bites. Points run clockwise. */
function torn(points, gap = 1.9, bite = 0.56) {
  const p = new Path2D();
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(3, Math.round(L / gap));
    const ux = (b[0] - a[0]) / L,
      uy = (b[1] - a[1]) / L,
      t = Math.atan2(uy, ux);
    if (i) p.lineTo(...a);
    else p.moveTo(...a);
    for (let j = 0; j < n; j++) {
      const q = ((j + 0.5) * L) / n;
      p.arc(a[0] + ux * q, a[1] + uy * q, bite, t + PI, t, true);
    }
  });
  p.closePath();
  return p;
}
const box = (w, h) => [
  [-w / 2, -h / 2],
  [w / 2, -h / 2],
  [w / 2, h / 2],
  [-w / 2, h / 2],
];
/** ground: the colour behind the emblem. on: the lettering. */
const STAMP = {
  pwani: { ground: 'a', on: 'paper' },
  nyika: { ground: 'a', on: 'c' },
  ziwa: { ground: 'b', on: 'ink' },
  jiji: { ground: 'a', on: 'paper' },
  moto: { ground: 'a', on: 'ink' },
  kilele: { ground: 'b', on: 'ink' },
  nyota: { ground: 'ink', on: 'b' },
};
/** The stamp, h units high, around x, y. */
function stamp(P, x, y, h, r = 0) {
  const c = P.ctx,
    S = STAMP[P.facts.id],
    w = h * 0.8,
    k = h / 30,
    iw = w - 3.4 * k,
    ih = h - 3.4 * k,
    R = iw * 0.46;
  c.save();
  c.translate(x, y);
  c.rotate(r);
  c.save();
  c.translate(0.4, 0.5);
  c.fillStyle = 'rgba(20,12,30,.3)';
  c.fill(torn(box(w, h)));
  c.restore();
  c.fillStyle = '#FFFBF0';
  c.fill(torn(box(w, h)));
  P.fill(S.ground, rect(-iw / 2, -ih / 2, iw, ih));
  paint(c, emblemOf(P.facts.id), P.K, T(0, 0.3 * k, R / 100), 0.1);
  P.text('Kenya', -iw / 2 + 1.1 * k, -ih / 2 + 3.6 * k, 4 * k, { ink: S.on, font: HEAVY });
  P.text(String(P.facts.value), iw / 2 - 1.1 * k, ih / 2 - 1.2 * k, 4.9 * k, { ink: S.on, font: HEAVY, align: 'right' });
  P.plain('Shilingi', -iw / 2 + 1.1 * k, ih / 2 - 1.2 * k, 3 * k, { ink: S.on });
  c.restore();
}

/** Lines that cancel the stamp, in the pattern of the place. Each draws one stroke of length L from 0,0 to the left. */
const CANCEL = {
  pwani: (c, L) => {
    for (let x = 0; x < L; x += 0.5) c.lineTo(-x, Math.sin(x * 0.62) * 0.75);
  },
  nyika: (c, L) => {
    for (let i = 0; i * 1.7 < L; i++) c.lineTo(-i * 1.7, i % 2 ? 0.85 : -0.85);
  },
  jiji: (c, L) => {
    for (const [a, b] of [
      [0, 0.3],
      [0.36, 0.52],
      [0.58, 1],
    ]) {
      c.moveTo(-L * a, 0);
      c.lineTo(-L * b, 0);
    }
  },
  ziwa: (c, L) => {
    for (let x = 0; x < L; x += 0.5) c.lineTo(-x, Math.sin(x * 0.3) * 0.5);
  },
  moto: (c, L) => {
    for (let i = 0; i * 3 < L; i++) {
      c.lineTo(-i * 3, 0.4);
      c.lineTo(-i * 3 - 1.2, -1);
    }
  },
  kilele: (c, L) => {
    for (let i = 0; i * 2.4 < L; i++) c.lineTo(-i * 2.4, i % 2 ? (i % 4 === 1 ? -1.4 : -0.5) : 0.5);
  },
  nyota: (c, L) => {
    for (let x = 1; x < L; x += 1.9) {
      c.moveTo(-x, 0);
      c.arc(-x, 0, 0.26, 0, TAU);
    }
  },
};
/** The round mark of the post office, struck by hand: uneven ink, a little crooked.
 *  Strike it level with the middle of the stamp: the ring then crosses the emblem, and not the small words above and below it. */
function postmark(P, x, y, R, r = 0, { ink = '#1B1530', tail = 30, right = false } = {}) {
  const u = P.u,
    pad = 2,
    f = P.facts,
    m = P.ctx,
    layer = canvas((tail + R * 2 + pad * 2) * u, (R + pad) * 2 * u),
    c = layer.getContext('2d');
  const left = right ? -R : -tail - R,
    wide = tail + R * 2;
  c.scale(u, u);
  c.translate(pad - left, R + pad);
  c.fillStyle = c.strokeStyle = ink;
  P.ctx = c;
  c.lineWidth = R * 0.075;
  c.beginPath();
  c.arc(0, 0, R * 0.96, 0, TAU);
  c.stroke();
  c.lineWidth = R * 0.035;
  c.beginPath();
  c.arc(0, 0, R * 0.6, 0, TAU);
  c.stroke();
  P.round(f.name, 0, 0, R * 0.685, -PI / 2, R * 0.27, { ink, font: HEAVY }).round('Kenya', 0, 0, R * 0.87, PI / 2, R * 0.27, {
    ink,
    font: HEAVY,
    inner: true,
  });
  P.fill(ink, star(-R * 0.78, 0, 5, R * 0.11, R * 0.05), star(R * 0.78, 0, 5, R * 0.11, R * 0.05));
  P.text(f.day, 0, R * 0.03, R * 0.37, { ink, font: HEAVY, align: 'center' });
  P.text(f.year, 0, R * 0.36, R * 0.32, { ink, font: HEAVY, align: 'center' });
  c.lineWidth = R * 0.085;
  c.lineJoin = 'round';
  // five lines that cancel the stamp, unless there is no room for them
  for (let i = 0; i < 5 && tail > 0; i++) {
    c.save();
    c.scale(right ? -1 : 1, 1);
    c.translate(-R * 1.02, (i - 2) * R * 0.36);
    c.beginPath();
    CANCEL[f.id](c, tail - Math.abs(i - 2) * 1.5);
    c.stroke();
    c.restore();
  }
  // the rubber never touches everywhere
  c.globalCompositeOperation = 'destination-out';
  const q = dice(977);
  for (let i = 0; i < wide * 10.5; i++) {
    c.globalAlpha = 0.25 + q() * 0.6;
    c.beginPath();
    c.arc(left + q() * wide, (q() * 2 - 1) * R, 0.05 + q() * 0.17, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < wide / 5.5; i++) {
    const gx = left + q() * wide,
      gy = (q() * 2 - 1) * R,
      gr = R * (0.35 + q() * 0.5),
      g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, 'rgba(0,0,0,.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  P.ctx = m;
  m.save();
  m.translate(x, y);
  m.rotate(r);
  m.globalAlpha = 0.86;
  m.drawImage(layer, left - pad, -R - pad, layer.width / u, layer.height / u);
  m.restore();
}

/* ---- the seven cards ---- */

const DESIGN = {};

/** Pwani. The tide has come up into the picture, and the name of the coast stands in it up to its knees. */
DESIGN.pwani = {
  wide: { window: [EDGE, EDGE, 150 - EDGE * 2, 80], room: [26, 24, 66, 34] },
  tall: { window: [EDGE, EDGE, 100 - EDGE * 2, 124], room: [12, 64, 66, 36] },
  print(P) {
    const { W, H, tall, facts } = P,
      sea = H - 18,
      s = tall ? 0.3 : 0.34;
    // big waves roll in from the left: the wave of the coast's own border
    const WAVE = curve([
      [-4, 0, 1],
      [14, -7],
      [29, -21],
      [41, -38],
      [54, -50],
      [69, -54],
      [83, -49],
      [90, -36],
      [87, -23],
      [76, -17],
      [65, -22],
      [62, -32, 1],
      [68, -27],
      [76, -25],
      [82, -30],
      [82, -37],
      [77, -43],
      [68, -44],
      [59, -39],
      [53, -28],
      [54, -15],
      [63, -5],
      [96, 2, 1],
      [96, 60, 1],
      [-4, 60, 1],
    ]);
    const roll = (y, build) =>
      P.print(p => {
        for (let x = -8 - 96 * s; x < W + 20; x += 96 * s) p.at(x, y, s, 0, () => build(p));
      });
    roll(sea - 1.1, p => p.ink('paper', WAVE));
    roll(sea + 0.5, p => {
      p.ink('a', WAVE).ink(
        'paper',
        limb(
          [
            [17, -2],
            [33, -14],
            [44, -30],
            [55, -42],
          ],
          [0, 3.4, 3.4, 0],
          { cap: 'flat' },
        ),
        limb(
          [
            [2, 6],
            [26, 0],
            [44, -8],
          ],
          [0, 2.4, 0],
          { cap: 'flat' },
        ),
      );
      p.ink('paper', ell(94, -50, 2.6), ell(98, -40, 1.8), ell(90, -58, 1.6));
    });
    // the name, standing in the water
    const x = tall ? 7 : 9,
      w = tall ? 61 : 76; // upright, the flag with the height needs room beside the name
    P.letters(facts.name, x, H - 13.6, w, {
      edge: 0.03,
      inside: (q, lw, size) => {
        const n = 11,
          r = lw / n / 2;
        q.fill(
          'b',
          rect(-2, -size * 0.17, lw + 4, size * 0.4),
          each(n + 1, i => ell(i * r * 2, -size * 0.17, r)),
        );
      },
    });
    // deep water in front of the letters
    const row = (y, r, ink, shift) =>
      P.fill(
        ink,
        each(Math.ceil(W / r / 2) + 2, i => {
          const a = shift - r * 2 + i * r * 2;
          return curve([
            [a, y + 3, 1],
            [a, y, 1],
            [a + r * 0.95, y - r * 0.82],
            [a + r * 2, y, 1],
            [a + r * 2, y + 3, 1],
          ]);
        }),
      );
    row(H - 15.1, 3.3, 'paper', 0);
    row(H - 14.5, 3.3, 'ink', 0);
    P.fill('ink', rect(0, H - 14.7, W, 15));
    P.hem(W, H, W, 6, PI);
    P.plain(facts.line, x, H - 8.4, 4.2, { ink: 'paper' });
    if (facts.driver) P.text(`From ${facts.driver}`, W - EDGE - 2, H - 8.3, 5, { ink: 'b', align: 'right', max: tall ? 38 : 60 });
    // a tide gauge: here the road begins, at nothing at all
    const gx = tall ? 91 : 128,
      gy = H - 14;
    P.fill('ink', rect(gx - 1.9, gy - 38, 3.8, 38)).fill('paper', rect(gx - 1.3, gy - 37.4, 2.6, 37.4));
    P.fill(
      'b',
      each(7, i => rect(gx - 1.3, gy - 35 + i * 5.2, 2.6, 2.6)),
    ).fill(
      'ink',
      each(12, i => rect(gx + 0.1, gy - 36 + i * 2.6, 1.2, 0.35)),
    );
    P.fill(
      'ink',
      poly([
        [gx - 18, gy - 13.4],
        [gx - 1.9, gy - 13.4],
        [gx - 1.9, gy - 3.8],
        [gx - 18, gy - 3.8],
        [gx - 15.4, gy - 8.6],
      ]),
    );
    P.text(facts.alt, gx - 3.4, gy - 5.8, P.sizeFor(facts.alt, 10.4), { ink: 'paper', align: 'right' });
  },
  post(P) {
    const { W, tall } = P;
    stamp(P, W - 17, 19, 28, 0.07);
    postmark(P, W - 33, 20, 9.6, -0.16, { tail: tall ? 12 : 17 });
  },
};

/** Nyika. A baobab in front of a sun so large that it leaves the card, and a family of elephants walking home under the picture. */
DESIGN.nyika = {
  wide: { window: [EDGE, EDGE, 150 - EDGE * 2, 74], room: [73, 31, 62, 26] },
  tall: { window: [EDGE, EDGE, 100 - EDGE * 2, 116], room: [8, 38, 84, 30] },
  print(P) {
    const { W, H, tall, facts } = P,
      floor = H - (tall ? 31 : 25),
      [sx, sy, R] = tall ? [16, 97, 22] : [24, 38, 32];
    // the sun, cut round with teeth
    P.fill('cream', ell(sx, sy, R + 4.2))
      .fill('a', star(sx, sy, 46, R + 3.4, R - 0.4))
      .fill('b', ell(sx, sy, R - 1));
    P.fill(
      'a',
      ring(sx, sy, R - 3, R - 4.2),
      each(36, i => ell(...polar(sx, sy, R - 6.4, (i * TAU) / 36), 0.75)),
    );
    // the ground
    const hill = d => [
      [0, floor + d],
      [W * 0.4, floor + 0.7 + d],
      [W * 0.7, floor - 0.5 + d],
      [W, floor + 0.4 + d],
      [W, H],
      [0, H],
    ];
    P.fill('cream', poly(hill(-1.1))).fill('a', poly(hill(0)));
    const tuft = (x, k) =>
      P.fill(
        'ink',
        each(5, i =>
          limb(
            [
              [x + (i - 2) * 0.9 * k, floor + 0.9],
              [x + (i - 2) * 1.5 * k, floor + 0.9 - (3.4 - Math.abs(i - 2) * 0.8) * k],
            ],
            [0.7 * k, 0.1],
            { cap: 'flat' },
          ),
        ),
      );
    for (const [x, k] of tall
      ? [
          [3, 1],
          [47, 0.8],
          [58, 1],
          [97, 0.9],
        ]
      : [
          [3, 1],
          [52, 0.9],
          [60, 1.1],
          [82, 0.8],
          [147, 1],
        ])
      tuft(x, k);
    const ts = tall ? 0.3 : 0.455;
    P.print(p => baobab(p, 'ink', 'ink', 'b'), { x: sx + (tall ? 3 : 3), y: floor - 65 * ts, s: ts });
    for (const [x, k] of tall
      ? [
          [88, 0.27],
          [66, 0.17],
        ]
      : [
          [137, 0.32],
          [113, 0.23],
          [97, 0.15],
        ])
      P.print(p => elephant(p, 0, 0, 1, 'ink', 'b'), { x, y: floor + 0.8, s: k, rim: 0.5 });
    // the name on the red earth
    P.hem(W, H, W, 6.6, PI);
    P.letters(facts.name, tall ? 7 : 8, H - (tall ? 15.6 : 10.4), tall ? 82 : 70, {
      ink: 'c',
      edge: 0.02,
      inside: (q, lw, size) => {
        q.fill(
          'b',
          rect(-1, -size * 0.1, lw + 2, size * 0.5),
          each(15, i =>
            poly([
              [((i - 0.5) * lw) / 14, -size * 0.09],
              [(i * lw) / 14, -size * 0.27],
              [((i + 0.5) * lw) / 14, -size * 0.09],
            ]),
          ),
        );
      },
    });
    if (tall) {
      P.text(facts.alt, W - 6.4, H - 9.2, 5.4, { ink: 'b', align: 'right' });
      if (facts.driver) P.text(`From ${facts.driver}`, 53, H - 9.2, 4.2, { ink: 'c', max: 25 });
    } else {
      P.plain(facts.line, W - 6.4, H - 18.4, 3.6, { ink: 'c', align: 'right' });
      P.text(facts.alt, W - 6.4, H - 9.8, 7.2, { ink: 'b', align: 'right' });
      if (facts.driver) P.text(`From ${facts.driver}`, 88, H - 9.8, 5, { ink: 'c', max: 33 });
    }
  },
  post(P) {
    const { W, tall } = P;
    stamp(P, W - 16.5, 19.5, 28, -0.06);
    postmark(P, W - 33, 25, 9.6, 0.1, { tail: tall ? 12 : 17 });
  },
};

/** Jiji. The picture is what you see through the windscreen of a matatu, and everything the owner is proud of is painted round it. */
DESIGN.jiji = {
  wide: { window: [9, 12, 132, 66], room: [16, 43, 68, 27] },
  tall: { window: [6.6, 13, 86.8, 98], room: [14, 66, 72, 28] },
  /** The glass, `grow` units larger all round. */
  glass(tall, grow = 0) {
    const [x, y, w, h] = tall ? this.tall.window : this.wide.window,
      lean = tall ? 4 : 7,
      g = grow,
      q = 5;
    const L = x + lean - g,
      R = x + w - lean + g,
      T0 = y - g,
      l = x - g,
      r = x + w + g,
      B = y + h + g;
    return curve([
      [L + q, T0, 1],
      [R - q, T0, 1],
      [R - 0.6, T0 + 1.4],
      [R + 1, T0 + q, 1],
      [r - 0.4, B - q, 1],
      [r - 1, B - 1],
      [r - q, B, 1],
      [l + q, B, 1],
      [l + 1, B - 1],
      [l + 0.4, B - q, 1],
      [L - 1, T0 + q, 1],
      [L + 0.6, T0 + 1.4],
    ]);
  },
  print(P) {
    const { W, H, tall, facts } = P,
      c = P.ctx,
      [gx, gy, gw, gh] = tall ? this.tall.window : this.wide.window,
      foot = gy + gh,
      both = fn => {
        fn(-1);
        fn(1);
      };
    P.fill('cream', rect(0, 0, W, H));
    // mirrors stick out over the edge of the card
    both(q => {
      const x = W / 2 + q * (W / 2 - 3.4),
        y = gy + gh * 0.3;
      P.fill(
        'ink',
        limb(
          [
            [x - q * 3, y - 5],
            [x, y - 3.4],
          ],
          1.6,
        ),
        curve([
          [x - 3, y - 4, 1],
          [x + 3, y - 4, 1],
          [x + 3.1, y + 10],
          [x + 2.4, y + 11, 1],
          [x - 2.4, y + 11, 1],
          [x - 3.1, y + 10],
        ]),
      );
      P.fill('b', rect(x - 2, y - 2.6, 4, 12)).fill(
        'paper',
        poly([
          [x - 1.6, y + 1.5],
          [x + 1.6, y - 1.8],
          [x + 1.6, y + 0.6],
          [x - 1.6, y + 4],
        ]),
      );
    });
    // the body: flat paint and loud stripes
    const body = g =>
      curve([
        [7 + g, 9],
        [12 + g, 3.6 + g, 1],
        [W - 12 - g, 3.6 + g, 1],
        [W - 7 - g, 9],
        [W - 4.2 - g, foot - 4],
        [W - 4 - g, H - 8, 1],
        [W - 7 - g, H - 4 - g, 1],
        [7 + g, H - 4 - g, 1],
        [4 + g, H - 8, 1],
        [4.2 + g, foot - 4],
      ]);
    P.fill('ink', body(0));
    c.save();
    c.clip(path(body(1.1)));
    P.fill('a', rect(0, 0, W, H));
    both(q => {
      const X = v => W / 2 + q * (v - W / 2),
        dash = (k, a, b) =>
          P.fill(
            k,
            poly([
              [X(0), a],
              [X(gx + 3), a + 14],
              [X(W * 0.3), a + 18],
              [X(W * 0.37), a + 15],
              [X(W * 0.35), b + 15],
              [X(W * 0.3), b + 18],
              [X(gx + 3), b + 14],
              [X(0), b],
            ]),
          );
      const t = foot - (tall ? 10 : 15);
      dash('ink', t, t + 5);
      dash('b', t + 1, t + 4);
      dash('c', t + 5.6, t + 7.4);
    });
    c.restore();
    P.hem(W - 4, H - 4, W - 8, tall ? 8 : 5.4, PI);
    P.fill('ink', this.glass(tall, 2.6)).fill('b', this.glass(tall, 1.5)).fill('ink', this.glass(tall, 0.9)).open(this.glass(tall));
    // the sun strip, the name on it, and a string of bulbs
    const strip = tall ? 15 : 13.6,
      n = tall ? 13 : 21,
      nw = tall ? 43 : 52,
      nx = tall ? 12.6 : 17;
    c.save();
    c.clip(path(this.glass(tall, 0.4)));
    P.fill('ink', rect(0, gy - 2, W, strip + 2)).fill('c', rect(0, gy + strip, W, 0.7));
    c.restore();
    P.fill(
      'ink',
      limb(
        [
          [gx + 7, gy + strip + 0.8],
          [W / 2, gy + strip + 1.9],
          [gx + gw - 7, gy + strip + 0.8],
        ],
        0.35,
      ),
    );
    for (let i = 0; i < n; i++) P.fill(['b', 'c', 'paper'][i % 3], ell(gx + 10 + (i * (gw - 20)) / (n - 1), gy + strip + 2.8, 0.95));
    P.letters(facts.name, nx, gy + strip - 1.7, nw, {
      font: BUS,
      ink: 'b',
      shade: 'a',
      drop: [0.05, 0.06],
      inside: (q, lw, s) => q.fill('c', rect(0, -s * 0.24, lw, s)).fill('paper', rect(0, -s * 0.3, lw, s * 0.06)),
    });
    // lying down, a star and the line. Upright, that end of the strip belongs to the postmark
    if (!tall) {
      P.fill('c', star(nx + nw + 6.4, gy + strip / 2 - 0.3, 5, 3.4, 1.5));
      P.plain(facts.line, nx + nw + 12.4, gy + strip / 2 + 1.1, 4.2, { ink: 'paper' });
    }
    // wipers, headlights, number plate
    for (const [a, b] of tall
      ? [
          [44, 14],
          [78, 48],
        ]
      : [
          [70, 26],
          [122, 78],
        ])
      P.fill(
        'ink',
        limb(
          [
            [a, foot + 1.6],
            [a - 6, foot - 3],
            [b, foot - 6.4],
          ],
          [1.5, 1, 0.8],
        ),
        ell(a, foot + 1.6, 1.5),
      );
    const hy = tall ? foot + 13 : foot + 9.6,
      hr = tall ? 8 : 5.4,
      pw = tall ? 42 : 38,
      ph = 9,
      py = tall ? foot + 6 : foot + 3.9;
    both(q => {
      const x = W / 2 + q * (W / 2 - (tall ? 16 : 17));
      P.fill('ink', ell(x, hy, hr + 1.3))
        .fill('paper', ell(x, hy, hr))
        .fill('b', star(x, hy, 8, hr * 0.84, hr * 0.36))
        .fill('ink', ell(x, hy, hr * 0.16));
    });
    P.fill('ink', rect(W / 2 - pw / 2 - 0.8, py - 0.8, pw + 1.6, ph + 1.6))
      .fill('#FFC83D', rect(W / 2 - pw / 2, py, pw, ph))
      .text(facts.alt, W / 2, py + 7.1, 7.6, { align: 'center', max: pw - 5 });
    if (tall) P.plain(facts.line, W / 2, foot + 21.6, 4.2, { ink: 'paper', align: 'center' });
    // somebody's sticker on the glass
    if (facts.driver) {
      c.save();
      c.translate(gx + 9, tall ? foot - 9.4 : gy + strip + 11.4);
      c.rotate(-0.05);
      const w = P.width(`From ${facts.driver}`, 4.8);
      P.fill('paper', rect(-2.4, -5.4, w + 4.8, 8.2))
        .fill('c', rect(-1.6, -4.6, w + 3.2, 6.6))
        .text(`From ${facts.driver}`, 0, 0, 4.8);
      c.restore();
    }
  },
  post(P) {
    const { W, tall } = P,
      ink = '#F6EBD2';
    if (tall) {
      // on the dark sun strip the date can be read, whatever the city is doing behind the glass
      stamp(P, W - 21.5, 26.5, 24, 0.05);
      postmark(P, W - 36.5, 21, 7, -0.12, { tail: 0, ink });
    } else {
      stamp(P, W - 25.4, 44.6, 26, 0.05);
      postmark(P, W - 40.6, 51.4, 9, -0.12, { tail: 15, ink });
    }
  },
};

/** Ziwa. Still water: two flamingos wade out of the photograph, and the name lies upside down under itself. */
DESIGN.ziwa = {
  wide: { window: [EDGE, EDGE, 150 - EDGE * 2, 68], room: [32, 35, 58, 24] },
  tall: { window: [EDGE, EDGE, 100 - EDGE * 2, 112], room: [6, 60, 48, 40] },
  print(P) {
    const { W, H, tall, facts } = P,
      shore = H - 28,
      c = P.ctx,
      x = tall ? 8 : 10,
      w = tall ? 54 : 62;
    P.fill('b', rect(EDGE, shore, W - EDGE * 2, 19)).fill('cream', rect(EDGE, shore - 0.5, W - EDGE * 2, 0.5));
    // the name and its reflection, broken by the water
    const line = shore + 6.6,
      size = P.sizeFor(facts.name, w);
    c.save();
    c.beginPath();
    for (let i = 0; i < 9; i++) c.rect(0, line + 0.7 + i * 1.3, W, 1.2 - i * 0.05);
    c.clip();
    c.translate(x, line + 0.6);
    c.scale(1, -0.62);
    P.text(facts.name, 0, 0, size, { ink: 'a' });
    c.restore();
    P.letters(facts.name, x, line, w, {
      ink: 'ink',
      shade: 'c',
      drop: [0, 0],
      edge: 0.035,
      inside: (q, lw, s) => q.fill('a', rect(-1, -s * 0.13, lw + 2, s)),
    });
    const ripple = (rx, ry, rw, ink) =>
      P.fill(
        ink,
        curve([
          [rx - rw, ry, 1],
          [rx - rw * 0.4, ry - rw * 0.13],
          [rx, ry - rw * 0.03],
          [rx + rw * 0.4, ry - rw * 0.13],
          [rx + rw, ry, 1],
          [rx + rw * 0.4, ry + rw * 0.08],
          [rx, ry + rw * 0.15],
          [rx - rw * 0.4, ry + rw * 0.08],
        ]),
      );
    for (const r of tall
      ? [
          [81, H - 15.8, 9, 'ink'],
          [64, H - 18.6, 6, 'ink'],
          [88, H - 24.5, 5, 'paper'],
          [70, H - 12, 7, 'paper'],
        ]
      : [
          [127, H - 16, 11, 'ink'],
          [105, H - 19, 7, 'ink'],
          [90, H - 13, 9, 'paper'],
          [140, H - 22, 5, 'paper'],
          [86, H - 23, 5, 'paper'],
        ])
      ripple(...r);
    P.hem(W - EDGE, H - 4, W - EDGE * 2, 5.6, PI);
    // the birds
    const bird = (bx, by, s, flip) => P.print(p => flamingo(p, 0, 0, 1, 1, 'a', 'c', 'ink'), { x: bx, y: by, s, flip, rim: 0.7 });
    if (tall) {
      bird(64, H - 19, 0.3, 1);
      bird(83, H - 16.4, 0.5, -1);
    } else {
      bird(105, H - 19.4, 0.3, 1);
      bird(129, H - 16.6, 0.5, -1);
    }
    P.text(facts.alt, W - EDGE - 2.4, H - 11.2, tall ? 5 : 5.6, { ink: 'ink', align: 'right' });
    P.plain(facts.line, EDGE + 0.4, H - 1.1, 3, { ink: 'ink' });
    if (facts.driver) P.text(`From ${facts.driver}`, W - EDGE - 0.4, H - 1.1, 3.2, { ink: 'ink', align: 'right' });
  },
  post(P) {
    const { tall } = P;
    stamp(P, 17, 18.6, 28, -0.07);
    postmark(P, tall ? 33 : 34, 19.6, 9.6, 0.1, { tail: tall ? 12 : 17, right: true });
  },
};

/** Moto. The gorge: columns of stone close in on the picture from both sides, and the fire is under the name. */
DESIGN.moto = {
  wide: { window: [EDGE, EDGE, 150 - EDGE * 2, 90], room: [44, 33, 62, 24] },
  tall: { window: [EDGE, EDGE, 100 - EDGE * 2, 136], room: [18, 62, 56, 30] },
  print(P) {
    const { W, H, tall, facts } = P,
      w = tall ? 10.4 : 11.4;
    // the columns
    const column = (x, top, cap) => {
      P.fill(
        'cream',
        poly([
          [x - 0.7, top + 1.4],
          [x + w * 0.27, top - 0.8],
          [x + w * 0.73, top - 0.8],
          [x + w + 0.7, top + 1.4],
          [x + w + 0.7, H],
          [x - 0.7, H],
        ]),
      );
      P.fill(
        'ink',
        poly([
          [x, top + 2],
          [x + w * 0.28, top],
          [x + w * 0.72, top],
          [x + w, top + 2],
          [x + w, H],
          [x, H],
        ]),
      );
      P.fill(
        'b',
        poly([
          [x + 0.5, top + 5],
          [x + w * 0.3, top + 7],
          [x + w * 0.3, H],
          [x + 0.5, H],
        ]),
        poly([
          [x + w * 0.7, top + 7],
          [x + w - 0.5, top + 5],
          [x + w - 0.5, H],
          [x + w * 0.7, H],
        ]),
      );
      P.fill(
        cap,
        poly([
          [x + 0.7, top + 2.2],
          [x + w * 0.31, top + 0.8],
          [x + w * 0.69, top + 0.8],
          [x + w - 0.7, top + 2.2],
          [x + w * 0.69, top + 3.8],
          [x + w * 0.31, top + 3.8],
        ]),
      );
    };
    const LEFT = tall
      ? [
          [-3, 56],
          [7, 74],
          [17, 95],
          [27, 114],
        ]
      : [
          [-3, 26],
          [8, 18],
          [19, 40],
          [30, 58],
        ];
    const RIGHT = tall
      ? [
          [93, 44],
          [83, 66],
          [73, 89],
          [63, 117],
        ]
      : [
          [142, 36],
          [131, 46],
          [120, 62],
          [109, 74],
        ];
    LEFT.forEach(([x, t], i) => column(x, t, i % 2 ? 'c' : 'a'));
    RIGHT.forEach(([x, t], i) => column(x, t, i % 2 ? 'a' : 'c'));
    // fire behind the name, then solid ground
    const tongues = p => {
      const mid = [
          [0, 0],
          [-10, -34],
          [9, -76],
          [-6, -112],
          [6, -152],
        ],
        side = q => [
          [q * 14, 0],
          [q * 33, -28],
          [q * 25, -60],
          [q * 42, -86],
          [q * 33, -120],
        ],
        low = q => [
          [q * 30, 0],
          [q * 55, -18],
          [q * 50, -42],
          [q * 64, -62],
          [q * 57, -86],
        ];
      const layer = (k, s) =>
        p.at(0, 0, s, 0, () => {
          p.ink(k, limb(mid, [58, 54, 36, 20, 0.2], { cap: 'flat' }));
          for (const q of [-1, 1])
            p.ink(k, limb(side(q), [46, 40, 26, 13, 0.2], { cap: 'flat' }), limb(low(q), [24, 28, 17, 9, 0.2], { cap: 'flat' }));
        });
      layer('ink', 1.12);
      layer('a', 1);
      layer('c', 0.6);
    };
    for (const [x, y, s, f] of tall
      ? [
          [26, 30, 0.1, 1],
          [48, 30, 0.135, 1],
          [71, 30, 0.115, -1],
        ]
      : [
          [50, 23, 0.1, 1],
          [70, 23, 0.125, -1],
          [91, 23, 0.11, 1],
        ])
      P.print(tongues, { x, y: H - y, s, flip: f });
    P.fill('ink', rect(0, H - (tall ? 22 : 20), W, 22));
    P.fill(
      'b',
      each(9, i => rect((i * W) / 8 - 6, H - (tall ? 22 : 20) + (i % 3) * 1.4, W / 14, 0.5)),
    );
    P.hem(W, H, W, 6, PI);
    // lightning goes through the edge of the card
    const bx = tall ? 31 : 87,
      bk = tall ? 1 : 0.8,
      bolt = [
        [0, 0],
        [11, -1.5],
        [4.6, 15],
        [12, 14.4],
        [-5, 43],
        [-0.6, 22.4],
        [-8, 23],
      ].map(([a, b]) => [bx + a * bk, b * bk - 1]);
    P.fill('ink', poly(bolt.map(([a, b]) => [a + 0.9, b + 0.9]))).fill('c', poly(bolt));
    // the name, hot at the bottom
    P.letters(facts.name, tall ? 11 : 38, H - (tall ? 14.6 : 10.8), tall ? 76 : 70, {
      ink: 'c',
      edge: 0.045,
      drop: [0.03, 0.03],
      inside: (q, lw, s) => {
        const n = 9,
          tongue = (k, h, o) =>
            q.fill(
              k,
              rect(-1, -s * 0.06, lw + 2, s * 0.2),
              each(n + 1, i =>
                limb(
                  [
                    [((i + o) * lw) / n, 0],
                    [((i + o - 0.16) * lw) / n, -s * h * 0.45],
                    [((i + o + 0.1) * lw) / n, -s * h * (i % 2 ? 1 : 0.74)],
                  ],
                  [(lw / n) * 1.2, (lw / n) * 0.8, 0.05],
                  { cap: 'flat' },
                ),
              ),
            );
        tongue('a', 0.62, 0);
        tongue('#E0221B', 0.3, 0.5);
      },
    });
    const row = H - (tall ? 8.4 : 10);
    P.text(facts.alt, tall ? 7 : 6.4, row, tall ? 5 : 6.4, { ink: 'c' });
    if (tall) {
      if (facts.driver) P.text(`From ${facts.driver}`, W - 7, row, 4.4, { ink: 'a', align: 'right', max: 50 });
    } else {
      P.plain(facts.line, W - 6, H - 15, 3.4, { ink: 'cream', align: 'right' });
      if (facts.driver) P.text(`From ${facts.driver}`, W - 6, row, 4.4, { ink: 'a', align: 'right', max: 32 });
    }
  },
  post(P) {
    const { W, tall } = P;
    stamp(P, W - 17, 19, 27, 0.06);
    postmark(P, W - 32.5, 20, 9.4, -0.14, { tail: tall ? 11 : 13, ink: '#FFE9B8' });
  },
};

/** Kilele. A height scale runs up the side of the card, and the picture is the view from the top of it. */
DESIGN.kilele = {
  wide: { window: [22, EDGE, 128 - EDGE, 88], room: [40, 36, 74, 27] },
  tall: { window: [19, EDGE, 81 - EDGE, 124], room: [24, 60, 68, 36] },
  print(P) {
    const { W, H, tall, facts } = P,
      rail = tall ? 19 : 22,
      top = tall ? 12 : 9,
      foot = H - (tall ? 9 : 6);
    // snow: a ridge with the light from the left
    const R = tall
      ? [
          [10, 122],
          [19, 117],
          [30, 108],
          [42, 116],
          [55, 105],
          [68, 115],
          [80, 110],
          [100, 118],
        ]
      : [
          [12, 78],
          [22, 72],
          [38, 62],
          [53, 71],
          [66, 64],
          [84, 75],
          [101, 69],
          [118, 78],
          [134, 73],
          [150, 79],
        ];
    P.fill('ink', poly([...R.map(([a, b]) => [a, b - 0.9]), [W, H], [10, H]])).fill('paper', poly([...R, [W, H], [10, H]]));
    R.forEach(([a, b], i) => {
      const n = R[i + 1],
        q = R[i - 1];
      if (!n || !q || b > q[1] || b > n[1]) return;
      P.fill(
        'b',
        poly([
          [a, b],
          [n[0], n[1]],
          [n[0] + 5, H],
          [a + 11, H],
          [a + 7, b + 17],
          [a + 8, b + 12],
          [a + 3, b + 8.6],
          [a + 3.6, b + 5],
        ]),
      );
    });
    P.fill('cream', rect(rail, 0, W - rail, EDGE), rect(W - EDGE, 0, EDGE, R.at(-1)[1] - 1.4));
    // the rail: every place on the road at its own height, and the figure that beats them all
    P.fill('ink', rect(0, 0, rail + 0.6, H))
      .fill('a', rect(0, 0, rail, H))
      .hem(0, H, H, 6, -PI / 2);
    const at = m => foot - ((foot - top) * m) / 5000,
      lx = rail - 2.6;
    P.fill(
      'b',
      rect(lx, top, 0.5, foot - top),
      each(51, i => rect(lx - (i % 10 ? 0.8 : 1.9), at(i * 100) - 0.12, i % 10 ? 0.8 : 1.9, 0.24)),
    );
    // Jiji (1,795 m) and Moto (1,900 m) are a hair apart on this scale: their names are printed a little further from each other than they are
    for (const [name, m] of [
      ['Pwani', 0],
      ['Nyika', 560],
      ['Ziwa', 990],
      ['Jiji', 1660],
      ['Moto', 2030],
    ])
      P.plain(name, lx - 2.5, at(m) + 0.8, 2.3, { ink: 'b', align: 'right' });
    P.fill(
      'c',
      poly([
        [lx + 0.5, at(4985) - 2.4],
        [lx - 5, at(4985) - 0.9],
        [lx + 0.5, at(4985) + 0.6],
      ]),
    );
    const room = at(2300) - at(4985) - 5,
      size = Math.min(tall ? 8 : 10, P.sizeFor(facts.alt, room));
    P.text(facts.alt, rail - 5.6, at(2300), size, { ink: 'paper', r: -PI / 2 });
    // the name lies on the snow, with trees that grow nowhere else
    for (const [x, y, k, f] of tall
      ? [
          [84, H - 25, 0.2, 1],
          [93, H - 24, 0.26, -1],
        ]
      : [
          [121, H - 14.6, 0.25, 1],
          [132, H - 14, 0.33, -1],
          [142, H - 14.6, 0.24, 1],
        ])
      P.print(p => groundsel(p, 0, 0, 1, 'ink', 'a', 'c'), { x, y, s: k, flip: f, rim: 0.4, rimInk: 'paper' });
    P.letters(facts.name, tall ? 23 : 27, H - (tall ? 12.6 : 11.6), tall ? 70 : 84, { ink: 'a', shade: 'c', drop: [0, 0.055] });
    P.plain(facts.line, tall ? 23.4 : 27.4, H - 4.6, tall ? 3.6 : 4, { ink: 'ink' });
    if (facts.driver) P.text(`From ${facts.driver}`, W - EDGE - 1.4, H - 4.6, tall ? 4.2 : 5, { ink: 'ink', align: 'right', max: tall ? 34 : 50 });
  },
  post(P) {
    const { W, tall } = P;
    stamp(P, W - 17, 19, 28, 0.05);
    postmark(P, W - 33, 20, 9.6, -0.12, { tail: tall ? 12 : 17, ink: '#F2F8FB' });
  },
};

/** Nyota. The photograph hangs in the sky like a planet, and the Sunbird has just flown round it. */
DESIGN.nyota = {
  wide: { window: [37, EDGE, 113 - EDGE, 84], room: [64, 34, 68, 26], disc: [97, 34, 54.6] },
  tall: { window: [EDGE, 20, 100 - EDGE * 2, 104], room: [12, 60, 76, 36], disc: [50, 72, 52] },
  print(P) {
    const { W, H, tall, facts } = P,
      [cx, cy, R] = (tall ? this.tall : this.wide).disc,
      roll = dice(41),
      c = P.ctx,
      D = 6.6;
    P.fill('cream', rect(0, 0, W, H)).fill('a', rect(EDGE, EDGE, W - EDGE * 2, H - EDGE * 2));
    c.save();
    c.beginPath();
    c.rect(EDGE, EDGE, W - EDGE * 2, H - EDGE * 2);
    c.clip();
    P.open(ell(cx, cy, R)).hemArc(cx, cy, R + D - 0.3, D, 0, TAU);
    const words = tall
      ? [[36, H - 18, 60, 14]]
      : [
          [6, H - 46, 38, 8],
          [6, H - 13, 62, 10],
          [W - 36, H - 17, 32, 14],
        ]; // where something is written: no stars there
    const written = (x, y) => words.some(([a, b, w, h]) => x > a && x < a + w && y > b && y < b + h);
    for (let i = 0; i < 150; i++) {
      const x = roll() * W,
        y = roll() * H,
        size = roll();
      if (Math.hypot(x - cx, y - cy) < R + D + 1 || written(x, y)) continue;
      P.fill(i % 8 ? 'paper' : 'b', i % 8 ? ell(x, y, 0.14 + size * 0.24) : star(x, y, 4, 1.5, 0.4));
    }
    c.restore();
    // a car among the stars
    const [ox, oy, k] = tall ? [9, H - 15.4, 0.46] : [8, 44, 0.44],
      C = [
        [0, 12],
        [3, 6],
        [14, 5],
        [21, 0],
        [31, 0],
        [38, 6],
        [47, 8],
        [50, 13],
        [38, 14],
        [11, 14],
      ].map(([a, b]) => [ox + a * k, oy + b * k]);
    P.fill(
      'c',
      C.map((a, i) => limb([a, C[(i + 1) % C.length]], 0.28, { cap: 'flat' })),
    ).fill(
      'b',
      C.map((a, i) => star(a[0], a[1], 4, i > 7 ? 1.9 : 1.2, i > 7 ? 0.6 : 0.36)),
    );
    P.print(
      p => sunbird(p),
      tall ? { x: 80, y: 24, s: 0.29, r: 0.3, rim: 0.5, rimInk: 'ink' } : { x: 31, y: 22, s: 0.285, r: 0.35, rim: 0.5, rimInk: 'ink' },
    );
    P.letters(facts.name, tall ? 9 : 8, H - (tall ? 20 : 19), tall ? 80 : 84, {
      ink: 'b',
      edge: 0.03,
      inside: (q, lw, s) => {
        const g = dice(5);
        q.fill('c', rect(-1, -s * 0.12, lw + 2, s));
        for (let i = 0; i < 34; i++)
          q.fill(i % 5 ? 'paper' : 'ink', i % 5 ? ell(g() * lw, -g() * s * 0.8, 0.2 + g() * 0.3) : star(g() * lw, -g() * s * 0.75, 4, 1.7, 0.5));
      },
    });
    const row = H - EDGE - 3.4;
    if (tall) {
      P.text(facts.alt, W - EDGE - 3.4, H - 13.4, 4.6, { ink: 'c', align: 'right', max: 52 });
      if (facts.driver) P.text(`From ${facts.driver}`, W - EDGE - 3.4, row + 0.4, 4.4, { ink: 'b', align: 'right', max: 52 });
    } else {
      // the ring fills the bottom right: the height goes above the name, the sender under it, and the line into the corner that is left
      P.text(facts.alt, 8.6, H - 41.6, 4.4, { ink: 'c', max: 31 });
      if (facts.driver) P.text(`From ${facts.driver}`, 8.6, row + 0.6, 5, { ink: 'b', max: 58 });
      const [first, ...others] = facts.line.split(' ');
      P.plain(first, W - EDGE - 3.4, row - 4, 3.5, { ink: 'paper', align: 'right' });
      P.plain(others.join(' '), W - EDGE - 3.4, row + 0.4, 3.5, { ink: 'paper', align: 'right' });
    }
  },
  post(P) {
    const { W, tall } = P,
      ink = '#1A1250'; // the sky up here is rose and gold: dark ink shows on it
    if (tall) {
      stamp(P, 17.4, 19.4, 25, -0.06); // the bird has the other corner
      postmark(P, 36, 30.5, 8.6, 0.1, { tail: 12, ink, right: true });
    } else {
      stamp(P, W - 17, 19, 27, 0.06);
      postmark(P, W - 32, 20, 9, -0.12, { tail: 15, ink });
    }
  },
};

/* ---- printing ---- */

export function cardLayout(world, tall = false) {
  const D = DESIGN[world] || DESIGN.pwani,
    L = tall ? D.tall : D.wide;
  return { size: tall ? [100, 150] : [150, 100], window: L.window, room: L.room };
}

/** Print the card into ctx, `width` pixels wide. The window stays clear, except where the design reaches over the photograph. */
export function drawCard(ctx, width, facts, tall = false) {
  const P = new Press(ctx, width, facts, tall),
    D = DESIGN[facts.id] || DESIGN.pwani,
    L = tall ? D.tall : D.wide;
  ctx.save();
  ctx.scale(P.u, P.u);
  ctx.beginPath();
  ctx.rect(0, 0, P.W, P.H);
  ctx.clip(); // waves and stripes run off the card, and the table must not get wet
  P.fill('cream', rect(0, 0, P.W, P.H));
  P.open(rect(...L.window));
  D.print(P);
  D.post(P);
  ctx.restore();
  P.grain();
}
