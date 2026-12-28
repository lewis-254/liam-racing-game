// What every effect shares: a clock, the light the scene gives to things in the air, ring buffers, and GLSL helpers.
import * as THREE from 'three';
import { G } from '../render/shared.js';

// Our own quick random source: no allocation, and it never disturbs the seeded ones that build the worlds.
let seed = 0x2f6e2b1;
export const rnd = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
export const rr = (a, b) => a + (b - a) * rnd();
export const r1 = () => rnd() * 2 - 1;

/** Colour helper: '#hex' (sRGB) -> [r,g,b] linear, cached so callers may pass strings every frame. */
const cols = new Map(),
  _c = new THREE.Color(),
  vp = new THREE.Vector4();
export const lin = c => {
  if (Array.isArray(c)) return c;
  if (c && c.isColor) {
    const k = c.getHex();
    let v = cols.get(k);
    if (!v) cols.set(k, (v = [c.r, c.g, c.b]));
    return v;
  }
  let v = cols.get(c);
  if (!v) {
    _c.set(c);
    cols.set(c, (v = [_c.r, _c.g, _c.b]));
  }
  return v;
};

/** Instances written once at a moving head, then left to the GPU. Uploads only what changed. */
export class Ring {
  constructor(cap, stride) {
    this.cap = cap;
    this.stride = stride;
    this.a = new Float32Array(cap * stride);
    this.buf = new THREE.InstancedInterleavedBuffer(this.a, stride, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    this.head = 0;
    this.top = 0;
    this.n = 0;
    this.end = -1;
    this.r = [
      { start: 0, count: 0 },
      { start: 0, count: 0 },
    ]; // n: how many slots behind the head still have to be sent
    this.buf.onUpload(() => {
      this.n = 0;
    });
  }
  attrs(geo, names) {
    for (let i = 0; i < names.length; i++) geo.setAttribute(names[i], new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4));
    return geo;
  }
  /** Offset of the next free instance. end: the time it will be dead. */
  next(end) {
    const i = this.head;
    this.head = i + 1 === this.cap ? 0 : i + 1;
    if (i >= this.top) this.top = i + 1;
    if (this.n < this.cap) this.n++;
    if (end > this.end) this.end = end;
    return i * this.stride;
  }
  /** Slot i was rewritten: include it in the next upload. */
  touch(i, end) {
    const d = (this.head - i + this.cap) % this.cap || this.cap;
    if (d > this.n) this.n = d;
    if (end > this.end) this.end = end;
  }
  flush(mesh, now) {
    if (this.n) {
      const { cap, stride, n, r } = this,
        u = this.buf.updateRanges,
        from = (this.head - n + cap) % cap;
      u.length = 0;
      if (n >= cap) {
        r[0].start = 0;
        r[0].count = cap * stride;
        u.push(r[0]);
      } else {
        r[0].start = from * stride;
        r[0].count = Math.min(n, cap - from) * stride;
        u.push(r[0]);
        if (from + n > cap) {
          r[1].start = 0;
          r[1].count = (from + n - cap) * stride;
          u.push(r[1]);
        }
      }
      this.buf.needsUpdate = true;
    }
    const live = now < this.end;
    mesh.visible = live;
    mesh.geometry.instanceCount = this.top;
    if (!live && !this.n) this.head = this.top = 0;
  }
  clear() {
    this.a.fill(0);
    this.head = this.top = this.n = 0;
    this.end = -1;
    this.buf.updateRanges.length = 0;
    this.buf.needsUpdate = true;
  }
}
/** Instances rewritten every frame, for things that ride on a car. Add during the frame, flush at its end. */
export class Batch {
  constructor(cap, stride) {
    this.cap = cap;
    this.stride = stride;
    this.a = new Float32Array(cap * stride);
    this.buf = new THREE.InstancedInterleavedBuffer(this.a, stride, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    this.n = 0;
    this.r = { start: 0, count: 0 };
  }
  attrs(geo, names) {
    return Ring.prototype.attrs.call(this, geo, names);
  }
  next() {
    return this.n < this.cap ? this.n++ * this.stride : (this.cap - 1) * this.stride;
  }
  flush(mesh) {
    const n = this.n;
    mesh.visible = n > 0;
    mesh.geometry.instanceCount = n;
    if (n) {
      this.r.start = 0;
      this.r.count = n * this.stride;
      this.buf.updateRanges.length = 0;
      this.buf.updateRanges.push(this.r);
      this.buf.needsUpdate = true;
    }
    this.n = 0;
  }
}

/** The clock and the light in the air. One per Fx. Its uniforms are shared by every effect material. */
export class Air {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.sun = null;
    this.hemi = null;
    this.lights = [];
    const v4 = n => Array.from({ length: n }, () => new THREE.Vector4()),
      v3 = n => Array.from({ length: n }, () => new THREE.Vector3());
    this.U = {
      uT: { value: 0 },
      uKey: { value: new THREE.Color() },
      uAmbU: { value: new THREE.Color() },
      uAmbD: { value: new THREE.Color() }, // sunlight, light from above, light from below: all as radiance off a white surface
      uLP: { value: v4(4) },
      uLC: { value: v3(4) }, // the four strongest effect lights: xyz + falloff, colour
      uHP: { value: new THREE.Vector4() },
      uHD: { value: new THREE.Vector3(0, 0, -1) }, // the player's headlights, so dust ahead shows the beams at night
      uCamVel: { value: new THREE.Vector3() },
      uPx: { value: 0.001 },
      uHero: { value: new THREE.Vector4() },
      uHeroF: { value: new THREE.Vector4() },
      uHeroR: { value: new THREE.Vector4() },
    }; // per view, see bind(). uHero: the car this camera is following, w = 0 if none. F, R: its nose and its right, with half its length and width
    this.w = new Float32Array(4);
    this.cams = [];
    this.stale = 0;
  }
  find() {
    this.sun = this.hemi = null;
    this.amb = null;
    this.scene.traverse(o => {
      if (!o.isLight) return;
      if ((o.isDirectionalLight || o.isSunLight) && (!this.sun || o.intensity > this.sun.intensity)) this.sun = o;
      else if (o.isHemisphereLight) this.hemi = o;
      else if (o.isAmbientLight) this.amb = o;
    });
  }
  /** Lights are gathered while the cars update. The first request of a new frame forgets the last frame's. */
  _fresh() {
    this.used = false;
    this.w.fill(0);
    for (let i = 0; i < 4; i++) this.U.uLC.value[i].set(0, 0, 0);
  }
  update(dt, cameras) {
    if (this.used) this._fresh();
    this.used = true; // nobody asked since last time: dark
    if (!this.head) this.U.uHP.value.w = 0;
    this.head = false;
    this.U.uT.value = this.time;
    this.time += dt; // drawn at the moment the cars stamped, so nothing runs a frame ahead of them
    if (!this.sun || --this.stale < 0) {
      this.find();
      this.stale = 240;
    }
    const K = this.U.uKey.value,
      U = this.U.uAmbU.value,
      D = this.U.uAmbD.value,
      env = this.scene.environment ? this.scene.environmentIntensity : 0.15,
      f = G.uFlash.value,
      z = G.uSkyZenith.value,
      m = G.uSkyMid.value,
      h = G.uSkyHorizon.value,
      g = G.uSkyGround.value;
    if (this.sun) K.copy(this.sun.color).multiplyScalar(this.sun.intensity / Math.PI);
    else K.copy(G.uSunCol.value);
    U.setRGB((z.r * 0.4 + m.r * 0.4 + h.r * 0.25) * env, (z.g * 0.4 + m.g * 0.4 + h.g * 0.25) * env, (z.b * 0.4 + m.b * 0.4 + h.b * 0.25) * env);
    D.setRGB(g.r * 0.55 * env, g.g * 0.55 * env, g.b * 0.55 * env);
    if (this.hemi) {
      const a = this.hemi.color,
        b = this.hemi.groundColor,
        i = this.hemi.intensity / Math.PI;
      U.r += a.r * i;
      U.g += a.g * i;
      U.b += a.b * i;
      D.r += b.r * i;
      D.g += b.g * i;
      D.b += b.b * i;
    }
    if (this.amb) {
      const a = this.amb.color,
        i = this.amb.intensity / Math.PI;
      U.r += a.r * i;
      U.g += a.g * i;
      U.b += a.b * i;
      D.r += a.r * i;
      D.g += a.g * i;
      D.b += a.b * i;
    }
    if (f > 0) {
      U.r += 0.9 * f;
      U.g += 1 * f;
      U.b += 1.5 * f;
      D.r += 0.35 * f;
      D.g += 0.4 * f;
      D.b += 0.6 * f;
    }
    if (cameras)
      for (let i = 0; i < cameras.length; i++) {
        const c = cameras[i];
        let e = this.cams[i];
        if (!e)
          this.cams[i] = e = {
            cam: null,
            p: new THREE.Vector3(),
            v: new THREE.Vector3(),
            f: new THREE.Vector3(),
            h: new THREE.Vector4(),
            hf: new THREE.Vector4(),
            hr: new THREE.Vector4(),
          };
        const q = c.matrixWorld.elements,
          x = c.parent ? q[12] : c.position.x,
          y = c.parent ? q[13] : c.position.y,
          zz = c.parent ? q[14] : c.position.z;
        if (e.cam !== c) {
          e.cam = c;
          e.p.set(x, y, zz);
          e.v.set(0, 0, 0);
        } else if (dt > 0) {
          const k = 1 - Math.exp(-14 * dt),
            vx = (x - e.p.x) / dt,
            vy = (y - e.p.y) / dt,
            vz = (zz - e.p.z) / dt;
          if (vx * vx + vy * vy + vz * vz < 40000) {
            e.v.x += (vx - e.v.x) * k;
            e.v.y += (vy - e.v.y) * k;
            e.v.z += (vz - e.v.z) * k;
          }
          e.p.set(x, y, zz);
        }
        e.f.set(-q[8], -q[9], -q[10]);
      }
    this.n = cameras ? cameras.length : 0;
  }
  /** Called from every effect's onBeforeRender: gives the shared uniforms this view's camera speed. Returns false for mirrors and cube faces. */
  bind = (r, s, cam) => {
    let e = null;
    for (let i = 0; i < this.n; i++) if (this.cams[i].cam === cam) e = this.cams[i];
    const v = this.U.uCamVel.value,
      H = this.U.uHero.value;
    if (e) {
      v.copy(e.v);
      H.copy(e.h);
      this.U.uHeroF.value.copy(e.hf);
      this.U.uHeroR.value.copy(e.hr);
    } else {
      v.set(0, 0, 0);
      H.w = 0;
    }
    r.getCurrentViewport(vp);
    this.U.uPx.value = cam.isPerspectiveCamera ? 2 / (Math.abs(cam.projectionMatrix.elements[5]) * Math.max(240, vp.w)) : 0.001;
    return !!e;
  };
  /** Which car does each camera follow? Whatever hangs in the air between the two is thinned out, so the player never loses sight of the car. */
  follow(cars) {
    for (let i = 0; i < this.n; i++) {
      const e = this.cams[i],
        p = e.p;
      let b = 200;
      e.h.w = 0;
      for (const c of cars) {
        if (!c.sim.isPlayer) continue;
        const q = c.sim.pos,
          d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
        if (d < b) {
          b = d;
          e.h.set(q.x + c.sim.up.x * 0.6, q.y + c.sim.up.y * 0.6, q.z + c.sim.up.z * 0.6, 1);
          const m = c.model.root.matrixWorld.elements,
            D = c.model.dims;
          e.hf.set(-m[8], -m[9], -m[10], D.length / 2);
          e.hr.set(m[0], m[1], m[2], D.width / 2);
        }
      }
    }
  }
  /** Squared distance to the nearest camera. */
  near(x, y, z) {
    let b = 1e12;
    for (let i = 0; i < this.n; i++) {
      const p = this.cams[i].p,
        a = x - p.x,
        c = y - p.y,
        d = z - p.z,
        q = a * a + c * c + d * d;
      if (q < b) b = q;
    }
    return this.n ? b : 0;
  }
  /** Let a glow light the smoke around it. r: distance where it has dropped to half. */
  light(x, y, z, r, cr, cg, cb) {
    if (this.used) this._fresh();
    const q = ((cr + cg + cb) * r * r) / (60 + this.near(x, y, z));
    let m = 0;
    const w = this.w;
    for (let i = 1; i < 4; i++) if (w[i] < w[m]) m = i;
    if (q <= w[m]) return;
    w[m] = q;
    this.U.uLP.value[m].set(x, y, z, 1 / (r * r));
    this.U.uLC.value[m].set(cr, cg, cb);
  }
}

