// Jiji at street height: shopfronts, mid-rise blocks, market arcades, the expressway's parts, street lamps, neon, billboards, footbridge, bus stage, kiosks and wires. (Part of structures.js.)
import * as THREE from 'three';
import { PaintKit, structMaterial, prop, solid, plant, aspectOf, archPts, KANGA_IDS, PAINT, LightPools } from './signs.js';
import { bar, bulb, mix, awning, crate, basket } from './structures_coast.js';
import { rect, belt, tank, balcony, led } from './structures_towers.js';
import { rng, lerp, clamp, TAU } from '../../core/math.js';
const { ink, chalk, yolk, red, teal, coral } = PAINT,
  DARK = '#23262e',
  STEEL = '#8f98a3',
  WARM = '#ffcf8a';
/** What is behind each shop sign. */
const INSIDE = {
  'mama-pima': 'cafe',
  'kasi-fm': 'phones',
  'duka-usiku': 'goods',
  'salon-zuri': 'salon',
  mbogamboga: 'fruit',
  'hoteli-jirani': 'cafe',
  'fundi-simu': 'phones',
  'kahawa-tamu': 'cafe',
  kinyozi: 'barber',
  samaki: 'choma',
  vitambaa: 'cloth',
  miwa: 'fruit',
  baiskeli: 'goods',
  choma: 'choma',
  mitumba: 'cloth',
  cyber: 'phones',
  viatu: 'goods',
  madafu: 'fruit',
  picha: 'phones',
  vitabu: 'goods',
  dawa: 'goods',
  osha: 'cloth',
  ngoma: 'goods',
  barafu: 'cafe',
  tukutane: 'cafe',
  mandazi: 'cafe',
};
export const SHOP_IDS = Object.keys(INSIDE);
/** One open shop, w wide and h high, its front on z = 0 facing +Z: lit interior, signboard, sometimes an awning or a shutter half down. Builds into kit k. */
export function shopfront(k, x, w, h, { name, lod = 0, r = rng(1), sign = true, deep = 1.1, awn = null, goods = true } = {}) {
  const c = r.chance(0.12) ? 0.62 : r.chance(0.2) ? 0.24 : 0,
    y1 = h - 0.95,
    a = x - w / 2 + 0.16,
    b = x + w / 2 - 0.16,
    warm = r.pick(['#fff2dc', '#ffe6c0', '#eaf4ff']);
  if (lod < 2) {
    k.print('in:' + (INSIDE[name] || 'goods'), b - a, y1 - 0.1, { x, y: 0.1 + (y1 - 0.1) / 2, z: -deep, glow: -1.7, color: warm });
    k.paint('#3b322c', { glow: -0.55 }).raw(
      [
        a,
        0.1,
        0,
        b,
        0.1,
        0,
        b,
        0.1,
        -deep,
        a,
        0.1,
        0,
        b,
        0.1,
        -deep,
        a,
        0.1,
        -deep,
        a,
        y1,
        -deep,
        b,
        y1,
        -deep,
        b,
        y1,
        0,
        a,
        y1,
        -deep,
        b,
        y1,
        0,
        a,
        y1,
        0,
        a,
        0.1,
        -deep,
        a,
        y1,
        -deep,
        a,
        y1,
        0,
        a,
        0.1,
        -deep,
        a,
        y1,
        0,
        a,
        0.1,
        0,
        b,
        0.1,
        0,
        b,
        y1,
        0,
        b,
        y1,
        -deep,
        b,
        0.1,
        0,
        b,
        y1,
        -deep,
        b,
        0.1,
        -deep,
      ],
      { crease: 1 },
    );
  }
  if (lod === 0) {
    k.paint(r.pick(['#f4fbff', '#fff0d0', '#ffe0a8']), { glow: -9 }).box((b - a) * 0.6, 0.07, 0.12, { x, y: y1 - 0.16, z: -0.45 });
    k.paint('#8a8f98', { gloss: 0.3 }).box(b - a + 0.1, 0.26, 0.3, { x, y: y1 - 0.08, z: -0.08 });
    if (c)
      k.panel('louvre', [a, y1 - c * y1, -0.1], [b, y1 - c * y1, -0.1], [b, y1, -0.1], [a, y1, -0.1], {
        color: r.pick(['#8fb0a8', '#c9a26a', '#a8b4c4', '#c98a7a']),
        crop: [0, 0, 1, c],
      });
    if (goods && r.chance(0.6)) {
      const g = r.pick(['fruit', 'crates', 'plant', 'stool']);
      for (let i = 0; i < 2; i++) {
        const u = lerp(a + 0.4, b - 0.4, r()),
          z = 0.45 + r() * 0.3;
        if (g === 'fruit') basket(k, u, 0, z, r.pick(['#ff9a2e', '#d8301f', '#7aa632', yolk]), r, { lod: 1, n: 5 });
        else if (g === 'crates') crate(k, u, 0, z, 0.52, r);
        else if (g === 'plant') {
          k.paint('#b5623a').cyl(0.2, 0.15, 0.34, { x: u, z, seg: 7 });
          k.paint('#3f7a3a', { sway: 0.05 }).ball(0.32, { x: u, y: 0.62, z, ico: 0 });
        } else k.paint(r.pick([red, teal, '#2f6fc8'])).cyl(0.17, 0.2, 0.42, { x: u, z, seg: 6 });
      }
    }
  }
  if (sign && lod < 2) {
    const sh = 0.92,
      sw = Math.min(b - a + 0.2, sh * aspectOf('shop:' + name) * 1.12);
    k.paint('#1d1c26').box(b - a + 0.24, sh + 0.1, 0.14, { x, y: y1 + 0.0, z: 0.03 });
    k.print('shop:' + name, sw, sh, { x, y: y1 + sh / 2 + 0.05, z: 0.108, glow: -1.15 });
    if (!lod) {
      k.paint(DARK);
      for (const s of [-1, 1]) bar(k, [x + s * w * 0.22, y1 + 1.02, 0.06], [x + s * w * 0.22, y1 + 1.2, 0.62], 0.02, 3);
      k.paint(WARM, { glow: -8 });
      for (const s of [-1, 1]) k.box(0.3, 0.05, 0.1, { x: x + s * w * 0.22, y: y1 + 1.16, z: 0.62 });
    }
  }
  if (awn && lod < 2) k.group({ x }, () => awning(k, b - a, 1.35, y1 - 0.1, awn, chalk, { drop: 0.5, lod }));
  return k;
}
const PAINTS = ['#c98a6a', '#8fb0a8', '#d9b06a', '#b98aa0', '#a8b0c0', '#dcccae', '#7f98a8', '#c9705a', '#9aa884', '#d8a08a'],
  TRIMS = [chalk, '#3a3444', teal, '#7a2b34', yolk];
/** Washing on a line between two points, moving in the wind. */
export function washing(k, a, b, r, n = 6) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]),
    ux = (b[0] - a[0]) / L,
    uz = (b[2] - a[2]) / L;
  k.paint('#d8d0c0').cable(a, b, L * 0.03, 0.014, { seg: 4 });
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      w = r.range(0.5, 0.9) * Math.min(1, L / n),
      h = r.range(0.6, 1.15),
      y = lerp(a[1], b[1], t) - L * 0.12 * t * (1 - t) - 0.02,
      x = lerp(a[0], b[0], t),
      z = lerp(a[2], b[2], t);
    k.paint(r.pick([chalk, red, yolk, teal, '#5a7fc8', '#e07a9a', '#8a5ac0', '#f4e0b0', '#3a4a6a']), { sway: (X, Y) => clamp(y - Y, 0, 1.3) * 0.16 });
    const p = [x - (ux * w) / 2, y, z - (uz * w) / 2],
      q = [x + (ux * w) / 2, y, z + (uz * w) / 2];
    k.raw(
      [
        p[0],
        y - h,
        p[2],
        q[0],
        y - h,
        q[2],
        ...q,
        p[0],
        y - h,
        p[2],
        ...q,
        ...p,
        q[0],
        y - h,
        q[2],
        p[0],
        y - h,
        p[2],
        ...p,
        q[0],
        y - h,
        q[2],
        ...p,
        ...q,
      ],
      { crease: 1 },
    );
  }
  return k;
}

