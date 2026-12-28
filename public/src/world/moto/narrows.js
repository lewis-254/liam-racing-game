// The narrows: hexagonal basalt columns 25 to 40 metres tall on both sides, leaning in over the road, with lava alight in the cracks between them.
import * as THREE from 'three';
import { basaltColumns } from '../props/flora.js';
import { rng, sat, smooth, TAU } from '../../core/math.js';
import { Track } from '../../track/track.js';
import { controlOf } from './ground.js';
import { crustMaterial } from './lava.js';
import { Faces, N, column, fallen, rock } from './stone.js';

const FROM = 5.62,
  TO = 9.95;
const RADIUS = 1.45; // of a column, metres

// Where the wall stands open and the lava looks out: [control point, half width]. They lie where the driver looks next.
const CRACKS = {
  '-1': [
    [5.78, 0.1],
    [6.35, 0.08],
    [6.62, 0.1],
    [7.2, 0.07],
    [7.62, 0.05],
    [8.0, 0.08],
    [8.45, 0.06],
    [8.95, 0.16],
    [9.4, 0.06],
    [9.68, 0.08],
  ],
  1: [
    [6.02, 0.07],
    [6.4, 0.05],
    [6.78, 0.12],
    [7.18, 0.05],
    [7.72, 0.2],
    [8.18, 0.06],
    [8.5, 0.09],
    [8.85, 0.05],
    [9.2, 0.08],
    [9.55, 0.06],
    [9.82, 0.08],
  ],
};

/** How hot the wall is at control point u: 0 cold rock, 1 an open crack. A dull warmth never leaves it. */
const heatOf = (u, side) => {
  let hot = 0.27 + 0.2 * N.n2(u * 9, side * 7);
  for (const [at, wide] of CRACKS[side]) hot = Math.max(hot, smooth(wide * 1.5, wide * 0.4, Math.abs(u - at)));
  return sat(hot);
};

/** Bundles of columns on the outer side of the ridge, where the rim and the switchbacks see it. */
function buttresses(ctx) {
  const r = rng(61),
    spots = [];
  for (const [from, to, near, far] of [
    [5.75, 7.1, 17, 27],
    [7.3, 9.8, 30, 44],
  ])
    for (let u = from; u < to; u += { low: 0.3, medium: 0.2 }[ctx.quality.tier] || 0.13) {
      const p = ctx.beside(u, { side: 1, past: r.range(near, far) });
      spots.push({ x: p.x, y: p.y - 3, z: p.z, ry: p.ry - Math.PI / 2 + r.range(-0.4, 0.4), s: r.range(2.6, 4.2) });
    }
  ctx.field(
    [0, 1, 2, 3].map(i => basaltColumns(i)),
    spots,
    { cast: false, cell: 200, reach: 1.4 },
  );
}

