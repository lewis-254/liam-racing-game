// What a camera may not walk through: every triangle near the car, sorted into squares of ground.
//   const s = new Solid(x, z, reach);  s.add(ax, ay, az, bx, by, bz, cx, cy, cz);  s.build();
//   s.ray(from, dir, far, room) -> how far a ball of that size can travel this way
//   s.touch(x, y, z, r)         -> distance to the nearest surface, or r when there is nothing that near
//   collect(scene, ...)         -> fills one from the scene around the car
// It only knows numbers, so it can be tested without a browser.
import * as THREE from 'three';

const CELL = 2; // side of a square of ground, in metres
const FLAT = 0.12; // a surface seen more edge-on than this counts as this steep
const EMPTY = 1e9;

export class Solid {
  /** x, z: the middle. reach: how far from it anything matters, in metres. */
  constructor(x, z, reach) {
    this.reach = reach;
    this.x0 = x - reach;
    this.z0 = z - reach;
    this.side = Math.ceil((2 * reach) / CELL);
    this.data = new Float32Array(9 * 2048);
    this.count = 0;
    this.near = { x: 0, y: 0, z: 0 }; // the closest point found by the last touch()
  }

  /** One triangle. It is left out when it is beyond reach. */
  add(ax, ay, az, bx, by, bz, cx, cy, cz) {
    const x1 = this.x0 + 2 * this.reach,
      z1 = this.z0 + 2 * this.reach;
    if (Math.max(ax, bx, cx) < this.x0 || Math.min(ax, bx, cx) > x1) return;
    if (Math.max(az, bz, cz) < this.z0 || Math.min(az, bz, cz) > z1) return;
    const o = this.count * 9;
    if (o + 9 > this.data.length) {
      const more = new Float32Array(this.data.length * 2);
      more.set(this.data);
      this.data = more;
    }
    const d = this.data;
    d[o] = ax;
    d[o + 1] = ay;
    d[o + 2] = az;
    d[o + 3] = bx;
    d[o + 4] = by;
    d[o + 5] = bz;
    d[o + 6] = cx;
    d[o + 7] = cy;
    d[o + 8] = cz;
    this.count++;
  }

  /** Sort the triangles into the squares they lie over. Call once, after the last add(). */
  build() {
    const n = this.side,
      T = this.data,
      start = new Uint32Array(n * n + 1),
      flat = new Float32Array(this.count * 3);
    const square = (v, v0) => Math.max(0, Math.min(n - 1, Math.floor((v - v0) / CELL)));
    this.normals = flat;
    const visit = fn => {
      for (let t = 0; t < this.count; t++) {
        const o = t * 9;
        const c0 = square(Math.min(T[o], T[o + 3], T[o + 6]), this.x0),
          c1 = square(Math.max(T[o], T[o + 3], T[o + 6]), this.x0);
        const r0 = square(Math.min(T[o + 2], T[o + 5], T[o + 8]), this.z0),
          r1 = square(Math.max(T[o + 2], T[o + 5], T[o + 8]), this.z0);
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (r0 === r1 || c0 === c1 || this.over(o, c, r)) fn(r * n + c, t);
      }
    };
    for (let t = 0; t < this.count; t++) this.normal(t, flat);
    visit(k => {
      start[k + 1]++;
    });
    for (let k = 0; k < n * n; k++) start[k + 1] += start[k];
    const list = new Uint32Array(start[n * n]),
      next = start.slice();
    visit((k, t) => {
      list[next[k]++] = t;
    });
    this.start = start;
    this.list = list;
    this.seen = new Uint32Array(this.count);
    this.turn = 0;
    return this;
  }

  normal(t, out) {
    const T = this.data,
      o = t * 9;
    const ux = T[o + 3] - T[o],
      uy = T[o + 4] - T[o + 1],
      uz = T[o + 5] - T[o + 2];
    const vx = T[o + 6] - T[o],
      vy = T[o + 7] - T[o + 1],
      vz = T[o + 8] - T[o + 2];
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx,
      l = Math.hypot(x, y, z) || 1;
    out[t * 3] = x / l;
    out[t * 3 + 1] = y / l;
    out[t * 3 + 2] = z / l;
  }

