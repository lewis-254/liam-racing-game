// Flowstone: what a hot spring builds out of its own water. Basins with white lips spilling into one another, amber and rust where the water runs down.
import { Color, Vector3 } from 'three';
import { lerp, rng, sat, smooth } from '../../core/math.js';
import { PaintKit, place, prop } from '../props/signs.js';
import { propMaterial } from '../kit.js';
import { Track } from '../../track/track.js';

const WHITE = new Color('#fbf5ec'),
  CREAM = new Color('#f3d9b4'),
  AMBER = new Color('#f0923a'),
  RUST = new Color('#bb4a20'),
  DEEP = new Color('#35b5bd');
const PALE = new Color('#a9e2d6'),
  c = new Color();
const share = tier => ({ low: 0.4, medium: 0.58 })[tier] || 1;

/** Colour of a wall k of the way up: rust low down, white under the lip. q 0..1 says how much water runs here; above 1 it is a waterfall. */
export const wallTone = (k, q, warm) => {
  const skirt = 1 - smooth(0.3, 0.82, k),
    run = Math.min(1, q); // the stains start under the lip and widen downwards
  c.copy(WHITE)
    .lerp(CREAM, 0.5 * run * (1 - k))
    .lerp(AMBER, skirt * sat((q - 0.22 + warm * 0.25) * 2.1))
    .lerp(RUST, skirt * sat((q - 0.52 + warm * 0.25) * (1 - k) * 2.6));
  return c.lerp(PALE, 0.85 * smooth(1, 1.4, q));
};

/** The seven lines that make one basin, bottom to top. wall(k, out) and top(inset, drop) give points along it; flow(j) says where it is wet. */
function basin({ wall, top, inner, flow, warm }) {
  const line = (k, out) => ({ p: j => wall(j, k, out), c: j => wallTone(k, flow(j), warm) });
  return [
    line(0, 0.4),
    line(0.4, 0.12),
    line(0.78, 0.1),
    line(0.93, 0.28),
    { p: j => top(j, 0.05, 0), c: () => c.copy(WHITE) },
    { p: j => top(j, 0.55, 0.16), c: () => c.copy(PALE), wet: true },
    { p: inner, c: j => c.copy(DEEP).lerp(PALE, 0.5 * Math.min(1, flow(j))), wet: true },
  ];
}

/** Join lines of points into a skin: the stone first, then the shining water. */
export function skin(lines, from, to, flip = false) {
  const k = new PaintKit();
  for (const wet of [false, true]) {
    const P = [],
      C = [];
    for (let m = 0; m + 1 < lines.length; m++) {
      const lo = lines[m],
        hi = lines[m + 1];
      if (!!(lo.wet && hi.wet) !== wet) continue;
      for (let j = from; j < to; j++)
        for (const [row, q] of flip
          ? [
              [lo, j],
              [hi, j + 1],
              [lo, j + 1],
              [lo, j],
              [hi, j],
              [hi, j + 1],
            ]
          : [
              [lo, j],
              [lo, j + 1],
              [hi, j + 1],
              [lo, j],
              [hi, j + 1],
              [hi, j],
            ]) {
          const tone = row.c(q);
          C.push(tone.r, tone.g, tone.b);
          P.push(...row.p(q));
        }
    }
    let i = 0;
    k.paint('#ffffff', { gloss: wet ? 0.95 : 0.15 }).raw(P, {
      shade: (x, y, z, o) => {
        o.setRGB(C[i], C[i + 1], C[i + 2]);
        i += 3;
      },
    });
  }
  return prop([[d => d.add(k), 1e9]], { material: propMaterial() });
}

/** A free-standing dome of basins. No two steps alike. */
export function dome(ctx, seed, R, H, steps) {
  const r = rng(40 + seed),
    seg = Math.round((40 + R * 3) * share(ctx.quality.tier)),
    twist = [r() * 6.28, r() * 6.28],
    lean = [r.range(-0.2, 0.2), r.range(-0.2, 0.2)];
  const angle = j => ((j % seg) / seg) * Math.PI * 2,
    body = a => 1 + 0.2 * Math.sin(a * 2 + twist[0]) + 0.1 * Math.sin(a * 3 + twist[1]);
  const list = [];
  let y = 0;
  for (let i = 0; i < steps; i++) {
    const t = i / steps,
      up = r.range(0.6, 1.4) * (1.5 - 0.9 * t);
    y += up;
    list.push({
      out: R * (1 - t) ** 0.74 * r.range(0.94, 1.06) + 0.4,
      y,
      up,
      n: 5 + Math.floor(r() * 4),
      ph: r() * 6.28,
      sway: r() * 6.28,
      warm: r(),
    });
  }
  for (const s of list) {
    s.y *= H / y;
    s.up *= H / y;
  }
  const edge = (s, a) => {
    const big = Math.abs(Math.sin(a * s.n * 0.5 + s.ph + 0.9 * Math.sin(a + s.sway))),
      small = Math.abs(Math.sin(a * s.n * 1.6 + s.sway));
    return s.out * body(a) + (big ** 0.8 - 0.6) * Math.min(5, R * 0.24) * (0.55 + (0.45 * s.out) / R) + small * 0.5;
  };
  const rim = (s, a) => s.y + s.up * 0.42 * Math.sin(a * 2 + s.sway) + s.up * 0.16 * Math.sin(a * 5 + s.ph);
  const at = (rad, h, a) => [Math.sin(a) * rad + lean[0] * h, h, Math.cos(a) * rad + lean[1] * h];
  const lines = list.flatMap((s, i) => {
    const below = list[i - 1],
      next = list[i + 1],
      flute = a => 0.1 * Math.sin(a * 41 + s.ph) + 0.07 * Math.sin(a * 67);
    return basin({
      warm: s.warm,
      flow: j => {
        const a = angle(j);
        return sat(0.42 + 0.34 * Math.sin(a * 5 + s.ph * 3) + 0.22 * Math.sin(a * 23 + 2.5 * Math.sin(a * 7 + s.sway)) + 0.14 * Math.sin(a * 57));
      },
      wall: (j, k, out) => {
        const a = angle(j);
        return at(edge(s, a) + out + flute(a) * (1 - k), lerp(below ? rim(below, a) - 0.25 : -1, rim(s, a), k), a);
      },
      top: (j, inset, drop) => {
        const a = angle(j);
        return at(edge(s, a) - inset, rim(s, a) - drop, a);
      },
      inner: j => {
        const a = angle(j);
        return at(Math.max(0.1, Math.min(edge(s, a) - 0.7, next ? edge(next, a) + 0.5 : 0.2)), rim(s, a) - 0.17, a);
      },
    });
  });
  return skin(lines, 0, seg);
}

