// The parts bin: everything bolted to a car body that several cars share. Every function takes the kit first and draws in the car's own space.
import { Skin, rim, sheet, sweep, circle, fillet } from './skin.js';
import { LAMP } from './paint.js';
import { wheelSet } from './wheels.js';
import { clamp, lerp, smooth } from '../../core/math.js';

// ── Bodywork ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Net warp that swells the body round each wheel. list: [{ z, y, r, w, to, out, lip, min }]: r where the opening is, w how wide the swell, lip the flat band at its edge,
 *  to: pull the metal out to at least this x (an eyebrow over the tyre), out: push it further still, top: height above which the bodywork is left alone. */
export const flares = list => p => {
  for (const f of list) {
    const min = f.min ?? 0.6;
    if (p[0] < min) continue;
    const d = Math.hypot(p[2] - f.z, p[1] - f.y) - f.r;
    if (d > f.w) continue;
    const l = f.lip ?? 0.02,
      t = d <= l ? 0 : (d - l) / (f.w - l),
      g = (1 - t * t * t * (t * (t * 6 - 15) + 10)) * smooth(min, min + 0.16, p[0]) * (1 - smooth(0, 0.1, p[1] - (f.top ?? f.y + f.r + 0.01))),
      q = (f.to || 0) - p[0],
      pull = (q + Math.sqrt(q * q + 0.0009)) / 2;
    p[0] += (pull + (f.out || 0)) * g;
  }
};

/** Cut both wheel openings, roll the metal over into a lip and line the wells. gap: air above the tyre. min: how far in from the centre the cut may reach. */
export function arches(
  k,
  skin,
  { gap = 0.034, lift = 0.004, min = 0.58, inner = 0.58, flare = 0.1, lip = 'paint', trim = 'black', front = {}, rear = {} } = {},
) {
  for (const [a, o] of [
    [k.axles.front, front],
    [k.axles.rear, rear],
  ]) {
    if (!o) continue;
    const r = a.r + (o.gap ?? gap),
      y = a.r + (o.lift ?? lift),
      c = circle(a.z, y, r),
      m = o.min ?? min,
      w = o.flare ?? flare,
      f = (x, yy, z) => Math.max(c(z, yy), m - x);
    if (k.hi && w) skin.refine((x, yy, z) => Math.max(Math.abs(c(z, yy) - w / 2) - w / 2, m - x), o.fine ?? 0.07, { inside: true });
    const cut = skin.cut(f, k.hi ? 0.07 : 0.17),
      body = (skin = cut.out);
    const loop = cut.loops.sort((p, q) => q.length - p.length)[0];
    if (!loop) continue;
    const dir = [-1, 0, 0];
    k.mat(lip).skin(
      rim(
        loop,
        k.hi
          ? [
              [0, 0],
              [0.004, 0.003],
              [0.015, 0.011],
            ]
          : [
              [0, 0],
              [0.012, 0.012],
            ],
        { dir },
      ),
    );
    k.mat(trim, { ao: 0.6 }).skin(
      rim(
        loop,
        [
          [k.hi ? 0.015 : 0.012, k.hi ? 0.011 : 0.012],
          [0.01, 0.07],
        ],
        { dir },
      ),
    );
    // the well: evenly spaced round the opening and just outside the trim, so nothing shows between them, then a dished end wall behind the wheel
    const len = [0];
    for (let i = 1; i < loop.length; i++) len.push(len[i - 1] + Math.hypot(loop[i][1] - loop[i - 1][1], loop[i][2] - loop[i - 1][2]));
    const N = k.hi ? 18 : 11,
      few = [];
    for (let i = 0, j = 0; i <= N; i++) {
      const t = (len[len.length - 1] * i) / N;
      while (j < len.length - 2 && len[j + 1] < t) j++;
      const u = clamp((t - len[j]) / (len[j + 1] - len[j] || 1), 0, 1),
        P = [0, 1, 2].map(q => lerp(loop[j][q], loop[j + 1][q], u));
      few.push([P[0], Math.atan2(P[1] - y, P[2] - a.z)]);
    }
    const xi = o.inner ?? inner,
      ring = (x, rr) => few.map(([px, t]) => [x ?? Math.max(xi + 0.02, px - 0.056), y + Math.sin(t) * rr, a.z + Math.cos(t) * rr]),
      wall = [ring(xi, r + 0.006), ring(xi - 0.12, r * 0.55), ring(xi - 0.14, 0.001)],
      flip = wall[0][0][2] > wall[0][N][2];
    k.mat('dark', { ao: 0.35 }).skin(sheet([ring(null, r + 0.004), ...wall], { flip }));
    // and panels that carry the end wall down to the sill and a little past the wheel, or you look right through the car behind the tyres
    const hem = [wall[0][0], wall[1][0], wall[2][0], wall[1][N], wall[0][N]],
      low = z => lerp(hem[0][1], hem[4][1], (z - hem[0][2]) / (hem[4][2] - hem[0][2])) - 0.01;
    k.skin(sheet([hem, hem.map(p => [p[0], low(p[2]), p[2]])], { flip }));
    for (const [e, q] of [
      [hem[0], 1],
      [hem[4], -1],
    ]) {
      const d = flip ? q : -q,
        z0 = e[2] - d * 0.06,
        z1 = e[2] + d * 0.08,
        far = yy => {
          const b = body.side(z1, yy);
          return [Math.min(e[0], (b ? b[0] : e[0] - 0.04) - 0.03), yy, z1];
        };
      k.skin(
        sheet(
          [
            [[e[0], e[1] + 0.24, z0], far(e[1] + 0.18)],
            [[e[0], e[1] - 0.01, z0], far(e[1] + 0.025)],
          ],
          { flip: d < 0 },
        ),
      );
    }
  }
  return skin;
}

