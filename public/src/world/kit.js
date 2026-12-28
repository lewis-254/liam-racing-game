// The prop workshop: build things out of simple forms with painted vertices, then plant thousands of them for one draw call each.
import * as THREE from 'three';
import { patch, GLSL_NOISE } from '../render/shared.js';
import { quality } from '../core/quality.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _n3 = new THREE.Matrix3(),
  _v = new THREE.Vector3(),
  _c = new THREE.Color();
const mat = (o = {}) =>
  _m
    .compose(
      _p.set(o.x || 0, o.y || 0, o.z || 0),
      _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')),
      Array.isArray(o.s) ? _s.set(...o.s) : _s.setScalar(o.s ?? 1),
    )
    .clone();

/** Merges painted primitives into one BufferGeometry with attributes position, normal, color, aFx(glow, sway, gloss, tint). */
export class Kit {
  constructor() {
    this.P = [];
    this.N = [];
    this.C = [];
    this.F = [];
    this.stack = [new THREE.Matrix4()];
    this.st = { color: new THREE.Color('#888'), glow: 0, sway: 0, gloss: 0, tint: 0, flat: false, jitter: 0 };
    this.count = 0;
  }
  /** Paint state. glow: emissive amount (lit windows, lava). sway: 0..1 wind movement. gloss: 0 matt..1 polished. tint: 0..1 how much the per-instance colour applies. jitter: random lightness per primitive. */
  paint(color, o = {}) {
    this.st.color = new THREE.Color(color);
    Object.assign(this.st, { glow: 0, sway: 0, gloss: 0, tint: 0, jitter: 0 }, o);
    return this;
  }
  set(o) {
    if (o.color) o = { ...o, color: new THREE.Color(o.color) };
    Object.assign(this.st, o);
    return this;
  }
  flat(on = true) {
    this.st.flat = on;
    return this;
  }
  /** Everything built inside fn is placed by the transform {x,y,z,rx,ry,rz,s}. Nestable. */
  group(t, fn) {
    this.stack.push(this.stack.at(-1).clone().multiply(mat(t)));
    fn(this);
    this.stack.pop();
    return this;
  }
  /** Add any BufferGeometry. o: transform plus optional color fn  o.shade(x,y,z,color) in local space for gradients. */
  geo(g, o = {}) {
    if (o.x || o.y || o.z || o.rx || o.ry || o.rz || o.s !== undefined) g.applyMatrix4(mat(o));
    if (o.warp) {
      const a = g.attributes.position;
      for (let i = 0; i < a.count; i++) {
        _v.fromBufferAttribute(a, i);
        o.warp(_v);
        a.setXYZ(i, _v.x, _v.y, _v.z);
      }
      g.computeVertexNormals();
    }
    if (this.st.flat && !o.smooth) {
      if (g.index) g = g.toNonIndexed();
      g.computeVertexNormals();
    } else if (g.index) g = g.toNonIndexed();
    const M = this.stack.at(-1),
      flip = M.determinant() < 0;
    _n3.getNormalMatrix(M);
    const a = g.attributes.position,
      b = g.attributes.normal,
      st = this.st,
      j = st.jitter ? 1 + Math.sin(++this.count * 91.7) * 0.5 * st.jitter * 2 : 1;
    const sway = typeof st.sway === 'function' ? st.sway : null;
    for (let i = 0; i < a.count; i++) {
      const k = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i;
      _v.fromBufferAttribute(a, k);
      _c.copy(st.color).multiplyScalar(j);
      const lx = _v.x,
        ly = _v.y,
        lz = _v.z;
      if (o.shade) {
        const r = o.shade(lx, ly, lz, _c);
        if (r) _c.copy(r);
      }
      _v.applyMatrix4(M);
      this.P.push(_v.x, _v.y, _v.z);
      const sw = sway ? sway(_v.x, _v.y, _v.z) : st.sway;
      _v.fromBufferAttribute(b, k).applyMatrix3(_n3).normalize();
      if (_v.lengthSq() < 0.5) _v.set(0, 1, 0);
      /* a zero normal would become a NaN pixel, and bloom would spread it over the screen */ this.N.push(_v.x, _v.y, _v.z);
      this.C.push(_c.r, _c.g, _c.b);
      this.F.push(st.glow, sw, st.gloss, st.tint);
    }
    g.dispose();
    return this;
  }
  box(w, h, d, o = {}) {
    let g;
    if (o.bevel) {
      g = bevelBox(w, h, d, o.bevel);
    } else g = new THREE.BoxGeometry(w, h, d);
    if (o.taper !== undefined) {
      const a = g.attributes.position,
        t = Array.isArray(o.taper) ? o.taper : [o.taper, o.taper];
      for (let i = 0; i < a.count; i++) {
        const u = a.getY(i) / h + 0.5;
        a.setX(i, a.getX(i) * (1 + (t[0] - 1) * u));
        a.setZ(i, a.getZ(i) * (1 + (t[1] - 1) * u));
      }
      g.computeVertexNormals();
    }
    if (o.base !== false) g.translate(0, h / 2, 0);
    return this.geo(g, o);
  } // sits on y=0 unless base:false
  cyl(rt, rb, h, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, o.seg || 10, o.rows || 1, !!o.open);
    if (o.base !== false) g.translate(0, h / 2, 0);
    return this.geo(g, o);
  }
  cone(r, h, o = {}) {
    return this.cyl(0, r, h, o);
  }
  ball(r, o = {}) {
    const g =
      o.ico !== undefined
        ? new THREE.IcosahedronGeometry(r, o.ico)
        : new THREE.SphereGeometry(r, o.seg || 12, o.rows || Math.max(6, ((o.seg || 12) * 0.6) | 0));
    if (o.ico !== undefined && !this.st.flat) {
      const a = g.attributes.position,
        n = g.attributes.normal;
      for (let i = 0; i < a.count; i++) {
        _v.fromBufferAttribute(a, i).normalize();
        n.setXYZ(i, _v.x, _v.y, _v.z);
      }
    }
    return this.geo(g, o);
  }
  lathe(pts, o = {}) {
    return this.geo(
      new THREE.LatheGeometry(
        pts.map(p => new THREE.Vector2(p[0], p[1])),
        o.seg || 16,
      ),
      o,
    );
  }
  torus(r, t, o = {}) {
    return this.geo(new THREE.TorusGeometry(r, t, o.sides || 6, o.seg || 18, o.arc || Math.PI * 2), o);
  }
  /** Tapered limb through points. radius: number, [r0,r1] or t=>r. Great for trunks, necks, legs, horns, pipes. */
  tube(pts, radius, o = {}) {
    const P = pts.map(p => (p.isVector3 ? p.clone() : new THREE.Vector3(...p))),
      curve = P.length > 2 && !o.straight ? new THREE.CatmullRomCurve3(P, false, 'centripetal') : null,
      n = o.seg || Math.max(1, (P.length - 1) * 3),
      rad = o.sides || 7;
    const r = typeof radius === 'function' ? radius : Array.isArray(radius) ? t => radius[0] + (radius[1] - radius[0]) * t : () => radius;
    const pos = [],
      ix = [],
      T = new THREE.Vector3(),
      N = new THREE.Vector3(),
      B = new THREE.Vector3(),
      prev = new THREE.Vector3();
    const at = t => {
      if (curve) return curve.getPoint(t);
      const f = t * (P.length - 1),
        i = Math.min(P.length - 2, Math.floor(f));
      return P[i].clone().lerp(P[i + 1], f - i);
    };
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        c = at(t);
      T.copy(at(Math.min(1, t + 0.01)))
        .sub(at(Math.max(0, t - 0.01)))
        .normalize();
      if (!i) {
        N.set(0, 0, 1);
        if (Math.abs(T.z) > 0.9) N.set(1, 0, 0);
      } else N.copy(prev);
      N.addScaledVector(T, -N.dot(T)).normalize();
      prev.copy(N);
      B.crossVectors(T, N);
      const R = r(t),
        fl = o.squash || 1;
      for (let k = 0; k < rad; k++) {
        const a = (k / rad) * Math.PI * 2;
        _v.copy(c)
          .addScaledVector(N, Math.cos(a) * R)
          .addScaledVector(B, Math.sin(a) * R * fl);
        pos.push(_v.x, _v.y, _v.z);
      }
    }
    for (let i = 0; i < n; i++)
      for (let k = 0; k < rad; k++) {
        const a = i * rad + k,
          b = i * rad + ((k + 1) % rad),
          c = a + rad,
          d = b + rad;
        ix.push(a, b, c, b, d, c);
      }
    if (o.cap !== false) {
      for (const [e, f] of [
        [0, 1],
        [n, -1],
      ]) {
        const c = at(e / n),
          ci = pos.length / 3;
        pos.push(c.x, c.y, c.z);
        for (let k = 0; k < rad; k++) {
          const a = e * rad + k,
            b = e * rad + ((k + 1) % rad);
          f > 0 ? ix.push(ci, b, a) : ix.push(ci, a, b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return this.geo(g, o);
  }
  /** Four corners, anticlockwise seen from the front. two: also draw the back. */
  quad(a, b, c, d, o = {}) {
    const g = new THREE.BufferGeometry(),
      f = [a, b, c, a, c, d],
      r = [a, c, b, a, d, c];
    g.setAttribute('position', new THREE.Float32BufferAttribute((o.two ? f.concat(r) : f).flat(), 3));
    g.computeVertexNormals();
    return this.geo(g, o);
  }
  /** Flat outline [[x,y],...] given thickness. bevel in metres. */
  slab(outline, depth, o = {}) {
    const sh = new THREE.Shape(outline.map(p => new THREE.Vector2(p[0], p[1])));
    for (const h of o.holes || []) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
    return this.geo(
      new THREE.ExtrudeGeometry(sh, {
        depth,
        steps: 1,
        curveSegments: o.seg || 6,
        bevelEnabled: !!o.bevel,
        bevelSize: o.bevel || 0,
        bevelThickness: o.bevel || 0,
        bevelSegments: 1,
      }),
      o,
    );
  }
  /** Repaint every vertex so far: fn(x,y,z, nx,ny,nz, color) -> mutate color. Use for ground shade: c.multiplyScalar(smooth(0,1.5,y)*.4+.6) */
  shade(fn) {
    for (let i = 0; i < this.P.length; i += 3) {
      _c.setRGB(this.C[i], this.C[i + 1], this.C[i + 2]);
      fn(this.P[i], this.P[i + 1], this.P[i + 2], this.N[i], this.N[i + 1], this.N[i + 2], _c);
      this.C[i] = _c.r;
      this.C[i + 1] = _c.g;
      this.C[i + 2] = _c.b;
    }
    return this;
  }
  /** Move vertices: fn(vec3) mutates. Recomputes nothing; use before normals matter or for gentle warps. */
  bend(fn) {
    for (let i = 0; i < this.P.length; i += 3) {
      _v.set(this.P[i], this.P[i + 1], this.P[i + 2]);
      fn(_v);
      this.P[i] = _v.x;
      this.P[i + 1] = _v.y;
      this.P[i + 2] = _v.z;
    }
    return this;
  }
  get triangles() {
    return this.P.length / 9;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.F, 4));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return weld(g);
  }
}
function bevelBox(w, h, d, b) {
  b = Math.min(b, w / 2.01, h / 2.01, d / 2.01);
  const s = new THREE.Shape(),
    x = w / 2 - b,
    y = h / 2 - b;
  s.moveTo(-x, -y);
  s.lineTo(x, -y);
  s.lineTo(x, y);
  s.lineTo(-x, y);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -(d - 2 * b) / 2);
  return g;
}
/** Index identical vertices so the GPU can reuse them. */
export function weld(g) {
  const names = Object.keys(g.attributes),
    A = names.map(n => g.attributes[n]),
    n = A[0].count,
    map = new Map(),
    idx = new Uint32Array(n),
    keep = [];
  for (let i = 0; i < n; i++) {
    let k = '';
    for (const a of A) for (let j = 0; j < a.itemSize; j++) k += ((a.array[i * a.itemSize + j] * 1000) | 0) + ',';
    let e = map.get(k);
    if (e === undefined) {
      e = keep.length;
      map.set(k, e);
      keep.push(i);
    }
    idx[i] = e;
  }
  const o = new THREE.BufferGeometry();
  names.forEach((nm, q) => {
    const a = A[q],
      s = a.itemSize,
      out = new Float32Array(keep.length * s);
    keep.forEach((v, i) => {
      for (let j = 0; j < s; j++) out[i * s + j] = a.array[v * s + j];
    });
    o.setAttribute(nm, new THREE.BufferAttribute(out, s));
  });
  o.setIndex(new THREE.BufferAttribute(keep.length > 65535 ? idx : new Uint16Array(idx), 1));
  o.computeBoundingSphere();
  o.computeBoundingBox();
  g.dispose();
  return o;
}

