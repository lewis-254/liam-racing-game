// Constellations that walk. The animal's own skeleton and clips move a handful of bright stars, the hairlines between them, a few thousand grains of star dust
// on its skin and a breath of light along its edges. Everything is added light on the night sky; five draw calls.
import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { rng, clamp } from '../../core/math.js';
import { G } from '../../render/shared.js';
import { GLSL_RIG } from './fauna_rig.js';

const HP = Math.PI / 2,
  sm = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
/** Star charts. A node is [loft, t, angle] on the skin (+1 top, -1 underside), or a bone, or [bone, f, y, x]. `~` lines are drawn on both sides of the body (# becomes R or L). */
const LEGS = [
  ['fR0', 'fR1', 'fR2', 'fR3', 'fR4', '@fR'],
  ['hR0', 'hR1', 'hR2', 'hR3', '@hR'],
  ['fL0', 'fL1', 'fL2', 'fL3', 'fL4', '@fL'],
  ['hL0', 'hL1', 'hL2', 'hL3', '@hL'],
];
const CHART = {
  elephant: {
    gait: 'walk',
    beat: 7.5,
    heart: 'chest',
    big: ['h.52+', 't.62+', 'trunk6', 't.20+', '^tuskR', 'fR3', 'hR2'],
    lines: [
      [
        'tail4',
        'tail2',
        't.02+',
        't.13+',
        't.34+',
        't.52+',
        't.72+',
        'h.18+',
        'h.38+',
        'h.60+',
        'trunk1',
        'trunk2',
        'trunk3',
        'trunk4',
        'trunk5',
        'trunk6',
        '^tip',
      ],
      ['t.72+', 'fR0'],
      ['t.13+', 'hR0'],
      ['fR2', 't.66-', 't.46-', 't.28-', 'hR1'],
      ['fR1', 't.90-', 'jaw', 'trunk1'],
      ['h.60+', '^eyeR', '^rootR', '^tuskR'],
      ['trunk1', '^rootL', '^tuskL'],
      ['^earR0', '^earR1', '^earR2', '^earR3', '^earR4', '^earR5', '^earR0'],
      ...LEGS,
    ],
    extra: S => ({
      tip: ['trunk6', 2.6, 0.22, 0],
      ...both((s, X) => ({
        ['root' + X]: ['head', 2.33, 1.95, 0.19 * s],
        ['tusk' + X]: ['head', 3.33, 1.64, 0.245 * s],
        ['eye' + X]: ['head', 2.2, 2.36, 0.38 * s],
        ['ear' + X + 0]: ['ear' + X, 1.82, 2.82, 0.36 * s],
        ['ear' + X + 1]: ['ear' + X, 1.2, 2.98, 0.62 * s],
        ['ear' + X + 2]: ['ear' + X, 0.7, 2.62, 0.74 * s],
        ['ear' + X + 3]: ['ear' + X, 0.88, 1.9, 0.72 * s],
        ['ear' + X + 4]: ['ear' + X, 1.42, 1.42, 0.62 * s],
        ['ear' + X + 5]: ['ear' + X, 1.9, 1.98, 0.36 * s],
      })),
    }),
  },
  giraffe: {
    gait: 'walk',
    beat: 6.4,
    heart: 'chest',
    big: ['^horn', 'h.92+', 't.78+', 't.12+', 'fR3', 'hR2', 'tail4', 'n.55+'],
    lines: [
      ['tail4', 'tail2', 't.02+', 't.16+', 't.40+', 't.62+', 't.80+', 'n.30+', 'n.55+', 'n.80+', 'h.10+', '^hornR', '^horn'],
      ['h.10+', '^hornL'],
      ['h.10+', 'h.48+', 'h.92+', 'h.70-', 'jaw', 'n.72-', 'n.50-', 'n.22-', 't.92-', 't.70-', 't.48-', 't.28-', 'hR1'],
      ['t.80+', 'fR0'],
      ['t.16+', 'hR0'],
      ['t.70-', 'fR2'],
      ['h.10+', '^earR'],
      ['h.10+', '^earL'],
      ...LEGS,
    ],
    extra: S => ({
      horn: ['head', 1.52, 4.98, 0],
      hornR: ['head', 1.55, 4.82, 0.07],
      hornL: ['head', 1.55, 4.82, -0.07],
      earR: ['earR', 1.46, 4.78, 0.28],
      earL: ['earL', 1.46, 4.78, -0.28],
    }),
  },
  horse: {
    gait: 'gallop',
    beat: 3.6,
    heart: 'chest',
    big: ['h.93+', 't.74+', 't.14+', 'fR3', 'fL3', 'hR2', 'hL2', '^earR'],
    lines: [
      [
        't.02+',
        't.14+',
        't.34+',
        't.54+',
        't.74+',
        'n.42+',
        'n.72+',
        'h.08+',
        'h.45+',
        'h.93+',
        'h.70-',
        'jaw',
        'n.66-',
        'n.36-',
        't.92-',
        't.70-',
        't.48-',
        't.26-',
        'hR1',
      ],
      ['t.74+', 'fR0'],
      ['t.14+', 'hR0'],
      ['t.70-', 'fR2'],
      ['h.08+', '^earR'],
      ['h.08+', '^earL'],
      ...LEGS,
    ],
    hair: { mane: 7, tail: 5 },
    extra: S => ({ earR: ['earR', ...S.P('ear', [1.02, 1.88, 0.09])], earL: ['earL', ...S.P('ear', [1.02, 1.88, -0.09])] }),
  },
};
CHART.zebra = { ...CHART.horse, hair: null, extra: () => ({ earR: ['earR', 1.02, 1.9, 0.09], earL: ['earL', 1.02, 1.9, -0.09] }) };
/** the same skin without its tail: the star strands take its place */
function bald(g, rig) {
  const out = new Set(['tail1', 'tail2', 'tail3', 'tail4'].map(n => rig.id(n))),
    I = g.index.array,
    B = g.attributes.aBone.array,
    ix = [];
  for (let i = 0; i < I.length; i += 3) if (!out.has(B[I[i] * 4])) ix.push(I[i], I[i + 1], I[i + 2]);
  const n = new THREE.BufferGeometry();
  for (const k in g.attributes) n.setAttribute(k, g.attributes[k]);
  n.setIndex(ix);
  return n;
}
function both(fn) {
  return { ...fn(1, 'R'), ...fn(-1, 'L') };
}

