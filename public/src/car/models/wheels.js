// Wheels: tyre, rim, brake and the smear they turn into at speed. Built once per style, then drawn as instances (all four in one call).
// Local space: the axle is the x axis and +x faces out of the car. One sector of the rim is modelled, cut and bevelled, then copied round.
import * as THREE from 'three';
import { Skin, rim, circle, poly, without } from './skin.js';
import { CarKit } from './toolkit.js';
import { loadFonts } from './livery.js';

const TAU = Math.PI * 2,
  cache = new Map();
/** Rim designs. n: how many openings. hole(r, a): signed distance (metres) of one opening, with r the distance from the hub and a metres sideways from its middle.
 *  face(r): how far the face sits in from the rim's edge. All given the rim radius R. */
export const RIMS = {
  // five broad blades, a rally wheel from the seventies
  five: R => ({
    n: 5,
    hole: poly(
      [
        [R * 0.36, 0, 0.012],
        [R * 0.6, -R * 0.235, 0.02],
        [R * 0.865, -R * 0.395, 0.028],
        [R * 0.905, 0, 0.2],
        [R * 0.865, R * 0.395, 0.028],
        [R * 0.6, R * 0.235, 0.02],
      ],
      0.02,
    ),
    face: r => 0.034 + 0.02 * Math.cos(Math.min(1, r / R) * 3.1) * 0.5 - 0.012 * (r / R) ** 3,
    hub: R * 0.25,
    nuts: 5,
  }),
  // many thin pairs of spokes
  mesh: R => ({
    n: 10,
    hole: poly(
      [
        [R * 0.4, 0, 0.006],
        [R * 0.66, -R * 0.105, 0.012],
        [R * 0.9, -R * 0.2, 0.014],
        [R * 0.9, R * 0.2, 0.014],
        [R * 0.66, R * 0.105, 0.012],
      ],
      0.01,
    ),
    face: r => 0.04 - 0.022 * (r / R) ** 2,
    hub: R * 0.22,
    nuts: 0,
  }),
  // pressed steel with round holes, for trucks and buses
  steel: R => ({
    n: 8,
    hole: circle(R * 0.7, 0, R * 0.125),
    face: r => 0.05 + 0.03 * Math.cos((r / R) * 6.0) * (r > R * 0.3 ? 1 : 0.4),
    hub: R * 0.3,
    nuts: 6,
  }),
  // closed aero cover with thin slots
  disc: R => ({
    n: 9,
    hole: poly(
      [
        [R * 0.46, -R * 0.012, 0.004],
        [R * 0.88, -R * 0.055, 0.008],
        [R * 0.88, R * 0.035, 0.008],
        [R * 0.46, R * 0.012, 0.004],
      ],
      0.004,
    ),
    face: r => 0.01 + 0.018 * (1 - (r / R) ** 2),
    hub: R * 0.18,
    nuts: 0,
  }),
  // three wide petals
  petal: R => ({
    n: 3,
    hole: poly(
      [
        [R * 0.4, 0, 0.02],
        [R * 0.62, -R * 0.36, 0.03],
        [R * 0.84, -R * 0.44, 0.03],
        [R * 0.9, 0, 0.3],
        [R * 0.84, R * 0.44, 0.03],
        [R * 0.62, R * 0.36, 0.03],
      ],
      0.02,
    ),
    face: r => 0.03 - 0.016 * (r / R) ** 2,
    hub: R * 0.28,
    nuts: 3,
  }),
};

