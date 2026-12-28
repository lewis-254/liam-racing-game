// Stone, ice and earth: chiselled convex blocks with worn bevels, stacked so they really rest on each other, with snow, soda or sulphur lying on top.
import {
  Grow,
  V,
  toRng,
  NZ,
  lin,
  mix,
  mul,
  ramp,
  curve,
  place,
  skylight,
  finish,
  floraMaterial,
  lerp,
  sat,
  smooth,
  clamp,
  TAU,
} from './flora_core.js';

// ---- the block --------------------------------------------------------------------------------------------------------
/** Convex stone from cutting planes [{ n, d }] around c. Holds its faces so other stones can rest on it and snow can lie on it. */
export class Block {
  constructor(planes, c = V()) {
    this.c = c;
    this.planes = planes.map(p => ({ n: p.n.clone().normalize(), d: p.d }));
    const verts = [],
      tol = ((this.planes.reduce((a, p) => a + Math.abs(p.d), 0) / this.planes.length) * 0.075) ** 2,
      id = p => {
        for (let i = 0; i < verts.length; i++) if (verts[i].distanceToSquared(p) < tol) return i;
        verts.push(p.clone());
        return verts.length - 1;
      };
    this.faces = [];
    for (const P of this.planes) {
      const u = Math.abs(P.n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0),
        a = V().crossVectors(u, P.n).normalize(),
        b = V().crossVectors(P.n, a),
        S = 60;
      let poly = [
        [-S, -S],
        [S, -S],
        [S, S],
        [-S, S],
      ].map(([s, t]) => P.n.clone().multiplyScalar(P.d).addScaledVector(a, s).addScaledVector(b, t));
      for (const Q of this.planes) {
        if (Q === P || !poly.length) continue;
        const out = [];
        for (let i = 0; i < poly.length; i++) {
          const p = poly[i],
            q = poly[(i + 1) % poly.length],
            dp = Q.n.dot(p) - Q.d,
            dq = Q.n.dot(q) - Q.d;
          if (dp <= 1e-7) out.push(p);
          if ((dp < -1e-7 && dq > 1e-7) || (dp > 1e-7 && dq < -1e-7)) out.push(p.clone().lerp(q, dp / (dp - dq)));
        }
        poly = out;
      }
      const loop = [];
      for (const p of poly) {
        const k = id(p);
        if (loop.at(-1) !== k && loop[0] !== k) loop.push(k);
      }
      if (loop.length > 2 && new Set(loop).size === loop.length) this.faces.push({ n: P.n, loop });
    }
    this.verts = verts;
    this.lo = V(1e9, 1e9, 1e9);
    this.hi = V(-1e9, -1e9, -1e9);
    for (const v of verts) {
      this.lo.min(v);
      this.hi.max(v);
    }
  }
  /** Lowest and highest y above a point (world space), or null when the stone is not there. */
  column(x, z) {
    x -= this.c.x;
    z -= this.c.z;
    let lo = -1e9,
      hi = 1e9;
    for (const { n, d } of this.planes) {
      const r = d - n.x * x - n.z * z;
      if (Math.abs(n.y) < 1e-6) {
        if (r < 0) return null;
      } else if (n.y > 0) hi = Math.min(hi, r / n.y);
      else lo = Math.max(lo, r / n.y);
    }
    return hi > lo ? [lo + this.c.y, hi + this.c.y] : null;
  }
  /** Distance from the middle to the skin at height y, heading a. */
  girth(a, y) {
    const c = Math.cos(a),
      s = Math.sin(a);
    let t = 1e9;
    for (const { n, d } of this.planes) {
      const k = n.x * c + n.z * s;
      if (k > 1e-4) t = Math.min(t, (d - n.y * (y - this.c.y)) / k);
    }
    return Math.max(0, t);
  }
  /** Distance from the middle to the skin along a direction. */
  reach(dir) {
    let r = 1e9;
    for (const { n, d } of this.planes) {
      const k = n.dot(dir);
      if (k > 1e-6) r = Math.min(r, d / k);
    }
    return r;
  }
  /** Let it down onto the stones already there (and the ground at 0). roll: metres it may slide to find a lower seat. sink: metres it settles in. */
  drop(under, { sink = 0.06, roll = 0 } = {}) {
    const g = 7,
      rest = (ox, oz) => {
        let y = -1e9;
        for (let i = 0; i <= g; i++)
          for (let j = 0; j <= g; j++) {
            const x = this.c.x + lerp(this.lo.x, this.hi.x, i / g),
              z = this.c.z + lerp(this.lo.z, this.hi.z, j / g),
              me = this.column(x, z);
            if (!me) continue;
            let h = 0;
            for (const b of under) {
              const o = b.column(x + ox, z + oz);
              if (o) h = Math.max(h, o[1]);
            }
            y = Math.max(y, h - (me[0] - this.c.y));
          }
        return y;
      };
    let y = rest(0, 0),
      x = 0,
      z = 0,
      st = roll / 3;
    while (st > roll / 14) {
      let bx = 0,
        bz = 0,
        by = y;
      for (let k = 0; k < 8; k++) {
        const nx = x + Math.cos((k / 8) * TAU) * st,
          nz = z + Math.sin((k / 8) * TAU) * st;
        if (nx * nx + nz * nz > roll * roll) continue;
        const q = rest(nx, nz);
        if (q < by - 0.005) {
          by = q;
          bx = nx;
          bz = nz;
        }
      }
      if (by < y - 0.005) {
        y = by;
        x = bx;
        z = bz;
      } else st *= 0.5;
    }
    this.c.x += x;
    this.c.z += z;
    this.c.y = y - sink;
    return this;
  }
  /** Crack it in two along a plane through its middle (n, offset d). gap: metres of dark joint. Returns both halves. */
  crack(n, d = 0, gap = 0.07, slip = V()) {
    n = n.clone().normalize();
    return [
      new Block([...this.planes, { n, d: d - gap / 2 }], this.c.clone()),
      new Block([...this.planes, { n: n.clone().negate(), d: -d - gap / 2 }], this.c.clone().add(slip)),
    ];
  }
  /** A simpler stone that fills the same space: sides, shoulders and a top, set to touch the original. lite: fewer still. */
  hull(k = 0.89, lite = false) {
    const D = [V(0, 1, 0), V(0, -1, 0)];
    for (const [n, y, o] of lite
      ? [
          [4, 0.06, 0.3],
          [3, 1, 0.9],
        ]
      : [
          [5, 0.06, 0.3],
          [4, 1, 0.9],
        ])
      for (let i = 0; i < n; i++) D.push(V(Math.cos((i / n) * TAU + o), y, Math.sin((i / n) * TAU + o)));
    return new Block(
      D.map(n => {
        n.normalize();
        return { n, d: Math.max(...this.verts.map(v => v.dot(n))) * (n.y < -0.5 ? 1 : k) };
      }),
      this.c.clone(),
    );
  }
  /** Cheap version of into(): shared corners with softened normals. */
  soft(m, { paint, below = -0.05, round = 0.6 } = {}) {
    const N = this.verts.map(() => V()),
      id = [],
      c = this.c,
      w = V();
    this.faces.forEach(f => f.loop.forEach(k => N[k].add(f.n)));
    N.forEach(n => n.normalize());
    this.faces.forEach((f, fi) => {
      if (Math.max(...f.loop.map(k => this.verts[k].y)) + c.y < below) return;
      const ids = f.loop.map(k => {
        const n = V().copy(f.n).lerp(N[k], round).normalize();
        w.copy(this.verts[k]).add(c);
        return m.v(w, n, paint(w, n, 0.6, fi));
      });
      for (let i = 1; i < ids.length - 1; i++) m.tri(ids[0], ids[i], ids[i + 1]);
    });
    return this;
  }
  /** Add it to a mesh. bevel: metres of worn edge. paint(p, n, edge 0 middle..1 edge, faceIndex) -> colour. below: faces under this height are skipped. */
  into(m, { bevel = 0.06, paint, below = -0.05, centre = true } = {}) {
    const at = new Map(),
      c = this.c,
      w = V(),
      L = [],
      corner = this.verts.map(() => []); // at: face|vertex -> mesh index
    this.faces.forEach((f, fi) => {
      const n = f.loop.length,
        mid = V();
      f.loop.forEach(k => mid.add(this.verts[k]));
      mid.multiplyScalar(1 / n);
      if (Math.max(...f.loop.map(k => this.verts[k].y)) + c.y < below) return;
      L.push(fi);
      let inr = 1e9;
      f.loop.forEach((k, i) => {
        const a = this.verts[k],
          d = V()
            .copy(this.verts[f.loop[(i + 1) % n]])
            .sub(a)
            .normalize(),
          q = V().copy(mid).sub(a);
        inr = Math.min(inr, q.addScaledVector(d, -q.dot(d)).length());
      });
      const bv = Math.min(bevel, inr * 0.6); // thin faces wear less, or they would fold over
      const ids = f.loop.map((k, i) => {
        const v = this.verts[k],
          a = this.verts[f.loop[(i + n - 1) % n]],
          b = this.verts[f.loop[(i + 1) % n]],
          da = V().copy(a).sub(v),
          db = V().copy(b).sub(v),
          la = da.length(),
          lb = db.length();
        da.normalize();
        db.normalize();
        const s = Math.sqrt(Math.max(0.02, 1 - da.dot(db) ** 2)),
          off = da.add(db).multiplyScalar(bv / s),
          q = V().copy(mid).sub(v),
          max = q.length() * 0.55;
        if (off.length() > max) off.copy(q).normalize().multiplyScalar(max);
        w.copy(v).add(off).add(c);
        const e = m.v(w, f.n, paint(w, f.n, 1, fi));
        at.set(fi * 4096 + k, e);
        corner[k].push({ fi, e });
        return e;
      });
      if (centre && n > 3) {
        w.copy(mid).add(c);
        const o = m.v(w, f.n, paint(w, f.n, 0, fi));
        for (let i = 0; i < n; i++) m.tri(o, ids[i], ids[(i + 1) % n]);
      } else for (let i = 1; i < n - 1; i++) m.tri(ids[0], ids[i], ids[i + 1]);
    });
    if (bevel <= 0) return this;
    const edge = new Map(); // bevel strips between neighbouring faces, then the little corner caps
    for (const fi of L) {
      const l = this.faces[fi].loop;
      for (let i = 0; i < l.length; i++) {
        const a = l[i],
          b = l[(i + 1) % l.length],
          o = edge.get(b * 4096 + a);
        if (o !== undefined) m.quad(at.get(fi * 4096 + b), at.get(fi * 4096 + a), at.get(o * 4096 + a), at.get(o * 4096 + b));
        else edge.set(a * 4096 + b, fi);
      }
    }
    corner.forEach((cs, k) => {
      if (cs.length < 3) return;
      const v = V().copy(this.verts[k]),
        ax = V();
      cs.forEach(q => ax.add(this.faces[q.fi].n));
      ax.normalize();
      const s = V()
          .crossVectors(Math.abs(ax.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), ax)
          .normalize(),
        t = V().crossVectors(ax, s);
      cs.forEach(q => {
        const p = V(m.P[q.e * 3], m.P[q.e * 3 + 1], m.P[q.e * 3 + 2])
          .sub(c)
          .sub(v);
        q.a = Math.atan2(p.dot(t), p.dot(s));
      });
      cs.sort((p, q) => p.a - q.a);
      for (let i = 1; i < cs.length - 1; i++) m.tri(cs[0].e, cs[i].e, cs[i + 1].e);
    });
    return this;
  }
  /** Something lying on top: snow, soda, sulphur, sand. thick: metres. spread: how far down the sides, radians. paint(p, n, f 0 top..1 lip). */
  topping(m, { thick = 0.12, spread = 1.1, segs = 11, rings = 3, id = 0, ragged = 0.3, paint, lumpy = 0.3 } = {}) {
    const dir = V(),
      c = this.c,
      far = Array.from(
        { length: segs },
        (_, j) =>
          spread *
          (1 + ragged * (NZ.n2(Math.cos((j / segs) * TAU) * 1.7 + id * 3.1, Math.sin((j / segs) * TAU) * 1.7 - id) * 1.8 + (j % 2 ? -0.12 : 0.12))),
      );
    m.surf(
      rings,
      segs,
      (u, v, o) => {
        const j = Math.round(v * segs) % segs,
          a = v * TAU,
          k = u * far[j];
        dir.set(Math.cos(a) * Math.sin(k), Math.cos(k), Math.sin(a) * Math.sin(k));
        const t = thick * (u >= 1 ? -0.35 : (1 - u ** 3 * 0.35) * (1 + lumpy * NZ.n2(dir.x * 3 + id, dir.z * 3 - id)));
        o.copy(dir).multiplyScalar(this.reach(dir)).add(c);
        o.addScaledVector(dir, t * 0.5);
        o.y += t * 0.6;
      },
      { closed: true, flip: true, color: (u, v, p, n) => paint(p, n, u) },
    );
    return this;
  }
}
/** Planes for a boulder: n faces spread over an ellipsoid (rx, ry, rz), rough 0..1 how uneven. flatTop/flatBase shave it. */
export function boulderPlanes(r, { n = 14, rx = 1, ry = 0.8, rz = 1, rough = 0.16, top = 0, base = 0.55, ry0 = null } = {}) {
  const P = [],
    o = r() * TAU;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2,
      k = Math.sqrt(1 - y * y),
      a = i * 2.39996 + o,
      d = V(Math.cos(a) * k + r.range(-0.28, 0.28), y + r.range(-0.22, 0.22), Math.sin(a) * k + r.range(-0.28, 0.28)).normalize(),
      s = Math.sqrt((d.x * rx) ** 2 + (d.y * ry) ** 2 + (d.z * rz) ** 2);
    P.push({ n: d, d: s * (1 + r.range(-rough, rough * 0.4)) });
  }
  P.push({ n: V(r.range(-0.1, 0.1), -1, r.range(-0.1, 0.1)).normalize(), d: ry * base });
  if (top) P.push({ n: V(r.range(-0.16, 0.16), 1, r.range(-0.16, 0.16)).normalize(), d: ry * top });
  return P;
}
const boulder = (r, o, c) => new Block(boulderPlanes(r, o), c);

