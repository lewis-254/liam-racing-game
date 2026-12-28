// Creature rigs: a skeleton, its movements baked into one small texture, and the vertex shader that plays them.
// Poses are written in plain JS (with real inverse kinematics, see fauna_gait.js) once at load. After that a whole herd moves on the GPU:
// each vertex knows its bones, each animal only carries "which frame am I on", and the shader blends two clips so animals can change their mind.
import * as THREE from 'three';
import { G, patch, GLSL_NOISE } from '../../render/shared.js';

const HALF = THREE.DataUtils.toHalfFloat;
export const qmul = (o, i, a, j, b, k) => {
  const ax = a[j],
    ay = a[j + 1],
    az = a[j + 2],
    aw = a[j + 3],
    bx = b[k],
    by = b[k + 1],
    bz = b[k + 2],
    bw = b[k + 3];
  o[i] = ax * bw + aw * bx + ay * bz - az * by;
  o[i + 1] = ay * bw + aw * by + az * bx - ax * bz;
  o[i + 2] = az * bw + aw * bz + ax * by - ay * bx;
  o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
};
export const qrot = (o, i, q, j, x, y, z) => {
  const a = q[j],
    b = q[j + 1],
    c = q[j + 2],
    w = q[j + 3],
    tx = 2 * (b * z - c * y),
    ty = 2 * (c * x - a * z),
    tz = 2 * (a * y - b * x);
  o[i] = x + w * tx + b * tz - c * ty;
  o[i + 1] = y + w * ty + c * tx - a * tz;
  o[i + 2] = z + w * tz + a * ty - b * tx;
};
/** yaw (+ left), then pitch (+ nose up), then roll (+ leans left), written to o[i..i+3] */
export const qeuler = (o, i, pitch, yaw, roll) => {
  const a = Math.sin(pitch / 2),
    b = Math.cos(pitch / 2),
    c = Math.sin(yaw / 2),
    d = Math.cos(yaw / 2),
    e = Math.sin(roll / 2),
    f = Math.cos(roll / 2);
  o[i] = a * d * f + b * c * e;
  o[i + 1] = b * c * f - a * d * e;
  o[i + 2] = b * d * e - a * c * f;
  o[i + 3] = b * d * f + a * c * e;
};

/** One moment of a skeleton. Clips write into it with rot / off / size, then fk() resolves the chain; limb solvers overwrite world values afterwards. */
export class Pose {
  constructor(rig) {
    const n = rig.n;
    this.rig = rig;
    this.L = new Float64Array(n * 4);
    this.O = new Float64Array(n * 3);
    this.S = new Float64Array(n);
    this.Q = new Float64Array(n * 4);
    this.P = new Float64Array(n * 3);
    this.reset();
  }
  reset() {
    this.O.fill(0);
    this.S.fill(1);
    for (let i = 0; i < this.L.length; i += 4) {
      this.L[i] = this.L[i + 1] = this.L[i + 2] = 0;
      this.L[i + 3] = 1;
    }
    return this;
  }
  rot(name, pitch = 0, yaw = 0, roll = 0) {
    const i = this.rig.id(name);
    if (i >= 0) qeuler(this.L, i * 4, pitch, yaw, roll);
    return this;
  }
  off(name, x = 0, y = 0, z = 0) {
    const i = this.rig.id(name) * 3;
    if (i >= 0) {
      this.O[i] = x;
      this.O[i + 1] = y;
      this.O[i + 2] = z;
    }
    return this;
  }
  size(name, s) {
    const i = this.rig.id(name);
    if (i >= 0) this.S[i] = s;
    return this;
  }
  /** Resolve bones from index `from` on: world rotation Q and world pivot P. */
  fk(from = 0, to = this.rig.n) {
    const R = this.rig,
      r = R.rest,
      t = Pose.t;
    for (let i = from; i < to; i++) {
      const p = R.parent[i],
        a = i * 4,
        b = i * 3;
      if (p < 0) {
        for (let k = 0; k < 4; k++) this.Q[a + k] = this.L[a + k];
        for (let k = 0; k < 3; k++) this.P[b + k] = r[b + k] + this.O[b + k];
        continue;
      }
      qmul(this.Q, a, this.Q, p * 4, this.L, a);
      qrot(t, 0, this.Q, p * 4, r[b] - r[p * 3] + this.O[b], r[b + 1] - r[p * 3 + 1] + this.O[b + 1], r[b + 2] - r[p * 3 + 2] + this.O[b + 2]);
      for (let k = 0; k < 3; k++) this.P[b + k] = this.P[p * 3 + k] + t[k];
    }
    return this;
  }
  /** World position of a point given in the rest pose and carried by a bone. */
  point(name, x, y, z, out = [0, 0, 0]) {
    const i = typeof name === 'number' ? name : this.rig.id(name),
      r = this.rig.rest,
      b = i * 3;
    qrot(out, 0, this.Q, i * 4, x - r[b], y - r[b + 1], z - r[b + 2]);
    for (let k = 0; k < 3; k++) out[k] = out[k] * this.S[i] + this.P[b + k];
    return out;
  }
}
Pose.t = new Float64Array(3);