/** Billboards on roofs: chosen by the seed of the house, so that it shows the same picture from near and from far. */
const ROOF_BILLS = ['rally', 'eclipse', 'kasi', 'ukwaju', 'jiji', 'chai'];
/** Street-side block, 3 to 9 storeys over a row of shops. Every seed is a different house. w: frontage in metres (whole shops of about 4.2 m). side: false when both flanks are hidden by neighbours. */
export function midrise(o = {}) {
  const r0 = rng((o.seed ?? 1) * 611 + 3),
    bays = Math.max(2, Math.round((o.w || r0.pick([9, 13, 13, 17, 17, 21])) / 4.2)),
    W = bays * 4.2 + 0.4,
    D = o.d || 12,
    n = o.storeys || r0.int(3, 8),
    G = 4.5,
    S = 3.15,
    H = G + n * S,
    wallC = o.wall || r0.pick(PAINTS),
    trim = r0.pick(TRIMS),
    style = o.style || r0.pick(['flats', 'flats', 'punch', 'grid', 'fins', 'strip']),
    bal = o.balcony ?? r0.pick(['row', 'row', 'odd', 'none', 'long']),
    top = r0.pick(['wash', 'bill', 'neon', 'terrace', 'plain', 'wash']),
    neon = r0.pick(['hoteli', 'kahawa', 'muziki', 'palm', 'samaki', 'nyota', 'disko', 'chapo', 'wazi', 'karibu', 'mshale']),
    seed = r0.int(1, 96),
    shops = r0.shuffle
      ? r0.shuffle(SHOP_IDS.slice())
      : SHOP_IDS.slice().sort((a, b) => ((a.length * 31 + seed * 7 + a.charCodeAt(1)) % 17) - ((b.length * 31 + seed * 7 + b.charCodeAt(1)) % 17)),
    mural = r0.chance(0.45),
    kg = r0.pick(KANGA_IDS),
    grille = r0.pick([null, 'rail:block', 'rail:bars', 'rail:diamond', 'rail:fan', 'rail:bars']),
    awns = [red, teal, '#2f6fa8', '#d98a2a', '#3f7d4c'];
  const draw = lod => k => {
    const r = rng((o.seed ?? 1) * 97 + 11),
      P = rect(W, D),
      w = [wallC, { gloss: -0.8, tint: 1 }];
    if (lod > 1) {
      k.paint(mix(wallC, '#2a2430', 0.45)).tower(P, 0, G, 'shop', { seed, storey: G, bay: 4.2, roof: false });
      k.paint(...w).tower(P, G, H, style, { seed, storey: S });
      k.paint(mix(wallC, '#000', 0.25)).box(W * 0.4, 2.6, 4, { x: -W * 0.15, y: H, z: -D * 0.5 });
      return;
    }
    // ground floor
    k.paint(mix(wallC, '#2a2430', 0.35), { gloss: -0.7, tint: 1 });
    const back = [];
    for (const [a, b] of [
      [
        [W / 2, 0],
        [W / 2, -D],
      ],
      [
        [W / 2, -D],
        [-W / 2, -D],
      ],
      [
        [-W / 2, -D],
        [-W / 2, 0],
      ],
    ])
      back.push(a[0], 0, a[1], b[0], 0, b[1], b[0], G, b[1], a[0], 0, a[1], b[0], G, b[1], a[0], G, a[1]);
    k.raw(back, { crease: 1 });
    k.box(W, 0.5, 0.3, { y: G - 0.5, z: -0.16 });
    if (lod) k.box(W, G - 0.4, 0.1, { z: -1.2 });
    for (let i = 0; i <= bays; i++)
      k.paint(mix(trim, wallC, 0.35), { gloss: -0.5 })[lod ? 'box' : 'block'](0.42, G - 0.1, 0.5, { b: 0.05, x: -W / 2 + 0.2 + i * 4.2, z: -0.08 });
    k.paint('#6b645c', { gloss: -0.5 }).box(W + 0.4, 0.12, 1.4, { z: 0.5 });
    for (let i = 0; i < bays; i++)
      k.group({ y: 0.1 }, () =>
        shopfront(k, -W / 2 + 0.2 + (i + 0.5) * 4.2, 3.85, G - 0.45, {
          name: shops[(i + seed) % shops.length],
          lod,
          r,
          awn: r.chance(0.42) ? r.pick(awns) : null,
        }),
      );
    // storeys
    k.paint(...w).tower(P, G, H, style, { seed, storey: S });
    k.paint(mix(trim, '#ffffff', 0.15), { gloss: -0.5, tint: 0.4 });
    belt(k, P, G - 0.06, 0.34, 0.28);
    belt(k, P, H - 0.1, 0.95, 0.16);
    const slab = mix(wallC, '#ffffff', 0.22),
      rail = r0.pick(['#4a5260', teal, '#a8482f', '#d8d2c4', '#4a70a8', '#d9a13a']),
      front = (x, y, w) => {
        if (!grille) return;
        const m = Math.round(w / 3.2),
          q = w / m;
        for (let i = 0; i < m; i++)
          k.print(grille, q, 0.92, { x: x - w / 2 + (i + 0.5) * q, y: y + 0.56, z: 1.162, color: mix(rail, '#ffffff', 0.12), gloss: -0.3 });
      };
    if (bal !== 'none')
      for (let f = 0; f < n; f++) {
        const y = G + f * S;
        if (lod || bal === 'long') {
          if (lod && bal === 'odd' && f % 2) continue;
          balcony(k, 0, y - 0.06, W - 1.2, 1.15, 1.08, slab, rail);
          if (lod) continue;
          front(0, y, W - 1.2);
          k.paint(slab, { gloss: -0.5, tint: 1 });
          for (let i = 1; i < bays; i++) k.box(0.14, S - 0.1, 0.14, { x: -W / 2 + 0.2 + i * 4.2, y, z: 1.0 });
        } else
          for (let i = 0; i < bays; i++) {
            if (bal === 'odd' && (i + f) % 2) continue;
            const x = -W / 2 + 0.2 + (i + 0.5) * 4.2;
            balcony(k, x, y - 0.06, 3.2, 1.15, 1.08, slab, rail);
            front(x, y, 3.2);
          }
        if (r.chance(0.55)) washing(k, [-W / 2 + 0.8 + r() * W * 0.3, y + 2.15, 1.02], [W * 0.12 + r() * W * 0.26, y + 2.15, 1.02], r, r.int(3, 6));
        if (r.chance(0.5)) {
          const x = r.range(-W / 2 + 1, W / 2 - 1);
          k.paint('#b5623a').cyl(0.16, 0.12, 0.24, { x, y: y + 1.02, z: 1.12, seg: 5 });
          k.paint(r.pick(['#3f7a3a', '#5a8f3f', '#c81f6c']), { sway: 0.04 }).ball(0.32, { x, y: y + 1.42, z: 1.12, ico: 0 });
        }
      }
    if (!lod) {
      k.paint('#b9bec4', { gloss: 0.2 });
      for (let i = 0; i < 6; i++) {
        const f = r.int(0, n - 1),
          s = r.sign();
        k.group({ x: (s * W) / 2, y: G + f * S + r.range(0.5, 1.6), z: -r.range(1.5, D - 1.5), ry: (s * Math.PI) / 2 }, () => {
          k.box(0.9, 0.6, 0.38, { z: 0.2 });
          k.paint('#5a5f68').geo(new THREE.CircleGeometry(0.22, 8), { z: 0.395, x: 0.12, y: 0.3 }).paint('#b9bec4', { gloss: 0.2 });
        });
      }
      k.paint('#5d6068');
      bar(k, [W / 2 + 0.1, 0, -1], [W / 2 + 0.1, H, -1], 0.07, 4);
      bar(k, [-W / 2 - 0.1, 0, -2.2], [-W / 2 - 0.1, H, -2.2], 0.07, 4);
    }
    if (mural)
      for (const s of [-1, 1]) {
        const y0 = G + 0.4,
          y1 = Math.min(H - 0.8, y0 + 9),
          h = y1 - y0,
          m = Math.max(1, Math.round((D - 1.2) / (h * 1.5)));
        for (let i = 0; i < m; i++) {
          const u0 = -0.6 - ((D - 1.2) * i) / m,
            u1 = -0.6 - ((D - 1.2) * (i + 1)) / m,
            X = s * (W / 2 + 0.03);
          s > 0
            ? k.panel('kanga:' + kg, [X, y0, u0], [X, y0, u1], [X, y1, u1], [X, y1, u0], { gloss: -0.7 })
            : k.panel('kanga:' + kg, [X, y0, u1], [X, y0, u0], [X, y1, u0], [X, y1, u1], { gloss: -0.7 });
        }
      }
    // a sign that sticks out over the street
    if (neon && n > 3) {
      const a = aspectOf('neon:' + neon),
        tall = a < 0.6,
        h = tall ? Math.min(8, H - G - 2) : 2.4,
        wd = h * a,
        x = (seed % 2 ? 1 : -1) * (W / 2 - 0.7),
        y = tall ? G + 1.4 + h / 2 : G + 2.2 + (n > 5 ? S : 0);
      k.group({ x, y, z: 0.4 + wd / 2 + (bal === 'none' ? 0 : 0.95) }, () => {
        k.paint('#14121b').box(0.26, h + 0.24, wd + 0.24, { base: false });
        for (const s of [-1, 1]) k.print('neon:' + neon, wd, h, { x: s * 0.14, ry: (s * Math.PI) / 2, glow: 3.4 });
        k.paint(DARK);
        for (const q of [-0.35, 0.35]) k.box(0.08, 0.08, wd + 1.4, { y: h * q, z: -0.7, base: false });
      });
    }
    // the roof
    k.paint('#5d5850', { gloss: -0.5 }).geo(new THREE.PlaneGeometry(W - 0.3, D - 0.3), { rx: -Math.PI / 2, y: H + 0.14, z: -D / 2 });
    const y = H + 0.14;
    k.paint(mix(wallC, '#000000', 0.18), { gloss: -0.6, tint: 1 }).box(3.4, 2.7, 3.6, { x: -W * 0.24, y, z: -D * 0.62 });
    if (lod) {
      if (top === 'bill') {
        const hh = Math.min(5, W * 0.42),
          ww = Math.min(W * 0.95, hh * 2);
        k.paint('#17161f').box(ww + 0.3, hh + 0.3, 0.2, { y: y + 0.65, z: -1.13 });
        k.print('bill:' + ROOF_BILLS[seed % 6], ww, hh, { y: y + 0.8 + hh / 2, z: -1, glow: -1.3 });
      }
      tank(k, W * 0.28, y, -D * 0.6, 1, r, 1);
      return;
    }
    for (let i = 0; i < r.int(1, 4); i++) tank(k, W * 0.16 + (i % 2) * 1.9, y, -D * 0.72 + (i >> 1) * 2, r.range(0.85, 1.05), r);
    k.paint(STEEL);
    for (let i = 0; i < 2; i++) {
      const x = r.range(-W / 2 + 1, W / 2 - 1),
        z = -r.range(1, D - 1),
        q = r.range(1.8, 3);
      bar(k, [x, y, z], [x, y + q, z], 0.03, 3);
      for (let j = 0; j < 4; j++) bar(k, [x - 0.5 + j * 0.08, y + q - 0.1 - j * 0.22, z], [x + 0.5 - j * 0.08, y + q - 0.1 - j * 0.22, z], 0.016, 3);
    }
    k.paint('#d8d4cc').lathe(
      [
        [0, 0],
        [0.35, 0.05],
        [0.62, 0.2],
      ],
      { x: W * 0.36, y: y + 0.7, z: -2.6, rx: 1.0, seg: 9 },
    );
    k.paint(STEEL);
    bar(k, [W * 0.36, y, -2.7], [W * 0.36, y + 0.7, -2.6], 0.04, 3);
    if (top === 'wash') {
      const x0 = -W * 0.02,
        x1 = W * 0.42;
      for (const z of [-2.2, -4]) washing(k, [x0, y + 2.1, z], [x1, y + 2.1, z], r, 7);
      k.paint('#7a5a3c');
      for (const x of [x0, x1]) bar(k, [x, y, -3.1], [x, y + 2.3, -3.1], 0.05, 4);
    }
    if (top === 'terrace') {
      k.paint('#7a5a3c');
      const x0 = -W * 0.1,
        x1 = W * 0.44;
      for (const x of [x0, x1]) for (const z of [-1.2, -5]) bar(k, [x, y, z], [x, y + 2.7, z], 0.06, 4);
      for (let i = 0; i < 4; i++) {
        const z = -1.2 - i * 1.27;
        led(k, WARM, 7);
        for (let j = 0; j < 8; j++) {
          const t = j / 7;
          k.ball(0.075, { x: lerp(x0, x1, t), y: y + 2.7 - Math.sin(Math.PI * t) * 0.35, z, ico: 0 });
        }
      }
      k.paint(r.pick([teal, coral, '#3f5f8a']))
        .box(1.7, 0.5, 0.8, { x: x0 + 1.6, y, z: -3 })
        .box(1.7, 0.5, 0.8, { x: x0 + 1.6, y, z: -4.4 });
    }
    if (top === 'bill' || top === 'neon') {
      const bl = top === 'bill',
        nm = bl ? 'bill:' + (r(), ROOF_BILLS[seed % 6]) : 'neon:' + r.pick(['kasi', 'kahawa', 'muziki', 'nyota', 'disko']),
        hh = bl ? Math.min(5, W * 0.42) : 3.4,
        ww = Math.min(W * 0.95, hh * aspectOf(nm));
      k.group({ y: y + 0.8, z: -1 }, () => {
        k.paint('#33363e');
        for (const s of [-0.38, 0, 0.38]) {
          bar(k, [s * ww, -0.9, -2.2], [s * ww, hh * 0.9, -0.1], 0.09, 3);
          bar(k, [s * ww, -0.9, -0.12], [s * ww, hh, -0.12], 0.09, 3);
        }
        k.paint('#17161f').box(ww + 0.3, hh + 0.3, 0.2, { y: -0.15, z: -0.13 });
        k.print(nm, ww, hh, { y: hh / 2, z: 0, glow: bl ? -1.3 : 3.2 });
      });
    }
    k.ground(2.2, 0.35);
  };
  const p = prop(
    [
      [draw(0), 70],
      [draw(1), 230],
      [draw(2), 1600],
    ],
    { material: structMaterial({ facade: true }) },
  );
  p.dims.w = W;
  return p;
}
/** A whole city block for the middle distance: buildings back to back round a yard, lit streets and the lights of cars along its edges. Origin in the middle, on the ground. w, d: size of the built part. */
export function cityBlock({ seed = 1, w = 84, d = 58 } = {}) {
  const r0 = rng(seed * 433 + 7),
    plan = [],
    deep = Math.min(d / 2 - 0.5, 15);
  for (const s of [0, 1])
    for (let x = -w / 2; x < w / 2 - 7;) {
      let bw = r0.pick([9, 13, 13, 17, 21]);
      if (w / 2 - x - bw < 7) bw = w / 2 - x;
      plan.push({
        x: x + bw / 2,
        w: bw - 0.05,
        back: s,
        n: r0.chance(0.12) ? r0.int(9, 14) : r0.int(2, 8),
        style: r0.pick(['flats', 'flats', 'punch', 'grid', 'strip', 'fins']),
        c: r0.pick(PAINTS),
        seed: r0.int(1, 96),
        sign: r0.chance(0.24),
        top: r0(),
      });
      x += bw + (r0.chance(0.2) ? r0.range(1.5, 4) : 0);
    }
  const draw = lod => k => {
    for (const p of plan)
      k.group({ x: p.back ? -p.x : p.x, ry: p.back ? Math.PI : 0 }, () =>
        k.group({ z: d / 2, x: p.back ? 2 * 0 : 0 }, () => {
          const P = rect(p.w, deep),
            H = 4.4 + p.n * 3.1;
          if (lod > 1) {
            k.paint(p.c, { gloss: -0.5, tint: 1 }).tower(P, 0, H, p.style, { seed: p.seed, storey: 3.1 });
            return;
          }
          k.paint(mix(p.c, '#2a2430', 0.45)).tower(P, 0, 4.4, 'shop', { seed: p.seed, storey: 4.4, bay: 4.2, roof: false });
          k.paint(p.c, { gloss: -0.5, tint: 1 }).tower(P, 4.4, H, p.style, { seed: p.seed, storey: 3.1 });
          if (lod) return;
          k.paint(mix(p.c, '#ffffff', 0.15), { gloss: -0.4, tint: 0.5 });
          belt(k, P, H - 0.1, 0.9, 0.2);
          belt(k, P, 4.2, 0.4, 0.5);
          k.paint(mix(p.c, '#000000', 0.3)).box(4, 2.6, 4, { x: -p.w * 0.2, y: H, z: -deep * 0.6 });
          tank(k, p.w * 0.24, H, -deep * 0.5, 1, null, 1);
          if (p.n < 9 && p.style === 'flats')
            for (let f = 0; f < p.n; f++) k.paint(mix(p.c, '#ffffff', 0.2), { tint: 1 }).box(p.w - 1.4, 0.95, 1, { y: 4.3 + f * 3.1, z: 0.5 });
          if (p.sign) {
            const bl = p.top > 0.5,
              nm = bl
                ? 'bill:' + ['rally', 'eclipse', 'kasi', 'ukwaju', 'jiji', 'chai'][p.seed % 6]
                : 'neon:' + ['kasi', 'kahawa', 'muziki', 'nyota', 'disko', 'samaki'][p.seed % 6],
              hh = bl ? 4.6 : 3.6,
              ww = Math.min(p.w, hh * aspectOf(nm));
            k.paint('#17161f').box(ww + 0.4, hh + 0.4, 0.3, { y: H + 0.8, z: -0.6 });
            k.print(nm, ww, hh, { y: H + 1 + hh / 2, z: -0.43, glow: bl ? -1.3 : 3 });
          }
        }),
      );
    // the streets round it: asphalt warmed by lamps, and traffic as points of light
    k.paint('#ffffff', { glow: -0.8 });
    const dim = new THREE.Color('#2b2230'),
      hot = new THREE.Color('#c07a40'),
      strip = (len, put) => {
        const m = lod ? 3 - lod : Math.max(2, Math.round(len / 7)) * 2,
          pos = [],
          lit = [];
        for (let i = 0; i < m; i++) {
          const a = (i / m - 0.5) * len,
            b = a + len / m;
          for (const [p, q] of lod > 1
            ? [[-4, 4]]
            : [
                [-4, 0],
                [0, 4],
              ])
            for (const [t, x, j] of [
              [a, p, i],
              [b, p, i + 1],
              [b, q, i + 1],
              [a, p, i],
              [b, q, i + 1],
              [a, q, i],
            ]) {
              pos.push(...put(t, x));
              lit.push(lod > 1 ? 0.32 : (lod ? 0.5 : j % 2 ? 1 : 0.16) * (x ? 0.45 : 1));
            }
        }
        let j = 0;
        k.raw(pos, { crease: 1, shade: (x, y, z, c) => c.copy(dim).lerp(hot, lit[j++]) });
      };
    for (const s of [-1, 1]) {
      strip(w + 18, (t, x) => [t, 0.06, s * (d / 2 + 4.6) - x]);
      strip(d + 16, (t, x) => [s * (w / 2 + 5) + x, 0.07, t]);
    }
    if (lod > 1) return;
    const r = rng(seed + 5);
    for (let i = 0; i < (lod ? 6 : 12); i++) {
      const s = r.sign(),
        e = r.sign(),
        x = r.range(-w / 2, w / 2);
      k.paint(e > 0 ? '#fff0d0' : '#ff3a24', { glow: -9 });
      for (const q of [-0.6, 0.6])
        k.quad(
          [x + e * 0.1, 0.5, s * (d / 2 + 4.6) + q + 0.22 + e * 1.6],
          [x + e * 0.1, 0.95, s * (d / 2 + 4.6) + q + 0.22 + e * 1.6],
          [x + e * 0.1, 0.95, s * (d / 2 + 4.6) + q - 0.22 + e * 1.6],
          [x + e * 0.1, 0.5, s * (d / 2 + 4.6) + q - 0.22 + e * 1.6],
          { two: true },
        );
    }
    k.paint('#ffb35c', { glow: -8 });
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) {
        const x = -w / 2 + ((i + 0.5) * w) / 6,
          z = s * (d / 2 + 1.4);
        if (lod) k.cone(0.34, 0.5, { x, y: 6.9, z, seg: 3, base: false });
        else k.box(0.5, 0.3, 0.5, { x, y: 7, z });
      }
  };
  return prop(
    [
      [draw(0), 190],
      [draw(1), 560],
      [draw(2), 2600],
    ],
    { material: structMaterial({ facade: true }) },
  );
}
/** Covered market walk: shops behind a row of arches, an iron roof over the pavement and bulbs on strings. */
export function arcade({ bays = 5, seed = 1 } = {}) {
  const B = 4.2,
    W = bays * B + 0.5,
    D = 7.6,
    r0 = rng(seed * 71),
    col = r0.pick(['#e0b88a', '#d8c2a0', '#c9a08a', '#b8c0a8']),
    roof = r0.pick(['#8a4a3a', '#4a7a78', '#a87a3a']),
    kind = r0.pick(['round', 'pointed', 'seg']);
  const draw = lod => k => {
    const r = rng(seed * 9 + 2),
      H = 4.3;
    k.paint(col, { gloss: -0.85, tint: 1 });
    if (lod > 1) {
      k.box(W, 5.4, D, { z: -D / 2 });
      k.paint('#ffb45a', { glow: -2.4 }).box(W - 1, 2.6, 0.1, { y: 0.4, z: 0.02 });
      return;
    }
    k.wall(
      [
        [-W / 2, -0.9],
        [W / 2, -0.9],
        [W / 2, 5.3],
        [-W / 2, 5.3],
      ],
      Array.from({ length: bays }, (_, i) => archPts(-W / 2 + 0.25 + (i + 0.5) * B, -0.4, B - 0.75, H - 0.15, kind, lod ? 4 : 9)),
      { deep: 0.5 },
    );
    k.box(W, 5.3, 0.3, { z: -D + 0.15 })
      .box(0.3, 5.3, D, { x: -W / 2 + 0.15, z: -D / 2 })
      .box(0.3, 5.3, D, { x: W / 2 - 0.15, z: -D / 2 });
    k.paint(mix(col, '#ffffff', 0.3), { gloss: -0.6 });
    k[lod ? 'box' : 'block'](W + 0.3, 0.3, 0.75, { b: 0.06, y: 5.2, z: -0.25 });
    k.paint('#6b625a', { gloss: -0.5 }).box(W + 0.3, 0.14, D + 0.9, { z: -D / 2 + 0.3, y: 0 });
    k.paint('#4a4038')
      .geo(new THREE.PlaneGeometry(W, D), { rx: Math.PI / 2, y: 4.6, z: -D / 2 })
      .geo(new THREE.PlaneGeometry(W, D), { rx: -Math.PI / 2, y: 5.28, z: -D / 2 });
    for (let i = 0; i < bays; i++)
      k.group({ z: -3.1, y: 0.14 }, () =>
        shopfront(k, -W / 2 + 0.25 + (i + 0.5) * B, B - 0.3, 4.0, { name: SHOP_IDS[(i * 5 + seed * 3) % SHOP_IDS.length], lod, r }),
      );
    for (let i = 0; i < bays; i++) {
      const nm = SHOP_IDS[(i * 5 + seed * 3) % SHOP_IDS.length],
        sw = Math.min(B - 0.5, 0.86 * aspectOf('shop:' + nm));
      if (i % 2 || lod < 2)
        k.print('shop:' + nm, sw, sw / aspectOf('shop:' + nm), { x: -W / 2 + 0.25 + (i + 0.5) * B, y: 4.66, z: 0.03, glow: -0.8, gloss: -0.4 });
    }
    k.group({ y: 3.65, z: 0.1 }, () => {
      for (let i = 0; i < bays; i++) {
        const x0 = -W / 2 + (i * W) / bays,
          x1 = x0 + W / bays;
        k.panel('mabati', [x0, -0.55, 2.3], [x1, -0.55, 2.3], [x1, 0.35, 0], [x0, 0.35, 0], { color: mix(roof, '#ffffff', i % 2 ? 0.1 : 0.2) });
        k.panel('mabati', [x0, 0.33, 0], [x1, 0.33, 0], [x1, -0.57, 2.3], [x0, -0.57, 2.3], { color: '#5a4a42' });
      }
    });
    k.paint('#5a4632', { gloss: -0.4 });
    for (let i = 0; i <= bays; i++) bar(k, [-W / 2 + 0.25 + i * B, 0, 2.2], [-W / 2 + 0.25 + i * B, 3.1, 2.2], 0.07, lod ? 3 : 6);
    if (lod) return;
    for (let i = 0; i < bays; i++) {
      const x = -W / 2 + 0.25 + (i + 0.5) * B;
      bulb(k, x, 3.0, 1.4, 0.1, WARM, -10);
      k.paint(DARK);
      bar(k, [x, 3.0, 1.4], [x, 3.45, 1.4], 0.012, 3);
      k.lamplight(x, 2.9, 1.2, { r: 2.8, k: 0.8 });
      bulb(k, x, 3.7, -1.6, 0.11, WARM, -9);
      k.lamplight(x, 3.4, -1.6, { r: 2.6, k: 0.8 });
      if (r.chance(0.6)) k.print('kanga:' + r.pick(KANGA_IDS), 1.5, 1.0, { x: x + r.range(-0.8, 0.8), y: 2.55, z: 2.24, two: true, sway: 0.04 });
    }
    k.ground(1.4, 0.35);
  };
  const p = prop([
    [draw(0), 80],
    [draw(1), 260],
    [draw(2), 1200],
  ]);
  p.spots = Array.from({ length: bays * 2 }, (_, i) => ({
    x: -W / 2 + 1.4 + (i * B) / 2,
    y: 0.14,
    z: -1.2 + (i % 2) * 0.8,
    ry: ((i % 3) - 1) * 0.5,
  }));
  return p;
}