// ---- stone colours ----------------------------------------------------------------------------------------------------
const STONE = {
  granite: { t: ramp('#6a4f42', '#a17f69', '#d0ae90'), dark: [0.42, 0.34, 0.42], lichen: lin('#a08a45'), streak: lin('#4d3a36') },
  lava: { t: ramp('#2b262b', '#4a4147', '#6f636a'), dark: [0.42, 0.4, 0.52] },
  lake: { t: ramp('#3f3a3a', '#665d58', '#94897e'), dark: [0.5, 0.48, 0.55] },
  alp: { t: ramp('#4d5058', '#7a7c80', '#a5a59f'), dark: [0.42, 0.47, 0.6], lichen: lin('#9a9a52') },
  coral: { t: ramp('#8d8270', '#bdb098', '#e2d8c2'), dark: [0.55, 0.5, 0.5] },
};
/** Paint a stone: broad tone per face, worn pale edges, lichen in patches. */
const stony = (S, r, { wear = 0.16, spots = 0 } = {}) => {
  const tone = Array.from({ length: 64 }, () => r.range(-0.12, 0.12));
  return (p, n, e, f) => {
    let c = S.t(sat(0.42 + tone[f % 64] + n.y * 0.2 + e * wear + NZ.n3(p.x * 1.1, p.y * 1.4, p.z * 1.1) * 0.22));
    if (S.streak && n.y < 0.5) c = mix(c, S.streak, sat(NZ.n3(p.x * 2.2, p.y * 0.25, p.z * 2.2) * 1.4 - 0.15) * 0.6);
    if (spots && S.lichen) c = mix(c, S.lichen, sat(NZ.n3(p.x * 1.7 + 9, p.y * 1.7, p.z * 1.7) * 2.2 - 0.55) * spots);
    return c;
  };
};
const ground = (c, sky, dark, y, h = 0.5) => {
  const k = Math.pow(sat(sky * 1.2), 1.15),
    g = 0.55 + 0.45 * smooth(-0.05, h, y);
  return [c[0] * lerp(dark[0], 1, k) * g, c[1] * lerp(dark[1], 1, k) * g, c[2] * lerp(dark[2], 1, k) * g];
};

/** One stone at a detail level: worn edges close up, soft corners in the middle distance, a plain hull far away. */
const stone = (m, b, L, o) => (L === 0 ? b.into(m, o) : (L === 1 ? b : b.hull(0.89, o.lite)).soft(m, { ...o, round: L === 1 ? 0.6 : 0.45 }));