/** Sink a shape into a skin: a bevelled edge, side walls and a floor of the same curvature. Good for grilles, lamp slots, intakes, vents.
 *  f: the cut, e.g. fromFront(rect(...)). dir: which way it sinks. view: livery view for the edges ('side' on a tail keeps them body colour when stripes run over the deck).
 *  Returns { skin, floor, loops } with floor in place, so things can be set on it. */
export function recess(
  k,
  skin,
  f,
  {
    dir = [0, 0, -1],
    depth = 0.05,
    size = 0.03,
    bevel = 0.005,
    edge = 'paint',
    wall = 'black',
    floor = 'dark',
    floorOpts = {},
    mirror = true,
    view = null,
  } = {},
) {
  // the floor is cut a touch wide from the sheet as it was, before the fine cutting round the edge: it only has to follow the curve
  const under = skin.pick(skin.T).cut((x, y, z, u, v) => f(x, y, z, u, v) - 0.006).in,
    cut = skin.cut(f, k.hi ? size : size * 3.4),
    loops = cut.loops.filter(l => l.length > 4),
    o = { mirror, view };
  for (const l of loops) {
    k.mat(edge).skin(
      rim(
        l,
        k.hi
          ? [
              [0, 0],
              [bevel * 0.4, bevel * 0.3],
              [bevel, bevel],
            ]
          : [
              [0, 0],
              [bevel, bevel],
            ],
        { dir },
      ),
      o,
    );
    k.mat(wall, { ao: 0.5 }).skin(
      rim(
        l,
        [
          [bevel, bevel],
          [bevel, depth],
        ],
        { dir },
      ),
      o,
    );
  }
  const fl = under.move(dir[0] * depth, dir[1] * depth, dir[2] * depth);
  if (floor) k.mat(floor, floorOpts).skin(fl, { mirror });
  return { skin: cut.out, floor: fl, loops };
}

/** Slats across an opening: at each z a blade from -w to w. rows: [{ z, y, w }]; chord: depth along the car; rise: how much the back edge lifts; crown: droop at the ends. */
export function louvres(k, rows, { chord = 0.1, rise = 0.012, thick = 0.008, crown = 0.01, mat = 'black', nx = 6 } = {}) {
  if (!k.hi) nx = 2;
  for (const r of rows) {
    const sec = [
      [-chord / 2, -rise / 2 - thick * 0.3],
      [-chord * 0.32, -rise * 0.3 + thick * 0.7],
      [chord * 0.42, rise * 0.5 + thick * 0.7],
      [chord / 2, rise / 2 + thick * 0.1],
      [chord * 0.4, rise * 0.5 - thick * 0.7],
      [-chord * 0.32, -rise * 0.3 - thick * 0.7],
    ];
    k.mat(mat);
    for (let j = 0; j < sec.length; j++) {
      const a = sec[j],
        b = sec[(j + 1) % sec.length],
        P = e =>
          Array.from({ length: nx + 1 }, (_, i) => {
            const u = (i / nx) * 2 - 1;
            return [u * r.w, r.y + e[1] - crown * u * u, r.z + e[0]];
          });
      k.skin(sheet([P(a), P(b)], { flip: true }), { mirror: false });
    }
    for (const s of [-1, 1]) {
      const c = new Skin();
      for (const p of sec) c.vert(s * r.w, r.y + p[1] - crown, r.z + p[0], s, 0, 0);
      for (let i = 1; i < sec.length - 1; i++) s > 0 ? c.T.push(0, i, i + 1) : c.T.push(0, i + 1, i);
      k.skin(c, { mirror: false });
    }
  }
  return k;
}

// ── Lamps ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Round lamp facing +z (ry: Math.PI for the front). kind 'tail': a glowing ring that is always there with the lights, and a middle that flares under braking. 'head': the same in white. 'amber', 'pod' (big rally lamp).
 *  at: a hit from skin.rear(x, y) or skin.front(x, y) sets it on that panel, facing outwards; x, y, z then move it from there. lean: how far it turns with the panel, 0 looks straight along the car, 1 lies flush. */
export function roundLamp(
  k,
  { at, lean = 0.7, x = 0, y = 0, z = 0, r = 0.08, kind = 'tail', rx = 0, ry = 0, bezel = 'gloss', deep = 0.03, glow = null } = {},
) {
  if (at === null) console.warn(`${k.id}: a lamp was put where the ray misses the body`);
  if (at) {
    const nx = at[3] * lean,
      ny = at[4] * lean,
      nz = at[5] * lean + (at[5] < 0 ? -1 : 1) * (1 - lean);
    x += at[0];
    y += at[1];
    z += at[2];
    ry += Math.atan2(nx, nz);
    rx -= Math.atan2(ny, Math.hypot(nx, nz));
  }
  const seg = k.hi ? Math.round(clamp(9 + r * 115, 11, kind === 'pod' ? 14 : 20)) : 8,
    L = {
      tail: ['lensRed', LAMP.tail, LAMP.brake],
      head: ['lensClear', LAMP.head, LAMP.head],
      amber: ['lensAmber', LAMP.hazard, LAMP.hazard],
      pod: ['lensClear', LAMP.pod, LAMP.pod],
    }[kind] || ['lensRed', LAMP.tail, LAMP.brake];
  k.group({ x, y, z, rx, ry }, () => {
    const turn = (pts, o = {}) => k.lathe(pts, { seg, rx: Math.PI / 2, ...o });
    if (!k.hi) {
      k.mat(L[0], { lamp: L[1] });
      turn(
        [
          [r, -deep * 0.3],
          [r * 0.95, 0.004],
          [0, 0.01],
        ],
        { lens: r },
      );
      return;
    }
    k.mat(bezel);
    turn([
      [r * 1.13, -deep],
      [r * 1.12, 0.003],
      [r * 1.02, 0.009],
      [r * 0.96, -0.006],
    ]);
    k.mat(L[0], { lamp: glow ?? L[1] });
    turn(
      [
        [r * 0.97, -0.006],
        [r * 0.92, 0.004],
        [r * 0.79, 0.005],
        [r * 0.73, -0.008],
      ],
      { lens: r * 1.6 },
    );
    k.mat('gloss');
    turn([
      [r * 0.75, -0.006],
      [r * 0.66, -0.008],
    ]);
    k.mat(L[0], { lamp: L[2] });
    turn(
      [
        [r * 0.67, -0.01],
        [r * 0.63, 0.002],
        [r * 0.36, 0.011],
        [0, 0.014],
      ],
      { lens: r * 0.67 },
    );
  });
  return k;
}
/** Bar lamp from outline points [x, y] (seen from behind) on a surface z(x, y). */
export function stripLamp(k, pts, { z = 0, kind = 'tail', depth = 0.012, lamp } = {}) {
  k.mat(kind === 'tail' ? 'lensRed' : kind === 'head' ? 'lensClear' : 'lensAmber', { kind: 0, ...(lamp ? { lamp } : {}) });
  return k.slab(pts, depth, { z, bevel: 0.003 });
}