/** One material for everything made with Kit. Reads color + aFx, adds wind, night glow, wet sheen and settled snow. Share it: call once per option set. */
const cache = new Map();
export function propMaterial({ rough = 0.86, metal = 0, double = false, wind = 1, glow = 1, transparent = false, opacity = 1 } = {}) {
  const key = ['prop', rough, metal, double, wind, glow, transparent, opacity].join('|');
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: rough,
    metalness: metal,
    side: double ? THREE.DoubleSide : THREE.FrontSide,
    transparent,
    opacity,
  });
  m.userData.glow = { value: glow };
  m.userData.wind = { value: wind };
  patch(m, 'prop-v1', s => {
    s.uniforms.uGlowK = m.userData.glow;
    s.uniforms.uWindK = m.userData.wind;
    s.vertexShader =
      'attribute vec4 aFx;varying vec4 vFx;varying float vUp;uniform vec4 uWind;uniform float uTime,uWindK;\n' +
      s.vertexShader
        .replace(
          '#include <color_vertex>',
          `vFx=aFx;vColor=vec4(color,1.);\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb*=mix(vec3(1.),instanceColor.rgb,aFx.w);\n#endif`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed=position;vUp=normal.y;
      #ifdef USE_INSTANCING
       vec3 wp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vec3 ip=vec3(instanceMatrix[3]);
       vUp=normalize(mat3(instanceMatrix)*normal).y;
      #else
       vec3 wp=(modelMatrix*vec4(position,1.)).xyz;vec3 ip=vec3(modelMatrix[3]);
      #endif
       if(aFx.y>0.){float ph=dot(ip.xz,vec2(.09,.07));float g=sin(uTime*1.3+ph)*.55+sin(uTime*2.9+ph*2.3+position.y*.5)*.3+sin(uTime*7.+wp.x*1.7+wp.z)*.1;
        vec3 w=vec3(uWind.x,0.,uWind.y)*(g+.35)*uWind.z*aFx.y*uWindK;
        #ifdef USE_INSTANCING
         w=transpose(mat3(instanceMatrix))*w/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),1e-4);
        #endif
        transformed+=w;}`,
        );
    s.fragmentShader =
      'varying vec4 vFx;varying float vUp;uniform float uGlowK,uWet,uSnow;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `diffuseColor.rgb*=vColor.rgb;float sn=uSnow*smoothstep(.35,.75,vUp);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.92,.98),sn);diffuseColor.rgb*=1.-.35*uWet*(1.-vFx.x);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor=mix(roughness,.12,vFx.z);roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.35),uWet*.8);`,
        )
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vColor.rgb*vFx.x*uGlowK;`);
  });
  cache.set(key, m);
  return m;
}

