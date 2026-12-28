// Broad-leaved trees and shrubs: a branch skeleton grown back from its twig tips, dressed with thin torn layers of foliage.
import { Grow, V, toRng, NZ, lin, mix, mul, ramp, curve, skylight, finish, aim, lerp, sat, smooth, clamp, TAU } from './flora_core.js';
import * as THREE from 'three';

// ---- skeleton ---------------------------------------------------------------------------------------------------------
/** k-means over the ground plane (and height, weighted by up). */
function split(set, k, r, up = 0, at = p => p) {
  if (set.length <= k) return set.map(s => [s]);
  const d = (p, q) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 + up * (p.y - q.y) ** 2,
    c = [V().copy(at(set[r.int(0, set.length - 1)]))];
  while (c.length < k) {
    let b = -1,
      bi = 0;
    set.forEach((p, i) => {
      const m = Math.min(...c.map(q => d(at(p), q)));
      if (m > b) {
        b = m;
        bi = i;
      }
    });
    c.push(V().copy(at(set[bi])));
  }
  let g;
  for (let it = 0; it < 7; it++) {
    g = c.map(() => []);
    for (const p of set) {
      let b = 1e9,
        bi = 0;
      c.forEach((q, i) => {
        const m = d(at(p), q);
        if (m < b) {
          b = m;
          bi = i;
        }
      });
      g[bi].push(p);
    }
    g.forEach((s, i) => {
      if (s.length) {
        c[i].set(0, 0, 0);
        s.forEach(p => c[i].add(at(p)));
        c[i].multiplyScalar(1 / s.length);
      }
    });
  }
  return g.filter(s => s.length);
}
const mid = set => {
  const c = V();
  set.forEach(p => c.add(p));
  return c.multiplyScalar(1 / set.length);
};
/** Limbs from a fork to a set of twig tips. Every tip has its own ideal path; neighbours share one limb until they must part, and thickness adds up toward the root.
 *  spread < 1 reaches out first, > 1 climbs first; rise the same for height. seat(centre) may give each main limb its own start. */
export function skeleton(
  root,
  tips,
  r,
  {
    levels = [0, 0.34, 0.68, 1],
    ways = [5, 2],
    rise = 1.5,
    spread = 1.3,
    twig = 0.04,
    power = 0.52,
    crook = 0.16,
    segs = [5, 3, 2],
    wave = 0.55,
    seat,
  } = {},
) {
  const limbs = [],
    id = r.range(0, 99),
    thick = n => twig * Math.pow(n, power),
    from0 = new Map();
  const mean = (set, t) => {
    const a = Math.pow(t, spread),
      b = 1 - Math.pow(1 - t, rise),
      o = V();
    for (const p of set) {
      const q = from0.get(p) || root;
      o.x += lerp(q.x, p.x, a);
      o.y += lerp(q.y, p.y, b);
      o.z += lerp(q.z, p.z, a);
    }
    return o.multiplyScalar(1 / set.length);
  };
  const grow = (set, lvl, from) => {
    const t0 = levels[lvl],
      t1 = levels[lvl + 1],
      n = segs[lvl],
      pts = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        t = lerp(t0, t1, f),
        p = mean(from, t).lerp(mean(set, t), smooth(0, 1, f)),
        k = crook * Math.sin(t * Math.PI);
      p.x += NZ.n2(p.x * wave + id, p.y * wave * 1.5) * k * 2;
      p.z += NZ.n2(p.z * wave - id, p.y * wave * 1.5 + 7) * k * 2;
      p.y += NZ.n2(p.x * wave * 1.3, p.z * wave * 1.3 + id) * k;
      pts.push(p);
    }
    limbs.push({ pts, r0: thick(set.length) * (lvl ? 1.12 : 1.05), r1: thick(set.length) * 0.86, lvl, set });
    if (lvl + 2 >= levels.length) return;
    for (const g of split(set, lvl + 1 === levels.length - 2 ? 99 : ways[lvl + 1] || 2, r)) grow(g, lvl + 1, set);
  };
  for (const g of split(tips, ways[0], r)) {
    if (seat) {
      const s = seat(mid(g));
      g.forEach(p => from0.set(p, s));
    }
    grow(g, 0, g);
  }
  return limbs;
}

// ---- foliage ----------------------------------------------------------------------------------------------------------
/** A tuft of leaves: a dark heart under overlapping sprays, lit as one soft mass. up is where the tuft faces; sun(d) picks how light a spray is. */
export function clump(
  m,
  {
    c,
    r,
    up = V(0, 1, 0),
    flat = 0.72,
    n = 20,
    heart = 0.6,
    low = -0.5,
    len = [0.55, 0.85],
    w = [0.34, 0.5],
    lie = 0.8,
    rough = 0.35,
    wide = 0.5,
    tone,
    core = tone,
    flex = 0.03,
    j,
    out = null,
    sit = 0.72,
    fall = 0,
  },
) {
  const Q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up),
    put = (d, k) =>
      V(d.x, d.y * flat, d.z)
        .multiplyScalar(r * k)
        .applyQuaternion(Q)
        .add(c),
    a0 = j() * TAU,
    thin = lerp(flat, 1, 0.35);
  if (heart) {
    const b = m.n,
      H = [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1), V(-1, 0, 0), V(0, 0, -1), V(0, -1, 0)];
    for (const h of H) {
      const q = h.clone().applyAxisAngle(V(0, 1, 0), a0);
      m.v(put(q, heart * (h.y ? 0.95 : 1.12)), q.clone().applyQuaternion(Q), core(0.1 + 0.16 * q.y, 0), flex);
    }
    for (let i = 0; i < 4; i++) {
      const x = b + 1 + i,
        y = b + 1 + ((i + 1) % 4);
      m.tri(b, y, x);
      m.tri(b + 5, x, y);
    }
  }
  for (let i = 0; i < n; i++) {
    const y = lerp(0.97, low, (i + 0.5) / n),
      q = Math.sqrt(1 - y * y),
      a = a0 + i * 2.39996 + j.range(-0.3, 0.3),
      d = V(Math.cos(a) * q, y, Math.sin(a) * q),
      L = r * j.range(...len),
      jt = V(j.range(-1, 1), j.range(-1, 1) * thin, j.range(-1, 1));
    const e = V(d.x * y, (y * y - 1) * flat, d.z * y);
    if (e.lengthSq() < 0.02) e.set(Math.cos(a * 3), 0, Math.sin(a * 3)); // over the shoulder and down the side of the tuft
    e.normalize()
      .multiplyScalar(lie)
      .add(V(d.x, d.y * thin, d.z).multiplyScalar(1 - lie * 0.55))
      .addScaledVector(jt, rough * 0.8)
      .normalize()
      .applyQuaternion(Q);
    if (fall) {
      e.y -= fall;
      e.normalize();
    }
    jt.applyQuaternion(Q);
    const dw = d.clone().applyQuaternion(Q),
      s = V()
        .crossVectors(dw, e)
        .normalize()
        .addScaledVector(jt, rough * 0.35)
        .normalize(),
      N = dw.multiplyScalar(0.8).addScaledVector(jt, rough * 0.55);
    if (out) N.addScaledVector(out, 0.5);
    N.normalize();
    const k = 0.5 + 0.28 * y + j.range(-0.13, 0.13);
    m.leafy(put(d, sit).addScaledVector(e, -L * 0.42), e, s, L, r * j.range(...w), tone(k - 0.2, i), tone(k + 0.12, i), N, flex, 0, wide);
  }
}
/** One petal on the ground, one corner curled up to catch the light. */
export const fallen = (m, x, z, s, c, jr) => {
  const b = jr() * TAU,
    y = 0.012 + jr() * 0.012,
    v = [0, 1.9, 3.9].map((e, i) =>
      m.v(
        V(x + Math.cos(b + e) * s, y + (i ? 0 : s * 0.55), z + Math.sin(b + e) * s),
        V(-Math.cos(b) * 0.3, 1, -Math.sin(b) * 0.3).normalize(),
        i ? mul(c, 0.82) : c,
      ),
    );
  m.tri(v[0], v[2], v[1]);
};
/** Far-off foliage. Each tuft becomes one ragged three-cornered tent, so the crown keeps its own lumps and gaps; fall turns the tents into hanging wisps. */
function tent(m, p, { flat = 0.72, fall = 0 }, tone, j, i, size = 1) {
  const up = (p.up || V(0, 1, 0)).clone().normalize(),
    Q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up),
    a0 = j() * TAU,
    r = p.r * size;
  if (fall) {
    for (let q = 0; q < 3; q++) {
      const a = a0 + (q / 3) * TAU + j.range(-0.4, 0.4),
        d = V(Math.cos(a) * 0.7, -0.3 - fall * j.range(0.3, 1.2), Math.sin(a) * 0.7).normalize(),
        n = V(Math.cos(a) * 0.6, 0.7, Math.sin(a) * 0.6).normalize(),
        s = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(r * 0.24),
        o = p.c.clone().add(V(0, r * 0.45, 0));
      m.tri(
        m.v(o.clone().add(s), n, tone(0.5, i), 0.05),
        m.v(o.clone().addScaledVector(d, r * j.range(1.7, 2.5)), n, tone(0.4, i), 0.1),
        m.v(o.clone().sub(s), n, tone(0.55, i), 0.05),
      );
    }
    return;
  }
  const top = m.v(p.c.clone().addScaledVector(up, r * flat * 0.85), up, tone(0.74, i), 0.03),
    R = [0, 1, 2].map(q => {
      const a = a0 + (q / 3) * TAU + j.range(-0.4, 0.4),
        w = V(Math.cos(a), 0, Math.sin(a)),
        n = V(w.x * 0.75, 0.65, w.z * 0.75)
          .normalize()
          .applyQuaternion(Q);
      return m.v(
        w
          .multiplyScalar(r * j.range(0.95, 1.4))
          .setY(-r * flat * j.range(0.15, 0.95))
          .applyQuaternion(Q)
          .add(p.c),
        n,
        tone(0.44 + j.range(-0.12, 0.12), i),
        0.03,
      );
    });
  for (let q = 0; q < 3; q++) m.tri(top, R[(q + 1) % 3], R[q]);
}
/** Fewer, bigger tufts for the far level. */
function merge(pads, k, r) {
  return split(pads, k, r, 1, p => p.c).map(g => {
    const c = mid(g.map(p => p.c));
    let R = 0,
      hi = -1e9,
      lo = 1e9;
    g.forEach(p => {
      R = Math.max(R, Math.hypot(p.c.x - c.x, p.c.z - c.z) + p.r * 0.82);
      hi = Math.max(hi, p.c.y);
      lo = Math.min(lo, p.c.y);
    });
    return {
      c,
      r: g.length > 1 ? R * 0.92 : g[0].r,
      q: 0.4,
      id: g[0].id,
      thick: hi - lo,
      up: mid(g.map(p => p.up || V(0, 1, 0))).normalize(),
      leaf: g[0].leaf,
    };
  });
}