/** bones: [[name, parentName | null, x, y, z], ...] parents first, positions in the modelling pose (metres, nose toward -Z). */
export class Rig {
  constructor(bones) {
    this.n = bones.length;
    this.names = bones.map(b => b[0]);
    this.ix = new Map(this.names.map((n, i) => [n, i]));
    this.parent = bones.map(b => (b[1] ? this.ix.get(b[1]) : -1));
    this.rest = new Float64Array(bones.flatMap(b => b.slice(2, 5)));
    this.clips = {};
    this.frames = 0;
    this.list = [];
  }
  id(name) {
    return typeof name === 'number' ? name : (this.ix.get(name) ?? -1);
  }
  at(name) {
    const i = this.id(name) * 3;
    return [this.rest[i], this.rest[i + 1], this.rest[i + 2]];
  }
  /** fn(phase 0..1, pose) writes one frame. stride: metres of ground covered in one cycle (0 = stays put). seconds: natural length. loop false = plays once. */
  clip(name, { frames = 32, seconds = 1, stride = 0, loop = true, ...extra }, fn) {
    const c = { name, frames, seconds, stride, loop, start: this.frames, fn, ...extra };
    this.clips[name] = c;
    this.list.push(c);
    this.frames += frames + 1;
    return this;
  }
  bake() {
    const n = this.n,
      W = (this.W = this.frames),
      H = (this.H = n <= 16 ? 32 : n <= 32 ? 64 : 128),
      D = (this.data = new Float32Array(W * H * 4)),
      pose = new Pose(this);
    const prev = new Float64Array(n * 4);
    for (const c of this.list)
      for (let k = 0; k <= c.frames; k++) {
        const p = c.loop ? (k % c.frames) / c.frames : k / c.frames;
        pose.reset();
        c.fn(p, pose, c);
        const x = c.start + k;
        for (let i = 0; i < n; i++) {
          let s = 1;
          if (k) {
            let d = 0;
            for (let j = 0; j < 4; j++) d += prev[i * 4 + j] * pose.Q[i * 4 + j];
            if (d < 0) s = -1;
          } else if (pose.Q[i * 4 + 3] < 0) s = -1;
          const a = (i * 2 * W + x) * 4,
            b = ((i * 2 + 1) * W + x) * 4;
          for (let j = 0; j < 4; j++) D[a + j] = prev[i * 4 + j] = pose.Q[i * 4 + j] * s;
          for (let j = 0; j < 3; j++) D[b + j] = pose.P[i * 3 + j] - this.rest[i * 3 + j];
          D[b + 3] = pose.S[i];
        }
      }
    return this;
  }
  get texture() {
    if (this._tex) return this._tex;
    const h = new Uint16Array(this.data.length);
    for (let i = 0; i < h.length; i++) h[i] = HALF(this.data[i]);
    const t = (this._tex = new THREE.DataTexture(h, this.W, this.H, THREE.RGBAFormat, THREE.HalfFloatType));
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }
  /** Texture column for a clip at phase p (wraps for loops, clamps for one-shots). */
  frame(clip, p) {
    const c = typeof clip === 'string' ? this.clips[clip] : clip;
    p = c.loop ? p - Math.floor(p) : p < 0 ? 0 : p > 1 ? 1 : p;
    return c.start + p * c.frames + 0.5;
  }
  /** CPU twin of the shader: world rotation and pivot of a bone at a texture column. */
  sample(bone, col, q, p) {
    const W = this.W,
      D = this.data,
      x = col - 0.5,
      a = Math.floor(x),
      f = x - a,
      b = Math.min(a + 1, W - 1),
      r = bone * 2 * W;
    let l = 0;
    for (let k = 0; k < 4; k++) {
      q[k] = D[(r + a) * 4 + k] * (1 - f) + D[(r + b) * 4 + k] * f;
      l += q[k] * q[k];
    }
    l = 1 / Math.sqrt(l);
    for (let k = 0; k < 4; k++) q[k] *= l;
    for (let k = 0; k < 4; k++) p[k] = D[(r + W + a) * 4 + k] * (1 - f) + D[(r + W + b) * 4 + k] * f + (k < 3 ? this.rest[bone * 3 + k] : 0);
  }
  uniforms() {
    const r = [];
    for (let i = 0; i < this.n; i++) r.push(new THREE.Vector3(this.rest[i * 3], this.rest[i * 3 + 1], this.rest[i * 3 + 2]));
    return { uClip: { value: this.texture }, uRest: { value: r }, uClipInv: { value: new THREE.Vector2(1 / this.W, 1 / this.H) } };
  }
}