// ---------------------------------------------------------------- the expressway
/** Hammerhead pier for the raised road. h: ground to underside of the deck. w: width of the head. Painted by the neighbours. */
export function expresswayPier({ h = 11, w = 19, seed = 1, art = true } = {}) {
  const kg = KANGA_IDS[(seed * 3) % KANGA_IDS.length],
    C = '#b3ada6';
  const draw = lod => k => {
    const a = 1.75,
      c = 0.4,
      d = 1.35,
      out = [
        [a - c, d],
        [a, d - c],
        [a, -d + c],
        [a - c, -d],
        [-a + c, -d],
        [-a, -d + c],
        [-a, d - c],
        [-a + c, d],
      ],
      yS = h - 3.4,
      ring = (y, o = 0) => out.map(([x, z]) => [x + Math.sign(x) * o, y, z + Math.sign(z) * o]),
      side = (A, B, p) => {
        for (let j = 0; j < 8; j++) {
          const n = (j + 1) % 8;
          p.push(...A[j], ...A[n], ...B[n], ...A[j], ...B[n], ...B[j]);
        }
        return p;
      };
    k.paint(C, { gloss: -0.52, tint: 1 }).raw(side(ring(-1), ring(yS), []), { crease: 30 });
    const X = w / 2,
      prof = [
        [-a, yS],
        [a, yS],
        [X, h - 1.15],
        [X, h],
        [-X, h],
        [-X, h - 1.15],
      ],
      z = 1.5;
    k.slab(prof, z * 2 - 0.2, { z: -z + 0.1, bevel: 0.1 });
    k.paint('#8d877f', { gloss: -0.7 })[lod ? 'box' : 'block'](5.4, 1.2, 4.6, { b: 0.14, y: -0.9 });
    if (lod > 1) return;
    for (const s of [0, 1])
      k.group({ ry: s * Math.PI }, () => {
        k.print('chevron', 2 * (a - c) + 0.2, 0.9, { y: 0.95, z: d + 0.015, glow: -0.4 });
        if (art)
          k.panel('kanga:' + kg, [-a + c, 1.7, d + 0.015], [a - c, 1.7, d + 0.015], [a - c, 3.6, d + 0.015], [-a + c, 3.6, d + 0.015], {
            gloss: -0.4,
          });
      });
    if (art)
      for (const s of [-1, 1])
        for (const e of [-1, 1])
          k.panel(
            'kanga:' + kg,
            ...(e > 0
              ? [
                  [a + 0.015, 1.7, d - c],
                  [a + 0.015, 1.7, -d + c],
                  [a + 0.015, 3.6, -d + c],
                  [a + 0.015, 3.6, d - c],
                ]
              : [
                  [-a - 0.015, 1.7, -d + c],
                  [-a - 0.015, 1.7, d - c],
                  [-a - 0.015, 3.6, d - c],
                  [-a - 0.015, 3.6, -d + c],
                ]),
            { crop: [0.25, 0, 0.75, 1], gloss: -0.4 },
          );
    if (lod) return;
    led(k, '#ffb866', 7);
    for (const s of [-1, 1]) k.box(1.1, 0.1, 0.3, { x: s * X * 0.55, y: h - 1.95, z: 0 });
    k.ground(2, 0.35);
  };
  return prop([
    [draw(0), 110],
    [draw(1), 380],
    [draw(2), 1400],
  ]);
}
/** Sign bridge across the raised road, facing drivers. width: clear gap between the legs. signs: road: prints, left to right. */
export function gantry({ width = 23, signs = ['kati', 'ziwa'], board = 'led', clear = 6.3 } = {}) {
  const X = width / 2 + 0.5,
    Y = clear + 2.2;
  const draw = lod => k => {
    k.paint('#9aa1aa', { gloss: 0.35 });
    if (lod > 1) {
      for (const s of [-1, 1]) k.box(0.45, Y + 1, 0.45, { x: s * X });
      k.box(width + 1, 1, 0.5, { y: Y });
    } else {
      for (const s of [-1, 1]) {
        for (const z of [-0.42, 0.42]) k[lod ? 'box' : 'block'](0.3, Y + 1.1, 0.3, { b: 0.04, x: s * X, z });
        if (!lod) for (let i = 0; i < 6; i++) bar(k, [s * X, i * 1.45, i % 2 ? -0.42 : 0.42], [s * X, (i + 1) * 1.45, i % 2 ? 0.42 : -0.42], 0.05, 3);
        k.paint(C2)
          .box(1.2, 0.9, 1.6, { x: s * X, y: -0.2 })
          .paint('#9aa1aa', { gloss: 0.35 });
      }
      for (const y of [Y, Y + 1.05]) for (const z of [-0.42, 0.42]) bar(k, [-X, y, z], [X, y, z], 0.075, lod ? 3 : 5);
      const n = Math.round(width / 1.6);
      if (!lod)
        for (let i = 0; i < n; i++)
          for (const z of [-0.42, 0.42])
            bar(k, [lerp(-X, X, i / n), i % 2 ? Y : Y + 1.05, z], [lerp(-X, X, (i + 1) / n), i % 2 ? Y + 1.05 : Y, z], 0.04, 3);
    }
    const all = board ? [...signs, board] : signs,
      tot = all.length,
      gap = 0.5,
      sw = Math.min(6.2, (width - gap * (tot + 1)) / tot);
    all.forEach((nm, i) => {
      const hh = sw / aspectOf('road:' + nm),
        x = (i - (tot - 1) / 2) * (sw + gap);
      if (!lod) k.paint('#2a2d35').block(sw + 0.16, hh + 0.16, 0.14, { b: 0.03, x, y: Y + 0.5 - hh / 2 - 0.08, z: 0.62 });
      k.print('road:' + nm, sw, hh, { x, y: Y + 0.5, z: 0.7, glow: nm === 'led' ? 1.2 : -0.95 });
      if (lod < 2) k.group({ ry: Math.PI, x, y: Y + 0.5, z: 0.55 }, () => k.paint('#5a5f68').geo(new THREE.PlaneGeometry(sw, hh)));
      if (lod) return;
      k.paint(DARK);
      for (const s of [-0.3, 0.3]) bar(k, [x + s * sw, Y + 0.5 - hh / 2 - 0.1, 0.6], [x + s * sw, Y + 0.3 - hh / 2, 1.5], 0.03, 3);
      led(k, WARM, 8);
      for (const s of [-0.3, 0.3]) k.box(0.5, 0.07, 0.16, { x: x + s * sw, y: Y + 0.27 - hh / 2, z: 1.5 });
    });
  };
  return prop([
    [draw(0), 130],
    [draw(1), 420],
    [draw(2), 1400],
  ]);
}
const C2 = '#8d877f';

