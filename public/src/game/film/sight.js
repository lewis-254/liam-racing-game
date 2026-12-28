// What a camera beside the road can see. Everything solid near the road is written down once as a coarse map of little cubes, a few
// milliseconds at a time; after that a line of sight costs next to nothing, and the cutting room can afford to try hundreds of cameras.
// The road itself, the ground and the inside of a hill are asked directly. Without a built world (in the tests) only those are left.
import * as THREE from 'three';
import { Track } from '../../track/track.js';

const CUBE = 0.8,
  SIDE = 16,
  WORDS = (SIDE * SIDE * SIDE) / 32; // metres to a cube, cubes to a block, 32-bit words to a block
const REACH = 78,
  HIGH = 48,
  LOW = -6; // how far from the road, above it and below it anything matters
const COARSE = 8; // the grid that says what is near the road
/** Things that will be somewhere else by the time the camera is there. */
const MOVES = /crowd|herd|flock|bird|traffic|^train$|people|balloon|butterfl|fish|turtle/i;
const RAMP = { h: 0, hs: 0, ramp: null };
const V = new THREE.Vector3(),
  W = new THREE.Vector3(),
  M = new THREE.Matrix4(),
  N = new THREE.Matrix4(),
  P = new THREE.Vector3(),
  Q = new THREE.Vector3(),
  O = new THREE.Vector3();

export class Sight {
  /** skip: a Set of objects that belong to the race and not to the place. */
  constructor(world, skip = new Set()) {
    this.track = world.track;
    this.terrain = world.terrain || null;
    this.world = world;
    this.skip = skip;
    this.blocks = new Map();
    this.f = Track.frame();
    this.nearest = this.track.field([], COARSE, 110);
    this.grid();
    this.job = world.group ? this.survey() : null;
    this.done = !this.job;
    this.points = 0;
  }

  /** Which squares of the plan are near enough to the road to matter, and how high the road is there. */
  grid() {
    const { track } = this,
      b = track.box,
      pad = REACH + COARSE * 2;
    this.x0 = b.min.x - pad;
    this.z0 = b.min.z - pad;
    this.nx = Math.ceil((b.max.x - b.min.x + pad * 2) / COARSE);
    this.nz = Math.ceil((b.max.z - b.min.z + pad * 2) / COARSE);
    this.low = new Float32Array(this.nx * this.nz).fill(1e9);
    this.high = new Float32Array(this.nx * this.nz).fill(-1e9);
    const R = Math.ceil(REACH / COARSE);
    for (let i = 0; i < track.n; i += 5) {
      const cx = Math.floor((track.px[i] - this.x0) / COARSE),
        cz = Math.floor((track.pz[i] - this.z0) / COARSE),
        y = track.py[i];
      for (let a = -R; a <= R; a++)
        for (let c = -R; c <= R; c++) {
          if (a * a + c * c > R * R) continue;
          const k = (cz + c) * this.nx + cx + a;
          if (y < this.low[k]) this.low[k] = y;
          if (y > this.high[k]) this.high[k] = y;
        }
    }
  }
  matters(x, y, z) {
    const a = Math.floor((x - this.x0) / COARSE),
      c = Math.floor((z - this.z0) / COARSE);
    if (a < 0 || c < 0 || a >= this.nx || c >= this.nz) return false;
    const k = c * this.nx + a;
    return y > this.low[k] + LOW && y < this.high[k] + HIGH;
  }

  // ── the map ────────────────────────────────────────────────────────────────
  key(a, b, c) {
    return ((a + 512) * 1024 + (b + 512)) * 1024 + (c + 512);
  }
  mark(x, y, z) {
    if (!this.matters(x, y, z)) return;
    const i = Math.floor(x / CUBE),
      j = Math.floor(y / CUBE),
      k = Math.floor(z / CUBE),
      key = this.key(i >> 4, j >> 4, k >> 4);
    let b = this.blocks.get(key);
    if (!b) this.blocks.set(key, (b = new Uint32Array(WORDS)));
    const n = (i & 15) + ((k & 15) << 4) + ((j & 15) << 8);
    b[n >> 5] |= 1 << (n & 31);
    this.points++;
  }
  full(x, y, z) {
    const i = Math.floor(x / CUBE),
      j = Math.floor(y / CUBE),
      k = Math.floor(z / CUBE),
      b = this.blocks.get(this.key(i >> 4, j >> 4, k >> 4));
    if (!b) return false;
    const n = (i & 15) + ((k & 15) << 4) + ((j & 15) << 8);
    return (b[n >> 5] & (1 << (n & 31))) !== 0;
  }