/** A twig seen from far off: one flat triangle, broad side to whoever stands on the ground. */
const sliver = (m, a, b, w, c, turn = 0) => {
  const d = V().copy(b).sub(a).normalize(),
    s = Math.abs(d.y) > 0.85 ? V(Math.cos(turn), 0, Math.sin(turn)) : V(-d.x * d.y, 1 - d.y * d.y, -d.z * d.y).normalize(),
    n = V().crossVectors(d, s).normalize();
  m.tri(m.v(V().copy(a).addScaledVector(s, -w), n, c), m.v(V().copy(a).addScaledVector(s, w), n, c), m.v(b, n, c));
};

// ---- the tree ---------------------------------------------------------------------------------------------------------
const wash = (c, sky, dark, gain = 1.15, gamma = 1.1) => {
  const k = Math.pow(sat(sky * gain), gamma);
  return [c[0] * lerp(dark[0], 1, k), c[1] * lerp(dark[1], 1, k), c[2] * lerp(dark[2], 1, k)];
};
/** Trunk + limbs + pads at three detail levels, then baked light. All the trees below are recipes for this. */
function tree(name, o) {
  const {
      r,
      H,
      trunk,
      rBase,
      rTop,
      limbs = [],
      tufts = [],
      bark,
      leaf,
      warm,
      warmK = 0.34,
      foliage = {},
      extra,
      sway = 0.16,
      flare = 0.6,
      sides = 8,
      ridge = [3, 0.13],
      limbFlare = 1.5,
      far = 27,
      dark = [0.3, 0.36, 0.34],
      barkDark = [0.42, 0.36, 0.4],
      barkFx = {},
      leafFx = {},
      to = [75, 210, 1400],
      base = 1.3,
      thinFar = 0.9,
      more = {},
    } = o,
    n = trunk.length - 1;
  const mesh = L => {
    const m = new Grow((x, y) => sway * Math.pow(sat(y / H), 2.2)),
      jr = toRng(977 + L),
      bk = (u, v, p, nn) => bark(0.42 + 0.34 * NZ.n3(p.x * 2.4, p.y * 1.1, p.z * 2.4) + 0.16 * nn.y, p, nn, u);
    m.set(barkFx);
    m.limb(
      L === 2 ? [trunk[0], trunk[n]] : L ? trunk.filter((_, i) => i % 2 === 0 || i === n) : trunk,
      t => lerp(rBase, rTop, Math.pow(t, 0.9)) * (1 + flare * Math.exp(-t * 8)),
      {
        sides: [sides, 5, 3][L],
        color: bk,
        cap: L ? -1 : 0.12,
        ridge: L ? null : (a, t) => 1 + ridge[1] * Math.sin(a * TAU * ridge[0] + t * 2) * (1 - t * 0.5),
      },
    );
    const top = Math.max(0, ...limbs.map(l => l.lvl));
    for (const l of limbs) {
      if (L === 2 && (l.lvl || o.thinLimbs)) {
        if (!o.bareFar && (l.lvl <= 1 || o.snap))
          sliver(
            m,
            l.pts[0],
            l.lvl === top || o.snap ? l.pts.at(-1) : mid(l.set),
            Math.max(l.r0 * 1.25, 0.03),
            bk(0.5, 0, l.pts[1], V(0, 0.3, 0)),
            l.r0 * 700,
          );
        continue;
      }
      if (l.lvl > [top, 1, 0][L]) continue;
      const c = mid(l.set),
        Q =
          L === 2
            ? [l.pts[0], l.pts.at(-1)]
            : L === 1
              ? [l.pts[0], l.pts[l.pts.length >> 1], l.lvl === Math.min(1, top) ? c : l.pts.at(-1)]
              : l.pts.slice();
      if (l.lvl === 0 && !o.seated) Q[0] = Q[0].clone().add(V(0, -0.25, 0));
      const r0 = l.r0 * (l.lvl ? 1.1 : limbFlare),
        r1 = l.r1 * (o.snap && l.lvl === top ? 0.5 : 1);
      m.limb(Q, t => lerp(r1, r0, Math.pow(1 - t, l.lvl ? 1 : 1.8)) * (L === 2 ? thinFar : 1), {
        sides: L === 2 ? 3 : L === 1 ? (l.lvl ? 3 : 4) : [6, 4, 3][l.lvl] + (o.fat || 0),
        color: bk,
        cap: L === 0 && l.lvl === top && !tufts.length ? 0.03 : -1,
      });
    }
    for (const [ti, p] of (L === 2 ? merge(tufts, far, toRng(3)) : tufts).entries()) {
      const lf = p.leaf || leaf;
      m.set({ leaf: 1, tint: 0.7, flut: 0.035, ...leafFx });
      if (L === 2) {
        tent(m, p, foliage, foliage.tone ? (k, i) => foliage.tone(lf(k), i, k) : lf, jr, ti, o.farSize);
        continue;
      }
      clump(m, {
        ...foliage,
        c: p.c,
        r: p.r,
        up: p.up,
        tone: foliage.tone ? (k, i) => foliage.tone(lf(k), i, k) : lf,
        j: jr,
        out: o.heart ? V().copy(p.c).sub(o.heart).normalize() : null,
        ...(L
          ? {
              n: Math.round((foliage.n ?? 20) * (foliage.mid ?? 0.36)),
              len: (foliage.len ?? [0.55, 0.85]).map(v => v * 1.45),
              w: (foliage.w ?? [0.34, 0.5]).map(v => v * 1.6),
            }
          : {}),
      });
    }
    extra?.(m, L, jr);
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p, nn, lf, glow) => {
    if (glow > 0.3) return c;
    if (lf < 0.2) return mul(wash(c, sky, barkDark, 1.3), 0.62 + 0.38 * smooth(-0.1, base, p.y));
    const w = wash(c, sky, dark, 1.12, 1.2);
    return warm ? mix(w, warm, sat((sky - 0.62) * 1.6) * sat(nn.y) * warmK) : w;
  });
  return finish(name, lods, to, { trunk: rBase * 1.2, ...more });
}
const pick4 = (seed, r) => (typeof seed === 'number' ? ((seed % 4) + 4) % 4 : r.int(0, 3));
const golden = (n, fn) => Array.from({ length: n }, (_, i) => fn(Math.sqrt((i + 0.6) / n), i * 2.39996, i));