/** Vertex-side helpers. Haze is computed per vertex: sprites are small and many. */
export const VS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float uT,uPx,uTime;uniform vec4 uHero,uHeroF,uHeroR;uniform vec3 uKey,uAmbU,uAmbD,uCamVel;uniform vec4 uLP[4];uniform vec3 uLC[4];uniform vec4 uHP;uniform vec3 uHD;uniform vec4 uWind;
#ifndef USE_FOG
uniform vec3 uSunDir;
#endif
float sqr(float x){return x*x;}
float pwr(float x,float e){return pow(max(x,0.),e);}                                      // pow of a negative is NaN on some machines, and one NaN pixel blooms into a black square
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
vec4 airFog(vec3 wp){
 #ifdef USE_FOG
  vec3 r=wp-cameraPosition;return vec4(fogColorFor(r),fogAmount(r));
 #else
  return vec4(0.);
 #endif
}
vec3 airLocal(vec3 p){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec3 d=uLP[i].xyz-p;s+=uLC[i]/(1.+dot(d,d)*uLP[i].w*3.);}
 if(uHP.w>0.){vec3 h=p-uHP.xyz;float L=length(h)+.01;s+=vec3(1.,.93,.8)*uHP.w*smoothstep(.88,.99,dot(h/L,uHD))*smoothstep(.5,4.,L)/(1.+L*L*.0035);}return s;}
