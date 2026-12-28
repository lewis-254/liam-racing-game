// Portraits: the whole cast drawn in code as flat, poster-like SVG. portrait(id, mood, { size, bg, zoom, live }) returns an inline <svg> string.
// How it works: every shape is a list of points ('x y, x y!, ...' where ! marks a sharp corner) run through a spline. Points pass through a
// "warp" on their way out, so a mood can really turn, tilt and drop the head, lift the cheeks and shrug the shoulders, not only swap the mouth.
let serial = 0;
const { sin, cos, exp, hypot, sqrt, max, min, abs, PI, round, floor } = Math;
const F = n => round(n * 10) / 10 || 0;
const mixN = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, v) => {
  const t = max(0, min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) =>
  '#' +
  [1, 3, 5]
    .map(i =>
      round(mixN(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

// ---------------------------------------------------------------- pen
const seen = new Map();
/** '10 20, 30 40!' or [[10,20],[30,40,1]] -> [{x,y,c}] */
function read(s) {
  if (typeof s !== 'string') return s.map(p => (Array.isArray(p) ? { x: p[0], y: p[1], c: !!p[2] } : p));
  let r = seen.get(s);
  if (!r) {
    r = s
      .trim()
      .split(/\s*,\s*/)
      .filter(Boolean)
      .map(t => {
        const c = t.endsWith('!'),
          [x, y] = (c ? t.slice(0, -1) : t).trim().split(/\s+/).map(Number);
        return { x, y, c };
      });
    seen.set(s, r);
  }
  return r;
}
/** Centripetal Catmull-Rom through the points, as cubic Beziers. Corners break the tangent; a corner next to a smooth point gets a circular arc. */
function curves(P, closed) {
  const n = P.length,
    m = closed ? n : n - 1,
    out = [];
  for (let i = 0; i < m; i++) {
    const a = P[i],
      b = P[(i + 1) % n],
      p = a.c || (!closed && !i) ? null : P[(i - 1 + n) % n],
      q = b.c || (!closed && i === m - 1) ? null : P[(i + 2) % n];
    const D = hypot(b.x - a.x, b.y - a.y) || 1e-6,
      S = sqrt(D);
    let c1 = null,
      c2 = null;
    if (p) {
      const d = hypot(a.x - p.x, a.y - p.y) || 1e-6,
        s = sqrt(d),
        k = 2 * d + 3 * s * S + D,
        w = 3 * s * (s + S);
      c1 = { x: (d * b.x - D * p.x + k * a.x) / w, y: (d * b.y - D * p.y + k * a.y) / w };
    }
    if (q) {
      const d = hypot(q.x - b.x, q.y - b.y) || 1e-6,
        s = sqrt(d),
        k = 2 * d + 3 * s * S + D,
        w = 3 * s * (s + S);
      c2 = { x: (d * a.x - D * q.x + k * b.x) / w, y: (d * a.y - D * q.y + k * b.y) / w };
    }
    if (!c1 !== !c2) {
      const ux = (b.x - a.x) / D,
        uy = (b.y - a.y) / D,
        e = c1 ? a : b,
        c = c1 || c2,
        vx = c.x - e.x,
        vy = c.y - e.y,
        g = 2 * (vx * ux + vy * uy),
        r = { x: (c1 ? b : a).x + vx - g * ux, y: (c1 ? b : a).y + vy - g * uy };
      if (c1) c2 = r;
      else c1 = r;
    }
    out.push([a, c1, c2, b]);
  }
  return out;
}
// Path data in relative coordinates, one decimal, no spare spaces: these strings are parsed on phones.
const N10 = v => {
  const t = String(v / 10);
  return t.startsWith('0.') ? t.slice(1) : t.startsWith('-0.') ? '-' + t.slice(2) : t;
};
const run = L => {
  let s = '';
  for (const v of L) {
    const t = N10(v);
    s += s && t[0] !== '-' ? ' ' + t : t;
  }
  return s;
};
const T10 = n => round(n * 10) || 0;
const toD = (P, closed) => {
  if (!P.length) return '';
  let x = T10(P[0].x),
    y = T10(P[0].y),
    d = `M${run([x, y])}`,
    op = '';
  for (const [, c1, c2, b] of curves(P, closed)) {
    const X = T10(b.x),
      Y = T10(b.y),
      L = c1 ? [T10(c1.x) - x, T10(c1.y) - y, T10(c2.x) - x, T10(c2.y) - y, X - x, Y - y] : [X - x, Y - y],
      k = c1 ? 'c' : 'l',
      t = run(L);
    d += op === k ? (t[0] === '-' ? t : ' ' + t) : k + t;
    op = k;
    x = X;
    y = Y;
  }
  return closed ? d + 'Z' : d;
};
const bez = ([a, c, e, b], t) => {
  if (!c) return { x: mixN(a.x, b.x, t), y: mixN(a.y, b.y, t) };
  const u = 1 - t,
    i = u * u * u,
    j = 3 * u * u * t,
    k = 3 * u * t * t,
    l = t * t * t;
  return { x: i * a.x + j * c.x + k * e.x + l * b.x, y: i * a.y + j * c.y + k * e.y + l * b.y };
};
/** Evenly spaced points along a spline: [{x, y, nx, ny, t}] */
function walk(P, n, closed = false) {
  const cs = curves(P, closed),
    L = [];
  let len = 0,
    prev = null;
  for (const c of cs)
    for (let i = L.length ? 1 : 0; i <= 10; i++) {
      const p = bez(c, i / 10);
      if (prev) len += hypot(p.x - prev.x, p.y - prev.y);
      L.push({ x: p.x, y: p.y, l: len });
      prev = p;
    }
  const out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (closed ? n : n - 1) : 0,
      s = t * len;
    while (j < L.length - 2 && L[j + 1].l < s) j++;
    const a = L[j],
      b = L[j + 1] || a,
      f = b.l > a.l ? (s - a.l) / (b.l - a.l) : 0,
      g = L[max(0, j - 1)],
      h = L[min(L.length - 1, j + 2)],
      tx = h.x - g.x,
      ty = h.y - g.y,
      q = hypot(tx, ty) || 1;
    out.push({ x: mixN(a.x, b.x, f), y: mixN(a.y, b.y, f), nx: -ty / q, ny: tx / q, t });
  }
  out.len = len;
  return out;
}
/** Width along a stroke: number = thin-thick-thin, [a, m, b] = start, middle, end, or a function of 0..1. */
const wide = w =>
  typeof w === 'function'
    ? w
    : Array.isArray(w)
      ? t => (t < 0.5 ? mixN(w[0], w[1], sin(t * PI)) : mixN(w[2], w[1], sin(t * PI)))
      : t => w * sin(t * PI) ** 0.8;

class Art {
  constructor(u) {
    this.u = u;
    this.live = 0;
    this.moves = false;
    this.speaking = false;
    this.n = 0;
    this.s = '';
    this.defs = '';
    this.w = null;
  }
  key() {
    return this.u + (this.n++).toString(36);
  }
  P(p) {
    const w = this.w;
    return read(p).map(q => {
      if (!w) return q;
      const r = w(q.x, q.y);
      return { x: r[0], y: r[1], c: q.c };
    });
  }
  /** Draw fn through a warp (x, y) -> [x, y]. */
  through(w, fn) {
    const o = this.w;
    this.w = w;
    fn(this);
    this.w = o;
    return this;
  }
  raw(s) {
    this.s += s;
    return this;
  }
  fill(col, p, op) {
    return this.raw(`<path d="${toD(this.P(p), true)}" fill="${col}"${op === undefined ? '' : ` opacity="${op}"`}/>`);
  }
  line(col, w, p, x = '') {
    return this.raw(
      `<path d="${toD(this.P(p), false)}" fill="none" stroke="${col}" stroke-width="${F(w)}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`,
    );
  }
  ring(col, w, p) {
    return this.raw(`<path d="${toD(this.P(p), true)}" fill="none" stroke="${col}" stroke-width="${F(w)}" stroke-linejoin="round"/>`);
  }
  /** One confident brush stroke with a changing width. soft: round off the start. */
  brush(col, w, p, op, soft) {
    const P = this.P(p),
      f = wide(w),
      n = min(15, max(4, P.length, round(walk(P, 2).len / 9))),
      W = walk(P, n),
      A = [],
      B = [];
    W.forEach((q, i) => {
      const h = f(q.t) / 2,
        e = (i === 0 && !soft) || i === n - 1;
      A.push({ x: q.x + q.nx * h, y: q.y + q.ny * h, c: e });
      if (!(e && h < 0.3)) B.unshift({ x: q.x - q.nx * h, y: q.y - q.ny * h, c: e });
    });
    return this.raw(`<path d="${toD(A.concat(B), true)}" fill="${col}"${op === undefined ? '' : ` opacity="${op}"`}/>`);
  }
  /** Everything fn draws stays inside the shape. */
  clip(p, fn) {
    const k = this.key();
    this.defs += `<clipPath id="${k}"><path d="${toD(this.P(p), true)}"/></clipPath>`;
    this.raw(`<g clip-path="url(#${k})">`);
    fn(this);
    return this.raw('</g>');
  }
  /** A flat form with its tones clipped to it. */
  form(col, p, fn) {
    this.fill(col, p);
    return fn ? this.clip(p, fn) : this;
  }
  dot(col, x, y, r, op) {
    const q = this.w ? this.w(x, y) : [x, y];
    return this.raw(`<circle cx="${F(q[0])}" cy="${F(q[1])}" r="${F(r)}" fill="${col}"${op === undefined ? '' : ` opacity="${op}"`}/>`);
  }
  ovalD(x, y, rx, ry, rot = 0) {
    const w = this.w || ((a, b) => [a, b]),
      k = (rot * PI) / 180,
      [cx, cy] = w(x, y),
      A = w(x + cos(k) * rx, y + sin(k) * rx),
      B = w(x - sin(k) * ry, y + cos(k) * ry),
      a = [A[0] - cx, A[1] - cy],
      b = [B[0] - cx, B[1] - cy],
      z = 0.5523,
      p = (u, v) => `${F(cx + a[0] * u + b[0] * v)} ${F(cy + a[1] * u + b[1] * v)}`;
    return `M${p(1, 0)}C${p(1, z)} ${p(z, 1)} ${p(0, 1)}C${p(-z, 1)} ${p(-1, z)} ${p(-1, 0)}C${p(-1, -z)} ${p(-z, -1)} ${p(0, -1)}C${p(z, -1)} ${p(1, -z)} ${p(1, 0)}Z`;
  }
  oval(col, x, y, rx, ry, rot, op) {
    return this.raw(`<path d="${this.ovalD(x, y, rx, ry, rot)}" fill="${col}"${op === undefined ? '' : ` opacity="${op}"`}/>`);
  }
  hoop(col, w, x, y, rx, ry, rot) {
    return this.raw(`<path d="${this.ovalD(x, y, rx, ry, rot)}" fill="none" stroke="${col}" stroke-width="${F(w)}"/>`);
  }
  clipOval(x, y, rx, ry, rot, fn) {
    const k = this.key();
    this.defs += `<clipPath id="${k}"><path d="${this.ovalD(x, y, rx, ry, rot)}"/></clipPath>`;
    this.raw(`<g clip-path="url(#${k})">`);
    fn(this);
    return this.raw('</g>');
  }
  /** On a live portrait, keep what fn draws gently turning about a pivot. deg: a list of angles, s: seconds, times: when. Otherwise just draw it. */
  sway(at, deg, s, fn, times) {
    if (!this.moves) {
      fn(this);
      return this;
    }
    const [x, y] = this.w ? this.w(...at) : at,
      n = deg.length;
    this.raw(
      `<g><animateTransform attributeName="transform" type="rotate" dur="${s}s" repeatCount="indefinite" calcMode="spline" values="${deg.map(d => `${d} ${F(x)} ${F(y)}`).join(';')}" keyTimes="${(times || deg.map((_, i) => round((i / (n - 1)) * 100) / 100)).join(';')}" keySplines="${Array(
        n - 1,
      )
        .fill('.4 0 .6 1')
        .join(';')}"/>`,
    );
    fn(this);
    return this.raw('</g>');
  }
  /** A plait: a dark rope of slanted lobes that catch the light on one side (lit: -1 left of travel, 1 right, 0 none). w: [start, end] widths. */
  plait(p, w, dark, mid, light, lit = -1) {
    const P = this.P(p),
      len = walk(P, 2).len,
      h0 = (w[0] + w[1]) / 4,
      n = max(4, round(len / (h0 * 0.72))),
      W = walk(P, n),
      o = this.w;
    let A = '',
      B = '';
    this.w = null;
    this.brush(dark, t => mixN(w[0], w[1], t), P);
    this.w = o;
    W.forEach((q, i) => {
      if (i > n - 2) return;
      const s = i % 2 ? 1 : -1,
        h = mixN(w[0], w[1], q.t) / 2,
        tx = q.ny,
        ty = -q.nx,
        at = ([u, v]) => [q.x + tx * u * h + q.nx * s * v * h, q.y + ty * u * h + q.ny * s * v * h];
      const lobe = l => {
        const Q = l.map(at).map(p => p.map(T10)),
          b = Q[0],
          e = Q[3],
          d = (p, o) => [p[0] - o[0], p[1] - o[1]];
        return `M${run(b)}c${run([Q[1], Q[2], e].flatMap(p => d(p, b)))}${(t => (t[0] === '-' ? t : ' ' + t))(run([Q[4], Q[5], b].flatMap(p => d(p, e))))}Z`;
      };
      A += lobe([
        [-0.85, 0.5],
        [-0.3, 1.3],
        [0.75, 1.15],
        [1.25, -0.1],
        [0.5, 0.05],
        [-0.4, 0.2],
      ]);
      if (s === lit)
        B += lobe([
          [-0.55, 0.62],
          [-0.1, 1.05],
          [0.5, 0.95],
          [0.85, 0.24],
          [0.4, 0.36],
          [-0.1, 0.46],
        ]);
    });
    return this.raw(`<path d="${A}" fill="${mid}"/>${B && light ? `<path d="${B}" fill="${light}"/>` : ''}`);
  }
  /** A cuff and a tuft on the end of a plait. */
  tip(p, w, cuff, tuft) {
    const W = walk(this.P(p), 24),
      e = W[23],
      q = W[21],
      l = hypot(e.x - q.x, e.y - q.y) || 1,
      u = (e.x - q.x) / l,
      v = (e.y - q.y) / l,
      o = this.w,
      at = (k, s = 0) => [e.x + u * k - v * s, e.y + v * k + u * s];
    this.w = null;
    if (tuft)
      this.fill(tuft, [[...at(0, -w * 0.42), 1], at(w * 0.9, -w * 0.62), [...at(w * 2.4, w * 0.1), 1], at(w, w * 0.56), [...at(0, w * 0.42), 1]]);
    this.fill(cuff, [
      [...at(-w * 0.5, -w * 0.66), 1],
      [...at(w * 0.35, -w * 0.66), 1],
      [...at(w * 0.35, w * 0.66), 1],
      [...at(-w * 0.5, w * 0.66), 1],
    ]);
    this.w = o;
    return this;
  }
  /** Beads threaded on a line. */
  beads(cols, r, p, gap = 2.1) {
    const P = this.P(p),
      n = max(2, round(walk(P, 2).len / (r * gap)) + 1),
      o = this.w;
    this.w = null;
    walk(P, n).forEach((q, i) => this.dot(cols[i % cols.length], q.x, q.y, r));
    this.w = o;
    return this;
  }
}

// ---------------------------------------------------------------- rig
// A mood is a body, not a mouth: roll/yaw/pitch turn the head, smile lifts the cheeks, jaw drops the chin, lift/droop/tilt move the shoulders.
const REST = {
  roll: 0,
  yaw: 0,
  pitch: 0,
  dx: 0,
  dy: 0,
  smile: 0,
  jaw: 0,
  lid: 0,
  low: 0,
  arc: 0,
  wide: 1,
  slant: 0,
  brow: [0, 0, 0],
  pinch: 0,
  gx: 0,
  gy: 0,
  mouth: 'rest',
  lift: 0,
  droop: 0,
  tilt: 0,
  lines: 0,
};
const POSES = {
  neutral: {},
  warm: { roll: -3, pitch: 1, smile: 0.6, lid: 0.16, low: 0.42, brow: [-1, -4, -2], mouth: 'smile', lift: 2, tilt: -1 },
  laugh: { roll: -7, pitch: -6, dy: -3, smile: 1, lid: 1, low: 1, arc: 1, brow: [-5, -9, -5], jaw: 15, mouth: 'laugh', lift: -8, tilt: 2 },
  stern: { roll: 1, pitch: 4, dy: 3, lid: 0.26, low: 0.22, slant: 0.55, brow: [7, 1, -4], pinch: 4, mouth: 'stern', lift: 2, lines: -0.4 },
  sad: { roll: 5, pitch: 7, dy: 7, lid: 0.34, slant: -0.55, brow: [-8, 0, 5], pinch: 2, gy: 0.3, mouth: 'sad', lift: 6, droop: 10, lines: 0.5 },
  shock: { roll: 2, pitch: -5, dy: -5, wide: 1.26, low: -0.2, brow: [-11, -14, -9], jaw: 11, mouth: 'oh', lift: -10, lines: 1 },
};
/** f: { c: [x, y] centre of the head ball, r: [rx, ry], nose: [x, y], mouth: y, neck: [x, y] pivot, cheeks: [[x, y], ...] } -> the warps every layer of a figure is drawn through. */
function rig(r, f) {
  const k = (r.roll * PI) / 180,
    co = cos(k),
    si = sin(k),
    [px, py] = f.neck,
    t = (r.tilt * PI) / 180,
    tc = cos(t),
    ts = sin(t);
  const spin = (x, y) => [px + (x - px) * co - (y - py) * si + r.dx, py + (x - px) * si + (y - py) * co + r.dy];
  const depth = (x, y) =>
    sqrt(max(0, 1 - ((x - f.c[0]) / f.r[0]) ** 2 - ((y - f.c[1]) / f.r[1]) ** 2)) +
    0.4 * exp(-(((x - f.nose[0]) / 20) ** 2 + ((y - f.nose[1]) / 24) ** 2));
  const make =
    (jaw, cheek, lag = 0) =>
    (x, y) => {
      let X = x,
        Y = y;
      if (cheek && r.smile)
        for (const [cx, cy, s = 24] of f.cheeks) {
          const g = r.smile * exp(-(((x - cx) / s) ** 2 + ((y - cy) / s) ** 2));
          Y -= 6 * g;
          X += (cx < f.nose[0] ? -2.5 : 2.5) * g;
        }
      if (jaw && r.jaw) {
        const j = ramp(f.mouth - 8, f.mouth + 14, y);
        Y += r.jaw * j;
        X += (f.nose[0] - x) * 0.05 * j;
      }
      const D = depth(x, y) - lag;
      return spin(X + r.yaw * D, Y + r.pitch * D);
    };
  const body = (x, y) => {
    const u = (x - 200) / 200,
      Y = y + r.lift + r.droop * u * u,
      X = x - (r.droop ? u * r.droop * 0.8 : 0);
    return [200 + (X - 200) * tc - (Y - 420) * ts, 420 + (X - 200) * ts + (Y - 420) * tc];
  };
  const stiff = (x, y) => {
    const Y = y + r.lift + r.droop * 0.25;
    return [200 + (x - 200) * tc - (Y - 420) * ts, 420 + (x - 200) * ts + (Y - 420) * tc];
  };
  const head = make(false, false);
  return {
    r,
    face: make(true, true),
    fixed: make(false, true),
    head,
    back: make(false, false, 0.6),
    body,
    stiff,
    blend: (y0, y1) => (x, y) => {
      const h = ramp(y1, y0, y),
        A = head(x, y),
        B = body(x, y);
      return [mixN(B[0], A[0], h), mixN(B[1], A[1], h)];
    },
  };
}

/** An eye on its own axis. e: { i, o: corners, up, lo: heights, ut: where the top peaks, r: iris, fold: lid height, lash: [a, m, b], wing } c: { white, veil, iris, glow, lash, lid, crease, under, lite } */
function lids(a, r, e, c) {
  const dx = e.o[0] - e.i[0],
    dy = e.o[1] - e.i[1],
    L = hypot(dx, dy);
  let nx = dy / L,
    ny = -dx / L;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const at = (u, v) => [e.i[0] + dx * u + nx * v, e.i[1] + dy * u + ny * v],
    ut = e.ut ?? 0.42,
    lt = e.lt ?? 0.56,
    U = [0, 0.15, ut, 0.76, 1],
    B = [0, 0.62, 1, e.tail ?? 0.66, 0],
    V = [1, 0.8, lt, 0.26, 0],
    D = [0, 0.7, 1, 0.6, 0];
  const lid = max(0, min(1, r.lid + (e.lid || 0) * (1 - r.lid))),
    low = r.low,
    shut = u => (r.arc ? e.up * 0.62 * r.arc : -e.lo * 0.5 * (1 - r.arc)) * sin(PI * min(1, max(0, u)));
  const sl = u => 1 - (r.slant > 0 ? r.slant * (1 - u) * 0.62 : -r.slant * u * 0.62);
  const top = U.map((u, i) => mixN(e.up * B[i] * r.wide * sl(u), shut(u), lid)),
    bot = V.map((u, i) => mixN(-e.lo * D[i], shut(u), max(0, low)) - (low < 0 ? -low * e.lo * D[i] : 0));
  const TOP = U.map((u, i) => at(u, top[i])),
    BOT = V.map((u, i) => at(u, bot[i]));
  TOP[0][2] = TOP[4][2] = 1;
  const open = top[2] - bot[2],
    crease = U.map((u, i) =>
      at(
        mixN(u, 0.5, i % 4 ? 0 : -0.04),
        max(
          top[i] + (i % 4 ? 1.2 : 0),
          (e.up * B[i] * mixN(1, r.wide, 0.6) + (i % 4 ? e.fold * [0, 0.7, 1, 1, 0][i] : 0)) * (1 - 0.14 * lid) * mixN(1, sl(u), 0.6),
        ),
      ),
    );
  crease[0][2] = crease[4][2] = 1;
  a.fill(open > 3.2 ? c.lid : mix(c.lid, '#FFC48A', 0.2), crease.concat(TOP.slice(1, 4).reverse()));
  if (open > 3.2) {
    const eyeS = TOP.concat(BOT.slice(1, 4));
    a.fill(c.white, eyeS);
    a.clip(eyeS, () => {
      const g = at(0.5 + r.gx * 0.22 + (e.gaze || 0), mixN(top[2], bot[2], 0.5) + (e.sit ?? 1) - r.gy * 4),
        R = e.r;
      a.dot(c.iris, g[0], g[1], R);
      a.fill(c.glow, [
        [g[0] - R * 0.72, g[1] + R * 0.2],
        [g[0], g[1] + R * 0.36],
        [g[0] + R * 0.72, g[1] + R * 0.2],
        [g[0] + R * 0.5, g[1] + R * 0.7],
        [g[0], g[1] + R * 0.88],
        [g[0] - R * 0.5, g[1] + R * 0.7],
      ]);
      a.dot(c.pupil || '#120609', g[0], g[1] + R * 0.04, R * 0.5);
      a.fill(
        c.veil,
        TOP.concat(
          U.map((u, i) => at(u, top[i] - open * [0, 0.2, 0.26, 0.24, 0][i]))
            .slice(1, 4)
            .reverse(),
        ),
        0.55,
      );
      a.dot(c.lite || '#FFF8EA', g[0] - R * 0.34, g[1] - R * 0.34, R * 0.27);
      a.dot(c.lite || '#FFF8EA', g[0] + R * 0.36, g[1] + R * 0.42, R * 0.12, 0.75);
    });
    a.brush(
      c.under,
      [0.2, e.uw || 1.7, 0.2],
      BOT.slice(0, 4).map(p => [p[0], p[1]]),
    );
  }
  if (e.crease !== 0)
    a.brush(
      c.crease,
      [0.3, e.crease || 1.8, 0.3],
      crease.map(p => [p[0], p[1]]),
    );
  // the lash line: heavy where the lid turns, drawn to a point past the outer corner
  const k = e.lash,
    wx = e.wing ?? 0.04,
    wy = (e.flick || 0) * (1 - 0.5 * lid),
    up = [0.4, 0.62, 1, 1.12],
    tip = at(1 + wx, top[4] + wy);
  a.fill(c.lash, [
    [...TOP[0].slice(0, 2), 1],
    ...TOP.slice(1, 4).map(p => [p[0], p[1]]),
    [...at(1, top[4] - 0.3), 1],
    [...tip, 1],
    ...[3, 2, 1].map(i => at(U[i] + (i === 3 ? 0.04 : 0), top[i] + k * up[i])),
  ]);
  if (open <= 3.2 && e.lashes)
    for (const u of [0.7, 0.86, 1]) {
      const v = shut(u) + 0.6;
      a.brush(c.lash, [2.4, 1.7, 0.1], [at(u, v), at(u + 0.06, v + 0.4), at(u + 0.14, v + 2.6)]);
    }
}
// A live eye is three drawings, open, half and shut, taking turns: a blink, soon another, then a long look.
const BEAT = [0, 0.3, 0.307, 0.324, 0.331, 0.36, 0.367, 0.384, 0.391, 0.8, 0.807, 0.83, 0.838],
  TURN = 'ohshohshohsho';
const turns = (a, set) => {
  for (const [k, fn] of set) {
    a.raw(
      `<g${k === 'o' ? '' : ' visibility="hidden"'}><animate attributeName="visibility" calcMode="discrete" dur="${a.live}s" repeatCount="indefinite" keyTimes="${BEAT.join(';')}" values="${[...TURN].map(t => (k.includes(t) ? 'visible' : 'hidden')).join(';')}"/>`,
    );
    fn();
    a.raw('</g>');
  }
};
function eye(a, r, e, c) {
  if (!a.live || r.lid > 0.9) return lids(a, r, e, c);
  turns(a, [
    ['o', () => lids(a, r, e, c)],
    ['h', () => lids(a, { ...r, lid: max(0.62, r.lid) }, e, c)],
    ['s', () => lids(a, { ...r, lid: 1, low: 1, arc: 0 }, e, c)],
  ]);
}
/** Brow through inner end, arch and tail. w: widths. side: -1 left on the page, 1 right. */
function brow(a, r, b, side, col) {
  const [i, m, t] = r.brow,
    p = [
      [b.i[0] - side * r.pinch, b.i[1] + i],
      [mixN(b.i[0], b.a[0], 0.5), mixN(b.i[1], b.a[1], 0.62) + (i + m) / 2],
      [b.a[0], b.a[1] + m],
      [mixN(b.a[0], b.t[0], 0.55), mixN(b.a[1], b.t[1], 0.42) + (m + t) / 2],
      [b.t[0], b.t[1] + t],
    ];
  a.brush(col, b.w, p, undefined, true);
  return p;
}
const MOUTHS = {
  rest: {},
  smile: { cx: 5, cy: -5, thin: 0.9 },
  grin: { cx: 7, cy: -7, open: 9, up: 2, teeth: 1, thin: 0.85 },
  laugh: { cx: 7, cy: -9, open: 25, up: 3, teeth: 0.46, tongue: 1, thin: 0.8 },
  stern: { cx: 0, cy: 2.5, arch: 1.5, thin: 0.72 },
  sad: { cx: -3, cy: 4.5, arch: 3.5, thin: 0.95 },
  oh: { cx: -10, cy: 2, open: 16, up: 4, round: 1, thin: 0.92, teeth: 0.1, tongue: 0.6 },
};
/** m: { l, r: corners, c: centre of the line, uh, lh: lip heights, cd: dip of the bow, pk: half width of the bow } c: { u, l, h, line, in, teeth, tongue } */
function mouth(a, r, m, c) {
  const s = { cx: 0, cy: 0, ox: 0, open: 0, up: 0, arch: 0, thin: 1, round: 0, ...MOUTHS[r.mouth], ...(m[r.mouth] || {}) };
  if (!a.live && !a.speaking) return lips(a, m, c, s);
  const said = !s.open
    ? { ...s, cx: s.cx - 8, cy: s.cy * 0.6, open: 12.5, up: 1.2, arch: 0, teeth: 0.26, tongue: 1 }
    : s.open < 12
      ? { ...s, open: s.open + 9, up: s.up + 1, teeth: 0.5, tongue: 0.9 }
      : { ...s, open: s.open * 0.55 };
  if (!a.live) return lips(a, m, c, said);
  // a live mouth has a second drawing for talk() to swap in
  a.raw('<g data-lips="0">');
  lips(a, m, c, s);
  a.raw('</g><g data-lips="1" display="none">');
  lips(a, m, c, said);
  a.raw('</g>');
}
function lips(a, m, c, s) {
  const L = [m.l[0] - s.cx + s.ox, m.l[1] + s.cy],
    R = [m.r[0] + s.cx + s.ox, m.r[1] + s.cy],
    C = [m.c[0], m.c[1] - s.arch],
    uh = m.uh * s.thin,
    lh = m.lh * s.thin,
    pk = m.pk,
    X = (p, t) => mixN(p[0], C[0], t),
    Y = (p, t) => mixN(p[1], C[1], t);
  if (!s.open) {
    const line = [
      L,
      [X(L, 0.3), Y(L, 0.36)],
      [X(L, 0.7), Y(L, 0.74) - 1.1],
      [C[0], C[1] + 0.9],
      [X(R, 0.7), Y(R, 0.74) - 1.1],
      [X(R, 0.3), Y(R, 0.36)],
      R,
    ];
    a.form(
      c.u,
      [
        [...L, 1],
        [X(L, 0.42), Y(L, 0.42) - uh * 0.66],
        [C[0] - pk, C[1] - uh],
        [C[0], C[1] - uh + m.cd],
        [C[0] + pk, C[1] - uh],
        [X(R, 0.42), Y(R, 0.42) - uh * 0.66],
        [...R, 1],
        ...line.slice(1, 6).reverse(),
      ],
      () =>
        c.uh &&
        a.fill(c.uh, [
          [L[0], L[1] - 9],
          [C[0] - pk, C[1] - uh - 2],
          [C[0], C[1] - uh + m.cd - 1],
          [C[0], C[1] - uh + m.cd + 2.4],
          [C[0] - pk, C[1] - uh + 3],
          [X(L, 0.4), Y(L, 0.4) - uh * 0.5],
        ]),
    );
    a.form(
      c.l,
      [
        [...L, 1],
        [X(L, 0.3), Y(L, 0.3) + lh * 0.62],
        [X(L, 0.68), Y(L, 0.72) + lh * 0.97],
        [C[0], C[1] + lh],
        [X(R, 0.68), Y(R, 0.72) + lh * 0.97],
        [X(R, 0.3), Y(R, 0.3) + lh * 0.62],
        [...R, 1],
        ...line.slice(1, 6).reverse(),
      ],
      () =>
        c.h &&
        a.fill(c.h, [
          [X(L, 0.42), Y(L, 0.5) + lh * 0.42],
          [X(L, 0.72), C[1] + lh * 0.3],
          [X(R, 0.9), C[1] + lh * 0.34],
          [X(R, 0.82), C[1] + lh * 0.6],
          [X(L, 0.7), C[1] + lh * 0.68],
        ]),
    );
    a.brush(c.line, [0.8, m.lw || 2.6, 0.8], line);
    for (const [p, d] of [
      [L, -1],
      [R, 1],
    ])
      a.brush(
        c.line,
        [2.4, 2, 0.2],
        [
          [p[0] - d * 1.5, p[1] - 0.4],
          [p[0] + d * 2, p[1] + (s.cy > 1 ? 2.4 : s.cy < -1 ? -2 : 1)],
        ],
      );
    return;
  }
  const T = C[1] - s.up,
    O = s.open,
    bow = s.round ? -O * 0.32 : 0,
    hi = t => T + bow * t,
    b = C[1] + O * 0.86,
    lo = (P, t) => mixN(P[1], b, t);
  const top = s.round
    ? [
        [X(L, 0.22), mixN(L[1], T + bow, 0.62)],
        [X(L, 0.62), T + bow * 0.95],
        [C[0], T + bow],
        [X(R, 0.62), T + bow * 0.95],
        [X(R, 0.22), mixN(R[1], T + bow, 0.62)],
      ]
    : [
        [X(L, 0.3), Y(L, 0.42) - s.up * 0.4],
        [X(L, 0.7), hi(1) - 0.6],
        [C[0], hi(1) + 0.6],
        [X(R, 0.7), hi(1) - 0.6],
        [X(R, 0.3), Y(R, 0.42) - s.up * 0.4],
      ];
  const bot = [
      [X(R, 0.14), lo(R, 0.5)],
      [X(R, 0.48), lo(R, 0.9)],
      [C[0], b],
      [X(L, 0.48), lo(L, 0.9)],
      [X(L, 0.14), lo(L, 0.5)],
    ],
    hole = [[...L, s.round ? 0 : 1], ...top, [...R, s.round ? 0 : 1], ...bot];
  const lowOut = [
    [...R, 1],
    [X(R, 0.1) + 1.5, lo(R, 0.5) + lh * 0.45],
    [X(R, 0.46), lo(R, 0.92) + lh * 0.72],
    [C[0], b + lh * 0.82],
    [X(L, 0.46), lo(L, 0.92) + lh * 0.72],
    [X(L, 0.1) - 1.5, lo(L, 0.5) + lh * 0.45],
    [...L, 1],
  ];
  a.form(
    c.l,
    [...lowOut, ...hole.slice(1, 6)],
    () =>
      c.h &&
      a.fill(c.h, [
        [X(L, 0.5), b + lh * 0.2],
        [C[0] + 2, b + lh * 0.26],
        [X(R, 0.6), b + lh * 0.2],
        [X(R, 0.72), b + lh * 0.52],
        [X(L, 0.7), b + lh * 0.52],
      ]),
  );
  a.fill(c.u, [
    [...L, 1],
    [X(L, 0.34), top[0][1] - uh * 0.72],
    [C[0] - pk, T + bow - uh * 0.92],
    [C[0], T + bow - uh * 0.92 + m.cd],
    [C[0] + pk, T + bow - uh * 0.92],
    [X(R, 0.34), top[4][1] - uh * 0.72],
    [...R, 1],
    ...top.slice().reverse(),
  ]);
  a.form(c.in, hole, () => {
    if (s.tongue) {
      const q = O * 0.34 * s.tongue;
      a.fill(s.round ? mix(c.tongue, c.in, 0.45) : c.tongue, [
        [X(L, 0.3), b + 4],
        [X(L, 0.5), b - q * 0.78],
        [C[0], b - q],
        [X(R, 0.5), b - q * 0.78],
        [X(R, 0.3), b + 4],
      ]);
    }
    if (s.teeth) {
      const h = O * s.teeth * 0.86 + s.up,
        g = t => T + h * t;
      a.fill(
        s.round ? mix(c.teeth, c.in, 0.22) : c.teeth,
        s.round
          ? [
              [X(L, 0.3), T + bow - 6, 1],
              [X(R, 0.3), T + bow - 6, 1],
              [X(R, 0.5), T + bow + h * 0.6],
              [C[0], T + bow + h],
              [X(L, 0.5), T + bow + h * 0.6],
            ]
          : [
              [L[0] + 2, L[1] - 4, 1],
              [R[0] - 2, R[1] - 4, 1],
              [X(R, 0.22), mixN(R[1], g(1), 0.72)],
              [X(R, 0.6), g(0.98)],
              [C[0], g(1)],
              [X(L, 0.6), g(0.98)],
              [X(L, 0.22), mixN(L[1], g(1), 0.72)],
            ],
      );
      !s.round && m.tooth && m.tooth(a, { L, R, C, T, h, X, Y });
    }
  });
  for (const [p, d] of [
    [L, -1],
    [R, 1],
  ])
    if (!s.round)
      a.brush(
        c.line,
        [2.6, 2.4, 0.2],
        [
          [p[0] - d * 2, p[1] + 0.6],
          [p[0] + d * 1.6, p[1] - 2],
        ],
      );
}

// ---------------------------------------------------------------- the cast
const CAST = {};

// Bibi Nuru. Seventies, mechanic, champion once. Red kanga tied high, welding goggles, indigo overalls, one gold tooth.
CAST.nuru = {
  name: 'Bibi Nuru',
  field(a) {
    a.raw('<path fill="#FFB21A" d="M0 0H400V400H0Z"/>');
    a.dot('#FFF1D0', 192, 196, 172);
  },
  draw(a, mood) {
    const K = { x: '#260D12', d: '#3A171A', s: '#5A2A21', m: '#713A27', b: '#8E4F2D', l: '#B86F40', h: '#E3A568' };
    const RED = '#DB2B1E',
      REDs = '#A31A1B',
      REDd = '#7A1118',
      REDl = '#F0523A',
      CR = '#FFF1D8',
      INK = '#1C1743',
      IND = '#322D86',
      INDs = '#1F1B58',
      INDl = '#524DB4';
    const r = {
      ...REST,
      ...POSES[mood],
      ...{ neutral: { roll: -2, smile: 0.15, lid: 0.12, low: 0.1 }, warm: { mouth: 'grin', roll: -5, low: 0.5 }, laugh: { roll: -8 } }[mood],
    };
    const g = rig(r, {
      c: [196, 168],
      r: [92, 140],
      nose: [164, 210],
      mouth: 245,
      neck: [214, 300],
      cheeks: [
        [136, 204],
        [214, 206, 28],
      ],
    });
    a.raw('<g transform="translate(-15 15) scale(1.055)">');
    // overalls
    a.through(g.body, () => {
      a.form(IND, '14 420!, 24 362, 52 322, 104 300, 154 284, 184 270!, 244 270!, 292 286, 346 306, 382 340, 398 420!', () => {
        a.fill(INDs, '246 270, 292 288, 352 308, 402 350, 402 430, 330 430, 334 388, 306 350, 262 322');
        a.fill(INDl, '6 420, 24 362, 52 322, 110 297, 90 318, 62 344, 46 380, 42 430');
        a.brush(INDs, [1, 3, 2], '112 300, 98 330, 98 370');
        a.brush('#14113F', [1, 3, 2], '326 302, 338 330, 338 372');
        a.dot('#14113F', 75, 352, 21);
        a.dot('#FFB21A', 74, 350, 20);
        a.dot('#DB2B1E', 74, 350, 15.5);
        a.fill('#FFF1D8', '62 357, 66 347, 74 343, 82 347, 86 357, 80 354, 74 358, 68 354');
        a.line(INDl, 1.6, '282 352, 300 346, 322 349, 344 358', 'stroke-dasharray="4 3"');
      });
      // spanner in the top pocket
      a.fill('#C9D4DC', '297 372!, 295 342, 284 334, 282 320, 291 309!, 294 321!, 304 326!, 313 319!, 311 307!, 323 315, 324 329, 313 341, 312 372!');
      a.fill('#8497A6', '305 372!, 305 338, 316 330, 316 310!, 323 315, 324 329, 313 341, 312 372!');
      a.brush('#FFFFFF', [0.4, 2, 0.4], '286 330, 285 320, 289 314');
      a.fill(INDs, '278 356!, 300 350, 346 361!, 346 420!, 278 420!');
      a.line(INDl, 1.6, '281 361, 300 355, 344 366', 'stroke-dasharray="4 3"');
    });
    a.through(g.body, () => a.fill(INDs, '158 252!, 262 254!, 292 282, 262 330, 206 340, 146 320, 132 286'));
    // neck
    a.through(g.blend(258, 300), () => {
      a.form(K.b, '160 250!, 165 274, 146 300, 160 332!, 206 356!, 274 316!, 262 280, 256 236!', () => {
        a.fill(K.s, '150 262, 172 282, 190 294, 206 312, 208 372, 290 330, 280 230');
        a.fill(K.d, '168 266, 184 282, 204 289, 232 282, 262 260, 272 230, 170 250');
        a.brush(K.d, 3, '214 294, 221 310, 214 334');
        a.brush(K.l, 5, '172 288, 176 304, 192 326');
      });
    });
    a.through(g.body, () => {
      a.form('#F2E8D6', '156 312!, 172 326, 206 336, 242 326, 260 308!, 268 316, 258 346, 210 380, 158 352, 146 320', () =>
        a.fill('#B3A3AC', '206 330, 240 326, 266 292, 296 310, 262 360, 214 396'),
      );
      a.form('#403BA0', '160 254!, 134 284, 104 306!, 134 358!, 178 344!, 204 372!, 190 344, 162 314, 154 292', () => {
        a.fill(IND, '164 256, 146 296, 152 336, 144 366, 214 390, 200 340');
        a.line(INDl, 1.6, '113 308, 138 349, 177 335, 197 358', 'stroke-dasharray="4 3"');
      });
      a.form('#28236E', '258 256!, 290 280, 316 302!, 290 354!, 240 342!, 204 372!, 226 344, 258 316, 266 292', () => {
        a.fill(INDs, '268 280, 278 306, 246 346, 200 390, 330 380, 330 300, 280 270');
        a.line('#4A45A6', 1.6, '307 304, 285 345, 240 333, 215 356', 'stroke-dasharray="4 3"');
      });
    });
    // the two ends of the knot
    a.through(g.head, () => {
      a.form(REDs, '238 44!, 224 26, 202 8!, 232 -8!, 246 12, 260 38!', () => {
        a.fill(RED, '238 46, 224 26, 198 8, 218 -4, 234 18, 248 40');
        a.fill(INK, '200 12!, 236 -8!, 242 0!, 208 19!');
        a.beads([CR], 2.2, '205 13, 238 -5', 3.2);
      });
      a.form(REDs, '254 40!, 276 20, 300 0!, 322 26!, 294 42, 262 58!', () => {
        a.fill(RED, '252 42, 276 20, 298 -2, 308 10, 280 32, 258 50');
        a.fill(INK, '296 -2!, 324 28!, 314 33!, 289 7!');
        a.beads([CR], 2.2, '296 5, 317 28', 3.2);
      });
    });
    // kanga behind the ear
    a.through(g.head, () =>
      a.form(REDs, '262 130, 280 170, 280 206, 264 240, 246 250!, 240 200, 240 140', () =>
        a.fill(REDd, '258 190, 264 216, 244 256, 290 250, 290 190'),
      ),
    );
    // face
    const FACE =
      '128 120, 123 150, 127 168, 120 191, 126 216, 134 238, 139 256, 152 271, 173 281, 195 278, 212 273, 224 268, 238 255, 252 230, 262 198, 264 150, 250 116, 190 100';
    a.through(g.face, () => {
      a.form(K.b, FACE, () => {
        // light on the brow, cheek and chin
        a.fill(K.l, '122 154, 134 140, 158 134, 184 134, 176 148, 150 146, 130 158');
        a.fill(K.l, '118 192, 132 190, 150 198, 152 208, 142 218, 128 216');
        a.fill(K.l, '202 196, 222 192, 234 196, 226 206, 210 212, 198 206');
        a.fill(K.l, '154 264, 164 260, 178 263, 180 272, 168 278, 154 274');
        // the shadow side: temple, cheekbone, jowl, chin
        a.fill(K.s, '232 112, 246 140, 245 160, 240 178, 241 190, 232 206, 220 222, 219 240, 222 250, 212 262, 196 270, 186 284, 270 290, 284 110');
        a.fill(K.d, '252 150, 258 176, 252 206, 240 232, 222 254, 204 270, 214 284, 280 270, 280 150');
        // eye hollows
        a.fill(K.m, '130 170, 140 164, 158 166, 170 164, 171 178, 164 190, 148 195, 132 188');
        a.fill(K.m, '194 164, 212 163, 234 168, 244 178, 236 190, 216 197, 198 192, 190 180');
        // nose: side plane, tip, wing
        a.fill(K.s, '184 156, 182 170, 177 186, 175 200, 180 210, 186 203, 191 196, 192 184, 198 172, 202 160, 196 154');
        a.fill(K.l, '168 164, 170 184, 164 198, 157 206, 157 215, 166 217, 174 210, 174 196, 177 182, 178 166');
        a.fill(K.s, '148 217, 156 219, 164 222, 174 218, 180 209, 188 214, 193 219, 190 227, 176 229, 162 230, 150 226');
        a.fill(K.m, '166.6 229.6, 170.4 229, 173.6 236.4, 169.8 239.8, 165.8 237');
      });
      a.fill(K.h, '160 204, 166 201, 170 206, 167 212, 160 212');
      a.brush(K.h, 3.4, '172 172, 172 184, 169 194');
      a.fill(K.x, '154 221, 159 219, 164 222, 160 225, 155 224');
      a.fill(K.x, '172 222, 179 217, 187 219, 184 224, 176 226');
      a.brush(K.d, [0.4, 3.2, 0.8], '184 204, 194 210, 195 219, 189 225');
      a.brush(K.d, [0.4, 2.4, 0.8], '150 208, 146 215, 149 222');
    });
    a.through(g.face, () =>
      a.clip(FACE, () => {
        const E = { white: '#EFDDC6', veil: '#8A5A40', iris: '#2B120C', glow: '#7E4622', lash: '#1A090C', lid: K.b, crease: K.d, under: K.d },
          ln = 1 + max(-0.6, r.lines);
        eye(a, r, { i: [163, 182], o: [131, 180], up: 10, lo: 5.5, r: 7.8, fold: 5.5, lash: 3.2, lid: 0.2, tail: 0.56 }, { ...E, lid: K.l });
        eye(a, r, { i: [191, 183], o: [231, 180], up: 11, lo: 6, r: 8.6, fold: 6.5, lash: 3.6, lid: 0.2, tail: 0.56 }, E);
        // hoods, pouches, crow's feet
        a.brush(K.d, [0.4, 3, 0.6], '200 170, 218 168, 236 176, 243 186');
        a.brush(K.s, [0.4, 2.6, 0.5], '160 171, 144 168, 131 175');
        a.brush(K.s, [0.2, 2.4, 0.4], '196 193, 212 199, 230 195, 238 188');
        a.brush(K.s, [0.2, 2.2, 0.3], '160 192, 148 197, 134 192');
        const cf = 1.6 + r.smile * 1.4;
        a.brush(K.x, [cf, cf * 0.8, 0.1], '238 180, 246 178, 252 173');
        a.brush(K.x, [cf, cf * 0.8, 0.1], '238 185, 246 187, 252 187');
        if (r.smile > 0.4) a.brush(K.x, [cf, cf * 0.8, 0.1], '236 190, 243 196, 247 200');
        brow(a, r, { i: [167, 163], a: [146, 153], t: [126, 161], w: [6, 6, 1] }, -1, '#A79C9E');
        brow(a, r, { i: [190, 164], a: [217, 153], t: [243, 165], w: [6.5, 7, 1] }, 1, '#867A80');
        // a life of raising those brows
        a.brush(K.s, [0.2, 2.2 * ln, 0.2], '138 143, 160 136, 184 140, 206 135, 226 139');
        a.brush(K.s, [0.2, 1.8 * ln, 0.2], '146 132, 166 127, 186 130, 206 126, 220 128');
        if (r.pinch > 2) {
          a.brush(K.d, [0.4, 3.2, 0.4], '183 150, 182 167');
          a.brush(K.d, [0.4, 2.4, 0.4], '172 153, 175 166');
        }
        // folds from the nose, down past the mouth
        const nf = 3 + r.smile * 1.6;
        a.brush(K.d, [0.4, nf, 0.4], '196 217, 210 229, 216 246, 211 260');
        a.brush(K.s, [0.4, nf * 0.9, 0.4], '145 217, 136 230, 134 246, 139 257');
        a.brush(K.d, [0.3, 2, 0.3], '186 264, 176 259, 164 262');
        a.dot(K.x, 212, 214, 1.7);
        // silver at the temple
        a.fill('#C9C0BE', '238 120, 251 138, 257 160, 253 180!, 248 162, 240 142');
        a.brush('#8F8488', [0.4, 2, 0.2], '246 134, 253 152, 252 172');
        a.brush('#C9C0BE', [2, 2, 0.2], '234 122, 240 136, 242 152');
        a.brush('#A79C9E', [1.6, 1.8, 0.2], '228 118, 235 128, 237 139');
        // jowl, and the small lines of a mouth that has whistled at engines for sixty years
        a.brush(K.d, [0.3, 2.2, 0.3], '226 222, 233 236, 229 254');
        for (const [x, y, d] of [
          [152, 236, 1],
          [160, 236.5, 0.4],
          [182, 236, -0.4],
          [191, 234.5, -1],
        ])
          a.brush(
            K.s,
            [0.2, 1.3, 0.2],
            [
              [x, y - 4],
              [x + d, y + 1],
            ],
          );
      }),
    );
    a.through(g.fixed, () =>
      mouth(
        a,
        r,
        {
          l: [143, 244],
          r: [208, 241],
          c: [168, 246],
          uh: 7,
          lh: 10,
          cd: 2,
          pk: 7,
          grin: { cx: 4, cy: -5, open: 8, up: 1.6 },
          laugh: { cx: 6, cy: -8 },
          tooth(a, t) {
            const at = (u, v) => [t.X(t.R, u), t.T - 6 + (t.h + 6) * v - u * 0 - (1 - u) * (t.C[1] - t.R[1]) * 0.55];
            a.fill('#FFB21A', [[...at(0.34, 0), 1], [...at(0.56, 0), 1], at(0.56, 0.8), at(0.45, 1.02), at(0.35, 0.86)]);
            a.fill('#FFF1B8', [[...at(0.5, 0.1), 1], [...at(0.55, 0.1), 1], at(0.54, 0.62), at(0.5, 0.7)]);
            for (const u of [0.34, 0.57, 0.8]) a.brush('#CDB097', [0.9, 0.8, 0.2], [at(u, 0.2), at(u, 0.92)]);
            for (const u of [0.98, 0.74, 0.5])
              a.brush(
                '#DCC5AE',
                [0.8, 0.7, 0.2],
                [
                  [t.X(t.L, u), t.T - 6],
                  [t.X(t.L, u), t.T + t.h * 0.82],
                ],
              );
          },
        },
        { u: '#5C2525', l: '#8F4438', h: '#C27058', line: '#260A10', in: '#3A0D14', teeth: '#FFF4E0', tongue: '#B8433F' },
      ),
    );
    // kanga, front
    a.through(g.head, () => {
      const HEAD =
        '116 156!, 126 138, 146 124, 172 116, 200 114, 232 120, 254 140, 268 164, 276 198!, 288 160, 288 104, 268 60, 236 36, 196 28, 158 36, 126 64, 111 106, 111 134';
      a.form(RED, HEAD, () => {
        a.fill(REDs, '224 118, 254 140, 276 200, 310 200, 310 40, 236 30, 258 66, 264 104, 254 126, 238 124');
        a.fill(REDd, '282 200, 270 150, 278 110, 262 70, 246 44, 320 40, 320 200');
        const kor = (x, y, s, q) => {
          const c = cos(q),
            n = sin(q),
            p = l => l.map(([u, v, k]) => [x + (u * c - v * n) * s, y + (u * n + v * c) * s, k]);
          a.fill(
            CR,
            p([
              [0, 10],
              [-9, 5],
              [-9, -5],
              [0, -11],
              [9, -13],
              [13, -20, 1],
              [15, -10],
              [10, 2],
              [6, 8],
            ]),
          );
          a.fill(
            INK,
            p([
              [0, 6],
              [-5.5, 3],
              [-5.5, -3.5],
              [0, -7],
              [6, -7],
              [6, 0],
              [3, 4.6],
            ]),
          );
          a.fill(
            RED,
            p([
              [0, 2.6],
              [-2.6, 0],
              [0, -3.4],
              [2.8, -2],
            ]),
          );
        };
        // folds pulled toward the knot
        a.brush(REDs, [0.5, 5, 2.5], '120 88, 148 58, 194 34, 246 42');
        a.brush(REDl, [0.4, 3, 1], '122 82, 148 53, 192 31, 236 37');
        a.brush(REDd, [0.5, 4, 2.5], '240 112, 252 86, 254 64, 250 46');
        a.brush(REDs, [0.5, 4, 2.5], '276 160, 280 122, 270 82, 254 50');
        kor(176, 54, 0.86, -0.45);
        kor(219, 50, 0.82, 0.1);
        kor(262, 118, 0.9, 2.2);
        kor(125, 116, 0.62, -1.6);
        for (const [x, y] of [
          [158, 66],
          [197, 60],
          [198, 44],
          [246, 84],
          [250, 100],
          [239, 68],
          [270, 146],
          [128, 90],
        ])
          a.dot(CR, x, y, 2.4);
        // pindo, the border
        a.brush(INK, [15, 15, 15], '108 156, 124 134, 146 119, 172 111, 200 109, 234 115, 258 136, 274 170, 280 210');
        a.beads([CR, CR, '#FFB21A'], 2.6, '112 150, 126 131, 148 117, 172 110, 200 108, 233 114, 256 134, 271 166, 277 198', 3.6);
        // goggle strap
        a.brush('#5B3118', [18, 17, 15], '100 116, 114 96, 132 86');
        a.brush('#5B3118', [18, 17, 15], '230 82, 258 92, 280 112, 296 140');
        a.brush('#8A5228', [4, 4, 2], '232 76, 260 86, 284 110');
      });
      a.line(REDd, 1.4, '116 156, 126 138, 146 124, 172 116, 200 114, 232 120, 254 140, 268 164, 276 198');
      a.form(RED, '236 34, 250 28, 262 36, 262 52, 248 60, 236 52', () => {
        a.fill(REDs, '250 26, 256 42, 246 62, 270 60, 270 26');
        a.fill(REDl, '238 36, 246 32, 246 44, 240 48');
      });
      // ear and earring
      a.form(K.m, '258 190, 268 184, 277 192, 275 210, 268 224, 259 228, 255 212', () => {
        a.fill(K.d, '262 196, 270 194, 272 206, 266 214, 264 206');
        a.fill(K.s, '270 180, 272 206, 264 232, 290 230, 290 180');
      });
      a.sway([265, 229], [-4, 5, -4], 3.1, () => {
        a.hoop('#8A5516', 4.8, 266, 243, 13, 15);
        a.hoop('#FFC83D', 3.2, 265, 243, 13, 15);
        a.dot('#FFE08A', 257, 233, 1.6);
      });
      // goggles
      a.fill('#5B3118', '166 84!, 186 78!, 188 96!, 168 100!');
      for (const [x, y, rx, ry] of [
        [148, 92, 21, 25],
        [207, 86, 28, 28],
      ]) {
        a.oval('#4A2814', x + 1.5, y + 2, rx + 6, ry + 6);
        a.oval('#C98A2B', x, y, rx + 4, ry + 4);
        a.oval('#FFD26B', x - 1.4, y - 1.4, rx + 2.4, ry + 2.4);
        a.oval('#6B3F1D', x, y, rx - 1, ry - 1);
        a.oval('#0E3535', x, y, rx - 3.5, ry - 3.5);
        a.clipOval(x, y, rx - 3.5, ry - 3.5, 0, () => {
          a.fill('#1D6A5B', [
            [x - rx, y + ry * 0.2],
            [x + rx, y - ry * 0.9],
            [x + rx, y - ry * 0.1],
            [x - rx, y + ry * 1.1],
          ]);
          a.fill('#BFF0D0', [
            [x - rx * 0.62, y - ry * 0.1],
            [x - rx * 0.3, y - ry * 0.6],
            [x + rx * 0.1, y - ry * 0.7],
            [x - rx * 0.2, y - ry * 0.38],
          ]);
        });
      }
    });
    a.raw('</g>');
  },
};

// Zawadi. Nineteen, coast champion. Chin up, braids flying, racing suit hanging off one shoulder because she is not wearing it properly for anyone.
CAST.zawadi = {
  name: 'Zawadi',
  field(a) {
    a.raw('<path fill="#12B5AE" d="M0 0H400V400H0Z"/>');
    a.fill('#FFFDF6', '404 2!, 318 112, 262 262, 246 420!, 4 420!, 46 296, 180 122, 404 2!');
    a.brush('#0B4F6C', [5, 5, 3], '-6 420, 38 296, 172 122, 410 -6');
  },
  draw(a, mood, bg) {
    const K = { x: '#2B1117', d: '#54262A', s: '#84432F', m: '#A05938', b: '#BC7242', l: '#DD9C61', h: '#FBCF97' },
      H = { d: '#150C1A', b: '#2B1A30', m: '#432B48', l: '#7A5470' };
    const CO = '#FF6A4D',
      COs = '#CB3D37',
      COd = '#96262F',
      COl = '#FF9A7F',
      SEA = '#0B4F6C';
    const r = {
      ...REST,
      ...POSES[mood],
      ...{
        neutral: { roll: 6, pitch: -2, smile: 0.35, low: 0.12 },
        warm: { roll: 9, mouth: 'grin', smile: 0.8 },
        laugh: { roll: 13, pitch: -9 },
        stern: { roll: 3 },
        sad: { roll: -4, pitch: 9 },
        shock: { roll: 6 },
      }[mood],
    };
    const g = rig(r, {
      c: [192, 152],
      r: [84, 130],
      nose: [160, 194],
      mouth: 226,
      neck: [212, 280],
      cheeks: [
        [138, 190],
        [212, 192, 28],
      ],
    });
    a.raw(`<g transform="matrix(-1.12 0 0 1.12 ${bg ? 424 : 448} 4)">`);
    // braids in the wind: they fly out of the picture, except on a cut-out, where every one has to end somewhere
    a.through(bg ? g.back : (x, y) => g.back(x > 290 ? 290 + (x - 290) * 0.55 : x, y < 14 ? 14 + (y - 14) * 0.3 : y), () =>
      a.sway([244, 66], [-1.6, 2, -0.6, 1.4, -1.6], 5.2, () => {
        for (const [p, w] of [
          ['240 60, 270 14, 316 -8, 362 -8, 410 -30', 12],
          ['242 62, 280 36, 326 32, 366 42, 412 26', 12],
          ['242 72, 282 70, 316 84, 340 112, 376 124, 410 118', 12],
          ['238 78, 268 104, 286 138, 300 164', 12],
        ])
          a.plait(p, [w, 1.5], H.d, H.b);
        const T = (p, w, cuff) => {
          if (cuff) a.tip(p, w[1] + 1, '#FFC83D', CO);
          a.plait(p, w, H.d, H.m, H.l);
          if (cuff) a.tip(p, w[1] + 1, '#FFC83D');
        };
        T('242 58, 268 24, 304 10, 346 18, 398 -4', [13, 9], !bg);
        T('244 62, 282 46, 322 52, 352 68, 372 66', [13, 9], 1);
        T('244 68, 284 72, 314 98, 334 132, 358 142', [13, 9], 1);
        T('240 76, 268 94, 288 126, 298 166, 318 188', [13, 9], 1);
        T('236 80, 256 108, 264 148, 270 190, 286 214', [12, 8], 1);
        T('243 64, 290 58, 336 86, 374 104, 412 92', [13, 9], !bg);
      }),
    );
    // one bare shoulder, one shoulder in the suit
    a.through(g.body, () => {
      a.form(COd, '196 258!, 236 250, 268 256!, 300 300, 250 320, 206 300!');
      a.form(K.b, '40 430!, 44 362, 66 324, 108 302, 170 284, 242 284, 304 302, 340 326, 340 430!', () => {
        a.fill(K.l, '34 420, 44 362, 66 324, 100 304, 88 332, 68 362, 62 430');
        a.brush(K.s, [0.4, 3.4, 0.4], '92 330, 90 356, 98 384');
      });
      a.form('#FFFDF6', '128 296!, 142 326, 172 344, 210 346, 260 330!, 280 430!, 90 430!, 106 352, 110 302!', () => {
        a.fill('#BFD3D3', '176 340, 214 344, 262 326, 300 440, 110 440, 190 384');
        a.line('#BFD3D3', 1.6, '133 298, 148 330, 176 350, 212 353');
      });
    });
    // neck
    a.through(g.blend(238, 288), () => {
      a.form(K.b, '166 232!, 172 262, 164 288, 138 304!, 200 338!, 262 306!, 248 284, 240 260, 244 214!', () => {
        a.fill(K.s, '160 240, 180 262, 202 272, 212 296, 208 346, 296 320, 274 214');
        a.fill(K.d, '160 244, 184 260, 208 262, 232 246, 252 210, 262 254, 232 274, 202 277, 178 270');
        a.brush(K.d, 3, '214 280, 222 298, 214 326');
        a.brush(K.l, 4, '174 272, 178 292, 194 318');
        a.brush(K.s, [0.3, 2.6, 0.3], '146 305, 172 310, 192 324');
      });
    });
    a.through(g.body, () => {
      a.form(CO, '244 284!, 306 294, 356 318, 384 360, 392 430!, 60 430!, 108 398, 168 368, 214 334, 236 304', () => {
        a.fill(COs, '262 280, 270 312, 240 352, 178 392, 120 440, 400 440, 400 300, 330 290');
        a.fill(COd, '352 314, 340 350, 346 390, 340 440, 410 440, 410 330');
        a.brush('#FFFDF6', [15, 15, 15], '272 284, 318 312, 346 356, 352 430');
        a.brush(SEA, [6, 6, 6], '272 284, 318 312, 346 356, 352 430');
        a.brush(COd, [1, 2.6, 1], '330 332, 316 356, 318 392');
        a.brush(COl, [2, 7, 5], '238 306, 216 336, 170 370, 108 401');
      });
      // zip and collar, both open
      a.line('#5E1D2A', 2.6, '237 303, 215 334, 169 368, 109 398');
      a.line('#FFE2D4', 1.8, '237 303, 215 334, 169 368, 109 398', 'stroke-dasharray="1.6 2.2"');
      a.form(CO, '252 252!, 272 258, 284 276, 282 296!, 250 312!, 230 306!, 244 286, 252 268', () => {
        a.fill(COs, '262 250, 268 276, 246 312, 290 312, 296 262');
        a.brush('#FFFDF6', [4, 4, 4], '254 256, 266 268, 268 292, 262 308');
      });
      a.dot('#FFFDF6', 282, 342, 15);
      a.dot(SEA, 282, 342, 12.6);
      a.fill('#FFFDF6', '277.4 344!, 282 342, 286.6 344!, 284.6 350, 282 354!, 279.4 350');
      a.fill('#FFFDF6', '277.6 346!, 271.6 343!, 276.6 342.6!');
      a.fill('#FFFDF6', '286.4 346!, 292.4 343!, 287.4 342.6!');
      a.brush('#FFFDF6', [2.6, 2, 0.3], '280.4 344, 275.6 337.4, 277.6 331, 281 330');
      a.brush('#FFFDF6', [2.6, 2, 0.3], '283.6 344, 288.4 337.4, 286.4 331, 283 330');
    });
    // ear
    a.through(g.head, () => {
      a.form(K.s, '244 150, 257 144, 265 156, 261 174, 252 190, 243 186', () => a.fill(K.d, '250 156, 258 157, 255 170, 249 178'));
      a.sway([254, 194], [-5, 4, -5], 2.7, () => {
        a.hoop('#9A5A12', 5, 256, 211, 15, 18);
        a.hoop('#FFC83D', 3.2, 255, 211, 15, 18);
      });
    });
    // face
    const FACE =
      '146 98, 131 118, 126 142, 130 158, 124 176, 125 198, 133 220, 147 243, 166 258, 183 258, 208 247, 233 224, 247 196, 252 166, 254 126, 238 94, 200 78';
    a.through(g.face, () => {
      a.form(K.b, FACE, () => {
        a.fill(K.l, '120 138, 136 108, 160 96, 186 100!, 178 122!, 154 124, 136 138!');
        a.fill(K.l, '118 178!, 136 174, 152 182, 152 192, 140 200, 122 198');
        a.fill(K.l, '195 183!, 215 178, 237 175!, 232 189, 214 198, 197 195');
        a.fill(K.l, '150 244, 162 238, 174 242, 176 252, 164 258, 152 254');
        a.fill(K.s, '236 84, 246 120, 243 144, 241 162, 241 182, 234 202, 220 220, 206 236, 192 248, 184 264, 262 260, 280 86');
        a.fill(K.m, '128 154, 140 148, 156 150, 168 148, 169 162, 162 176, 146 180, 130 172');
        a.fill(K.m, '190 148, 212 144, 234 150, 242 160, 234 174, 212 181, 194 176, 187 164');
        // nose
        a.fill(K.s, '182 142, 180 158, 174 172, 172 182, 175 192, 180 187, 186 180, 189 168, 196 156, 198 146, 192 138');
        a.fill(K.l, '166 148, 168 166, 162 180, 155 188, 156 197, 164 199, 171 192, 172 178, 175 164, 175 150');
        a.fill(K.s, '149 199, 156 201, 164 204, 171 201, 177 193, 183 196, 187 202, 183 209, 172 210, 160 211, 150 207');
        a.fill(K.m, '164.6 210.6, 168.6 210, 171.6 216, 168 218.6, 163.8 216.8');
      });
      a.fill(K.h, '158 187, 164 184, 168 189, 165 195, 158 195');
      a.brush(K.h, 3, '170 158, 170 167, 167 176');
      a.fill(K.h, '128 182, 136 180, 142 184, 134 189');
      a.fill(K.x, '153 204, 158 202, 163 205, 158 208');
      a.fill(K.x, '170 205, 176 200, 182 202, 179 207, 174 208');
      a.brush(K.d, [0.4, 2.4, 0.6], '179 188, 187 193, 188 201, 183 207');
      a.brush(K.d, [0.4, 2, 0.6], '150 192, 147 198, 149 204');
      a.dot('#FFC83D', 185, 197, 2.2);
      a.dot('#FFF3CF', 184.4, 196.4, 0.9);
    });
    a.through(g.face, () => {
      const E = { white: '#FFF3E4', veil: '#9A6A55', iris: '#33160E', glow: '#A05E2C', lash: '#160A12', lid: K.m, crease: K.d, under: K.s };
      eye(a, r, { i: [160, 168], o: [128, 161], up: 13.5, lo: 6.4, r: 9, fold: 5, lash: 4, wing: 0.2, flick: 4.5, lashes: 1 }, { ...E, lid: K.b });
      eye(a, r, { i: [187, 169], o: [229, 160], up: 14.5, lo: 7, r: 10, fold: 5.5, lash: 4.4, wing: 0.17, flick: 5, lashes: 1 }, E);
      brow(a, r, { i: [164, 146], a: [144, 137], t: [126, 144], w: [6.4, 7, 0.6] }, -1, H.d);
      brow(a, r, { i: [186, 141], a: [216, 123], t: [242, 135], w: [7.4, 8, 0.6] }, 1, H.d);
      a.through(
        (x, y) => g.face(x, y + r.brow[1]),
        () => a.brush(K.b, [2.2, 2.2, 2.2], '229 120, 226 133'),
      );
      if (r.smile > 0.2) a.brush(K.s, [0.3, 2 + r.smile * 1.6, 0.3], '206 208, 213 216, 211 228');
      if (r.pinch > 2) a.brush(K.s, [0.4, 2.6, 0.4], '176 136, 178 144, 176 152');
      a.brush(K.s, [0.3, 2.4, 0.3], '181 243, 171 239, 161 241');
    });
    a.through(g.fixed, () =>
      mouth(
        a,
        r,
        {
          l: [143, 229],
          r: [203, 215],
          c: [166, 226],
          uh: 9,
          lh: 12.5,
          cd: 2.6,
          pk: 7,
          laugh: { open: 23, ox: 2.6 },
          tooth(a, t) {
            a.fill('#4A101C', [
              [t.C[0] - 0.6, t.T - 3, 1],
              [t.C[0] + 0.8, t.T - 3, 1],
              [t.C[0] + 1.6, t.T + t.h + 1, 1],
              [t.C[0] - 1, t.T + t.h + 1, 1],
            ]);
          },
        },
        { u: '#7F3432', l: '#C0604F', h: '#EA9A80', line: '#34101A', in: '#4A101C', teeth: '#FFFAF0', tongue: '#D65A55' },
      ),
    );
    // hair, pulled back
    a.through(g.head, () => {
      a.form(
        H.b,
        '136 116!, 150 104, 174 98, 206 98, 234 110, 246 134, 250 162!, 264 146, 270 112, 264 78, 246 56, 214 44, 176 46, 148 64, 132 92',
        () => {
          a.fill(H.d, '208 98, 238 110, 250 164, 290 160, 290 60, 246 40, 254 80, 238 100');
          for (const p of [
            '140 108, 156 76, 196 54, 248 62',
            '158 100, 180 76, 214 62, 252 66',
            '180 96, 204 79, 230 70, 254 70',
            '206 96, 228 85, 244 77, 256 74',
            '232 106, 246 95, 254 85, 258 76',
          ])
            a.brush(H.l, [1, 3.4, 1], p);
          for (const p of [
            '136 108, 148 74, 190 48, 246 56',
            '149 102, 168 74, 206 57, 250 64',
            '169 98, 192 76, 222 65, 254 68',
            '194 97, 214 81, 236 72, 256 72',
            '220 100, 238 89, 250 80, 258 74',
          ])
            a.brush(H.d, [1.4, 2.6, 1], p);
        },
      );
      a.brush(H.b, [1.4, 2.2, 0.2], '246 138, 240 148, 242 157, 248 158');
      a.brush(H.b, [1.4, 2, 0.2], '140 112, 134 119, 134 126');
      a.form(CO, '238 44, 254 40, 270 54, 272 78, 258 88, 246 70', () => a.fill(COs, '258 38, 262 60, 254 90, 284 84, 284 50'));
    });
    a.raw('</g>');
  },
};

// Baraka. Hauls water across Nyika for people and elephants. Built like the truck, soft as the cloth round his neck, in a cap one size too small.
CAST.baraka = {
  name: 'Baraka',
  field(a) {
    a.raw('<path fill="#B63B1B" d="M0 0H400V400H0Z"/>');
    a.raw('<path fill="#A9DDE6" d="M202 -22C216 52 356 122 356 236A154 154 0 0 1 48 236C48 122 188 52 202 -22Z"/>');
  },
  draw(a, mood) {
    const K = { x: '#170A0E', d: '#291317', s: '#42201E', m: '#573026', b: '#6F3E2C', l: '#99603F', h: '#CC9163' },
      H = { d: '#140C12', b: '#231720', l: '#46323A' };
    const BL = '#2A6A9E',
      BLs = '#194873',
      BLd = '#10304F',
      BLl = '#4C90C0',
      MG = '#FFB52E',
      MGs = '#D9821B',
      CR = '#FFF3DC';
    const r = {
      ...REST,
      ...POSES[mood],
      ...{
        neutral: { roll: 2, smile: 0.4, low: 0.2, lid: 0.06 },
        warm: { roll: -4, smile: 0.8, low: 0.5 },
        laugh: { roll: -5, pitch: -7, lift: -13 },
        stern: { roll: 0 },
        sad: { roll: 4, droop: 16, lift: 8 },
        shock: { roll: 1, lift: -12 },
      }[mood],
    };
    const g = rig(r, {
      c: [202, 160],
      r: [92, 118],
      nose: [202, 188],
      mouth: 224,
      neck: [202, 290],
      cheeks: [
        [148, 184],
        [258, 184],
      ],
    });
    // shoulders like a hillside
    a.through(g.body, () => {
      a.form(
        BL,
        '-60 440!, -56 330, -26 278, 22 250, 78 244, 116 236, 148 214, 256 214, 288 236, 326 244, 382 250, 430 278, 460 330, 460 440!',
        () => {
          a.fill(BLs, '236 200, 300 236, 420 240, 480 330, 480 450, 250 450, 292 400, 300 350, 270 300');
          a.fill(BLd, '388 240, 358 296, 366 360, 350 440, 480 440, 480 240');
          a.fill(BLl, '-70 440, -56 330, -26 278, 22 250, 84 240, 58 268, 18 284, -8 326, -14 440');
          a.brush(BLd, [1, 3.6, 2], '66 258, 44 304, 46 368, 62 420');
          a.brush(BLd, [1, 3.6, 2], '338 258, 360 304, 356 368, 342 420');
          a.fill(BLs, '78 384!, 142 380!, 144 440!, 76 440!');
          a.line(BLl, 1.6, '82 390, 139 386', 'stroke-dasharray="4 3"');
          a.fill(CR, '76 350!, 142 346!, 143 370!, 77 374!');
          for (const l of [
            '83 369, 84 356, 90 363, 96 355, 97 368',
            '102 368, 107 355, 113 367',
            '104 363.5, 111 363',
            '124 353.5, 124.6 363, 121 366.6, 117 364',
            '132 353, 132.6 366',
          ])
            a.line(
              BL,
              2.6,
              l.split(',').map(p => [...p.trim().split(' ').map(Number), 1]),
            );
        },
      );
    });
    // neck
    a.through(g.blend(240, 300), () =>
      a.form(K.s, '134 200!, 136 246, 112 276, 150 320, 202 330, 258 320, 296 276, 270 246, 272 200!', () => {
        a.fill(K.d, '130 236, 160 272, 202 288, 246 274, 280 230, 320 300, 200 350, 176 310, 150 288');
        a.fill(K.m, '104 270, 130 252, 142 270, 150 290, 146 320, 100 310');
      }),
    );
    // kikoi round the neck
    a.through(g.body, () => {
      const cloth = '108 250!, 142 280, 202 298, 262 280, 298 250!, 326 268, 316 306, 268 338, 206 350, 144 340, 92 308, 80 268';
      const stripes = (from, w, col) => a.brush(col, [w, w, w], from);
      a.form(MGs, '262 318!, 286 350, 296 440!, 348 440!, 340 372, 312 300!', () => {
        stripes('288 318, 312 360, 322 440', 9, CR);
        a.fill('#A65A12', '318 306, 336 370, 334 440, 360 440, 350 300');
      });
      a.form(MG, cloth, () => {
        stripes('92 262, 134 298, 204 318, 272 298, 314 260', 9, CR);
        stripes('88 280, 134 318, 204 336, 272 318, 318 280', 5, '#C2451E');
        stripes('100 252, 138 288, 202 306, 266 288, 304 252', 3, '#C2451E');
        stripes('82 292, 134 328, 204 345, 272 330, 322 292', 3, BLs);
        a.fill('#8A3B12', '216 288, 266 276, 300 246, 340 262, 330 312, 270 344, 214 354, 236 326', 0.42);
        a.brush('#8A3B12', [0.5, 5, 0.5], '118 268, 146 306, 150 336', 0.5);
        a.brush('#8A3B12', [0.5, 5, 0.5], '236 296, 262 316, 268 336', 0.5);
      });
    });
    // ears
    a.through(g.head, () => {
      a.form(K.b, '132 146, 118 138, 108 148, 110 168, 120 184, 132 186', () => {
        a.fill(K.s, '126 152, 117 150, 116 164, 124 174, 132 172');
        a.brush(K.l, 3, '116 142, 111 152, 113 168');
      });
      a.form(K.s, '272 146, 286 138, 296 148, 294 168, 284 184, 272 186', () => a.fill(K.d, '278 152, 288 150, 288 164, 281 176, 272 172'));
      a.form(H.b, '130 160!, 126 122, 136 90, 160 70, 202 62, 246 70, 268 90, 278 122, 274 160!', () =>
        a.fill(H.d, '222 60, 252 96, 262 160, 300 160, 290 60'),
      );
    });
    // face
    const FACE =
      '138 118!, 152 106, 202 102, 252 106, 266 118!, 274 142, 276 170, 278 196, 270 230, 248 262, 204 274, 158 262, 134 230, 126 196, 128 170, 130 142';
    a.through(g.face, () => {
      a.form(K.b, FACE, () => {
        a.fill(K.l, '130 146, 138 118!, 172 116, 196 120!, 186 128, 160 126, 140 138');
        a.fill(K.l, '124 176!, 142 170, 164 176, 170 188, 158 200, 138 202, 126 194');
        a.fill(K.s, '250 100, 262 128, 260 148, 264 166, 258 186, 246 202, 236 226, 300 240, 300 100');
        a.fill(K.m, '146 150, 160 144, 182 146, 190 156, 182 168, 164 172, 148 166');
        a.fill(K.s, '218 146, 240 142, 256 148, 262 160, 252 170, 236 173, 220 166');
        a.fill(K.m, '224 176!, 242 176, 258 172!, 254 186, 240 194, 226 190');
        a.fill(K.s, '214 134, 211 152, 212 168, 216 182, 226 184, 228 172, 222 160, 230 144, 226 132');
        a.fill(K.l, '194 136, 197 158, 191 174, 183 184, 183 193, 194 199, 208 196, 213 186, 208 170, 207 150, 208 136');
        a.fill(K.s, '172 196, 184 198, 196 203, 210 203, 222 198, 233 194, 236 204, 222 212, 202 214, 182 212, 170 206');
      });
      a.fill(K.h, '189 184, 197 180, 204 185, 201 193, 191 193');
      a.brush(K.h, 3.6, '201 146, 202 160, 199 172');
      a.fill(K.h, '134 178, 146 175, 156 180, 146 186, 135 186');
      a.fill(K.x, '182 203, 189 199, 197 203, 192 208, 185 208');
      a.fill(K.x, '209 203, 217 199, 224 203, 221 208, 213 208');
      a.brush(K.d, [0.4, 3.2, 0.8], '178 184, 170 191, 170 201, 177 206');
      a.brush(K.x, [0.4, 3.2, 0.8], '226 184, 235 191, 235 201, 228 206');
      // beard
      a.form(
        H.b,
        '127 160!, 126 200, 134 234, 158 266, 204 280, 250 266, 270 234, 279 200, 277 160!, 268 178, 262 200, 246 214, 228 211, 203 215, 178 211, 160 214, 142 200, 136 178',
        () => {
          a.fill(H.l, '124 160, 126 206, 136 238, 160 268, 172 266, 152 240, 146 212, 134 190');
          a.fill(H.d, '262 160, 262 214, 244 246, 206 262, 206 290, 290 270, 290 160');
          a.brush(H.l, [0.4, 3, 0.4], '180 216, 170 222, 166 232');
          a.brush(H.l, [0.4, 2.4, 0.4], '176 262, 196 268, 214 266');
        },
      );
      a.fill(mix(H.b, K.m, 0.6), '176 239, 185 241, 192 246, 184 247.6, 177 244.6');
      a.fill(mix(H.b, K.s, 0.5), '230 239, 221 241, 214 246, 222 247.6, 229 244.6');
    });
    a.through(g.face, () => {
      const E = { white: '#F4E6D4', veil: '#80574A', iris: '#24100B', glow: '#74411F', lash: '#12080B', lid: K.m, crease: K.d, under: K.d };
      eye(a, r, { i: [181, 159], o: [148, 157], up: 9.5, lo: 5, r: 7.8, fold: 5, lash: 2.8, lid: 0.1 }, { ...E, lid: K.b });
      eye(a, r, { i: [224, 159], o: [257, 157], up: 9.5, lo: 5, r: 7.8, fold: 5, lash: 2.8, lid: 0.1 }, { ...E, white: '#E3D0C0' });
      a.brush(K.s, [0.2, 2.4, 0.3], '178 168, 164 173, 148 168');
      a.brush(K.d, [0.2, 2.4, 0.3], '228 168, 242 173, 257 168');
      const cf = 0.8 + r.smile * 1.8;
      for (const [s, x, c] of [
        [-1, 146, K.s],
        [1, 259, K.d],
      ]) {
        a.brush(
          c,
          [cf, cf * 0.8, 0.1],
          [
            [x, 158],
            [x + s * 6, 156],
            [x + s * 10, 151],
          ],
        );
        a.brush(
          c,
          [cf, cf * 0.8, 0.1],
          [
            [x, 162],
            [x + s * 7, 163],
            [x + s * 11, 163],
          ],
        );
      }
      brow(a, r, { i: [185, 141], a: [161, 131], t: [139, 143], w: [7.5, 9.5, 1] }, -1, H.b);
      brow(a, r, { i: [219, 141], a: [243, 131], t: [266, 143], w: [7.5, 9.5, 1] }, 1, H.d);
      const ln = 1 + max(-0.6, r.lines);
      a.brush(K.s, [0.2, 2.2 * ln, 0.2], '162 121, 182 118, 202 121, 222 118, 240 121');
      if (r.pinch > 2) {
        a.brush(K.d, [0.4, 3.4, 0.4], '194 133, 198 148');
        a.brush(K.d, [0.4, 3.4, 0.4], '211 133, 207.5 148');
      }
      a.brush(K.s, [0.3, 2.6 + r.smile * 1.6, 0.4], '172 200, 162 206, 157 214');
      a.brush(K.d, [0.3, 2.6 + r.smile * 1.6, 0.4], '234 200, 244 206, 249 214');
    });
    a.through(g.fixed, () =>
      mouth(
        a,
        r,
        { l: [172, 227], r: [235, 226], c: [203, 228], uh: 6.5, lh: 11, cd: 1.6, pk: 8 },
        { u: '#5A2A28', l: '#9A4E43', h: '#CC7C68', line: '#1C080D', in: '#36101A', teeth: '#FFF7E8', tongue: '#B8433F' },
      ),
    );
    // the cap
    a.through(g.head, () => {
      a.fill(K.s, '140 124!, 152 104, 202 98, 252 104, 266 124!, 236 114, 202 116, 168 114');
      a.form(MG, '152 98!, 148 74, 160 50, 202 38, 246 50, 258 74, 254 98!', () => {
        a.fill(MGs, '222 36, 236 66, 234 100, 270 100, 270 36');
        a.fill('#A65A12', '248 50, 250 80, 246 100, 270 100, 270 40');
        a.fill(CR, '176 104, 174 72, 184 52, 204 46, 224 54, 232 74, 230 104');
        a.fill('#D9C7AE', '218 48, 224 74, 220 104, 236 104, 238 60');
        a.line(MGs, 1.5, '174 100, 172 70, 184 48, 203 40');
      });
      a.oval(MGs, 203, 39, 7, 3.4);
      a.fill(BL, '204 54!, 211 65, 216 74, 212 84, 203 87, 194 84, 190 74, 196 65');
      a.brush('#A9DDE6', [0.6, 3, 0.6], '196 74, 197 80, 202 83');
      a.form(MGs, '138 104!, 158 90, 202 84, 248 90, 268 104!, 240 114, 203 118, 164 114', () => {
        a.fill(MG, '134 104, 158 88, 202 82, 236 88, 226 100, 200 104, 164 104');
        a.line('#FFD98A', 1.4, '148 101, 170 93, 203 90, 236 93, 258 101', 'stroke-dasharray="4 3"');
      });
      a.brush('#A65A12', [0.6, 3, 0.6], '140 105, 166 114, 203 118, 240 114, 266 105');
    });
  },
};

// Achieng. Matatu queen, DJ and commentator on Kasi FM. Lit by a sodium street lamp on one side and a green neon sign on the other.
CAST.achieng = {
  name: 'Achieng',
  field(a) {
    a.raw('<path fill="#5B3FD0" d="M0 0H400V400H0Z"/>');
    a.dot('#452BB0', 204, 176, 214);
    a.dot('#5B3FD0', 204, 176, 190);
    a.dot('#20E3A2', 204, 176, 178);
    a.dot('#2A1880', 204, 176, 166);
  },
  draw(a, mood) {
    const K = { x: '#14070F', d: '#210E19', s: '#371A24', m: '#48242A', b: '#5C302F', l: '#8E4F3C', h: '#D98F5C' },
      H = { d: '#0E0818', b: '#1C1230', m: '#33224F', l: '#6A4A8C', g: '#C97B52' };
    const OR = '#FF9A3D',
      ORs = '#D9641F',
      ORl = '#FFC27A',
      GR = '#20E3A2',
      PK = '#FF4F8B',
      CR = '#FFF3DC',
      BK = '#15102B';
    const r = {
      ...REST,
      ...POSES[mood],
      ...{
        neutral: { roll: -5, smile: 0.45, mouth: 'smile', low: 0.1 },
        warm: { roll: -8, mouth: 'grin', smile: 0.85, low: 0.35 },
        laugh: { roll: 7, pitch: -8 },
        stern: { roll: -2 },
        sad: { roll: 6 },
        shock: { roll: -3 },
      }[mood],
    };
    const g = rig(r, {
      c: [206, 160],
      r: [98, 128],
      nose: [208, 194],
      mouth: 230,
      neck: [206, 296],
      cheeks: [
        [156, 194],
        [258, 194],
      ],
    });
    // the hair, a planet of it
    a.through(g.back, () => {
      const cx = 206,
        cy = 142,
        n = 25,
        P = [];
      for (let i = 0; i < n; i++) {
        const t = (i / n) * 2 * PI + 0.1,
          u = ((i + 0.5) / n) * 2 * PI + 0.1,
          k = 1 + 0.02 * sin(i * 2.4);
        P.push([cx + cos(t) * 160 * k, cy + sin(t) * 134 * k, 1], [cx + cos(u) * 174 * k, cy + sin(u) * 147 * k]);
      }
      a.form(H.b, P, () => {
        a.fill(H.d, '262 -20, 306 60, 322 150, 290 240, 236 300, 420 320, 420 -20');
        const curl = (x, y, s, q, col, w) => {
          const c = cos(q),
            k = sin(q),
            p = [
              [-9, 3],
              [-6, -6],
              [3, -8],
              [9, -1],
              [5, 5],
            ].map(([u, v]) => [x + (u * c - v * k) * s, y + (u * k + v * c) * s]);
          a.brush(col, [0.6, w, 0.6], p);
        };
        for (let j = 0; j < 7; j++)
          for (let i = 0; i < 26; i++) {
            const t = ((i + (j % 2) * 0.5) / 26) * 2 * PI,
              R = 1.02 - j * 0.085,
              x = cx + cos(t) * 160 * R,
              y = cy + sin(t) * 134 * R;
            if (y > 236 || (abs(x - cx) < 84 && y > 40)) continue;
            const lit = -cos(t) * 0.8 - sin(t) * 0.75;
            curl(
              x,
              y,
              1.04 - j * 0.04,
              t + 1.4 + sin(i * 3 + j) * 0.5,
              lit > 0.72 - j * 0.02 ? (j < 2 && lit > 0.85 ? H.g : H.l) : lit > -0.25 ? H.m : '#231639',
              3.4,
            );
          }
      });
    });
    // jacket
    a.through(g.body, () => {
      a.form(BK, '10 440!, 14 372, 40 334, 92 308, 158 292, 252 290, 318 304, 372 330, 394 370, 400 440!', () => {
        a.fill('#2C2150', '0 440, 14 372, 40 334, 100 304, 78 336, 52 372, 48 440');
        a.fill(PK, '4 420!, 14 366, 44 330, 74 316!, 60 344, 34 382, 28 440!');
        a.fill(GR, '340 312!, 376 330, 398 368, 404 440!, 380 440!, 372 384, 356 348');
        const L = (col, dx, dy) => {
          for (const p of [
            '92 352!, 112 350!, 113 376!, 134 349!, 158 347!, 130 380!, 164 424!, 138 426!, 114 392!, 116 430!, 96 430!',
            '172 430!, 186 345!, 208 344!, 226 428!, 206 429!, 203 410!, 192 411!, 190 430!',
            '236 428!, 236 408!, 262 406, 264 398, 244 390, 234 372, 246 350, 276 342!, 284 343!, 285 362!, 262 366, 260 374, 280 384, 288 404, 274 426, 252 432',
            '300 341!, 320 340!, 328 430!, 308 430!',
          ])
            a.fill(
              col,
              read(p).map(q => [q.x + dx, q.y + dy, q.c]),
            );
        };
        L(PK, 5, 5);
        L('#FFD23A', 0, 0);
      });
    });
    // neck
    a.through(g.blend(250, 304), () => {
      a.form(K.b, '160 236!, 164 280, 152 312!, 206 344!, 262 310!, 250 280, 252 236!', () => {
        a.fill(K.s, '196 262, 216 292, 206 350, 290 340, 270 230');
        a.fill(K.d, '156 250, 178 276, 208 286, 238 274, 256 240, 262 268, 240 292, 208 302, 176 290');
        a.fill(GR, '251 262, 246 284, 256 312, 270 310, 262 280');
        a.fill(K.l, '160 286, 172 296, 168 316, 150 316');
      });
    });
    a.through(g.body, () => {
      a.beads(['#FFC83D', '#C98A1F'], 2.4, '146 306, 172 330, 206 339, 242 328, 268 304', 1.9);
      a.form('#2A2050', '150 286!, 120 300, 104 318!, 142 344, 190 378!, 205 368!, 170 336, 158 312', () => {
        a.brush(GR, [5, 5, 5], '132 292, 126 316, 162 344, 200 376');
        a.brush(PK, [4, 4, 4], '144 288, 140 314, 172 340, 208 370');
      });
      a.form('#1D1540', '258 284!, 292 298, 310 316!, 270 342, 220 378!, 205 368!, 242 334, 254 312', () => {
        a.brush('#16A377', [5, 5, 5], '280 290, 286 314, 250 342, 210 376');
        a.brush('#B8346A', [4, 4, 4], '268 286, 272 314, 240 338, 202 370');
      });
    });
    // beaded braids falling behind the cups
    const strand = (p, cols) => {
      a.plait(p, [9, 7], H.d, H.m, H.l);
      const P = walk(a.P(p), 13),
        o = a.w;
      a.w = null;
      for (let i = 7; i < 13; i++) {
        a.dot('#0E0818', P[i].x + 0.8, P[i].y + 1, 6.6);
        a.dot(cols[i % cols.length], P[i].x, P[i].y, 6.2);
        a.dot('#FFFFFF', P[i].x - 2, P[i].y - 2, 1.6, 0.75);
      }
      a.w = o;
    };
    a.through(g.head, () => {
      [
        ['126 196, 112 236, 112 276, 104 314', [OR, GR, CR, PK]],
        ['136 200, 130 240, 132 280, 128 322', [CR, PK, '#FFD23A', GR]],
        ['284 196, 296 236, 294 274, 302 310', [PK, CR, OR, GR]],
        ['274 202, 280 240, 276 280, 282 318', [GR, '#FFD23A', PK, CR]],
      ].forEach(([p, c], i) => a.sway([read(p)[0].x, 196], [-1.6, 1.8, -1.6], 2.2 + i * 0.17, () => strand(p, c)));
    });
    // face
    const FACE =
      '150 92, 134 118, 130 146, 130 172, 134 200, 146 228, 168 254, 194 270, 218 270, 244 254, 266 228, 279 200, 283 172, 283 146, 278 118, 262 92, 206 78';
    a.through(g.face, () => {
      a.form(K.b, FACE, () => {
        a.fill(K.l, '128 134, 140 110!, 176 104, 204 110!, 192 122, 166 122, 144 136');
        a.fill(K.l, '126 180!, 146 174, 172 182, 178 196, 164 210, 142 208, 130 196');
        a.fill(K.l, '182 258, 196 252, 212 256, 212 266, 196 270, 184 266');
        a.fill(K.s, '258 86, 264 116, 262 140, 266 162, 264 186, 254 208, 240 228, 232 246, 216 260, 210 274, 300 270, 300 86');
        a.fill(K.m, '142 160, 158 146, 182 148, 192 162, 184 176, 164 180, 146 174');
        a.fill(K.m, '220 162, 230 148, 254 146, 270 160, 264 174, 248 180, 230 176');
        a.fill(K.s, '222 142, 218 158, 217 174, 220 186, 230 190, 234 178, 228 166, 236 150, 232 140');
        a.fill(K.l, '200 142, 202 164, 196 180, 188 190, 188 199, 198 204, 212 202, 217 192, 213 176, 212 156, 213 142');
        a.fill(K.s, '180 202, 192 204, 202 208, 216 208, 226 204, 236 200, 240 209, 228 217, 208 219, 190 217, 178 211');
        a.fill(K.m, '200 219, 212 219, 216 225, 208 229, 199 225');
        a.fill(GR, '284 120, 279 150, 280 176, 275 202, 262 228, 244 250, 252 256, 276 236, 296 200, 296 120');
      });
      a.fill(K.h, '195 190, 202 186, 209 190, 207 198, 197 199');
      a.brush(K.h, 3.6, '207 152, 208 166, 205 178');
      a.fill(K.h, '136 184, 150 181, 160 187, 150 194, 138 193');
      a.fill(K.h, '150 112, 164 107, 176 110, 160 116');
      a.fill(K.x, '187 209, 194 205, 202 209, 197 213, 190 213');
      a.fill(K.x, '215 209, 223 205, 230 208, 227 213, 219 213');
      a.brush(K.d, [0.4, 3, 0.8], '186 192, 178 198, 178 207, 184 211');
      a.brush(K.x, [0.4, 3, 0.8], '230 191, 239 197, 239 206, 233 211');
    });
    a.through(g.face, () => {
      // eye paint, then eyes
      a.fill(OR, '184 160!, 176 148, 158 144, 140 150, 128 148!, 138 160, 146 163!, 164 152');
      a.fill(ORs, '228 160!, 236 148, 254 144, 270 150, 282 147!, 272 160, 264 163!, 248 152');
      const E = { white: '#FBEBDD', veil: '#7A4A4E', iris: '#200D0C', glow: '#7A3E20', lash: '#0D0610', lid: ORl, crease: K.x, under: K.d };
      eye(a, r, { i: [185, 169], o: [146, 163], up: 14, lo: 7, r: 9.8, fold: 5, lash: 4.6, wing: 0.16, flick: 5, lashes: 1 }, E);
      eye(
        a,
        r,
        { i: [227, 169], o: [264, 163], up: 14, lo: 7, r: 9.8, fold: 5, lash: 4.6, wing: 0.16, flick: 5, lashes: 1 },
        { ...E, lid: OR, white: '#E9D6D2' },
      );
      brow(a, r, { i: [188, 145], a: [162, 130], t: [138, 140], w: [7, 8, 0.6] }, -1, H.d);
      brow(a, r, { i: [226, 145], a: [251, 130], t: [274, 140], w: [7, 8, 0.6] }, 1, '#0A0510');
      a.clip(FACE, () => {
        a.brush(K.s, [0.3, 2 + r.smile * 1.8, 0.3], '172 212, 162 220, 160 232');
        a.brush(K.x, [0.3, 1.8 + r.smile * 1.6, 0.3], '244 212, 253 220, 254 231');
        if (r.pinch > 2) {
          a.brush(K.x, [0.4, 3.2, 0.4], '201 137, 204.5 151');
          a.brush(K.x, [0.4, 3.2, 0.4], '214 137, 211 151');
        }
        a.brush(K.d, [0.3, 2.4, 0.3], '194 253, 207 249, 220 252');
      });
    });
    a.through(g.fixed, () =>
      mouth(
        a,
        r,
        { l: [172, 231], r: [243, 230], c: [208, 233], uh: 11, lh: 14.5, cd: 3, pk: 8.5 },
        { u: '#A81E4C', l: '#EC3F73', h: '#FF9DB4', line: '#2B0713', in: '#3A0A18', teeth: '#FFF9F0', tongue: '#D9556A' },
      ),
    );
    // front hair, combed back in rows under the band
    a.through(g.head, () => {
      a.form(H.b, '132 130!, 146 108, 172 96, 206 92, 242 96, 266 108, 281 130!, 292 104, 280 70, 246 48, 206 42, 166 48, 134 70, 122 104', () => {
        a.fill(H.d, '236 40, 250 70, 262 104, 284 134, 310 120, 300 40');
        for (const p of [
          '138 116, 134 88, 158 56',
          '156 103, 154 78, 176 48',
          '178 96, 178 72, 194 44',
          '200 93, 200 70, 208 42',
          '222 94, 224 72, 224 44',
          '244 98, 248 78, 240 48',
          '264 107, 268 86, 258 54',
        ])
          a.plait(p, [14, 9], H.d, H.m, H.l);
      });
    });
    // headphones
    a.through(g.head, () => {
      a.brush('#0B0716', [22, 22, 22], '116 156, 122 100, 158 54, 206 38, 254 54, 290 100, 296 156');
      a.brush(OR, [16, 17, 16], '115 156, 121 99, 157 53, 206 37, 253 53, 289 99, 295 156');
      a.brush(ORs, [7, 7, 7], '222 45, 250 58, 283 102, 289 156');
      a.brush(ORl, [2, 4, 1], '112 148, 118 98, 154 50, 204 33');
      a.form('#0B0716', '122 138, 136 136, 142 152, 142 194, 136 212, 122 212');
      a.form('#0B0716', '290 138, 276 136, 271 152, 271 194, 277 212, 290 212');
      a.form(OR, '122 134, 108 138, 98 154, 96 176, 99 198, 110 212, 123 216, 129 200, 130 152', () => {
        a.fill(ORs, '124 130, 118 176, 124 220, 140 220, 140 130');
        a.fill(ORl, '108 140, 99 156, 97 178, 103 178, 106 156, 114 142');
      });
      a.form(ORs, '289 134, 303 138, 313 154, 315 176, 312 198, 301 212, 288 216, 282 200, 282 152', () => {
        a.fill('#A8420F', '300 130, 306 176, 296 220, 330 220, 330 130');
        a.fill(GR, '309 146, 314 176, 308 204, 322 204, 322 146');
      });
      a.oval(BK, 108, 176, 7.5, 22, 2);
      a.oval(GR, 107.4, 176, 5, 17, 2);
      a.oval(BK, 107.4, 176, 2.4, 9, 2);
      // boom mic
      a.line('#0B0716', 5, '112 212, 118 240, 140 258, 158 258');
      a.line('#4A3A72', 1.6, '111 214, 117 239, 139 256, 156 256');
      a.oval('#0B0716', 166, 257, 13, 10.5, -8);
      a.oval('#2E2352', 164, 255, 9, 6.5, -8);
      a.brush(OR, [3, 3, 3], '154 248, 152 257, 155 267');
    });
  },
};

// Naserian. Reads geysers for a living and notices everything. Beaded collar over a field jacket, round glasses, a very long stillness.
CAST.naserian = {
  name: 'Naserian',
  field(a) {
    a.raw('<path fill="#FF7E98" d="M0 0H400V400H0Z"/>');
    // the flamingo at her shoulder
    a.raw('<g transform="translate(9 -4)">');
    a.brush('#FFD6D0', t => mixN(70, 26, min(1, t * 1.7)), '452 470, 404 392, 372 322, 366 262, 384 202, 390 140, 372 84, 334 54');
    a.fill('#FFD6D0', '372 78, 356 48, 330 34, 302 38, 288 52, 290 68!, 306 78, 326 83, 346 89, 364 101, 380 126!');
    a.fill('#FFF4EA', '304 40, 288 44, 274 58, 268 76!, 284 84, 296 74, 304 60');
    a.fill('#5A1E4B', '280 52!, 268 66, 262 84, 268 102!, 280 92, 292 76!, 280 72');
    a.brush('#FFB3B5', [1, 6, 2], '376 110, 378 146, 368 200, 352 256');
    a.dot('#5A1E4B', 324, 52, 5);
    a.dot('#FFD23A', 324, 52, 2.8);
    a.dot('#5A1E4B', 324, 52, 1.2);
    a.raw('</g>');
  },
  draw(a, mood) {
    a.raw('<g transform="translate(-9 2)">');
    const K = { x: '#1C0A0F', d: '#311519', s: '#522522', m: '#653027', b: '#7D3E2D', l: '#B0633F', h: '#E9A56C' },
      H = { d: '#130A10', b: '#24151B', l: '#4C3038' };
    const J = { d: '#434E1E', s: '#64712C', b: '#8D9C3F', l: '#B8C663' },
      GO = '#F0B840',
      GOs = '#A66E1B',
      PAL = ['#D8231C', '#FFFDF6', '#1F49A8', '#FF9A3D', '#1E8A5C', '#FFFDF6'];
    const r = {
      ...REST,
      ...POSES[mood],
      ...{
        neutral: { roll: -1, wide: 1.08, smile: 0.1 },
        warm: { roll: -5, smile: 0.55 },
        laugh: { roll: -7, jaw: 9 },
        stern: { roll: 2 },
        sad: { roll: 5 },
        shock: { roll: 1 },
      }[mood],
    };
    const g = rig(r, {
      c: [200, 168],
      r: [84, 122],
      nose: [148, 208],
      mouth: 236,
      neck: [212, 306],
      cheeks: [
        [136, 200],
        [208, 204, 26],
      ],
    });
    // the collar is a disc lying on her shoulders: angles run clockwise from the right
    const CX = 204,
      CY = 330,
      RX = 134,
      RY = 54,
      at = (t, k, up = 0) => [CX + cos(t) * RX * k, CY + sin(t) * RY * k + up];
    const ring = (k0, k1, n, cols, from, to, off = 0) => {
      const by = new Map();
      for (let i = 0; i < n; i++) {
        const t0 = (i / n) * 2 * PI + off,
          t1 = ((i + 1) / n) * 2 * PI + off,
          tm = (t0 + t1) / 2;
        if (!(sin(tm) >= from && sin(tm) <= to)) continue;
        const c = cols[i % cols.length];
        by.set(
          c,
          (by.get(c) || '') +
            toD(a.P([[...at(t0, k0), 1], [...at(t0, k1), 1], at(tm, k1), [...at(t1, k1), 1], [...at(t1, k0), 1], at(tm, k0)]), true),
        );
      }
      for (const [c, d] of by) a.raw(`<path d="${d}" fill="${c}"/>`);
    };
    const collar = (from, to) => {
      const [R, W, B, O, G] = PAL;
      a.oval('#3A1020', CX, CY + 4, RX + 4, RY + 3);
      ring(0.9, 1, 60, [W, W, R, R, R], from, to);
      ring(0.8, 0.9, 40, [B, B, O, O, W], from, to);
      ring(0.7, 0.8, 50, [R], from, to);
      ring(0.61, 0.7, 40, [W, G, G, G, W, R, R, R], from, to);
      ring(0.52, 0.61, 32, [O, O, B, B], from, to);
      ring(0.44, 0.52, 40, [W], from, to);
      ring(0.36, 0.44, 24, [R, R, R, B], from, to);
      for (const k of [0.9, 0.8, 0.7, 0.61, 0.52, 0.44]) a.hoop('#3A1020', 1.3, CX, CY, RX * k, RY * k);
    };
    // jacket
    a.through(g.body, () => {
      a.form(J.b, '18 440!, 26 382, 52 344, 100 320, 160 304, 244 304, 300 318, 350 340, 380 380, 390 440!', () => {
        a.fill(J.s, '232 300, 310 318, 400 350, 410 450, 262 450, 290 392, 272 340');
        a.fill(J.l, '10 440, 24 382, 50 344, 96 320, 78 350, 54 384, 50 440');
        a.fill(J.d, '352 338, 340 372, 352 440, 410 440, 410 340');
        a.fill(J.d, '30 372!, 92 330!, 104 346!, 56 388!');
        a.fill(J.l, '26 362!, 84 318!, 98 338!, 48 380!');
        a.fill('#39431A', '374 362!, 318 322!, 306 342!, 354 382!');
        a.fill(J.s, '380 356!, 322 314!, 308 336!, 356 374!');
      });
      a.dot(GO, 56, 361, 3.4);
      a.dot(GOs, 349, 356, 3.4);
    });
    a.through(g.stiff, () => {
      // the far rim of the collar, behind her neck
      a.clip('30 260!, 374 260!, 374 338!, 30 338!', () => {
        collar(-1.1, 0.1);
        a.oval('#3A1020', CX, CY, RX, RY, 0, 0.34);
      });
    });
    // neck
    a.through(g.blend(262, 330), () => {
      a.form(K.b, '166 252!, 171 286, 164 312, 148 340!, 206 360!, 264 340!, 249 314, 244 288, 248 254, 264 192!, 200 192!', () => {
        a.fill(K.s, '160 262, 184 284, 204 300, 210 330, 204 370, 290 360, 290 180, 220 180');
        a.fill(K.d, '160 262, 184 278, 208 284, 228 268, 236 236, 236 180, 290 180, 270 214, 254 250, 240 282, 222 296, 200 298, 178 288');
        a.brush(K.l, 5, '176 296, 178 316, 184 342');
        a.brush(K.d, 3, '214 300, 222 322, 214 352');
      });
    });
    // the near half of the collar
    a.through(g.stiff, () => {
      const front = [
        ...[-0.12, 0.25, 0.7, 1.15, PI / 2, 2, 2.45, 2.9, PI + 0.12].map((t, i) => [...at(t, 1.05, 1), i === 0 || i === 8 ? 1 : 0]),
        ...[PI, 2.6, 2.1, PI / 2, 1.04, 0.54, 0].map((t, i) => [...at(t, 0.36, 0), i === 0 || i === 6 ? 1 : 0]),
      ];
      a.clip(front, () => {
        collar(-0.2, 1.1);
      });
      a.clipOval(CX, CY + 4, RX + 4, RY + 3, 0, () => {
        a.fill('#3A1020', '222 340, 258 350, 286 400, 380 400, 380 300, 250 320', 0.32);
        a.fill('#3A1020', '148 334, 176 350, 206 354, 240 348, 262 334, 268 348, 238 366, 200 369, 158 358', 0.42);
      });
      for (let i = 0; i < 17; i++) {
        const t = 0.2 + (i / 16) * (PI - 0.4),
          p = at(t, 1.07, 4);
        a.dot('#3A1020', p[0] + 1, p[1] + 1.4, 5);
        a.dot(t < 1.3 ? '#A9B4C4' : '#E9EEF4', p[0], p[1], 4.2);
      }
    });
    // skull, ear
    a.through(g.head, () => {
      a.form(H.b, '134 130, 138 96, 160 70, 200 58, 244 64, 276 92, 288 132, 282 172, 262 206, 240 214, 200 150', () => {
        a.fill(H.l, '132 126, 140 94, 162 70, 202 58, 222 60, 190 74, 164 92, 152 110');
        a.fill(H.d, '248 60, 266 96, 268 140, 252 180, 250 220, 310 220, 310 60');
      });
      a.form(K.b, '250 164, 262 152, 275 158, 276 176, 268 194, 264 210, 262 224, 256 228, 250 222, 250 200', () => {
        a.fill(K.s, '262 150, 270 168, 262 190, 258 230, 290 230, 290 150');
        a.fill(K.d, '256 168, 264 162, 269 170, 262 184, 256 184');
      });
      a.fill(K.d, '255 205, 260.5 207, 260 219, 254 219');
      a.sway([257, 216], [-5, 5, -5], 2.9, () => {
        for (const [c, q] of [
          ['#3A1020', 15.5],
          [PAL[0], 14.5],
          [PAL[1], 11],
          [PAL[2], 8],
          [PAL[3], 4.4],
        ])
          a.dot(c, 259, 240, q);
      });
    });
    // face
    const FACE =
      '156 92, 140 110, 132 134, 128 152, 132 168, 126 186, 130 208, 138 230, 146 254, 156 272, 172 280, 190 276, 216 260, 238 236, 250 208, 254 170, 250 132, 236 104, 200 86';
    a.through(g.face, () => {
      a.form(K.b, FACE, () => {
        a.fill(K.l, '122 150, 134 116, 152 96!, 180 96, 192 104!, 178 122, 158 134, 142 148!');
        a.fill(K.l, '122 188!, 138 186, 154 192, 156 204, 146 214, 130 210');
        a.fill(K.l, '188 194!, 210 188, 228 188!, 222 200, 202 208, 188 206');
        a.fill(K.l, '150 262, 160 257, 172 260, 172 270, 160 276, 150 270');
        a.fill(K.s, '232 96, 240 130, 236 158, 232 180, 230 196, 216 210, 206 226, 206 242, 200 258, 184 270, 178 284, 270 280, 280 96');
        a.fill(K.d, '252 172, 247 200, 234 226, 214 250, 190 270, 196 288, 270 280, 270 170');
        a.fill(K.m, '128 158, 140 152, 154 154, 158 168, 152 180, 138 184, 128 176');
        a.fill(K.s, '180 154, 200 150, 222 154, 234 166, 226 180, 206 186, 186 182, 176 170');
        a.fill(K.s, '172 146, 170 162, 164 180, 160 194, 164 204, 170 198, 176 188, 178 174, 184 160, 186 148, 180 142');
        a.fill(K.l, '156 152, 158 172, 152 188, 144 200, 143 210, 152 213, 160 206, 160 192, 164 176, 166 160, 164 150');
        a.fill(K.s, '136 211, 142 213, 150 217, 158 214, 164 206, 172 208, 178 213, 175 221, 162 223, 148 224, 138 219');
        a.fill(K.m, '152 223, 156.4 222.4, 160.4 229, 157 232.4, 152.4 230');
      });
      a.fill(K.h, '145 200, 151 197, 156 202, 152 208, 145 208');
      a.brush(K.h, 3.2, '161 160, 160 174, 156 188');
      a.fill(K.h, '130 192, 139 190, 146 194, 138 199, 130 198');
      a.fill(K.x, '141 216, 146 214, 151 217, 147 220, 142 219');
      a.fill(K.x, '158 217, 164 212, 171 214, 168 219, 162 220');
      a.brush(K.d, [0.4, 2.8, 0.7], '168 200, 177 205, 178 214, 173 219');
      a.brush(K.d, [0.4, 2, 0.7], '138 204, 135 210, 137 216');
    });
    a.through(g.face, () => {
      const E = { white: '#F6E9DB', veil: '#7A4A3C', iris: '#26100C', glow: '#7C4422', lash: '#14080C', lid: K.m, crease: K.x, under: K.d };
      eye(a, r, { i: [152, 172], o: [129, 168], up: 11, lo: 5.4, r: 7.2, fold: 5, lash: 3, wing: 0.1, flick: 1.6, lid: 0.08 }, { ...E, lid: K.b });
      eye(a, r, { i: [179, 174], o: [219, 169], up: 12, lo: 6, r: 9, fold: 6, lash: 3.6, wing: 0.08, flick: 2, lid: 0.08 }, E);
      brow(a, r, { i: [157, 144], a: [141, 137], t: [129, 146], w: [4.8, 5.6, 0.6] }, -1, H.d);
      brow(a, r, { i: [178, 145], a: [207, 134], t: [232, 147], w: [5.6, 6.4, 0.6] }, 1, H.d);
      a.clip(FACE, () => {
        a.brush(K.s, [0.3, 1.8 + r.smile * 2, 0.3], '180 214, 192 224, 196 238');
        if (r.pinch > 2) a.brush(K.d, [0.4, 2.8, 0.4], '168 142, 170 150, 168 158');
        a.brush(K.s, [0.3, 2.4, 0.3], '177 262, 168 257.6, 159 260');
        if (r.lines) a.brush(K.s, [0.2, 2.2, 0.2], '150 126, 168 119, 190 121, 210 117');
      });
    });
    a.through(g.fixed, () =>
      mouth(
        a,
        r,
        {
          l: [143, 236],
          r: [195, 234],
          c: [160, 237.5],
          uh: 8.5,
          lh: 12,
          cd: 2.4,
          pk: 6,
          laugh: { open: 17, cx: 3, ox: 3, cy: -7, teeth: 0.5 },
          smile: { cx: 3, cy: -4.4 },
        },
        { u: '#5E2528', l: '#97463C', h: '#CF7F63', line: '#22090F', in: '#360D16', teeth: '#FFF7E8', tongue: '#B8433F' },
      ),
    );
    a.through(g.head, () => a.brush(mix(H.b, K.b, 0.45), [2, 5.4, 2], '132 134, 140 111, 156 94, 178 87.5, 204 87.5, 235 105, 249 133, 252 160'));
    // glasses, and the pencil she has been looking for
    a.through(g.head, () => {
      a.fill('#FF9A3D', '232 158!, 290 133!, 294 141!, 236 166!');
      a.fill('#FFD23A', '232 158!, 290 133!, 291.6 136.4!, 233.4 161.4!');
      a.fill('#FFE7C4', '232 158!, 236 166!, 222 167!');
      a.fill(H.d, '226 163!, 228 166.6!, 222 167!');
      a.fill('#E9EEF4', '290 133!, 294 141!, 299 139!, 295 131!');
      a.fill('#D8231C', '295 131!, 299 139!, 304 136, 301 129');
      a.brush(GOs, [4, 4, 3.4], '229 172, 246 168, 262 168');
      for (const [x, y, rx, ry] of [
        [139, 176, 16.5, 26.5],
        [201, 177, 29, 28],
      ]) {
        a.clipOval(x, y, rx, ry, 0, () => {
          a.fill(
            '#DDF3F8',
            [
              [x - rx * 1.1, y - ry * 0.1, 1],
              [x - rx * 0.1, y - ry * 1.1, 1],
              [x + rx * 0.32, y - ry * 1.1, 1],
              [x - rx * 1.1, y + ry * 0.42, 1],
            ],
            0.34,
          );
          a.fill(
            '#DDF3F8',
            [
              [x - rx * 0.9, y + ry * 0.62, 1],
              [x + rx * 0.72, y - ry * 1.04, 1],
              [x + rx * 0.86, y - ry * 0.96, 1],
              [x - rx * 0.72, y + ry * 0.82, 1],
            ],
            0.26,
          );
        });
        a.hoop(GOs, 5, x + 0.8, y + 1, rx, ry);
        a.hoop(GO, 3.4, x, y, rx, ry);
      }
      a.brush(GO, [3.6, 4, 3.6], '155 172, 163 167, 172 171');
      a.dot('#FFF3CF', 181, 157, 1.8);
    });
    a.raw('</g>');
  },
};

// Radi, "lightning". Stunt driver of the Moto gorge. Hair still smouldering, half an eyebrow left, and the helmet that took the rest.
CAST.radi = {
  name: 'Radi',
  field(a) {
    a.raw('<path fill="#FF5A1F" d="M0 0H400V400H0Z"/><path fill="#FFD23A" d="M250-10H70L18 214H128L64 410H190L392 132H262L330-10Z"/>');
  },
  draw(a, mood) {
    const K = { x: '#240E10', d: '#44201F', s: '#6B3828', m: '#83492F', b: '#9C5B36', l: '#C9854C', h: '#F4BC7E' },
      H = { d: '#140B12', b: '#26161D', m: '#3A242B', l: '#6B4245' };
    const BA = '#2E2636',
      BAs = '#1A1422',
      BAl = '#4D4159',
      SU = '#FFD23A',
      SUs = '#D99A1C',
      LA = '#FF5A1F',
      CR = '#FFF3DC';
    const r = {
      ...REST,
      ...POSES[mood],
      ...{
        neutral: { roll: 7, smile: 0.75, low: 0.3, mouth: 'grin', brow: [0, -3, -2], tilt: -2 },
        warm: { roll: 4, pitch: 4, smile: 0.4, low: 0.25, lid: 0.24, mouth: 'smile', brow: [-5, -3, 1], tilt: 0 },
        laugh: { roll: 13, pitch: -10, tilt: -3 },
        stern: { roll: 2 },
        sad: { roll: -5, pitch: 9 },
        shock: { roll: 5 },
      }[mood],
    };
    const g = rig(r, {
      c: [190, 164],
      r: [86, 128],
      nose: [156, 202],
      mouth: 238,
      neck: [208, 304],
      cheeks: [
        [136, 200],
        [212, 202, 28],
      ],
    });
    a.raw('<g transform="matrix(-1.04 0 0 1.04 404 0)">');
    // suit
    a.through(g.body, () => {
      a.form(BA, '6 440!, 12 384, 36 342, 82 316, 148 296, 252 294, 318 312, 372 338, 398 380, 404 440!', () => {
        a.fill(BAs, '246 294, 320 310, 420 350, 420 450, 300 450, 300 390, 282 344');
        a.fill(BAl, '0 440, 12 384, 36 342, 84 314, 66 342, 44 376, 40 440');
        const spot = (x, y, s, q) => a.oval(BAs, x, y, 5.4 * s, 4.2 * s, q * 57);
        a.form(SU, '4 420, 10 382, 36 341, 84 315, 126 303!, 118 334, 96 356, 72 384, 62 430', () => {
          a.fill('#FFE684', '0 420, 12 380, 38 340, 70 322, 46 356, 28 396, 24 430');
          for (const [x, y, s, q] of [
            [94, 322, 1, 0.3],
            [74, 334, 0.8, 1.4],
            [92, 344, 1.1, 2.2],
            [52, 346, 1, 0.8],
            [68, 356, 1.1, 0.1],
            [40, 364, 0.8, 1.9],
            [54, 374, 1.1, 1],
            [74, 378, 0.9, 0.4],
            [32, 384, 1.1, 1.2],
            [56, 396, 1.1, 0.2],
            [112, 312, 0.8, 1],
            [108, 332, 0.7, 0.6],
            [22, 404, 1, 0.5],
            [84, 366, 0.7, 0],
          ])
            spot(x, y, s, q);
        });
        a.form(SUs, '274 298!, 320 311, 374 338, 400 382, 404 430, 372 430, 356 380, 326 348, 290 330', () => {
          for (const [x, y, s, q] of [
            [300, 314, 1, 0.3],
            [318, 324, 0.9, 1],
            [334, 332, 1.1, 1.4],
            [350, 344, 0.8, 2],
            [364, 356, 1.1, 2.2],
            [376, 376, 1, 0.8],
          ])
            spot(x, y, s, q);
        });
      });
    });
    a.through(g.body, () => a.fill('#0F0B16', '146 272!, 262 268!, 300 300, 262 346, 200 366, 140 340, 112 300'));
    // neck
    a.through(g.blend(262, 312), () => {
      a.form(K.b, '158 254!, 162 290, 148 318!, 200 356!, 262 316!, 248 292, 240 226!', () => {
        a.fill(K.s, '154 262, 178 286, 202 300, 210 322, 204 366, 290 330, 270 230');
        a.fill(K.d, '154 264, 178 284, 208 290, 236 272, 254 236, 264 280, 236 300, 206 306, 174 296');
        a.brush(K.d, [0.6, 3.6, 0.6], '216 304, 226 322, 212 346');
        a.brush(K.l, [0.6, 5, 0.6], '162 296, 172 316, 192 340');
        a.brush(K.s, [0.4, 3, 0.4], '186 318, 194 326, 204 322');
      });
    });
    // collar, open, with a scorched edge
    a.through(g.body, () => {
      a.form(SU, '158 282!, 138 296, 128 318, 146 350, 196 392!, 206 370!, 172 338, 156 310', () =>
        a.fill(SUs, '160 286, 146 316, 176 352, 214 392, 214 360, 176 330'),
      );
      a.form(BA, '150 276!, 118 292, 100 318!, 128 362!, 184 398!, 200 386!, 152 346, 138 316', () => {
        a.fill(BAl, '146 276, 114 292, 98 318, 112 332, 126 308');
        a.line(SU, 1.6, '110 318, 134 354, 186 388', 'stroke-dasharray="4 3"');
      });
      a.form(BAs, '256 276!, 294 292, 312 318!, 280 362!, 218 402!, 200 386!, 244 344, 256 312', () => {
        a.fill('#0F0B16', '290 290, 300 320, 230 400, 320 380, 330 300');
        a.line(SUs, 1.6, '304 316, 276 354, 218 390', 'stroke-dasharray="4 3"');
      });
    });
    // ear
    a.through(g.head, () => {
      a.form(K.s, '246 164, 258 156, 268 166, 266 184, 256 202, 246 200', () => a.fill(K.d, '251 170, 260 168, 260 180, 253 190'));
      a.dot(CR, 255, 200, 3);
    });
    // hair behind
    // each twist burnt down like a match: rope, a live orange ring, ash
    const twist = ([x0, y0, x1, y1, x2, y2], w, back) => {
      const p = [
          [x0, y0],
          [x1, y1],
          [x2, y2],
        ],
        W = walk(a.P(p), 20),
        e = W[19],
        q = W[16],
        l = hypot(e.x - q.x, e.y - q.y) || 1,
        u = ((e.x - q.x) / l) * w,
        v = ((e.y - q.y) / l) * w,
        o = a.w,
        at = (k, s = 0, c) => [e.x + u * k - v * s, e.y + v * k + u * s, c];
      a.w = null;
      a.fill(back ? '#6E5A60' : '#B9ABA8', [
        at(-0.2, -0.3, 1),
        at(0.3, -0.3),
        at(0.5, -0.12),
        at(0.42, 0.04),
        at(0.62, 0.16),
        at(0.34, 0.3),
        at(-0.2, 0.3, 1),
      ]);
      if (!back) a.fill('#E6DCD4', [at(-0.2, -0.3, 1), at(0.3, -0.3), at(0.46, -0.14), at(0.1, -0.1), at(-0.2, -0.06, 1)]);
      a.w = o;
      a.plait(p, [w, w * 0.66], H.d, back ? H.b : H.m, back ? null : H.l);
      a.w = null;
      a.fill(back ? '#A6340F' : '#FF6A1F', [
        at(-0.36, -0.36, 1),
        at(-0.02, -0.35, 1),
        at(0.08, 0),
        at(-0.02, 0.35, 1),
        at(-0.36, 0.36, 1),
        at(-0.26, 0),
      ]);
      if (!back) a.fill('#FFF0A8', [at(-0.22, -0.24), at(-0.1, -0.26), at(-0.02, 0), at(-0.1, 0.26), at(-0.22, 0.24), at(-0.15, 0)]);
      a.w = o;
    };
    a.through(g.back, () => {
      for (const t of [
        [256, 116, 284, 96, 308, 100],
        [250, 98, 280, 72, 306, 64],
        [232, 84, 256, 48, 280, 32],
        [208, 74, 222, 38, 240, 16],
        [178, 72, 178, 36, 188, 10],
        [150, 82, 140, 48, 144, 22],
        [136, 96, 114, 70, 108, 46],
      ])
        twist(t, 17, 1);
    });
    // face
    const FACE =
      '138 98, 127 124, 123 146, 127 162, 120 180, 123 204, 130 228, 136 252, 146 274, 162 287, 190 287, 210 277, 234 254, 245 230, 250 200, 254 160, 250 120, 236 98, 190 86';
    a.through(g.face, () => {
      a.form(K.b, FACE, () => {
        a.fill(K.l, '118 140, 132 110, 156 98!, 186 102, 190 112!, 164 122, 144 140!');
        a.fill(K.l, '116 182!, 134 178, 152 186, 150 198, 138 206, 122 204');
        a.fill(K.l, '194 184!, 216 180, 234 180!, 226 194, 206 200, 192 196');
        // stubble as one flat shape
        a.fill(K.m, '250 176, 242 210, 224 232, 212 226, 196 222, 170 222, 144 224, 130 230, 128 300, 260 300, 266 176');
        a.fill(K.b, '156 262, 168 257, 184 260, 186 274, 170 282, 156 276');
        a.fill(K.s, '234 92, 244 124, 241 146, 236 164, 238 184, 224 204, 212 222, 214 242, 204 262, 188 276, 184 294, 270 294, 280 92');
        a.fill(K.d, '252 180, 246 212, 236 238, 212 262, 196 278, 210 294, 270 280, 270 180');
        a.fill(K.m, '126 158, 138 150, 156 152, 168 150, 168 166, 160 178, 144 182, 128 174');
        a.fill(K.m, '188 150, 210 146, 232 152, 240 164, 230 176, 210 182, 192 178, 184 166');
        // a nose that has met a steering wheel
        a.fill(K.s, '182 144, 180 158, 176 166, 180 176, 172 188, 171 200, 175 208, 181 200, 187 194, 190 180, 194 164, 198 150, 192 140');
        a.fill(K.l, '164 150, 166 164, 158 174, 162 184, 153 196, 153 206, 162 210, 170 202, 170 188, 174 178, 170 168, 174 152');
        a.fill(K.s, '143 206, 151 209, 160 213, 170 210, 177 201, 184 204, 190 211, 186 219, 172 221, 156 221, 145 217');
        a.fill(mix(K.m, K.s, 0.5), '161.6 221.8, 166 221.2, 169.6 229, 165.6 232.4, 161 230');
      });
      a.fill(K.h, '154 194, 161 190, 166 196, 163 203, 154 203');
      a.brush(K.h, 3.4, '168 154, 169 164, 164 171');
      a.brush(K.h, 3, '162 178, 165 184, 161 190');
      a.fill(K.x, '148 213, 154 210, 159 214, 155 217, 149 216');
      a.fill(K.x, '167 214, 173 208, 181 210, 178 216, 171 218');
      a.brush(K.d, [0.4, 3, 0.8], '177 194, 187 199, 189 210, 183 216');
      a.brush(K.d, [0.4, 2.2, 0.8], '145 199, 141 206, 143 214');
      // scar and plaster
      a.brush('#D79A78', [0.6, 3.4, 0.4], '222 192, 226 206, 222 222, 226 234');
      for (const [x, y] of [
        [225, 202],
        [224, 213],
        [224, 224],
      ])
        a.brush(
          '#D79A78',
          [1.2, 1.6, 1],
          [
            [x - 5, y + 1],
            [x + 5, y - 1],
          ],
        );
      a.through(
        (x, y) => {
          const c = cos(-0.3),
            k = sin(-0.3);
          return g.face(141 + x * c - y * k, 194 + x * k + y * c);
        },
        () => {
          a.fill(CR, '-13 -4.5, -9 -6!, 9 -6!, 13 -4.5, 13 4.5, 9 6!, -9 6!, -13 4.5');
          a.fill('#EBC9A0', '-5 -6!, 5 -6!, 5 6!, -5 6!');
          for (const [x, y] of [
            [-2, -2.5],
            [2, -2.5],
            [-2, 2.5],
            [2, 2.5],
          ])
            a.dot('#B98A5C', x, y, 0.8);
        },
      );
    });
    a.through(g.face, () => {
      const E = { white: '#FBECD9', veil: '#8F5A42', iris: '#2E140D', glow: '#8F4E24', lash: '#160A0D', lid: K.m, crease: K.d, under: K.d };
      eye(a, r, { i: [158, 169], o: [129, 165], up: 11, lo: 6, r: 8, fold: 5, lash: 2.8 }, { ...E, lid: K.b });
      eye(a, r, { i: [186, 170], o: [227, 165], up: 12, lo: 6.4, r: 9, fold: 5.6, lash: 3.2 }, E);
      a.brush(K.s, [0.2, 2.4, 0.3], '192 181, 208 186, 226 180');
      const cf = 0.8 + r.smile * 1.6;
      a.brush(K.d, [cf, cf * 0.8, 0.1], '232 166, 240 164, 245 159');
      a.brush(K.d, [cf, cf * 0.8, 0.1], '232 170, 241 171, 246 171');
      // brows: one with a bite out of it, one that is mostly a memory
      const far = { i: [163, 150], a: [143, 139], t: [126, 147], w: [7.4, 7.6, 0.8] };
      brow(a, r, far, -1, H.b);
      a.through(
        (x, y) => g.face(x, y + r.brow[1] * 0.8),
        () => a.brush(K.l, [3.6, 4, 3.6], '150 135, 146 149'),
      );
      a.through(
        (x, y) => g.face(x + r.pinch * -0.8, y + mixN(r.brow[0], r.brow[1], ramp(184, 214, x))),
        () => {
          a.fill(H.b, '183 148!, 194 140, 207 134!, 205 138!, 211 135!, 209 140!, 215 139!, 207 143!, 211 146!, 201 146, 186 155!');
          for (const [x, y, w] of [
            [219, 135, 1.8],
            [225, 139, 1.5],
            [222, 142, 1.2],
            [231, 141, 1.4],
            [236, 146, 1],
          ])
            a.brush(
              H.b,
              [w, w * 0.9, 0.3],
              [
                [x, y + 1.6],
                [x + 2.4, y - 0.4],
                [x + 5, y - 1.4],
              ],
            );
          a.brush('#D1885C', [0.4, 2, 0.4], '216 146, 226 146, 236 152');
        },
      );
      a.clip(FACE, () => {
        const nf = 1.6 + r.smile * 2;
        a.brush(K.d, [0.4, nf, 0.4], '192 210, 208 222, 214 238, 211 252');
        a.brush(K.s, [0.4, nf * 0.8, 0.4], '140 214, 131 224, 129 238');
        if (r.pinch > 2) {
          a.brush(K.d, [0.4, 3.2, 0.4], '178 138, 177 155');
          a.brush(K.d, [0.4, 2.4, 0.4], '169 142, 171 154');
        }
        if (r.lines) a.brush(K.s, [0.2, 2.4, 0.2], '142 124, 164 117, 188 120, 210 116');
        a.brush(K.d, [0.6, 2.4, 0.4], '170 266, 171 273, 169 279');
        a.brush(K.d, [0.3, 2.4, 0.3], '184 259, 173 254, 162 257');
      });
    });
    a.through(g.fixed, () =>
      mouth(
        a,
        r,
        {
          l: [139, 239.5],
          r: [207, 233],
          c: [167, 241.5],
          uh: 7,
          lh: 10.5,
          cd: 2,
          pk: 7,
          grin: { open: 11, cx: 4.5, cy: -5 },
          laugh: { cx: 5, cy: -8, ox: 2 },
          smile: { cx: 3, cy: -4 },
          tooth(a, t) {
            a.fill('#3A0D14', [
              [t.C[0] + 5, t.T + t.h * 1.3, 1],
              [t.C[0] + 7, t.T + t.h * 0.55, 1],
              [t.C[0] + 12, t.T + t.h * 0.8, 1],
              [t.C[0] + 13, t.T + t.h * 1.3, 1],
            ]);
            a.brush(
              '#DCC4AC',
              [1, 1, 0.4],
              [
                [t.C[0] + 1, t.T],
                [t.C[0] + 1.6, t.T + t.h * 0.95],
              ],
            );
          },
        },
        { u: '#6B2F2B', l: '#A65342', h: '#DC8D6B', line: '#2A0D12', in: '#3A0D14', teeth: '#FFF8EA', tongue: '#C74A45' },
      ),
    );
    // sparks, and the last of the smoke
    a.through(g.head, () => {
      for (const [p, w] of [
        ['186 14, 176 2, 188 -10, 178 -24', 7],
        ['112 44, 98 34, 104 20, 92 6', 7],
        ['286 34, 298 20, 290 6, 304 -10', 7],
      ])
        a.sway([read(p)[0].x, read(p)[0].y], [-7, 9, -7], 3.4, () => a.brush('#FFFFFF', [0.6, w, 0.4], p, 0.42));
      for (const [x, y, s] of [
        [98, 20, 3],
        [128, 14, 2.2],
        [212, 4, 2.6],
        [262, 22, 2.4],
        [318, 52, 3],
        [328, 88, 2.2],
        [92, 72, 2],
      ])
        a.fill('#FFF3C4', [
          [x, y - s * 1.6, 1],
          [x + s, y, 1],
          [x, y + s * 1.6, 1],
          [x - s, y, 1],
        ]);
    });
    // hair in front
    a.through(g.head, () => {
      a.form(H.b, '134 118!, 146 104, 170 97, 200 97, 230 104, 246 124, 250 162!, 262 142, 264 108, 248 82, 216 68, 176 68, 146 78, 130 98', () =>
        a.fill(H.d, '214 98, 240 112, 250 166, 290 160, 280 70, 230 60'),
      );
      for (const t of [
        [242, 118, 268, 104, 288, 118],
        [238, 104, 262, 78, 290, 78],
        [222, 98, 240, 60, 264, 46],
        [200, 95, 208, 54, 226, 28],
        [178, 95, 174, 52, 182, 24],
        [160, 99, 144, 62, 144, 36],
        [146, 106, 120, 82, 112, 58],
        [192, 98, 194, 70, 206, 48],
        [166, 100, 158, 76, 162, 52],
      ])
        twist(t, 18);
    });
    // the helmet that took the rest, and his glove on it
    a.through(g.body, () => {
      a.form(CR, '246 440!, 238 392, 250 346, 286 318, 330 314, 370 332, 392 368, 396 440!', () => {
        a.fill('#C9B7A6', '330 310, 356 340, 366 384, 360 440, 410 440, 410 320');
        a.fill(LA, '296 312!, 322 310!, 306 346!, 330 344!, 284 408!, 298 366!, 276 370!');
        a.fill('#C23A10', '360 330, 372 352, 356 366, 378 380, 366 440, 420 440, 420 330');
        a.form(BAs, '236 380!, 262 362, 300 372, 322 394, 326 440!, 236 440!', () => {
          a.fill('#4D4159', '240 384, 262 368, 280 372, 254 400, 246 440, 230 440');
          a.fill('#8B7D99', '262 376, 270 374, 254 398, 250 396');
          a.line('#BDB2C9', 1.3, [
            [296, 376, 1],
            [288, 392, 1],
            [298, 400, 1],
            [290, 420, 1],
          ]);
          a.line('#BDB2C9', 1.1, [
            [288, 392, 1],
            [276, 398, 1],
            [270, 412, 1],
          ]);
        });
        for (const p of ['336 330, 350 342, 356 356', '342 328, 358 344', '270 340, 284 334, 296 336']) a.brush('#7A6A66', [0.4, 2, 0.3], p);
        a.line(BAs, 3, '236 380, 262 362, 300 372, 322 394, 327 440');
        a.fill(BAs, '340 366!, 344 376!, 355 376!, 346 383!, 350 394!, 340 387!, 330 394!, 334 383!, 325 376!, 336 376!');
      });
      for (const [x0, y0, x1, y1, x2, y2] of [
        [352, 322, 336, 330, 324, 346],
        [364, 330, 350, 340, 340, 356],
        [376, 342, 363, 352, 355, 367],
        [386, 356, 376, 366, 369, 378],
      ]) {
        a.brush(
          '#0F0B16',
          [17, 17, 14],
          [
            [x0, y0 + 2],
            [x1, y1 + 2],
            [x2, y2 + 2],
          ],
        );
        a.line(BA, 13, [
          [x0, y0],
          [x1, y1],
          [x2, y2],
        ]);
        a.line(SU, 3, [
          [x1 + 3, y1 - 6],
          [x1 + 7, y1 + 3],
        ]);
      }
    });
    a.raw('</g>');
  },
};

// Director Sable. Silver hair, black coat, both hands on a cane. Courteous to everyone and standing in front of an eclipse of his own making.
CAST.sable = {
  name: 'Director Sable',
  field(a) {
    a.raw('<path fill="#A7BFCC" d="M0 0H400V400H0Z"/>');
    a.dot('#D5E3E9', 200, 170, 170);
    a.dot('#FFF6DE', 196, 167, 157);
    a.dot('#0D1019', 201, 171, 155);
  },
  draw(a, mood) {
    const K = { x: '#1B1118', d: '#2E1F28', s: '#4B343A', m: '#694A46', b: '#8A6351', l: '#B78E72', h: '#EBCDAF' },
      S = { d: '#3E475A', s: '#6B788B', b: '#A9B5C1', l: '#E8EEF2' };
    const BK = '#171A25',
      BKd = '#0A0C13',
      BKl = '#2C3142',
      RIM = '#8FA9BC';
    const r = {
      ...REST,
      ...POSES[mood],
      ...{
        neutral: { pitch: 2, lid: 0.16, low: 0.08 },
        warm: { roll: -2, smile: 0.3, lid: 0.24, low: 0.25 },
        laugh: { roll: -2, pitch: -3, smile: 0.5, lid: 0.62, low: 0.35, arc: 0.5, mouth: 'grin', jaw: 5, lift: -2, brow: [-2, -5, -3] },
        stern: { pitch: 6, dy: 4 },
        sad: { roll: 3, pitch: 8 },
        shock: { pitch: -2, dy: -3, wide: 1.2, brow: [-8, -9, -5], jaw: 6, lift: -5 },
      }[mood],
    };
    const g = rig(r, {
      c: [204, 160],
      r: [86, 126],
      nose: [206, 200],
      mouth: 240,
      neck: [204, 306],
      cheeks: [
        [158, 196],
        [252, 196],
      ],
    });
    // coat
    a.through(g.body, () =>
      a.form(BK, '6 440!, 12 384, 34 342, 74 316, 128 296, 282 296, 334 316, 374 342, 394 384, 400 440!', () => {
        a.fill(BKl, '0 440, 12 384, 34 342, 80 312, 66 336, 42 370, 38 440');
        a.fill(BKd, '262 296, 340 312, 420 350, 420 450, 300 450, 304 380');
        a.brush(RIM, [1, 3, 1], '12 400, 22 362, 48 332, 84 314');
      }),
    );
    a.through(g.blend(262, 306), () =>
      a.form(BKd, '160 240!, 158 290, 150 330!, 206 380!, 262 330!, 252 290, 250 240!', () => {
        a.brush(BKl, [1, 8, 1], '160 268, 190 286, 232 284');
        a.brush(BKl, [1, 6, 1], '158 288, 188 304, 226 302');
      }),
    );
    // hair behind
    a.through(g.head, () =>
      a.form(S.s, '140 168!, 128 134, 130 96, 148 58, 180 38, 208 33, 238 38, 268 58, 284 96, 284 134, 270 168!', () => {
        a.fill(S.d, '226 30, 262 80, 262 170, 300 170, 300 30');
        a.fill(S.b, '120 170, 126 96, 150 54, 172 44, 146 90, 140 130, 146 170');
      }),
    );
    // ears
    a.through(g.head, () => {
      a.form(K.b, '141 154, 131 150, 126 162, 130 182, 138 198, 146 198', () => a.fill(K.s, '137 160, 131 162, 134 178, 142 190, 148 176'));
      a.form(K.d, '267 154, 277 150, 282 162, 278 182, 270 198, 262 198');
    });
    // face
    const FACE =
      '156 92, 144 114, 140 140, 139 166, 137 184, 146 210, 152 236, 166 260, 186 276, 222 276, 241 260, 255 236, 261 210, 270 184, 268 166, 267 140, 263 114, 252 92, 204 80';
    a.through(g.face, () => {
      a.form(K.b, FACE, () => {
        a.fill(K.l, '140 132, 148 106!, 172 96, 200 98!, 196 118, 176 122, 152 138!');
        a.fill(K.l, '134 176!, 150 176, 172 184, 176 194, 160 200, 144 196');
        a.fill(K.l, '182 254, 196 250, 206 254, 204 268, 190 272, 182 266');
        // hollow cheek, lit side
        a.fill(K.m, '138 192, 152 206, 166 216, 172 232, 170 252, 182 276, 150 270, 130 220');
        a.fill(K.s, '140 202, 152 218, 160 240, 172 264, 150 262, 136 224');
        // the eclipsed half
        a.fill(
          K.s,
          '222 78, 226 104, 220 126, 218 142, 211 154, 212 172, 215 190, 220 202, 216 214, 209 222, 211 238, 208 250, 211 262, 206 282, 290 282, 290 78',
        );
        a.fill(
          K.d,
          '252 84, 254 120, 246 142, 224 146, 218 158, 224 172, 244 178, 254 186, 250 204, 236 220, 234 244, 224 262, 222 284, 290 284, 290 84',
        );
        a.fill(K.m, '224 180!, 240 184, 252 184!, 246 200, 234 212, 225 200');
        a.fill(K.m, '148 156, 162 148, 184 150, 192 160, 184 172, 166 176, 150 170');
        // a long narrow nose
        a.fill(K.l, '198 142, 200 164, 196 184, 190 196, 191 205, 200 210, 210 208, 214 198, 211 182, 210 160, 211 144');
        a.fill(K.s, '188 206, 196 211, 206 214, 216 211, 224 205, 226 214, 212 220, 200 220, 188 214');
        a.fill(K.m, '201.5 221, 205.6 221, 207.6 230, 204.4 233.4, 200.6 230.4');
      });
      a.fill(K.h, '195 196, 201 193, 206 197, 204 204, 196 204');
      a.brush(K.h, 3.4, '203 150, 204 166, 201 184');
      a.fill(K.h, '142 182, 154 180, 164 186, 154 191, 143 189');
      a.fill(K.h, '156 114, 168 106, 182 106, 168 115');
      a.fill(K.x, '193 212, 198 209, 204 212, 200 215, 195 215');
      a.fill(K.x, '210 212, 216 208, 221 211, 218 215, 212 215');
      a.brush(K.s, [0.4, 2.8, 0.8], '192 196, 185 203, 187 212');
      a.brush(K.x, [0.4, 2.8, 0.8], '219 194, 226 202, 224 211');
      a.brush(RIM, [0.4, 3, 0.4], '264 118, 268 146, 269 184, 260 212, 253 236');
    });
    a.through(g.face, () => {
      const E = {
        white: '#E9E4DE',
        veil: '#6A5458',
        iris: '#2B2B2E',
        glow: '#8A8D8C',
        pupil: '#0D0D12',
        lash: '#17101A',
        lid: K.b,
        crease: K.d,
        under: K.s,
      };
      eye(a, r, { i: [185, 164], o: [150, 163], up: 9.4, lo: 4.8, r: 7.8, fold: 6, lash: 2.8, tail: 0.6 }, { ...E, lid: K.l });
      eye(
        a,
        r,
        { i: [223, 164], o: [258, 163], up: 9.4, lo: 4.8, r: 7.8, fold: 6, lash: 2.8, tail: 0.6 },
        { ...E, white: '#B9B4B6', lid: K.s, crease: K.x, under: K.x },
      );
      a.brush(K.s, [0.2, 2.4, 0.3], '183 173, 168 180, 150 175');
      a.brush(K.x, [0.2, 2.4, 0.3], '225 173, 240 180, 257 175');
      a.brush(K.s, [0.2, 1.8, 0.2], '180 179, 168 185, 154 182');
      brow(a, r, { i: [189, 149], a: [164, 140], t: [144, 149], w: [5.4, 6.6, 0.8] }, -1, S.l);
      brow(a, r, { i: [219, 149], a: [244, 140], t: [264, 149], w: [5.4, 6.6, 0.8] }, 1, S.s);
      a.clip(FACE, () => {
        const nf = 2.8 + r.smile * 1.5;
        a.brush(K.d, [0.4, nf, 0.4], '186 208, 173 220, 168 236, 170 252');
        a.brush(K.x, [0.4, nf, 0.4], '227 206, 239 220, 244 236, 241 252');
        const ln = 1 + max(-0.5, r.lines);
        a.brush(K.m, [0.2, 2.2 * ln, 0.2], '156 126, 178 120, 198 122.6, 217 123');
        a.brush(K.d, [0.2, 2.2 * ln, 0.2], '223 121.6, 238 119.6, 252 126');
        if (r.pinch > 2) {
          a.brush(K.d, [0.4, 3.2, 0.4], '197 137, 201 153');
          a.brush(K.x, [0.4, 3.2, 0.4], '213 137, 209.5 153');
        }
        a.brush(K.s, [0.3, 2.4, 0.3], '192 262, 201 258, 209 257.6');
        a.brush(K.x, [0.3, 2.2, 0.3], '208 257.6, 214 258.4, 220 261');
      });
    });
    a.through(g.fixed, () =>
      mouth(
        a,
        r,
        {
          l: [177, 240],
          r: [234, 240],
          c: [205, 241.5],
          uh: 5,
          lh: 7.4,
          cd: 1.4,
          pk: 6,
          grin: { cx: 4, cy: -4, open: 5, up: 1 },
          oh: { open: 9, cx: -12, up: 2 },
          smile: { cx: 4, cy: -3.4 },
        },
        { u: '#54343A', l: '#8C5C55', h: '#BC8876', line: '#1C0D14', in: '#2A0D18', teeth: '#F4F1EA', tongue: '#94454A' },
      ),
    );
    // silver, combed straight back from a widow's peak
    a.through(g.head, () => {
      a.form(
        S.b,
        '140 150!, 142 122, 154 98, 178 88, 206 102!, 232 88, 254 98, 266 122, 269 150!, 282 128, 276 88, 254 56, 208 42, 160 56, 136 88, 130 128',
        () => {
          a.fill(S.s, '214 100, 232 86, 256 98, 270 150, 300 150, 290 60, 214 30, 232 66');
          a.fill(S.d, '250 92, 268 120, 268 152, 300 150, 290 70, 256 50, 268 84');
          for (const [p, w] of [
            ['145 126, 146 94, 164 66, 190 48', 5],
            ['162 96, 170 74, 188 56, 204 46', 5],
            ['182 92, 190 72, 200 58, 210 48', 4],
            ['140 140, 136 108, 146 78, 166 56', 4],
          ])
            a.brush(S.l, [0.6, w, 0.6], p);
          for (const [p, w] of [
            ['152 104, 156 80, 176 58, 198 45', 3],
            ['172 90, 180 72, 194 56, 206 46', 3],
            ['196 96, 200 76, 206 60, 210 46', 3],
          ])
            a.brush(S.s, [0.6, w, 0.4], p);
          for (const [p, w] of [
            ['214 98, 220 76, 220 58, 212 44', 3],
            ['230 90, 238 72, 232 54, 216 43', 3],
            ['250 97, 256 80, 246 58, 226 45', 3],
            ['262 112, 270 92, 262 70, 242 50', 3],
          ])
            a.brush(S.d, [0.6, w, 0.4], p);
        },
      );
      a.brush(RIM, [0.4, 2.6, 0.4], '246 50, 270 76, 280 108, 278 138');
    });
    // the collar comes up to his jaw
    a.through(g.body, () => {
      a.form(BKl, '128 232!, 150 262, 176 306, 204 366!, 186 396!, 130 350, 92 306, 100 262', () => {
        a.fill(BK, '130 240, 142 280, 166 324, 196 376, 186 400, 120 360, 84 306, 110 262');
        a.brush('#4A5268', [1, 4, 1], '126 236, 106 266, 99 302, 125 336');
      });
      a.form(BK, '282 232!, 260 262, 234 306, 204 366!, 222 396!, 280 350, 316 306, 308 262', () =>
        a.fill(BKd, '284 236, 276 290, 244 340, 214 380, 230 400, 330 340, 330 240'),
      );
      a.brush(RIM, [0.6, 3.4, 0.6], '128 233, 149 262, 175 306, 203 364');
      a.brush('#51627A', [0.6, 2.4, 0.6], '282 233, 306 262, 314 304');
      a.dot(BKd, 128, 336, 9.6);
      a.dot('#FFF6DE', 128, 336, 8.4);
      a.dot(BKd, 129.4, 336.8, 7);
    });
    // both hands on the cane: one is enough to see
    a.through(g.stiff, () => {
      a.line('#0A0C13', 17, '166 376, 206 368, 250 372');
      a.line('#C9D3DB', 12, '167 375, 206 367, 249 371');
      a.brush('#FFFFFF', [0.6, 4, 0.6], '168 372, 204 364, 230 365');
      a.brush('#6B788B', [0.6, 4, 0.6], '172 379, 208 372, 246 376');
      a.fill('#2A0C16', '174 384, 178 362, 194 350, 222 346, 244 353, 254 372, 252 398, 240 440!, 188 440!');
      // four fingers over the handle, knuckles to the light
      for (const [x, t, b, c, l, d] of [
        [239, 357, 396, '#4A1826', '#6B2735', '#33101B'],
        [222.5, 350, 404, '#5E2230', '#86394A', '#3F1420'],
        [205, 350, 406, '#6B2836', '#9C4652', '#4A1826'],
        [187.5, 356, 400, '#752D3B', '#B05763', '#521B29'],
      ]) {
        const p = [
          [x - 8.6, t + 12],
          [x - 6, t + 2.5],
          [x + 1, t - 0.6],
          [x + 7.4, t + 3.4],
          [x + 9, t + 14],
          [x + 8.4, b - 10],
          [x + 5, b - 1.4],
          [x - 1, b],
          [x - 7, b - 4],
          [x - 9, b - 14],
        ];
        a.form(c, p, () => {
          a.fill(d, [
            [x + 4, t - 4],
            [x + 5, t + 16],
            [x + 2.4, b - 14],
            [x - 9, b - 6],
            [x - 9, b + 6],
            [x + 12, b + 6],
            [x + 12, t - 4],
          ]);
          a.fill(l, [
            [x - 10, t + 16],
            [x - 8, t + 2],
            [x + 1, t - 2],
            [x + 4.6, t + 3],
            [x - 1, t + 7],
            [x - 4.4, t + 17],
            [x - 5, t + 28],
            [x - 10, t + 28],
          ]);
        });
      }
      a.brush('#D98A8C', [0.3, 2, 0.3], '182 366, 184 359.5, 190 357.4');
      a.brush('#C77680', [0.3, 1.8, 0.3], '199.6 360, 201.6 353.6, 207 352');
    });
  },
};

// Kivuli, "shadow". A car, but it looks back at you: bonnet for a brow, intake for a jaw, and one line of light where eyes would be. In gold, the same mask has been forgiven.
CAST.kivuli = {
  name: 'Kivuli',
  moods: ['neutral', 'gold'],
  field(a, mood) {
    const g = mood === 'gold';
    a.raw(`<path fill="${g ? '#2A1650' : '#0C0D14'}" d="M0 0H400V400H0Z"/>`);
    a.dot(g ? '#FFB21A' : '#571019', 200, 178, 158);
    if (g) a.dot('#FFD25E', 200, 178, 122);
    else a.dot('#6E131C', 200, 178, 122);
  },
  draw(a, mood, bg) {
    const g = mood === 'gold',
      C = g
        ? {
            l1: '#FFE9A8',
            l2: '#FFB21A',
            l3: '#7A4312',
            l4: '#3B2013',
            a: '#0D0A12',
            b: '#171220',
            c: '#241B2E',
            d: '#38293F',
            e: '#6B4A4A',
            rim: '#FFCF6B',
          }
        : {
            l1: '#FFF0EE',
            l2: '#FF2A2E',
            l3: '#7A0F1B',
            l4: '#360A14',
            a: '#050609',
            b: '#0B0D14',
            c: '#131722',
            d: '#1E2433',
            e: '#343D54',
            rim: '#5B6A8A',
          };
    const two = (col, p) => {
      a.fill(col, p);
      a.fill(
        col,
        read(p).map(q => ({ x: 400 - q.x, y: q.y, c: q.c })),
      );
    };
    // road and the light lying on it
    const road = g ? '#1C0F36' : '#07080D',
      glow = () => {
        a.fill(C.l4, '20 346!, 380 346!, 330 366!, 70 366!');
        a.fill(C.l3, '62 350!, 338 350!, 300 358!, 100 358!');
        a.fill(C.l4, '110 374!, 290 374!, 262 380!, 138 380!');
        a.fill(C.l4, '160 388!, 240 388!, 226 392!, 174 392!');
      };
    if (bg) {
      a.fill(road, '-10 338!, 410 338!, 410 410!, -10 410!');
      glow();
    } else {
      a.oval(road, 200, 350, 192, 34);
      a.clipOval(200, 350, 186, 32, 0, glow);
    }
    // tyres
    two('#030305', '16 284!, 80 284!, 84 352!, 34 354!, 22 338');
    two(C.c, '20 300!, 30 298!, 40 350!, 33 352!, 23 334');
    two(C.d, '44 340!, 52 339!, 54 352!, 46 352!');
    // body
    a.form(
      C.b,
      '12 300!, 12 262, 24 224, 52 200, 84 191!, 122 150, 152 130, 200 124, 248 130, 278 150, 316 191!, 348 200, 376 224, 388 262, 388 300!, 372 322!, 330 346!, 70 346!, 28 322!',
      () => {
        // canopy with no glass in it
        a.fill(C.a, '80 192!, 120 150, 150 130, 200 124, 250 130, 280 150, 320 192!, 200 206');
        a.fill(C.c, '106 186!, 132 156, 158 137, 200 132!, 194 160, 184 196!');
        a.fill(C.d, '112 183!, 134 158, 156 142, 172 137!, 152 162, 138 189!');
        a.fill(C.b, '216 196!, 212 134!, 246 138, 268 156, 292 186!');
        // fenders
        a.fill(C.c, '8 262, 22 224, 52 199, 86 189!, 132 194!, 112 224, 72 241, 34 252!');
        a.fill(C.d, '14 248, 28 220, 54 199, 84 191!, 84 210, 52 224!');
        a.fill(C.e, '22 230, 34 214, 56 199, 78 193!, 68 204, 44 214!');
        a.fill(C.a, '392 262, 378 224, 348 199, 314 189!, 268 194!, 288 224, 328 241, 366 252!');
        a.fill(C.c, '370 228, 352 205, 322 195!, 334 214!');
        // bonnet: two hard creases running to the nose
        a.fill(C.c, '134 194!, 176 199!, 190 262!, 128 250!, 112 226!');
        a.fill(C.d, '140 196!, 163 198!, 178 254!, 150 250!, 128 226!');
        a.fill(C.a, '176 199!, 224 199!, 210 266!, 190 266!');
        a.fill(C.a, '266 194!, 224 199!, 210 262!, 272 250!, 288 226!');
        a.fill(C.b, '260 196!, 237 198!, 222 254!, 250 250!, 272 226!');
        // hollow lids above the light
        two(C.a, '30 254!, 74 240!, 122 238!, 172 256!, 190 268!, 120 262!, 60 258!');
        // jaw
        two(C.c, '14 276!, 58 280!, 74 300!, 62 330!, 28 322!, 14 300!');
        a.fill(C.a, '64 286!, 130 290!, 200 294!, 270 290!, 336 286!, 322 330!, 78 330!');
        two(C.b, '86 294!, 128 297!, 138 326!, 96 326!');
        two(C.d, '64 286!, 130 290!, 200 294!, 200 297!, 130 293!, 66 289!');
        a.fill(C.d, '28 322!, 78 334!, 322 334!, 372 322!, 330 348!, 70 348!');
        a.fill(C.e, '28 322!, 78 334!, 222 335.6!, 76 337.6!');
        // spill of light on the lips of the bodywork
        two(C.l4, '22 268!, 60 272!, 120 276!, 200 281!, 200 291!, 120 286!, 58 281!, 24 280!');
        two(C.l4, '40 250!, 76 244!, 122 246!, 180 262!, 200 266!, 120 263!, 60 258!');
      },
    );
    // one line
    two(C.l3, '18 256!, 60 260!, 120 265!, 201 271!, 201 282!, 120 276!, 58 271!, 22 270!');
    two(C.l2, '20 259!, 60 263!, 120 268!, 201 274!, 201 279.6!, 120 273.4!, 58 268!, 23 266!');
    two(C.l1, '34 262.6!, 60 264.8!, 120 269.6!, 201 275.6!, 201 278!, 120 271.8!, 58 266.6!');
    if (a.live || a.speaking) {
      // a glint hunts along it, and it flares when the car speaks
      if (a.moves)
        a.clip(
          '20 259!, 60 263!, 120 268!, 200 274!, 280 268!, 340 263!, 380 259!, 377 266!, 342 268!, 280 273.4!, 200 279.6!, 120 273.4!, 58 268!, 23 266!',
          () => {
            a.raw(
              '<g><animateTransform attributeName="transform" type="translate" dur="3.4s" repeatCount="indefinite" calcMode="spline" values="-170 0;170 0;-170 0" keyTimes="0;.5;1" keySplines=".5 0 .5 1;.5 0 .5 1"/>',
            );
            a.oval(C.l1, 200, 268, 46, 14, 0, 0.8);
            a.oval('#FFFFFF', 200, 268, 24, 14);
            a.raw('</g>');
          },
        );
      a.raw(`<g data-lips="1"${a.live ? ' display="none"' : ''}>`);
      two(C.l3, '6 250!, 60 255!, 120 260!, 201 266!, 201 288!, 120 282!, 58 277!, 12 277!');
      two(C.l2, '14 256!, 60 260!, 120 265!, 201 271!, 201 283!, 120 277!, 58 272!, 18 270!');
      two(C.l1, '22 260!, 60 262.8!, 120 267.6!, 201 273.6!, 201 280.4!, 120 274!, 58 269!, 24 266.4!');
      a.raw('</g>');
    }
    a.brush(C.rim, [0.4, 2.6, 0.4], '14 262, 26 225, 54 200, 84 191');
    a.brush(C.rim, [0.4, 3, 0.4], '84 191, 122 150, 152 130, 200 124');
    a.brush(g ? C.rim : '#2A3246', [0.4, 1.8, 0.4], '202 124, 248 130, 278 150, 314 190');
    a.brush(g ? C.rim : '#2A3246', [0.4, 2, 0.4], '318 192, 348 200, 375 225, 386 258');
  },
};

// You. A red helmet and whatever is coming up over the horizon. No face, no name, no he or she: it is whoever is holding the wheel.
CAST.you = {
  name: 'You',
  field(a) {
    a.raw('<path fill="#0F5C78" d="M0 0H400V400H0Z"/><path fill="#FFF1D8" d="M160-10H240L420 410H-20Z"/>');
    for (const p of ['196 -10!, 204 -10!, 206 30!, 194 30!']) a.fill('#FFB21A', p);
  },
  draw(a, mood) {
    const R = { x: '#5E0B14', d: '#8E1219', s: '#B81A1C', b: '#E0221B', l: '#F4503A', h: '#FF9A7A' },
      CR = '#FFF6E4',
      CRs = '#D9BFB4',
      BK = '#1A1430',
      YK = '#FFB21A';
    const r = {
      ...REST,
      ...{
        neutral: { roll: -3 },
        warm: { roll: -8, tilt: -1, lift: 1 },
        laugh: { roll: 9, pitch: -9, dy: -6, lift: -9 },
        stern: { pitch: 9, dy: 5, lift: 3 },
        sad: { roll: 7, pitch: 12, dy: 12, lift: 8, droop: 12 },
        shock: { pitch: -7, dy: -9, lift: -12 },
      }[mood],
    };
    // what the visor sees: [sky top, sky mid, horizon, sun, sun height, ground]
    const V = {
      neutral: ['#2B2160', '#B8437A', '#FF8C4A', '#FFE08A', 4, '#1A1238'],
      warm: ['#5A3E9C', '#FF7E98', '#FFC46A', '#FFF3C4', -8, '#3A1E50'],
      laugh: ['#1F86A8', '#8ED3D0', '#FFE9A8', '#FFFDF0', -20, '#1E5A4A'],
      stern: ['#120E2B', '#3A1A4A', '#C2451E', '#FF7A2E', 13, '#0B0818'],
      sad: ['#26365E', '#5B7A9C', '#A9BFCB', '#DCE8EC', 9, '#141C34'],
      shock: ['#FF8C4A', '#FFD25E', '#FFF3C4', '#FFFFFF', -4, '#7A1F2E'],
    }[mood];
    const g = rig(r, { c: [204, 168], r: [118, 138], nose: [190, 190], mouth: 250, neck: [204, 316], cheeks: [] });
    // race suit and belts
    a.through(g.body, () => {
      a.form(R.b, '4 440!, 8 384, 32 344, 76 318, 134 300, 272 300, 330 318, 374 344, 396 384, 402 440!', () => {
        a.fill(R.s, '262 296, 336 314, 420 350, 420 450, 300 450, 304 390');
        a.fill(R.l, '-4 440, 8 384, 32 344, 78 316, 62 344, 40 376, 34 440');
        a.fill(CR, '-4 440, 6 390, 24 356, 50 332!, 66 342!, 44 372, 34 440!');
        a.fill(CRs, '354 330!, 382 356, 404 392, 410 440!, 380 440!, 370 384, 340 342!');
        for (const [p, c, e] of [
          ['118 296!, 152 292!, 176 440!, 128 440!', BK, '#3A3160'],
          ['290 296!, 256 292!, 238 440!, 286 440!', '#100C20', '#2A2348'],
        ]) {
          a.fill(c, p);
          const q = read(p);
          a.line(
            e,
            1.6,
            [
              [q[0].x + (q[0].x < 200 ? 5 : -5), q[0].y],
              [q[3].x + (q[0].x < 200 ? 5 : -5), q[3].y],
            ],
            'stroke-dasharray="4 3"',
          );
        }
        a.fill(YK, '128 360!, 164 357!, 168 384!, 131 387!');
        a.fill('#C97A12', '146 358!, 164 357!, 168 384!, 149 386!');
        a.brush(R.d, [1, 3, 1.4], '92 322, 78 352, 80 404');
        a.brush(R.x, [1, 3, 1.4], '318 320, 332 352, 328 404');
        a.line(R.d, 2.6, '204 340, 206 372, 206 420');
        a.line('#FFC9B8', 1.4, '204 340, 206 372, 206 420', 'stroke-dasharray="1.4 2"');
      });
      a.form(R.d, '140 262!, 268 262!, 286 304, 262 336, 204 348, 146 336, 122 304', () => {
        a.fill(R.x, '210 270, 270 262, 296 304, 264 344, 206 356');
        a.brush(CR, [6, 6, 6], '122 312, 148 342, 204 354, 262 342, 288 310');
        a.brush(R.b, [1, 9, 1], '130 292, 150 318, 196 330');
      });
    });
    a.through(g.head, () => {
      const SH =
        '204 32, 150 40, 110 70, 90 116, 88 168, 94 214, 108 250, 132 282, 166 302, 210 306, 252 298, 284 276, 304 240, 314 196, 316 146, 302 96, 268 54';
      a.form(R.b, SH, () => {
        a.fill(R.s, '236 30, 262 80, 272 140, 274 200, 262 256, 226 320, 340 320, 340 30');
        a.fill(R.d, '284 60, 298 120, 298 196, 282 250, 246 310, 340 310, 340 60');
        a.fill(R.l, '76 180, 88 112, 112 66, 152 36, 172 40, 136 70, 114 112, 106 160, 104 200');
        // stripe over the crown
        a.fill(CR, '158 30!, 196 24!, 206 130!, 170 132!, 160 80');
        a.fill(YK, '196 24!, 212 24!, 224 130!, 206 130!, 204 80');
        a.fill(CR, '164 252!, 202 252!, 206 316!, 168 316!');
        a.fill(YK, '202 252!, 212 252!, 217 316!, 206 316!');
        a.fill(CRs, '160 284, 184 290, 206 290!, 208 320!, 160 320!');
        a.fill('#C97A12', '205 290!, 216 288!, 218 320!, 206 320!');
        a.fill(R.s, '100 240, 128 270, 166 290, 214 296, 252 288, 290 262, 300 330, 100 330', 0.55);
        for (const [x, y, q] of [
          [252, 74, 1.4],
          [262, 92, 1],
          [128, 104, 1.2],
          [240, 100, 0.9],
          [134, 84, 0.9],
        ])
          a.dot(R.d, x, y, q);
        a.brush(R.d, [0.3, 1.6, 0.3], '236 62, 246 66, 254 74');
        a.brush(R.h, [0.3, 1.4, 0.3], '237 64, 246 68, 253 76');
        a.fill(R.x, '88 142, 196 118, 318 138, 318 226, 270 244, 190 250, 120 240, 86 218');
      });
      a.brush(R.h, [0.6, 6, 0.6], '104 128, 116 90, 142 60');
      // visor
      const VI = '100 148!, 146 134, 200 130, 258 134, 302 146!, 304 176, 298 210!, 254 226, 200 232, 146 228, 106 214!, 98 182';
      a.form(V[0], VI, () => {
        a.fill(V[1], '90 178, 146 164, 204 160, 262 164, 312 176, 312 240, 90 240');
        a.fill(V[2], '90 196, 146 182, 204 178, 262 182, 312 194, 312 240, 90 240');
        a.dot(V[3], 178, 196 + V[4], 24);
        if (mood === 'laugh' || mood === 'warm' || mood === 'shock')
          for (let i = 0; i < 9; i++) {
            const t = PI + ((i + 0.5) / 9) * PI;
            a.brush(
              V[3],
              [2.6, 2, 0.2],
              [
                [178 + cos(t) * 30, 196 + V[4] + sin(t) * 30],
                [178 + cos(t) * 40, 196 + V[4] + sin(t) * 40],
                [178 + cos(t) * 54, 196 + V[4] + sin(t) * 54],
              ],
            );
          }
        const land = {
          neutral: () => {
            a.brush(V[5], [3.4, 2.6, 2], '122 216, 125 198, 121 180');
            for (const q of [
              [108, 176],
              [112, 170],
              [124, 168],
              [134, 172],
              [136, 180],
              [109, 184],
            ])
              a.brush(V[5], [3, 3.4, 0.3], [[121, 180], [mixN(121, q[0], 0.6), mixN(180, q[1], 0.6) - 3], q]);
            a.brush(V[5], [2.6, 2.2, 1.6], '138 214, 140 204, 138 194');
            for (const q of [
              [129, 191],
              [133, 187],
              [143, 187],
              [148, 192],
            ])
              a.brush(V[5], [2, 2.4, 0.3], [[138, 194], [mixN(138, q[0], 0.6), mixN(194, q[1], 0.6) - 2], q]);
            a.fill(V[5], '226 206!, 240 178!, 246 206!');
            a.fill(V[5], '218 205!, 250 205!, 245 210!, 223 210!');
          },
          warm: () => {
            a.brush(V[5], [3.4, 2.4, 1.6], '250 212, 251 198, 248 188');
            a.fill(V[5], '226 189, 236 182, 252 180, 268 183, 274 190, 260 190, 246 188, 236 191');
            a.fill(V[5], '118 212!, 121 200, 128 198, 134 201, 137 190!, 139 190!, 138 204, 137 212!, 134 206, 124 206, 121 212!');
          },
          laugh: () => {
            a.fill(V[5], '206 210!, 236 190!, 250 176!, 258 182!, 268 178!, 282 194!, 312 212!');
            a.fill('#FFFFFF', '242 184!, 250 176!, 258 182!, 268 178!, 274 185!, 266 188!, 259 185!, 252 190!');
          },
          stern: () => {
            a.fill(V[5], '90 214!, 96 186!, 106 184!, 110 192!, 120 190!, 124 200!, 138 199!, 144 212!');
            a.fill(V[5], '216 212!, 224 196!, 236 197!, 242 184!, 256 186!, 262 176!, 280 178!, 312 172!, 312 216!');
          },
          sad: () => {
            a.fill(V[5], '90 212!, 118 200, 146 206, 176 210!');
            a.fill(V[5], '204 210!, 236 198, 270 202, 312 196!, 312 220!');
          },
          shock: () => {
            for (const [x, w, h] of [
              [112, 12, 26],
              [126, 9, 18],
              [138, 10, 30],
              [214, 10, 22],
              [226, 13, 36],
              [242, 9, 24],
              [254, 12, 30],
              [270, 10, 18],
            ])
              a.fill(V[5], [
                [x, 214, 1],
                [x, 212 - h, 1],
                [x + w, 212 - h, 1],
                [x + w, 214, 1],
              ]);
            a.fill(V[5], '226 176!, 239 176!, 244 171!, 221 171!');
          },
        };
        land[mood]();
        a.fill(V[5], '90 214!, 124 208, 178 204, 236 206, 312 210!, 312 250, 90 250');
        a.fill(V[2], '174 204!, 183 204!, 206 240!, 140 240!');
        a.fill(V[3], '177.6 205!, 179.6 205!, 178 238!, 170 238!');
        if (mood === 'sad')
          for (const [x, y, l] of [
            [120, 150, 22],
            [146, 146, 34],
            [214, 140, 26],
            [238, 158, 34],
            [268, 146, 20],
            [196, 168, 18],
          ]) {
            a.brush(
              '#E6F2F6',
              [0.6, 2, 3],
              [
                [x, y],
                [x - 1, y + l / 2],
                [x + 1, y + l],
              ],
              0.7,
            );
            a.dot('#E6F2F6', x + 1, y + l, 2.4, 0.8);
          }
        a.fill('#FFFFFF', '232 126!, 262 128!, 236 236!, 204 238!', 0.16);
        a.fill('#FFFFFF', '272 128!, 282 130!, 258 236!, 246 236!', 0.16);
        if (a.moves) {
          a.raw(
            '<g><animateTransform attributeName="transform" type="translate" dur="5.6s" repeatCount="indefinite" calcMode="spline" values="-190 0;170 0;170 0" keyTimes="0;.34;1" keySplines=".4 0 .6 1;0 0 1 1"/>',
          );
          a.fill('#FFFFFF', '216 120!, 252 120!, 226 240!, 190 240!', 0.34);
          a.fill('#FFFFFF', '262 120!, 270 120!, 244 240!, 236 240!', 0.34);
          a.raw('</g>');
        }
        a.fill('#0B0818', '296 140, 290 180, 284 230, 320 230, 320 140', 0.35);
      });
      a.ring('#2A0A14', 5.4, VI);
      a.line(YK, 1.8, '96 142, 146 126, 200 122, 260 126, 308 139');
      a.brush('#FFFFFF', [0.4, 4, 0.4], '108 154, 130 143, 164 137', 0.85);
      a.dot('#2A0A14', 302, 178, 11);
      a.dot('#C9BCC4', 301, 177, 8);
      a.dot('#6B5A6A', 301, 177, 3);
      // chin bar: vents, and the egg on the side
      for (const [p, l] of [
        ['132 250!, 162 259!, 161 276!, 140 267!', ['136 256, 160 264', '139 262, 160 270']],
        ['214 262!, 250 254!, 244 270!, 214 278!', ['216 267, 247 260', '216 273, 244 266']],
      ]) {
        a.fill(R.x, p);
        for (const q of l) a.line(R.s, 1.8, q);
      }
      a.oval(CR, 266, 262, 14, 17, 18);
      a.oval(YK, 266, 263, 8.4, 11, 18);
      a.fill('#FFE68F', '262 258, 266 254, 268 257, 264 262');
    });
  },
};

// The golden egg, belted into the passenger seat. Crack and open are the two moments the whole climb is for.
CAST.egg = {
  name: 'The golden egg',
  moods: ['neutral', 'warm', 'crack', 'open'],
  field(a, mood) {
    a.raw(`<path fill="${mood === 'open' ? '#FF8C4A' : '#F2553C'}" d="M0 0H400V400H0Z"/>`);
    if (mood === 'crack' || mood === 'open') {
      const n = 11,
        c = mood === 'open' ? '#FFC24A' : '#FF7A52';
      if (a.moves)
        a.raw('<g><animateTransform attributeName="transform" type="rotate" dur="5s" repeatCount="indefinite" values="0 200 170;32.73 200 170"/>');
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.2) / n) * 2 * PI,
          u = t + (PI / n) * 0.95;
        a.raw(
          `<path fill="${c}" d="M200 170L${F(200 + cos(t) * 420)} ${F(170 + sin(t) * 420)}L${F(200 + cos(u) * 420)} ${F(170 + sin(u) * 420)}Z"/>`,
        );
      }
      if (a.moves) a.raw('</g>');
    }
  },
  draw(a, mood) {
    const hot = mood !== 'neutral',
      open = mood === 'open',
      crack = mood === 'crack',
      S = hot
        ? { d: '#1E1650', s: '#2F2270', b: '#4A2F8C', l: '#7A4BA8', p: '#FFE9C9' }
        : { d: '#16113F', s: '#231C5E', b: '#322A80', l: '#4C43A4', p: '#F2DEC8' };
    const E = {
      x: '#8A3E0E',
      d: '#B8600F',
      s: '#EA9419',
      b: hot ? '#FFC93F' : '#FFBE2C',
      l: hot ? '#FFEB9A' : '#FFDC74',
      h: '#FFFBE6',
      r: '#FF8A5A',
    };
    // seat
    a.form(S.b, '138 76!, 134 46, 150 20, 200 12, 250 20, 266 46, 262 76!, 200 82', () => {
      a.fill(S.s, '214 0, 236 40, 230 90, 290 90, 290 0');
      a.fill(S.l, '130 80, 132 40, 152 16, 186 10, 158 34, 150 78');
    });
    a.line(S.p, 3, '144 70, 140 46, 154 25, 200 18, 246 25, 260 46, 256 70');
    for (const x of [168, 226])
      a.fill('#C9D3DB', [
        [x, 74, 1],
        [x + 7, 74, 1],
        [x + 7, 90, 1],
        [x, 90, 1],
      ]);
    const BACK = '58 420!, 62 316, 66 196, 84 118, 122 88, 164 82, 236 82, 278 88, 316 118, 334 196, 338 316, 342 420!';
    a.form(S.s, BACK, () => {
      a.fill(S.l, '50 420, 62 316, 66 196, 84 118, 118 88, 100 130, 88 200, 84 310, 88 420');
      a.fill(S.d, '288 80, 300 130, 312 200, 314 310, 310 420, 360 420, 360 80');
      a.form(S.b, '108 420!, 104 310, 106 206, 118 138, 142 106!, 258 106!, 282 138, 294 206, 296 310, 292 420!', () => {
        for (let i = 0; i < 6; i++) {
          const x = 118 + i * 33;
          a.brush(
            S.s,
            [6, 7, 6],
            [
              [200 + (x - 200) * 0.72, 100],
              [200 + (x - 200) * 0.98, 190],
              [x, 300],
              [x, 420],
            ],
          );
        }
        a.fill(S.s, '236 100, 262 180, 268 300, 262 420, 320 420, 320 100', 0.55);
      });
    });
    a.line(S.p, 3, '106 400, 102 310, 104 206, 116 137, 141 103');
    a.line(S.p, 3, '298.6 298, 298 262, 296 206, 284 137, 259 103');
    const beat = x =>
      a.moves
        ? `<animateTransform attributeName="transform" type="scale" additive="sum" dur="1.5s" repeatCount="indefinite" values="1;${x};1;${x};1;1" keyTimes="0;.1;.24;.34;.56;1"/>`
        : '';
    if (hot)
      a.clip(BACK, () => {
        for (const [c, R, x] of [
          ['#7E3F9E', 136, 1.05],
          [open ? '#FF9A5A' : '#C2558C', 112, 1.08],
        ]) {
          a.raw('<g transform="translate(200 214)"><g>' + beat(x));
          a.dot(c, 0, 0, R);
          a.raw('</g></g>');
        }
      });
    const tilt = ({ neutral: 3, warm: -4, crack: 5, open: 0 }[mood] * PI) / 180,
      W = (x, y) => [200 + (x - 200) * cos(tilt) - (y - 326) * sin(tilt), 326 + (x - 200) * sin(tilt) + (y - 326) * cos(tilt)];
    a.through(W, () => {
      a.brush('#1A1430', [24, 24, 24], '236 303, 278 302.6, 304 308, 322 326, 330 352');
      for (const p of ['236 295.3, 280 295, 309 301, 329 322', '236 310.7, 276 310.3, 299 315, 315 330']) a.line('#554B92', 1.8, p);
    });
    a.form(S.b, '34 420!, 38 352, 66 326, 200 318, 334 326, 362 352, 366 420!', () => {
      a.fill(S.l, '30 420, 36 352, 66 324, 200 316, 210 330, 90 340, 62 360, 60 420');
      a.fill(S.s, '260 312, 290 350, 286 420, 380 420, 380 312');
    });
    a.fill(S.d, '104 318, 140 304, 260 304, 298 318, 288 336, 200 342, 112 336');
    // egg
    const EGG = '200 88, 162 104, 132 148, 115 208, 119 268, 150 312, 200 328, 250 312, 281 268, 285 208, 268 148, 238 104',
      rim = '96 196!, 118 204!, 134 190!, 152 208!, 172 188!, 192 206!, 214 186!, 234 204!, 254 188!, 270 204!, 290 192!';
    const shell = () => {
      a.form(E.b, EGG, () => {
        a.fill(E.s, '232 80, 258 150, 262 220, 240 280, 180 318, 130 320, 200 350, 320 340, 320 80');
        a.fill(E.d, '272 140, 280 214, 262 276, 220 312, 176 326, 220 346, 320 320, 320 140');
        a.brush(E.r, [0.6, 6, 0.6], '282 190, 282 240, 262 288, 226 316');
        a.fill(E.l, '108 230, 124 160, 160 104, 190 92, 172 126, 150 176, 144 236, 154 282, 126 270');
        a.fill(E.h, '142 164, 152 140, 168 122, 176 124, 166 146, 156 172, 146 180');
        a.oval(E.h, 144, 194, 4.4, 7, 14);
        for (const [x, y, r] of [
          [214, 122, 2.4],
          [232, 142, 1.6],
          [204, 150, 1.6],
          [246, 176, 2.4],
          [222, 196, 1.8],
          [182, 232, 2],
          [234, 250, 2.2],
          [206, 276, 1.8],
          [170, 290, 2.2],
          [256, 226, 1.6],
        ])
          a.oval(E.s, x, y, r * 1.3, r, 20);
      });
    };
    a.through(W, () => {
      if (!open)
        a.sway(
          [200, 326],
          [0, -2.2, 2, -1.2, 0.6, 0, 0],
          crack ? 1.6 : 4.4,
          () => {
            shell();
            if (crack) {
              const cr =
                '190 88!, 202 116!, 184 136!, 204 156!, 184 178!, 196 196!, 190 208!, 206 194!, 198 180!, 220 158!, 200 138!, 218 116!, 208 88!';
              a.fill(
                E.x,
                read(cr).map(p => [p.x + 2.4, p.y + 2.4, 1]),
              );
              a.fill('#FFFBE6', cr);
              for (const p of [
                '188 176!, 166 174!, 150 188!, 130 184!, 148 196!, 168 184!, 188 188!',
                '212 156!, 236 164!, 252 154!, 274 166!, 254 164!, 238 174!, 208 166!',
                '190 134!, 172 128!, 164 112!, 160 130!, 170 140!, 188 142!',
                '208 118!, 228 126!, 244 118!, 230 134!, 206 128!',
              ]) {
                a.fill(
                  E.x,
                  read(p).map(q => [q.x + 2, q.y + 2.4, 1]),
                );
                a.fill('#FFFBE6', p);
              }
            }
          },
          crack ? [0, 0.12, 0.26, 0.4, 0.54, 0.66, 1] : [0, 0.04, 0.09, 0.14, 0.19, 0.24, 1],
        );
      else {
        // half a shell, and somebody in it
        a.dot('#FFF3C4', 200, 176, 96);
        a.dot('#FFFDF0', 200, 176, 76);
        const f = (p, c, l) => {
          a.fill(c, p);
          if (l) a.brush(l, [0.4, 4, 0.4], [p[0], p[1], p[2]]);
        };
        for (const [x, y, q, c] of [
          [186, 96, -26, '#FF7EA8'],
          [214, 94, 24, '#FF7EA8'],
          [200, 84, 0, '#FF5A3C'],
        ]) {
          const k = (q * PI) / 180,
            pt = (u, v) => [x + u * cos(k) - v * sin(k), y + u * sin(k) + v * cos(k)];
          f([pt(0, 34), pt(-9, 8), [...pt(0, -26), 1], pt(9, 8)], c, '#FFE08A');
        }
        a.form('#FF8A2E', '200 108, 160 118, 138 150, 136 190, 150 230, 200 244, 250 230, 264 190, 262 150, 240 118', () => {
          a.fill('#FFB52E', '128 200, 134 146, 162 114, 200 106, 214 112, 176 130, 160 166, 160 214');
          a.fill('#E0511F', '238 110, 250 160, 238 210, 214 240, 280 240, 280 110');
          a.fill('#FFF3DC', '200 160, 172 176, 160 206, 170 240, 230 240, 240 206, 228 176');
          for (const [x, y] of [
            [180, 214],
            [200, 206],
            [220, 214],
            [190, 226],
            [210, 226],
          ])
            a.brush(
              '#FFC24A',
              [0.4, 3, 0.4],
              [
                [x - 8, y - 3],
                [x, y + 3],
                [x + 8, y - 3],
              ],
            );
        });
        for (const s of [-1, 1]) {
          const x = 200 + s * 30;
          a.dot('#2A0F1E', x, 164, 13.5);
          a.fill('#7A3A5E', [
            [x - 9, 168],
            [x, 172],
            [x + 9, 168],
            [x + 5, 175],
            [x, 177],
            [x - 5, 175],
          ]);
          a.dot('#FFFFFF', x - 4, 159, 4.6);
          a.dot('#FFFFFF', x + 5, 168, 1.8);
          a.oval('#FF7E98', 200 + s * 46, 184, 8, 5, 0, 0.8);
        }
        a.fill('#5A1E4B', '188 176!, 200 170, 212 176!, 209 192, 199 204!, 194 192');
        a.fill('#8A3A6E', '188 176!, 200 170, 206 172, 200 180, 194 186');
        a.clip(
          '100 188!, 118 204!, 134 190!, 152 208!, 172 188!, 192 206!, 214 186!, 234 204!, 254 188!, 270 204!, 300 188!, 300 340!, 100 340!',
          shell,
        );
        a.line(E.h, 3, read(rim).slice(1, 10));
        for (const s of [-1, 1]) {
          a.fill('#E0511F', [
            [200 + s * 62, 190],
            [200 + s * 80, 182],
            [200 + s * 92, 196],
            [200 + s * 88, 216, 1],
            [200 + s * 80, 206],
            [200 + s * 76, 220, 1],
            [200 + s * 68, 208],
            [200 + s * 63, 217, 1],
          ]);
          a.fill('#FFB52E', [
            [200 + s * 66, 190],
            [200 + s * 78, 185],
            [200 + s * 86, 195],
            [200 + s * 76, 200],
            [200 + s * 68, 200],
          ]);
        }
      }
      // belt, following the belly of the egg
      const belt = (p, w) => {
        const P = read(p);
        a.clip(EGG, () =>
          a.brush(
            E.d,
            [w, w, w],
            P.map(q => [q.x + 3, q.y + 7]),
          ),
        );
        a.brush('#1A1430', [w, w, w], P);
        const W2 = walk(P, 14);
        for (const s of [-1, 1])
          a.line(
            '#554B92',
            1.8,
            W2.map(q => [q.x + q.nx * w * 0.32 * s, q.y + q.ny * w * 0.32 * s]),
          );
      };
      if (!open) belt('400 -40, 336 46, 286 112, 226 188, 172 254, 122 300', 24);
      belt('96 292, 146 299, 200 304, 250 303.4, 282 302.6', 24);
      a.fill('#8B98A6', '122 280!, 152 283!, 151 316!, 121 313!');
      a.fill('#DCE4EA', '122 280!, 152 283!, 151.6 288!, 121.8 285!');
      a.fill('#0C0922', '84 276!, 126 279!, 125 320!, 83 316!');
      a.fill('#2E2752', '86 278!, 124 281!, 123.6 286!, 85.6 283!');
      a.fill('#8E1219', '92 290!, 118 292!, 117 312!, 91 310!');
      a.fill('#E0221B', '92 290!, 118 292!, 117.4 307!, 91.4 305!');
      a.fill('#FF7A66', '94 292!, 116 293.6!, 116 296!, 94 294.4!');
    });
    if (mood === 'warm' || open)
      for (const [x, y, s] of open
        ? [
            [70, 96, 9],
            [336, 120, 11],
            [308, 52, 7],
            [98, 40, 6],
            [352, 220, 6],
            [48, 200, 7],
          ]
        : [
            [84, 120, 8],
            [322, 150, 10],
            [298, 70, 6],
            [70, 220, 6],
          ])
        a.fill('#FFF6D0', [
          [x, y - s * 1.5, 1],
          [x + s * 0.28, y - s * 0.28],
          [x + s, y, 1],
          [x + s * 0.28, y + s * 0.28],
          [x, y + s * 1.5, 1],
          [x - s * 0.28, y + s * 0.28],
          [x - s, y, 1],
          [x - s * 0.28, y - s * 0.28],
        ]);
  },
};