/** Granite boulders, weathered round. seed picks the grouping: one, a pair, a leaning trio. */
export function graniteBoulder(seed = 0, { size = 1 } = {}) {
  const r = toRng(seed),
    kind = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    S = STONE.granite,
    B = [],
    add = (x, z, a, b, c, n = 18, on = 0) =>
      B.push(
        boulder(r, { n, rx: a * size, ry: b * size, rz: c * size, rough: 0.12, base: 0.45 }, V(x * size, 0, z * size)).drop(on ? B : [], {
          sink: (on ? 0.05 : 0.16) * size,
          roll: on ? 0.4 * size : 0,
        }),
      );
  if (kind === 0) add(0, 0, 1.5, 1.15, 1.3, 22);
  else if (kind === 1) {
    add(-0.7, 0, 1.25, 0.95, 1.1, 20);
    add(1.05, 0.35, 0.85, 0.7, 0.9);
  } else if (kind === 2) {
    add(0, 0, 1.6, 0.8, 1.3, 20);
    add(0.25, 0.1, 0.95, 0.75, 0.85, 18, 1);
    add(-1.75, 0.8, 0.5, 0.4, 0.5, 12);
  } else {
    add(0, 0, 1.1, 1.5, 1, 20);
    add(1.2, -0.3, 0.7, 0.5, 0.7, 14);
    add(-1, 0.7, 0.55, 0.45, 0.6, 12);
  }
  const mesh = L => {
    const m = new Grow(),
      q = toRng(31 + L);
    m.set({ tint: 0.4 });
    B.forEach((b, i) => {
      if (L === 2 && i > 1) return;
      stone(m, b, L, { bevel: 0.17 * size * (i ? 0.6 : 1), paint: stony(S, q, { spots: 0.55, wear: 0.12 }) });
    });
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p) => ground(c, sky, S.dark, p.y, 0.7 * size), { solid: 3 });
  return finish('graniteBoulder', lods, [60, 160, 700], { trunk: 1.3 * size });
}
/** A kopje: great rounded boulders piled by hand of giant, cracked by the sun, with small stones and dry grass at the foot. size 1 is about 7 m tall. */
export function kopje(seed = 0, { size = 1 } = {}) {
  const r = toRng(seed),
    kind = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    S = STONE.granite,
    B = [];
  const put = (x, z, a, b, c, on, n = 20, base = 0.5) => {
    const k = boulder(r, { n, rx: a * size, ry: b * size, rz: c * size, rough: 0.13, base }, V(x * size, 0, z * size)).drop(on ? B : [], {
      sink: (on ? 0.1 : 0.5) * size,
      roll: on ? 1 * size : 0,
    });
    B.push(k);
    return k;
  };
  if (kind === 0) {
    put(-1.7, 0.2, 2.5, 2, 2.2);
    put(2, -0.3, 2.1, 1.6, 1.9);
    put(0.3, 1.9, 1.5, 1.1, 1.3);
    put(-0.8, 0, 2, 1.7, 1.8, 1);
    put(1.8, 0, 1.3, 1.1, 1.2, 1);
    put(-0.4, 0, 1.15, 0.95, 1, 1);
  } else if (kind === 1) {
    put(0, 0, 3.4, 1.9, 2.6, 0, 24);
    put(2.9, 1, 1.5, 1.2, 1.4);
    put(-3, 0.8, 1.3, 1, 1.2);
    put(0.2, 0, 2.2, 1.9, 1.9, 1);
    put(-1.8, 0.3, 1.1, 0.9, 1, 1);
  } else if (kind === 2) {
    put(0, 0, 1.9, 2.8, 1.8, 0, 22);
    put(2.2, 0.5, 1.5, 2.1, 1.4);
    put(-2, 0.7, 1.4, 1.5, 1.4);
    put(0.9, 0, 1.9, 1, 1.5, 1);
    put(0.8, 0, 0.95, 1.2, 0.9, 1);
  } else {
    put(-1, 0, 2.2, 1.5, 2);
    put(1.8, 0.4, 1.9, 1.3, 1.7);
    put(0.2, 0, 2.7, 1.2, 2.1, 1);
    put(-0.2, 0, 1.5, 1.5, 1.4, 1);
  }
  const big = B.length,
    R = Math.max(...B.map(b => Math.hypot(b.c.x, b.c.z) + b.hi.x));
  for (let i = 0; i < 7; i++) {
    const a = r() * TAU,
      s = r.range(0.3, 0.8),
      d = R * r.range(0.72, 1);
    put((Math.cos(a) * d) / size, (Math.sin(a) * d) / size, s * 1.2, s * 0.8, s, 0, 11);
    B.at(-1).c.y += 0.28 * size;
  }
  const cut = B.slice(0, big).map((b, i) =>
    i % 3 === 0
      ? b.crack(
          V(r.range(-0.5, 0.5), i ? r.range(0.2, 1) : 0.25, r.range(-0.8, 0.8)),
          r.range(-0.2, 0.3) * size,
          0.1 * size,
          V(r.range(-0.05, 0.05), 0, r.range(-0.05, 0.05)).multiplyScalar(size),
        )
      : [b],
  );
  const mesh = L => {
    const m = new Grow(),
      q = toRng(31 + L);
    m.set({ tint: 0.35 });
    B.forEach((b, i) => {
      if (L === 2 && i >= Math.min(big, 5)) return;
      if (L === 1 && i >= big + 3) return;
      for (const k of L || i >= big ? [b] : cut[i])
        stone(m, k, L, { bevel: i < big ? 0.17 * size : 0.08 * size, paint: stony(S, q, { spots: 0.7, wear: 0.14 }), below: 0.02, lite: i > 0 });
    });
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p) => ground(c, sky, S.dark, p.y, 1.6 * size), { solid: 3, res: 30 });
  return finish('kopje', lods, [90, 260, 1600], { trunk: R * 0.8 });
}

// ---- red earth --------------------------------------------------------------------------------------------------------
/** Termite mound: melted spires of red earth. */
export function termiteMound(seed = 0) {
  const r = toRng(seed),
    kind = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    H = [3.1, 2.2, 3.9, 1.5][kind] * r.range(0.95, 1.05),
    W = [0.85, 0.95, 0.8, 1.05][kind],
    earth = ramp('#5e2413', '#9c4a29', '#cf7b48'),
    id = r.range(0, 50);
  const spires = [{ x: 0, z: 0, h: H, w: W, lx: r.range(-0.16, 0.16), lz: r.range(-0.16, 0.16) }],
    n = [4, 5, 3, 3][kind];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r.range(-0.4, 0.4),
      k = r.range(0.3, 0.72);
    spires.push({
      x: Math.cos(a) * W * 0.62,
      z: Math.sin(a) * W * 0.62,
      h: H * k,
      w: W * r.range(0.42, 0.62),
      lx: Math.cos(a) * r.range(-0.12, 0.1),
      lz: Math.sin(a) * r.range(-0.12, 0.1),
    });
  }
  const mesh = L => {
    const m = new Grow();
    m.set({ tint: 0.4 });
    const S = L === 2 ? spires.slice(0, 3) : spires;
    for (const s of S) {
      const main = s === spires[0],
        rows = L === 2 ? 3 : L ? 5 : main ? 11 : 7,
        seg = L === 2 ? 4 : L ? 6 : main ? 12 : 8;
      m.limb(
        Array.from({ length: rows + 1 }, (_, i) => {
          const t = i / rows,
            y = -0.25 + (s.h + 0.25) * t;
          return V(s.x + s.lx * t * s.h + NZ.n2(y * 1.4, id + s.x) * 0.12 * t, y, s.z + s.lz * t * s.h + NZ.n2(y * 1.4 + 9, id - s.z) * 0.12 * t);
        }),
        t => s.w * (Math.pow(1 - t, 0.72) * 0.82 + 0.15 + 0.5 * Math.exp(-t * 7)) * (t > 0.985 ? 0.8 : 1),
        {
          sides: seg,
          cap: 0.1 * s.w,
          ridge:
            L === 2
              ? null
              : (a, t) => {
                  const x = Math.cos(a * TAU),
                    z = Math.sin(a * TAU),
                    y = t * s.h;
                  return 1 + 0.34 * NZ.n3(x * 1.5 + id, y * 1.1, z * 1.5 + s.x) + 0.16 * NZ.n3(x * 3.4, y * 2.7, z * 3.4 + id);
                },
          color: (u, v, p, nn) => earth(0.42 + nn.y * 0.28 + NZ.n3(p.x * 2, p.y * 1.3, p.z * 2) * 0.3 + (p.y / H) * 0.12),
        },
      );
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p) => ground(c, sky, [0.45, 0.3, 0.34], p.y, 0.8), { solid: 3 });
  return finish('termiteMound', lods, [60, 160, 600], { trunk: W });
}

// ---- lake, fire, mountain ---------------------------------------------------------------------------------------------
const pile = (r, list, size, sink = 0.12) => {
  const B = [];
  for (const [x, z, a, b, c, on = 0, n = 13] of list)
    B.push(
      boulder(r, { n, rx: a * size, ry: b * size, rz: c * size, rough: 0.2, base: 0.5 }, V(x * size, 0, z * size)).drop(on ? B : [], {
        sink: (on ? 0.1 : sink) * size,
        roll: on ? 0.5 * size : 0,
      }),
    );
  return B;
};
const PILES = [
  [
    [0, 0, 1.1, 0.7, 0.9],
    [1.2, 0.4, 0.5, 0.4, 0.5],
    [-0.9, 0.7, 0.42, 0.3, 0.4],
  ],
  [
    [0, 0, 0.8, 0.95, 0.75],
    [0.95, -0.2, 0.7, 0.5, 0.6],
    [-0.6, 0.75, 0.36, 0.26, 0.34],
    [0.3, 0.9, 0.28, 0.2, 0.3],
  ],
  [
    [0, 0, 1.4, 0.5, 1],
    [0.1, 0, 0.7, 0.5, 0.6, 1],
    [-1.35, 0.3, 0.4, 0.3, 0.4],
  ],
  [
    [-0.5, 0, 0.75, 0.6, 0.7],
    [0.7, 0.2, 0.85, 0.75, 0.7],
    [0.1, 0.85, 0.4, 0.3, 0.36],
    [1.5, 0.7, 0.3, 0.2, 0.3],
  ],
];