// ---------------------------------------------------------------- light
const CONE = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: true,
    defines: { FOG_FADE: 1 },
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    vertexShader:
      'varying vec3 vC,vR,vV;varying float vH;\n#include <fog_pars_vertex>\nvoid main(){vC=instanceColor;vH=position.y;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vR=vec3(position.x,0.,position.z);vV=cameraPosition-w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader:
      'varying vec3 vC,vR,vV;varying float vH;uniform float uNight,uWet;\n#include <fog_pars_fragment>\nvoid main(){float f=abs(dot(normalize(vR.xz),normalize(vV.xz+1e-4)));float a=pow(clamp(1.+vH,0.,1.),2.2)*f*f*f*smoothstep(3.,16.,length(vV));gl_FragColor=vec4(vC*a*(.5+.8*uWet)*smoothstep(.1,.7,uNight),1.);\n#include <fog_fragment>\n}',
  });
let coneMat = null;
const LAMPS = {
  street: {
    h: 8.2,
    arm: 2.2,
    color: '#ffb35c',
    w: 25,
    power: 0.42,
    draw: (k, L, lod) => {
      k.paint('#565b64', { gloss: 0.3 });
      if (lod) {
        bar(k, [0, 0, 0], [0, L.h, 0], 0.09, 4);
        bar(k, [0, L.h - 0.2, 0], [0, L.h, L.arm], 0.06, 3);
      } else {
        k.cyl(0.075, 0.12, L.h - 1, { seg: 7 });
        k.tube(
          [
            [0, L.h - 1, 0],
            [0, L.h - 0.25, 0.25],
            [0, L.h, 0.9],
            [0, L.h, L.arm],
          ],
          [0.075, 0.05],
          { sides: 6, seg: 7, cap: false },
        );
        k.block(0.34, 0.7, 0.34, { b: 0.04 });
      }
      k.paint('#3a3e46').box(0.34, 0.13, 0.8, { y: L.h - 0.06, z: L.arm + 0.1 });
    },
  },
  twin: {
    h: 11.5,
    arm: 2.6,
    color: '#ffd9a0',
    w: 25,
    power: 0.46,
    two: true,
    draw: (k, L, lod) => {
      k.paint('#8a929c', { gloss: 0.35 });
      if (lod) {
        bar(k, [0, 0, 0], [0, L.h, 0], 0.1, 4);
        bar(k, [0, L.h, -L.arm], [0, L.h, L.arm], 0.06, 3);
      } else {
        k.cyl(0.08, 0.15, L.h, { seg: 7 });
        for (const s of [-1, 1])
          k.tube(
            [
              [0, L.h - 0.9, 0],
              [0, L.h - 0.2, s * 0.6],
              [0, L.h, s * L.arm],
            ],
            0.05,
            { sides: 5, seg: 5, cap: false },
          );
      }
      k.paint('#3a3e46');
      for (const s of [-1, 1]) k.box(0.3, 0.1, 1, { y: L.h - 0.04, z: s * (L.arm + 0.1) });
    },
  },
  old: {
    h: 4.3,
    arm: 0,
    color: '#ffb050',
    w: 12,
    power: 0.5,
    draw: (k, L, lod) => {
      k.paint('#1f3a3a', { gloss: 0.35 });
      if (lod) bar(k, [0, 0, 0], [0, L.h - 0.6, 0], 0.07, 4);
      else
        k.lathe(
          [
            [0.22, 0],
            [0.22, 0.12],
            [0.12, 0.3],
            [0.085, 0.9],
            [0.06, 1.1],
            [0.055, L.h - 0.9],
            [0.1, L.h - 0.8],
            [0.06, L.h - 0.7],
            [0.13, L.h - 0.62],
          ],
          { seg: 8 },
        );
      k.cone(0.27, 0.26, { y: L.h - 0.1, seg: lod ? 4 : 6 });
      if (!lod)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          bar(k, [Math.sin(a) * 0.13, L.h - 0.62, Math.cos(a) * 0.13], [Math.sin(a) * 0.22, L.h - 0.1, Math.cos(a) * 0.22], 0.012, 3);
        }
      k.paint('#ffcf8a', { glow: -8 }).cyl(0.19, 0.11, 0.48, { y: L.h - 0.6, seg: lod ? 4 : 6 });
    },
  },
  solar: {
    h: 6.2,
    arm: 1.1,
    color: '#e6f0ff',
    w: 15,
    power: 0.42,
    draw: (k, L, lod) => {
      k.paint('#c9c4b8', { gloss: -0.2 });
      if (lod) bar(k, [0, 0, 0], [0, L.h, 0], 0.07, 4);
      else k.cyl(0.06, 0.09, L.h, { seg: 7 });
      bar(k, [0, L.h - 0.3, 0], [0, L.h - 0.1, L.arm], 0.04, 4);
      k.paint('#16263a', { gloss: 0.8 }).box(1.0, 0.05, 0.7, { y: L.h + 0.08, rx: 0.35 });
      k.paint('#3a3e46').box(0.26, 0.1, 0.6, { y: L.h - 0.12, z: L.arm });
    },
  },
};
/** Street lamps with their light on the ground and in the air. items: [{ x, y, z, ry }], +Z of each reaching over the road. style: street, twin (both sides, for a central strip), old (coast town), solar.
 *  Add .group to the scene and call update(cameras) once a frame. ground(x, z, y): height of the surface under the light, if it is not the lamp's own foot. */
