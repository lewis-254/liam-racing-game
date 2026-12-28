// The kanga: printed cloth, drawn in code. pindo (border), mji (field), jina (the saying). Everything flat, a few inks, plates slightly out of register.
//   clothBitmap('pwani', w, h, { jina, emblem })  -> canvas in device pixels, cached
//   useCloth('pwani')                             -> css variables for panels: inks, border strips, saw-teeth
import { WORLDS } from '../world/info.js';
import { Print, paint, svg, dataUri, inksOf, T, mul, rect, ell, wedge, star, diamond, poly, limb } from './prints/pen.js';
import { PINDO, korosho } from './prints/borders.js';
import { EMBLEMS } from './prints/emblems.js';
const TAU = Math.PI * 2;

/** Our own house cloth, for anything that belongs to no world: red, indigo, yolk and chalk. */
export const HOUSE = { a: '#E0221B', b: '#FFB21A', c: '#FFFDF6', ink: '#17153B', paper: '#FFFDF6' };
let plain = null; // while set, everything prints in these inks: cloth that has not been dyed yet
export const inks = id => plain || (WORLDS[id] ? inksOf(WORLDS[id]) : HOUSE);
/** Not every place has its own cloth: the garage and anything unknown use the house one. */
export const clothOf = id => (PINDO[id] ? id : 'farasi');
export const emblemOf = id => EMBLEMS[WORLDS[id]?.emblem || 'egg'];

const NUM = /(-?[\d.]+) (-?[\d.]+)/g,
  r2 = v => Math.round(v * 100) / 100;
const shift = (d, dx, dy) => (dx || dy ? d.replace(NUM, (_, x, y) => r2(+x + dx) + ' ' + r2(+y + dy)) : d);
/** Many copies of a print as one print: one path per ink, so a whole border is a handful of fills. */
const tileOut = (print, spots) => {
  const P = new Print();
  for (const [k, d, mir] of print.L) P.L.push([k, spots.map(([x, y]) => shift(d, x, y)).join(''), mir]);
  return P;
};

export function drawPindo(ctx, w, h, id, B, mis = B * 0.012) {
  const S = PINDO[id] || PINDO.farasi,
    K = inks(id),
    k = B / 100,
    W = S.tile.w;
  const sides = [
      [w - 2 * B, [1, 0, 0, 1, B, 0]],
      [h - 2 * B, [0, 1, -1, 0, w, B]],
      [w - 2 * B, [-1, 0, 0, -1, w - B, h]],
      [h - 2 * B, [0, -1, 1, 0, 0, h - B]],
    ],
    corners = [
      [1, 0, 0, 1, 0, 0],
      [0, 1, -1, 0, w, 0],
      [-1, 0, 0, -1, w, h],
      [0, -1, 1, 0, 0, h],
    ];
  let strip, sn;
  for (const [len, m] of sides) {
    if (len <= 0) continue;
    const n = Math.max(1, Math.round(len / (W * k)));
    if (n !== sn) {
      strip = tileOut(
        S.tile,
        Array.from({ length: n }, (_, i) => [i * W, 0]),
      );
      sn = n;
    }
    ctx.save();
    ctx.transform(...m);
    ctx.beginPath();
    ctx.rect(0, 0, len, B);
    ctx.clip();
    paint(ctx, strip, K, [len / (n * W), 0, 0, k, 0, 0], mis);
    ctx.restore();
  }
  for (const m of corners) {
    ctx.save();
    ctx.transform(...m);
    ctx.beginPath();
    ctx.rect(0, 0, B, B);
    ctx.clip();
    paint(ctx, S.corner, K, [k, 0, 0, k, 0, 0], mis);
    ctx.restore();
  }
}
/** Fill a box with the world's small repeated motif, k device pixels per unit. */
export function drawField(ctx, x, y, w, h, id, k, { mis = k * 1.2, ground, motif = true } = {}) {
  const S = PINDO[id] || PINDO.farasi,
    K = inks(id),
    F = S.field;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = ground || K[S.ground];
  ctx.fillRect(x, y, w, h);
  if (motif) {
    const nx = Math.ceil(w / (F.w * k) / 2) + 1,
      ny = Math.ceil(h / (F.h * k) / 2) + 1,
      spots = [];
    for (let j = -ny; j < ny; j++) for (let i = -nx; i < nx; i++) spots.push([(i + 0.25) * F.w, (j + 0.25) * F.h]);
    paint(ctx, tileOut(F, spots), K, [k, 0, 0, k, x + w / 2, y + h / 2], mis);
  }
  ctx.restore();
}
/** Quarter suns in the corners of the field, as on almost every kanga. */
function fan(id) {
  const p = new Print(),
    s = {
      pwani: ['ink', 'paper', 'b'],
      nyika: ['ink', 'b', 'a'],
      jiji: ['ink', 'b', 'c'],
      ziwa: ['ink', 'a', 'c'],
      moto: ['ink', 'c', 'b'],
      kilele: ['ink', 'c', 'b'],
      nyota: ['ink', 'b', 'c'],
      farasi: ['ink', 'paper', 'b'],
    }[id] || ['ink', 'paper', 'b'];
  p.ink(s[0], wedge(0, 0, 100, 0, TAU / 4))
    .ink(
      s[1],
      Array.from({ length: 9 }, (_, i) => {
        const a = ((i + 0.5) * TAU) / 36;
        return poly([
          [Math.cos(a - 0.075) * 74, Math.sin(a - 0.075) * 74],
          [Math.cos(a) * 95, Math.sin(a) * 95],
          [Math.cos(a + 0.075) * 74, Math.sin(a + 0.075) * 74],
        ]);
      }),
    )
    .ink(s[2], wedge(0, 0, 68, 0, TAU / 4))
    .ink(s[0], wedge(0, 0, 58, 0, TAU / 4))
    .ink(
      s[1],
      Array.from({ length: 5 }, (_, i) => {
        const a = ((i + 0.5) * TAU) / 20;
        return ell(Math.cos(a) * 46, Math.sin(a) * 46, 5.4);
      }),
      wedge(0, 0, 33, 0, TAU / 4),
    )
    .ink(s[2], wedge(0, 0, 23, 0, TAU / 4))
    .ink(s[0], wedge(0, 0, 11, 0, TAU / 4));
  return p;
}