#define CULL {gl_Position=vec4(0.,0.,2.,1.);return;}
`;
export const FS = /* glsl */ `
#include <common>
uniform float uT;uniform vec3 uKey,uAmbU,uAmbD;
float sqr(float x){return x*x;}
float pwr(float x,float e){return pow(max(x,0.),e);}
`;
export const NOISE_TEX = /* glsl */ `uniform sampler2D uNz;`;

/** A premultiplied-alpha material: write vec4(colour*alpha, alpha) to cover, vec4(colour, 0.) to add light. One blend state serves both. */
export function fxMaterial(air, o) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    fog: true,
    ...o,
    uniforms: {
      fogColor: { value: new THREE.Color() },
      fogDensity: { value: 0 },
      fogNear: { value: 0 },
      fogFar: { value: 0 },
      ...(o.lights ? THREE.UniformsUtils.clone(THREE.UniformsLib.lights) : {}),
      ...air.U,
      ...(o.uniforms || {}),
    },
  });
  return m;
}
/** see: which of the Stage's cameras draw it (render/env.js). 0 all, 1 not the wet-road mirror, 2 not the paint's cube map, 3 only the player's view. */
export function fxMesh(air, geo, mat, order, name, see = 2) {
  const m = new THREE.Mesh(geo, mat);
  m.layers.set(see);
  m.frustumCulled = false;
  m.renderOrder = order;
  m.name = name;
  m.matrixAutoUpdate = false;
  m.visible = false;
  m.castShadow = false;
  m.onBeforeRender = air.bind;
  return m;
}
export const quadGeo = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
/** Strip along +y from 0 to 1, x from -1 to 1. */
export const stripGeo = (nx, ny) => {
  const g = new THREE.InstancedBufferGeometry(),
    p = [],
    ix = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push((i / nx) * 2 - 1, j / ny, 0);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i,
        b = a + 1,
        c = a + nx + 1,
        d = c + 1;
      ix.push(a, b, d, a, d, c);
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  return g;
};