/** Lakeside rock standing in a skirt of white soda. */
export function lakeRock(seed = 0, { size = 1 } = {}) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    S = STONE.lake,
    B = pile(r, PILES[k], size),
    soda = ramp('#cfc0b4', '#f4ece2', '#fffaf2'),
    rosy = lin('#e9b8ac');
  const tide = (m, b, i, seg) => {
    const top = j =>
      size *
      (0.34 - i * 0.07) *
      (1 + 0.7 * NZ.n2(Math.cos((j / seg) * TAU) * 2.3 + i * 4 + k, Math.sin((j / seg) * TAU) * 2.3) + (j % 2 ? 0.1 : -0.1));
    m.surf(
      3,
      seg,
      (u, v, o) => {
        const q = Math.round(u * 3),
          a = v * TAU,
          h = top(Math.round(v * seg) % seg),
          y = [-0.05, h * 0.45, h * 0.85, h][q],
          t = b.girth(a, Math.max(y, 0.02)) + [0.1, 0.055, 0.035, -0.03][q] * size;
        o.set(b.c.x + Math.cos(a) * t, y, b.c.z + Math.sin(a) * t);
      },
      { closed: true, color: (u, v, p, n) => mix(soda(0.35 + u * 0.5 + NZ.n3(p.x * 5, p.y * 5, p.z * 5) * 0.35), rosy, sat(0.8 - u * 1.3) * 0.6) },
    );
  }; // where the lake has stood: a pale crust with a ragged top
  const mesh = L => {
    const m = new Grow(),
      q = toRng(5),
      P = stony(S, q);
    m.set({ tint: 0.2 });
    const crust = (p, c) =>
      mix(c, soda(0.6 + NZ.n3(p.x * 4, p.y * 4, p.z * 4) * 0.4), sat((0.3 * size + NZ.n2(p.x * 3, p.z * 3) * 0.16 - p.y) / (0.12 * size)));
    B.forEach((b, i) => {
      if (L === 2 && i > 1) return;
      stone(m, b, L, { bevel: 0.07 * size, paint: (p, n, e, f) => (L ? crust(p, P(p, n, e, f)) : P(p, n, e, f)), below: 0.01 });
      if (L < 2 && i < 3) tide(m, b, i, L ? 8 : 18);
      if (L < 2 && i < 3)
        b.topping(m, {
          thick: 0.035 * size,
          spread: 0.62,
          segs: L ? 6 : 10,
          rings: L ? 1 : 2,
          id: seed + i * 3,
          ragged: 0.55,
          paint: (p, n, f) => mix(soda(0.55 + n.y * 0.3), rosy, f * 0.35),
        });
    });
    B.forEach((b, i) => {
      if (i > (L > 1 ? 1 : 3)) return;
      const R = Math.max(b.hi.x, b.hi.z),
        seg = [13, 7, 6][L];
      m.surf(
        L > 1 ? 1 : 2,
        seg,
        (u, v, o) => {
          const a = v * TAU,
            w = R * lerp(0.6, 1.28 + NZ.n2(Math.cos(a) * 2 + i * 5 + k, Math.sin(a) * 2) * 0.5, u);
          o.set(b.c.x + Math.cos(a) * w, (1 - u) * 0.1 * size + (u < 1 ? 0.035 * size : -0.02), b.c.z + Math.sin(a) * w);
        },
        { closed: true, flip: true, color: (u, v, p) => mix(soda(0.75 + NZ.n2(p.x * 3, p.z * 3) * 0.3), rosy, u * 0.3) },
      );
    });
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p) => ground(c, sky, S.dark, p.y + 0.25, 0.3), { solid: 3 });
  return finish('lakeRock', lods, [44, 120, 480], { trunk: 0.9 * size });
}
/** Dark lava rock with sulphur bloom on its shoulders. */
export function sulphurRock(seed = 0, { size = 1 } = {}) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    S = STONE.lava,
    B = pile(r, PILES[k], size),
    sul = ramp('#a8751c', '#f0b92a', '#fff08a');
  const mesh = L => {
    const m = new Grow(),
      q = toRng(5),
      P = stony(S, q, { wear: 0.22 });
    m.set({ tint: 0.15 });
    B.forEach((b, i) => {
      if (L === 2 && i > 1) return;
      stone(m, b, L, {
        bevel: 0.06 * size,
        paint: (p, n, e, f) => mix(P(p, n, e, f), sul(0.4 + e * 0.3), sat(n.y * 0.9 + NZ.n3(p.x * 2.4 + 3, p.y * 2.4, p.z * 2.4) * 1.3 - 0.62) * 0.9),
        below: 0.01,
      });
      if (i < 3)
        (L === 2 ? b.hull() : b).topping(m, {
          thick: 0.05 * size,
          spread: 0.8,
          segs: L ? 6 : 13,
          rings: L ? 1 : 2,
          id: k * 5 + i * 3,
          ragged: 0.8,
          lumpy: 0.8,
          paint: (p, n, f) => sul(0.86 - f * 0.75 + NZ.n3(p.x * 6, p.y * 6, p.z * 6) * 0.3),
        });
    });
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p) => ground(c, sky, S.dark, p.y, 0.4), { solid: 3 });
  return finish('sulphurRock', lods, [55, 140, 500], { trunk: 0.9 * size });
}
/** Rock split open by the heat: dark plates standing off a glowing heart. */
export function emberRock(seed = 0, { size = 1 } = {}) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    S = STONE.lava,
    B = pile(
      r,
      PILES[k].map(p => [...p.slice(0, 5), p[5] || 0, 12]),
      size,
    ),
    hot = ramp('#8a1204', '#ff4a12', '#ffc040'),
    id = r.range(0, 40);
  // the heat sits low: cracks blaze at the foot and have gone cold and dark by the shoulders
  const heat = p => sat(1.05 - p.y / (0.92 * size) + NZ.n3(p.x * 1.7 + id, p.y * 1.7, p.z * 1.7) * 0.75),
    lava = (p, k = 1) => {
      const h = heat(p);
      return mul(hot(0.22 + h * 0.72), (0.02 + smooth(0.1, 0.75, h)) * k);
    };
  const mesh = L => {
    const m = new Grow(),
      q = toRng(5),
      P = stony(S, q, { wear: 0.06 });
    B.forEach((b, i) => {
      if (L === 2 && i > 1) return;
      if (L === 2) {
        m.set({ glow: 0.7 });
        b.hull().soft(m, { paint: (p, n) => mix(S.t(0.3), hot(0.5), 0.42 * sat(1.1 - p.y / (0.5 * size)) * (1 - sat(n.y * 1.5))) });
        return;
      }
      const deep = 0.075 * size,
        gap = (i ? 0.035 : 0.05) * size;
      m.set({ glow: L ? 1.8 : 2.3 });
      new Block(
        b.planes.map(p => ({ n: p.n, d: p.d - deep })),
        b.c,
      ).soft(m, { round: 0, paint: p => lava(p) });
      b.faces.forEach((f, fi) => {
        const n = f.loop.length,
          mid = V(),
          c = b.c;
        f.loop.forEach(v => mid.add(b.verts[v]));
        mid.multiplyScalar(1 / n);
        if (mid.y + c.y < -0.02) return;
        let inr = 1e9;
        f.loop.forEach((v, j) => {
          const a = b.verts[v],
            d = V()
              .copy(b.verts[f.loop[(j + 1) % n]])
              .sub(a)
              .normalize(),
            w = V().copy(mid).sub(a);
          inr = Math.min(inr, w.addScaledVector(d, -w.dot(d)).length());
        });
        const s = 1 - Math.min(gap, inr * 0.35) / inr,
          lift = r.range(-0.02, 0.03) * size,
          top = f.loop.map(v => V().copy(b.verts[v]).sub(mid).multiplyScalar(s).add(mid).addScaledVector(f.n, lift).add(c)),
          lowr = top.map(p => p.clone().addScaledVector(f.n, -deep * 1.1));
        m.set({ glow: 0, tint: 0.1 });
        const T = top.map(p => m.v(p, V().copy(p).sub(mid).sub(c).normalize().multiplyScalar(0.45).add(f.n).normalize(), P(p, f.n, 1, fi))),
          o = m.v(
            mid
              .clone()
              .add(c)
              .addScaledVector(f.n, lift + 0.012 * size),
            f.n,
            P(mid, f.n, 0, fi),
          );
        for (let j = 0; j < n; j++) m.tri(o, T[j], T[(j + 1) % n]);
        if (L) return;
        for (let j = 0; j < n; j++) {
          const a = j,
            d = (j + 1) % n,
            nn = V().crossVectors(V().copy(top[d]).sub(top[a]), f.n).normalize();
          m.set({ glow: 0.25 });
          const lip = p => mix(S.t(0.35), hot(0.5), 0.3 * heat(p)),
            A = m.v(top[a], nn, lip(top[a])),
            D = m.v(top[d], nn, lip(top[d]));
          m.set({ glow: 2 });
          const lA = m.v(lowr[a], nn, lava(lowr[a], 0.9)),
            lD = m.v(lowr[d], nn, lava(lowr[d], 0.9));
          m.quad(A, lA, lD, D);
        }
      });
    });
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p, n, lf) => c, { solid: 3, res: 12 });
  return finish('emberRock', lods, [60, 150, 500], { trunk: 0.9 * size });
}
/** Mountain rock under a thick lid of snow. */
export function snowyBoulder(seed = 0, { size = 1, snow = 1 } = {}) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    S = STONE.alp,
    B = pile(r, PILES[(k + 1) % 4], size * 1.15),
    white = ramp('#9fc0e0', '#e4f0fa', '#ffffff');
  const mesh = L => {
    const m = new Grow(),
      q = toRng(5),
      P = stony(S, q, { wear: 0.2, spots: 0.5 });
    B.forEach((b, i) => {
      if (L === 2) {
        if (i < 2)
          b.hull(1, i > 0).soft(m, { below: 0.01, round: 0.1, paint: (p, n, e, f) => (snow && n.y > 0.3 ? white(0.5 + n.y * 0.5) : P(p, n, e, f)) });
        return;
      }
      stone(m, b, L, { bevel: 0.06 * size, paint: P, below: 0.01 });
      if (snow)
        b.topping(m, {
          thick: 0.2 * size * (i ? 0.7 : 1),
          spread: 1.08,
          segs: L ? 7 : 12,
          rings: L ? 2 : 3,
          id: k * 5 + i * 3,
          ragged: 0.32,
          lumpy: 0.35,
          paint: (p, n, f) => white(0.45 + n.y * 0.5),
        });
    });
    if (snow && L < 2) {
      const R = 1.5 * size,
        seg = L ? 7 : 12;
      m.surf(
        2,
        seg,
        (u, v, o) => {
          const a = v * TAU,
            w = R * u * (1.15 + NZ.n2(Math.cos(a) * 1.5 + k * 9, Math.sin(a) * 1.5) * 0.5);
          o.set(Math.cos(a) * w, (1 - u * u) * 0.2 * size - 0.04, Math.sin(a) * w);
        },
        { closed: true, flip: true, color: () => white(0.85) },
      );
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(
    lods,
    (c, sky, p, n) => {
      const k = Math.pow(sat(sky * 1.25), 0.9),
        d = c[0] > 0.55 ? [0.5, 0.66, 0.95] : S.dark;
      return c.map((v, i) => v * lerp(d[i], 1, k));
    },
    { solid: 3 },
  );
  return finish('snowyBoulder', lods, [55, 150, 600], { trunk: 1.1 * size });
}
/** Six-sided splinter: planes for one crystal. */
const splinter = (r, w, h, tip = 1, sides = 6) => {
  const P = [],
    o = r() * TAU;
  for (let i = 0; i < sides; i++) {
    const a = o + (i / sides) * TAU + r.range(-0.16, 0.16);
    P.push({ n: V(Math.cos(a), r.range(-0.03, 0.05), Math.sin(a)), d: w * r.range(0.8, 1.05) });
  }
  for (let i = 0; i < 3; i++) {
    const a = o + (i / 3) * TAU + r.range(-0.4, 0.4);
    const q = V(Math.cos(a), r.range(0.42, 0.7), Math.sin(a)).normalize();
    P.push({ n: q, d: q.y * h * r.range(0.84, 1) * tip });
  }
  P.push({ n: V(0, 1, 0), d: h * 1.2 }, { n: V(0, -1, 0), d: 0.1 });
  return P;
};
function spikes(
  name,
  seed,
  { size, n, colors, glow = 0, gloss = 0.9, lean = 0.55, slim = 0.2, base, reach = 0.62, to = [60, 160, 700], leaf = 0, foot = null },
) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    N = [n, n - 2, n + 2, Math.max(3, n - 3)][k],
    S = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2.4 + r.range(-0.4, 0.4),
      q = i / N,
      h = lerp(2.3, 0.6, Math.pow(q, 0.7)) * r.range(0.85, 1.15) * size,
      w = h * slim * r.range(0.8, 1.2);
    S.push({
      b: new Block(splinter(r, w, h)),
      h,
      w,
      m: place(
        Math.cos(a) * 0.42 * size * (0.3 + q * 1.5),
        -0.12 * size,
        Math.sin(a) * 0.42 * size * (0.3 + q * 1.5),
        Math.sin(a) * lean * (0.15 + q) + r.range(-0.1, 0.1),
        0,
        -Math.cos(a) * lean * (0.15 + q) + r.range(-0.1, 0.1),
      ),
    });
  }
  const C = ramp(...colors),
    mesh = L => {
      const m = new Grow();
      S.forEach((s, i) => {
        if (L === 2 && i > 6) return;
        const g = new Grow();
        g.set({ glow, gloss, tint: 0.5, leaf });
        const t = r.range(-0.08, 0.08),
          P = (p, n, e, f) => C(sat(p.y / s.h) * reach + e * 0.1 + (f % 3) * 0.07 + t + Math.max(0, n.y) * 0.16);
        if (L === 2) {
          const tip = s.b.verts.reduce((a, v) => (v.y > a.y ? v : a)),
            side = Math.max(...s.b.verts.filter(v => v.y < tip.y * 0.6).map(v => Math.hypot(v.x, v.z)), s.w);
          for (let j = 0; j < 4; j++) {
            const at = (q, y) => V(Math.cos((q / 4) * TAU) * side, y, Math.sin((q / 4) * TAU) * side),
              n = V(Math.cos(((j + 0.5) / 4) * TAU), 0.15, Math.sin(((j + 0.5) / 4) * TAU)).normalize(),
              v = p => g.v(p, n, P(p, n, 0.3, j)),
              y = tip.y * 0.74,
              a = v(at(j, 0)),
              b = v(at(j + 1, 0)),
              c = v(at(j, y)),
              d = v(at(j + 1, y));
            g.quad(a, c, d, b);
            g.tri(c, v(tip), d);
          }
          m.stamp(g, s.m);
          return;
        }
        L === 0 ? s.b.into(g, { bevel: s.w * 0.13, paint: P, centre: false, below: -9 }) : s.b.soft(g, { paint: P, round: 0.12, below: -9 });
        m.stamp(g, s.m);
      });
      if (foot && L < 2) foot(m, r, L);
      return m;
    };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(
    lods,
    (c, sky, p) => {
      const g = lerp(base, 1, smooth(-0.1, 0.7 * size, p.y)) * lerp(0.72, 1, sat(sky * 1.3));
      return mul(c, g);
    },
    { solid: 1.2 },
  );
  return finish(name, lods, to, { trunk: 0.6 * size });
}
/** Ice pushed up out of the glacier: deep blue at the root, white at the points. */
export const iceShards = (seed = 0, { size = 1 } = {}) =>
  spikes('iceShards', seed, {
    size,
    n: 7,
    colors: ['#0c4f86', '#2b8fc4', '#7fcdea', '#d8f4ff'],
    glow: 0.1,
    gloss: 0.92,
    lean: 0.6,
    slim: 0.17,
    base: 0.7,
    reach: 0.8,
    foot: (m, r, L) => {
      const w = ramp('#a9cbe6', '#f2f9ff');
      m.set({});
      m.surf(
        2,
        L ? 7 : 12,
        (u, v, o) => {
          const a = v * TAU,
            R = 1.15 * size * u * (1 + 0.4 * NZ.n2(Math.cos(a) * 1.6, Math.sin(a) * 1.6 + seed));
          o.set(Math.cos(a) * R, (1 - u * u) * 0.26 * size - 0.05, Math.sin(a) * R);
        },
        { closed: true, flip: true, color: (u, v, p, n) => w(0.5 + n.y * 0.5) },
      );
    },
  });