/** Umbrella thorn acacia. Four characters by seed: the classic, the leaner, the two-storey, the tall one. */
export function acacia(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [7.4, 6.4, 8.2, 9.6][k] * r.range(0.96, 1.04),
    R = [6.8, 6.2, 6.4, 5.6][k] * r.range(0.95, 1.05),
    lean = [0.25, 1.3, 0.3, 0.5][k],
    la = r.range(0, TAU),
    fork = H * [0.25, 0.22, 0.22, 0.34][k],
    top = 0.42;
  const root = V(Math.cos(la) * lean * 0.45, fork, Math.sin(la) * lean * 0.45),
    cx = Math.cos(la) * lean,
    cz = Math.sin(la) * lean,
    n = [29, 25, 29, 24][k];
  const tips = golden(n, (q, a) => {
    a += r.range(-0.25, 0.25);
    const low = k === 2 && q > 0.62 && Math.cos(a - la) > 0.35 ? H * 0.2 : 0,
      d = R * 0.86 * q * (low ? 0.92 : 1);
    return V(cx + Math.cos(a) * d, H - top - H * 0.075 * q * q - low + r.range(-0.18, 0.18), cz + Math.sin(a) * d);
  });
  const limbs = skeleton(root, tips, r, {
      ways: [r.int(3, 4) + (k === 0 ? 1 : 0), 2],
      levels: [0, 0.36, 0.7, 1],
      twig: 0.046,
      power: 0.52,
      crook: 0.2,
      spread: 1.12,
      rise: 1.42,
    }),
    rf = 0.046 * Math.pow(n, 0.52);
  return tree('acacia', {
    r,
    H,
    limbs,
    rBase: rf * 1.35,
    rTop: rf * 0.78,
    trunk: curve(
      [V(0, -0.4, 0), V(root.x * 0.1, fork * 0.35, root.z * 0.1), V(root.x * 0.7, fork * 0.75, root.z * 0.7), root.clone().add(V(0, 0.16, 0))],
      6,
    ),
    tufts: tips.map(p => {
      const q = Math.hypot(p.x - cx, p.z - cz) / R;
      return { c: p, q, r: R * 0.245 * r.range(0.84, 1.2) * lerp(1.08, 0.9, q), id: r.int(1, 900) };
    }),
    foliage: { n: 19, flat: 0.2, heart: 0.84, low: -0.3, len: [0.4, 0.72], w: [0.13, 0.24], rough: 0.26, lie: 0.5, sit: 0.84 },
    bark: ramp('#35271f', '#5f4a3a', '#8b7159'),
    leaf: ramp('#39431f', '#616c38', '#828a4b'),
    warm: lin('#b9a45c'),
    far: 24,
    farSize: 1.2,
  });
}

/** Yellow fever tree: tall, airy, with bark that seems to hold its own light. */
export function feverTree(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [13.6, 11.4, 15.4, 12.6][k] * r.range(0.96, 1.04),
    R = [5.8, 5.6, 5.8, 6.6][k],
    la = r.range(0, TAU),
    fork = H * [0.3, 0.2, 0.34, 0.16][k],
    n = [31, 28, 32, 31][k],
    root = V(Math.cos(la) * 0.5, fork, Math.sin(la) * 0.5),
    id = r.range(0, 40);
  const tips = golden(n, (q, a) => {
      const drop = sat(NZ.n2(Math.cos(a) * 1.4 + id, Math.sin(a) * 1.4 - id) * 2.2 + 0.25) * q;
      return V(
        root.x + Math.cos(a) * R * 0.86 * q * lerp(1, 0.84, drop),
        H - 0.7 - H * 0.17 * q * q - H * 0.24 * drop + r.range(-0.25, 0.25),
        root.z + Math.sin(a) * R * 0.86 * q * lerp(1, 0.84, drop),
      );
    }),
    limbs = skeleton(root, tips, r, {
      ways: [r.int(3, 4), 2],
      levels: [0, 0.42, 0.74, 1],
      twig: 0.05,
      power: 0.5,
      crook: 0.3,
      spread: 1.35,
      rise: 1.12,
      wave: 0.4,
    }),
    rf = 0.05 * Math.pow(n, 0.5),
    B = ramp('#6d7a20', '#b0bf45', '#dce47a'),
    dust = lin('#8a7a3a');
  return tree('feverTree', {
    r,
    H,
    limbs,
    rBase: rf * 1.5,
    rTop: rf * 0.85,
    sway: 0.22,
    trunk: curve([V(0, -0.4, 0), V(-root.x * 0.3, fork * 0.4, root.z * 0.5), root.clone().add(V(0, 0.16, 0))], 6),
    barkFx: { gloss: 0.22, glow: 0.05 },
    barkDark: [0.5, 0.55, 0.5],
    base: 2.4,
    tufts: tips.map(p => {
      const q = Math.hypot(p.x - root.x, p.z - root.z) / R;
      return { c: p, q, r: R * 0.245 * r.range(0.82, 1.2), id: r.int(1, 900) };
    }),
    foliage: { n: 17, flat: 0.4, heart: 0.62, low: -0.45, len: [0.55, 0.9], w: [0.2, 0.32], rough: 0.42 },
    dark: [0.34, 0.44, 0.38],
    bark: (t, p) => mix(B(t + 0.1), dust, sat(0.5 - p.y * 0.8) * 0.7),
    leaf: ramp('#3f5224', '#6f8638', '#a3b355'),
    warm: lin('#d6d682'),
    warmK: 0.3,
    to: [80, 220, 1500],
  });
}

/** Jacaranda in full bloom, with its own fallen petals. petals: false leaves the ground bare. */
export function jacaranda(seed = 0, { petals = true } = {}) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [9, 7.8, 10.2, 8.6][k] * r.range(0.96, 1.04),
    R = [5.4, 5, 5.3, 5.9][k],
    la = r.range(0, TAU),
    fork = H * [0.2, 0.22, 0.25, 0.17][k],
    n = [31, 28, 32, 31][k],
    root = V(Math.cos(la) * 0.35, fork, Math.sin(la) * 0.35),
    cx = root.x * 1.5,
    cz = root.z * 1.5;
  const tips = golden(n, (q, a, i) =>
      V(
        cx + Math.cos(a) * R * 0.84 * q,
        H - 0.9 - H * 0.3 * q * q - (i % 4 === 2 ? H * 0.13 : 0) + r.range(-0.2, 0.2),
        cz + Math.sin(a) * R * 0.84 * q,
      ),
    ),
    limbs = skeleton(root, tips, r, {
      ways: [r.int(3, 4), 2],
      levels: [0, 0.4, 0.72, 1],
      twig: 0.05,
      power: 0.52,
      crook: 0.26,
      spread: 1.15,
      rise: 1.25,
    }),
    rf = 0.05 * Math.pow(n, 0.52),
    bloom = ramp('#33226e', '#6547bd', '#9579e6', '#c5b2ff'),
    green = ramp('#3a4a2c', '#6d8048', '#9a9aa0'),
    pink = lin('#a56be0'),
    blue = lin('#5a4fd0');
  return tree('jacaranda', {
    r,
    H,
    limbs,
    rBase: rf * 1.35,
    rTop: rf * 0.8,
    trunk: curve([V(0, -0.4, 0), V(root.x * 0.2, fork * 0.5, root.z * 0.2), root.clone().add(V(0, 0.16, 0))], 6),
    tufts: tips.map((p, i) => {
      const q = Math.hypot(p.x - cx, p.z - cz) / R,
        out = V(p.x - cx, R * 1.5, p.z - cz).normalize();
      return { c: p, q, r: R * 0.215 * r.range(0.8, 1.2), up: out, id: r.int(1, 900), leaf: i % 13 === 5 ? green : null };
    }),
    foliage: {
      n: 20,
      flat: 0.74,
      len: [0.66, 1],
      w: [0.36, 0.56],
      rough: 0.42,
      tone: (c, i) => mix(c, i % 5 === 1 ? pink : i % 5 === 3 ? blue : c, 0.4),
    },
    heart: V(cx, H * 0.55, cz),
    bark: ramp('#2f282c', '#665a5c', '#95888a'),
    leaf: bloom,
    dark: [0.42, 0.36, 0.56],
    warm: lin('#ecd6ff'),
    warmK: 0.3,
    leafFx: { tint: 0.25 },
    extra: petals
      ? (m, L, jr) => {
          if (L > 1) return;
          m.set({ leaf: 0.4, tint: 0.15 });
          for (let i = 0; i < (L ? 34 : 100); i++) {
            const a = jr() * TAU,
              d = Math.pow(jr(), 0.62) * R * 1.1,
              s = jr.range(0.05, 0.1) * (L ? 2.4 : 1) * (d < R * 0.6 ? 1.2 : 1);
            fallen(m, cx + Math.cos(a) * d, cz + Math.sin(a) * d, s, bloom(jr.range(0.45, 1)), jr);
          }
        }
      : null,
    more: { bloom: [cx, cz, R] },
  });
}