/** axles: { style: { rim: 'five', color, lip, caliper, lettering, size }, front: { r, w, x, z }, rear }. Returns { spin, still, blur, r, w }. */
export function wheelSet(axles, detail) {
  const { front: f, style = {} } = axles,
    key = JSON.stringify([style, f.r, f.w, detail]);
  let s = cache.get(key);
  if (s) return s;
  const hi = detail !== 'low',
    R = f.r,
    w = f.w,
    h = w / 2,
    Rr = R * (style.size ?? 0.665),
    kit = () => new CarKit({ id: 'wheel', detail, dims: { length: 1, width: 1, height: 1 } }),
    k = kit(),
    seg = hi ? 32 : 14,
    col = style.color || '#C8923A',
    metal = style.metal ?? 1;
  const turn = (q, pts, o = {}) => q.lathe(pts, { seg, rz: -Math.PI / 2, ...o });
  // tyre: tall sidewall with a bulge, a rounded shoulder and two grooves round the tread
  const g = 0.009,
    T = hi
      ? [
          [Rr + 0.001, -h + 0.016],
          [R - 0.05, -h],
          [R - 0.014, -h + 0.014],
          [R, -h + 0.046],
          [R, -h * 0.36],
          [R - g, -h * 0.33],
          [R - g, -h * 0.23],
          [R, -h * 0.2],
          [R, h * 0.2],
          [R - g, h * 0.23],
          [R - g, h * 0.33],
          [R, h * 0.36],
          [R, h - 0.046],
          [R - 0.006, h - 0.026],
          [R - 0.021, h - 0.009],
          [R - 0.05, h],
          [Rr + 0.022, h - 0.003],
          [Rr + 0.001, h - 0.016],
        ]
      : [
          [Rr, -h + 0.014],
          [R - 0.02, -h + 0.006],
          [R, -h + 0.04],
          [R, h - 0.04],
          [R - 0.02, h - 0.006],
          [Rr, h - 0.014],
        ];
  k.mat('rubber', { color: '#17171a', kind: 4 });
  turn(k, T);
  {
    const P = k.solid,
      n = P.count;
    for (let i = 0; i < n; i++) {
      const x = P.P[i * 3],
        r = Math.hypot(P.P[i * 3 + 1], P.P[i * 3 + 2]);
      P.U[i * 2 + 1] = r > R - 0.012 ? 2 + x / w : x > 0 ? (r - Rr) / (R - Rr) : -1;
    }
  }
  // rim: polished edge, barrel, then the face
  k.mat('alloy', { color: style.lip || '#d5d8dc', rough: 0.24 });
  turn(k, [
    [Rr + 0.008, h - 0.018],
    [Rr + 0.006, h - 0.01],
    [Rr - 0.004, h - 0.006],
    [Rr - 0.014, h - 0.013],
    [Rr - 0.02, h - 0.034],
  ]);
  const D = RIMS[style.rim || 'five'](Rr - 0.014),
    Rf = Rr - 0.014,
    face = r => h - 0.012 - D.face(r);
  if (hi) {
    k.mat('dark', { ao: 0.5 });
    turn(k, [
      [Rr - 0.02, h - 0.036],
      [Rr - 0.022, -h + 0.03],
    ]);
  }
  const finish = { color: col, rough: style.rough ?? 0.36, metal, coat: 0.35 };
  if (hi) {
    const sector = TAU / D.n,
      na = Math.max(4, Math.round(30 / D.n)),
      nr = 6,
      sk = new Skin();
    const r0 = D.hub * 0.7;
    for (let j = 0; j <= nr; j++)
      for (let i = 0; i <= na; i++) {
        const r = r0 + ((Rf - r0) * j) / nr,
          a = (i / na - 0.5) * sector,
          e = 0.002,
          sl = (face(r + e) - face(r - e)) / (2 * e),
          l = Math.hypot(1, sl);
        sk.vert(face(r), r * Math.cos(a), r * Math.sin(a), 1 / l, (-sl * Math.cos(a)) / l, (-sl * Math.sin(a)) / l, r, a);
      }
    for (let j = 0; j < nr; j++)
      for (let i = 0; i < na; i++) {
        const a = j * (na + 1) + i;
        sk.quad(a, a + na + 1, a + na + 2, a + 1);
      }
    sk.src = {
      point: (r, a, o) => {
        o[0] = face(r);
        o[1] = r * Math.cos(a);
        o[2] = r * Math.sin(a);
        return o;
      },
      normal: (r, a, o) => {
        const e = 0.002,
          sl = (face(r + e) - face(r - e)) / (2 * e),
          l = Math.hypot(1, sl);
        o[0] = 1 / l;
        o[1] = (-sl * Math.cos(a)) / l;
        o[2] = (-sl * Math.sin(a)) / l;
        return o;
      },
    };
    const cut = sk.cut((x, y, z, r, a) => D.hole(r, r * a), 0.034),
      bevel = rim(
        cut.loops[0],
        [
          [0, 0],
          [0.0045, 0.0035],
        ],
        { dir: [-1, 0, 0] },
      ),
      wall = rim(
        cut.loops[0],
        [
          [0.0045, 0.0035],
          [0.007, 0.034],
        ],
        { dir: [-1, 0, 0] },
      );
    for (let i = 0; i < D.n; i++)
      k.group({ rx: i * sector }, () => {
        k.mat('gold', finish).skin(cut.out, { mirror: false }).skin(bevel, { mirror: false });
        k.mat('gold', { ...finish, ao: 0.42, rough: 0.6 }).skin(wall, { mirror: false });
      });
    k.mat('gold', finish);
    turn(k, [
      [D.hub, face(D.hub) - 0.004],
      [D.hub * 0.93, face(D.hub) + 0.01],
      [D.hub * 0.6, face(D.hub) + 0.014],
      [D.hub * 0.56, face(D.hub) + 0.006],
    ]);
    k.mat(style.cap || 'gloss');
    turn(
      k,
      [
        [D.hub * 0.57, face(D.hub) + 0.006],
        [D.hub * 0.5, face(D.hub) + 0.016],
        [0, face(D.hub) + 0.019],
      ],
      { seg: 20 },
    );
    k.mat('steel');
    for (let i = 0; i < D.nuts; i++) {
      const a = (i * TAU) / D.nuts,
        r = D.hub * 0.78;
      k.cyl(0.0075, 0.0095, 0.014, { seg: 5, x: face(D.hub) + 0.01, y: Math.cos(a) * r, z: Math.sin(a) * r, rz: -Math.PI / 2 });
    }
    k.mat('dark');
    k.cyl(0.004, 0.004, 0.03, { seg: 5, x: h - 0.03, y: Rr - 0.03, z: 0, rz: -Math.PI / 2 });
  } else {
    // far away: a flat star over a dark disc
    const n = D.n * 4,
      star = new Skin(),
      back = new Skin(),
      ring = (sk, r, x) =>
        Array.from({ length: n }, (_, i) => {
          const a = ((i + 0.5) / n) * TAU;
          return sk.vert(x, Math.cos(a) * r, Math.sin(a) * r, 1, 0, 0);
        }),
      c = star.vert(face(0), 0, 0, 1, 0, 0),
      A = ring(star, D.hub * 1.1, face(D.hub)),
      B = ring(star, Rf, face(Rf)),
      m = back.vert(h - 0.06, 0, 0, 1, 0, 0),
      E = ring(back, Rr, h - 0.06);
    for (let i = 0; i < n; i++) {
      const q = (i + 1) % n;
      star.tri(c, A[i], A[q]);
      if (Math.floor((i + 1) / 2) % 2) star.quad(A[i], B[i], B[q], A[q]);
      back.tri(m, E[i], E[q]);
    }
    k.mat('gold', { ...finish, rough: 0.5 }).skin(star, { mirror: false });
    k.mat('dark').skin(back, { mirror: false });
  }
  // brake: does not turn with the wheel
  let still = null,
    blur = null;
  if (hi) {
    const q = kit();
    q.mat('steel', { color: '#8c8f94', rough: 0.34 });
    turn(
      q,
      [
        [Rr * 0.46, h - 0.075],
        [Rr * 0.84, h - 0.072],
        [Rr * 0.84, h - 0.098],
      ].reverse(),
      { seg: 26 },
    );
    q.mat('iron', { color: '#2b2a2c' });
    turn(
      q,
      [
        [0, h - 0.07],
        [Rr * 0.44, h - 0.07],
        [Rr * 0.47, h - 0.078],
      ].reverse(),
      { seg: 16 },
    );
    q.mat('white', { color: style.caliper || '#E0221B', rough: 0.4, coat: 0.8 });
    const cal = new Skin(),
      arc = [],
      x0 = h - 0.102,
      x1 = h - 0.058;
    for (let i = 0; i <= 8; i++) {
      const a = -0.52 + (i / 8) * 1.04,
        e = Math.abs(i - 4) / 4,
        r1 = Rr * (0.93 - 0.03 * e ** 3),
        r2 = Rr * (0.6 + 0.05 * e ** 3);
      arc.push([
        [x0, r2, a],
        [x1 - 0.006, r2, a],
        [x1, r2 + 0.012, a],
        [x1, r1 - 0.012, a],
        [x1 - 0.006, r1, a],
        [x0, r1, a],
      ]);
    }
    const pos = ([x, r, a]) => {
      const t = a + (style.caliperAt ?? 1.25);
      return [x, r * Math.cos(t), -r * Math.sin(t)];
    };
    for (let j = 0; j < 5; j++) {
      const base = cal.count;
      for (const row of arc)
        for (const e of [row[j], row[j + 1]]) {
          const p = pos(e);
          cal.vert(...p);
        }
      for (let i = 0; i < 8; i++) {
        const a = base + i * 2;
        cal.T.push(a, a + 2, a + 3, a, a + 3, a + 1);
      }
    }
    for (const [i, s] of [
      [0, 1],
      [8, -1],
    ]) {
      const base = cal.count;
      for (const e of arc[i]) cal.vert(...pos(e));
      for (let j = 1; j < 5; j++) s > 0 ? cal.T.push(base, base + j, base + j + 1) : cal.T.push(base, base + j + 1, base + j);
    }
    facet(cal);
    q.skin(cal, { mirror: false });
    still = q.solid.geometry();
    // smear disc: rings of the rim's average colour, dark where the openings are
    const b = kit(),
      rows = 7,
      segs = 26,
      sk = new Skin(),
      C = [];
    const solidK = r => {
      let n = 0;
      const m = 24;
      for (let i = 0; i < m; i++) {
        const a = (((i + 0.5) / m - 0.5) * TAU) / D.n;
        if (D.hole(r, r * a) > 0) n++;
      }
      return n / m;
    };
    for (let j = 0; j <= rows; j++) {
      const r = Rf * (0.02 + (0.98 * j) / rows);
      const c = new THREE.Color(col),
        kk = 0.1 + 0.9 * solidK(r) ** 1.3;
      c.multiplyScalar(kk);
      C.push(c);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        sk.vert(face(r) + 0.004, Math.cos(a) * r, Math.sin(a) * r, 1, 0, 0, j / rows, 0);
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < segs; i++) {
        const a = j * (segs + 1) + i;
        sk.quad(a, a + segs + 1, a + segs + 2, a + 1);
      }
    b.mat('white').skin(sk, { mirror: false });
    {
      const P = b.solid;
      for (let i = 0; i < P.count; i++) {
        const j = Math.round(P.U[i * 2] * rows),
          c = C[j];
        P.C[i * 3] = c.r;
        P.C[i * 3 + 1] = c.g;
        P.C[i * 3 + 2] = c.b;
      }
    }
    blur = b.solid.geometry();
  }
  // shade: deep parts and the inner side are darker
  shade(k.solid, R, h);
  s = { spin: k.solid.geometry(), still, blur, r: R, w, tyreTex: hi ? tyreTexture(style.lettering ?? 'MURRAM') : null };
  cache.set(key, s);
  return s;
}
/** Hard-edged normals from the triangles themselves. */
export function facet(sk) {
  const X = [],
    T = [];
  for (let i = 0; i < sk.T.length; i += 3) {
    const p = [0, 1, 2].map(j => sk.X.slice(sk.T[i + j] * 8, sk.T[i + j] * 8 + 8)),
      u = [0, 1, 2].map(j => p[1][j] - p[0][j]),
      v = [0, 1, 2].map(j => p[2][j] - p[0][j]),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      l = Math.hypot(...n) || 1;
    for (const q of p) {
      q[3] = n[0] / l;
      q[4] = n[1] / l;
      q[5] = n[2] / l;
      T.push(X.length / 8);
      X.push(...q);
    }
  }
  sk.X = X;
  sk.T = T;
  return sk;
}
function shade(P, R, h) {
  for (let i = 0; i < P.count; i++) {
    const x = P.P[i * 3],
      r = Math.hypot(P.P[i * 3 + 1], P.P[i * 3 + 2]);
    P.M[i * 4 + 3] *= r < R * 0.66 ? 0.55 + 0.45 * Math.min(1, Math.max(0, (x - h + 0.075) / 0.06)) : x < -h * 0.2 ? 0.5 : 1;
    P.F[i * 4 + 3] = r > R * 0.97 ? 0.78 : r > R * 0.6 ? 0.62 : 0.5;
  }
}

// White lettering on the sidewall. The tyre maker is ours: murram is the red gravel of Kenya's roads.
let tex = null;
function tyreTexture(text) {
  if (tex) return tex;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 64;
  tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  const draw = () => {
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, 1024, 64);
    x.fillStyle = '#f00';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (const [t, at] of [
      [text, 256],
      ['A LIAM PROJECT', 768],
    ]) {
      x.save();
      x.translate(at, 34);
      x.scale(-0.95, 1);
      x.font = "italic 800 50px 'Barlow Condensed', 'Arial Narrow', sans-serif";
      x.fillText(t.split('').join('\u2009'), 0, 0);
      x.restore();
    }
    tex.needsUpdate = true;
  };
  draw();
  loadFonts().then(draw);
  return tex;
}