export class StreetLamps {
  constructor({ items, style = 'street', color, cones = true, ground = null } = {}) {
    const L = LAMPS[style],
      c = new THREE.Color(color || L.color),
      hex = '#' + c.getHexString(),
      arms = L.two ? [1, -1] : [1],
      draw = lod => k => {
        L.draw(k, L, lod);
        if (style !== 'old') {
          k.paint(hex, { glow: -13 });
          for (const s of arms) k.box(0.24, 0.05, 0.6, { y: L.h - 0.11, z: s * (L.arm + 0.1) });
        }
      };
    this.group = new THREE.Group();
    this.field = plant(
      prop([
        [draw(0), 70],
        [draw(1), 700],
      ]),
      items,
    );
    this.group.add(this.field.group);
    const pools = [],
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      P = new THREE.Vector3(),
      S = new THREE.Vector3();
    for (const i of items)
      for (const s of arms) {
        const x = i.x + Math.sin(i.ry || 0) * s * L.arm,
          z = i.z + Math.cos(i.ry || 0) * s * L.arm;
        pools.push({
          x,
          y: ground ? ground(x, z, i.y || 0) : i.y || 0,
          z,
          ry: i.ry || 0,
          w: L.w,
          l: L.w,
          color: hex,
          power: L.power,
          top: (i.y || 0) + L.h,
        });
      }
    this.pools = new LightPools(pools);
    this.group.add(this.pools.mesh);
    if (cones && style !== 'old') {
      const g = new THREE.CylinderGeometry(0.06, 1, 1, 12, 1, true).translate(0, -0.5, 0);
      this.cones = new THREE.InstancedMesh(g, (coneMat ||= CONE()), pools.length);
      this.cones.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(pools.length * 3), 3);
      pools.forEach((p, i) => {
        const h = Math.min(L.h, p.top - p.y) - 0.2;
        this.cones.setMatrixAt(i, M.compose(P.set(p.x, p.top - 0.15, p.z), q.setFromAxisAngle(up, 0), S.set(h * 0.5, h, h * 0.5)));
        this.cones.instanceColor.setXYZ(i, c.r * 0.22, c.g * 0.22, c.b * 0.22);
      });
      this.cones.computeBoundingSphere();
      this.cones.renderOrder = 4;
      this.cones.layers.set(3);
      this.group.add(this.cones);
    }
  }
  update(cams) {
    this.field.update(cams);
  }
  dispose() {
    this.field.dispose();
    this.pools.dispose();
    if (this.cones) {
      this.cones.geometry.dispose();
      this.cones.dispose();
    }
  }
}
/** Neon board on brackets, readable from both sides; its bracket side is on z = 0 and it reaches out along +Z. name: any neon: print. */
export function neonSign({ name = 'kahawa', h = 2 } = {}) {
  const w = h * aspectOf('neon:' + name);
  const draw = lod => k =>
    k.group({ z: 0.5 + w / 2 }, () => {
      k.paint('#14121b').box(0.24, h + 0.2, w + 0.2, { base: false });
      for (const s of [-1, 1]) k.print('neon:' + name, w, h, { x: s * 0.13, ry: (s * Math.PI) / 2, glow: 3.4 });
      if (lod) return;
      k.paint(DARK);
      for (const q of [-0.32, 0.32]) k.box(0.07, 0.07, 0.7, { y: h * q, z: -w / 2 - 0.25, base: false });
    });
  return prop([
    [draw(0), 90],
    [draw(1), 700],
  ]);
}
/** Big roadside hoarding on one leg, printed on both faces and lit from below. name: a bill: print. */
export function billboard({ name = 'rally', back = 'eclipse', w = 14, clear = 7 } = {}) {
  const h = w / 2;
  const draw = lod => k => {
    k.paint('#5a606a', { gloss: 0.3 }).cyl(0.45, 0.6, clear + h * 0.6, { seg: lod ? 6 : 14, z: -0.7 });
    k.paint('#3a3e46')
      .box(w, 0.5, 0.7, { y: clear + 0.2, z: -0.7 })
      .box(w, 0.5, 0.7, { y: clear + h * 0.6, z: -0.7 });
    for (const [s, n] of [
      [0, name],
      [1, back],
    ])
      k.group({ y: clear + h / 2, z: -0.7, ry: s * Math.PI }, () => {
        k.paint('#1a1b22').box(w + 0.3, h + 0.3, 0.12, { z: 0.56, base: false });
        k.print('bill:' + n, w, h, { z: 0.63, glow: -1.3 });
        if (lod) return;
        k.paint('#5a606a', { gloss: 0.3 }).box(w, 0.06, 1.1, { y: -h / 2 - 0.5, z: 1.1 });
        for (let i = 0; i < 5; i++) {
          const x = ((i - 2) * w) / 5;
          k.paint(DARK);
          bar(k, [x, -h / 2 - 0.4, 1.5], [x, -h / 2 - 0.1, 1.9], 0.04, 3);
          led(k, WARM, 10).box(0.7, 0.1, 0.24, { x, y: -h / 2 - 0.1, z: 1.9 });
        }
      });
    k.ground(2, 0.4);
  };
  return prop([
    [draw(0), 120],
    [draw(1), 1000],
  ]);
}