/** Thousands of copies, culled by cell, with distance detail levels. One draw call per level.
 *  new InstancedField({ lods: [{ geometry, material, to: 90 }, { geometry, material, to: 400 }], items: [{x,y,z,ry,s,rx,rz,sy,color}], cell: 80, cast: true, receive: true, castTo: 70 })
 *  scene.add(field.group);  field.update(cameras)  once per frame (cheap; it only repacks when the view has moved). */
export class InstancedField {
  constructor({ lods, items, cell = 80, cast = true, receive = true, castTo = 90, name = 'field' }) {
    // A whole cell changes its level at once, by its nearest edge: on smaller machines small cells keep fewer far things at their finest. Who asked for large ones counted on that edge, and gets a part of it back.
    const give = { low: 0.12, medium: 0.16 }[quality.tier];
    this.extra = 0;
    if (give && cell > 64) {
      this.extra = (cell - 64) * give;
      cell = 64;
    }
    this.group = new THREE.Group();
    this.group.name = name;
    this.group.matrixAutoUpdate = false;
    this.lods = lods;
    this.n = items.length;
    const cells = new Map(),
      hasCol = items.some(i => i.color !== undefined);
    for (const it of items) {
      const k = Math.floor(it.x / cell) + ',' + Math.floor(it.z / cell);
      let c = cells.get(k);
      if (!c) cells.set(k, (c = []));
      c.push(it);
    }
    this.M = new Float32Array(this.n * 16);
    this.C = hasCol ? new Float32Array(this.n * 3) : null;
    this.cells = [];
    let o = 0;
    const g0 = lods[0].geometry;
    g0.computeBoundingSphere();
    const br = g0.boundingSphere.radius + g0.boundingSphere.center.length();
    for (const list of cells.values()) {
      const box = new THREE.Box3(),
        start = o;
      let smax = 0;
      for (const it of list) {
        const s = it.s ?? 1;
        _m.compose(
          _p.set(it.x, it.y || 0, it.z),
          _q.setFromEuler(_e.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ')),
          _s.set(it.sx ?? s, it.sy ?? s, it.sz ?? s),
        );
        _m.toArray(this.M, o * 16);
        if (hasCol) {
          _c.set(it.color ?? '#fff');
          _c.toArray(this.C, o * 3);
        }
        box.expandByPoint(_p);
        smax = Math.max(smax, s, it.sy || 0);
        o++;
      }
      const sp = box.getBoundingSphere(new THREE.Sphere());
      sp.radius += br * smax;
      this.cells.push({ start, n: o - start, sp });
    }
    this.meshes = lods.map((l, i) => {
      const m = new THREE.InstancedMesh(l.geometry, l.material, Math.max(1, this.n));
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = cast && i === 0;
      m.receiveShadow = receive;
      if (hasCol) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, this.n) * 3), 3);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
      return m;
    });
    this.castTo = castTo;
    this.key = '';
    this.first = [];
    const m0 = this.meshes[0];
    let all = 0;
    m0.onBeforeShadow = (r, o, cam, light) => {
      all = m0.count;
      if (light.isOrthographicCamera && this.first.length) m0.count = Math.min(all, this.casting(light));
    };
    m0.onAfterShadow = () => {
      m0.count = all;
    };
  }
  update(cams) {
    cams = Array.isArray(cams) ? cams : [cams];
    let key = '';
    for (const c of cams) {
      const e = c.matrixWorld.elements;
      key += `${(e[12] / 5) | 0},${(e[14] / 5) | 0},${(e[8] * 14) | 0},${(e[10] * 14) | 0},${(e[9] * 9) | 0};`;
    }
    if (key === this.key) return;
    this.key = key;
    const F = cams.map(c => {
        c.updateMatrixWorld();
        return new THREE.Frustum().setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      }),
      P = cams.map(c => _p.clone().setFromMatrixPosition(c.matrixWorld));
    const cnt = this.lods.map(() => 0),
      sp = new THREE.Sphere(),
      first = [];
    for (const c of this.cells) {
      let best = 1e9,
        vis = false;
      for (let i = 0; i < cams.length; i++) {
        const d = Math.max(0, P[i].distanceTo(c.sp.center) - c.sp.radius * 0.6);
        sp.center.copy(c.sp.center);
        sp.radius = c.sp.radius + 12;
        if (d < 40 || F[i].intersectsSphere(sp)) {
          vis = true;
          best = Math.min(best, d);
        }
      }
      if (!vis) continue;
      let L = -1;
      for (let i = 0; i < this.lods.length; i++)
        if (best < (this.lods[i].to ?? 1e9) + (i ? 0 : this.extra)) {
          L = i;
          break;
        }
      if (L < 0) continue;
      if (!L) {
        c.d = best;
        first.push(c);
        continue;
      }
      const m = this.meshes[L];
      m.instanceMatrix.array.set(this.M.subarray(c.start * 16, (c.start + c.n) * 16), cnt[L] * 16);
      if (this.C) m.instanceColor.array.set(this.C.subarray(c.start * 3, (c.start + c.n) * 3), cnt[L] * 3);
      cnt[L] += c.n;
    }
    // the nearest cells come first, so that a shadow map can take as many from the front as it needs (see below)
    this.first = first.sort((a, b) => a.d - b.d);
    const m0 = this.meshes[0];
    for (const c of first) {
      m0.instanceMatrix.array.set(this.M.subarray(c.start * 16, (c.start + c.n) * 16), cnt[0] * 16);
      if (this.C) m0.instanceColor.array.set(this.C.subarray(c.start * 3, (c.start + c.n) * 3), cnt[0] * 3);
      cnt[0] += c.n;
      c.end = cnt[0];
    }
    this.meshes.forEach((m, i) => {
      m.count = cnt[i];
      m.visible = cnt[i] > 0;
      if (cnt[i]) {
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, cnt[i] * 16);
        m.instanceMatrix.needsUpdate = true;
        if (this.C) {
          m.instanceColor.clearUpdateRanges();
          m.instanceColor.addUpdateRange(0, cnt[i] * 3);
          m.instanceColor.needsUpdate = true;
        }
      }
    });
  }
  /** How many copies, counted from the front, a shadow map has to draw: up to the last cell that can throw a shadow into it. The crisp map covers 34 metres around the car, and most of a forest stands elsewhere. */
  casting(cam) {
    const e = cam.matrixWorldInverse.elements;
    for (let i = this.first.length; i--;) {
      const c = this.first[i],
        p = c.sp.center,
        r = c.sp.radius;
      if (
        Math.abs(e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12]) < cam.right + r &&
        Math.abs(e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]) < cam.top + r
      )
        return c.end;
    }
    return 0;
  }
  dispose() {
    for (const m of this.meshes) m.dispose();
  }
}
/** Keep a share of a list that suits the current quality tier. */
export const thin = (items, k = quality.foliage) => (k >= 1 ? items : items.filter((_, i) => (i * 0.618034) % 1 < k));