// ── Fittings ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Door mirror, right side; the kit mirrors it. (x, y, z) is where the foot stands on the body. */
export function mirrors(
  k,
  { x = 0.8, y = 0.73, z = -0.36, w = 0.15, h = 0.088, d = 0.115, shell = 'paint', out = 0.07, up = 0.058, turn = 0.12 } = {},
) {
  const n = k.hi ? 14 : 8,
    ring = (q, dz) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * Math.PI * 2,
          c = Math.cos(a),
          e = Math.sin(a),
          r = 1 / Math.pow(Math.abs(c) ** 3 + Math.abs(e) ** 3, 1 / 3);
        return [((c * r * w) / 2) * q, ((e * r * h) / 2) * q, dz];
      });
  k.pair(() => {
    k.mat('black', { shade: false }).tube(
      [
        [x - 0.02, y - 0.02, z + 0.01],
        [x + out * 0.5, y + up * 0.35, z + 0.004],
        [x + out * 0.95, y + up * 0.9, z - 0.004],
      ],
      [0.024, 0.015],
      { squash: 0.5, sides: k.hi ? 6 : 3, seg: k.hi ? 4 : 1 },
    );
    k.group({ x: x + out + w * 0.3, y: y + up + h * 0.34, z, ry: turn }, () => {
      k.mat(shell).skin(
        sheet(
          k.hi
            ? [ring(1, 0), ring(1.02, -d * 0.22), ring(0.9, -d * 0.62), ring(0.58, -d * 0.92), ring(0.02, -d)]
            : [ring(1, 0), ring(0.9, -d * 0.6), ring(0.02, -d)],
          { flip: true },
        ),
        { mirror: false },
      );
      k.mat('black').skin(sheet([ring(0.86, 0.001), ring(1, 0)], { flip: true }), { mirror: false });
      k.mat('chrome', { rough: 0.04, color: '#9fb4c4' }).skin(sheet([ring(0.001, 0.002), ring(0.86, 0.002)], { flip: true }), { mirror: false });
    });
  });
  return k;
}
/** Exhaust with a dark throat that glows when boosting. Opens toward +z. */
export function pipe(k, { x = 0, y = 0.3, z = 2.1, r = 0.045, len = 0.16, mat = 'steel', rx = 0 } = {}) {
  const seg = k.hi ? 20 : 8;
  k.group({ x, y, z, rx }, () => {
    k.mat(mat, mat === 'steel' ? { rough: 0.28, color: '#a9a39a' } : {});
    k.lathe(
      k.hi
        ? [
            [r * 0.82, -len],
            [r * 0.9, -len * 0.5],
            [r, -0.012],
            [r * 1.02, 0],
            [r * 0.93, 0.001],
            [r * 0.88, -0.012],
          ]
        : [
            [r * 0.85, -len],
            [r, 0],
            [r * 0.88, 0],
          ],
      { seg, rx: Math.PI / 2 },
    );
    k.mat('plain', { color: '#200a03', rough: 1, lamp: LAMP.boost, ao: 0.5 }).lathe(
      [
        [r * 0.88, -0.012],
        [r * 0.84, -0.05],
      ],
      { seg, rx: Math.PI / 2 },
    );
    k.lathe(
      [
        [r * 0.84, -0.05],
        [0, -0.055],
      ],
      { seg, rx: Math.PI / 2 },
    );
  });
  return k.exhaust(x, y, z);
}
/** Number plate facing the rear, on a holder that reaches back into the bodywork (deep). The livery writes on it: see plateArt(). */
export const plate = (k, { x = 0, y = 0.5, z = 2.1, w = 0.46, h = 0.115, rx = 0, deep = 0.05 } = {}) =>
  k.group({ x, y, z, rx }, () =>
    k
      .mat('black')
      .box(w + 0.02, h + 0.02, deep, { z: 0.004 - deep / 2, base: false })
      .mat('paint', { rough: 0.5, coat: 0.4, view: 'rear' })
      .box(w, h, 0.008, { z: 0.005, base: false }),
  );