/** Vertex attributes: aBone = three bone indices + optional-part number, aWgt = weights of the 2nd and 3rd bone, gloss, thinness.
 *  Per animal: aAnim = frame of clip A, frame of clip B, blend, hidden-part mask + tint seed. */
export const GLSL_RIG = n => /* glsl */ `
attribute vec4 aBone,aWgt;uniform sampler2D uClip;uniform vec3 uRest[${n}];uniform vec2 uClipInv;
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void rigBone(float b,vec4 an,float w,vec3 p,vec3 n,inout vec3 P,inout vec3 N){float v=(b*2.+.5)*uClipInv.y;float u=an.x*uClipInv.x;
 vec4 q=textureLod(uClip,vec2(u,v),0.),t=textureLod(uClip,vec2(u,v+uClipInv.y),0.);
 if(an.z>0.){float u2=an.y*uClipInv.x;vec4 q2=textureLod(uClip,vec2(u2,v),0.),t2=textureLod(uClip,vec2(u2,v+uClipInv.y),0.);if(dot(q,q2)<0.)q2=-q2;q=mix(q,q2,an.z);t=mix(t,t2,an.z);}
 q=normalize(q);vec3 r=uRest[int(b+.5)];P+=w*(qrot(q,p-r)*t.w+r+t.xyz);N+=w*qrot(q,n);}
void rigPose(vec4 an,inout vec3 p,inout vec3 n){vec3 P=vec3(0.),N=vec3(0.);
 if(aBone.w>.5&&mod(floor((floor(an.w)+.25)/(aBone.w<1.5?1.:aBone.w<2.5?2.:aBone.w<3.5?4.:8.)),2.)>.5)p=uRest[int(aBone.x+.5)];
 float w0=1.-aWgt.x-aWgt.y;rigBone(aBone.x,an,w0,p,n,P,N);if(aWgt.x>.004)rigBone(aBone.y,an,aWgt.x,p,n,P,N);if(aWgt.y>.004)rigBone(aBone.z,an,aWgt.y,p,n,P,N);p=P;n=normalize(N);}
`;