/* ---- the feel of cloth: weave, salt, creases. Small tiles, multiplied over the print. ---- */
const tiles = new Map();
const memo = (k, fn) => {
  let v = tiles.get(k);
  if (!v) tiles.set(k, (v = fn()));
  return v;
};
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
const weaveTile = px =>
  memo('weave' + px, () => {
    const u = px * 2,
      c = canvas(u * 2, u * 2),
      x = c.getContext('2d');
    x.fillStyle = 'rgba(12,6,30,.075)';
    x.fillRect(0, 0, u, px * 0.5);
    x.fillRect(u, u, u, px * 0.5);
    x.fillRect(u, 0, px * 0.5, u);
    x.fillRect(0, u, px * 0.5, u);
    x.fillStyle = 'rgba(255,252,240,.07)';
    x.fillRect(0, px, u, px * 0.5);
    x.fillRect(u, u + px, u, px * 0.5);
    return c;
  });
const saltTile = px =>
  memo('salt' + px, () => {
    const n = 220 * px,
      c = canvas(n, n),
      x = c.getContext('2d');
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      x.fillStyle = r() < 0.72 ? `rgba(255,252,240,${0.1 + r() * 0.16})` : `rgba(10,4,24,${0.07 + r() * 0.09})`;
      const l = (1 + r() * 2.4) * px;
      r() < 0.5 ? x.fillRect(r() * n, r() * n, l, px * 0.8) : x.fillRect(r() * n, r() * n, px * 0.8, l);
    }
    return c;
  });
