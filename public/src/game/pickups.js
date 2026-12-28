// The things on the road worth driving through: shilingi, nitro cans, golden eggs, and the glowing boost pads.
import * as THREE from 'three';
import { Kit, propMaterial } from '../world/kit.js';
import { patch } from '../render/shared.js';
import { TAU, clamp, smooth } from '../core/math.js';
import { Track } from '../track/track.js';

const FAR = 30,
  M = new THREE.Matrix4(),
  Qa = new THREE.Quaternion(),
  Qb = new THREE.Quaternion(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  Y = new THREE.Vector3(0, 1, 0),
  B = new THREE.Matrix4(),
  f = Track.frame();
let cache = null;
/** coin, can and egg geometry, made once */
function parts() {
  if (cache) return cache;
  const gold = (rough, emissive) =>
    new THREE.MeshStandardMaterial({ color: '#ffbe2e', metalness: 1, roughness: rough, emissive: '#ff9a00', emissiveIntensity: emissive });
  // shilingi: a fat coin with a raised rim and a little sunbird on each face
  const k = new Kit();
  k.paint('#ffffff');
  k.lathe(
    [
      [0, -0.05],
      [0.42, -0.05],
      [0.45, -0.085],
      [0.55, -0.085],
      [0.58, -0.05],
      [0.58, 0.05],
      [0.55, 0.085],
      [0.45, 0.085],
      [0.42, 0.05],
      [0, 0.05],
    ],
    { seg: 28, rx: Math.PI / 2 },
  );
  const wing = [
    [0, 0.27],
    [0.07, 0.06],
    [0.33, 0.13],
    [0.2, -0.06],
    [0.08, -0.09],
    [0.1, -0.27],
    [0, -0.2],
    [-0.1, -0.27],
    [-0.08, -0.09],
    [-0.2, -0.06],
    [-0.33, 0.13],
    [-0.07, 0.06],
  ];
  k.slab(wing, 0.05, { z: 0.045 });
  k.group({ ry: Math.PI }, q => q.slab(wing, 0.05, { z: 0.045 }));
  const coin = k.build();
  // from thirty metres on nobody can see the bird, and there are a hundred of them on the road
  const far = new Kit();
  far.paint('#ffffff');
  far.lathe(
    [
      [0, -0.05],
      [0.44, -0.05],
      [0.55, -0.085],
      [0.58, 0],
      [0.55, 0.085],
      [0.44, 0.05],
      [0, 0.05],
    ],
    { seg: 13, rx: Math.PI / 2 },
  );
  const coinFar = far.build();
  // nitro can: the red can from the first game, all grown up
  const n = new Kit();
  n.paint('#d8181a', { gloss: 0.8 });
  n.lathe(
    [
      [0, 0],
      [0.27, 0],
      [0.34, 0.05],
      [0.34, 0.92],
      [0.26, 1.06],
      [0.12, 1.12],
    ],
    { seg: 20 },
  );
  n.paint('#ffc21a', { gloss: 0.7, glow: 0.25 });
  n.lathe(
    [
      [0.347, 0.34],
      [0.352, 0.36],
      [0.352, 0.66],
      [0.347, 0.68],
    ],
    { seg: 20 },
  );
  n.paint('#fffdf6', { gloss: 0.6 });
  n.slab(
    [
      [-0.02, 0.24],
      [0.13, 0.24],
      [0.05, 0.06],
      [0.15, 0.06],
      [-0.07, -0.24],
      [-0.01, -0.03],
      [-0.12, -0.03],
    ],
    0.03,
    { y: 0.5, z: 0.34 },
  );
  n.group({ ry: Math.PI }, q =>
    q.slab(
      [
        [-0.02, 0.24],
        [0.13, 0.24],
        [0.05, 0.06],
        [0.15, 0.06],
        [-0.07, -0.24],
        [-0.01, -0.03],
        [-0.12, -0.03],
      ],
      0.03,
      { y: 0.5, z: 0.34 },
    ),
  );
  n.paint('#c9ced6', { gloss: 1 });
  n.cyl(0.1, 0.12, 0.16, { y: 1.1, seg: 12 });
  n.cyl(0.05, 0.05, 0.1, { y: 1.26, seg: 8 });
  n.torus(0.13, 0.028, { y: 1.33, rx: Math.PI / 2, seg: 14 });
  const can = n.build();
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI,
      y = -Math.cos(a);
    pts.push(new THREE.Vector2(Math.sin(a) * 0.42 * (1 - 0.16 * y), y * 0.56));
  }
  const egg = new THREE.LatheGeometry(pts, 26);
  const halo = new THREE.PlaneGeometry(1, 1),
    haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { c: { value: new THREE.Color('#ffb52e') }, t: { value: 0 } },
      vertexShader:
        'varying vec2 u;void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);\n#ifdef USE_INSTANCING\np=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);\n#else\nfloat s=length(modelMatrix[0].xyz);\n#endif\np.xy+=position.xy*s;gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'varying vec2 u;uniform vec3 c;uniform float t;void main(){float r=length(u);float g=pow(max(0.,1.-r),2.6)*.55;float a=atan(u.y,u.x);g+=pow(max(0.,1.-r),1.6)*.18*(.5+.5*sin(a*6.+t));gl_FragColor=vec4(c*g*1.6,1.);}',
    });
  return (cache = {
    coin,
    coinFar,
    can,
    egg,
    coinMat: gold(0.26, 0.16),
    eggMat: gold(0.18, 0.35),
    canMat: propMaterial({ rough: 0.4, wind: 0 }),
    halo,
    haloMat,
  });
}
const padMat = patch(new THREE.MeshStandardMaterial({ color: '#17153B', roughness: 0.5, transparent: true }), 'pad-v1', s => {
  s.vertexShader = 'varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vU=uv;');
  s.fragmentShader =
    'varying vec2 vU;uniform float uTime;\n' +
    s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'float cx=abs(vU.x-.5)*2.;float ch=fract(vU.y*3.-uTime*2.2+cx*.55);float a=smoothstep(.0,.08,ch)*smoothstep(.55,.40,ch)*smoothstep(1.,.92,cx);totalEmissiveRadiance+=vec3(1.,.55,.08)*(a*2.4+.12);diffuseColor.a=.55+.45*a;',
    );
});

