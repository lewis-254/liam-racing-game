// Drawing many animals of one kind: three levels of detail, one draw call each, repacked every frame from whoever is in view.
import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { damp } from '../../core/math.js';
import { G } from '../../render/shared.js';

const _f = new THREE.Frustum(),
  _m = new THREE.Matrix4(),
  _s = new THREE.Sphere(),
  _c = new THREE.Color();
/** Camera positions and frusta for this frame, shared by everything that culls. */
export class Views {
  constructor() {
    this.n = 0;
    this.pos = [];
    this.fr = [];
    this.cot = [];
  }
  set(cams) {
    const list = Array.isArray(cams) ? cams : cams ? [cams] : [];
    this.n = list.length;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!this.pos[i]) {
        this.pos[i] = new THREE.Vector3();
        this.fr[i] = new THREE.Frustum();
      }
      this.pos[i].setFromMatrixPosition(c.matrixWorld);
      _m.copy(c.matrixWorld).invert().premultiply(c.projectionMatrix);
      this.fr[i].setFromProjectionMatrix(_m);
    }
    return this;
  }
  /** distance to the nearest camera that can see the sphere, or -1. near: metres within which being out of view does not matter (shadows, mirrors) */
  see(x, y, z, r, near = 0) {
    let best = -1;
    _s.center.set(x, y, z);
    _s.radius = r;
    for (let i = 0; i < this.n; i++) {
      const d = this.pos[i].distanceTo(_s.center);
      if (d > near && !this.fr[i].intersectsSphere(_s)) continue;
      if (best < 0 || d < best) best = d;
    }
    return best;
  }
}

/** geometry that shares its vertex buffers with the original but owns its per-animal attributes */
export function instanced(base, attrs) {
  const g = new THREE.BufferGeometry();
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  g.setIndex(base.index);
  g.boundingSphere = base.boundingSphere;
  g.boundingBox = base.boundingBox;
  for (const k in attrs) g.setAttribute(k, attrs[k]);
  return g;
}

export class Crowd {
  /** asset: { lods: [geometry x3], material, height, reach: [near, mid, far] in heights } */
  constructor(asset, max, { cast = true, name = 'fauna' } = {}) {
    this.asset = asset;
    this.max = max;
    this.group = new THREE.Group();
    this.group.name = name;
    this.group.matrixAutoUpdate = false;
    const H = asset.height;
    this.size = asset.size || H;
    const k = quality.tier === 'low' ? 0.5 : quality.tier === 'medium' ? 0.65 : quality.tier === 'ultra' ? 1.35 : 0.85;
    this.to = (asset.reach || [15, 62, 1200]).map((v, i) => v * H * (i < 2 ? k : 1));
    this.to[2] = Math.max(this.to[2], quality.viewDist);
    this.mesh = asset.lods.map((g, i) => {
      const an = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      an.setUsage(THREE.DynamicDrawUsage);
      const m = new THREE.InstancedMesh(instanced(g, { aAnim: an }), asset.material, max);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.customDepthMaterial = asset.material.userData.depth;
      m.castShadow = cast && i < 2;
      m.receiveShadow = i < 2;
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      m.anim = an;
      this.group.add(m);
      return m;
    });
    this.n = [0, 0, 0];
  }
  begin(views) {
    this.views = views;
    this.n[0] = this.n[1] = this.n[2] = 0;
  }
  /** yaw: heading (0 faces -Z, + turns left). pitch: nose up. a, b: clip frames, mix: blend. flags: hidden-part mask. */
  add(x, y, z, yaw, pitch, s, a, b, mix, flags, r = 1, g = 1, bl = 1, roll = 0) {
    const d = this.views.see(x, y + this.size * s * 0.5, z, this.size * s, 45);
    if (d < 0) return -1;
    let L = d < this.to[0] * s ? 0 : d < this.to[1] * s ? 1 : 2;
    if (d > this.to[2]) return -1;
    if (!this.mesh[L]) L = this.mesh.length - 1;
    const m = this.mesh[L],
      i = this.n[L];
    if (i >= this.max) return -1;
    this.n[L] = i + 1;
    const e = m.instanceMatrix.array,
      o = i * 16,
      cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cx = Math.cos(pitch),
      sx = Math.sin(pitch),
      cz = Math.cos(roll),
      sz = Math.sin(roll); // Ry * Rx * Rz
    e[o] = (cy * cz + sy * sx * sz) * s;
    e[o + 1] = cx * sz * s;
    e[o + 2] = (-sy * cz + cy * sx * sz) * s;
    e[o + 3] = 0;
    e[o + 4] = (-cy * sz + sy * sx * cz) * s;
    e[o + 5] = cx * cz * s;
    e[o + 6] = (sy * sz + cy * sx * cz) * s;
    e[o + 7] = 0;
    e[o + 8] = sy * cx * s;
    e[o + 9] = -sx * s;
    e[o + 10] = cy * cx * s;
    e[o + 11] = 0;
    e[o + 12] = x;
    e[o + 13] = y;
    e[o + 14] = z;
    e[o + 15] = 1;
    const A = m.anim.array;
    A[i * 4] = a;
    A[i * 4 + 1] = b;
    A[i * 4 + 2] = mix;
    A[i * 4 + 3] = flags;
    const c = m.instanceColor.array;
    c[i * 3] = r;
    c[i * 3 + 1] = g;
    c[i * 3 + 2] = bl;
    return L;
  }
  end() {
    for (let L = 0; L < this.mesh.length; L++) {
      const m = this.mesh[L],
        n = this.n[L];
      m.count = n;
      m.visible = n > 0;
      if (!n) continue;
      for (const [a, k] of [
        [m.instanceMatrix, 16],
        [m.anim, 4],
        [m.instanceColor, 3],
      ]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * k);
        a.needsUpdate = true;
      }
    }
  }
  dispose() {
    for (const m of this.mesh) {
      m.geometry.dispose();
      m.dispose();
    }
  } // the geometry is ours, only its vertices are borrowed: they are sent again when another herd needs them
}

// the car: where it is and how fast, measured once per frame for everybody
const car = { p: new THREE.Vector3(), v: 0, vx: 0, vz: 0, t: -1, on: false };
export function watchCar(t, dt) {
  if (car.t === t) return car;
  const q = G.uPlayer.value;
  const dx = q.x - car.p.x,
    dz = q.z - car.p.z,
    m = Math.hypot(dx, dz);
  car.on = q.x !== 0 || q.z !== 0;
  if (dt > 0 && m < 30 && car.t >= 0) {
    car.vx = damp(car.vx, dx / dt, 8, dt);
    car.vz = damp(car.vz, dz / dt, 8, dt);
    car.v = Math.hypot(car.vx, car.vz);
  } else car.v = 0;
  car.p.copy(q);
  car.t = t;
  return car;
}
watchCar.car = car;
