// Life in the lagoon: schools of reef fish seen through clear water (each fish swims in the vertex shader), and green turtles.
import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { rng, clamp } from '../../core/math.js';
import { patch } from '../../render/shared.js';
import { Sculpt } from './fauna_sculpt.js';
import { Rig } from './fauna_rig.js';
import { Crowd, Views } from './fauna_crowd.js';
import { key, pulse, wave, DEG, lerp, smooth } from './fauna_gait.js';

const TAU = Math.PI * 2,
  _c = new THREE.Color();
const blade = h => (u, v) => h * Math.sqrt(Math.max(0, Math.sin(Math.PI * u))) * (1 - 0.85 * v ** 3); // lens-shaped section, sharp all round

// ---------------------------------------------------------------- green turtle, one metre of shell
export const turtle = {
  height: 0.5,
  size: 1.1,
  scale: 1,
  lods: 3,
  reach: [22, 80, 900],
  look: {
    marking: /* glsl */ `
vec3 marking(vec3 c,vec3 p,vec3 a){if(a.x<.5)return c;
 if(a.x<1.5){vec2 q=vec2(abs(p.x),p.z);float d1=9.,d2=9.;vec2 best=vec2(0.);for(int i=0;i<10;i++){float k=float(i);vec2 o=i<5?vec2(0.,-.40+k*.195):vec2(.27-.05*abs(k-6.7)*.6,-.31+(k-5.)*.185);if(i==9)o=vec2(.05,.55);float d=length((q-o)*vec2(1.,1.08));if(d<d1){d2=d1;d1=d;best=q-o;}else if(d<d2)d2=d;}
  float w=length(fwidth(p.xz))*.8,seam=1.-smoothstep(.010,.026+w,d2-d1),ray=.5+.5*sin(atan(best.y,best.x)*9.+best.x*9.),rim=smoothstep(.02,.13,d1);vec3 k=mix(c*1.35,c*vec3(.50,.58,.46),ray*rim);k=mix(k,c*vec3(.55,.55,.45),.35*rim);return mix(k,vec3(.70,.60,.32),seam*.8);}
 vec2 q=p.xz*vec2(25.,21.);float w=clamp(fwidth(q.x)+fwidth(q.y),0.,1.);q.x+=.5*mod(floor(q.y),2.);vec2 g=abs(fract(q)-.5);float s=smoothstep(.30,.46,max(g.x,g.y));return mix(mix(c*.62,vec3(.80,.72,.46),s),mix(c,vec3(.55,.48,.28),.4),w);}`,
    fuzz: 0.35,
    rough: 0.55,
    key: 'turtle',
  },
  habits: {},
  rig: () =>
    new Rig([
      ['spine', null, 0, 0, 0],
      ['neck1', 'spine', 0, 0.02, -0.44],
      ['head', 'neck1', 0, 0.03, -0.58],
      ['fR0', 'spine', 0.3, 0, -0.3],
      ['fR1', 'fR0', 0.56, -0.01, -0.24],
      ['fR2', 'fR1', 0.78, -0.02, -0.12],
      ['fL0', 'spine', -0.3, 0, -0.3],
      ['fL1', 'fL0', -0.56, -0.01, -0.24],
      ['fL2', 'fL1', -0.78, -0.02, -0.12],
      ['hR0', 'spine', 0.22, -0.02, 0.4],
      ['hL0', 'spine', -0.22, -0.02, 0.4],
      ['tail1', 'spine', 0, -0.03, 0.5],
    ]),
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, (v, c) => {
        const { part, ny, t } = v;
        if (part === 'shell') {
          c.set('#5d6b3a').lerp(_c.set('#8a7a3c'), 0.5 * smooth(0.2, 0.8, ny));
          v.a = ny > -0.12 ? 1 : 0;
          if (ny <= -0.12) c.set('#eadfae');
          v.gloss = 0.06;
        } else if (part === 'eye') {
          c.set('#0d0c0a');
        } else {
          c.set('#6b7146');
          v.a = 2;
          if (ny < -0.35 || v.face < 0) c.set('#e6dcae').lerp(_c.set('#8a865a'), smooth(0.2, 0.9, t) * 0.5);
        }
      }),
      n = !lod,
      far = lod === 2;
    // a heart-shaped dome, keeled along the back, with a thin flared edge
    S.loft(
      'shell',
      'x',
      [
        [-0.6, 0.02, -0.03, 0.02],
        [-0.55, 0.055, -0.06, 0.13, 0.3],
        [-0.44, 0.12, -0.09, 0.255, 0.24, 1.7, 2.2],
        [-0.26, 0.185, -0.105, 0.365, 0.2, 1.7, 2.4],
        [-0.04, 0.22, -0.11, 0.43, 0.18, 1.7, 2.5],
        [0.16, 0.205, -0.11, 0.425, 0.18, 1.7, 2.5],
        [0.32, 0.155, -0.1, 0.345, 0.2, 1.7, 2.4],
        [0.42, 0.095, -0.08, 0.21, 0.26, 1.8, 2.2],
        [0.47, 0.045, -0.04, 0.08],
      ],
      { bones: ['spine'], cap: 0.05 },
    );
    S.loft(
      'head',
      'x',
      [
        [0.34, 0.035, -0.045, 0.06],
        [0.44, 0.06, -0.055, 0.075],
        [0.54, 0.085, -0.06, 0.082],
        [0.62, 0.098, -0.055, 0.085],
        [0.7, 0.085, -0.045, 0.068],
        [0.755, 0.045, -0.03, 0.04],
        [0.775, 0.015, -0.02, 0.018],
      ],
      { bones: ['spine', 'neck1', 'head'], soft: 0.04, cap: 0.03 },
    );
    S.skin('shell', { rows: far ? 4 : n ? 18 : 8, ring: far ? 6 : n ? 20 : 10 }).skin('head', {
      rows: far ? 3 : n ? 12 : 5,
      ring: far ? 4 : n ? 10 : 6,
    });
    if (n) S.ball('eye', [0.66, 0.045, 0.072], 0.014, { bones: 'head', seg: 6, rows: 4, mirror: true, gloss: 1 });
    // front flippers: long wings swept back; hind ones: paddles
    S.sheet(
      'flip',
      far ? 1 : n ? 5 : 2,
      far ? 2 : n ? 12 : 5,
      (u, v) => {
        const x = 0.24 + v * 0.72 - 0.1 * v * v,
          mid = lerp(0.33, -0.04, Math.pow(v, 1.5)),
          w = (0.095 + 0.035 * Math.sin(Math.PI * Math.min(1, v * 1.5))) * (1 - Math.pow(v, 3.2)) + 0.008;
        return [mid + (0.5 - u) * 2 * w, -0.005 - 0.02 * v + 0.018 * Math.sin(Math.PI * u) * (1 - v), x];
      },
      { bones: ['f#0', 'f#1', 'f#2'], mirror: true, thick: blade(0.014), soft: 0.3 },
    );
    S.sheet(
      'paddle',
      far ? 1 : n ? 4 : 2,
      far ? 1 : n ? 6 : 3,
      (u, v) => {
        const w = 0.05 + 0.055 * Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.05));
        return [-0.42 - v * 0.25 + (0.5 - u) * 0.5 * w, -0.025 - 0.015 * v, 0.2 + v * 0.12 + (u - 0.5) * 2 * w];
      },
      { bones: 'h#0', mirror: true, thick: blade(0.01) },
    );
    if (n)
      S.tube(
        'tail',
        [
          [-0.5, -0.02, 0],
          [-0.6, -0.035, 0],
          [-0.68, -0.05, 0],
        ],
        [0.035, 0.006],
        { bones: 'tail1', sides: 5, seg: 4 },
      );
    return S;
  },
  clips(rig) {
    // the slow underwater wingbeat: down and back with the blade turned, up with it feathered; the body lifts on each stroke
    const row = (P, a, tw, sw, late) => {
      for (const [S, s] of [
        ['R', 1],
        ['L', -1],
      ])
        P.rot('f' + S + 0, tw * 0.5 * DEG, -s * sw * DEG, s * a * DEG)
          .rot('f' + S + 1, tw * 0.6 * DEG, -s * sw * 0.5 * DEG, s * late * 0.5 * DEG)
          .rot('f' + S + 2, tw * 0.5 * DEG, 0, s * late * 0.6 * DEG);
    };
    rig.clip('swim', { frames: 48, seconds: 2.6 }, (p, P) => {
      const a = 34 * Math.cos(TAU * p) - 4,
        l = 26 * Math.cos(TAU * (p - 0.1)),
        down = Math.sin(TAU * p);
      P.off('spine', 0, -0.035 * Math.cos(TAU * (p - 0.12)), 0)
        .rot('spine', 4 * Math.sin(TAU * (p - 0.05)) * DEG)
        .rot('head', -4 * Math.sin(TAU * (p - 0.05)) * DEG, 6 * wave(p) * DEG);
      row(P, a, 26 * down, 12 * down, l);
      for (const [S, s] of [
        ['R', 1],
        ['L', -1],
      ])
        P.rot('h' + S + 0, 8 * wave(p * 1 + 0.2) * DEG, s * (6 + 6 * wave(p)) * DEG, s * 6 * wave(p) * DEG);
      P.fk();
    });
    rig.clip('drift', { frames: 48, seconds: 5 }, (p, P) => {
      row(P, 8 + 4 * wave(p), 4 * wave(p + 0.3), -14, 5 * wave(p - 0.1));
      P.rot('head', 3 * wave(p) * DEG, 14 * wave(p + 0.2) * DEG).off('spine', 0, 0.012 * wave(p), 0);
      P.fk();
    });
    rig.clips.idle = rig.clips.drift;
    rig.clips.walk = rig.clips.swim;
  },
};