/** Underfloor at the back: a ramp from (z0, y0) up to (z1, y1) with slim blades hanging from it that follow its curve. bow: how far the back edge curves forward at the sides. */
export function diffuser(
  k,
  {
    z0 = 1.5,
    y0 = 0.145,
    z1 = 2.06,
    y1 = 0.285,
    w = 0.73,
    bow = 0.05,
    rise = 0.03,
    blades = [0.17, 0.36, 0.55],
    depth = 0.062,
    side = 0.066,
    lip = 0.022,
    mat = 'black',
  } = {},
) {
  const back = x => z1 - bow * (x / w) ** 2,
    P = (x, t) => [x, lerp(y0, y1, t ** 1.5) + rise * t * (x / w) ** 2, lerp(z0, back(x), t)],
    T = k.hi ? [0, 0.3, 0.55, 0.8, 1] : [0, 0.6, 1],
    X = k.hi ? [0, 0.33, 0.66, 1].map(q => q * w) : [0, w];
  const tray = T.map(t => X.map(x => P(x, t)));
  k.mat('dark', { ao: 0.6 }).skin(
    sheet(
      [0, 0.55, 1].map(t =>
        [0, w].map(x => {
          const p = P(x, t);
          return [p[0], p[1] + 0.004, p[2]];
        }),
      ),
      { flip: true },
    ),
  );
  k.mat(mat, { ao: 0.85 }).skin(sheet(tray)); // closed from above too: you can look down on it past the bumper
  k.mat(mat).skin(
    sheet([
      X.map(x => P(x, 1)),
      X.map(x => {
        const p = P(x, 1);
        return [p[0], p[1] + lip, p[2] + 0.003];
      }),
    ]),
  );
  const blade = (x, d, th, t0, m = mat) => {
    k.mat(m, m === 'dark' ? { dirt: 0 } : {});
    const top = [],
      bot = [];
    for (const t of k.hi ? [t0, 0.45, 0.7, 0.9, 1.015] : [t0, 0.6, 1.01]) {
      const p = P(x, Math.min(t, 1)),
        q = (t - t0) / (1 - t0);
      p[2] += Math.max(0, t - 1) * 0.5;
      top.push([p[2], p[1] + 0.004]);
      bot.push([p[2] - (t > 1 ? 0.012 : 0), p[1] - d * Math.min(1, q * 1.7) ** 0.8]);
    }
    k.pair(() => k.group({ x, ry: -Math.PI / 2 }, () => k.slab(bot.concat(top.reverse()), th, { z: -th / 2 })));
  };
  for (const x of k.hi ? blades : blades.slice(1, 2)) blade(x, depth, 0.009, 0.22);
  if (side) blade(w - 0.004, side, 0.013, 0.1, 'dark');
  return k;
}
/** Yellow Kenyan rear plate with the driver's name on it. Call inside d.rear(b => plateArt(b, d, {...})). */
export const plateArt = (b, d, { x = 0, y = 0.5, w = 0.46, h = 0.115 } = {}) => {
  b.poly(
    [
      [x - w / 2, y - h / 2],
      [x + w / 2, y - h / 2],
      [x + w / 2, y + h / 2],
      [x - w / 2, y + h / 2],
    ],
    '#F4BE1C',
  );
  b.poly(
    [
      [x - w / 2 + 0.006, y - h / 2 + 0.006],
      [x + w / 2 - 0.006, y - h / 2 + 0.006],
      [x + w / 2 - 0.006, y + h / 2 - 0.006],
      [x - w / 2 + 0.006, y + h / 2 - 0.006],
    ],
    '#1a1206',
    { r: 0.012 },
  );
  b.poly(
    [
      [x - w / 2 + 0.01, y - h / 2 + 0.01],
      [x + w / 2 - 0.01, y - h / 2 + 0.01],
      [x + w / 2 - 0.01, y + h / 2 - 0.01],
      [x - w / 2 + 0.01, y + h / 2 - 0.01],
    ],
    '#F4BE1C',
    { r: 0.01 },
  );
  b.text((d.plate || 'KSR 063').toUpperCase(), x, y, h * 0.6, '#1a1206', { font: "'Barlow Condensed'", weight: '700', fit: w * 0.86 });
};
/** The rally's own number board: a chalk plate with a striped foot. Every car in the Rift Rally carries one. a, b: centre in the view's axes, w: width in metres. */
export const rallyPlate = (b, d, { a = 0, y = 0, w = 0.3, h = 0.2, flipY = false } = {}) => {
  const v = flipY ? -1 : 1,
    R = (x0, y0, x1, y1, c, r = 0) =>
      b.poly(
        [
          [a + x0, y + v * y0],
          [a + x1, y + v * y0],
          [a + x1, y + v * y1],
          [a + x0, y + v * y1],
        ],
        c,
        r ? { r } : {},
      );
  R(-w / 2, -h / 2, w / 2, h / 2, '#FFFDF6', 0.012);
  R(-w / 2 + 0.008, h / 2 - 0.046, w / 2 - 0.008, h / 2 - 0.008, '#17153B');
  b.text('RIFT RALLY', a, y + v * (h / 2 - 0.027), 0.02, '#FFFDF6', { font: "'Barlow Condensed'", weight: '700', squash: 1.25 });
  b.text(d.number, a, y - v * 0.01, h * 0.46, '#17153B', { fit: w * 0.8 });
  let x = -w / 2 + 0.008;
  for (const [q, c] of [
    [0.36, '#E0221B'],
    [0.06, '#FFFDF6'],
    [0.2, '#FFB21A'],
    [0.06, '#FFFDF6'],
    [0.32, '#12B5AE'],
  ]) {
    const n = q * (w - 0.016);
    R(x, -h / 2 + 0.008, x + n, -h / 2 + 0.026, c);
    x += n;
  }
};
/** Small stickers of the world's own names. kind: 'murram' | 'kasi' | 'nuru'. h: height in metres. ink: the KASI FM lettering, dark on a pale car. */
export const sticker = (b, kind, x, y, h = 0.05, ink = '#FFFDF6') => {
  const f = "'Barlow Condensed'";
  if (kind === 'murram')
    b.poly(
      [
        [x - h * 1.75, y - h / 2],
        [x + h * 1.75, y - h / 2],
        [x + h * 1.75, y + h / 2],
        [x - h * 1.75, y + h / 2],
      ],
      '#FFB21A',
    ).text('MURRAM', x, y, h * 0.56, '#17153B', { font: f, weight: 'italic 800', squash: 1.1 });
  else if (kind === 'kasi')
    b.circle(x - h * 1.05, y, h * 0.5, '#17153B')
      .circle(x - h * 1.05, y, h * 0.3, '#FFB21A')
      .circle(x - h * 1.05, y, h * 0.12, '#17153B')
      .text('KASI FM', x + h * 0.78, y, h * 0.62, ink, { font: "'Tac One'" });
  else
    b.poly(
      [
        [x - h * 1.7, y - h / 2],
        [x + h * 1.7, y - h / 2],
        [x + h * 1.7, y + h / 2],
        [x - h * 1.7, y + h / 2],
      ],
      '#FFFDF6',
    ).text('NURU', x, y, h * 0.6, '#E0221B', { font: "'Tac One'", squash: 1.2 });
};
/** Wiper lying on the glass: pts are points on the windscreen from pivot to tip, e.g. [.2, .5, .8].map(v => net.point(1.1, v)). */
export function wiper(k, pts, { lift = 0.01 } = {}) {
  if (!k.hi) return k;
  const P = pts.map(p => [p[0], p[1] + lift, p[2] - lift * 0.5]),
    a = P[0];
  return k
    .mat('black')
    .tube(P, [0.006, 0.003], { sides: 3, seg: 6 })
    .cyl(0.01, 0.013, 0.016, { x: a[0], y: a[1] - 0.015, z: a[2], seg: 8 });
}
/** Fabric tow loop, hanging from (x, y, z) at the front or back. */
export const towLoop = (k, { x = 0.45, y = 0.38, z = 2.08, color = '#FFB21A', r = 0.032 } = {}) =>
  k.mat('cloth', { color, inside: 0, dirt: 0.5 }).torus(r, 0.008, { x, y: y - r * 0.8, z, sides: 4, seg: k.hi ? 10 : 5, ry: 1.2, s: [1, 1.35, 1] });