  /** Seen from above, does the triangle at o reach into square c, r? An edge that has the whole square on its outer side says no. */
  over(o, c, r) {
    const T = this.data,
      x = this.x0 + (c + 0.5) * CELL,
      z = this.z0 + (r + 0.5) * CELL,
      h = CELL / 2;
    for (let i = 0; i < 3; i++) {
      const a = o + i * 3,
        b = o + ((i + 1) % 3) * 3,
        q = o + ((i + 2) % 3) * 3;
      const ex = T[b + 2] - T[a + 2],
        ez = T[a] - T[b];
      const inside = ex * (T[q] - T[a]) + ez * (T[q + 2] - T[a + 2]),
        s = inside < 0 ? -1 : 1;
      if (Math.abs(inside) < 1e-9) continue;
      const middle = s * (ex * (x - T[a]) + ez * (z - T[a + 2]));
      if (middle + h * (Math.abs(ex) + Math.abs(ez)) < 0) return false;
    }
    return true;
  }

  /** How far a ball of radius room can go from p in direction d (a unit vector) before it meets something. Never more than far. */
  ray(p, d, far, room = 0) {
    const n = this.side,
      turn = ++this.turn,
      slack = room / FLAT;
    let c = Math.floor((p.x - this.x0) / CELL),
      r = Math.floor((p.z - this.z0) / CELL),
      best = far;
    const sx = d.x > 0 ? 1 : -1,
      sz = d.z > 0 ? 1 : -1;
    const stepX = Math.abs(d.x) > 1e-7 ? CELL / Math.abs(d.x) : EMPTY,
      stepZ = Math.abs(d.z) > 1e-7 ? CELL / Math.abs(d.z) : EMPTY;
    let nextX = stepX === EMPTY ? EMPTY : (this.x0 + (c + (sx > 0 ? 1 : 0)) * CELL - p.x) / d.x;
    let nextZ = stepZ === EMPTY ? EMPTY : (this.z0 + (r + (sz > 0 ? 1 : 0)) * CELL - p.z) / d.z;
    for (let gone = 0; gone < best + slack && c >= 0 && r >= 0 && c < n && r < n;) {
      const k = r * n + c;
      for (let i = this.start[k]; i < this.start[k + 1]; i++) {
        const t = this.list[i];
        if (this.seen[t] === turn) continue;
        this.seen[t] = turn;
        best = Math.min(best, this.hit(t, p, d, room));
      }
      if (nextX < nextZ) {
        gone = nextX;
        nextX += stepX;
        c += sx;
      } else {
        gone = nextZ;
        nextZ += stepZ;
        r += sz;
      }
      if (gone >= EMPTY) break;
    }
    return Math.max(0, best);
  }

  /** Where the ray meets triangle t, less the room that a ball needs in front of it. Both sides are solid. */
  hit(t, p, d, room) {
    const T = this.data,
      o = t * 9;
    const ux = T[o + 3] - T[o],
      uy = T[o + 4] - T[o + 1],
      uz = T[o + 5] - T[o + 2];
    const vx = T[o + 6] - T[o],
      vy = T[o + 7] - T[o + 1],
      vz = T[o + 8] - T[o + 2];
    const qx = d.y * vz - d.z * vy,
      qy = d.z * vx - d.x * vz,
      qz = d.x * vy - d.y * vx;
    const det = ux * qx + uy * qy + uz * qz;
    if (Math.abs(det) < 1e-12) return EMPTY;
    const k = 1 / det,
      wx = p.x - T[o],
      wy = p.y - T[o + 1],
      wz = p.z - T[o + 2];
    const a = (wx * qx + wy * qy + wz * qz) * k;
    if (a < 0 || a > 1) return EMPTY;
    const rx = wy * uz - wz * uy,
      ry = wz * ux - wx * uz,
      rz = wx * uy - wy * ux;
    const b = (d.x * rx + d.y * ry + d.z * rz) * k;
    if (b < 0 || a + b > 1) return EMPTY;
    const s = (vx * rx + vy * ry + vz * rz) * k;
    if (s < 0) return EMPTY;
    const N = this.normals,
      steep = Math.abs(N[t * 3] * d.x + N[t * 3 + 1] * d.y + N[t * 3 + 2] * d.z);
    return s - room / Math.max(FLAT, steep);
  }