/** Nandi flame: a dense dark dome lit with orange flowers. */
export function nandiFlame(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [11.4, 9.8, 12.8, 10.6][k] * r.range(0.96, 1.04),
    R = [3.9, 3.7, 3.8, 4.2][k],
    fork = H * 0.24,
    n = 29,
    cy = H * 0.62,
    ry = H * 0.36,
    root = V(0, fork, 0),
    id = r.range(0, 40);
  const pts = Array.from({ length: n }, (_, i) => {
      const y = 1 - ((i + 0.5) / n) * 1.72,
        q = Math.sqrt(Math.max(0, 1 - y * y)),
        a = i * 2.39996 + r.range(-0.2, 0.2),
        d = V(Math.cos(a) * q, y, Math.sin(a) * q),
        b = 1 + 0.62 * NZ.n3(d.x * 1.15 + id, d.y * 1.15, d.z * 1.15 - id);
      return { d, p: V(d.x * R * 0.78 * b, cy + d.y * ry * 0.8 * lerp(b, 1, 0.4), d.z * R * 0.78 * b) };
    }),
    limbs = skeleton(
      root,
      pts.map(p => p.p),
      r,
      { ways: [4, 2], levels: [0, 0.5, 1], segs: [4, 2], twig: 0.05, power: 0.5, crook: 0.2, spread: 1.2, rise: 1.1 },
    ),
    fire = ramp('#a81408', '#f03a0c', '#ff6a14', '#ffb62e'),
    buds = lin('#5a5a24'),
    lime = lin('#7f9a3c'),
    deep = lin('#1c4230');
  return tree('nandiFlame', {
    r,
    H,
    limbs,
    rBase: 0.36,
    rTop: 0.24,
    sway: 0.12,
    trunk: curve([V(0, -0.4, 0), V(0.12, fork * 0.5, -0.06), V(0, fork + 0.2, 0)], 5),
    tufts: pts.map(({ d, p }) => ({ c: p, q: 0.3, r: R * 0.36 * r.range(0.88, 1.15), up: V(d.x, d.y + 0.75, d.z).normalize(), id: r.int(1, 900) })),
    foliage: {
      n: 19,
      mid: 0.4,
      flat: 0.72,
      len: [0.62, 0.95],
      w: [0.33, 0.48],
      rough: 0.4,
      tone: (c, i) => mix(c, i % 6 === 1 ? lime : i % 6 === 4 ? deep : c, 0.35),
    },
    heart: V(0, cy, 0),
    bark: ramp('#3a312b', '#75665a', '#a3937f'),
    leaf: ramp('#16301a', '#2f5a28', '#5d8a38'),
    dark: [0.28, 0.36, 0.4],
    warm: lin('#a9b44e'),
    warmK: 0.22,
    far: 17,
    farSize: 1.12,
    extra: (m, L, jr) => {
      m.set({ leaf: 0.8, tint: 0, flut: 0.02, gloss: 0.15 });
      for (const [i, { d, p }] of pts.entries()) {
        if (d.y < -0.05 || (i * 7) % 10 > 7) continue;
        const u = V(d.x, d.y + 0.5, d.z).normalize(),
          o = p.clone().addScaledVector(u, 0.74);
        if (L === 2) {
          if (i % 2) continue;
          const s = V()
              .crossVectors(u, V(0, 0, 1))
              .normalize(),
            t = V().crossVectors(u, s);
          o.addScaledVector(u, -0.25);
          const q = [0, 2.1, 4.2].map(a =>
            m.v(
              o
                .clone()
                .addScaledVector(s, Math.cos(a) * 0.6)
                .addScaledVector(t, Math.sin(a) * 0.6)
                .addScaledVector(u, a ? -0.2 : 0.75),
              u,
              fire(0.4),
            ),
          );
          m.tri(q[0], q[1], q[2]);
          continue;
        }
        const N = L ? 4 : 10;
        for (let j = 0; j < N; j++) {
          const a = j * 2.4,
            w = j > 4 ? 0.85 : 0.2,
            s = V()
              .crossVectors(u, V(0, 0, 1))
              .normalize(),
            t = V().crossVectors(u, s),
            e = u
              .clone()
              .addScaledVector(s, Math.cos(a) * (0.5 + w))
              .addScaledVector(t, Math.sin(a) * (0.5 + w))
              .normalize(),
            sd = V().crossVectors(u, e).normalize();
          m.leafy(
            o.clone().addScaledVector(e, 0.08),
            e,
            sd,
            jr.range(0.5, 0.72) * (L ? 1.3 : 1),
            0.36 * (L ? 1.3 : 1),
            fire(0),
            fire(0.3 + jr() * 0.5),
            u,
            0.04,
            0,
            0.6,
          );
        }
        if (!L) m.spike(o, u, 0.3, 0.13, buds, lime, 0.04);
      }
    },
  });
}

/** Weaver's perch: whistling thorn, all spines and hollow black galls. */
export function whistlingThorn(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [3.1, 2.4, 3.9, 2.8][k] * r.range(0.95, 1.05),
    R = H * 0.46,
    n = [16, 14, 18, 15][k],
    root = V(r.range(-0.1, 0.1), H * 0.16, r.range(-0.1, 0.1)),
    tips = golden(n, (q, a) => V(Math.cos(a) * R * q, H * (1 - 0.42 * q * q) + r.range(-0.25, 0.1), Math.sin(a) * R * q)),
    limbs = skeleton(root, tips, r, {
      ways: [4, 2],
      levels: [0, 0.38, 0.7, 1],
      segs: [4, 2, 2],
      twig: 0.016,
      power: 0.62,
      crook: 0.16,
      spread: 1.05,
      rise: 1.15,
      wave: 1.4,
    });
  return tree('whistlingThorn', {
    r,
    H,
    limbs,
    rBase: 0.1,
    rTop: 0.062,
    sway: 0.1,
    sides: 6,
    flare: 0.5,
    trunk: curve([V(0, -0.2, 0), root.clone().add(V(0, 0.08, 0))], 2),
    tufts: tips.map((p, i) => ({ c: p, q: 0.5, r: r.range(0.34, 0.56), id: r.int(1, 900), up: V(p.x, 1.6, p.z).normalize() })),
    foliage: { n: 17, mid: 0.45, flat: 0.42, heart: 0, low: -0.45, len: [0.42, 0.8], w: [0.13, 0.22], rough: 0.6, lie: 0.6, sit: 0.66 },
    bark: ramp('#241b18', '#4a3a30', '#7a6452'),
    leaf: ramp('#3d4a26', '#6a7a40', '#98a05a'),
    warm: lin('#c2b066'),
    base: 0.6,
    far: 18,
    farSize: 0.84,
    to: [45, 110, 420],
    extra: (m, L, jr) => {
      const gall = ramp('#140d0d', '#33201c', '#5e3a2e'),
        spine = lin('#e9e2d2'),
        all = limbs.filter(l => l.lvl > 0);
      for (let i = 0; i < [17, 8, 0][L]; i++) {
        const l = all[(i * 5) % all.length],
          p = l.pts[1].clone().lerp(l.pts[l.pts.length - 1], jr());
        m.set({ gloss: 0.35 });
        m.ball(p, jr.range(0.05, 0.085) * (L ? 1.4 : 1), nn => gall(0.35 + nn.y * 0.4));
        if (L) continue;
        m.set({ gloss: 0.2 });
        for (let j = 0; j < 3; j++) {
          const d = V(jr.range(-1, 1), jr.range(-0.4, 1), jr.range(-1, 1)).normalize(),
            s = V()
              .crossVectors(d, V(0.3, 1, 0.2))
              .normalize(),
            a = m.v(p.clone().addScaledVector(s, 0.016), d, spine),
            b = m.v(p.clone().addScaledVector(s, -0.016), d, spine),
            e = m.v(p.clone().addScaledVector(d, 0.3), d, spine);
          m.tri(a, e, b);
        }
      }
    },
  });
}