export class Pickups {
  constructor(session, group) {
    this.s = session;
    this.track = session.track;
    this.group = new THREE.Group();
    group.add(this.group);
    const p = parts();
    this.p = p;
    this.t = 0;
    const inst = (g, m, n, cast = true) => {
      const x = new THREE.InstancedMesh(g, m, Math.max(1, n));
      x.count = 0;
      x.frustumCulled = false;
      x.castShadow = cast;
      x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(x);
      return x;
    };
    const make = (list, lift, fn) =>
      list.map((c, i) => {
        this.track.at(c.s, f);
        const g = { h: 0 };
        this.track.ground(c.s, c.d, g);
        const pos = f.p
          .clone()
          .addScaledVector(f.r, c.d)
          .addScaledVector(f.u, lift + g.h + (c.h || 0));
        return { c, pos, up: f.u.clone(), i, k: 1 };
      });
    this.coins = make(session.coins, 0.95);
    this.cans = make(session.nitros, 0.55);
    this.eggs = make(session.eggs, 1.25);
    this.mc = inst(p.coin, p.coinMat, this.coins.length);
    this.mc.add((this.mf = inst(p.coinFar, p.coinMat, this.coins.length)));
    this.mn = inst(p.can, p.canMat, this.cans.length);
    this.me = inst(p.egg, p.eggMat, this.eggs.length);
    this.mh = inst(p.halo, p.haloMat, this.eggs.length + this.cans.length, false);
    this.mh.renderOrder = 5;
    for (const q of this.track.pads) {
      const n = 6,
        pos = [],
        uv = [],
        ix = [];
      for (let i = 0; i <= n; i++)
        for (const e of [-1, 1]) {
          this.track.toWorld(q.s + (q.len * i) / n, q.d + (e * q.w) / 2, 0.035, P);
          pos.push(P.x, P.y, P.z);
          uv.push(e < 0 ? 0 : 1, i / n);
        }
      for (let i = 0; i < n; i++) {
        const a = i * 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(ix);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, padMat);
      m.receiveShadow = true;
      this.group.add(m);
    }
  }
  /** Only what is there and close enough is handed to the graphics card, packed at the front of each mesh. */
  frame(dt, cams) {
    this.t += dt;
    const t = this.t,
      gap = p => {
        let d = 1e9;
        for (const c of cams) d = Math.min(d, c.position.distanceToSquared(p));
        return d;
      };
    this.p.haloMat.uniforms.t.value = t * 1.4;
    let h = 0;
    const show = (list, mesh, { reach, spin, size, halo, plain = null }) => {
      let n = 0,
        m = 0;
      for (const o of list) {
        const on = !(o.c.t > 0),
          d = gap(o.pos);
        o.k = clamp(o.k + (on ? dt * 3 : -dt * 7), 0, 1);
        if (d > reach * reach || o.k <= 0) continue;
        const e = smooth(0, 1, o.k),
          bob = Math.sin(t * 2.2 + o.i * 0.7) * 0.09; // it floats, and flies up when taken
        Qa.setFromUnitVectors(Y, o.up).multiply(Qb.setFromAxisAngle(Y, t * spin + o.i * 0.45));
        P.copy(o.pos).addScaledVector(o.up, bob + (on ? 0 : (1 - e) * 1.6));
        M.compose(P, Qa, S.setScalar(size * e));
        if (plain && d > FAR * FAR) plain.setMatrixAt(m++, M);
        else mesh.setMatrixAt(n++, M);
        if (halo) this.mh.setMatrixAt(h++, M.compose(P.addScaledVector(o.up, halo[1]), Qa, S.setScalar(halo[0] * e)));
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (plain) {
        plain.count = m;
        plain.instanceMatrix.needsUpdate = true;
      }
    };
    show(this.coins, this.mc, { reach: 170, spin: 2.6, size: 1, plain: this.mf });
    show(this.cans, this.mn, { reach: 260, spin: 1.6, size: 1.15, halo: [3.4, 0.6] });
    show(this.eggs, this.me, { reach: 400, spin: 1.1, size: 1.25, halo: [5.2, 0] });
    this.mh.count = h;
    this.mh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.group.removeFromParent();
    for (const m of [this.mc, this.mf, this.mn, this.me, this.mh]) m.dispose();
    this.group.traverse(o => {
      if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose();
    });
  }
}