/** Terraces that follow one side of the road (1 right, -1 left) and climb away from it. Returns pieces, so that what is out of sight is not drawn. */
export function cascade(ctx, { from, to, side = 1, past, h, seed, levels = 9 }) {
  const { track } = ctx,
    r = rng(300 + seed),
    F = Track.frame(),
    P = new Vector3(),
    a = track.sAt(from),
    len = track.sAt(to) - a,
    step = 1.15 / share(ctx.quality.tier),
    n = Math.round(len / step);
  const list = Array.from({ length: levels }, () => ({
    wave: r.range(9, 15),
    ph: r() * 6.28,
    sway: r() * 6.28,
    warm: r(),
    jump: r.range(-0.35, 0.35),
  }));
  const S = j => a + (j / n) * len;
  // chutes of blue water that come down over every step, two or three to a cascade
  const chute = s => (1.45 + 0.2 * Math.sin(s * 5.1)) * smooth(0.93, 0.995, Math.sin(s * 0.19 + seed * 2.3 + 0.5 * Math.sin(s * 0.31)));
  // the group swells and dies away again, so that its ends melt into the ground
  const swell = s => {
    const u = (s - a) / len;
    return smooth(0, 0.3, u) * smooth(1, 0.72, u) * (0.82 + 0.18 * Math.sin(s * 0.045 + seed));
  };
  const rim = (i, s) => {
    const l = list[i],
      e = swell(s);
    return (
      -1 + (h + 1) * e * ((i + 1 + l.jump) / levels) ** 1.05 + e * (0.26 * Math.sin((s / l.wave) * 1.7 + l.sway) + 0.12 * Math.sin(s * 0.6 + l.ph))
    );
  };
  const out = (i, s) => {
    const l = list[i],
      big = Math.abs(Math.sin((s / l.wave) * Math.PI + l.ph + 0.8 * Math.sin(s * 0.06 + l.sway))),
      small = Math.abs(Math.sin(s * 0.74 + l.sway));
    return past + i * 3.1 + (1 - swell(s)) * 5 - (big ** 0.8 - 0.5) * 3.4 - small * 0.7;
  };
  const point = (s, d, y) => {
    track.at(track.wrap(s), F);
    P.copy(F.p).addScaledVector(F.r, side * ((side > 0 ? F.wr : F.wl) + d));
    return [P.x, F.p.y + y, P.z];
  };
  const lines = [];
  for (let i = 0; i < levels; i++) {
    const l = list[i],
      flute = s => 0.1 * Math.sin(s * 3.1 + l.ph) + 0.06 * Math.sin(s * 5.3);
    lines.push(
      ...basin({
        warm: l.warm,
        flow: j => {
          const s = S(j);
          return Math.max(
            chute(s),
            sat(0.4 + 0.34 * Math.sin(s * 0.37 + l.ph * 3) + 0.22 * Math.sin(s * 1.9 + 2.5 * Math.sin(s * 0.5 + l.sway)) + 0.14 * Math.sin(s * 4.7)),
          );
        },
        wall: (j, k, o) => {
          const s = S(j);
          return point(s, out(i, s) - o - flute(s) * (1 - k), lerp(i ? rim(i - 1, s) - 0.25 : -1.6, rim(i, s), k));
        },
        top: (j, inset, drop) => {
          const s = S(j);
          return point(s, out(i, s) + inset, rim(i, s) - drop);
        },
        inner: j => {
          const s = S(j);
          return point(s, Math.max(out(i, s) + 0.7, i + 1 < levels ? out(i + 1, s) - 0.5 : out(i, s) + 8), rim(i, s) - 0.17);
        },
      }),
    );
  }
  const last = levels - 1;
  lines.push({
    p: j => {
      const s = S(j);
      return point(s, out(last, s) + 20, -2.5);
    },
    c: () => c.copy(CREAM),
  });
  const pieces = [],
    per = Math.ceil(n / Math.ceil(len / 45));
  for (let j = 0; j < n; j += per) pieces.push(place(skin(lines, j, Math.min(n, j + per), side > 0)));
  return pieces;
}