/** Baobab: a barrel of a trunk and a crown like roots. Seeds 1 and 3 are in leaf, 0 and 2 bare; leafy overrides. */
export function baobab(seed = 0, { leafy } = {}) {
  const r = toRng(seed),
    k = pick4(seed, r),
    green = leafy ?? k % 2 === 1,
    H = [12.4, 10.8, 14.4, 9.4][k] * r.range(0.97, 1.03),
    Rb = [2.05, 2.3, 1.9, 2.55][k],
    Ht = H * [0.5, 0.47, 0.55, 0.44][k],
    Rc = H * [0.5, 0.52, 0.42, 0.6][k],
    id = r.range(0, 60),
    p1 = r() * TAU,
    p2 = r() * TAU,
    n = [36, 31, 34, 31][k],
    lean = r.range(-0.35, 0.35);
  const skin = ramp('#46342f', '#86695f', '#b59586', '#dcc2ac'),
    leaf = ramp('#2f401d', '#58722d', '#8a9945'),
    body = t =>
      Rb *
      (1 + 0.3 * Math.exp(-t * 13)) *
      (1 + 0.1 * Math.sin(t * 3.3 + 0.25) - 0.2 * smooth(0.45, 1, t)) *
      (t > 0.74 ? Math.sqrt(Math.max(0.05, 1 - ((t - 0.74) / 0.26) ** 2 * 0.82)) : 1);
  const fold = (a, t) => {
    const x = Math.cos(a * TAU),
      z = Math.sin(a * TAU);
    return (
      1 +
      (0.06 * Math.sin(a * TAU * 5 + p1 + t * 1.4) + 0.04 * Math.sin(a * TAU * 8 + p2 - t * 2.2)) * (0.7 + 0.5 * Math.abs(t - 0.45)) +
      0.13 * NZ.n3(x * 0.9 + id, t * 2.2, z * 0.9) +
      0.09 * Math.exp(-t * 12) * Math.sin(a * TAU * 6 + p2)
    );
  };
  const tips = golden(n, (q, a) =>
    V(
      lean + Math.cos(a) * Rc * q * r.range(0.88, 1.05),
      H - H * [0.24, 0.2, 0.18, 0.22][k] * Math.pow(q, 2.2) - (r() < 0.3 ? H * 0.09 : 0),
      Math.sin(a) * Rc * q * r.range(0.88, 1.05),
    ),
  );
  const limbs = skeleton(V(0, Ht, 0), tips, r, {
    ways: [7, 2],
    levels: [0, 0.46, 0.76, 1],
    segs: [5, 3, 2],
    twig: 0.058,
    power: 0.8,
    crook: 0.42,
    wave: 0.34,
    spread: 0.86,
    rise: 0.98,
    seat: c => {
      const d = V(c.x, 0, c.z),
        l = d.length();
      d.multiplyScalar(1 / (l || 1));
      const f = sat(l / (Rc * 0.45));
      return V(d.x * Rb * 0.5 * f, Ht * lerp(0.86, 0.74, f), d.z * Rb * 0.5 * f);
    },
  });
  const bk = (u, v, p, nn) => {
    const s = NZ.n3(p.x * 1.5, p.y * 0.4, p.z * 1.5),
      f = NZ.n3(p.x * 4, p.y * 1.1, p.z * 4);
    return skin(0.44 + s * 0.36 + f * 0.16 + nn.y * 0.16);
  };
  const mesh = L => {
    const m = new Grow((x, y) => 0.05 * Math.pow(sat(y / H), 3)),
      jr = toRng(977 + L);
    m.set({ tint: 0.25 });
    const rows = [11, 6, 3][L],
      sd = [green ? 15 : 18, 10, 5][L];
    m.surf(
      rows,
      sd,
      (u, v, o) => {
        const y = -0.4 + (Ht + 0.4) * u,
          a = v * TAU,
          R = body(u) * (L === 2 ? 1 : fold(v, u));
        o.set(Math.cos(a) * R + lean * u * u * 0.6, y, Math.sin(a) * R);
      },
      { closed: true, color: bk },
    );
    {
      const c = m.v(V(lean * 0.6, Ht + 0.12, 0), V(0, 1, 0), skin(0.5)),
        s = m.n - 1 - sd;
      for (let i = 0; i < sd; i++) m.tri(c, s + ((i + 1) % sd), s + i);
    }
    for (const l of limbs) {
      const c = mid(l.set),
        Q =
          L === 0
            ? green && l.lvl === 2
              ? [l.pts[0], l.pts.at(-1)]
              : l.pts
            : L === 1
              ? l.lvl === 0
                ? [l.pts[0], l.pts[2], l.pts[4], l.pts[5]]
                : [l.pts[0], l.pts.at(-1)]
              : l.lvl
                ? null
                : [l.pts[0], green ? c : l.pts.at(-1)];
      if (L === 2 && l.lvl) {
        if (!green && (l.lvl === 1 || ((l.set[0].x * 977) | 0) % 3)) {
          const e = l.pts.at(-1);
          sliver(
            m,
            l.pts[0],
            l.lvl === 1 ? e : e.clone().addScaledVector(V().copy(e).sub(l.pts[0]), 0.45),
            l.lvl === 1 ? 0.2 : 0.13,
            skin(0.35),
            l.set.length + e.x,
          );
        }
        continue;
      }
      const big = Rb * lerp(0.24, 0.34, sat(l.set.length / 6)),
        r0 = [big, l.r0 * 1.25, l.r0 * 1.1][l.lvl],
        r1 = l.r1 * [1, 0.85, 0.6][l.lvl];
      m.limb(Q, t => lerp(r1, r0, Math.pow(1 - t, l.lvl ? 1.2 : 1.55)), {
        sides: L === 2 ? 3 : L === 1 ? [5, 3, 3][l.lvl] : [7, 5, 3][l.lvl],
        color: bk,
        ridge: L || l.lvl ? null : a => 1 + 0.07 * Math.sin(a * TAU * 2 + l.set.length),
      });
    }
    if (!green && L < 2)
      for (const l of limbs.filter(l => l.lvl === 2)) {
        const e = l.pts.at(-1),
          d = V().copy(e).sub(l.pts.at(-2)).normalize();
        for (let i = 0; i < (L ? 1 : 3); i++) {
          const a = jr() * TAU,
            q = d
              .clone()
              .multiplyScalar(0.7)
              .add(V(Math.cos(a) * 0.7, jr.range(0, 0.9), Math.sin(a) * 0.7))
              .normalize();
          m.spike(
            i < 2 ? e.clone().addScaledVector(d, -0.03) : l.pts[1],
            q,
            jr.range(0.45, 1.05) * (L ? 1.4 : 1),
            L ? 0.06 : 0.045,
            skin(0.35),
            skin(0.55),
          );
        }
      }
    if (!green && !L) {
      const at = limbs.filter(l => l.lvl === 1);
      for (let i = 0; i < 6; i++) {
        const p = at[(i * 5) % at.length].pts.at(-1),
          y = jr.range(0.5, 1);
        m.set({ tint: 0.2 });
        const s = 0.012,
          q = [V(s, 0, 0), V(-s, 0, 0), V(0, -y, 0)].map(o => m.v(o.add(p), V(0, 0, 1), skin(0.2)));
        m.tri(q[0], q[1], q[2]);
        m.ball(p.clone().add(V(0, -y - 0.1, 0)), 0.1, nn => skin(0.55 + nn.y * 0.3), { s: [1, 1.5, 1], flex: 0.08 });
      }
    }
    if (green) {
      m.set({ leaf: 1, tint: 0.6, flut: 0.035 });
      const T = tips.map(p => ({ c: p, q: Math.hypot(p.x, p.z) / Rc, r: r.range(1, 1.4), id: ((p.x * 91) | 0) & 511 }));
      for (const p of L === 2 ? merge(T, 14, toRng(3)) : T) {
        if (L < 2) {
          clump(m, {
            c: p.c,
            r: p.r * 1.12,
            up: V(p.c.x * 0.12, 1, p.c.z * 0.12).normalize(),
            flat: 0.5,
            heart: 0.6,
            n: L ? 5 : 12,
            low: -0.4,
            len: L ? [0.95, 1.4] : [0.55, 0.9],
            w: L ? [0.5, 0.7] : [0.26, 0.4],
            rough: 0.42,
            tone: leaf,
            j: jr,
          });
          continue;
        }
        tent(m, { ...p, up: V(p.c.x * 0.12, 1, p.c.z * 0.12) }, { flat: 0.5 }, leaf, jr, 0, 1.1);
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)],
    warm = lin('#c0b05e');
  skylight(
    lods,
    (c, sky, p, nn, lf) =>
      lf > 0.2
        ? mix(wash(c, sky, [0.3, 0.36, 0.34], 1.12, 1.2), warm, sat((sky - 0.62) * 1.6) * sat(nn.y) * 0.3)
        : mul(wash(c, sky, [0.36, 0.28, 0.34], 1.25, 1.25), 0.6 + 0.4 * smooth(-0.2, 2, p.y)),
    { solid: 2.2, res: 30 },
  );
  return finish('baobab', lods, [90, 260, 1800], { trunk: Rb * 1.15 });
}

/** Candelabra euphorbia: a stout trunk holding up a hundred green candles. */
export function euphorbia(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [6.6, 5.2, 7.8, 5.9][k] * r.range(0.96, 1.04),
    R = [2.4, 2.2, 2.5, 2.7][k],
    h0 = H * [0.27, 0.2, 0.33, 0.22][k],
    n = [29, 25, 30, 29][k],
    root = V(0, h0, 0),
    tips = golden(n, (q, a) => V(Math.cos(a) * R * q, H - H * 0.2 * q * q + r.range(-0.25, 0.1), Math.sin(a) * R * q)),
    limbs = skeleton(root, tips, r, {
      ways: [6, 3],
      levels: [0, 0.3, 0.56, 1],
      segs: [3, 2, 3],
      twig: 0.1,
      power: 0.22,
      crook: 0.07,
      spread: 0.52,
      rise: 0.86,
    });
  const skin = ramp('#24401f', '#4b7034', '#86a04c', '#c8cc7c'),
    wood = ramp('#38302a', '#6b5e50', '#938370');
  const mesh = L => {
    const m = new Grow((x, y) => 0.05 * Math.pow(sat(y / H), 2)),
      jr = toRng(5);
    m.set({ tint: 0.3 });
    m.limb(
      L ? [V(0, -0.3, 0), V(0, h0 + 0.3, 0)] : curve([V(0, -0.3, 0), V(0.06, h0 * 0.5, -0.04), V(0, h0 + 0.35, 0)], 5),
      t => lerp(0.34, 0.22, t) * (1 + 0.4 * Math.exp(-t * 7)) * (H / 6.6),
      {
        sides: [8, 5, 3][L],
        color: (u, v, p) => mix(wood(0.4 + NZ.n3(p.x * 4, p.y * 2, p.z * 4) * 0.5), skin(0.35), smooth(0.75, 1.05, u)),
        ridge: L ? null : (a, t) => 1 + 0.1 * Math.cos(a * TAU * 6),
        cap: 0.1,
      },
    );
    m.set({ tint: 0.35, gloss: 0.18 });
    for (const [li, l] of limbs.entries()) {
      if (L === 2 && l.lvl) {
        if (l.lvl === 2) {
          const a = limbs.find(q => !q.lvl && q.set.includes(l.set[0])).pts.at(-1),
            b = l.pts.at(-1),
            t = li * 2.4,
            s = V(Math.cos(t) * 0.17, 0, Math.sin(t) * 0.17),
            n = V(-s.z, 0.02, s.x).normalize(),
            v = [
              [a, -0.7, 0.3],
              [a, 0.7, 0.3],
              [b, 0.9, 0.62],
              [b, -0.9, 0.62],
            ].map(([p, q, c]) => m.v(p.clone().addScaledVector(s, q), n, skin(c)));
          m.quad(...v);
        }
        continue;
      }
      const end = l.lvl === 2,
        Q = L === 2 ? [l.pts[0], l.pts.at(-1)] : L === 1 ? (end ? [l.pts[0], l.pts.at(-1)] : [l.pts[0], l.pts.at(-1)]) : l.pts,
        N = Q.length - 1,
        w = L === 2 ? 0.2 : L ? 0.136 : 0.118;
      m.limb(Q, t => w * (l.lvl ? 1 : 1.25) * (end && t > 0.99 ? 0.55 : 1) * (L ? 1 : Math.round(t * N) % 2 ? 0.84 : 1.06), {
        sides: L ? 3 : 6,
        ridge: L ? null : a => (Math.round(a * 6) % 2 ? 0.56 : 1.18),
        phase: l.pts[0].x * 3,
        color: (u, v, p, nn) => {
          const rib = L ? 0.5 : Math.round(v * 6) % 2 ? 0 : 1,
            t = (l.lvl + u) / 3;
          return L === 2 ? skin(0.3 + u * 0.35) : skin(0.16 + rib * 0.34 + t * 0.22 + nn.y * 0.08);
        },
        cap: end ? 0.09 : -1,
      });
      if (!L && end && jr() < 0.5) {
        m.set({ gloss: 0.1 });
        m.ball(
          l.pts
            .at(-1)
            .clone()
            .add(V(0, 0.06, 0)),
          0.055,
          lin(jr() < 0.5 ? '#c8402a' : '#d9c24a'),
        );
        m.set({ tint: 0.35, gloss: 0.18 });
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)],
    warm = lin('#d3d488');
  skylight(
    lods,
    (c, sky, p, nn) => mix(mul(wash(c, sky, [0.28, 0.34, 0.4], 1.25), 0.62 + 0.38 * smooth(-0.1, 1.4, p.y)), warm, sat((sky - 0.7) * 2) * 0.16),
    { solid: 1.4, res: 28 },
  );
  return finish('euphorbia', lods, [65, 170, 1000], { trunk: 0.42 });
}

/** A long-dead tree, silvered by the sun. */
export function deadTree(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [6.4, 5, 7.6, 4.4][k] * r.range(0.95, 1.05),
    R = H * [0.42, 0.5, 0.34, 0.52][k],
    n = [13, 11, 14, 10][k],
    la = r() * TAU,
    root = V(Math.cos(la) * 0.3, H * 0.32, Math.sin(la) * 0.3),
    tips = golden(n, (q, a) => V(Math.cos(a) * R * q, H * (1 - 0.4 * q) * r.range(0.82, 1.06), Math.sin(a) * R * q)),
    limbs = skeleton(root, tips, r, {
      ways: [3, 2],
      levels: [0, 0.4, 0.72, 1],
      twig: 0.034,
      power: 0.68,
      crook: 0.36,
      wave: 0.7,
      spread: 0.95,
      rise: 1.12,
    }),
    rf = 0.034 * Math.pow(n, 0.68);
  return tree('deadTree', {
    r,
    H,
    limbs,
    snap: true,
    rBase: rf * 1.35,
    rTop: rf * 0.8,
    flare: 0.8,
    ridge: [4, 0.16],
    sway: 0.04,
    trunk: curve([V(0, -0.3, 0), V(-root.x * 0.4, H * 0.16, root.z * 0.3), root.clone().add(V(0, 0.12, 0))], 5),
    bark: ramp('#54483f', '#998a7a', '#d6c8b4'),
    barkDark: [0.5, 0.44, 0.48],
    to: [60, 160, 900],
    thinFar: 1.1,
    extra: (m, L, jr) => {
      if (L) return;
      const c = ramp('#54483f', '#998a7a', '#d6c8b4');
      m.set({});
      for (const l of limbs.filter(l => l.lvl === 2))
        for (let i = 0; i < 2; i++) {
          const e = l.pts.at(-1),
            d = V()
              .copy(e)
              .sub(l.pts.at(-2))
              .normalize()
              .add(V(jr.range(-0.8, 0.8), jr.range(-0.1, 0.7), jr.range(-0.8, 0.8)))
              .normalize(),
            s = V()
              .crossVectors(d, V(0.2, 1, 0))
              .normalize()
              .multiplyScalar(0.022),
            o = l.pts[i ? 1 : l.pts.length - 1];
          m.tri(
            m.v(o.clone().add(s), d, c(0.5)),
            m.v(o.clone().addScaledVector(d, jr.range(0.4, 0.95)), d, c(0.7)),
            m.v(o.clone().sub(s), d, c(0.5)),
          );
        }
    },
  });
}

/** What the fire left of an acacia: black limbs, a few burnt rags of canopy, embers still working along the wood. */
export function scorchedAcacia(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [6.6, 5.4, 7.6, 6][k] * r.range(0.96, 1.04),
    R = [4.6, 4.8, 4.2, 5][k],
    n = [15, 13, 16, 14][k],
    la = r() * TAU,
    root = V(Math.cos(la) * 0.4, H * 0.27, Math.sin(la) * 0.4),
    tips = golden(n, (q, a) => V(Math.cos(a) * R * q, H - H * 0.16 * q * q - (r() < 0.4 ? H * r.range(0.08, 0.24) : 0), Math.sin(a) * R * q)),
    limbs = skeleton(root, tips, r, {
      ways: [r.int(3, 4), 2],
      levels: [0, 0.36, 0.7, 1],
      twig: 0.044,
      power: 0.56,
      crook: 0.34,
      wave: 0.7,
      spread: 1.08,
      rise: 1.36,
    }),
    rf = 0.044 * Math.pow(n, 0.56),
    hot = ramp('#c21d06', '#ff5a1f', '#ffb347'),
    rag = ramp('#140d0c', '#33190f', '#7a2c10');
  return tree('scorchedAcacia', {
    r,
    H,
    limbs,
    snap: true,
    rBase: rf * 1.45,
    rTop: rf * 0.85,
    sway: 0.05,
    trunk: curve([V(0, -0.3, 0), V(root.x * 0.2, H * 0.13, root.z * 0.2), root.clone().add(V(0, 0.14, 0))], 5),
    bark: ramp('#0e0b0d', '#231c1f', '#453a3b'),
    barkDark: [0.5, 0.45, 0.55],
    barkFx: { gloss: 0.12 },
    leaf: rag,
    dark: [0.5, 0.4, 0.4],
    leafFx: { tint: 0 },
    far: 9,
    farSize: 1.15,
    to: [65, 180, 1000],
    tufts: tips.filter((_, i) => i % 3 === 0).map(p => ({ c: p.clone().add(V(0, -0.1, 0)), q: 0.5, r: r.range(0.7, 1.25), id: r.int(1, 900) })),
    foliage: { n: 21, flat: 0.22, heart: 0, low: -0.4, len: [0.5, 1], w: [0.1, 0.22], rough: 0.5, lie: 0.5, sit: 0.55 },
    extra: (m, L, jr) => {
      if (L === 2) return;
      m.set({ glow: 2.2 });
      for (const l of limbs) {
        if (jr() < (l.lvl ? 0.5 : 0.1)) continue;
        for (let i = 0; i < (L ? 1 : 3); i++) {
          const t = jr() * (l.pts.length - 1.01),
            j = t | 0,
            p = l.pts[j].clone().lerp(l.pts[j + 1], t - j),
            d = V()
              .copy(l.pts[j + 1])
              .sub(l.pts[j])
              .normalize(),
            a = jr() * TAU,
            s = V()
              .crossVectors(d, V(Math.cos(a), 0.2, Math.sin(a)))
              .normalize(),
            o = p.addScaledVector(s, lerp(l.r0, l.r1, t / (l.pts.length - 1)) * 1.04),
            w = V().crossVectors(d, s).normalize();
          m.leafy(
            o.addScaledVector(d, -0.12),
            d,
            w,
            jr.range(0.18, 0.4),
            jr.range(0.03, 0.06) * (L ? 1.6 : 1),
            hot(0.2),
            hot(jr.range(0.4, 1)),
            s,
            0,
            0,
            0.5,
          );
        }
      }
    },
  });
}
/** Burnt stump with a splintered rim and a live coal at its heart. */
export function charredStump(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [1, 0.6, 1.5, 0.8][k],
    R = [0.4, 0.5, 0.34, 0.44][k],
    bark = ramp('#0e0b0d', '#241c1f', '#4a3d3d'),
    hot = ramp('#8a1204', '#ff4a12', '#ffb347'),
    id = r.range(0, 50);
  const mesh = L => {
    const m = new Grow(),
      sd = [12, 7, 4][L],
      rim = j =>
        H *
        (0.62 +
          0.34 * (1 + Math.sin((j / sd) * TAU + id)) * 0.5 +
          [0.02, 0.3, 0.1, 0.52, 0.16, 0.04, 0.24, 0, 0.4, 0.12, 0.2, 0.06][(j * ((12 / sd) | 0) + (id | 0)) % 12]),
      rows = [4, 2, 1][L];
    m.surf(
      rows,
      sd,
      (u, v, o) => {
        const j = Math.round(v * sd) % sd,
          a = v * TAU,
          q =
            R *
            (1 + 0.7 * Math.exp(-u * 4.5) * (1 + 0.3 * Math.sin(a * 5 + id))) *
            (1 - u * 0.12) *
            (1 + 0.1 * NZ.n2(Math.cos(a) * 2 + id, Math.sin(a) * 2 + u));
        o.set(Math.cos(a) * q, lerp(-0.15, rim(j), u), Math.sin(a) * q);
      },
      { closed: true, color: (u, v, p, n) => bark(0.35 + u * 0.25 + NZ.n3(p.x * 6, p.y * 1.5, p.z * 6) * 0.5) },
    );
    const s = m.n - sd,
      b = m.n;
    for (let j = 0; j < sd; j++) {
      const p = V().fromArray(m.P, (s + j) * 3),
        n = V(-p.x, 0.3, -p.z).normalize();
      m.v(V(p.x * 0.82, p.y - 0.03, p.z * 0.82), n, bark(0.5));
    }
    for (let j = 0; j < sd; j++) {
      const q = (j + 1) % sd;
      m.quad(s + j, b + j, b + q, s + q);
    }
    const e = m.n;
    m.set({ glow: 1.5 });
    for (let j = 0; j < sd; j++) {
      const a = (j / sd) * TAU;
      m.v(V(Math.cos(a) * R * 0.5, H * 0.42, Math.sin(a) * R * 0.5), V(-Math.cos(a), 0.4, -Math.sin(a)).normalize(), hot(0.45));
    }
    const c = m.v(V(0, H * 0.34, 0), V(0, 1, 0), hot(0.9));
    for (let j = 0; j < sd; j++) {
      const q = (j + 1) % sd;
      m.quad(b + j, e + j, e + q, b + q);
      m.tri(e + j, c, e + q);
    }
    if (L < 2) {
      m.set({});
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * TAU + id;
        m.limb(
          [
            V(Math.cos(a) * R * 0.8, 0.12, Math.sin(a) * R * 0.8),
            V(Math.cos(a) * R * 1.7, 0.08, Math.sin(a) * R * 1.7),
            V(Math.cos(a + 0.2) * R * 2.6, -0.1, Math.sin(a + 0.2) * R * 2.6),
          ],
          [0.13, 0.04],
          { sides: 4, color: () => bark(0.4) },
        );
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(lods, (c, sky, p, n, lf, g) => (g > 0.3 ? c : mul(wash(c, sky, [0.45, 0.42, 0.5], 1.3), 0.6 + 0.4 * smooth(-0.05, 0.4, p.y))), {
    solid: 3,
    res: 16,
  });
  return finish('charredStump', lods, [45, 120, 300], { trunk: R * 1.3 });
}

/** Casuarina, the whistling pine of the beach: upswept boughs trailing long grey-green wisps, with plenty of sky between them. */
export function casuarina(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [14.5, 12, 16.5, 10.5][k] * r.range(0.96, 1.04),
    R = [3, 3.3, 2.8, 2.7][k],
    lean = [0.9, -1.5, 0.5, 1.1][k],
    n = [25, 22, 27, 19][k],
    at = t => V(lean * t * t, H * t, lean * 0.5 * Math.sin(t * 2.4)),
    limbs = [],
    tufts = [],
    id = r.range(0, 60);
  for (let i = 0; i < n; i++) {
    const t = lerp(0.24, 0.95, Math.pow(i / (n - 1), 0.92)),
      a = i * 2.39996 + r.range(-0.35, 0.35),
      l = R * Math.pow(Math.sin(Math.PI * lerp(0.24, 0.97, t)), 0.7) * (0.75 + 0.75 * sat(NZ.n2(i * 0.83 + id, 2) + 0.5)) + 0.3,
      o = at(t),
      e = o.clone().add(V(Math.cos(a) * l, l * r.range(0.35, 0.72), Math.sin(a) * l));
    limbs.push({
      pts: [
        o,
        o
          .clone()
          .lerp(e, 0.55)
          .add(V(0, -0.13 * l, 0)),
        e,
      ],
      r0: 0.06 * (1.25 - t),
      r1: 0.018,
      lvl: 1,
      set: [e],
    });
    for (const f of l > 1.7 ? [0.48, 0.98] : [0.86])
      tufts.push({
        c: o
          .clone()
          .lerp(e, f)
          .add(V(0, -0.12, 0)),
        q: 0.4,
        r: (0.78 + l * 0.2) * r.range(0.85, 1.2),
        up: V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).normalize(),
        id: r.int(1, 900),
      });
  }
  tufts.push({ c: at(0.99), q: 0.2, r: 0.7, id: 9 });
  return tree('casuarina', {
    r,
    H,
    limbs,
    tufts,
    rBase: 0.25,
    rTop: 0.035,
    sway: 0.34,
    trunk: Array.from({ length: 9 }, (_, i) => (i ? at(i / 8) : V(0, -0.3, 0))),
    foliage: {
      n: 17,
      mid: 0.4,
      flat: 0.8,
      heart: 0,
      low: -0.35,
      len: [0.95, 1.75],
      w: [0.085, 0.15],
      rough: 0.5,
      lie: 0.55,
      sit: 0.5,
      fall: 0.62,
      wide: 0.3,
      flex: 0.1,
    },
    bark: ramp('#3a302b', '#6f6055', '#9c8c7c'),
    leaf: ramp('#2c3b2d', '#5a6d4c', '#93a06a'),
    dark: [0.34, 0.42, 0.44],
    warm: lin('#c4c084'),
    warmK: 0.3,
    far: 32,
    bareFar: true,
    to: [70, 190, 1200],
    leafFx: { flut: 0.06 },
  });
}

/** Flowers for hedges and walls: a papery cloud of colour with arching canes. tone: 'magenta' | 'coral' | 'white' | 'violet' (default by seed). */
export function bougainvillea(seed = 0, { tone, size = 1 } = {}) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [2.5, 3.1, 1.9, 2.7][k] * size,
    R = [1.7, 1.6, 1.9, 2.1][k] * size,
    T = {
      magenta: ['#5c0a3c', '#c2185f', '#f0458c', '#ff8fb8'],
      coral: ['#7a1f1c', '#e04a2c', '#ff7a4a', '#ffb288'],
      white: ['#8f7d8c', '#dccdd2', '#f6ece8', '#fffaf4'],
      violet: ['#3a1560', '#7f2ea8', '#b45cd8', '#dda2f2'],
    },
    bloom = ramp(...T[tone || ['magenta', 'coral', 'violet', 'white'][k]]),
    leaf = ramp('#1f3a1c', '#3f6a2c', '#74923e'),
    n = 19;
  const pts = Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 1.3,
      q = Math.sqrt(1 - y * y),
      a = i * 2.39996 + r.range(-0.2, 0.2),
      d = V(Math.cos(a) * q, y, Math.sin(a) * q),
      b = r.range(0.62, 0.84);
    return { d, c: V(d.x * R * b, H * 0.34 + d.y * H * (d.y > 0 ? 0.5 : 0.62), d.z * R * b) };
  });
  const canes = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU + r.range(-0.3, 0.3),
      l = R * r.range(0.9, 1.25),
      h = H * r.range(0.66, 0.96);
    return curve(
      [
        V(Math.cos(a) * R * 0.45, H * 0.6, Math.sin(a) * R * 0.45),
        V(Math.cos(a) * l * 0.8, h, Math.sin(a) * l * 0.8),
        V(Math.cos(a) * l * 1.06, h * 0.82, Math.sin(a) * l * 1.06),
        V(Math.cos(a) * l * 1.2, h * 0.5, Math.sin(a) * l * 1.2),
      ],
      5,
    );
  });
  return tree('bougainvillea', {
    r,
    H,
    sway: 0.12,
    limbs: canes.map(p => ({ pts: p, r0: 0.022, r1: 0.012, lvl: 0, set: [p.at(-1)] })),
    seated: true,
    limbFlare: 1,
    rBase: 0.09,
    rTop: 0.05,
    sides: 5,
    trunk: [V(0, -0.1, 0), V(0.05, H * 0.3, 0), V(0, H * 0.5, 0)],
    tufts: pts.map(({ d, c }) => ({ c, q: 0.3, r: R * 0.37 * r.range(0.8, 1.25), up: V(d.x, d.y + 0.35, d.z).normalize(), id: r.int(1, 900) })),
    foliage: {
      n: 27,
      flat: 0.8,
      heart: 0.6,
      len: [0.5, 0.85],
      w: [0.32, 0.48],
      rough: 0.5,
      wide: 0.64,
      tone: (c, i, t) => (i % 9 === 4 || i % 13 === 7 ? leaf(t * 0.9) : c),
    },
    heart: V(0, H * 0.3, 0),
    bark: ramp('#3a2f28', '#75624f', '#9a8468'),
    leaf: bloom,
    dark: [0.42, 0.34, 0.46],
    leafFx: { tint: 0.15 },
    far: 19,
    farSize: 1.14,
    thinLimbs: true,
    to: [50, 130, 500],
    base: 0.5,
    extra: (m, L, jr) => {
      if (L === 2) return;
      m.set({ leaf: 1, tint: 0.15, flut: 0.05 });
      for (const c of canes)
        for (let i = 1; i < c.length; i++) {
          const T = V()
              .copy(c[i])
              .sub(c[i - 1])
              .normalize(),
            B = V()
              .crossVectors(T, V(0, 1, 0))
              .normalize(),
            U = V().crossVectors(B, T);
          for (let j = 0; j < (L ? 2 : 6); j++) {
            const o = c[i - 1].clone().lerp(c[i], jr()),
              a = jr.range(-1, 1) * 1.9,
              d = T.clone()
                .multiplyScalar(0.75)
                .addScaledVector(U, Math.cos(a) * 0.7)
                .addScaledVector(B, Math.sin(a) * 0.7)
                .normalize(),
              N = V(d.x * 0.4, 1, d.z * 0.4).normalize(),
              s = V().crossVectors(N, d).normalize().addScaledVector(U, jr.range(-0.4, 0.4)).normalize();
            m.leafy(
              o,
              d,
              s,
              jr.range(0.2, 0.34) * (L ? 1.7 : 1) * size,
              jr.range(0.13, 0.2) * (L ? 1.7 : 1) * size,
              bloom(0.3 + jr() * 0.25),
              bloom(0.6 + jr() * 0.35),
              N,
              0.06,
              0.15,
              0.5,
            );
          }
        }
    },
    more: { trunk: R * 0.5 },
  });
}