// ---------------------------------------------------------------- reef fish
const KIND = [
  // body depth, length, colours: back, side, belly, stripe
  { h: 0.3, L: 0.34, c: ['#e8b321', '#ffd84a', '#fff3c0', '#1b1c22'], n: 0.26 },
  { h: 0.2, L: 0.26, c: ['#1d63c4', '#3f9be8', '#cfeaff', '#f4c531'], n: 0.3 },
  { h: 0.13, L: 0.3, c: ['#2f8f7f', '#8fd0c4', '#eef7f2', '#2f8f7f'], n: 0.28 },
  { h: 0.22, L: 0.46, c: ['#1f8c86', '#38b5a4', '#e2867d', '#f0a59a'], n: 0.16 },
];
function fishGeo(count, r, A, rich) {
  // one fish: a flat leaf with a forked tail, two sides; 10 or 18 triangles
  const xs = rich ? [0, 0.1, 0.26, 0.48, 0.7, 0.84] : [0, 0.2, 0.55, 0.84],
    hs = rich ? [0.02, 0.46, 0.86, 1, 0.55, 0.2] : [0.04, 0.8, 0.95, 0.2],
    P = [],
    U = [],
    ix = [];
  const n = xs.length;
  for (let i = 0; i < n; i++)
    for (const s of [1, -1]) {
      P.push(xs[i], hs[i] * s * (s < 0 ? 0.86 : 1));
    }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const t0 = P.length / 2;
  P.push(0.82, 0, 1.06, 0.62, 0.98, 0, 1.06, -0.6);
  ix.push(t0, t0 + 2, t0 + 1, t0, t0 + 3, t0 + 2);
  if (rich) {
    const f = P.length / 2;
    P.push(0.22, 0.8, 0.44, 1.34, 0.74, 0.48);
    ix.push(f, f + 2, f + 1);
    P.push(0.44, -0.8, 0.58, -1.2, 0.74, -0.42);
    ix.push(f + 3, f + 4, f + 5);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array((P.length / 2) * 3).map((_, i) => (i % 3 === 0 ? P[(i / 3) * 2] : i % 3 === 1 ? P[((i - 1) / 3) * 2 + 1] : 0)),
      3,
    ),
  );
  g.setIndex(ix);
  const home = new Float32Array(count * 4),
    move = new Float32Array(count * 4),
    look = new Float32Array(count * 4),
    schools = Math.max(1, Math.round(count / 34));
  let i = 0;
  for (let s = 0; s < schools; s++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * A.r * 0.8,
      cx = A.x + Math.sin(a) * d,
      cz = A.z + Math.cos(a) * d * A.k,
      R = r.range(5, 13),
      dir = r.sign(),
      ph = r() * TAU,
      sp = r.range(0.7, 1.3),
      k = Math.floor(r() * KIND.length),
      m = s === schools - 1 ? count - i : Math.round(count / schools),
      deep = r.range(0.1, 1),
      tight = r.range(0.8, 1.6);
    for (let j = 0; j < m && i < count; j++, i++) {
      const e = Math.cbrt(r()) * tight,
        q = r() * TAU;
      home.set([cx, cz, R, ph + ((r() - 0.5) * tight * 2.2) / R], i * 4);
      move.set([(dir * sp) / R, Math.sin(q) * e, (r() - 0.5) * 0.8 * tight, r()], i * 4);
      look.set([k, r.range(0.8, 1.2), deep, r()], i * 4);
    }
  }
  g.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 4));
  g.setAttribute('aMove', new THREE.InstancedBufferAttribute(move, 4));
  g.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
  g.instanceCount = count;
  return g;
}