  /** Go on with the map for so many milliseconds. True when it is finished. */
  work(ms) {
    if (this.done) return true;
    const end = performance.now() + ms;
    do {
      if (this.job.next().done) {
        this.done = true;
        this.job = null;
        this.shapes = null;
      }
    } while (!this.done && performance.now() < end);
    return this.done;
  }
  *survey() {
    const { world } = this;
    this.shapes = new WeakMap();
    const fields = new Set(world.fields?.map(f => f.group) || []);
    for (const f of world.fields || []) yield* this.field(f);
    const todo = [...world.group.children];
    while (todo.length) {
      const o = todo.pop();
      if (this.skip.has(o) || fields.has(o) || o === world.road || o === world.terrain?.group || MOVES.test(o.name)) continue;
      todo.push(...o.children);
      if (!o.isMesh) continue;
      o.updateWorldMatrix(true, false);
      yield* this.thing(o);
    }
  }
  solid(o) {
    const m = Array.isArray(o.material) ? o.material[0] : o.material,
      g = o.geometry;
    if (!m || !g?.attributes.position || m.transparent || m.depthWrite === false || g.isInstancedBufferGeometry) return false;
    if (!g.boundingSphere) g.computeBoundingSphere();
    return g.boundingSphere.radius < 2200;
  }
  *thing(o) {
    if (!this.solid(o)) return;
    if (o.isBatchedMesh) {
      const n = o.instanceCount ?? 0;
      for (let id = 0, seen = 0; seen < n && id < n + 4000; id++) {
        let q;
        try {
          q = o.getGeometryIdAt(id);
        } catch {
          continue;
        } // a gap where something was taken away
        seen++;
        const r = o.getGeometryRangeAt(q, {});
        o.getMatrixAt(id, M);
        yield* this.stamp(this.shape(o.geometry, r.start ?? r.vertexStart, r.count ?? r.vertexCount), N.multiplyMatrices(o.matrixWorld, M));
      }
      return;
    }
    if (o.isInstancedMesh) {
      const s = this.shape(o.geometry);
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, M);
        yield* this.stamp(s, N.multiplyMatrices(o.matrixWorld, M));
      }
      return;
    }
    yield* this.stamp(this.shape(o.geometry), o.matrixWorld);
  }
  *field(f) {
    const g = f.lods[0].geometry,
      m = f.lods[0].material;
    if (m?.transparent || m?.depthWrite === false) return;
    if (!g.boundingBox) g.computeBoundingBox();
    if (g.boundingBox.max.y < 1) return; // grass and pebbles hide nothing
    const s = this.shape(g);
    for (let i = 0; i < f.n; i++) yield* this.stamp(s, M.fromArray(f.M, i * 16));
  }

  /** A shape as a cloud of points close enough together to leave no holes, in its own coordinates. */
  shape(g, start = 0, count = Infinity) {
    let mine = this.shapes.get(g);
    if (!mine) this.shapes.set(g, (mine = new Map()));
    const kept = mine.get(start);
    if (kept) return kept;
    const p = g.attributes.position,
      ix = g.index,
      last = Math.min(ix ? ix.count : p.count, start + count),
      out = [],
      seen = new Set(),
      at = i => (ix ? ix.getX(i) : i);
    const add = (x, y, z) => {
      const k = (Math.round(x / 0.55) + 4096) * 67108864 + (Math.round(y / 0.55) + 4096) * 8192 + Math.round(z / 0.55) + 4096;
      if (seen.has(k)) return;
      seen.add(k);
      out.push(x, y, z);
    };
    for (let i = start; i + 2 < last; i += 3) {
      V.fromBufferAttribute(p, at(i));
      P.fromBufferAttribute(p, at(i + 1)).sub(V);
      Q.fromBufferAttribute(p, at(i + 2)).sub(V);
      const long = Math.max(P.length(), Q.length(), W.copy(P).sub(Q).length());
      if (long > 70) continue; // a sea or a backdrop
      const n = Math.max(1, Math.ceil(long / 0.65));
      for (let a = 0; a <= n; a++)
        for (let b = 0; b <= n - a; b++) add(V.x + (P.x * a + Q.x * b) / n, V.y + (P.y * a + Q.y * b) / n, V.z + (P.z * a + Q.z * b) / n);
    }
    const shape = new Float32Array(out);
    mine.set(start, shape);
    return shape;
  }
  *stamp(points, m) {
    const e = m.elements;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i],
        y = points[i + 1],
        z = points[i + 2];
      this.mark(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      if (i % 6000 === 5997) yield;
    }
    yield;
  }

  // ── questions ──────────────────────────────────────────────────────────────
  /** How high the ground is under a point, or -1e9 where there is nothing to say. On the road that is the road. */
  ground(x, y, z) {
    const q = this.nearest(x, z),
      f = q.i;
    if (q.dist < 1e8) {
      const wide = q.side > 0 ? this.track.wr[f] : this.track.wl[f];
      const near = q.dist < wide + 0.4;
      // where the road stands on its side or turns over there is no ground: the cameras there hang on the road itself
      if (near && this.track.uy[f] < 0.6 && Math.abs(y - this.track.py[f]) < 9) return -1e9;
      if (near && y > q.y - 2.5 && y < q.y + 9) return q.y + this.wedge(f, q); // the hill above a tunnel does not count in the tunnel
    }
    return this.terrain ? this.terrain.heightAt(x, z) : -1e9;
  }
  /** Can a camera stand here? */
  free(p, room = 0.45) {
    if (p.y < this.ground(p.x, p.y, p.z) + 0.28) return false;
    if (this.full(p.x, p.y, p.z)) return false;
    return !(
      this.full(p.x + room, p.y, p.z) ||
      this.full(p.x - room, p.y, p.z) ||
      this.full(p.x, p.y, p.z + room) ||
      this.full(p.x, p.y, p.z - room) ||
      this.full(p.x, p.y + room, p.z)
    );
  }
  /** How far a point is above the road it is over, or NaN beside the road and where the road is on its side. */
  above(x, y, z) {
    const q = this.nearest(x, z),
      f = q.i;
    if (q.dist > 1e8 || this.track.uy[f] < 0.6) return NaN;
    const wide = q.side > 0 ? this.track.wr[f] : this.track.wl[f];
    return q.dist < wide + 0.4 ? y - q.y - this.wedge(f, q) : NaN;
  }
  /** How high a jump ramp stands on the road at sample f: a ramp is a wall to a camera on its far side. */
  wedge(f, q) {
    const { track } = this;
    return track.ramps.length ? track.ground(f * track.ds, q.side * q.dist, RAMP).h : 0;
  }
  /** Is there anything between the camera and this point? The last metre and a half belongs to the car. */
  blocked(from, to, spare = 1.5) {
    O.copy(to).sub(from);
    const far = O.length() - spare;
    if (far <= 0.6) return false;
    O.normalize();
    const step = CUBE * 0.6;
    let over = NaN; // how high the line of sight was above the road, a moment ago
    for (let g = 0.55, i = 0; g < far; g += step, i++) {
      const x = from.x + O.x * g,
        y = from.y + O.y * g,
        z = from.z + O.z * g;
      if (this.blocks.size && this.full(x, y, z)) return true;
      if (i % 4) continue;
      if (y < this.ground(x, y, z) - 0.2) return true;
      // a road in the sky, a ramp, a crest: the line goes through the road itself, from above to below or back
      const now = this.above(x, y, z);
      if (over * now < 0 && Math.abs(over - now) < 6) return true;
      over = now;
    }
    return false;
  }
}