// ---------------------------------------------------------------- crossing, waiting, selling
/** Steel footbridge over the road. span: between the stair towers; clear: height underneath. Cars pass along Z. spots: places on the deck for a Crowd. */
export function footbridge({ span = 26, clear = 6.4, seed = 1 } = {}) {
  const X = span / 2,
    Y = clear + 0.5,
    r0 = rng(seed),
    col = r0.pick(['#1f8a86', '#c9502c', '#3f5fa8', '#d9a02a']),
    rf = mix(col, '#ffffff', 0.25);
  const draw = lod => k => {
    k.paint('#6b6f78', { gloss: -0.2 }).box(span + 2, 0.22, 2.6, { y: Y - 0.2 });
    const z = 1.32,
      n = Math.round(span / 2.2);
    k.paint(col, { gloss: 0.3 });
    for (const s of [-1, 1]) {
      for (const y of [Y, Y + 2.5]) {
        if (lod) k.box(span + 2, 0.2, 0.14, { y, z: s * z });
        else k.block(span + 2, 0.22, 0.16, { b: 0.03, y, z: s * z });
      }
      if (lod < 2)
        for (let i = 0; i < n; i++) {
          const a = lerp(-X - 1, X + 1, i / n),
            b = lerp(-X - 1, X + 1, (i + 1) / n);
          bar(k, [a, i % 2 ? Y : Y + 2.5, s * z], [b, i % 2 ? Y + 2.5 : Y, s * z], 0.07, lod ? 3 : 4);
          if (!lod) bar(k, [b, Y, s * z], [b, Y + 2.5, s * z], 0.045, 3);
        }
    }
    k.paint(rf, { gloss: 0.2 });
    const m = lod ? 4 : 7,
      p = [];
    for (let i = 0; i < m; i++) {
      const a = -Math.PI * 0.5 + (i / m) * Math.PI,
        b = a + Math.PI / m,
        f = t => [Math.sin(t) * 1.55, Y + 2.55 + Math.cos(t) * 0.5];
      const [z0, y0] = f(a),
        [z1, y1] = f(b);
      p.push(-X - 1.3, y1, z1, -X - 1.3, y0, z0, X + 1.3, y0, z0, -X - 1.3, y1, z1, X + 1.3, y0, z0, X + 1.3, y1, z1);
    }
    k.raw(p, { crease: 40 });
    k.paint(mix(rf, '#000000', 0.4)).raw(
      p
        .reduce((a, _, i) => (i % 9 ? a : a.concat(p.slice(i, i + 3), p.slice(i + 6, i + 9), p.slice(i + 3, i + 6))), [])
        .map((v, i) => (i % 3 === 1 ? v - 0.05 : v)),
      { crease: 40 },
    );
    for (const s of [-1, 1]) {
      k.paint('#a49e96', { gloss: -0.5 });
      k[lod ? 'box' : 'block'](0.7, Y, 1.7, { b: 0.08, x: s * (X + 0.7) });
      const L = Y / 0.62;
      if (lod) {
        k.paint('#8d877f').box(2.4, 0.4, L * 1.17, { x: s * (X + 2.4), y: Y / 2 - 0.2, z: L / 2 - 1.3, rx: 0.555 });
        continue;
      }
      const steps = Math.round(Y / 0.36);
      k.paint('#8d877f', { gloss: -0.5 });
      for (let i = 0; i < steps; i++) k.box(2.2, 0.14, 0.6, { x: s * (X + 2.4), y: Y - 0.1 - (i * Y) / steps, z: -1.0 + (i * L) / steps });
      k.box(2.6, 0.22, 2.6, { x: s * (X + 2.2), y: Y - 0.2 });
      k.paint(col, { gloss: 0.3 });
      for (const e of [-1, 1]) {
        const x = s * (X + 2.4) + e * 1.15;
        bar(k, [x, Y + 1.0, -1.0], [x, 1.0, -1.0 + L], 0.05, 4);
        bar(k, [x, Y - 0.25, -1.0], [x, -0.1, -1.0 + L], 0.1, 4);
        for (let i = 0; i < 7; i++) {
          const t = i / 6;
          bar(k, [x, lerp(Y, 0, t), -1 + L * t], [x, lerp(Y + 1, 1, t), -1 + L * t], 0.035, 3);
        }
      }
    }
    if (lod > 1) return;
    for (const s of [0, 1])
      k.group({ ry: s * Math.PI }, () => {
        k.print(s ? 'banner:check' : 'banner:finish', Math.min(14, span * 0.6), 0, { y: Y + 0.82, z: 1.42, glow: -0.6 });
      });
    if (lod) return;
    led(k, '#ffe2b0', 9);
    for (let i = 0; i < 5; i++)
      k.box(1.3, 0.06, 0.16, { x: ((i - 2) * span) / 5, y: Y - 0.24, z: 0 }).box(1.3, 0.06, 0.12, { x: ((i - 2) * span) / 5, y: Y + 2.9, z: 0 });
    k.ground(1.6, 0.35);
  };
  const p = prop([
    [draw(0), 120],
    [draw(1), 380],
    [draw(2), 1200],
  ]);
  p.spots = Array.from({ length: Math.round(span / 0.75) }, (_, i) => ({
    x: -X + 0.6 + i * 0.75,
    y: Y + 0.02,
    z: i % 2 ? 0.75 : -0.75,
    ry: i % 2 ? 0 : Math.PI,
  }));
  return p;
}
/** Bus stage: curved shelter, bench, lit advert, route sign. spots: people waiting. */
export function busStage({ seed = 1 } = {}) {
  const W = 8.4,
    r0 = rng(seed),
    col = r0.pick([teal, '#c9502c', '#3f5fa8']);
  const draw = lod => k => {
    k.paint('#7d776f', { gloss: -0.5 }).box(W + 1.6, 0.16, 3.2, { z: -0.7 });
    k.paint(col, { gloss: 0.35 });
    const m = lod ? 3 : 7,
      p = [],
      f = t => [lerp(-1.95, 0.75, t), 2.75 + Math.sin(t * 1.9 + 0.25) * 0.55];
    for (let i = 0; i < m; i++) {
      const [z0, y0] = f(i / m),
        [z1, y1] = f((i + 1) / m);
      p.push(-W / 2, y0, z0, W / 2, y1, z1, W / 2, y0, z0, -W / 2, y0, z0, -W / 2, y1, z1, W / 2, y1, z1);
    }
    k.raw(p, { crease: 40 });
    k.paint(mix(col, '#ffffff', 0.55)).raw(
      p
        .reduce((a, _, i) => (i % 9 ? a : a.concat(p.slice(i, i + 3), p.slice(i + 6, i + 9), p.slice(i + 3, i + 6))), [])
        .map((v, i) => (i % 3 === 1 ? v - 0.06 : v)),
      { crease: 40 },
    );
    k.paint('#d8dde2', { gloss: 0.3 });
    for (const x of [-W / 2 + 0.3, 0, W / 2 - 0.3]) k.box(0.12, 3.1, 0.12, { x, z: -1.85 });
    k.paint('#9ab4bc', { gloss: 0.8 });
    if (!lod) for (const x of [-2, 2]) k.box(3.4, 1.7, 0.04, { x, y: 0.75, z: -1.86 });
    k.paint('#7a5230', { gloss: 0.1 });
    for (let i = 0; i < 3; i++) k.box(W - 2.8, 0.06, 0.13, { x: -0.9, y: 0.5, z: -1.5 + i * 0.17 });
    if (!lod) {
      k.paint('#8f98a3', { gloss: 0.4 });
      for (const x of [-3.2, -0.9, 1.4]) k.box(0.08, 0.5, 0.4, { x, z: -1.33 });
    }
    k.group({ x: W / 2 - 0.15, z: -0.75, ry: -Math.PI / 2 }, () => {
      for (const s of [0, 1])
        k.group({ ry: s * Math.PI }, () => {
          k.paint('#20222a').box(1.5, 2.3, 0.1, { y: 0.3, z: 0.06 });
          k.print('ws:poster', 1.32, 2.04, { y: 1.42, z: 0.12, glow: -1.7 });
        });
    });
    k.paint('#d8dde2', { gloss: 0.3 });
    k.cyl(0.05, 0.05, 3.4, { x: -W / 2 - 0.3, z: 0.6, seg: 6 });
    for (const s of [0, 1])
      k.group({ x: -W / 2 - 0.3, y: 3.0, z: 0.6, ry: s * Math.PI }, () => k.print('shop:basi', 1.7, 0, { x: 0, z: 0.07, glow: -1.1 }));
    if (lod) return;
    led(k, '#f4fbff', 9).box(W - 1.4, 0.06, 0.12, { y: 3.02, z: -0.8 });
    k.lamplight(0, 2.9, -0.8, { r: 3, k: 0.9 });
    k.paint('#3a5a3f').cyl(0.24, 0.2, 0.75, { x: W / 2 + 0.5, z: -1.2, seg: 8 });
    k.ground(1.2, 0.3);
  };
  const p = prop([
    [draw(0), 70],
    [draw(1), 320],
  ]);
  p.spots = [
    [-2.6, 0],
    [-1.4, 0.15],
    [0.2, -0.1],
    [1.7, 0.1],
    [2.8, -0.1],
  ].map(([x, z], i) => ({ x, y: 0.16, z: z - 0.3, ry: ((i % 3) - 1) * 0.4 }));
  return p;
}
/** Painted kiosk with its hatch open. spot: where the seller stands. */
export function kiosk({ seed = 1 } = {}) {
  const r0 = rng(seed * 5 + 1),
    col = r0.pick(['#2f8f5a', '#c9402c', '#2f6fb8', '#d99a1e', '#7a4aa8']),
    nm = r0.pick(['duka-usiku', 'fundi-simu', 'madafu', 'miwa', 'mandazi', 'barafu', 'kahawa-tamu']);
  const draw = lod => k => {
    const r = rng(seed);
    k.paint(col, { gloss: -0.3, tint: 0.5 });
    if (lod) k.box(2.3, 2.3, 1.7, { y: 0.15, z: -0.85 });
    else {
      k.wall(
        [
          [-1.15, -0.4],
          [1.15, -0.4],
          [1.15, 2.45],
          [-1.15, 2.45],
        ],
        [archPts(0, 1.05, 1.8, 1.0, 'flat')],
        { deep: 0.1 },
      );
      k.box(0.08, 2.45, 1.6, { x: -1.11, z: -0.8 }).box(0.08, 2.45, 1.6, { x: 1.11, z: -0.8 }).box(2.3, 2.45, 0.08, { z: -1.6 });
    }
    k.print('in:' + INSIDE[nm], 1.75, 0.98, { y: 1.55, z: lod ? 0.01 : -0.7, glow: -1.8 });
    k.print('shop:' + nm, 2.2, 0.62, { y: 2.8, z: 0.06, glow: -1 });
    k.paint(mix(col, '#000000', 0.4))
      .box(2.3, 0.68, 0.1, { y: 2.46, z: 0 })
      .box(2.7, 0.1, 2.3, { y: 2.45, z: -0.6 });
    if (lod) return;
    k.paint('#d8cbb0', { gloss: -0.3 }).block(2.2, 0.07, 0.42, { b: 0.02, y: 1.0, z: 0.2 });
    for (let i = 0; i < 6; i++)
      k.paint(r.pick([red, yolk, teal, '#3f8fd0', '#7aa632']), { gloss: 0.3 }).cyl(0.05, 0.06, r.range(0.16, 0.3), {
        x: -0.85 + i * 0.34,
        y: 1.07,
        z: 0.2,
        seg: 6,
      });
    k.group({ y: 2.08, z: 0.05, rx: -0.35 }, () => k.paint(mix(col, '#ffffff', 0.2)).box(1.9, 0.05, 1.0, { z: 0.5 }));
    bulb(k, 0, 1.95, 0.1, 0.08, WARM, -10);
    k.lamplight(0, 1.9, 0.3, { r: 1.8, k: 0.9 });
    k.ground(0.7, 0.4);
  };
  const p = prop([
    [draw(0), 60],
    [draw(1), 320],
  ]);
  p.spot = { x: 0, y: 0.1, z: -0.45 };
  return p;
}