const seedOf = s => (typeof s === 'number' ? s : 1);
/** Star-road crystals, lit from inside. tone: 'indigo' | 'gold' | 'rose' (default by seed). */
export const crystalCluster = (seed = 0, { size = 1, tone } = {}) => {
  const T = {
      indigo: ['#1c0f7a', '#3d2be0', '#7a6bff', '#cfc9ff'],
      gold: ['#7a2c00', '#e07a08', '#ffb52e', '#fff0b0'],
      rose: ['#6e0a46', '#e0317e', '#ff7ea8', '#ffd9e6'],
    },
    k = tone || ['indigo', 'rose', 'gold', 'indigo'][typeof seed === 'number' ? seed % 4 : 0];
  return spikes('crystalCluster', seed, {
    size,
    n: 8,
    colors: T[k],
    glow: 0.7,
    gloss: 0.95,
    lean: 0.7,
    slim: 0.15,
    base: 0.55,
    foot: (m, r, L) => {
      const w = ramp('#120a3c', T[k][0], T[k][1]),
        id = seedOf(seed) * 7;
      m.set({ glow: 0.25, tint: 0.3 });
      m.surf(
        2,
        L ? 7 : 11,
        (u, v, o) => {
          const a = v * TAU,
            R = 1.05 * size * u * (1 + 0.5 * NZ.n2(Math.cos(a) * 1.8 + id, Math.sin(a) * 1.8));
          o.set(Math.cos(a) * R, (1 - u ** 1.6) * 0.2 * size * (1 + 0.5 * Math.sin(v * 40 + id)) - 0.05, Math.sin(a) * R);
        },
        { closed: true, flip: true, color: (u, v, p, n) => w(0.75 - u * 0.7) },
      );
      if (L) return;
      m.set({ glow: 0.8, gloss: 0.95, tint: 0.4 });
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + id,
          d = size * (0.55 + 0.1 * (i % 5));
        m.spike(
          V(Math.cos(a) * d, -0.04, Math.sin(a) * d),
          V(Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7).normalize(),
          size * (0.2 + 0.07 * (i % 4)),
          size * 0.085,
          lin(T[k][1]),
          lin(T[k][2]),
        );
      }
    },
  });
};

