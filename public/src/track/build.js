// Builders that follow the track: ribbons (walls, rails, cliffs, tunnels, pipes...), terrain that meets the road, and planting.
import * as THREE from 'three';
import { propMaterial } from '../world/kit.js';
import { patch, GLSL_NOISE } from '../render/shared.js';
import { quality } from '../core/quality.js';
import { clamp, lerp, mod, smooth, rng } from '../core/math.js';

const _p = new THREE.Vector3(),
  _c = new THREE.Color();
/** Sweep a cross-section along the road.
 *  ribbon(track, { from, to,            control-point positions (omit both for the whole lap)
 *    side: 1 right | -1 left | 0 centre, base: 'wall' | 'edge' | 'centre' (what the profile's d is measured from; positive d = away from the road), offset,
 *    profile: [[d, h], ...] or (s, i) => [[d, h], ...] (same count every time). List it from the outside in, as you would draw a wall from its back, over the top and down to the road: only that side is drawn, so listed the other way round the face towards the road is missing (double: true draws both),  colors: ['#..', ...] one per profile segment, or (s, seg, d, h, out Color) => void
 *    glow: number | number[] per segment, gloss, step = 3 metres, smooth: false (flat shaded across the profile), closed: false (join last to first point), taper: metres of fade in/out at open ends,
 *    warp: (vec3, s, k) => void (noise for rock), material, cast, chunk = 120 }) -> THREE.Group */
export function ribbon(track, o) {
  const { side = 1, base = 'wall', offset = 0, step = 3, chunk = 120, closed = false } = o,
    whole = o.from === undefined;
  const s0 = whole ? 0 : track.sAt(o.from),
    L = whole ? track.length : mod(track.sAt(o.to) - s0, track.length) || track.length,
    rows = Math.max(1, Math.round(L / step)),
    h = L / rows,
    group = new THREE.Group(),
    mat = o.material || propMaterial({ rough: o.rough ?? 0.85, double: !!o.double });
  group.name = o.name || 'ribbon';
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() },
    prof = typeof o.profile === 'function' ? o.profile : () => o.profile;
  const K = prof(s0, 0).length,
    segs = closed ? K : K - 1,
    per = Math.max(4, Math.round(chunk / h));
  const glow = Array.isArray(o.glow) ? o.glow : null;
  const cols = Array.isArray(o.colors) ? o.colors.map(c => new THREE.Color(c)) : null;
  const ring = r => {
    const s = track.wrap(s0 + r * h);
    track.at(s, f);
    const P = prof(s, r),
      b = base === 'wall' ? (side >= 0 ? f.wr : f.wl) : base === 'edge' ? f.hw : 0,
      k = whole || !o.taper ? 1 : Math.min(1, (r * h) / o.taper, ((rows - r) * h) / o.taper),
      out = [];
    for (let j = 0; j < K; j++) {
      const d = (side || 1) * (b + offset + P[j][0]);
      _p.copy(f.p)
        .addScaledVector(f.r, d)
        .addScaledVector(f.u, P[j][1] * (P[j][1] > 0 ? k : 1));
      if (o.warp) o.warp(_p, s, j, r);
      out.push(_p.x, _p.y, _p.z);
    }
    return { out, P, s };
  };
  let last = ring(0);
  for (let c = 0; c < rows; c += per) {
    const m = Math.min(per, rows - c),
      rs = [last];
    for (let r = 1; r <= m; r++) rs.push(ring(whole && c + r === rows ? 0 : c + r));
    last = rs[m];
    const pos = [],
      col = [],
      fx = [],
      ix = [];
    const flip = side < 0;
    if (o.smooth) {
      for (const q of rs)
        for (let j = 0; j < K; j++) {
          pos.push(q.out[j * 3], q.out[j * 3 + 1], q.out[j * 3 + 2]);
          paint(q, Math.min(j, segs - 1), j);
        }
      for (let r = 0; r < m; r++)
        for (let j = 0; j < segs; j++) {
          const a = r * K + j,
            b = r * K + ((j + 1) % K),
            d = a + K,
            e = b + K;
          flip ? ix.push(a, b, d, b, e, d) : ix.push(a, d, b, b, d, e);
        }
    } else
      for (let j = 0; j < segs; j++) {
        const j2 = (j + 1) % K,
          st = pos.length / 3;
        for (const q of rs)
          for (const z of [j, j2]) {
            pos.push(q.out[z * 3], q.out[z * 3 + 1], q.out[z * 3 + 2]);
            paint(q, j, z);
          }
        for (let r = 0; r < m; r++) {
          const a = st + r * 2,
            b = a + 1,
            d = a + 2,
            e = a + 3;
          flip ? ix.push(a, b, d, b, e, d) : ix.push(a, d, b, b, d, e);
        }
      }
    function paint(q, seg, pt) {
      if (typeof o.colors === 'function') {
        _c.set('#888');
        o.colors(q.s, seg, q.P[pt][0], q.P[pt][1], _c);
      } else if (cols) _c.copy(cols[seg % cols.length]);
      else _c.set('#999');
      col.push(_c.r, _c.g, _c.b);
      fx.push(glow ? glow[seg % glow.length] : typeof o.glow === 'function' ? o.glow(q.s, seg) : o.glow || 0, 0, o.gloss || 0, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 4));
    g.setIndex(ix);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = o.cast ?? true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}