/** Round filler cap lying on the bodywork: p is a surface point [x, y, z, nx, ny, nz], e.g. skin.top(x, z). */
export const fuelCap = (k, p, { r = 0.058, mat = 'alloy' } = {}) =>
  k.hi && p
    ? k.group({ x: p[0], y: p[1], z: p[2], rx: Math.atan2(p[5], p[4]), rz: -Math.asin(clamp(p[3], -1, 1)) }, () => {
        k.mat('black').lathe(
          [
            [r * 1.16, -0.006],
            [r * 1.14, 0.004],
            [r * 0.98, 0.005],
          ],
          { seg: 16 },
        );
        k.mat(mat, { rough: 0.26 })
          .lathe(
            [
              [r, 0.003],
              [r * 0.94, 0.011],
              [r * 0.5, 0.013],
              [0, 0.013],
            ],
            { seg: 16 },
          )
          .box(r * 1.1, 0.01, 0.014, { y: 0.012, bevel: 0.003 });
      })
    : k;
/** Whip aerial on the roof. */
export const aerial = (k, { x = 0, y = 1.1, z = 0.4, h = 0.34, lean = 0.45 } = {}) =>
  k.hi
    ? k
        .mat('black', { shade: false })
        .cyl(0.012, 0.016, 0.02, { x, y, z, seg: 8 })
        .tube(
          [
            [x, y, z],
            [x, y + h * 0.5, z + h * lean * 0.4],
            [x, y + h, z + h * lean],
          ],
          [0.0045, 0.002],
          { sides: 3, seg: 3 },
        )
    : k;
/** Wing: an aerofoil from side to side. angle: tilt in radians (nose down is positive), ends: [height, length] of the end plates, stays: x positions of the legs down to stayY. */
export function wing(
  k,
  {
    y = 1.0,
    z = 2.0,
    w = 1.6,
    chord = 0.3,
    thick = 0.032,
    angle = 0.14,
    sweep: sw = 0,
    bow = 0,
    mat = 'paint',
    ends = [0.16, 0.34],
    endMat = 'second',
    stays = null,
    stayY = 0.8,
    stayZ = 0,
    flap = 0,
  } = {},
) {
  const sec = k.hi
      ? [
          [-0.5, 0],
          [-0.44, 0.42],
          [-0.25, 0.72],
          [0.05, 0.62],
          [0.5, 0.08],
          [0.5, -0.04],
          [0.1, -0.3],
          [-0.25, -0.42],
          [-0.44, -0.28],
        ]
      : [
          [-0.5, 0],
          [-0.2, 0.7],
          [0.5, 0.05],
          [-0.1, -0.4],
        ],
    nx = k.hi ? 8 : 2,
    foil = (c, y0, z0, a, m) => {
      const rows = sec.map(([p, t]) =>
        Array.from({ length: nx + 1 }, (_, i) => {
          const u = i / nx,
            py = t * thick * (c / 0.3),
            pz = p * c;
          return [(u * w) / 2, y0 + py * Math.cos(a) + pz * Math.sin(a) - bow * u * u, z0 + pz * Math.cos(a) - py * Math.sin(a) + sw * u * u];
        }),
      );
      k.mat(m).skin(sheet([...rows, rows[0]], { flip: true }));
    };
  foil(chord, y, z, angle, mat);
  if (flap) foil(chord * 0.42, y + chord * 0.5 * Math.sin(angle) + 0.045, z + chord * 0.62, angle + flap, mat);
  if (ends) k.mat(endMat);
  if (ends)
    k.pair(() =>
      k.group({ x: w / 2, y: y - bow, z: z + sw, ry: -Math.PI / 2 }, () =>
        k.slab(
          fillet(
            [
              [-ends[1] / 2, -ends[0] * 0.55],
              [ends[1] / 2, -ends[0] * 0.4],
              [ends[1] / 2, ends[0] * 0.5],
              [-ends[1] / 2 + 0.03, ends[0] * 0.36],
            ],
            0.022,
          ),
          0.012,
          { z: -0.006 },
        ),
      ),
    );
  if (stays)
    for (const x of stays)
      k.pair(() =>
        k.mat('black').group({ x: x - 0.008, y: 0, z: 0, ry: -Math.PI / 2 }, () =>
          k.slab(
            [
              [z + stayZ - 0.06, stayY],
              [z + stayZ + 0.06, stayY],
              [z + 0.045, y - 0.004],
              [z - 0.055, y - 0.012],
            ],
            0.016,
          ),
        ),
      );
  return k;
}
/** A spare wheel, in the style of the car's own. */
export const spare = (k, o = {}) => (k.append(wheelSet(k.axles, k.detail).spin, o), k);
/** Flap behind a wheel. */
export const mudflap = (k, { x = 0.8, z = 1.66, y = 0.1, w = 0.25, h = 0.16, color = '#17171a', rx = -0.12 } = {}) =>
  k.pair(() => k.mat('rubber', { color, dirt: 1 }).box(w, h, 0.01, { x, y, z, rx }));