/** Just the frame of a cloth, on one flat ground: a page to put things on. */
export function drawPage(ctx, w, h, id, { px = 1, border = Math.min(w, h) * 0.075, ground = CLOTH[id]?.cloth || HOUSE.ink, fans = false } = {}) {
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  if (fans) {
    const F = fan(id),
      fr = (Math.min(w, h) * 0.17) / 100;
    [
      [border, border, 1, 1],
      [w - border, border, -1, 1],
      [border, h - border, 1, -1],
      [w - border, h - border, -1, -1],
    ]
      .slice(...(fans === 'low' ? [2] : [0]))
      .forEach(([x, y, a, b]) => paint(ctx, F, inks(id), [fr * a, 0, 0, fr * b, x, y], border * 0.012));
  }
  drawPindo(ctx, w, h, id, border);
  clothFeel(ctx, w, h, px, false);
}
export function clothFeel(ctx, w, h, px, creases = true) {
  ctx.fillStyle = ctx.createPattern(weaveTile(px), 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ctx.createPattern(saltTile(px), 'repeat');
  ctx.fillRect(0, 0, w, h);
  if (creases) {
    const l = Math.max(1, px);
    const v = w > h ? [0.25, 0.5, 0.75] : [0.5],
      z = w > h ? [0.5] : [0.25, 0.5, 0.75];
    for (const f of v) {
      ctx.fillStyle = 'rgba(255,252,240,.1)';
      ctx.fillRect(Math.round(w * f), 0, l, h);
      ctx.fillStyle = 'rgba(12,6,30,.13)';
      ctx.fillRect(Math.round(w * f) + l, 0, l, h);
    }
    for (const f of z) {
      ctx.fillStyle = 'rgba(255,252,240,.1)';
      ctx.fillRect(0, Math.round(h * f), w, l);
      ctx.fillStyle = 'rgba(12,6,30,.13)';
      ctx.fillRect(0, Math.round(h * f) + l, w, l);
    }
  }
}

/** Break a saying into n even lines. */
const balance = (ctx, text, n) => {
  const W = text.split(' ');
  if (n < 2 || W.length < n) return [text];
  let best = null,
    score = 1e9;
  const go = (i, left, acc) => {
    if (left === 1) {
      const L = [...acc, W.slice(i).join(' ')],
        m = Math.max(...L.map(l => ctx.measureText(l).width));
      if (m < score) {
        score = m;
        best = L;
      }
      return;
    }
    for (let j = i + 1; j <= W.length - left + 1; j++) go(j, left - 1, [...acc, W.slice(i, j).join(' ')]);
  };
  go(0, n, []);
  return best;
};
/** The saying, printed in its box. Returns the height used; draws upward from y. */
function drawJina(ctx, cx, bottom, maxW, maxH, id, jina, px) {
  const K = inks(id),
    dark = K.ink;
  let best = null;
  for (const n of [1, 2, 3]) {
    ctx.font = '100px "Tac One"';
    const L = balance(ctx, jina.sw, n),
      w = Math.max(...L.map(l => ctx.measureText(l).width)) / 100,
      rows = L.length * 0.98 + (jina.en ? 0.6 : 0) + 0.46,
      s = Math.min((maxW - maxH * 0.2) / (w + 1.7), maxH / rows);
    if (!best || s > best.s * 1.12) best = { s, L, w, rows };
    if (L.length < n) break;
  }
  const { s, L, rows } = best,
    tw = best.w * s;
  let ew = 0,
    es = s * 0.42;
  if (jina.en) {
    ctx.font = `600 ${es}px "Barlow Semi Condensed"`;
    ew = ctx.measureText(jina.en).width;
    const room = maxW - s * 1.6;
    if (ew > room) {
      es *= room / ew;
      ew = room;
    }
  }
  const W = Math.min(maxW, Math.max(tw, ew) + s * 2),
    H = rows * s,
    x = cx - W / 2,
    y = bottom - H,
    t = Math.max(px, s * 0.055);
  ctx.fillStyle = dark;
  ctx.fillRect(x - t * 3, y - t * 3, W + t * 6, H + t * 6);
  ctx.fillStyle = K.paper;
  ctx.fillRect(x, y, W, H);
  ctx.fillStyle = dark;
  const i = t * 2.2;
  ctx.fillRect(x + i, y + i, W - 2 * i, t);
  ctx.fillRect(x + i, y + H - i - t, W - 2 * i, t);
  ctx.fillRect(x + i, y + i, t, H - 2 * i);
  ctx.fillRect(x + W - i - t, y + i, t, H - 2 * i);
  const o = new Print();
  o.at(0, 0, 1, 0, () => o.ink(id === 'ziwa' || id === 'jiji' ? 'a' : 'b', korosho()));
  const ok = s * 0.0088;
  for (const q of [-1, 1]) paint(ctx, o, K, [ok * q, 0, 0, ok, cx + q * (W / 2 - s * 0.52), y + H / 2 + ok * 3], 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = dark;
  ctx.font = `${s}px "Tac One"`;
  L.forEach((l, j) => ctx.fillText(l, cx, y + s * (0.98 + j * 0.98)));
  if (jina.en) {
    ctx.font = `600 ${es}px "Barlow Semi Condensed"`;
    ctx.fillText(jina.en, cx, y + s * (0.98 + (L.length - 1) * 0.98 + 0.6));
  }
  return H + t * 6;
}

/** A whole cloth. o: border (px), emblem, jina {sw,en} | false, fans, feel, px (device pixels per css pixel). */
export function drawKanga(ctx, w, h, id, o = {}) {
  if (o.plain) {
    plain = o.plain;
    try {
      return drawKanga(ctx, w, h, id, { ...o, plain: null });
    } finally {
      plain = null;
    }
  }
  const m = Math.min(w, h),
    px = o.px || 1,
    B = o.border ?? Math.max(30 * px, m * (w > h ? 0.142 : 0.15)),
    k = B / 100,
    fw = w - 2 * B,
    fh = h - 2 * B,
    wide = w > h;
  const jina = o.jina === undefined ? WORLDS[id]?.proverb || { sw: 'Safari njema', en: 'Have a good journey' } : o.jina;
  drawField(ctx, B, B, fw, fh, id, k * 0.92);
  if (o.fans !== false) {
    const F = fan(id),
      fr = (Math.min(fw, fh) * (wide ? 0.235 : 0.25)) / 100;
    [
      [B, B, 1, 1],
      [w - B, B, -1, 1],
      [B, h - B, 1, -1],
      [w - B, h - B, -1, -1],
    ].forEach(([x, y, sx, sy]) => paint(ctx, F, inks(id), [fr * sx, 0, 0, fr * sy, x, y], B * 0.012));
  }
  drawPindo(ctx, w, h, id, B);
  let top = B + fh * 0.035,
    bottom = h - B - Math.max(fh * 0.055, o.lane || 0);
  if (jina) bottom -= drawJina(ctx, w / 2, bottom, fw * (wide ? 0.74 : 0.93), fh * (wide ? 0.2 : 0.17), id, jina, px) + fh * 0.02;
  if (o.emblem !== false) {
    const R = Math.min(fw * 0.46, ((bottom - top) / 2) * (wide ? 0.97 : 0.94));
    paint(ctx, emblemOf(id), inks(id), [R / 100, 0, 0, R / 100, w / 2, (top + bottom) / 2], Math.max(0.8 * px, R * 0.0065));
  }
  if (o.feel !== false) clothFeel(ctx, w, h, px);
  return { B };
}
const cache = new Map();
/** A finished cloth as a canvas, w x h in device pixels. The last few are kept. */
export function clothBitmap(id, w, h, o = {}) {
  w = Math.round(w);
  h = Math.round(h);
  const key = [id, w, h, JSON.stringify(o)].join('|');
  let c = cache.get(key);
  if (c) {
    cache.delete(key);
    cache.set(key, c);
    return c;
  }
  c = canvas(w, h);
  drawKanga(c.getContext('2d'), w, h, id, o);
  cache.set(key, c);
  while (cache.size > 4) cache.delete(cache.keys().next().value);
  return c;
}

/* ---- css side: border strips and tokens for panels ---- */
const used = new Set();
let sheet;
/** Panel colours for each cloth: body, text on it, accent (the thing you are on), text on the accent, quiet text, line. */
export const CLOTH = {
  farasi: { cloth: '#17153B', on: '#FFFDF6', accent: '#FFB21A', onAccent: '#17153B', soft: '#B9B6DA', line: '#3A3773', pop: '#E0221B' },
  pwani: { cloth: '#0B4F6C', on: '#FFFDF6', accent: '#FF6A4D', onAccent: '#08293A', soft: '#A9DAD9', line: '#2A7590', pop: '#12B5AE' },
  nyika: { cloth: '#A93712', on: '#FFF3DC', accent: '#FFB52E', onAccent: '#2A120C', soft: '#FFD2A6', line: '#D1603A', pop: '#2A120C' },
  jiji: { cloth: '#2A1C78', on: '#FFFDF6', accent: '#FF9A3D', onAccent: '#120E2B', soft: '#C3B8F5', line: '#5B4BC0', pop: '#20E3A2' },
  ziwa: { cloth: '#5A1E4B', on: '#FFF1E2', accent: '#FF7E98', onAccent: '#3B0F30', soft: '#F1C3D2', line: '#8D4A7A', pop: '#BFE0EC' },
  moto: { cloth: '#2B2430', on: '#FFF6E2', accent: '#FF5A1F', onAccent: '#1C141F', soft: '#D3C3CF', line: '#5B4C62', pop: '#FFD23A' },
  kilele: { cloth: '#12305E', on: '#F3FAFD', accent: '#FF8C69', onAccent: '#0B1C3A', soft: '#B4D2E6', line: '#3B639B', pop: '#CFEAF5' },
  nyota: { cloth: '#1A1250', on: '#FFFDF6', accent: '#FFC83D', onAccent: '#0D0930', soft: '#C4B9EE', line: '#4A3FA0', pop: '#FF7EA8' },
};
/** One border tile as an svg image. side: where the hem is. */
export function pindoTile(id, side) {
  const S = PINDO[id] || PINDO.farasi,
    W = S.tile.w,
    m = { top: null, bottom: [-1, 0, 0, -1, W, 100], left: [0, -1, 1, 0, 0, W], right: [0, 1, -1, 0, 100, 0] }[side];
  const p = new Print();
  if (m) {
    p.m = m;
    for (const [k, d] of S.tile.L) p.ink(k, d);
    p.m = null;
  } else p.L = S.tile.L;
  const v = side === 'left' || side === 'right';
  const box = v ? [0, 0, 100, W] : [0, 0, W, 100];
  return {
    uri: dataUri(svg(p, inks(id), { box, attrs: `width='${box[2]}' height='${box[3]}' preserveAspectRatio='none'` })),
    w: box[2],
    h: box[3],
    ratio: W / 100,
  };
}
/** The border as a nine-slice image: corners and one repeat a side. Use with border-image: var(--frame) 100 / 1.4rem round. */
export function frameUri(id) {
  const S = PINDO[id] || PINDO.farasi,
    W = S.tile.w,
    N = 200 + W,
    p = new Print(N, N);
  const put = (src, m) => {
    p.m = m;
    for (const [k, d] of src.L) p.ink(k, d);
    p.m = null;
  };
  put(S.tile, [1, 0, 0, 1, 100, 0]);
  put(S.tile, [0, 1, -1, 0, N, 100]);
  put(S.tile, [-1, 0, 0, -1, N - 100, N]);
  put(S.tile, [0, -1, 1, 0, 0, N - 100]);
  put(S.corner, [1, 0, 0, 1, 0, 0]);
  put(S.corner, [0, 1, -1, 0, N, 0]);
  put(S.corner, [-1, 0, 0, -1, N, N]);
  put(S.corner, [0, -1, 1, 0, 0, N]);
  return dataUri(svg(p, inks(id), { box: [0, 0, N, N], attrs: `width='${N}' height='${N}'` }));
}
const teeth = (color, side) => {
  const d = { right: 'M0 0L10 5L0 10Z', left: 'M10 0L0 5L10 10Z', bottom: 'M0 0L5 10L10 0Z', top: 'M0 10L5 0L10 10Z' }[side];
  return dataUri(
    `<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10' preserveAspectRatio='none' viewBox='0 0 10 10'><path fill='${color}' d='${d}'/></svg>`,
  );
};
export const weaveUri = () =>
  memo('weaveUri', () =>
    dataUri(
      `<svg xmlns='http://www.w3.org/2000/svg' width='4' height='4'><path fill='#0c061e' fill-opacity='.09' d='M0 0h2v.5h-2zM2 2h2v.5h-2zM2 0h.5v2h-.5zM0 2h.5v2h-.5z'/><path fill='#fffcf0' fill-opacity='.05' d='M0 1h2v.5h-2zM2 3h2v.5h-2z'/></svg>`,
    ),
  );
/** Make [data-cloth=id] available to the stylesheet. Cheap to call often. */
export function useCloth(id) {
  if (!CLOTH[id]) id = 'farasi';
  if (used.has(id)) return id;
  used.add(id);
  if (!sheet) {
    sheet = document.createElement('style');
    sheet.textContent = `:root{--weave:${weaveUri()}}`;
    document.head.append(sheet);
  }
  const c = CLOTH[id],
    k = inks(id),
    e = s => pindoTile(id, s),
    t = e('top'),
    r = e('right'),
    b = e('bottom'),
    l = e('left');
  sheet.textContent += `[data-cloth="${id}"]{--cloth:${c.cloth};--on:${c.on};--accent:${c.accent};--on-accent:${c.onAccent};--soft:${c.soft};--line:${c.line};--pop:${c.pop};--ink-a:${k.a};--ink-b:${k.b};--ink-c:${k.c};--ink-k:${k.ink};--pindo-ratio:${t.ratio};--edge-t:${t.uri};--edge-r:${r.uri};--edge-b:${b.uri};--edge-l:${l.uri};--frame:${frameUri(id)};--teeth-r:${teeth(c.accent, 'right')};--teeth-cloth-r:${teeth(c.cloth, 'right')};--teeth-cloth-t:${teeth(c.cloth, 'top')};--teeth-cloth-b:${teeth(c.cloth, 'bottom')}}`;
  return id;
}