const HEAD = n =>
  GLSL_RIG(n) +
  `uniform vec4 uAn;uniform float uT,uUnit,uSway;uniform vec2 uRes;attribute vec4 aS;varying vec3 vC;
vec3 sway(vec3 p,float s,float k){float a=s*s*uSway;return p+a*vec3(.10*sin(uT*1.1-s*3.2+k*5.),.16*sin(uT*1.5-s*4.+k*7.)+.05*sin(uT*2.7-s*7.+k*3.),.10*cos(uT*1.3-s*3.+k*4.));}
float h1(float n){return fract(sin(n*91.345)*47453.5);}\n`;

export class Constellation {
  /** size: height in metres. It walks a circle of `distance` metres round the viewer (distance 0: stays where .group is put). angle: where it starts, radians, 0 ahead (-Z), + to the right.
   *  height: metres its feet stand above the viewer. dir: 1 walks to the right, -1 to the left. pace: speed of its steps. tint: [low, middle, high] colours. bright: strength of all light. */
  constructor({
    asset,
    size = 260,
    distance = 900,
    angle = 0,
    height = 20,
    dir = 1,
    pace = 1,
    seed = 1,
    bright = 1,
    dust,
    gait,
    tint = ['#7f6dff', '#ff7ea8', '#ffd98a'],
    follow = true,
  } = {}) {
    const kind = (this.kind = asset.kind),
      ch = CHART[kind] || CHART.zebra,
      rig = (this.rig = asset.rig),
      sp = asset.sp,
      r = rng(seed * 911 + 5),
      Q = quality.tier,
      S = sp.sculpt(rig, 0);
    S.P = (part, p) => (S.mold || sp.mold ? (sp.mold || S.mold).pt(part, p) : p);
    this.clip = gait || ch.gait;
    this.beat = ch.beat / pace;
    this.k = size / asset.height;
    this.distance = distance;
    this.a = angle;
    this.height = height;
    this.dir = dir;
    this.follow = follow;
    this.p = r();
    this.glow = bright;
    this.flash = 0;
    this.stride = rig.clips[this.clip].stride || 0;
    this.group = new THREE.Group();
    this.group.name = 'constellation:' + kind;
    this.group.scale.setScalar(this.k);
    if (distance) this.place(new THREE.Vector3());
    const U = (this.U = {
      ...rig.uniforms(),
      uAn: { value: new THREE.Vector4() },
      uT: G.uTime,
      uUnit: { value: size * 0.3 },
      uSway: { value: 1 },
      uRes: { value: new THREE.Vector2(1280, 720) },
      uK: { value: bright },
      uTint: { value: tint.map(c => new THREE.Color(c)) },
      uH: { value: asset.height },
    });
    // nodes. dorsal: the point on the skin along the back (+1) or along the underside (-1)
    const dorsal = (name, t, up) => {
      const at = u => [S.surface(name, clamp(u, 0.01, 0.99), HP), S.surface(name, clamp(u, 0.01, 0.99), -HP)],
        A = at(t),
        m = u => {
          const q = at(u);
          return [(q[0].p[1] + q[1].p[1]) / 2, -(q[0].p[2] + q[1].p[2]) / 2];
        },
        a = m(t - 0.06),
        b = m(t + 0.06),
        dy = b[0] - a[0],
        df = b[1] - a[1],
        w = q => q.p[1] * df + q.p[2] * dy;
      return (w(A[0]) - w(A[1])) * up > 0 ? A[0] : A[1];
    };
    const extra = ch.extra ? ch.extra(S) : {},
      loft = { t: 'trunk', n: 'neck', h: 'head' },
      nodes = new Map(),
      big = new Set(ch.big),
      node = ref => {
        let n = nodes.get(ref);
        if (n) return n;
        let b, p;
        if (ref[0] === '^') {
          const e = extra[ref.slice(1)];
          b = e[0];
          p = [e[3], e[2], -e[1]];
        } else if (ref[0] === '@') {
          const s = ref[2],
            J = sp.J,
            q = ref[1] === 'f' ? J.fore : J.hind,
            e = q[q.length - 1];
          b = ref[1] + s + (q.length - 2);
          p = [(s === 'R' ? 1 : -1) * e[2], 0.01, -e[0]];
        } else if (/^[tnh]\./.test(ref)) {
          const q = dorsal(loft[ref[0]], +ref.slice(1, -1), ref.endsWith('+') ? 1 : -1);
          p = q.p;
          b = q.bones.slice().sort((x, y) => y[1] - x[1])[0][0];
        } else {
          b = ref;
          const e = rig.at(ref);
          p = [...e];
        }
        n = { p, b: rig.id(b), sway: 0, s: big.has(ref) ? r.range(2.1, 2.7) : r.range(0.75, 1.45), seed: r() };
        if (n.b < 0) throw new Error('chart: no bone ' + b);
        nodes.set(ref, n);
        return n;
      };
    const segs = [];
    for (const L of ch.lines)
      for (let i = 1; i < L.length; i++) {
        const a = node(L[i - 1]),
          b = node(L[i]);
        segs.push([a, b]);
      }
    // flowing hair: strands of stars that stream behind
    if (ch.hair) {
      const strand = (bone, p, n, len, rise, w) => {
        let prev = null;
        for (let i = 0; i <= n; i++) {
          const s = i / n,
            q = {
              p: [p[0] + w * s, p[1] + rise * s - 0.22 * s * s, p[2] + len * s],
              b: rig.id(bone),
              sway: s,
              s: i ? r.range(0.5, 1.1) * (1.2 - s * 0.5) : 0.8,
              seed: r(),
            };
          nodes.set('hair' + nodes.size, q);
          if (prev) segs.push([prev, q]);
          prev = q;
        }
      };
      for (let i = 0; i < ch.hair.mane; i++) {
        const t = i / (ch.hair.mane - 1),
          c = dorsal('neck', 0.1 + t * 0.86, 1);
        strand(c.bones.slice().sort((x, y) => y[1] - x[1])[0][0], c.p, 4, 0.42 + 0.16 * r(), 0.1 + 0.1 * r(), (r() - 0.5) * 0.3);
      }
      for (let i = 0; i < ch.hair.tail; i++) {
        const e = rig.at('tail1');
        strand('tail1', [e[0], e[1] - 0.01 * i, e[2]], 6, 0.85 + 0.4 * r(), -0.1 + 0.11 * i, (r() - 0.5) * 0.35);
      }
    }
    this.nodes = [...nodes.values()];
    const add = o => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: true, uniforms: U, ...o });
    // stars: small quads with a hot heart, a halo and four thin rays
    {
      const n = this.nodes.length,
        g = this.quads(n, i => {
          const q = this.nodes[i];
          return { A: q.p, b: [q.b, q.b, 0, 0], w: [0, 0, q.sway, q.seed], s: q.s };
        });
      this.stars = this.mesh(
        g,
        new THREE.ShaderMaterial(
          add({
            vertexShader:
              HEAD(rig.n) +
              `varying vec2 vQ;varying float vS;void main(){vec3 p=vec3(0.),n=vec3(0.);rigBone(aBone.x,uAn,1.,position,vec3(0.,1.,0.),p,n);p=sway(p,aWgt.z,aWgt.w);vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.);float tw=.78+.22*sin(uT*(1.2+2.4*aWgt.w)+aWgt.w*40.)+.10*sin(uT*7.+aWgt.w*90.);vS=aS.z;float px=clamp(aS.z*uUnit*.105/max(1.,-c.w*-1.)*projectionMatrix[1][1]*uRes.y*.5,2.6,64.)*(.9+.1*tw);vQ=aS.xy;c.xy+=aS.xy*px*2./uRes*c.w;gl_Position=c;vC=mix(vec3(1.),aS.w<.5?vec3(1.,.86,.62):vec3(.76,.84,1.),.55)*tw;}`,
            fragmentShader: `varying vec2 vQ;varying float vS;varying vec3 vC;uniform float uK;void main(){float r=length(vQ);if(r>1.)discard;float core=exp(-r*r*70.),halo=exp(-r*r*9.)*.16,ray=(exp(-abs(vQ.x)*46.)*exp(-abs(vQ.y)*4.2)+exp(-abs(vQ.y)*46.)*exp(-abs(vQ.x)*4.2))*smoothstep(1.4,2.2,vS)*.8;float e=1.-smoothstep(.75,1.,r);gl_FragColor=vec4(vC*(core*5.+halo+ray)*e*uK,1.);\n#include <colorspace_fragment>\n}`,
          }),
        ),
        3,
      );
    }
    // hairlines, brighter near the stars, with a slow glint travelling along
    {
      const m = segs.length,
        g = this.quads(m, i => {
          const [a, b] = segs[i];
          return {
            A: a.p,
            B: b.p,
            b: [a.b, b.b, a.sway, b.sway],
            w: [Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]), 0, a.seed, b.seed],
            s: r(),
          };
        });
      this.lines = this.mesh(
        g,
        new THREE.ShaderMaterial(
          add({
            vertexShader:
              HEAD(rig.n) +
              `attribute vec3 aB;varying vec3 vL;void main(){vec3 a=vec3(0.),b=vec3(0.),n=vec3(0.);rigBone(aBone.x,uAn,1.,position,n,a,n);rigBone(aBone.y,uAn,1.,aB,n,b,n);a=sway(a,aBone.z,aWgt.z);b=sway(b,aBone.w,aWgt.w);mat4 M=projectionMatrix*modelViewMatrix;vec4 A=M*vec4(a,1.),B=M*vec4(b,1.);vec2 d=(B.xy/B.w-A.xy/A.w)*uRes;d=length(d)>1e-3?normalize(d):vec2(1.,0.);vec4 c=aS.x>0.?B:A;c.xy+=vec2(-d.y,d.x)*aS.y*2.4/uRes*c.w;gl_Position=c;vL=vec3(aS.x*.5+.5,aS.y,aS.z);vC=vec3(.72,.80,1.);}`,
            fragmentShader: `varying vec3 vL,vC;uniform float uK,uT;void main(){float w=exp(-vL.y*vL.y*5.),e=abs(vL.x-.5)*2.,g=fract(uT*.13+vL.z*7.),gl=exp(-((vL.x-g*1.6+.3)*9.)*((vL.x-g*1.6+.3)*9.));gl_FragColor=vec4(mix(vC,vec3(1.,.85,.6),gl)*w*(.16+.34*pow(e,3.)+gl*.75)*uK,1.);\n#include <colorspace_fragment>\n}`,
          }),
        ),
        2,
      );
    }
    // star dust on the skin, thickest where the skin turns away from the eye
    {
      const geo = (this.skin = ch.hair ? bald(asset.lods[0], rig) : asset.lods[0]),
        N = dust ?? { low: 900, medium: 1700, high: 2800, ultra: 4200 }[Q] ?? 2800,
        P = geo.attributes.position.array,
        B = geo.attributes.aBone.array,
        W = geo.attributes.aWgt.array,
        No = geo.attributes.normal.array,
        I = geo.index.array,
        T = I.length / 3,
        cum = new Float32Array(T);
      let sum = 0;
      const A = new THREE.Vector3(),
        E = new THREE.Vector3(),
        F = new THREE.Vector3();
      for (let t = 0; t < T; t++) {
        const [a, b, c] = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3];
        A.set(P[a], P[a + 1], P[a + 2]);
        E.set(P[b], P[b + 1], P[b + 2]).sub(A);
        F.set(P[c], P[c + 1], P[c + 2]).sub(A);
        sum += E.cross(F).length();
        cum[t] = sum;
      }
      const pos = new Float32Array(N * 3),
        nor = new Float32Array(N * 3),
        bo = new Uint8Array(N * 4),
        wg = new Float32Array(N * 4),
        s = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) {
        const x = r() * sum;
        let lo = 0,
          hi = T - 1;
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          cum[m] < x ? (lo = m + 1) : (hi = m);
        }
        let u = r(),
          v = r();
        if (u + v > 1) {
          u = 1 - u;
          v = 1 - v;
        }
        const w = 1 - u - v,
          V = [I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2]],
          k = [w, u, v];
        for (let j = 0; j < 3; j++) {
          pos[i * 3 + j] = P[V[0] * 3 + j] * w + P[V[1] * 3 + j] * u + P[V[2] * 3 + j] * v;
          nor[i * 3 + j] = No[V[0] * 3 + j] * w + No[V[1] * 3 + j] * u + No[V[2] * 3 + j] * v;
        }
        const best = V[k.indexOf(Math.max(w, u, v))];
        for (let j = 0; j < 4; j++) {
          bo[i * 4 + j] = j < 3 ? B[best * 4 + j] : 0;
          wg[i * 4 + j] = j < 2 ? W[best * 4 + j] : 0;
        }
        const q = r();
        s[i * 4] = q < 0.035 ? r.range(2.6, 3.8) : r.range(1.1, 2.1);
        s[i * 4 + 1] = r();
        s[i * 4 + 2] = r();
        s[i * 4 + 3] = q < 0.035 ? 1 : r.range(0.25, 0.8);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('aBone', new THREE.BufferAttribute(bo, 4));
      g.setAttribute('aWgt', new THREE.BufferAttribute(wg, 4));
      g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
      const m = new THREE.ShaderMaterial(
        add({
          vertexShader:
            HEAD(rig.n) +
            `uniform vec3 uTint[3];uniform float uH;void main(){vec3 p=position,n=normal;rigPose(uAn,p,n);p+=n*.02*sin(uT*.6+aS.y*30.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;vec3 e=normalize(-v.xyz),m=normalize(mat3(modelViewMatrix)*n);float f=1.-abs(dot(e,m)),tw=.6+.4*sin(uT*(.7+3.*aS.z)+aS.y*60.);float y=clamp(p.y/uH+.12*(aS.y-.5),0.,1.);vC=mix(mix(uTint[0],uTint[1],smoothstep(.0,.55,y)),uTint[2],smoothstep(.5,1.,y));vC=mix(vC,vec3(1.),.35*aS.w)*aS.w*tw*(.35+3.2*f*f*f);gl_PointSize=max(1.4,aS.x*uRes.y/760.);}`,
          fragmentShader: `varying vec3 vC;uniform float uK;void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q);if(d>.25)discard;gl_FragColor=vec4(vC*(1.-d*3.4)*1.15*uK,1.);\n#include <colorspace_fragment>\n}`,
        }),
      );
      const pts = (this.dust = new THREE.Points(g, m));
      pts.frustumCulled = false;
      pts.renderOrder = 1;
      this.group.add(pts);
    }
    // the body: only its edges catch a little light
    {
      const m = new THREE.ShaderMaterial(
        add({
          vertexShader:
            GLSL_RIG(rig.n) +
            `uniform vec4 uAn;varying vec3 vN,vV,vP;void main(){vec3 p=position,n=normal;rigPose(uAn,p,n);vP=p;vec4 v=modelViewMatrix*vec4(p,1.);vV=-v.xyz;vN=mat3(modelViewMatrix)*n;gl_Position=projectionMatrix*v;}`,
          fragmentShader: `varying vec3 vN,vV,vP;uniform vec3 uTint[3];uniform float uH,uK,uT;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));float y=clamp(vP.y/uH,0.,1.);vec3 c=mix(mix(uTint[0],uTint[1],smoothstep(.0,.55,y)),uTint[2],smoothstep(.5,1.,y));float w=.62+.38*sin(vP.z*2.1+vP.y*3.3+uT*.35)*sin(vP.y*1.7-vP.z*1.3-uT*.22);gl_FragColor=vec4(c*(pow(f,2.6)*.42*w+.014)*uK,1.);\n#include <colorspace_fragment>\n}`,
        }),
      );
      const z = (this.veil = new THREE.ShaderMaterial({
        uniforms: U,
        vertexShader: m.vertexShader,
        fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
        colorWrite: false,
        depthWrite: true,
        transparent: true,
        fog: false,
      }));
      this.mesh(this.skin, z, 5);
      this.body = this.mesh(this.skin, m, 6);
    }
  }
  mesh(g, m, order) {
    const q = new THREE.Mesh(g, m);
    q.frustumCulled = false;
    q.renderOrder = order;
    q.castShadow = q.receiveShadow = false;
    this.group.add(q);
    return q;
  }
  quads(n, f) {
    const pos = new Float32Array(n * 12),
      B = new Float32Array(n * 12),
      bo = new Float32Array(n * 16),
      wg = new Float32Array(n * 16),
      s = new Float32Array(n * 16),
      ix = [];
    for (let i = 0; i < n; i++) {
      const q = f(i);
      for (let c = 0; c < 4; c++) {
        const v = i * 4 + c;
        pos.set(q.A, v * 3);
        if (q.B) B.set(q.B, v * 3);
        bo.set(q.b, v * 4);
        wg.set(q.w, v * 4);
        s.set([c & 1 ? 1 : -1, c & 2 ? 1 : -1, q.s, (q.w[3] * 7.3) % 1], v * 4);
      }
      ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aB', new THREE.BufferAttribute(B, 3));
    g.setAttribute('aBone', new THREE.BufferAttribute(bo, 4));
    g.setAttribute('aWgt', new THREE.BufferAttribute(wg, 4));
    g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
    g.setIndex(ix);
    return g;
  }
  place(c) {
    const d = this.distance,
      g = this.group;
    g.position.set(c.x + Math.sin(this.a) * d, c.y + this.height, c.z - Math.cos(this.a) * d);
    g.rotation.y = -this.a - this.dir * HP;
    g.updateMatrix();
  }
  /** Stop and do something once: play('trumpet') for the elephant, play('graze') or play('look') for all. */
  play(clip) {
    const c = this.rig.clips[clip];
    if (c) this.act = { clip, u: 0, d: Math.max(5, c.seconds * 2.4) };
  }
  /** 0 dark .. 1 full: let it fade in when it is noticed */
  setGlow(v) {
    this.glow = v;
    this.group.visible = v > 0.002;
  }
  /** The horn reaches the stars too: the elephant lifts its trunk, the others turn their heads, and all of them shine for a moment. */
  horn() {
    if (!this.act) this.play(this.rig.clips.trumpet ? 'trumpet' : 'look');
    this.flash = 1;
  }
  update(dt, t, cameras) {
    const { U, rig } = this,
      cam = Array.isArray(cameras) ? cameras[0] : cameras;
    this.flash = Math.max(0, this.flash - dt * 0.4);
    U.uK.value = this.glow * (1 + 0.8 * this.flash * this.flash);
    const an = U.uAn.value,
      act = this.act;
    let go = 1;
    if (act) {
      act.u += dt / act.d;
      const w = sm(0, 0.16, act.u) * (1 - sm(0.84, 1, act.u));
      an.y = rig.frame(act.clip, clamp(act.u, 0, 0.999));
      an.z = w;
      go = 1 - w;
      if (act.u >= 1) this.act = null;
    } else an.y = an.z = 0;
    this.p = (this.p + (dt / this.beat) * go) % 1;
    an.x = rig.frame(this.clip, this.p);
    const v = cam?.viewport;
    U.uRes.value.set(v?.z || (typeof innerWidth === 'number' ? innerWidth : 1280), v?.w || (typeof innerHeight === 'number' ? innerHeight : 720));
    if (cam && !v) U.uRes.value.x = U.uRes.value.y * (cam.aspect || 1.7);
    if (this.distance) {
      this.a += ((this.dir * this.stride * this.k) / this.beat / this.distance) * dt * go;
      if (cam && this.follow) {
        this.c ||= new THREE.Vector3();
        this.c.setFromMatrixPosition(cam.matrixWorld);
      }
      this.place(this.c || (this.c = new THREE.Vector3()));
    }
  }
  info() {
    return {
      stars: this.nodes.length,
      lines: this.lines.geometry.index.count / 6,
      dust: this.dust.geometry.attributes.position.count,
      triangles: (this.stars.geometry.index.count + this.lines.geometry.index.count + this.body.geometry.index.count) / 3,
      calls: 5,
    };
  }
  dispose() {
    for (const m of [this.stars, this.lines, this.dust, this.body]) {
      m.material.dispose();
      if (m !== this.body) m.geometry.dispose();
    }
    this.veil.dispose();
  }
}