export class SeaLife {
  /** area: { x, z, r, k }. waterY: surface; floor(x, z): sea bed (fish stay between the two) or `depth` metres of water. fish, turtles: how many. rays of the car: call disturb(pos, radius) and schools flash away. */
  constructor({ asset, area = {}, waterY = 0, depth = 2.4, floor = null, fish = 260, turtles = 2, seed = 1, shadows = true } = {}) {
    const Q = quality.tier,
      r = rng(seed * 733 + 9),
      A = (this.area = { x: 0, z: 0, r: 30, k: 1, ...area });
    this.waterY = waterY;
    this.depth = depth;
    this.group = new THREE.Group();
    this.group.name = 'sealife';
    this.group.matrixAutoUpdate = false;
    this.views = new Views();
    fish = this.fish = Math.round(fish * (Q === 'low' ? 0.4 : Q === 'medium' ? 0.7 : 1));
    const U = (this.U = {
      uNow: { value: 0 },
      uSea: { value: new THREE.Vector3(waterY, depth, 0) },
      uScare: { value: new THREE.Vector4(0, 0, -100, 1) },
      uCol: { value: KIND.flatMap(k => k.c.map(c => new THREE.Color(c))) },
      uDim: { value: KIND.map(k => new THREE.Vector2(k.h * 0.5, k.L)) },
    });
    if (fish) {
      const g = fishGeo(fish, r, A, Q !== 'low');
      if (floor) {
        const a = g.attributes.aLook.array,
          h = g.attributes.aHome.array;
        for (let i = 0; i < fish; i++) a[i * 4 + 2] = Math.max(0.12, (waterY - floor(h[i * 4], h[i * 4 + 1])) / depth) * a[i * 4 + 2];
      }
      const swim = `attribute vec4 aHome,aMove,aLook;uniform float uNow;uniform vec3 uSea;uniform vec4 uScare;uniform vec2 uDim[4];varying vec4 vF;
vec3 fishAt(float t){float a=aHome.w+aMove.x*t+.35*sin(t*.23+aHome.x);float R=aHome.z*(1.+.22*sin(t*.17+aHome.y))+aMove.y;vec3 p=vec3(aHome.x+cos(a)*R,0.,aHome.y+sin(a)*R*(.72+.2*sin(aHome.x)));float s=max(0.,uNow-uScare.z);if(s<9.&&uScare.w>0.){vec2 d=p.xz-uScare.xy;float l=length(d)+.01,k=smoothstep(uScare.w,uScare.w*.3,l)*smoothstep(0.,.45,s)*(1.-smoothstep(3.,9.,s));p.xz+=d/l*k*(uScare.w-l*.4)*.8;}p.y=uSea.x-(.16+.72*aLook.z*.9)*uSea.y+aMove.z*.35*aLook.z+.08*sin(t*.7+aMove.w*9.);return p;}
void fishPose(inout vec3 p,inout vec3 n){int k=int(aLook.x+.5);vec2 D=uDim[k]*aLook.y;vec3 c=fishAt(uNow),c2=fishAt(uNow+.18),d=normalize(c2-c+vec3(1e-5));float s=max(0.,uNow-uScare.z),v=length(c2-c)/.18;vec3 side=normalize(vec3(-d.z,0.,d.x)),up=cross(side,d);up*=sign(up.y);float x=p.x,w=sin(uNow*(7.+v*3.)+aMove.w*40.-x*5.)*(.03+.17*x*x)*D.y;vF=vec4(x,p.y,aLook.x,aLook.w);p=c+d*(.45-x)*D.y+up*p.y*D.x+side*w;n=normalize(side+d*.3*cos(uNow*(7.+v*3.)+aMove.w*40.-x*5.)*x);}`;
      const m = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0, side: THREE.DoubleSide });
      patch(m, 'reef-fish', s => {
        Object.assign(s.uniforms, U);
        s.vertexShader =
          swim +
          '\n' +
          s.vertexShader
            .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.),fishP=position;fishPose(fishP,objectNormal);')
            .replace('#include <begin_vertex>', 'vec3 transformed=fishP;');
        s.fragmentShader =
          'varying vec4 vF;uniform vec3 uCol[16];\n' +
          s.fragmentShader.replace(
            '#include <color_fragment>',
            `{int k=int(vF.z+.5)*4;float y=vF.y;vec3 c=mix(uCol[k+1],uCol[k],smoothstep(.15,.75,y));c=mix(c,uCol[k+2],smoothstep(-.05,-.65,y));float b=k==0?smoothstep(.06,.03,abs(vF.x-.17))+smoothstep(.05,.03,abs(vF.x-.62)):k==4?smoothstep(.80,.84,vF.x):k==8?.7*smoothstep(.20,.08,abs(y-.1)):.6*smoothstep(.12,.02,abs(fract(vF.x*4.)-.5));c=mix(c,uCol[k+3],clamp(b,0.,1.));float e=length((vec2(vF.x,y*.5)-vec2(.10,.10))*vec2(1.,1.));c=mix(c,vec3(.01),smoothstep(.035,.02,e));diffuseColor.rgb=c;}`,
          );
      });
      const q = (this.mesh = new THREE.Mesh(g, m));
      q.frustumCulled = false;
      q.matrixAutoUpdate = false;
      q.receiveShadow = true;
      q.castShadow = false;
      this.group.add(q);
      // their shadows on the sand below: the same fish laid flat
      if (shadows) {
        const sm = new THREE.ShaderMaterial({
          uniforms: { ...U, ...THREE.UniformsLib.fog },
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          side: THREE.DoubleSide,
          vertexShader:
            swim +
            `varying float vK;void main(){vec3 p=position,n;fishPose(p,n);float h=p.y-(uSea.x-uSea.y*max(.16,aLook.z));vK=.34*(1.-smoothstep(.0,2.4,h));vec3 c=fishAt(uNow);p.xz+=(p.y-c.y)*vec2(.9,.5)+vec2(.35,.2)*h;p.y=uSea.x-uSea.y*(.10+.92*max(.16,aLook.z))+.03;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
          fragmentShader: `varying float vK;varying vec4 vF;void main(){gl_FragColor=vec4(.02,.08,.10,vK);}`,
        });
        const w = (this.shade = new THREE.Mesh(g, sm));
        w.frustumCulled = false;
        w.matrixAutoUpdate = false;
        w.renderOrder = -1;
        w.visible = !floor;
        this.group.add(w);
      }
    }
    this.list = [];
    if (turtles) {
      this.crowd = new Crowd(asset, turtles, { cast: false, name: 'turtle' });
      this.group.add(this.crowd.group);
      for (let i = 0; i < turtles; i++)
        this.list.push({
          a: r() * TAU,
          w: r.sign() * r.range(0.035, 0.06),
          r: A.r * r.range(0.35, 0.75),
          s: r.range(0.8, 1.15),
          p: r(),
          g: r(),
          gl: 0,
          h: r.range(0.3, 0.62),
          ph: r() * 20,
          floor,
        });
    }
  }
  /** a wheel, a hull or a shadow passes over: schools near pos flash outwards and gather again */
  /** The car sounds its horn and the schools flash away. */
  horn(at, radius = 16) {
    this.disturb(at.pos || at, radius);
  }
  disturb(pos, radius = 9) {
    const u = this.U.uScare.value;
    if (this.U.uNow.value - u.z < 2.5) return;
    u.set(pos.x, pos.z, this.U.uNow.value, radius);
  }
  update(dt, t, cameras) {
    this.U.uNow.value = t;
    if (!this.crowd) return;
    const c = this.crowd,
      A = this.area;
    c.begin(this.views.set(cameras));
    for (const b of this.list) {
      const rest = Math.sin(t * 0.21 + b.ph) > 0.55 ? 1 : 0;
      b.gl += (rest - b.gl) * (1 - Math.exp(-dt * 1.4));
      b.a += b.w * dt * (1 - 0.55 * b.gl);
      b.p = (b.p + (dt / 2.6) * (1 - 0.4 * b.gl)) % 1;
      b.g = (b.g + dt / 5) % 1;
      const R = b.r * (1 + 0.25 * Math.sin(b.a * 2 + b.ph)),
        x = A.x + Math.cos(b.a) * R,
        z = A.z + Math.sin(b.a) * R * A.k * 0.8,
        e = b.a + 0.02 * Math.sign(b.w),
        R2 = b.r * (1 + 0.25 * Math.sin(e * 2 + b.ph)),
        dx = A.x + Math.cos(e) * R2 - x,
        dz = A.z + Math.sin(e) * R2 * A.k * 0.8 - z;
      const deep = b.floor ? clamp(this.waterY - b.floor(x, z), 0.4, 30) : this.depth,
        y = this.waterY - deep * (b.h + 0.14 * Math.sin(t * 0.13 + b.ph));
      b.x = x;
      b.y = y;
      b.z = z;
      c.add(
        x,
        y,
        z,
        Math.atan2(-dx, -dz),
        0.1 * Math.cos(t * 0.13 + b.ph),
        b.s,
        c.asset.rig.frame('swim', b.p),
        c.asset.rig.frame('drift', b.g),
        clamp(b.gl, 0, 1),
        0.5,
        1,
        1,
        1,
        -0.22 * Math.sign(b.w) * 0.6,
      );
    }
    c.end();
  }
  info() {
    return { fish: this.fish, turtles: this.list.length };
  }
  dispose() {
    this.mesh?.geometry.dispose();
    this.mesh?.material.dispose();
    this.shade?.material.dispose();
    this.crowd?.dispose();
  }
}