/** Ground that rises and falls as you like and always meets the road.
 *  buildTerrain(track, { height: (x, z) => y, color: (x, z, y, slope 0..1, roadDist, out Color, info) => void, inner = 1, outer = 45 (metres past the wall over which it blends from road level to natural),
 *    drop = .5, margin = 420, near = 3.6 (finest cell), skip: ['bridge','float'] tags where the ground ignores the road, detail: 'sand'|'grass'|'rock'|'snow'|'none', rough, hole: (x, z, y) => bool, bare: (x, z, y) => bool (no curtain between patches where its lower end would hang here: inside a tunnel), below: leave out ground lower than this, nobody will ever see it, onStep })
 *  -> { group, heightAt(x, z), slopeAt(x, z), material, field } */
/** From how many cells away a patch of ground is drawn with a quarter of its triangles. */
const PATCH = { low: 26, medium: 36, high: 48, ultra: 80 };
export async function buildTerrain(track, o) {
  const { inner = 1, outer = 45, drop = 0.5, margin = 420, below = -Infinity, skip = ['bridge', 'float', 'gap'] } = o,
    near = (o.near || 3.6) / Math.sqrt(quality.terrain),
    field = track.field(skip, 6, margin + 60),
    nat = o.height;
  const out = typeof outer === 'function' ? outer : () => outer;
  const H = (x, z) => {
    const q = field(x, z),
      n = nat(x, z, q);
    if (q.dist > 400) return n;
    const b = q.dist - (q.side > 0 ? track.wr[q.i] : track.wl[q.i]);
    if (b < 0) return q.y - drop - 0.35;
    const k = smooth(inner, inner + out(q), b);
    return lerp(q.y - drop, n, k);
  };
  const Q = 16,
    group = new THREE.Group();
  group.name = 'terrain';
  const mat = terrainMaterial(o),
    b = track.box,
    top = near * Q * 16,
    x0 = Math.floor((b.min.x - margin) / top) * top,
    z0 = Math.floor((b.min.z - margin) / top) * top,
    leaves = [];
  const split = (x, z, size) => {
    const h = size / 2,
      q = field(x + h, z + h).dist - h * 1.42;
    if (size > near * Q * 1.01 && q < size * 0.62) {
      split(x, z, h);
      split(x + h, z, h);
      split(x, z + h, h);
      split(x + h, z + h, h);
    } else leaves.push([x, z, size]);
  };
  for (let x = x0; x < b.max.x + margin; x += top) for (let z = z0; z < b.max.z + margin; z += top) split(x, z, top);
  const bins = new Map(),
    bin = near * Q * 4;
  for (const l of leaves) {
    const k = Math.floor(l[0] / bin) + ',' + Math.floor(l[1] / bin);
    (bins.get(k) || bins.set(k, []).get(k)).push(l);
  }
  let done = 0,
    t0 = performance.now();
  const W = Q + 3,
    hs = new Float32Array(W * W);
  for (const list of bins.values()) {
    const pos = [],
      nor = [],
      col = [],
      ix = [],
      far = [],
      deep = (...at) => at.every(v => pos[v * 3 + 1] < below);
    let widest = 0;
    for (const [x, z, size] of list) {
      const c = size / Q,
        open = o.hole ? (i, j) => o.hole(x + i * c, z + j * c, hs[(Math.floor(j) + 1) * W + Math.floor(i) + 1]) : () => false;
      widest = Math.max(widest, c);
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) hs[j * W + i] = H(x + (i - 1) * c, z + (j - 1) * c);
      const st = pos.length / 3,
        vid = (i, j) => st + j * (Q + 1) + i;
      for (let j = 0; j <= Q; j++)
        for (let i = 0; i <= Q; i++) {
          const a = (j + 1) * W + i + 1,
            y = hs[a],
            nx = hs[a - 1] - hs[a + 1],
            nz = hs[a - W] - hs[a + W],
            l = 1 / Math.hypot(nx, 2 * c, nz),
            X = x + i * c,
            Z = z + j * c;
          pos.push(X, y, Z);
          nor.push(nx * l, 2 * c * l, nz * l);
          const q = field(X, Z),
            rd = q.dist > 400 ? 400 : q.dist - (q.side > 0 ? track.wr[q.i] : track.wl[q.i]);
          _c.set('#b9a27a');
          o.color?.(X, Z, y, 1 - 2 * c * l, rd, _c, q);
          col.push(_c.r, _c.g, _c.b);
        }
      for (let j = 0; j < Q; j++)
        for (let i = 0; i < Q; i++) {
          if (open(i + 0.5, j + 0.5)) continue;
          const a = vid(i, j),
            e = a + 1,
            f = a + Q + 1,
            g = f + 1;
          if (deep(a, e, f, g)) continue;
          (i + j) & 1 ? ix.push(a, f, e, e, f, g) : ix.push(a, f, g, a, g, e);
        }
      // the same ground in every other point, for when it is far away
      for (let j = 0; j < Q; j += 2)
        for (let i = 0; i < Q; i += 2) {
          if (o.hole && (open(i + 0.5, j + 0.5) || open(i + 1.5, j + 0.5) || open(i + 0.5, j + 1.5) || open(i + 1.5, j + 1.5))) continue;
          const a = vid(i, j),
            e = vid(i + 2, j),
            f = vid(i, j + 2),
            g = vid(i + 2, j + 2);
          if (deep(a, e, f, g)) continue;
          ((i + j) >> 1) & 1 ? far.push(a, f, e, e, f, g) : far.push(a, f, g, a, g, e);
        }
      // a curtain hangs from every edge, so that no gap shows between patches of different fineness
      const sk = c * 0.9 + 0.6;
      for (const [n, get] of [
        [Q, k => [k, 0]],
        [Q, k => [Q - k, Q]],
        [Q, k => [0, Q - k]],
        [Q, k => [Q, k]],
      ])
        for (let k = 0; k < n; k++) {
          const [i1, j1] = get(k),
            [i2, j2] = get(k + 1);
          const a = vid(i1, j1),
            e = vid(i2, j2);
          if (
            deep(a, e) ||
            open(clamp((i1 + i2) / 2, 0.5, Q - 0.5), clamp((j1 + j2) / 2, 0.5, Q - 0.5)) ||
            o.bare?.((pos[a * 3] + pos[e * 3]) / 2, (pos[a * 3 + 2] + pos[e * 3 + 2]) / 2, Math.min(pos[a * 3 + 1], pos[e * 3 + 1]) - sk)
          )
            continue;
          const s1 = pos.length / 3;
          for (const v of [a, e]) {
            pos.push(pos[v * 3], pos[v * 3 + 1] - sk, pos[v * 3 + 2]);
            nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
            col.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]);
          }
          ix.push(a, e, s1, e, s1 + 1, s1);
          far.push(a, e, s1, e, s1 + 1, s1);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const fine = ix.length;
    for (const v of far) ix.push(v);
    g.setIndex(ix);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat),
      ball = g.boundingSphere,
      reach = widest * (PATCH[quality.tier] || 48);
    m.receiveShadow = true;
    m.castShadow = o.cast ?? false;
    m.onBeforeRender = (r, scene, cam) => {
      const e = cam.matrixWorld.elements,
        d = Math.hypot(e[12] - ball.center.x, e[13] - ball.center.y, e[14] - ball.center.z) - ball.radius;
      d * (cam.userData.coarse || 1) > reach ? g.setDrawRange(fine, far.length) : g.setDrawRange(0, fine);
    };
    m.matrixAutoUpdate = false;
    group.add(m);
    done += list.length;
    if (performance.now() - t0 > 14) {
      o.onStep?.(done / leaves.length);
      await new Promise(r => setTimeout(r));
      t0 = performance.now();
    }
  }
  return {
    group,
    heightAt: H,
    slopeAt: (x, z) => {
      const e = 1.5,
        a = H(x - e, z) - H(x + e, z),
        c = H(x, z - e) - H(x, z + e);
      return 1 - (2 * e) / Math.hypot(a, 2 * e, c);
    },
    material: mat,
    field,
  };
}
function terrainMaterial(o) {
  const kind = { none: 0, sand: 1, grass: 2, rock: 3, snow: 4 }[o.detail || 'grass'] ?? 2,
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.96, metalness: 0 });
  return patch(m, 'terrain-v1-' + kind, s => {
    s.vertexShader =
      'varying vec3 vWp;varying float vUpN;\n' +
      s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vWp=(modelMatrix*vec4(position,1.)).xyz;vUpN=normal.y;');
    s.fragmentShader =
      `varying vec3 vWp;varying float vUpN;uniform float uWet,uSnow;float tH;\n${GLSL_NOISE}` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 vec2 w=vWp.xz;float px=fwidth(w.x)+fwidth(w.y);float mid=smoothstep(1.2,.2,px),fine=smoothstep(.25,.04,px);float nA=fbm3(w*.045),nB=mix(.5,vnoise(w*.7),mid),nC=mix(.5,vnoise(w*4.3),fine);vec3 c=vColor.rgb*(.82+.36*nA);tH=0.;float steep=smoothstep(.86,.62,vUpN);
 #define KIND ${kind}
 #if KIND==1
  float rp=sin((w.x*.8+w.y*.5+nB*2.)*2.4)*.5+.5;c*=.95+.10*rp*mid;tH=(rp*.5+nC*.4)*.05;
 #elif KIND==2
  float bl=mix(.5,vnoise(w*vec2(6.,3.7)),fine);c*=.84+.32*mix(nB,bl,.5);tH=(nB*.6+bl*.4)*.09;
 #elif KIND==3
  float st=mix(.5,vnoise(vec2(vWp.y*1.4+nB*1.5,(w.x+w.y)*.12)),mid);c*=mix(1.,.72+.5*st,steep);c*=.9+.2*nB;tH=(st*steep+nB*.5+nC*.3)*.16;
 #elif KIND==4
  float sp=step(.988,hash21(floor(w*16.)))*fine;c=c*(.96+.08*nB)+sp*.45;tH=(nB*.7+nC*.2)*.10;
 #endif
 c=mix(c,vec3(.88,.93,.98),uSnow*smoothstep(.55,.8,vUpN));c*=1.-.3*uWet;diffuseColor.rgb*=c;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float hx=dFdx(tH),hy=dFdy(tH);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize((abs(dt)+1e-9)*normal-sign(dt)*(hx*r1+hy*r2)*mid);}`,
        );
  });
}

/** Choose places beside the road. Returns [{x,y,z,ry,s,...}] ready for InstancedField.
 *  plant(track, terrain, { count, seed, near = 2, far = 90 (metres past the wall), bias = 1.6 (higher = closer to the road), scale: [a, b], slopeMax = .35, side: 0 both | 1 | -1, from, to, cluster: { size, keep 0..1 },
 *    mask: (x, z, q) => 0..1, gap = 0 (min spacing), sink = .1, tilt = 0 (follow slope), colors: [...], flat: y value to use instead of terrain }) */
export function plant(track, terrain, o) {
  const r = rng(o.seed ?? 1),
    items = [],
    want = Math.round(o.count * (o.scaleWithQuality === false ? 1 : Math.min(1.3, quality.foliage))),
    { near = 2, far = 90, bias = 1.6, scale = [0.8, 1.25], slopeMax = 0.35, side = 0, sink = 0.1, gap = 0 } = o;
  const a = o.from === undefined ? 0 : track.sAt(o.from),
    L = o.from === undefined ? track.length : mod(track.sAt(o.to) - a, track.length) || track.length,
    grid = gap ? new Map() : null;
  const cl = o.cluster,
    cn = cl
      ? (x, z) =>
          Math.sin(x / cl.size + 1.7 * Math.sin((z / cl.size) * 0.7)) * Math.sin(z / cl.size + 1.3 * Math.sin((x / cl.size) * 0.8)) * 0.5 + 0.5
      : null;
  for (let t = 0; t < want * 9 && items.length < want; t++) {
    const s = track.wrap(a + r() * L),
      i = Math.floor(s / track.ds) % track.n,
      sd = side || r.sign(),
      d = near + (far - near) * Math.pow(r(), bias),
      D = sd * ((sd > 0 ? track.wr[i] : track.wl[i]) + d),
      rl = Math.hypot(track.rx[i], track.rz[i]) || 1,
      x = track.px[i] + (track.rx[i] / rl) * D,
      z = track.pz[i] + (track.rz[i] / rl) * D;
    const q = track.field([])(x, z);
    if (q.dist - (q.side > 0 ? track.wr[q.i] : track.wl[q.i]) < near * 0.95) continue;
    if (cn && cn(x, z) < 1 - cl.keep) continue;
    if (o.mask && r() > o.mask(x, z, q)) continue;
    if (grid) {
      const gx = Math.floor(x / gap),
        gz = Math.floor(z / gap);
      let bad = false;
      for (let u = -1; u < 2 && !bad; u++)
        for (let v = -1; v < 2; v++)
          for (const p of grid.get(gx + u + ',' + (gz + v)) || [])
            if ((p.x - x) ** 2 + (p.z - z) ** 2 < gap * gap) {
              bad = true;
              break;
            }
      if (bad) continue;
    }
    const y = o.flat ?? terrain.heightAt(x, z);
    if (o.flat === undefined && slopeMax < 1 && terrain.slopeAt(x, z) > slopeMax) continue;
    if (o.minY !== undefined && y < o.minY) continue;
    if (o.maxY !== undefined && y > o.maxY) continue;
    const it = {
      x,
      y: y - sink,
      z,
      ry: o.face
        ? Math.atan2(track.px[i] - x, track.pz[i] - z) + (o.faceJitter ? r.range(-o.faceJitter, o.faceJitter) : 0) + (o.face === true ? 0 : o.face)
        : r() * 6.283,
      s: r.range(scale[0], scale[1]),
    };
    if (o.colors) it.color = r.pick(o.colors);
    if (o.lean) {
      it.rx = r.range(-o.lean, o.lean);
      it.rz = r.range(-o.lean, o.lean);
    }
    items.push(it);
    if (grid) {
      const k = Math.floor(x / gap) + ',' + Math.floor(z / gap);
      (grid.get(k) || grid.set(k, []).get(k)).push(it);
    }
  }
  return items;
}