  /** Distance from a point to the nearest surface, looking no further than r. The nearest point is left in this.near. */
  touch(x, y, z, r) {
    const n = this.side,
      turn = ++this.turn,
      at = v => Math.max(0, Math.min(n - 1, Math.floor(v / CELL)));
    const c0 = at(x - r - this.x0),
      c1 = at(x + r - this.x0),
      r0 = at(z - r - this.z0),
      r1 = at(z + r - this.z0);
    let best = r * r;
    for (let q = r0; q <= r1; q++)
      for (let c = c0; c <= c1; c++) {
        const k = q * n + c;
        for (let i = this.start[k]; i < this.start[k + 1]; i++) {
          const t = this.list[i];
          if (this.seen[t] === turn) continue;
          this.seen[t] = turn;
          best = this.closest(t, x, y, z, best);
        }
      }
    return Math.sqrt(best);
  }

  /** Squared distance to triangle t if it is less than best (Ericson, Real-Time Collision Detection, 5.1.5). */
  closest(t, x, y, z, best) {
    const T = this.data,
      N = this.normals,
      o = t * 9;
    const px = x - T[o],
      py = y - T[o + 1],
      pz = z - T[o + 2];
    const off = px * N[t * 3] + py * N[t * 3 + 1] + pz * N[t * 3 + 2];
    if (off * off >= best) return best;
    const ux = T[o + 3] - T[o],
      uy = T[o + 4] - T[o + 1],
      uz = T[o + 5] - T[o + 2];
    const vx = T[o + 6] - T[o],
      vy = T[o + 7] - T[o + 1],
      vz = T[o + 8] - T[o + 2];
    const d1 = ux * px + uy * py + uz * pz,
      d2 = vx * px + vy * py + vz * pz;
    const uu = ux * ux + uy * uy + uz * uz,
      uv = ux * vx + uy * vy + uz * vz,
      vv = vx * vx + vy * vy + vz * vz;
    const d3 = d1 - uu,
      d4 = d2 - uv,
      d5 = d1 - uv,
      d6 = d2 - vv;
    const vc = d1 * d4 - d3 * d2,
      vb = d5 * d2 - d1 * d6,
      va = d3 * d6 - d5 * d4;
    let a = 0,
      b = 0; // the nearest point is corner + a * u + b * v
    if (d1 <= 0 && d2 <= 0) {
      a = 0;
      b = 0;
    } else if (d3 >= 0 && d4 <= d3) a = 1;
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) a = d1 / (d1 - d3);
    else if (d6 >= 0 && d5 <= d6) b = 1;
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) b = d2 / (d2 - d6);
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      b = (d4 - d3) / (d4 - d3 + (d5 - d6));
      a = 1 - b;
    } else {
      const k = 1 / (va + vb + vc);
      a = vb * k;
      b = vc * k;
    }
    const cx = T[o] + ux * a + vx * b,
      cy = T[o + 1] + uy * a + vy * b,
      cz = T[o + 2] + uz * a + vz * b;
    const dd = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2;
    if (dd >= best) return best;
    this.near.x = cx;
    this.near.y = cy;
    this.near.z = cz;
    return dd;
  }
}

// ── from the scene ───────────────────────────────────────────────────────────
const LOW = 0.5; // anything shorter than this is a pebble: a camera may stand over it
const FEW = 60; // a coarser model with at least this many triangles is good enough to bump into
const SOFT = /grass|reed|papyrus|lily|petal|tussock|flower|shell|sansevieria/i; // a camera may look out from between these
const WET = /water|sea|lake|river|tarn/i;
const M = new THREE.Matrix4(),
  P = new THREE.Vector3(),
  S = new THREE.Sphere(),
  A = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** Can you bump into it? Glass, glows, dust and painted marks let a camera through. Water does not. */
function hard(o) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material,
    name = `${o.name} ${m?.name} ${o.parent?.name}`;
  if (!m || m.visible === false || m.colorWrite === false) return false;
  if (WET.test(name)) return true;
  return !SOFT.test(name) && !m.transparent && m.depthWrite !== false && m.blending === THREE.NormalBlending;
}
const corners = g => (g.index ? g.index.count : g.attributes.position.count);