// The Sunbird. A small bird with a curved bill in life, a sunrise with wings in the story.
CAST.sunbird = {
  name: 'The Sunbird',
  moods: ['neutral', 'fly'],
  field(a, mood) {
    a.raw('<path fill="#1A1250" d="M0 0H400V400H0Z"/>');
    for (const [x, y, s] of [
      [40, 46, 5],
      [92, 24, 3],
      [352, 40, 6],
      [372, 132, 3],
      [28, 150, 3],
      [310, 18, 3],
      [24, 300, 5],
      [378, 268, 4],
      [60, 226, 2.4],
      [346, 336, 3],
    ])
      a.fill('#FFF1C9', [
        [x, y - s * 1.6, 1],
        [x + s * 0.3, y - s * 0.3],
        [x + s, y, 1],
        [x + s * 0.3, y + s * 0.3],
        [x, y + s * 1.6, 1],
        [x - s * 0.3, y + s * 0.3],
        [x - s, y, 1],
        [x - s * 0.3, y - s * 0.3],
      ]);
    if (mood === 'fly') {
      a.dot('#FF7EA8', 200, 196, 128);
      a.dot('#FFA6A0', 200, 196, 98);
    } else {
      a.dot('#FF7EA8', 214, 206, 158);
      a.dot('#FF9AA8', 214, 206, 124);
    }
  },
  draw(a, mood) {
    const G = { d: '#B8500F', s: '#F08A1A', b: '#FFC02E', l: '#FFE38A', h: '#FFF9DC' },
      R = { d: '#8E1F4A', s: '#D93A5E', b: '#FF5F6E', l: '#FF9A8A' },
      T = { d: '#0B4F6C', b: '#12B5AE', l: '#7FE6D8' },
      IN = '#2A0F3E';
    /** A feather from its root: length, width, direction in degrees (0 = right, 90 = down), bend. */
    const plume = (x, y, L, w, q, bend, c, lit, shaft) => {
      const k = (q * PI) / 180,
        pt = (u, v, z) => {
          const b = bend * u * u;
          return [x + u * L * cos(k) - (v * w + b) * sin(k), y + u * L * sin(k) + (v * w + b) * cos(k), z];
        };
      a.fill(c, [pt(0, 0, 1), pt(0.3, -0.42), pt(0.72, -0.5), pt(1, -0.06, 1), pt(0.8, 0.42), pt(0.34, 0.4)]);
      if (lit) a.fill(lit, [pt(0.04, 0, 1), pt(0.3, -0.42), pt(0.72, -0.5), pt(1, -0.06, 1), pt(0.7, -0.08), pt(0.34, -0.02)]);
      if (shaft) a.brush(shaft, [1.4, 1.2, 0.2], [pt(0, 0), pt(0.45, 0), pt(0.92, -0.04)]);
    };
    const eyeOf = (x, y, r) => {
      a.dot(IN, x, y, r);
      a.fill('#8A3A5E', [
        [x - r * 0.6, y + r * 0.25],
        [x, y + r * 0.5],
        [x + r * 0.6, y + r * 0.25],
        [x + r * 0.3, y + r * 0.72],
        [x - r * 0.3, y + r * 0.72],
      ]);
      a.dot('#FFFFFF', x - r * 0.32, y - r * 0.34, r * 0.34);
      a.dot('#FFFFFF', x + r * 0.36, y + r * 0.3, r * 0.13);
    };
    // roof tiles of feathers, laid from the bottom row up, bulging with the breast
    const tiles = (y0, rows, sz, pal, from = 100, to = 300, cx = 172, sag = 12) => {
      for (let j = rows - 1; j >= 0; j--) {
        const n = Math.ceil((to - from) / sz);
        for (let i = 0; i <= n; i++) {
          const x = from + (i + (j % 2) * 0.5) * sz,
            y = y0 + j * sz * 0.74 - ((x - cx) / 90) ** 2 * sag,
            [c, e] = pal(x, j),
            h = sz * 0.54;
          a.fill(e, [
            [x - h, y - h, 1],
            [x + h, y - h, 1],
            [x + h * 0.9, y + h * 0.3],
            [x, y + h * 1.12],
            [x - h * 0.9, y + h * 0.3],
          ]);
          a.fill(c, [
            [x - h, y - h, 1],
            [x + h, y - h, 1],
            [x + h * 0.86, y + h * 0.02],
            [x, y + h * 0.8],
            [x - h * 0.86, y + h * 0.02],
          ]);
        }
      }
    };
    if (mood === 'fly') {
      // tail streamers
      for (const [p, w, c, q] of [
        ['206 246, 196 296, 212 340, 198 392', 13, G.s, 2],
        ['196 246, 172 296, 164 340, 132 386', 11, R.b, 3],
        ['214 246, 236 292, 244 334, 274 378', 11, R.b, -3],
      ])
        a.sway([204, 246], [-q, q, -q], 1.5, () => {
          a.brush(c, [w, w * 0.7, 0.6], p);
          a.brush(G.l, [0.6, w * 0.3, 0.3], p);
        });
      for (const [q, L] of [
        [60, 74],
        [76, 84],
        [92, 88],
        [108, 84],
        [124, 74],
      ])
        plume(202, 226, L, 20, q, 0, G.s, G.b, G.d);
      for (const s of [-1, 1])
        a.through(
          (x, y) => [203 + s * (x - 200), y],
          () =>
            a.sway([208, 178], [s * 7, s * -5, s * 7], 1.5, () => {
              const n = 9;
              for (let i = n - 1; i >= 0; i--) {
                const t = i / (n - 1);
                plume(
                  236 + t * 56 - t * t * 8,
                  178 - t * 66 + t * t * 14,
                  mixN(84, 128, sin(t * PI * 0.62)),
                  25,
                  mixN(70, -58, t ** 0.85),
                  mixN(4, -16, t),
                  s < 0 ? G.b : G.s,
                  s < 0 ? G.l : G.b,
                  G.d,
                );
              }
              for (let i = 7; i >= 0; i--) {
                const t = i / 7;
                plume(224 + t * 58, 180 - t * 62, mixN(48, 66, t), 21, mixN(78, -50, t), mixN(3, -8, t), s < 0 ? R.b : R.s, s < 0 ? R.l : R.b);
              }
              for (let i = 6; i >= 0; i--) {
                const t = i / 6;
                plume(214 + t * 62, 178 - t * 60, mixN(28, 38, t), 18, mixN(84, -46, t), 0, s < 0 ? T.b : T.d, s < 0 ? T.l : T.b);
              }
              // the arm of the wing, shingled in gold
              for (let i = 6; i >= 0; i--) {
                const t = i / 6;
                plume(206 + t * 62, 172 - t * 58, mixN(24, 27, t), 17, mixN(76, -40, t), 0, s < 0 ? G.b : G.s, s < 0 ? G.l : G.b);
              }
            }),
        );
      a.form(G.b, '200 122, 180 136, 169 168, 174 206, 190 238, 203 252!, 216 238, 231 206, 233 168, 222 136', () => {
        tiles(180, 9, 13, x => (x < 184 ? [G.l, G.b] : x < 212 ? [G.b, G.s] : [G.s, G.d]), 164, 240, 198, 26);
        tiles(158, 3, 12.5, x => (x < 184 ? [R.l, R.b] : x < 210 ? [R.b, R.s] : [R.s, R.d]), 164, 240, 198, 26);
        tiles(136, 3, 11, x => (x < 188 ? [T.l, T.b] : x < 210 ? [T.b, T.d] : [T.d, '#083A50']), 166, 238, 200, 20);
      });
      for (const [x, y, q, L, c, l] of [
        [212, 112, -8, 44, R.s, R.b],
        [212, 107, -28, 54, G.s, G.b],
        [209, 102, -48, 58, R.b, R.l],
        [204, 99, -68, 54, G.b, G.l],
        [198, 99, -88, 42, R.b, R.l],
      ])
        plume(x, y, L, 13, q, 6, c, l);
      a.form(G.b, '202 90, 182 96, 172 112, 175 128, 190 139, 212 138, 227 124, 225 103', () => {
        a.fill(G.l, '166 124, 172 104, 188 92, 204 88, 208 94, 192 104, 184 122, 178 132');
        a.fill(G.s, '214 88, 219 110, 208 142, 240 140, 240 88');
        a.brush(R.b, [1, 5, 1], '176 131, 190 137, 212 137, 226 127');
      });
      a.fill(IN, '178 107!, 160 110, 142 121, 131 136, 127 153!, 138 138, 152 127, 166 123, 180 122!');
      a.brush('#7A55A0', [0.4, 2.6, 0.3], '176 110, 160 113, 144 123, 134 137');
      a.fill(IN, '174 108!, 188 105, 199 108, 205 114!, 197 121, 186 124, 174 122!');
      eyeOf(196, 113.6, 7.4);
      a.hoop(G.h, 1.5, 196, 113.6, 8.8, 8.8);
      return;
    }
    // tail streamers
    for (const [p, w, c, l] of [
      ['300 300, 352 350, 384 392, 420 452', 20, G.s, G.b],
      ['286 310, 330 372, 352 420, 366 470', 18, R.s, R.b],
    ]) {
      a.brush(c, [w, w, 4], p);
      a.brush(
        l,
        [w * 0.4, w * 0.4, 1],
        read(p).map(q => [q.x - 3, q.y + 2]),
      );
    }
    // crest, combed back by the climb
    let n = 0;
    for (const [x, y, q, L, w, b, c, l] of [
      [222, 150, 12, 122, 27, 18, R.s, R.b],
      [222, 138, -6, 148, 30, 24, G.s, G.b],
      [216, 128, -24, 158, 31, 28, R.b, R.l],
      [208, 120, -42, 146, 29, 28, G.b, G.l],
      [202, 118, -62, 114, 24, 22, R.b, R.l],
    ])
      a.sway([x, y], [-1.4, 2.4, -1.4], 2.6 + 0.23 * n++, () => plume(x, y, L, w, q, b, c, l, c[1] === 'F' ? (l === G.l ? G.d : R.d) : R.d));
    const BODY =
      '204 76, 170 84, 146 108, 139 140, 146 172, 140 204, 122 250, 114 306, 122 366, 146 430!, 372 430!, 352 344, 322 278, 288 226, 270 184, 262 140, 246 100, 226 82';
    a.form(G.b, BODY, () => {
      tiles(286, 10, 21, (x, j) => (x < 142 ? [G.l, G.b] : x < 214 ? [G.b, G.s] : [G.s, G.d]));
      tiles(238, 4, 19, (x, j) => (x < 142 ? [R.l, R.b] : x < 210 ? [R.b, R.s] : [R.s, R.d]));
      tiles(176, 5, 15, (x, j) => (x < 152 ? [T.l, T.b] : x < 206 ? [T.b, T.d] : [T.d, '#083A50']), 110, 262);
      // head: light on the crown, shadow down the nape
      a.form(G.b, '204 70, 160 80, 132 110, 130 146, 148 164, 176 178, 212 182, 244 172, 262 196, 290 240, 300 180, 270 120, 240 80', () => {
        a.fill(G.l, '128 150, 136 108, 164 82, 206 74, 222 80, 182 98, 160 124, 154 150, 142 164');
        a.fill(G.s, '232 76, 250 116, 246 156, 226 180, 262 210, 310 250, 310 120, 250 70');
        a.fill(G.d, '256 100, 268 150, 262 190, 300 250, 320 200, 300 110');
        a.brush(R.b, [1, 7, 2], '144 163, 176 178, 212 181, 246 169');
      });
    });
    // wing
    const wing = [
      [262, 250],
      [330, 262],
    ];
    for (let i = 7; i >= 0; i--) {
      const t = i / 7;
      plume(268 + t * 26, 262 + t * 8, mixN(150, 214, t), 32, mixN(92, 57, t), mixN(-14, 2, t), t > 0.55 ? G.s : G.b, t > 0.55 ? G.b : G.l, G.d);
    }
    for (let i = 6; i >= 0; i--) {
      const t = i / 6;
      plume(262 + t * 30, 254 + t * 4, mixN(84, 122, t), 27, mixN(98, 54, t), -4, t > 0.5 ? R.s : R.b, t > 0.5 ? R.b : R.l);
    }
    for (let i = 5; i >= 0; i--) {
      const t = i / 5;
      plume(258 + t * 30, 246, mixN(48, 66, t), 22, mixN(104, 48, t), 0, t > 0.5 ? T.d : T.b, t > 0.5 ? T.b : T.l);
    }
    for (let i = 4; i >= 0; i--) {
      const t = i / 4;
      plume(262 + t * 18, 232 + t * 4, mixN(34, 46, t), 21, mixN(112, 44, t), 0, t > 0.5 ? G.s : G.b, t > 0.5 ? G.b : G.l);
    }
    // bill: long, curved, made for the bottom of flowers
    a.fill(IN, '146 112!, 118 116, 84 132, 54 164, 38 210!, 62 180, 92 158, 122 148, 148 150!');
    a.brush('#7A55A0', [0.6, 5.6, 0.4], '144 118, 116 123, 82 141, 56 172');
    a.brush('#0A0318', [0.6, 2, 0.3], '146 134, 118 138, 86 152, 52 188');
    a.fill(IN, '144 112!, 166 112, 184 116, 200 128!, 186 144, 166 150, 146 150!');
    if (a.live)
      turns(a, [
        ['o', () => eyeOf(186, 128, 14)],
        [
          'hs',
          () => {
            a.dot('#7A55A0', 186, 128, 14);
            a.dot('#5A3A80', 188, 131, 11);
            a.brush(IN, [1, 3.4, 1], '173 131, 180 137, 188 138.6, 199 133');
          },
        ],
      ]);
    else eyeOf(186, 128, 14);
    a.hoop(G.h, 2.2, 186, 128, 16.4, 16.4);
  },
};
// ---------------------------------------------------------------- the front door
const PEOPLE = ['neutral', 'warm', 'laugh', 'stern', 'sad', 'shock'];
export const PORTRAIT_IDS = Object.keys(CAST);
/** Moods each portrait can really do, by id. Any other mood name is accepted and falls back to the nearest one. */
export const MOODS = Object.fromEntries(PORTRAIT_IDS.map(id => [id, CAST[id].moods || PEOPLE]));
const NEAR = {
  laugh: 'warm',
  warm: 'neutral',
  stern: 'neutral',
  sad: 'neutral',
  shock: 'crack',
  crack: 'neutral',
  open: 'warm',
  gold: 'warm',
  fly: 'laugh',
};
/** Where the face is, for cropping in: small cards show less shoulder and more eyes. */
const FACE_AT = {
  nuru: [182, 176],
  zawadi: [226, 190],
  baraka: [202, 168],
  achieng: [206, 176],
  naserian: [200, 176],
  radi: [216, 176],
  sable: [204, 170],
  kivuli: [200, 250],
  you: [204, 172],
  egg: [200, 206],
  sunbird: [196, 170],
};

