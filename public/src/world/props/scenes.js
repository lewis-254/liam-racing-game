// Whole places, put together from the props in this folder along a stretch of track. Call them from a world's build(ctx), after the road and the terrain:
//   await cityStreet(ctx, { from: 9.2, to: 17 });
// from and to are control-point positions, like zones in the track. Everything is seeded; each function returns the pieces it made, so that more can be added to them.
import * as THREE from 'three';
import { Track } from '../../track/track.js';
import { rng, lerp, clamp, mod, TAU } from '../../core/math.js';
import { quality } from '../../core/quality.js';
import { Batch, KANGA_IDS, prop, aspectOf } from './signs.js';
import * as B from './structures.js';
import * as V from './vehicles.js';
import { Crowd, vendor, baoPlayers, kidOnWall, fisherman, marshal } from './people.js';
const v3 = () => new THREE.Vector3(),
  TINTS = ['#ffffff', '#ffeedd', '#e6eeff', '#ffe4dc', '#eef7e4', '#fff6d8', '#e9e2f2'];

/** Measuring along the road. edge(s, side, past): a point past metres beyond the wall. stand(s, side, w, past): where something w metres wide stands with its front along the road, facing it. free(x, z, m): is there m metres clear to every bit of road? */
export function roadside(ctx) {
  const T = ctx.track,
    f = Track.frame(),
    near = T.field([]),
    A = v3(),
    C = v3(),
    M = v3(),
    land = (x, z, y) => (ctx.world.terrain ? ctx.world.terrain.heightAt(x, z) : y);
  const edge = (s, side, past, out = v3()) => {
    T.at(s, f);
    const l = Math.hypot(f.r.x, f.r.z) || 1,
      D = (side * ((side > 0 ? f.wr : f.wl) + past)) / l;
    return out.set(f.p.x + f.r.x * D, f.p.y, f.p.z + f.r.z * D);
  };
  const free = (x, z, m) => {
    const q = near(x, z);
    return q.dist - (q.side > 0 ? T.wr[q.i] : T.wl[q.i]) > m;
  };
  const stand = (s, side, w, past, ds = w) => {
    edge(s - ds / 2, side, past, A);
    edge(s + ds / 2, side, past, C);
    edge(s, side, past, M);
    const tx = C.x - A.x,
      tz = C.z - A.z,
      l = Math.hypot(tx, tz) || 1,
      ox = (-tz / l) * side,
      oz = (tx / l) * side,
      mx = (A.x + C.x) / 2,
      mz = (A.z + C.z) / 2,
      k = Math.max(0, (M.x - mx) * ox + (M.z - mz) * oz);
    return { x: mx + ox * k, y: M.y, z: mz + oz * k, ry: Math.atan2(-ox, -oz), ox, oz, k: l / ds, at: s };
  };
  /** Fill a side with things end to end: next() gives a prop (its dims.w is used), put(prop, at) places it. */
  const row = (from, to, side, { past = 3, gap = 0.3, clear = 1.5, next, put }) => {
    let s = T.sAt(from);
    const end = s + mod(T.sAt(to) - s, T.length);
    while (s < end) {
      const p = next(s),
        w = p.dims.w + gap,
        ds = w / stand(s + w / 2, side, w, past).k;
      if (s + ds > end + 2) break;
      const at = stand(s + ds / 2, side, w, past, ds),
        d = p.dims.d;
      let ok = true;
      for (const u of [-0.5, 0, 0.5])
        for (const q of [0, 0.5, 1]) {
          const x = at.x + at.ox * d * q - at.oz * w * u,
            z = at.z + at.oz * d * q + at.ox * w * u;
          if (!free(x, z, Math.min(past, clear) - 0.6)) ok = false;
        }
      if (ok) put(p, at);
      s += ds;
    }
  };
  const span = (from, to) => {
    const a = T.sAt(from);
    return [a, a + mod(T.sAt(to) - a, T.length)];
  };
  /** Places for people along the road, rows deep, looking at it. */
  const people = (from, to, side, { rows = 2, gap = 0.78, past = 0.7, fill = 0.85, seed = 1, y = 0, kind, action } = {}) => {
    const r = rng(seed * 977 + 5),
      out = [],
      [a, b] = span(from, to);
    for (let j = 0; j < rows; j++)
      for (let s = a + gap * (0.3 + 0.5 * (j % 2)); s < b; s += gap) {
        if (r() > fill * (1 - 0.08 * j)) continue;
        const at = stand(s + r.range(-0.2, 0.2), side, 0.8, past + j * 0.82 + r.range(-0.2, 0.2));
        out.push({
          x: at.x,
          y: at.y + y,
          z: at.z,
          ry: at.ry + r.range(-0.4, 0.4),
          kind: kind ?? (j === 0 && r.chance(0.3) ? 'child' : undefined),
          action,
        });
      }
    return out;
  };
  /** Straight across the road at s: middle, yaw (local X runs across) and the distance between the walls. */
  const across = s => {
    T.at(s, f);
    const l = Math.hypot(f.r.x, f.r.z) || 1,
      k = (f.wr - f.wl) / 2 / l;
    return { x: f.p.x + f.r.x * k, y: f.p.y, z: f.p.z + f.r.z * k, ry: Math.atan2(-f.t.x, -f.t.z), w: f.wl + f.wr };
  };
  const path = (from, to, side, past, step = 6, dy = 0) => {
    const [a, b] = span(from, to),
      n = Math.max(1, Math.round((b - a) / step));
    return Array.from({ length: n + 1 }, (_, i) => {
      const p = edge(lerp(a, b, i / n), side, past);
      return [p.x, p.y + dy, p.z];
    });
  };
  return { edge, stand, row, free, span, people, across, path, land, near, T };
}
/** Painted boards along the wall, on the road side: the driver's nearest and longest canvas. names: atlas prints about 3.5 times as wide as high (shop: signs), or colours. h: height of the wall. */
export async function hoardings(
  ctx,
  { from, to, sides = [1, -1], names = null, h = 0.92, y = 0, len = 3.3, fill = 0.8, seed = 1, glow = -0.55, past = -0.03 } = {},
) {
  const R = roadside(ctx),
    r = rng(seed * 83 + 2),
    [s0, s1] = R.span(from, to),
    list = names || [
      'shop:kasi-fm',
      'shop:mama-pima',
      'shop:kahawa-tamu',
      'shop:gereji-nuru',
      'shop:tukutane',
      'shop:choma',
      'shop:fundi-simu',
      'shop:duka-usiku',
      'shop:miwa',
      'shop:barafu',
    ],
    A = v3(),
    C = v3(),
    out = new Batch({ name: 'hoardings', cast: false }),
    cols = ['#12b5ae', '#f0b428', '#e0301f', '#fff6e0', '#2f5fb8', '#e8607a'],
    tf = Track.frame(),
    tilt = (s, side) => {
      R.T.at(s, tf);
      return side * (side > 0 ? tf.wr : tf.wl) * tf.r.y;
    }; // banked bends lift one wall and lower the other
  for (let c0 = s0; c0 < s1; c0 += 60)
    out.add(
      prop([
        [
          k => {
            for (const side of sides) {
              let last = -1;
              for (let s = c0; s < Math.min(s1, c0 + 60) - len * 0.5;) {
                const pic = r.chance(fill),
                  nm = pic ? r.pick(list) : null,
                  L = pic ? Math.min(len * 1.4, (h - 0.06) * aspectOf(nm)) : len * 0.6;
                R.edge(s, side, past, A);
                R.edge(s + L, side, past, C);
                A.y += tilt(s, side);
                C.y += tilt(s + L, side);
                const p = side > 0 ? [C, A] : [A, C],
                  y0 = y + 0.03,
                  y1 = y + h - 0.03,
                  q = [
                    [p[0].x, p[0].y + y0, p[0].z],
                    [p[1].x, p[1].y + y0, p[1].z],
                    [p[1].x, p[1].y + y1, p[1].z],
                    [p[0].x, p[0].y + y1, p[0].z],
                  ];
                if (pic) k.panel(nm, ...q, { glow, gloss: -0.3 });
                else {
                  let i = r.int(0, 5);
                  if (i === last) i = (i + 1) % 6;
                  last = i;
                  k.paint(cols[i], { glow: glow * 0.8, gloss: -0.3 }).quad(...q);
                }
                s += L + 0.02;
              }
            }
          },
          420,
        ],
      ]),
    );
  return live(ctx, out);
}
/** Adds a Batch (or anything with group, update(cameras) and dispose) to the world. */
export function live(ctx, b) {
  ctx.add(b.group);
  ctx.update((dt, t, info) => b.update(info.cameras));
  ctx.onDispose(() => b.dispose?.());
  return b;
}
/** Adds a crowd; it cheers harder when the player comes by. */
export function crowdOf(ctx, items, o = {}) {
  const c = new Crowd({ items, ...o });
  ctx.add(c.group);
  ctx.update((dt, t, info) => c.update(dt, info.cameras));
  ctx.onDispose(() => c.dispose());
  c.excitement(o.mood ?? 0.3);
  return c;
}
const picker = (r, list, keep = 3) => {
  const last = [];
  return () => {
    let p;
    do p = r.pick(list);
    while (last.includes(p) && list.length > keep);
    last.push(p);
    if (last.length > keep) last.shift();
    return p;
  };
};