/** Loose stones shed by a slope. A patch about 2 m across. */
export function scree(seed = 0, { size = 1, stone: kind = 'alp' } = {}) {
  const r = toRng(seed),
    S = STONE[kind] || STONE.alp,
    B = [];
  for (let i = 0; i < 24; i++) {
    const a = r() * TAU,
      d = Math.pow(r(), 0.7) * 1.9 * size,
      s = lerp(0.34, 0.09, Math.pow(i / 24, 0.6)) * r.range(0.8, 1.2) * size,
      b = boulder(r, { n: 9, rx: s * 1.3, ry: s * 0.5, rz: s, rough: 0.2, base: 0.6, top: 0.75 }, V(Math.cos(a) * d, 0, Math.sin(a) * d)).drop([], {
        sink: s * 0.15,
      });
    B.push(b);
  }
  const mesh = L => {
    const m = new Grow(),
      P = stony(S, toRng(5), { wear: 0.1 });
    m.set({ tint: 0.3 });
    B.slice(0, [24, 13, 5][L]).forEach((b, i) =>
      L || i > 9
        ? (L > 1 ? b.hull(0.95, true) : b).soft(m, { paint: P, round: 0.15, below: 0.01 })
        : b.into(m, { bevel: 0.025 * size, paint: P, centre: false, below: 0.01 }),
    );
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p) => ground(c, sky, S.dark, p.y, 0.12), { solid: 3 });
  return finish('scree', lods, [35, 90, 220], { trunk: 0 });
}
/** A waymark: stones piled by hand, a pole with a course pennant and a string of small two-tone bunting. */
export function cairn(seed = 0, { size = 1 } = {}) {
  const r = toRng(seed),
    S = STONE.alp,
    B = [],
    put = (x, z, a, b, c, on) => {
      const k = boulder(r, { n: 11, rx: a, ry: b, rz: c, rough: 0.16, base: 0.75, top: 0.8 }, V(x, 0, z)).drop(on ? B : [], {
        sink: on ? 0.015 : 0.08,
        roll: on ? 0.1 : 0,
      });
      B.push(k);
    };
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + r.range(-0.2, 0.2);
    put(Math.cos(a) * 0.42, Math.sin(a) * 0.42, r.range(0.36, 0.46), r.range(0.18, 0.26), r.range(0.28, 0.36));
  }
  for (let l = 0; l < 6; l++) {
    const s = lerp(0.52, 0.17, l / 5);
    put(r.range(-0.06, 0.06), r.range(-0.06, 0.06), s * r.range(0.9, 1.1), s * r.range(0.36, 0.5), s * r.range(0.75, 0.95), 1);
  }
  const top = B.at(-1).c.y,
    k = typeof seed === 'number' ? ((seed % 4) + 4) % 4 : r.int(0, 3),
    hue = lin(['#e0221b', '#f7a51a', '#12a8a2', '#e8542f'][k]),
    pale = lin('#fff6e4'),
    wood = ramp('#4a3a30', '#9a836c'),
    white = lin('#f4faff'),
    pole = V(0.34, 0, -0.24),
    ph = 2.5;
  const mesh = L => {
    const m = new Grow(),
      P = stony(S, toRng(5), { wear: 0.2, spots: 0.6 });
    if (L === 2)
      m.limb(
        [V(0, -0.05, 0), V(0, 0.24, 0), V(0.03, 0.5, 0), V(0, 0.8, 0.02), V(0, top + 0.1, 0)],
        t => [0.8, 0.66, 0.5, 0.4, 0.2][Math.round(t * 4)],
        { sides: 5, cap: 0.05, color: (u, v, p, n) => (u > 0.95 ? white : P(p, n, 0.3, Math.round(u * 4 + v * 5))) },
      );
    else
      B.forEach((b, i) => {
        stone(m, b, L, { bevel: 0.035, paint: P, below: 0.01 });
        if (L < 2 && i === B.length - 1) b.topping(m, { thick: 0.06, spread: 1, segs: 8, rings: 2, id: 3, paint: () => white });
      });
    m.limb(
      [V(pole.x, -0.1, pole.z), V(pole.x + 0.02, ph * 0.5, pole.z), V(pole.x - 0.03, ph, pole.z)],
      [0.035, 0.024].map(v => v * [1, 1.2, 1.8][L]),
      { sides: L ? 3 : 5, color: (u, v) => wood(0.3 + v * 0.5), cap: L > 1 ? -1 : 0 },
    );
    const n = [11, 11, 5][L],
      A = V(pole.x - 0.03, ph - 0.62, pole.z),
      E = V(-2.5, 0.1, 1.6),
      at = t =>
        A.clone()
          .lerp(E, t)
          .add(V(0, -0.3 * Math.sin(t * Math.PI), 0)),
      F = V(0.92, 0, -0.39);
    m.set({ leaf: 0.55, flut: 0.04 });
    for (let i = 0; i < n; i++) {
      const p = at((i + 0.12) / n),
        q = at((i + 0.88) / n),
        d = q.clone().sub(p).setY(0).normalize(),
        nn = V(-d.z, 0.15, d.x),
        c = i % 2 ? pale : hue,
        o = p.clone().lerp(q, 0.5),
        tip = m.v(o.clone().add(V(0, -0.36, 0)), nn, mul(c, 0.92), 0.14),
        x = m.v(p, nn, c, 0.01),
        y = m.v(q, nn, c, 0.01);
      if (L) {
        m.tri(x, tip, y);
        continue;
      }
      const g = m.v(
          p
            .clone()
            .lerp(o, 0.45)
            .add(V(nn.x * 0.025, -0.17, nn.z * 0.025)),
          nn,
          mul(c, 0.97),
          0.06,
        ),
        e = m.v(
          q
            .clone()
            .lerp(o, 0.45)
            .add(V(nn.x * 0.025, -0.17, nn.z * 0.025)),
          nn,
          mul(c, 0.97),
          0.06,
        );
      m.quad(x, g, e, y);
      m.tri(g, tip, e);
    }
    {
      const o = V(pole.x - 0.03, ph - 0.05, pole.z),
        nn = V(-F.z, 0.1, F.x).normalize(),
        len = 1.25,
        tall = 0.52,
        S =
          L > 1
            ? [[0, 1, hue]]
            : [
                [0, 0.16, hue],
                [0.16, 0.3, pale],
                [0.3, 0.46, hue],
                [0.46, 0.56, pale],
                [0.56, 0.78, hue],
                [0.78, 1, hue],
              ],
        at2 = (t, s) =>
          V()
            .copy(o)
            .addScaledVector(F, len * t)
            .addScaledVector(nn, 0.1 * Math.sin(t * 6.5) * t)
            .add(V(0, -0.12 * t * t - tall * (0.5 * t + s * (1 - t)), 0)); // the course pennant, striped
      m.set({ leaf: 0.55, flut: 0.07 });
      for (const [a, b, c] of S) {
        const v = (t, s) => m.v(at2(t, s), nn, mul(c, 1 - s * 0.12), 0.18 * t),
          p = v(a, 0),
          q = v(a, 1),
          e = v(b, 1);
        m.tri(p, q, e);
        if (b < 1) m.tri(p, e, v(b, 0));
      }
    }
    if (L < 2) {
      m.set({});
      m.limb(
        Array.from({ length: 7 }, (_, i) => at(i / 6)),
        0.008,
        { sides: 3, color: () => wood(0.4) },
      );
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p, n, lf) => (lf > 0.2 ? c : ground(c, sky, S.dark, p.y, 0.3)), { solid: 3 });
  return finish('cairn', lods, [55, 140, 400], { trunk: 0.8, top });
}