/**
 * An inline SVG string on a 400 x 400 field.
 * size: width and height in px; leave it out and size the svg with CSS. bg: false gives a cut-out figure on nothing.
 * zoom: crop in on the face (1 is the whole bust). Left alone it is 1, or a little more when size says the picture is tiny.
 * live: true makes it blink and move a little by itself, and lets talk() open the mouth. 'blink' leaves out the small movements, which repaint
 * every frame: use it over a race. Leave it off for reduced motion.
 * speaking: true draws a still picture in the middle of a word. Two stills taking turns are the cheapest way to talk.
 */
export function portrait(id, mood = 'neutral', { size, bg = true, zoom, live = false, speaking = false } = {}) {
  const key = CAST[id] ? id : 'you',
    who = CAST[key],
    has = MOODS[key];
  let m = mood;
  for (let i = 0; i < 4 && !has.includes(m); i++) m = NEAR[m] || 'neutral';
  if (!has.includes(m)) m = has[0];
  const a = new Art(`tp${(++serial).toString(36)}_`);
  if (live) {
    a.live = F(4.3 + ((serial * 0.37) % 1.9));
    a.moves = live !== 'blink';
  }
  a.speaking = speaking;
  const z = max(1, zoom || (size && size < 80 ? 1.3 : size && size < 130 ? 1.16 : 1));
  if (bg) who.field(a, m);
  who.draw(a, m, bg);
  const [x, y] = FACE_AT[key],
    at = v => F(max(400 - 400 * z, min(0, 200 - v * z))),
    body = z > 1 ? `<g transform="translate(${at(x)} ${at(y + 6)}) scale(${z})">${a.s}</g>` : a.s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"${size ? ` width="${size}" height="${size}"` : ''} role="img" aria-label="${who.name}${m === 'neutral' ? '' : ', ' + m}" data-portrait="${key}" data-mood="${m}"><defs>${a.defs}</defs>${body}</svg>`;
}
/** Open or close the mouth of a live portrait. el: the svg or anything around it. Call it with the syllables of the voice. */
export function talk(el, open) {
  for (const g of el.querySelectorAll('[data-lips]')) g.setAttribute('display', (g.dataset.lips === '1') === !!open ? 'inline' : 'none');
}