// ---------------------------------------------------------------- Jiji
/** The market street: shops and flats on both sides, lamps, wires, stalls, neon, people, cloth over the road. */
export async function cityStreet(
  ctx,
  { from, to, seed = 1, past = 4.2, lamps = 34, lines = 46, parties = 6, footbridges = [0.42], stages = [0.2, 0.7] } = {},
) {
  const R = roadside(ctx),
    r = rng(seed * 313 + 1),
    b = new Batch({ name: 'city street' }),
    small = new Batch({ name: 'city street things', reach: 0.9 }),
    [s0, s1] = R.span(from, to),
    L = s1 - s0;
  B.STREET.value = 1;
  ctx.onDispose(() => {
    B.STREET.value = 0;
  });
  const mids = Array.from({ length: quality.tier === 'low' ? 9 : 16 }, (_, i) =>
    B.midrise({ seed: seed * 40 + i, storeys: 3 + ((i * 5 + seed) % 6) }),
  );
  await ctx.step(0.2);
  const arc = [B.arcade({ seed, bays: 5 }), B.arcade({ seed: seed + 1, bays: 4 })],
    pick = picker(r, mids, 5);
  let n = 0;
  for (const side of [1, -1])
    R.row(from, to, side, {
      past,
      next: () => (++n % 7 === 3 ? r.pick(arc) : pick()),
      put: (p, at) => b.add(p, { x: at.x, y: at.y - 0.06, z: at.z, ry: at.ry, color: r.pick(TINTS) }),
    });
  await ctx.step(0.4);
  // a taller row behind, seen between and above
  const tall = Array.from({ length: 5 }, (_, i) => B.midrise({ seed: seed * 90 + i, storeys: 7 + (i % 3), w: 13, balcony: 'long' })),
    pt = picker(r, tall, 2);
  for (const side of [1, -1])
    R.row(from, to, side, {
      past: past + 19,
      gap: 5,
      clear: 6,
      next: pt,
      put: (p, at) => {
        if (r.chance(0.75)) b.add(p, { x: at.x, y: at.y - 0.2, z: at.z, ry: at.ry, color: r.pick(TINTS), min: 1 });
      },
    });
  await ctx.step(0.5);
  // lamps, alternately on both sides
  const Ls = [];
  for (let s = s0 + 8, i = 0; s < s1; s += lamps / 2, i++) {
    const side = i % 2 ? 1 : -1,
      a = R.stand(s, side, 1, 0.75);
    Ls.push({ x: a.x, y: a.y, z: a.z, ry: a.ry });
  }
  const lampsOut = live(ctx, new B.StreetLamps({ items: Ls, style: 'street' }));
  // power poles and their wires on one side
  const pole = [B.utilityPole({ seed: 1 }), B.utilityPole({ seed: 2 })],
    W = [];
  let was = null;
  for (let s = s0 + 20, i = 0; s < s1 - 10; s += 30, i++) {
    const a = R.stand(s, 1, 1, past - 0.5),
      it = small.add(pole[i % 2], { x: a.x, y: a.y, z: a.z, ry: a.ry + Math.PI / 2 }),
      c = Math.cos(it.ry),
      q = Math.sin(it.ry),
      pts = pole[0].arms.map(([x, y, z]) => [it.x + x * c + z * q, it.y + y, it.z - x * q + z * c]);
    if (was) pts.forEach((p, j) => W.push([was[j], p]));
    was = pts;
    if (i % 3 === 1) {
      const o = R.stand(s, -1, 1, past + 0.6);
      W.push([[pts[3][0], pts[3][1] - 0.4, pts[3][2]], [o.x, o.y + 7.4, o.z], 1.1]);
    }
  }
  for (let i = 0; i < W.length; i += 30) {
    const part = W.slice(i, i + 30);
    b.add(
      prop([
        [k => B.cables(k, part, { seg: 6 }), 90],
        [k => B.cables(k, part, { seg: 3, r: 0.03 }), 330],
      ]),
    );
  }
  // over the road: lanterns, kangas, bunting
  const over = [0, 1, 2].map(i => B.lanternLine({ span: 27, n: 11, seed: seed + i })),
    kl = [0, 1].map(i => B.kangaLine({ span: 27, n: 6, seed: seed + i, size: 2.3, lamps: true })),
    bl = B.buntingLine({ span: 27 });
  for (let s = s0 + 26, i = 0; s < s1 - 10; s += lines * r.range(0.8, 1.2), i++) {
    const a = R.across(s);
    small.add(i % 3 === 0 ? kl[i % 2] : i % 3 === 1 ? over[i % 3] : i % 2 ? bl : over[(i + 1) % 3], {
      x: a.x,
      y: a.y + 8.6 + (i % 2) * 0.8,
      z: a.z,
      ry: a.ry,
    });
  }
  // along the pavement
  const crowd = [],
    fb = B.footbridge({ span: 27, seed }),
    bs = B.busStage({ seed }),
    spotsAt = (p, it) => {
      const c = Math.cos(it.ry),
        q = Math.sin(it.ry);
      for (const o of p.spots || (p.spot ? [p.spot] : []))
        crowd.push({
          x: it.x + o.x * c + o.z * q,
          y: it.y + o.y,
          z: it.z - o.x * q + o.z * c,
          ry: it.ry + (o.ry || 0),
          kind: o.kind,
          action: o.action,
        });
    };
  for (const f of footbridges) {
    const a = R.across(s0 + L * f);
    if (Math.abs(a.w - 22) < 3) spotsAt(fb, small.add(fb, a));
  }
  const taken = [];
  for (const [i, f] of stages.entries()) {
    const side = i % 2 ? -1 : 1,
      s = s0 + L * f,
      a = R.stand(s, side, 10, 2.2);
    taken.push([s, side, 9]);
    spotsAt(bs, small.add(bs, { ...a, y: a.y - 0.02 }));
    const mt = V.matatu(V.MATATU_IDS[(i + seed) % V.MATATU_IDS.length]);
    const m = R.stand(s + 13, side, 7, 1.5);
    small.add(mt, { x: m.x + m.ox * 0.4, y: m.y, z: m.z + m.oz * 0.4, ry: m.ry + (Math.PI / 2) * side });
    taken.push([s + 13, side, 6]);
  }
  const things = [
    B.kiosk({ seed }),
    B.kiosk({ seed: seed + 1 }),
    B.kiosk({ seed: seed + 3 }),
    B.stall({ seed }),
    B.stall({ seed: seed + 1 }),
    B.stall({ seed: seed + 4 }),
    V.tukTuk({ seed }),
    V.handcart({ seed }),
    V.boda('solo', { seed: 3 }),
  ];
  for (let s = s0 + 12; s < s1; s += r.range(11, 24)) {
    const side = r.sign();
    if (taken.some(([q, d, w]) => d === side && Math.abs(q - s) < w + 3)) continue;
    const i = r.int(0, things.length - 1),
      p = things[i],
      a = R.stand(s, side, 3, i < 6 ? 2.7 : 1.9);
    taken.push([s, side, 2.4]);
    const it = small.add(p, { x: a.x, y: a.y - 0.03, z: a.z, ry: a.ry + (i < 6 ? 0 : (Math.PI / 2) * r.sign()) });
    if (p.spot) spotsAt(p, it);
  }
  // people: thick at a few places, thin everywhere else
  const cp = to > from ? to - from : to - from + ctx.track.def.points.length;
  for (let i = 0; i < parties; i++) {
    const at = mod(from + (cp * (i + 0.5)) / parties, ctx.track.def.points.length);
    crowd.push(...R.people(at, mod(at + 0.34, ctx.track.def.points.length), i % 2 ? 1 : -1, { rows: 3, seed: seed + i, past: 0.55 }));
  }
  for (const side of [1, -1])
    for (let s = s0 + 5; s < s1; s += r.range(5, 13)) {
      const a = R.stand(s, side, 1, r.range(1, past - 0.6));
      crowd.push({
        x: a.x,
        y: a.y,
        z: a.z,
        ry: a.ry + (r.chance(0.5) ? Math.PI / 2 : -Math.PI / 2),
        action: r.chance(0.7) ? 'walk' : 'idle',
        range: r.range(6, 18),
      });
    }
  await hoardings(ctx, { from, to, seed });
  live(ctx, b);
  live(ctx, small);
  const people = crowdOf(ctx, crowd, { seed, reach: 240, name: 'street crowd' });
  await ctx.step(0.7);
  return { buildings: b, things: small, lamps: lampsOut, people };
}
/** The raised road: piers, deck edge, lamps, sign bridges, hoardings. */
export async function expressway(
  ctx,
  { from, to, seed = 1, lamps = 44, pier = 38, ground = 3.2, gantries = [0.12, 0.5, 0.84], boards = [0.06, 0.3, 0.62, 0.9] } = {},
) {
  const R = roadside(ctx),
    low = ctx.track.field(),
    r = rng(seed * 71 + 9),
    b = new Batch({ name: 'expressway' }),
    [s0, s1] = R.span(from, to),
    L = s1 - s0,
    kinds = new Map();
  for (let s = s0 + pier / 2, i = 0; s < s1; s += pier, i++) {
    const a = R.across(s),
      h = Math.round((a.y - ground - 1.5) * 2) / 2;
    if (h < 3.5) continue;
    let q = s;
    for (const o of [0, 8, -8, 14, -14, 19, -19]) {
      const c = R.across(s + o),
        g = low(c.x, c.z);
      q = s + o;
      if (g.dist - (g.side > 0 ? ctx.track.wr[g.i] : ctx.track.wl[g.i]) > 4) {
        Object.assign(a, c);
        break;
      }
      q = null;
    }
    if (q === null) continue;
    const key = h + '|' + (i % 4);
    if (!kinds.has(key)) kinds.set(key, B.expresswayPier({ h: h + 0.4, w: 20, seed: i }));
    b.add(kinds.get(key), { x: a.x, y: ground - 0.4, z: a.z, ry: a.ry });
  }
  await ctx.step(0.2);
  // the deck's underside and edge beam, in pieces so that they can be culled
  const cps = mod(to - from, ctx.track.def.points.length) || ctx.track.def.points.length,
    n = Math.max(1, Math.round(L / 110)),
    draw = i => k => {
      const a = from + (cps * i) / n,
        c = from + (cps * (i + 1)) / n,
        N = ctx.track.def.points.length;
      for (const side of [1, -1]) B.run(k, 'deck', R.path(mod(a, N), mod(c, N), side, 0.28, 7), { left: side < 0 });
      const p = R.path(mod(a, N), mod(c, N), 1, 0.2, 7, -1.05),
        q = R.path(mod(a, N), mod(c, N), -1, 0.2, 7, -1.05),
        pos = [];
      for (let j = 0; j < p.length - 1; j++) pos.push(...q[j], ...p[j + 1], ...p[j], ...q[j], ...q[j + 1], ...p[j + 1]);
      k.paint('#8d877f', { gloss: -0.5 }).raw(pos, { crease: 30 });
    };
  for (let i = 0; i < n; i++) b.add(prop([[draw(i), 1e9]]));
  const Ls = [];
  for (let s = s0 + 10, i = 0; s < s1; s += lamps / 2, i++) {
    const a = R.stand(s, i % 2 ? 1 : -1, 1, 0.32);
    Ls.push({ x: a.x, y: a.y + 0.5, z: a.z, ry: a.ry });
  }
  const lampsOut = live(ctx, new B.StreetLamps({ items: Ls, style: 'street', color: '#ffc27a', ground: (x, z, y) => y - 0.45 }));
  const G = [B.gantry({ signs: ['kati', 'ziwa'] }), B.gantry({ signs: ['rally', 'bahari'] })];
  gantries.forEach((f, i) => {
    const a = R.across(s0 + L * f);
    b.add(G[i % 2], { ...a, y: a.y - 0.1 });
  });
  const names = ['rally', 'eclipse', 'kasi', 'ukwaju', 'jiji', 'chai'];
  boards.forEach((f, i) => {
    const side = i % 2 ? 1 : -1,
      s = s0 + L * f,
      a = R.stand(s, side, 4, 9 + r() * 5),
      h = a.y - ground;
    if (!R.free(a.x, a.z, 5)) return;
    b.add(B.billboard({ name: names[i % 6], back: names[(i + 2) % 6], w: 16, clear: h + 3.5 }), {
      x: a.x,
      y: ground,
      z: a.z,
      ry: a.ry + side * 1.05,
    });
  });
  live(ctx, b);
  await ctx.step(0.5);
  return { parts: b, lamps: lampsOut };
}
/** The rest of the city: towers near the road, a sea of lit blocks behind, a glow on the ground between them. */
export async function skyline(ctx, { seed = 1, towers = 46, near = 16, far = 240, spread = 560, block = 104, ground = 3.2, low = null } = {}) {
  const R = roadside(ctx),
    r = rng(seed * 577 + 3),
    T = ctx.track,
    b = new Batch({ name: 'skyline' }),
    props = B.towers({ seed }),
    placed = [],
    ok = (x, z, w, m) => R.free(x, z, w + m) && !placed.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < (p[2] + w + 3) ** 2);
  await ctx.step(0.2);
  for (let i = 0, tries = 0; i < towers && tries < towers * 14; tries++) {
    const s = r() * T.length,
      side = r.sign(),
      p = props[(i + tries) % props.length],
      W = Math.max(p.dims.w, p.dims.d) / 2,
      a = R.stand(s, side, 10, near + (far - near) * Math.pow(r(), 1.7));
    const cx = a.x + (a.ox * p.dims.d) / 2,
      cz = a.z + (a.oz * p.dims.d) / 2;
    if (!ok(cx, cz, W * 0.95, 4)) continue;
    placed.push([cx, cz, W]);
    b.add(p, { x: a.x, y: ground, z: a.z, ry: a.ry, color: r.pick(TINTS), sy: r.range(0.86, 1.16), sx: 1, sz: 1 });
    i++;
  }
  await ctx.step(0.35);
  const box = T.box,
    x0 = box.min.x - spread,
    x1 = box.max.x + spread,
    z0 = box.min.z - spread,
    z1 = box.max.z + spread,
    full = Array.from({ length: 6 }, (_, i) => B.cityBlock({ seed: seed * 7 + i })),
    half = Array.from({ length: 4 }, (_, i) => B.cityBlock({ seed: seed * 9 + i, w: 38, d: 30 })),
    hit = (x, z, w, d) => {
      for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) if (!R.free(x + (u * w) / 2, z + (v * d) / 2, 5)) return true;
      return placed.some(p => Math.abs(p[0] - x) < w / 2 + p[2] && Math.abs(p[1] - z) < d / 2 + p[2]);
    };
  let n = 0;
  for (let x = x0; x < x1; x += block)
    for (let z = z0; z < z1; z += 78) {
      const X = x + r.range(-6, 6),
        Z = z + r.range(-4, 4),
        y = low ? low(X, Z) : ground;
      if (y === null || y === undefined) continue;
      if (!hit(X, Z, 92, 66)) {
        b.add(full[n++ % full.length], { x: X, y, z: Z, ry: r.chance(0.5) ? 0 : Math.PI, color: r.pick(TINTS) });
        continue;
      }
      for (const u of [-1, 1])
        for (const v of [-1, 1]) {
          const px = X + u * 25,
            pz = Z + v * 18;
          if (!hit(px, pz, 44, 34)) b.add(half[n++ % half.length], { x: px, y, z: pz, ry: r.chance(0.5) ? 0 : Math.PI, color: r.pick(TINTS) });
        }
    }
  live(ctx, b);
  await ctx.step(0.6);
  return { towers: b };
}
void KANGA_IDS;
void clamp;
void TAU;
void vendor;
void baoPlayers;
void kidOnWall;
void fisherman;
void marshal;