// ---- basalt -----------------------------------------------------------------------------------------------------------
/** Hexagonal lava columns, packed tight, snapped off at different heights. width, depth, height in metres; steps: how ragged the skyline is; wall: true keeps the back row tall. */
export function basaltColumns(seed = 0, { width, depth, height, a = 0.37, steps = 0.5, wall = false } = {}) {
  const r = toRng(seed),
    k = typeof seed === 'number' ? seed % 4 : r.int(0, 3),
    W = width ?? [4.4, 6.2, 3.2, 7.6][k],
    D = depth ?? [2.6, 2.4, 2.4, 3][k],
    H = height ?? [7, 4.4, 10, 2.8][k],
    t = ramp('#1a1520', '#3a3140', '#655764', '#a08e8a'),
    id = r.range(0, 60),
    slope = [0.5, 2.7, -0.35, 1.1][k],
    foot = -2.6; // a cliff on one side, steps on the other; rooted deep, so it can stand on a hillside
  const cells = new Map(),
    dx = a * Math.sqrt(3),
    dz = a * 1.5,
    centre = (q, s) => {
      const h = Math.sin(q * 127.1 + s * 311.7 + id) * 43758.5453,
        g = Math.sin(q * 269.5 + s * 183.3 + id) * 43758.5453;
      return [(q + (s & 1) * 0.5) * dx + (h - Math.floor(h) - 0.5) * a * 0.5, s * dz + (g - Math.floor(g) - 0.5) * a * 0.5];
    };
  const near = (q, s) =>
      s & 1
        ? [
            [q + 1, s],
            [q + 1, s + 1],
            [q, s + 1],
            [q - 1, s],
            [q, s - 1],
            [q + 1, s - 1],
          ]
        : [
            [q + 1, s],
            [q, s + 1],
            [q - 1, s + 1],
            [q - 1, s],
            [q - 1, s - 1],
            [q, s - 1],
          ],
    nq = Math.ceil(W / 2 / dx) + 1,
    ns = Math.ceil(D / 2 / dz) + 1;
  for (let s = -ns; s <= ns; s++)
    for (let q = -nq; q <= nq; q++) {
      const [x, z] = centre(q, s),
        e = Math.hypot(x / (W / 2), wall ? Math.max(0, z) / (D / 2) : z / (D / 2));
      if (e > 1 + NZ.n2(x + id, z) * 0.3 || (wall && z < -D / 2)) continue;
      const crown = wall
          ? 1 - 0.75 * sat((z + D / 2) / D) ** 1.3
          : 1 - 0.68 * smooth(-0.45, 1.1, (x / (W / 2)) * Math.cos(slope) + (z / (D / 2)) * Math.sin(slope)),
        snap = r() < 0.16 ? r.range(0.35, 0.7) : 1,
        h = H * crown * snap * (1 - steps * sat(NZ.n2(x * 0.55 + id, z * 0.4) * 1.6 + 0.3)) + r.range(-0.3, 0.3) * steps * 2;
      if (h > 0.15)
        cells.set(q + ',' + s, {
          q,
          s,
          x,
          z,
          h,
          tx: r.range(-0.16, 0.16),
          tz: r.range(-0.16, 0.16),
          tone: r.range(-0.1, 0.1),
          j: r.range(0.25, 0.75),
        });
    }
  const poly = c => {
    const N = near(c.q, c.s).map(([q, s]) => centre(q, s));
    return N.map((p, i) => {
      const o = N[(i + 5) % 6];
      return V((c.x + p[0] + o[0]) / 3, 0, (c.z + p[1] + o[1]) / 3);
    });
  };
  const bundle = all => {
    const p2 = (p, c) => (p.x - c.x) ** 2 + (p.z - c.z) ** 2,
      P = [all.reduce((a, c) => (c.h > a.h ? c : a))];
    while (P.length < Math.min(7, all.length)) {
      let b = -1,
        w;
      for (const c of all) {
        const d = Math.min(...P.map(p => p2(p, c)));
        if (d > b) {
          b = d;
          w = c;
        }
      }
      P.push(w);
    }
    const G = P.map(() => []);
    for (const c of all) {
      let b = 1e9,
        w = 0;
      P.forEach((p, i) => {
        const d = p2(p, c);
        if (d < b) {
          b = d;
          w = i;
        }
      });
      G[w].push(c);
    }
    return G.map(g => {
      const h = g.map(c => c.h).sort((x, y) => y - x),
        av = f => g.reduce((s, c) => s + f(c), 0) / g.length;
      return {
        x: av(c => c.x),
        z: av(c => c.z),
        h: (h[0] + h[h.length >> 2]) / 2,
        tx: av(c => c.tx),
        tz: av(c => c.tz),
        tone: av(c => c.tone),
        R: a * Math.sqrt(g.length) * 1.02,
      };
    });
  };
  const mesh = L => {
    const m = new Grow(),
      all = [...cells.values()],
      C = all;
    m.set({ tint: 0.12 });
    if (L === 2) {
      for (const c of bundle(all)) {
        const col = (p, n) => t(0.3 + c.tone + n.y * 0.3 + NZ.n3(p.x * 1.4, p.y * 0.5, p.z * 1.4) * 0.16),
          R = Array.from({ length: 6 }, (_, i) => {
            const w = V(Math.sin((i / 6) * TAU), 0, Math.cos((i / 6) * TAU));
            return V(c.x + w.x * c.R, c.h + w.x * c.R * c.tx + w.z * c.R * c.tz, c.z + w.z * c.R);
          }),
          up = V(-c.tx, 1, -c.tz).normalize(),
          T = R.map(p => m.v(p, up, col(p, up)));
        for (let i = 1; i < 5; i++) m.tri(T[0], T[i], T[i + 1]);
        for (let i = 0; i < 6; i++) {
          const A = R[i],
            B = R[(i + 1) % 6],
            n = V(A.x + B.x - 2 * c.x, 0, A.z + B.z - 2 * c.z).normalize(),
            v = p => m.v(p, n, col(p, n));
          m.quad(v(A), v(V(A.x, foot, A.z)), v(V(B.x, foot, B.z)), v(B));
        }
      }
      return m;
    }
    for (const c of C) {
      const big = 0.985,
        P = poly(c).map(p => V(c.x + (p.x - c.x) * big, 0, c.z + (p.z - c.z) * big)),
        topY = p => c.h + (p.x - c.x) * c.tx + (p.z - c.z) * c.tz,
        nb = near(c.q, c.s),
        col = (p, n, e) => t(0.3 + c.tone + n.y * 0.3 + e * 0.16 + NZ.n3(p.x * 1.4, p.y * 0.5, p.z * 1.4) * 0.16);
      const bev = L ? 0 : 0.05,
        rim = P.map(p => V(p.x, topY(p) - bev, p.z)),
        ins = P.map(p => {
          const q = V(lerp(p.x, c.x, bev * 2.2), 0, lerp(p.z, c.z, bev * 2.2));
          q.y = topY(q);
          return q;
        }),
        up = V(-c.tx, 1, -c.tz).normalize();
      const mid = m.v(V(c.x, c.h - (L ? 0 : 0.02), c.z), up, col(V(c.x, c.h, c.z), up, 0)),
        I = ins.map(p => m.v(p, up, col(p, up, 1)));
      for (let i = 0; i < 6; i++) m.tri(mid, I[(i + 1) % 6], I[i]);
      for (let i = 0; i < 6; i++) {
        const n = (i + 1) % 6,
          o = cells.get(nb[i].join(',')),
          from = o ? Math.min(o.h - 0.3, c.h) : foot;
        const A = P[i],
          B = P[n],
          nn = V(B.z - A.z, 0, A.x - B.x);
        if (nn.x * (A.x - c.x) + nn.z * (A.z - c.z) < 0) nn.negate();
        nn.normalize();
        if (from >= c.h - 0.05) continue;
        const face = ((i * 7 + c.q * 3 + c.s) % 5) * 0.035 - 0.07,
          side = (p, e) => {
            const w = col(p, nn, e);
            return mul(w, 1 + face * 2.2);
          };
        const lvl = [[rim[i].y, rim[n].y, 0]];
        if (!L) {
          const low = Math.max(from, -0.3),
            span = c.h - low;
          for (let y = c.h - 0.8 - c.j; y > low + 0.4 && span > 1.2; y -= 1.7 + ((c.q * 13 + c.s * 7 + Math.round(y * 3)) % 5) * 0.3)
            lvl.push([y, y, 1]);
        }
        lvl.push([from, from, 0]);
        let pa = null;
        for (let s = 0; s < lvl.length; s++) {
          const [ya, yb, joint] = lvl[s],
            cut = (dy, k, e) => {
              const q = V(lerp(A.x, c.x, k), ya + dy, lerp(A.z, c.z, k)),
                w = V(lerp(B.x, c.x, k), yb + dy, lerp(B.z, c.z, k));
              return [m.v(q, nn, side(q, e)), m.v(w, nn, side(w, e))];
            };
          if (!joint) {
            const now = cut(0, 0, s ? 0 : 0.8);
            if (pa) m.quad(pa[0], pa[1], now[1], now[0]);
            else if (!L) m.quad(I[i], I[n], now[1], now[0]);
            pa = now;
          } else {
            const u = cut(0.035, 0, 0.7),
              d = cut(0, 0.06, -1.2),
              l = cut(-0.035, 0, 0.3);
            m.quad(pa[0], pa[1], u[1], u[0]);
            m.quad(u[0], u[1], d[1], d[0]);
            m.quad(d[0], d[1], l[1], l[0]);
            pa = l;
          }
        }
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p, n) => ground(c, sky, [0.4, 0.36, 0.5], p.y, 1), { solid: 3, res: 28 });
  return finish('basaltColumns', lods, [80, 220, 1200], { trunk: Math.min(W, D) / 2 });
}

// ---- shore ------------------------------------------------------------------------------------------------------------
/** A tide line in a square metre: fan shells, a whelk, a cowrie, a starfish and rolled pebbles. */
export function shells(seed = 0) {
  const r = toRng(seed),
    pink = ramp('#b8604e', '#f0a78c', '#ffe9d8'),
    brown = ramp('#5e3018', '#b9793f', '#f3dcb4'),
    stone = [
      ramp('#4d5358', '#8e979b', '#c9cfce'),
      ramp('#7a5a40', '#b8916a', '#e0c8a4'),
      ramp('#8d8a84', '#d2cdc2', '#f6f2e8'),
      ramp('#6a3b34', '#a76a5a', '#d9a896'),
    ],
    items = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU,
      d = Math.pow(r(), 0.65) * 1.05,
      big = i < 5;
    items.push({
      x: Math.cos(a) * d,
      z: Math.sin(a) * d * 0.7,
      s: big ? r.range(0.12, 0.17) : r.range(0.03, 0.085),
      k: big ? [3, 0, 1, 2, 0][i] : i % 6 === 0 ? 0 : 9,
      a: r() * TAU,
      c: r.int(0, 3),
      q: [r.range(0.8, 1.35), r.range(0.45, 0.7), r.range(0.75, 1.1)],
    });
  }
  const mesh = L => {
    const m = new Grow();
    for (const [i, t] of items.entries()) {
      if (L && i > 9) break;
      const g = new Grow();
      g.set({ gloss: t.k < 9 ? 0.4 : 0.22, tint: 0.2 });
      if (t.k === 9 || (L && t.k !== 3)) g.ball(V(0, 0.3, 0), 1, n => stone[t.c](0.42 + n.y * 0.42), { s: t.q });
      else if (t.k === 0) {
        const n = 11,
          o = g.v(V(0, 0.1, -0.85), V(0, 1, -0.4).normalize(), brown(0.45));
        let last;
        for (let j = 0; j <= n; j++) {
          const a = (j / n - 0.5) * 2.3,
            w = 1 + (j % 2 ? 0.04 : -0.06),
            up = j % 2 ? 0.06 : 0,
            v = g.v(
              V(Math.sin(a) * w, 0.05 + up, -0.85 + Math.cos(a) * w * 1.75),
              V(Math.sin(a) * 0.6, 0.8, 0.4).normalize(),
              pink(j % 2 ? 0.95 : 0.3),
            ),
            u = g.v(
              V(Math.sin(a) * w * 0.58, 0.42 + up, -0.85 + Math.cos(a) * w * 1.02),
              V(Math.sin(a) * 0.35, 1, 0.05).normalize(),
              pink(j % 2 ? 0.8 : 0.15),
            );
          if (last) {
            g.tri(o, last[1], u);
            g.quad(last[1], last[0], v, u);
          }
          last = [v, u];
        }
      } else if (t.k === 1) {
        const P = [];
        for (let j = 0; j <= 18; j++) {
          const q = j / 18,
            a = q * TAU * 2.7;
          P.push(V(Math.cos(a) * 0.52 * (1 - q), 0.42 + Math.sin(a) * 0.42 * (1 - q), q * 2 - 0.7));
        }
        g.limb(P, q => 0.52 * Math.pow(1 - q, 1.15) + 0.02, {
          sides: 6,
          cap: 0.04,
          color: (u, v) => pink(0.25 + (Math.sin(v * TAU * 2 + u * 9) * 0.5 + 0.5) * 0.6),
        });
      } else if (t.k === 2)
        g.surf(
          6,
          9,
          (u, v, o) => {
            const a = v * TAU,
              q = Math.sin(u * Math.PI) ** 0.7 * 0.62;
            o.set(Math.cos(a) * q, Math.max(0, 0.3 + Math.sin(a) * q * 0.8), (u - 0.5) * 1.9);
          },
          { closed: true, flip: true, color: (u, v, p) => brown(sat(0.3 + p.y * 0.5 + (NZ.n2(p.x * 9, p.z * 9) > 0.08 ? 0.4 : 0))) },
        );
      else {
        const c0 = lin('#d2451f'),
          c1 = lin('#ff9a5c');
        for (let j = 0; j < 5; j++) {
          const a = (j / 5) * TAU,
            d = V(Math.cos(a + 0.06 * j), 0, Math.sin(a + 0.06 * j)),
            s = V(-d.z, 0, d.x),
            at = (f, w, y) => d.clone().multiplyScalar(f).addScaledVector(s, w).setY(y),
            R = [
              [0.18, 0.27, 0.34],
              [0.7, 0.2, 0.26],
              [1.3, 0.06, 0.1],
            ].map(([f, w, y]) => [
              g.v(at(f, w, 0.02), s.clone().setY(0.35).normalize(), c0),
              g.v(at(f, 0, y), V(0, 1, 0), c1),
              g.v(at(f, -w, 0.02), s.clone().negate().setY(0.35).normalize(), c0),
            ]);
          for (let q = 0; q < 2; q++) {
            g.quad(R[q][0], R[q + 1][0], R[q + 1][1], R[q][1]);
            g.quad(R[q][1], R[q + 1][1], R[q + 1][2], R[q][2]);
          }
        }
        g.ball(V(0, 0.16, 0), 0.3, n => (n.y > 0.3 ? c1 : c0), { s: [1, 0.7, 1] });
      }
      m.stamp(g, place(t.x, -0.004, t.z, 0, t.a, 0, t.s * (L ? 0.96 : 1)));
    }
    return m;
  };
  return finish('shells', [mesh(0), mesh(1)], [22, 60], { trunk: 0, material: floraMaterial({ fade: [40, 60] }) });
}