/** Pod of big rally lamps on the bonnet. n lamps of radius r. */
export function lampPod(k, { y = 0.72, z = -1.45, n = 4, r = 0.082, gap = 0.012, tilt = 0.1, cover = 'second' } = {}) {
  const w = n * (2 * r + gap) + gap,
    x0 = -w / 2 + r + gap;
  k.group({ y, z, rx: -tilt }, () => {
    const H = r + 0.012,
      out = [
        [-w / 2 - 0.02, -r * 0.7],
        [w / 2 + 0.02, -r * 0.7],
        [w / 2 + 0.012, H * 0.55, 0.05],
        [w / 2 - 0.06, H, 0.05],
        [-w / 2 + 0.06, H, 0.05],
        [-w / 2 - 0.012, H * 0.55, 0.05],
      ];
    k.mat(cover).slab(fillet(out, 0.01), 0.13, { z: -0.035, y: r * 0.55, bevel: k.hi ? 0.008 : 0 });
    k.group({ y: r * 0.52, z: -0.05 }, () => {
      for (let i = 0; i < n; i++) roundLamp(k, { x: x0 + i * (2 * r + gap), r, kind: 'pod', ry: Math.PI, bezel: 'chrome' });
    });
  });
  for (let i = 0; i < n; i++) k.lampAt('head', x0 + i * (2 * r + gap), y + r * 0.5, z - 0.06);
  return k;
}

// ── Inside ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const seat = (k, x, z, y, col, back = 0.5) =>
  k.group({ x, y, z }, () => {
    k.mat('cloth', { color: col });
    k.box(0.44, 0.1, 0.46, { bevel: 0.03, rx: 0.1, y: -0.02 });
    k.group({ z: 0.24, y: 0.06, rx: 0.3 }, () => {
      const H = back;
      k.slab(
        fillet(
          [
            [-0.2, 0],
            [0.2, 0],
            [0.21, H * 0.62],
            [0.12, H],
            [-0.12, H],
            [-0.21, H * 0.62],
          ],
          0.06,
        ),
        0.07,
        { bevel: 0.018 },
      );
      for (const s of [-1, 1]) k.box(0.06, H * 0.6, 0.12, { x: s * 0.2, y: 0.02, z: -0.03, bevel: 0.02 });
    });
  });
/** Floor, dash, seats, wheel, roll hoop. right-hand drive, as in Kenya: driver at +x, egg at -x. hoopZ/hoopY/hoopW place the roll hoop. */
export function cabin(
  k,
  {
    floor = 0.2,
    seatY = 0.3,
    seatZ = 0.12,
    seatX = 0.35,
    dashZ = -0.52,
    dashY = 0.66,
    dashW = 1.24,
    wheelR = 0.165,
    back = 0.66,
    half = 0.68,
    belt = 0.72,
    hoop = { z: 0.5, y: 1.03, w: 0.47, foot: 0.6 },
    seatColor = '#2b2530',
    hoopColor = '#d9d5c8',
    driverBack = 0.5,
    eggBack = 0.24,
    bar = true,
  } = {},
) {
  k.mat('cabin', { color: '#121116' });
  const box = [
    [-half, belt],
    [-half + 0.06, floor],
    [half - 0.06, floor],
    [half, belt],
  ];
  k.skin(sheet([box.map(p => [p[0], p[1], dashZ - 0.3]), box.map(p => [p[0], p[1], back])], { flip: true }), { mirror: false });
  k.mat('cabin', { color: '#1c1a21' }).box(half * 2 - 0.02, belt - floor, 0.02, { y: floor, z: back });
  if (!k.hi) return k;
  k.mat('cabin', { color: '#17161b', rough: 0.7 });
  k.skin(
    sheet(
      [-1, 1].map(s => [
        [(s * dashW) / 2, dashY - 0.16, dashZ + 0.06],
        [(s * dashW) / 2, dashY - 0.02, dashZ + 0.05],
        [(s * dashW) / 2, dashY + 0.02, dashZ],
        [(s * dashW) / 2, dashY - 0.01, dashZ - 0.3],
      ]),
      { flip: true },
    ),
    { mirror: false },
  );
  k.group({ x: seatX, y: dashY + 0.02, z: dashZ + 0.04 }, () => {
    k.mat('cabin', { color: '#0f0e12' }).slab(
      fillet(
        [
          [-0.17, -0.05],
          [0.17, -0.05],
          [0.15, 0.055],
          [-0.15, 0.055],
        ],
        0.03,
      ),
      0.06,
      { z: -0.06 },
    );
    k.mat('plain', { color: '#ffb347', rough: 0.6, lamp: LAMP.on, inside: 1 });
    for (const [x, r] of [
      [-0.055, 0.038],
      [0.055, 0.038],
    ])
      k.torus(r, 0.0024, { sides: 3, seg: 12, x, z: 0.002 });
  });
  seat(k, seatX, seatZ, seatY, seatColor, driverBack);
  seat(k, -seatX, seatZ, seatY, '#5a2f20', eggBack);
  k.group({ x: seatX, y: dashY - 0.02, z: dashZ + 0.22, rx: -0.38 }, () => {
    k.mat('cabin', { color: '#0c0b0e' }).torus(wheelR, 0.014, { sides: 5, seg: 18 });
    k.mat('steel', { inside: 1 });
    for (let i = 0; i < 3; i++) k.box(0.022, wheelR, 0.006, { rz: Math.PI + i * 2.094, base: true });
    k.mat('gloss').cyl(0.03, 0.03, 0.02, { rx: Math.PI / 2, seg: 10, base: false });
  });
  k.mat('white', { color: hoopColor, inside: 0.6, rough: 0.5 });
  const h = hoop,
    T = (pts, r = 0.019) => k.tube(pts, r, { sides: 6, seg: (pts.length - 1) * 4 });
  T([
    [-h.foot, floor + 0.1, h.z + 0.02],
    [-h.foot + 0.02, belt, h.z + 0.02],
    [-h.w, h.y - 0.07, h.z],
    [-h.w + 0.1, h.y, h.z],
    [h.w - 0.1, h.y, h.z],
    [h.w, h.y - 0.07, h.z],
    [h.foot - 0.02, belt, h.z + 0.02],
    [h.foot, floor + 0.1, h.z + 0.02],
  ]);
  if (bar)
    k.tube(
      [
        [-h.foot + 0.03, belt - 0.05, h.z + 0.02],
        [h.foot - 0.03, belt - 0.05, h.z + 0.02],
      ],
      0.015,
      { sides: 6, seg: 1 },
    );
  return k;
}
/** The driver, dressed for a rally: kaniki-blue overalls with a chest band in the car's second colour, a neck brace, red belts, pale gloves, and a
 *  helmet with a dark visor and the second colour over its crown. Never named, never gendered, and no face. stripe: the strip along the top of the visor. */