/** The triangles of one geometry (or a stretch of it), moved by a matrix. */
function pour(solid, g, matrix, start = 0, count = corners(g)) {
  const pos = g.attributes.position,
    idx = g.index;
  for (let i = start; i + 2 < start + count; i += 3) {
    for (let k = 0; k < 3; k++) A[k].fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(matrix);
    solid.add(A[0].x, A[0].y, A[0].z, A[1].x, A[1].y, A[1].z, A[2].x, A[2].y, A[2].z);
  }
}
const inReach = (ball, middle, reach) => ball.center.distanceTo(middle) < ball.radius + reach;
function near(g, matrix, middle, reach) {
  if (!g.boundingSphere) g.computeBoundingSphere();
  return inReach(S.copy(g.boundingSphere).applyMatrix4(matrix), middle, reach);
}

/** One mesh of the scene, in any of the ways three.js can hold many at once. */
function mesh(solid, o, middle, reach) {
  const g = o.geometry;
  if (o.isBatchedMesh) {
    for (let i = 0; i < o.instanceCount; i++) {
      if (!o.getVisibleAt(i)) continue;
      const id = o.getGeometryIdAt(i),
        part = o.getGeometryRangeAt(id);
      o.getMatrixAt(i, M).premultiply(o.matrixWorld);
      if (inReach(o.getBoundingSphereAt(id, S).applyMatrix4(M), middle, reach)) pour(solid, g, M, part.start, part.count);
    }
  } else if (o.isInstancedMesh) {
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, M);
      M.premultiply(o.matrixWorld);
      if (near(g, M, middle, reach)) pour(solid, g, M);
    }
  } else if (near(g, o.matrixWorld, middle, reach)) pour(solid, g, o.matrixWorld);
}

/** Scattered things (trees, rocks, huts) are kept in lists: take them from there, whatever the last camera happened to see of them. */
function scattered(solid, field, middle, reach) {
  if (SOFT.test(field.group.name)) return;
  const lods = field.lods,
    g = lods.reduce((a, l) => (corners(l.geometry) / 3 >= FEW ? l : a), lods[0]).geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const tall = g.boundingBox.max.y - g.boundingBox.min.y;
  for (let i = 0; i < field.n; i++) {
    M.fromArray(field.M, i * 16);
    if (tall * M.getMaxScaleOnAxis() >= LOW && near(g, M, middle, reach)) pour(solid, g, M);
  }
}

const SIDES = [
  [0, 1, 3, 2],
  [4, 6, 7, 5],
  [0, 4, 5, 1],
  [2, 3, 7, 6],
  [0, 2, 6, 4],
  [1, 5, 7, 3],
];
/** A closed box, for a car that only has to be walked round. */
function box(solid, { matrix, min, max }) {
  const V = Array.from({ length: 8 }, (_, i) =>
    P.set(i & 4 ? max.x : min.x, i & 2 ? max.y : min.y, i & 1 ? max.z : min.z)
      .applyMatrix4(matrix)
      .toArray(),
  );
  for (const [a, b, c, d] of SIDES) {
    solid.add(...V[a], ...V[b], ...V[c]);
    solid.add(...V[a], ...V[c], ...V[d]);
  }
}

/** Everything solid around a point.
 *  skip: objects to leave out, with all that hangs from them. fields: the world's scattered things. boxes: [{ matrix, min, max }], the other cars. */
export function collect({ scene, middle, reach = 46, skip = [], fields = [], boxes = [] }) {
  const solid = new Solid(middle.x, middle.z, reach),
    leave = new Set([...skip, ...fields.map(f => f.group)]);
  const walk = o => {
    if (!o.visible || leave.has(o)) return;
    if (o.isMesh && o.geometry?.attributes?.position && hard(o)) mesh(solid, o, middle, reach);
    for (const c of o.children) walk(c);
  };
  walk(scene);
  for (const f of fields) scattered(solid, f, middle, reach);
  for (const b of boxes) box(solid, b);
  return solid.build();
}