export async function narrows(ctx) {
  buttresses(ctx);
  const { track } = ctx,
    control = controlOf(track),
    heat = (s, side) => heatOf(control[Math.floor(track.wrap(s) / track.ds) % track.n], side),
    a = track.sAt(FROM),
    L = track.sAt(TO) - a,
    F = Track.frame(),
    r = rng(8),
    low = ctx.quality.tier === 'low';
  const spot = (s, side, past) => {
    const f = track.at(track.wrap(s), F),
      l = Math.hypot(f.r.x, f.r.z),
      d = side * ((side > 0 ? f.wr : f.wl) + past);
    return { x: f.p.x + (f.r.x / l) * d, y: f.p.y, z: f.p.z + (f.r.z / l) * d, rx: (f.r.x / l) * side, rz: (f.r.z / l) * side, tx: f.t.x, tz: f.t.z };
  };
  for (const side of [-1, 1])
    for (let row = 0; row < (low ? 2 : 3); row++) {
      let faces = new Faces(),
        n = 0;
      const cast = { cast: row === 1 };
      for (let s = row * 1.3; s < L; s += RADIUS * 1.84) {
        const hot = heat(a + s, side),
          end = Math.min(smooth(0, 50, s), smooth(L, L - 45, s)),
          open = row < 2 && hot > 0.7 && r() < (row ? 0.75 : 0.42);
        const p = spot(a + s + r.range(-0.3, 0.3), side, 3.1 + row * RADIUS * 1.62 + r.range(-0.35, 0.35) + (1 - end) * 5);
        const tall = (24 + N.fbm(s * 0.02 + side * 5, 3, 2) * 14 + row * 5 + N.n2(s * 0.4, row + side) * 6) * (0.35 + 0.65 * end),
          broken = open ? r.range(0.05, 0.2) : row === 0 && r() < 0.2 ? r.range(0.2, 0.55) : 1; // where the wall is open only stumps are left, and the fire shows
        const lean = (row ? 4.2 : 5) * ((tall * broken) / 30) ** 2 * end,
          y0 = p.y - 3;
        column(faces, {
          x: p.x,
          z: p.z,
          y0,
          y1: p.y + tall * broken,
          r: RADIUS * r.range(0.93, 1.04),
          lean: [-p.rx * lean, -p.rz * lean],
          turn: r.range(0, TAU),
          tone: r.range(0.25, 0.7),
          tilt: [r.range(-0.3, 0.3), r.range(-0.3, 0.3)],
          joints: low ? 2 : [5, 3, 2][row],
          away: [p.rx, p.rz],
          // light comes out of the gaps: strongest low down, and on the faces that look along the wall
          hot: (x, y, z, nx, nz) => hot * smooth(17 + hot * 8, -4, y - p.y) * (0.35 + 0.65 * Math.abs(nx * p.tx + nz * p.tz)),
        });
        if (++n % 60 === 0) await ctx.step(0.45);
        if (faces.size > 5200) {
          ctx.add(faces.mesh(rock(), cast));
          faces = new Faces();
        }
      }
      // broken pieces at the foot of the wall
      if (!row)
        for (let s = 14; s < L - 10; s += r.range(5, 12)) {
          const p = spot(a + s, side, r.range(1.4, 1.9)),
            hot = heat(a + s, side);
          fallen(faces, {
            x: p.x,
            y: p.y + 0.1,
            z: p.z,
            length: r.range(1.6, 3.6),
            r: r.range(0.38, 0.62),
            yaw: Math.atan2(p.tx, p.tz) + r.range(-0.35, 0.35),
            pitch: r.range(-0.1, 0.16),
            tone: r.range(0.2, 0.6),
            hot: (x, y, z, nx, nz) => hot * 0.7 * sat(nx * p.rx + nz * p.rz),
          });
        }
      ctx.add(faces.mesh(rock(), cast));
      if (!row) ctx.add(fire(heat, a, L, side, spot));
    }
}

/** The lava behind the columns: an upright sheet in the wall and a gutter at its foot. */
function fire(heat, a, L, side, spot) {
  const pos = [],
    uv = [],
    hot = [],
    ix = [],
    step = 4,
    n = Math.floor(L / step),
    shape = [
      [1.7, 0.12],
      [2.6, 0.3],
      [3.6, 1.2],
      [4.6, 7],
      [5.6, 15],
    ];
  for (let i = 0; i <= n; i++) {
    const s = i * step,
      h = heat(a + s, side),
      up = 0.2 + 1.1 * h;
    let run = 0;
    shape.forEach(([d, y], k) => {
      const p = spot(a + s, side, d);
      if (k) run += Math.hypot(d - shape[k - 1][0], (y - shape[k - 1][1]) * up);
      pos.push(p.x, p.y + y * up - (1 - h) * 1.6, p.z);
      uv.push(s, run + side * 20);
      hot.push(h * 1.1 - k * 0.13);
    });
    if (i)
      for (let k = 0; k < shape.length - 1; k++) {
        const q = (i - 1) * shape.length + k;
        ix.push(q, q + 1, q + shape.length, q + 1, q + shape.length + 1, q + shape.length);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aHot', new THREE.Float32BufferAttribute(hot, 1));
  g.setIndex(ix);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, crustMaterial());
  m.name = 'fire in the wall';
  return m;
}