export function driver(
  k,
  {
    x = 0.35,
    y = 0.62,
    z = 0.1,
    wheel = [0.35, 0.64, -0.3],
    helmet = '#F4EFE2',
    stripe = '#E0221B',
    stripe2 = '#17153B',
    suit = '#2f31a0',
    glove = '#ece2cc',
    wheelR = 0.15,
  } = {},
) {
  if (!k.hi)
    return k
      .mat('plain', { color: suit, coat: 0 })
      .ball(1, { x, y: y + 0.02, z: z + 0.03, s: [0.21, 0.16, 0.12], seg: 6, rows: 4 })
      .mat('white', { color: helmet })
      .ball(0.13, { x, y: y + 0.32, z, seg: 8, rows: 6 })
      .mat('gloss')
      .cyl(0.13, 0.13, 0.072, { x, y: y + 0.3, z: z - 0.022, seg: 8 });
  const P = Math.PI,
    soft = { inside: 0.5, coat: 0, rough: 0.85 },
    shiny = { rough: 0.28, coat: 1, inside: 0.3 },
    skin = rows => k.skin(sheet(rows, { flip: true }), { mirror: false }),
    row = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  // the body, ring by ring: height, half width, half depth. at() finds the cloth at any height, so that whatever is worn over it lies on it
  const body = [
      [-0.34, 0.15, 0.118],
      [-0.2, 0.162, 0.124],
      [-0.04, 0.192, 0.134],
      [0.07, 0.212, 0.126],
      [0.125, 0.178, 0.102],
      [0.165, 0.076, 0.068],
    ],
    at = h => {
      let i = 1;
      while (i < body.length - 1 && body[i][0] < h) i++;
      const [h0, w0, d0] = body[i - 1],
        [h1, w1, d1] = body[i],
        u = clamp((h - h0) / (h1 - h0), 0, 1);
      return [lerp(w0, w1, u), lerp(d0, d1, u)];
    };
  k.group({ x, y, z: z + 0.02 }, () => {
    const ring = (h, up = 0, n = 14) => {
        const [w, d] = at(h);
        return row(n, u => {
          const a = (u * 2 - 1) * P;
          return [Math.sin(a) * (w + up), h, -Math.cos(a) * (d + up)];
        });
      },
      front = (h, q, up) => {
        const [w, d] = at(h);
        return [q, h, -Math.sqrt(Math.max(0, 1 - (q / w) ** 2)) * d - up];
      };
    k.mat('plain', { color: suit, ...soft });
    skin(body.map(b => ring(b[0])));
    k.mat('plain', { color: '#FFFDF6', ...soft });
    skin([ring(-0.026, 0.006, 12), ring(0.054, 0.006, 12)]);
    k.mat('second', soft);
    skin([ring(-0.01, 0.009, 12), ring(0.038, 0.009, 12)]);
    k.mat('plain', { color: '#1b1a20', ...soft }).cyl(0.056, 0.066, 0.1, { y: 0.14, seg: 8 });
    for (const q of [-1, 1]) {
      k.mat('belt');
      skin(
        row(5, u => {
          const h = lerp(-0.31, 0.115, u),
            c = q * lerp(0.05, 0.082, u);
          return [front(h, c - 0.021, 0.014), front(h, c + 0.021, 0.014)];
        }),
      );
    }
    k.mat('chrome', { inside: 0.5 }).cyl(0.026, 0.026, 0.014, { y: -0.235, z: -at(-0.235)[1] - 0.012, rx: P / 2, seg: 10 });
    k.mat('black', soft).tube(
      [
        [-0.082, 0.055, -0.128],
        [-0.09, 0.14, -0.06],
        [-0.078, 0.178, 0.05],
        [0, 0.196, 0.098],
        [0.078, 0.178, 0.05],
        [0.09, 0.14, -0.06],
        [0.082, 0.055, -0.128],
      ],
      0.019,
      { sides: 5, seg: 12 },
    );
  });
  for (const q of [-1, 1]) {
    const h = [wheel[0] + q * wheelR * 0.98, wheel[1] + 0.03, wheel[2]],
      elbow = [x + q * 0.245, y - 0.09, z - 0.13],
      wrist = [h[0] + q * 0.006, h[1] - 0.004, h[2] + 0.045],
      cuff = [0, 1, 2].map(i => lerp(wrist[i], elbow[i], 0.3));
    k.mat('plain', { color: suit, ...soft }).tube([[x + q * 0.178, y + 0.085, z + 0.02], elbow, wrist], [0.06, 0.036], { sides: 8, seg: 7 });
    k.mat('plain', { color: glove, ...soft })
      .tube([cuff, wrist], [0.05, 0.04], { sides: 8, seg: 1 })
      .ball(1, { x: h[0] + q * 0.008, y: h[1], z: h[2] + 0.012, s: [0.03, 0.042, 0.036], seg: 8, rows: 6 });
    for (let i = 0; i < 4; i++) k.ball(1, { x: h[0], y: h[1] + 0.03 - i * 0.019, z: h[2] - 0.02, s: [0.027, 0.0105, 0.015], seg: 6, rows: 4 });
    k.mat('plain', { color: '#17151c', ...soft }).tube(
      [[0, 1, 2].map(i => lerp(wrist[i], elbow[i], 0.2)), [0, 1, 2].map(i => lerp(wrist[i], elbow[i], 0.12))],
      [0.0485, 0.0455],
      { sides: 8, seg: 1 },
    );
  }
  k.group({ x, y: y + 0.3, z: z - 0.005, s: 0.93 }, () => {
    const dome = (r, a0, a1, t0, t1, na, nt) =>
        skin(
          row(nt, v =>
            row(na, u => {
              const a = lerp(a0, a1, u),
                t = lerp(t0.call ? t0(a) : t0, t1.call ? t1(a) : t1, v),
                c = Math.cos(t) * r * (t < 0 ? 1 - 0.12 * t * t : 1);
              return [Math.sin(a) * c * 0.95, Math.sin(t) * r * 1.06, -Math.cos(a) * c * 1.12];
            }),
          ),
        ),
      low = e => a => -0.3 * (1 - Math.min(1, Math.abs(a / 1.33)) ** 4) ** 0.5 - e,
      high = e => a => 0.4 * (1 - Math.min(1, Math.abs(a / 1.33)) ** 5) ** 0.5 + e;
    k.mat('white', { color: helmet, ...shiny });
    dome(0.134, -P, P, -1.05, P / 2, 18, 9);
    k.mat('black', { inside: 0.3 });
    dome(0.1355, -1.33, 1.33, low(0.05), high(0.05), 14, 3);
    dome(0.1356, -P, P, -1.05, -0.94, 18, 1);
    dome(0.1356, -0.4, 0.4, -0.7, -0.57, 4, 1);
    k.mat('gloss', { color: '#0b0c14', rough: 0.16 });
    dome(0.1372, -1.3, 1.3, low(0), high(0), 14, 4);
    k.mat('white', { color: stripe, ...shiny });
    dome(0.1384, -1.02, 1.02, 0.27, a => high(-0.012)(a), 10, 1);
    // over the crown, from the visor to the nape
    const crown = (r, w) =>
      skin(
        row(10, v => {
          const t = lerp(0.5, P + 0.62, v);
          return row(4, u => {
            const q = lerp(-w, w, u),
              c = Math.sqrt(r * r - q * q),
              n = Math.sin(t) < 0 ? 1 - 0.12 * (t - P) ** 2 : 1;
            return [q, Math.sin(t) * c * 1.06, -Math.cos(t) * c * 1.12 * n];
          });
        }),
      );
    k.mat('white', { color: stripe2, ...shiny });
    crown(0.1352, 0.044);
    k.mat('second', shiny);
    crown(0.1362, 0.032);
    for (const q of [-1, 1])
      k.mat('black', { inside: 0.3 }).cyl(0.026, 0.03, 0.012, { x: q * 0.122, y: -0.012, z: 0.012, rz: (-q * P) / 2, seg: 10 });
  });
  return k;
}
/** The golden egg in its seat, with a harness over it. */
export function egg(k, { x = -0.35, y = 0.66, z = 0.1, s = 1 } = {}) {
  k.eggAt = { x, y, z, s, rx: 0.14 };
  if (!k.hi) return k;
  k.mat('cloth', { color: '#3a2a22' }).torus(0.105 * s, 0.035, { x, y: y - 0.145 * s, z, rx: Math.PI / 2, seg: 16, sides: 6 });
  // two straps that lie on the shell: every point is pushed out along the egg's own outline
  const on = (a, dx, lift = 0.007) => {
    const r = Math.cos(a) * 0.138 * s * (1 - 0.17 * Math.sin(a));
    return [dx, Math.sin(a) * 0.185 * s, -Math.sqrt(Math.max(1e-4, r * r - dx * dx)) - lift];
  };
  k.group({ x, y, z, rx: 0.14 }, () => {
    for (const q of [-1, 1]) {
      k.mat('belt', { color: '#c8281d' });
      const L = [],
        M = [];
      for (let i = 0; i <= 9; i++) {
        const a = lerp(-0.78, 1.0, i / 9),
          c = q * lerp(0.05, 0.036, i / 9) * s;
        L.push(on(a, c - 0.016));
        M.push(on(a, c + 0.016));
      }
      k.skin(sheet([L, M]), { mirror: false });
      k.skin(sheet([M, L]), { mirror: false });
    }
    const b = on(-0.08, 0, 0.01);
    k.mat('chrome', { inside: 0.5 }).box(0.052, 0.034, 0.012, { x: b[0], y: b[1], z: b[2], base: false, bevel: 0.004 });
    k.mat('belt', { color: '#c8281d' }).box(0.11, 0.024, 0.005, { x: b[0], y: b[1], z: b[2] + 0.003, base: false });
  });
  return k;
}

export { sweep };