/** A whole tree the sea has finished with: bleached, twisted, its root plate still in the air. */
export function driftwood(seed = 0) {
  const r = toRng(seed),
    k = (((seed | 0) % 4) + 4) % 4,
    L0 = [4.2, 2.8, 5.2, 3.4][k],
    id = r.range(0, 40),
    wood = ramp('#5e5048', '#aa9a89', '#e2d5c1', '#fbf4e6'),
    n = 11,
    twist = r.range(3, 5) * r.sign(),
    lift = [0.5, 0.34, 0.62, 0.4][k],
    K = L0 / 4;
  const P = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return V((t - 0.42) * L0, lift * Math.pow(1 - t, 2.2) + 0.1 + 0.13 * K * Math.max(0, Math.sin(t * 7.5 + id)), NZ.n2(t * 2.6 + id, 3) * 1.5 * K);
    }),
    at = (i, d, l, bend = 0) => {
      const b = P[i];
      return [
        b.clone().addScaledVector(d, -0.04),
        b
          .clone()
          .addScaledVector(d, l * 0.5)
          .add(V(0, bend * 0.5, 0)),
        b
          .clone()
          .addScaledVector(d, l)
          .add(V(l * 0.25, -bend, 0)),
      ].map(p => {
        p.y = Math.max(p.y, 0.03);
        return p;
      });
    };
  const col = (u, v, p, nn) => wood(0.42 + nn.y * 0.2 + NZ.n3(p.x * 1.6, p.y * 11, p.z * 11) * 0.75),
    thick = t => 0.165 * K * (1 - t * 0.62) * Math.min(1, Math.sqrt(t * 14 + 0.06)) * (1 + 0.16 * Math.sin(t * 17 + id)) + 0.018;
  const roots = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU + r.range(-0.3, 0.3),
      l = L0 * r.range(0.1, 0.23) * (Math.sin(a) < -0.2 ? 0.7 : 1),
      d = V(-r.range(0.15, 0.75), Math.sin(a), Math.cos(a)).normalize();
    return { p: at(i % 3 ? 1 : 0, d, l, r.range(-0.12, 0.16)), w: r.range(0.055, 0.1) * K };
  });
  const arms = Array.from({ length: [4, 3, 5, 3][k] }, (_, i) => {
    const a = (i % 2 ? 1 : -1) * r.range(0.25, 1.35),
      l = L0 * (i ? r.range(0.08, 0.2) : 0.36);
    return { p: at(5 + ((i * 2) % 5), V(0.8, Math.cos(a) * 0.9, Math.sin(a) * 1.1).normalize(), l, i ? 0 : 0.12), w: (i ? 0.055 : 0.095) * K };
  });
  const mesh = L => {
    const m = new Grow();
    m.set({ tint: 0.3 });
    m.limb(L ? [P[0], P[4], P[8], P[n]] : P, L ? t => 0.2 * K * (1 - t * 0.7) : thick, {
      sides: L ? 4 : 9,
      color: col,
      ridge: L ? null : (a, t) => 1 + 0.2 * Math.sin(a * TAU * 2 + t * twist + id) + 0.09 * Math.sin(a * TAU * 5 - t * twist * 2),
      cap: 0.04,
    });
    for (const [i, a] of [...arms, ...roots].entries()) {
      if (L && i % 2) continue;
      m.limb(L ? [a.p[0], a.p[2]] : curve(a.p, 3), t => (a.w * Math.pow(1 - t, 0.75) + 0.011) * (L ? 1.5 : 1), {
        sides: L ? 3 : 5,
        color: col,
        cap: 0.03,
      });
    }
    return m;
  };
  const lods = [mesh(0), mesh(1)];
  skylight(lods, (c, sky, p) => ground(c, sky, [0.42, 0.39, 0.48], p.y, 0.22), { solid: 3, res: 34 });
  return finish('driftwood', lods, [55, 200], { trunk: 0.3 });
}