/** Frangipani: fat blunt fingers, a ruff of leaves at each, and white stars with yellow hearts. */
export function frangipani(seed = 0) {
  const r = toRng(seed),
    k = pick4(seed, r),
    H = [4.1, 3.4, 4.7, 3.7][k],
    limbs = [],
    ends = [],
    bare = k === 3,
    skin = ramp('#5a524e', '#93897f', '#c2b8aa'),
    leaf = ramp('#1f4a22', '#417a2f', '#86ad48'),
    petal = k === 1 ? ['#ffb52e', '#ff8fb0', '#ffd0dc'] : ['#ffb41f', '#fff3cf', '#ffffff'],
    F = petal.map(lin);
  const fork = (p, d, l, w, lvl, from = p) => {
    const e = p
      .clone()
      .addScaledVector(d, l)
      .add(V(0, l * 0.12, 0));
    if (lvl === 1) from = e;
    limbs.push({
      P: curve(
        [
          p,
          p
            .clone()
            .lerp(e, 0.5)
            .add(V(d.x * 0.06 * l, -0.05 * l, d.z * 0.06 * l)),
          e,
        ],
        3,
      ),
      w,
      lvl,
    });
    if (lvl === 3) return ends.push({ p: e, d, from });
    const m = lvl === 1 && r() < 0.4 ? 2 : 3 - (lvl === 0 ? 0 : r() < 0.35 ? 1 : 0),
      a = r() * TAU;
    for (let i = 0; i < m; i++) {
      const b = a + (i / m) * TAU,
        q = d
          .clone()
          .multiplyScalar(0.75)
          .add(V(Math.cos(b) * 0.72, 0.32, Math.sin(b) * 0.72))
          .normalize();
      q.y = Math.max(q.y, 0.22);
      fork(e, q.normalize(), l * r.range(0.66, 0.82), w * 0.72, lvl + 1, from);
    }
  };
  fork(V(0, -0.15, 0), V(r.range(-0.12, 0.12), 1, r.range(-0.12, 0.12)).normalize(), H * 0.34, 0.15, 0);
  const top = Math.max(...ends.map(e => e.p.y));
  const mesh = L => {
    const m = new Grow((x, y) => 0.07 * Math.pow(sat(y / top), 2)),
      q = toRng(5);
    m.set({ tint: 0.2, gloss: 0.1 });
    for (const l of limbs) {
      if (L === 2 && l.lvl > 1) continue;
      m.limb(L ? [l.P[0], l.P.at(-1)] : l.P, t => l.w * lerp(1, 0.84, t) * (1 + (l.lvl ? 0 : 0.5 * Math.exp(-t * 6))) * (L === 2 ? 1.2 : 1), {
        sides: [6, 4, 3][L],
        color: (u, v, p, n) => skin(0.4 + n.y * 0.25 + NZ.n3(p.x * 5, p.y * 5, p.z * 5) * 0.3),
        cap: L ? -1 : l.w * 0.6,
      });
    }
    for (const [i, { p, d, from }] of ends.entries()) {
      if (L === 2) {
        if (i > 17) continue;
        m.set({ tint: 0.2 });
        sliver(m, from, p, 0.09, skin(0.45), i);
        m.set({ leaf: 1, tint: 0.3 });
        const hue = bare && i % 3 ? mix(skin(0.5), F[1], 0.25) : null,
          z = hue ? 0.45 : 1,
          c = m.v(p.clone().add(V(0, 0.4 * z, 0)), V(0, 1, 0), hue || mix(leaf(0.7), F[1], i % 3 ? 0.05 : 0.5)),
          R = [0, 1, 2, 3].map(j => {
            const a = (j / 4) * TAU + i,
              w = V(Math.cos(a), 0, Math.sin(a));
            return m.v(
              p
                .clone()
                .addScaledVector(w, 0.52 * z)
                .add(V(0, (-0.06 + (j % 2) * 0.16) * z, 0)),
              w.setY(0.6).normalize(),
              hue || leaf(0.42),
            );
          });
        for (let j = 0; j < 4; j++) m.tri(c, R[(j + 1) % 4], R[j]);
        continue;
      }
      const u = d
          .clone()
          .add(V(0, 0.9, 0))
          .normalize(),
        s = V()
          .crossVectors(u, V(0.3, 0, 1))
          .normalize(),
        t = V().crossVectors(u, s);
      if (!bare || i % 3 === 0) {
        m.set({ leaf: 1, tint: 0.35, gloss: 0.35, flut: 0.03 });
        const N = L ? 5 : 9;
        for (let j = 0; j < N; j++) {
          const a = j * 2.39996 + i,
            w = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)),
            e = w
              .clone()
              .addScaledVector(u, lerp(0.75, 0.05, j / N))
              .normalize(),
            sd = V().crossVectors(u, e).normalize(),
            v = q.range(-0.12, 0.15);
          m.leafy(
            p.clone().addScaledVector(e, 0.05),
            e,
            sd,
            q.range(0.42, 0.6) * (L ? 1.15 : 1),
            0.18 * (L ? 1.3 : 1),
            leaf(0.3 + v),
            leaf(0.62 + v),
            u.clone().addScaledVector(w, 0.35).normalize(),
            0.05,
            0.16,
            0.58,
          );
        }
      }
      if (L ? i % 2 === 0 : (i * 5) % 7 < 5)
        for (let f = 0; f < (L ? 1 : 3); f++) {
          const a = f * 2.1 + i,
            o = p
              .clone()
              .addScaledVector(u, 0.16 + f * 0.03)
              .addScaledVector(s, Math.cos(a) * 0.12)
              .addScaledVector(t, Math.sin(a) * 0.12),
            un = u
              .clone()
              .addScaledVector(s, Math.cos(a) * 0.5)
              .addScaledVector(t, Math.sin(a) * 0.5)
              .normalize(),
            sx = V()
              .crossVectors(un, V(0.2, 0.1, 1))
              .normalize(),
            tx = V().crossVectors(un, sx),
            R = 0.1 * (L ? 2.4 : 1);
          m.set({ leaf: 0.6, glow: 0.04 });
          const c = m.v(o, un, F[0], 0.03);
          for (let j = 0; j < 5; j++) {
            const b = (j / 5) * TAU,
              at = (g, k) =>
                o
                  .clone()
                  .addScaledVector(sx, Math.cos(g) * R * k)
                  .addScaledVector(tx, Math.sin(g) * R * k)
                  .addScaledVector(un, k * 0.012),
              x = m.v(at(b - 0.5, 0.86), un, F[1], 0.03),
              y = m.v(at(b + 0.42, 1), un, F[2], 0.03);
            m.tri(c, x, y);
          }
        }
    }
    if (L < 1) {
      m.set({ leaf: 0.3 });
      for (let i = 0; i < 14; i++) {
        const a = q() * TAU,
          d = Math.sqrt(q()) * H * 0.5,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          c = m.v(V(x, 0.03, z), V(0, 1, 0), F[0]);
        for (let j = 0; j < 5; j++) {
          const b = (j / 5) * TAU + a;
          m.tri(
            c,
            m.v(V(x + Math.cos(b + 0.45) * 0.09, 0.025, z + Math.sin(b + 0.45) * 0.09), V(0, 1, 0), F[2]),
            m.v(V(x + Math.cos(b - 0.5) * 0.08, 0.02, z + Math.sin(b - 0.5) * 0.08), V(0, 1, 0), F[1]),
          );
        }
      }
    }
    return m;
  };
  const lods = [mesh(0), mesh(1), mesh(2)];
  skylight(
    lods,
    (c, sky, p, nn, lf) =>
      lf > 0.2 ? wash(c, sky, [0.4, 0.48, 0.46], 1.3) : mul(wash(c, sky, [0.46, 0.42, 0.5], 1.35), 0.64 + 0.36 * smooth(-0.1, 0.8, p.y)),
    { leafy: 0.4 },
  );
  return finish('frangipani', lods, [45, 120, 500], { trunk: 0.2 });
}