// ---------------------------------------------------------------- wires
/** Power pole with a transformer, meters and coils of spare cable. arms: where wires leave, in the prop's space. */
export function utilityPole({ h = 8.5, seed = 1 } = {}) {
  const box = seed % 2;
  const draw = lod => k => {
    k.paint('#6b5442', { gloss: -0.6 }).cyl(0.11, 0.17, h, { seg: lod ? 4 : 8 });
    k.box(2.2, 0.13, 0.13, { y: h - 0.7 }).box(1.6, 0.13, 0.13, { y: h - 1.5 });
    if (lod) return;
    k.paint('#d8dde2', { gloss: 0.4 });
    for (const [y, n, w] of [
      [h - 0.57, 4, 2],
      [h - 1.37, 3, 1.4],
    ])
      for (let i = 0; i < n; i++)
        k.lathe(
          [
            [0.05, 0],
            [0.07, 0.05],
            [0.04, 0.09],
            [0.06, 0.14],
            [0, 0.18],
          ],
          { x: -w / 2 + (i * w) / (n - 1), y, seg: 6 },
        );
    if (box) {
      k.paint('#7d868f', { gloss: 0.2 }).cyl(0.36, 0.36, 0.95, { x: 0.5, y: h - 3.2, seg: 10 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        k.box(0.05, 0.7, 0.12, { x: 0.5 + Math.cos(a) * 0.4, y: h - 3.1, z: Math.sin(a) * 0.4, ry: -a });
      }
    }
    k.paint('#3a3e46').box(0.36, 0.5, 0.22, { y: 1.5, z: 0.2 });
    k.paint(ink);
    for (let i = 0; i < 4; i++) k.torus(0.2 + i * 0.035, 0.022, { x: -0.2, y: h - 2.2 - i * 0.03, z: 0.1 + i * 0.03, sides: 3, seg: 10 });
    k.print('warn:radi', 0.3, 0.36, { y: 2.3, z: 0.16 });
    k.ground(1, 0.35);
  };
  const p = prop([
    [draw(0), 60],
    [draw(1), 260],
  ]);
  p.arms = [...[-1, -0.33, 0.33, 1].map(x => [x, h - 0.4, 0]), ...[-0.7, 0, 0.7].map(x => [x, h - 1.2, 0])];
  return p;
}
/** Sagging wires between pairs of points: [[a, b, sag?], ...]. One mesh for the lot. */
export const wires = (spans, o) => {
  const k = new PaintKit();
  cables(k, spans, o);
  return solid(k.build(), structMaterial(), { receive: false });
};
/** The same drawn into a kit, for putting long runs into a Batch piece by piece. */
export function cables(k, spans, { r = 0.02, color = '#15141a', seg = 6 } = {}) {
  k.paint(color);
  for (const [a, b, s] of spans) k.cable(a, b, s ?? Math.hypot(b[0] - a[0], b[2] - a[2]) * 0.035, r, { seg });
}
