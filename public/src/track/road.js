// The road surface: one mesh in chunks, and a shader that paints everything on it in metres (asphalt, cobbles, murram, water, snow, ice, lines, kerbs, wear, puddles).
import * as THREE from 'three';
import { patch, GLSL_NOISE, GLSL_REFLECT, G } from '../render/shared.js';
import { SURF_NAMES } from './track.js';
import { mod, smooth } from '../core/math.js';
import { quality } from '../core/quality.js';

export const COL = {
  asphalt: '#3c3d42',
  cobble: '#a99a86',
  dirt: '#a8431f',
  gravel: '#9a8a76',
  sand: '#e6cf9f',
  grass: '#8f9a4c',
  water: '#8fb6b8',
  snow: '#e8f0f7',
  ice: '#a9d3e6',
  light: '#2a1f6e',
};
/** style: { colors: {asphalt:'#..',...}, line: '#fff', dash: '#fff'|null, dashLen, kerbA, kerbB, kerbMin (curvature that earns a kerb), wear 0..1, dust 0..1 (loose ground drifting over the edge), stain (what hot springs leave on gravel: tide marks of this colour behind a pale crust), emissive } */
export function buildRoad(track, style = {}, line = null) {
  const group = new THREE.Group();
  group.name = 'road';
  const mat = roadMaterial(style),
    N = track.n,
    step = Math.max(1, Math.round(2 / track.ds)),
    rows = Math.floor(N / step),
    per = 56;
  const cols = i => {
    const L = track.wl[i],
      R = track.wr[i],
      h = track.hw[i],
      k = 0.9,
      ml = Math.max(h + k + 0.1, (h + L) / 2),
      mr = Math.max(h + k + 0.1, (h + R) / 2);
    return [-L - 0.4, -ml, -h - k, -h, -h * 0.66, -h * 0.33, 0, h * 0.33, h * 0.66, h, h + k, mr, R + 0.4];
  };
  const C = 13,
    W = SURF_NAMES.length;
  const weights = (arr, i) => {
    const w = new Float32Array(W);
    for (let k = -3; k <= 3; k++) w[arr[mod(i + k * Math.round(2 / track.ds), N)]] += 1 / 7;
    return w;
  };
  for (let c = 0; c < rows; c += per) {
    const m = Math.min(per, rows - c),
      pos = [],
      nor = [],
      aR = [],
      on = [],
      w1 = [],
      w2 = [],
      ix = [];
    for (let r = 0; r <= m; r++) {
      const i = ((c + r) % rows) * step,
        D = cols(i),
        wr = weights(track.surf, i),
        wo = weights(track.off, i),
        s = (c + r) * step * track.ds,
        ld = line ? line.d(s) : 0;
      for (let k = 0; k < C; k++) {
        const d = D[k],
          out = Math.abs(d) > track.hw[i] + 0.05,
          drop = k === 0 || k === C - 1 ? 0.25 : 0;
        pos.push(
          track.px[i] + track.rx[i] * d - track.ux[i] * drop,
          track.py[i] + track.ry[i] * d - track.uy[i] * drop,
          track.pz[i] + track.rz[i] * d - track.uz[i] * drop,
        );
        nor.push(track.ux[i], track.uy[i], track.uz[i]);
        aR.push(d, s, track.hw[i], track.kh[i] * 100);
        on.push(ld);
        const pick = q => (q === 'road' ? wr : wo);
        const a = wr,
          b = wo;
        w1.push(a[0], a[1], a[2], a[4]);
        w2.push(a[6], a[7], a[8], a[9]);
        on.push(b[4] + b[2] * 0, b[5], b[3], b[7]);
        on.push(b[2], b[6], b[8]);
      }
    }
    for (let r = 0; r < m; r++)
      if (!track.tagged('gap', ((c + r) % rows) * step))
        for (let k = 0; k < C - 1; k++) {
          const a = r * C + k,
            b = a + 1,
            e = a + C,
            f = e + 1;
          ix.push(a, b, e, b, f, e);
        }
    const g = new THREE.BufferGeometry(),
      F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    F('position', pos, 3);
    F('normal', nor, 3);
    F('aR', aR, 4);
    F('aW1', w1, 4);
    F('aW2', w2, 4);
    const O1 = new Float32Array((on.length / 8) * 4),
      O2 = new Float32Array((on.length / 8) * 4);
    for (let q = 0, z = 0; q < on.length; q += 8, z += 4) {
      O1[z] = on[q];
      O1[z + 1] = on[q + 1];
      O1[z + 2] = on[q + 2];
      O1[z + 3] = on[q + 3];
      O2[z] = on[q + 4];
      O2[z + 1] = on[q + 5];
      O2[z + 2] = on[q + 6];
      O2[z + 3] = on[q + 7];
    }
    g.setAttribute('aO1', new THREE.BufferAttribute(O1, 4));
    g.setAttribute('aO2', new THREE.BufferAttribute(O2, 4));
    g.setIndex(ix);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  // ramps: plain painted wedges that match the physics
  for (const r of track.ramps) group.add(rampMesh(track, r, mat, style));
  group.userData.material = mat;
  return group;
}
function rampMesh(track, r, mat, style) {
  const n = 10,
    pos = [],
    ix = [],
    col = [],
    v = new THREE.Vector3(),
    a = new THREE.Color(style.kerbA || '#FFB21A'),
    b = new THREE.Color(style.kerbB || '#17153B');
  const P = (x, d, h) => {
    track.toWorld(r.s + x, r.d + d, h, v);
    pos.push(v.x, v.y, v.z);
  };
  const hw = r.w / 2,
    hh = t => r.h * Math.pow(t, 1.4);
  const push = (c, k) => {
    for (let i = 0; i < k; i++) col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < n; i++) {
    const t0 = i / n,
      t1 = (i + 1) / n,
      x0 = t0 * r.len,
      x1 = t1 * r.len,
      c = i % 2 ? a : b,
      q = pos.length / 3;
    P(x0, -hw, hh(t0) + 0.02);
    P(x0, hw, hh(t0) + 0.02);
    P(x1, hw, hh(t1) + 0.02);
    P(x1, -hw, hh(t1) + 0.02);
    ix.push(q, q + 1, q + 2, q, q + 2, q + 3);
    push(c, 4);
    for (const sd of [-1, 1]) {
      const z = pos.length / 3;
      P(x0, sd * hw, hh(t0) + 0.02);
      P(x1, sd * hw, hh(t1) + 0.02);
      P(x1, sd * hw, -0.2);
      P(x0, sd * hw, -0.2);
      sd < 0 ? ix.push(z, z + 1, z + 2, z, z + 2, z + 3) : ix.push(z, z + 2, z + 1, z, z + 3, z + 2);
      push(b, 4);
    }
  }
  const z = pos.length / 3;
  P(r.len, -hw, r.h + 0.02);
  P(r.len, hw, r.h + 0.02);
  P(r.len, hw, -0.2);
  P(r.len, -hw, -0.2);
  ix.push(z, z + 1, z + 2, z, z + 2, z + 3);
  push(b, 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  const f = g.toNonIndexed();
  f.computeVertexNormals();
  const m = new THREE.Mesh(f, rampMat);
  m.castShadow = m.receiveShadow = true;
  m.name = 'ramp';
  return m;
}
const rampMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });

export function roadMaterial(style = {}) {
  const u = {
    uPuddle: { value: style.puddles ?? 1 },
    uWear: { value: style.wear ?? 0.6 },
    uDust: { value: style.dust ?? 0.5 },
    uKerbMin: { value: (style.kerbMin ?? 0.009) * 100 },
    uKerbA: { value: new THREE.Color(style.kerbA || '#E0221B') },
    uKerbB: { value: new THREE.Color(style.kerbB || '#FFFDF6') },
    uLine: { value: new THREE.Color(style.line || '#f4efe2') },
    uDash: { value: new THREE.Color(style.dash || '#f4efe2') },
    uDashOn: { value: style.dash === null ? 0 : 1 },
    uLineOn: { value: style.line === null ? 0 : 1 },
    uGlow: { value: new THREE.Color(style.glow || '#FFC83D') },
    uStain: { value: new THREE.Color(style.stain || '#c8752f') },
    uStainOn: { value: style.stain ? 1 : 0 },
  };
  const c = { ...COL, ...(style.colors || {}) };
  for (const k in c) u['c_' + k] = { value: new THREE.Color(c[k]) };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  m.userData.u = u;
  m.extensions = { derivatives: true };
  const marks = quality.tier === 'low' ? 1 : 3; // how many sets of tyre marks to look for
  return patch(m, 'road-v8|' + marks, s => {
    Object.assign(s.uniforms, u);
    s.vertexShader =
      'attribute vec4 aR,aW1,aW2,aO1,aO2;varying vec4 vR,vW1,vW2,vO1,vO2;varying vec3 vWp;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position;vR=aR;vW1=aW1;vW2=aW2;vO1=aO1;vO2=aO2;vWp=(modelMatrix*vec4(position,1.)).xyz;',
      );
    s.fragmentShader =
      `varying vec4 vR,vW1,vW2,vO1,vO2;varying vec3 vWp;uniform float uTime,uWet,uPuddle,uWear,uDust,uKerbMin,uDashOn,uLineOn,uStainOn;uniform vec3 uStain,uKerbA,uKerbB,uLine,uDash,uGlow,c_asphalt,c_cobble,c_dirt,c_gravel,c_sand,c_grass,c_water,c_snow,c_ice,c_light;
${GLSL_NOISE}${GLSL_REFLECT}
float gH,gRough,gMirror,gKeepN;vec3 gCol,gEmit;
float sq(float x){return x*x;}
float band(float x,float c,float w){float a=fwidth(x)*.75+1e-4;return smoothstep(c-w-a,c-w+a,x)-smoothstep(c+w-a,c+w+a,x);}
void acc(float w,vec3 c,float r,float h){gCol+=w*c;gRough+=w*r;gH+=w*h;}
` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 float d=vR.x,sm=vR.y,hw=vR.z,ad=abs(d),kap=vR.w;vec2 w=vWp.xz;float ld=vO1.x;float far=length(vWp-cameraPosition);float px=max(fwidth(sm),fwidth(d));float fine=smoothstep(.12,.02,px),mid=smoothstep(.7,.12,px);
 float nA=fbm3(w*.11),nB=vnoise(w*.9),nC=mix(.5,vnoise(w*7.),mid),nD=mix(.5,clamp(.5+(vnoise(mat2(.8,-.6,.6,.8)*w*23.)*.6+vnoise(mat2(.28,.96,-.96,.28)*w*41.)*.4-.5)*2.4,0.,1.),fine);gH=0.;gRough=0.;gCol=vec3(0.);gEmit=vec3(0.);gMirror=0.;
 float jag=(nB-.5)*.9*uDust+(nC-.5)*.35*uDust;float onRoad=1.-smoothstep(-.06,.10+.5*uDust,ad-hw-jag*step(.02,vO1.y+vO2.x+vO2.y+vO2.z+vO1.z+vO1.w));float wear=0.;
 float rub=exp(-sq((d-ld)/1.25))*(.35+.65*smoothstep(.2,1.2,abs(kap)))*uWear;
 if(vW1.x>.004){float a=vW1.x;vec3 c=c_asphalt*(.80+.42*nA+.16*(nC-.5)+.22*(nD-.5))*mix(vec3(1.07,1.,.90),vec3(.93,.99,1.08),nB);
  float split=abs(vnoise(w*.34+3.+.9*vec2(nC,nB))-.5)+.25*smoothstep(.64,.50,vnoise(w*.055+9.)),tar=smoothstep(.016,.006,split)*mid;                         // cracks, filled with tar
  float sk=0.;for(int i=0;i<${marks};i++){float fi=float(i),q=sm/(31.+13.*fi)+fi*.37,id=floor(q),u=q-id,bend=smoothstep(.25,1.2,abs(kap)),h=hash21(vec2(id,fi+5.)),h2=hash21(vec2(id,fi+23.));   // tyre marks: scattered on the straights, crowded in the bends, running wide
   float off=(h2-.5)*(7.-4.*bend)-sign(kap)*2.4*u*u*bend+(h-.5)*2.*u;sk=max(sk,step(h,.34+.62*bend)*band(abs(d-ld-off),.79,.13)*smoothstep(0.,.10,u)*smoothstep(1.,.45,u));}
  sk*=(.45+.55*nC)*min(1.,uWear*1.6);vec2 cell=vec2(floor(sm/19.),floor((d+20.)/3.6));float hp=hash21(cell+3.);if(hp>.80){vec2 q=vec2(fract(sm/19.),fract((d+20.)/3.6));float m=step(.06,q.x)*step(q.x,.3+.6*hash21(cell))*step(.06,q.y)*step(q.y,.94);c*=1.-(.13+.12*hash21(cell+7.))*m;}
  c*=(1.-.34*rub)*(1.-.58*sk)*(1.-.40*tar);float line=0.;line=max(line,uLineOn*band(ad,hw-.42,.085));float dash=uDashOn*band(d,0.,.085)*smoothstep(0.,.03,fract(sm/9.))*smoothstep(.40,.37,fract(sm/9.));wear=smoothstep(.62,.30,nB*.55+nC*.45)*.75*uWear;c=mix(c,uLine,line*(1.-wear));c=mix(c,uDash,dash*(1.-wear));acc(a,c,.84-.24*rub-.20*sk-.30*tar-.12*line,(nC*.35+nD*.4)*.010*(1.-.5*rub)*(1.-tar));}
 if(vW1.y>.004){vec2 q=vec2(d*3.4,sm*2.5);q.x+=.5*mod(floor(q.y),2.);vec2 id=floor(q),f=fract(q)-.5;float st=smoothstep(.5,.36,max(abs(f.x),abs(f.y)));st=mix(.8,st,mid);float hv=mix(.5,hash21(id),mid);vec3 c=c_cobble*(.66+.42*hv+.25*(nA-.5))*mix(.62,1.,st)*(1.-.18*rub);acc(vW1.y,c,mix(.95,.62,st),st*.020*mid);}
 if(vW1.z>.004){                                                                                        // murram: red earth that a hundred cars have driven over
  float run=vnoise(vec2(sm*.021,3.5))-.5,a1=abs(d-ld),a2=abs(d-ld-2.9-2.6*run),a3=abs(d-ld+2.7-3.*run);
  float rut=exp(-sq((a1-.86)/.30)),old=max(exp(-sq((a2-.80)/.24)),exp(-sq((a3-.80)/.24)))*smoothstep(.34,.60,vnoise(vec2(sm*.035,11.5)));   // the line everybody takes, and two that wander beside it
  float worn=max(rut,.62*old),lip=max(exp(-sq((a1-1.44)/.22)),exp(-sq(a1/.34)));                   // packed hard where the wheels run, loose on either side
  float heap=smoothstep(.48,.76,.62*vnoise(vec2(sm*.15,d*.85+2.5))+.38*nB)*(1.-worn);                     // dust in long heaps
  float near=smoothstep(.17,.05,px),comb=(mix(0.,sin(sm*8.6+4.*nB+d*.5),near)*.5+.5)*smoothstep(.46,.68,vnoise(vec2(sm*.045,d*.20+31.5)));   // corrugation, as on every road like this
  float tread=(mix(0.,sin(sm*29.+6.*abs(fract((d-ld)*2.4)-.5)),fine)*.5+.5)*worn;
  vec3 c=c_dirt*(.72+.40*nA+.20*(nC-.5)+.14*(nD-.5));c*=1.-.26*worn;c=mix(c,c*1.34+vec3(.050,.030,.016),clamp(heap*.8+lip*.32*uDust+.10,0.,1.));c*=1.-.13*comb-.12*tread;
  float h=(nB*.42+nC*.30+heap*.65+lip*.45-worn*.75+comb*.60+tread*.10)*.05;${
    marks > 1
      ? `
  vec2 cell=w*2.2,id=floor(cell);float pick=hash21(id+.5);if(fine>0.&&pick<.05+.30*clamp(lip*.5+heap*.7+smoothstep(hw*.55,hw,ad),0.,1.)*(1.-worn)){   // loose stones: few where cars run, more in the dust and along the edges
   float a=6.283*hash21(id+19.5),big=fract(pick*97.),r=.045+.12*big*big;vec2 q=fract(cell)-.5-(vec2(hash21(id+7.5),hash21(id+13.5))-.5)*.55;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q*vec2(1.,1.4);
   float e=length(q)*(1.+.10*sin(3.*atan(q.y,q.x)+a)+.05*sin(5.*atan(q.y,q.x))),st=smoothstep(r,r*.70,e)*fine;c=mix(c,mix(c_dirt*.62,c_dirt*1.02+vec3(.050,.046,.044),fract(pick*41.)),st);h+=st*sqrt(max(0.,1.-e*e/(r*r)))*r*.30;}`
      : ''
  }
  acc(vW1.z,c,.95-.18*worn,h);}
 if(vW1.w>.004){float rp=sin((sm+nB*1.6)*3.2+d*.7)*.5+.5;acc(vW1.w,c_sand*(.86+.26*nA+.10*rp*mid),.96,(rp*.4+nC*.4)*.03);}
 if(vW2.x>.004){float t=uTime;float r1=vnoise(w*1.1+vec2(t*.5,t*.35)),r2=vnoise(w*2.7-vec2(t*.7,-t*.4)),r3=vnoise(w*6.3+vec2(t*1.1,t*.9));acc(vW2.x,c_water*(.42+.18*nA),.045,(r1*.55+r2*.30+r3*.15*mid)*.055);gMirror+=vW2.x;}
 if(vW2.y>.004){float rut=exp(-sq((abs(d-ld)-.86)/.42));float sp=step(.985,hash21(floor(w*28.)))*fine;vec3 c=c_snow*(.86+.20*nA);c=mix(c,c*vec3(.80,.88,.97),rut*.55);acc(vW2.y,c+sp*.5,.72-.2*rut,(nB*.5+nC*.4-rut*.4)*.035);}
 if(vW2.z>.004){float cr=1.-smoothstep(0.,.035,abs(vnoise(w*.55+nB*.4)-.5));float c2=1.-smoothstep(0.,.03,abs(vnoise(w*1.7+4.)-.5));vec3 c=mix(c_ice*(.45+.35*nA),vec3(.92,.97,1.),clamp(cr*.65+c2*.3*mid+smoothstep(.62,.8,nA)*.5,0.,1.));acc(vW2.z,c,.07+.35*smoothstep(.6,.8,nA),nB*.004);gMirror+=vW2.z*.55;}
 if(vW2.w>.004){float gr=max(band(fract(sm/6.),.5,.012),band(fract(d/2.),.5,.02));acc(vW2.w,c_light*.5,.25,0.);gEmit+=vW2.w*(c_light*.7+uGlow*(gr*.5+1.6*band(ad,hw-.3,.12)));gMirror+=vW2.w*.25;}
 {float gv=1.-dot(vW1,vec4(1.))-dot(vW2,vec4(1.));if(gv>.004){                                       // gravel (and grass): whatever the eight weights above leave over
  float a1=abs(d-ld),run=vnoise(vec2(sm*.03,7.5))-.5,ped=mix(.5,vnoise(w*5.),mid);
  float rut=exp(-sq((a1-.86)/.36)),old=exp(-sq((abs(d-ld+2.9+2.4*run)-.8)/.28))*smoothstep(.34,.6,vnoise(vec2(sm*.04,3.5))),worn=max(rut,.6*old);   // packed hard and dark where the wheels run
  float heap=max(exp(-sq(a1/.34)),smoothstep(hw-1.5,hw-.25,ad))*(1.-worn);                              // loose stones on the crown and thrown out to the edges
  vec3 c=c_gravel*(.86+.2*nA+.24*(ped-.5)+(.2+.3*heap)*(nD-.5));c*=1.-.27*worn;c=mix(c,c*1.1+.025,heap*.7);float h=(ped*(1.-.6*worn)+heap*.9-worn*.7)*.022;
  vec2 cell=w*3.1,id=floor(cell);float pick=hash21(id+.5);if(fine>0.&&pick<.20+.50*heap){                 // the stones themselves, thick where they lie loose
   float a=6.283*hash21(id+19.5),big=fract(pick*97.),r=.07+.15*big*big;vec2 q=fract(cell)-.5-(vec2(hash21(id+7.5),hash21(id+13.5))-.5)*.5;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q*vec2(1.,1.35);
   float e=length(q)*(1.+.10*sin(3.*atan(q.y,q.x)+a)),st=smoothstep(r,r*.72,e)*fine;c=mix(c,mix(c_gravel*.58,c_gravel*1.16+.03,fract(pick*41.)),st);h+=st*sqrt(max(0.,1.-e*e/(r*r)))*r*.12;}
  float wet=0.;if(uStainOn>0.){                                                                          // where warm water has run over the road and dried again: a pale crust, and behind it a tide of colour that fades out
   float v=vnoise(w*vec2(.052,.047)+21.)+.05*(nB-.5)+.03*(nC-.5)-.52,tide=smoothstep(-.17,-.01,v)*step(v,0.),crust=smoothstep(.028,.006,abs(v-.004));wet=smoothstep(.02,.13,v);
   c=mix(c,uStain*(.62+.5*nA+.3*(nC-.5)),tide*tide*.8*(1.-.35*worn));c=mix(c,vec3(.90,.83,.77)*(.8+.4*nC),crust*.75*(1.-.4*worn));c*=1.-.15*wet;h*=1.-.6*wet;}
  acc(gv,c,.95-.2*worn-.62*wet,h);}}
 vec3 rc=gCol;float rr=gRough,rh=gH;vec3 re=gEmit;float rm=gMirror;gCol=vec3(0.);gRough=0.;gH=0.;gMirror=0.;
 if(vO1.y>.004){float rp=sin((sm+nB*2.)*2.6+d*1.3)*.5+.5;acc(vO1.y,c_sand*(.86+.26*nA+.09*rp*mid),.97,(rp*.4+nC*.5)*.035);}
 if(vO1.z>.004){float bl=vnoise(w*vec2(9.,5.));vec3 c=mix(c_grass*.74,c_grass*1.22,nA*.6+mix(.5,bl,mid)*.5);acc(vO1.z,c,.95,(nB*.5+bl*.5*mid)*.05);}
 if(vO1.w>.004){float ped=vnoise(w*5.);acc(vO1.w,c_gravel*(.72+.35*nA+.35*(mix(.5,ped,mid)-.5)+.2*(nD-.5)),.95,mix(.5,ped,mid)*.04);}
 if(vO2.x>.004){float sp=step(.985,hash21(floor(w*28.)))*fine;acc(vO2.x,c_snow*(.92+.14*nA)+sp*.5,.8,(nB*.6+nC*.3)*.06);}
 if(vO2.y>.004)acc(vO2.y,c_dirt*(.74+.5*nA+.2*(nC-.5)),.96,(nB*.5+nC*.4)*.05);
 if(vO2.z>.004){float t=uTime;acc(vO2.z,c_water*(.40+.18*nA),.05,(vnoise(w*1.1+vec2(t*.5,t*.35))*.6+vnoise(w*2.7-vec2(t*.7,-t*.4))*.4)*.05);gMirror+=vO2.z;}
 if(vO2.w>.004){acc(vO2.w,c_ice*(.6+.4*nA),.12,nB*.01);gMirror+=vO2.w*.4;}
 float os=vO1.y+vO1.z+vO1.w+vO2.x+vO2.y+vO2.z+vO2.w;if(os<.01){gCol=rc*.6;gRough=rr;}
 // what the wind has carried in from the verge lies on hard roads in long tongues
 float hard=vW1.x+.5*vW1.y,reach=uDust*3.4*smoothstep(.46,.80,vnoise(vec2(sm*.043,step(0.,d)*9.+2.)))*(.45+1.1*nB)*step(.01,vO1.y+vO1.z+vO1.w+vO2.x+vO2.y);
 if(reach*hard>.01){float film=1.-smoothstep(-.4,reach,hw-ad);film=smoothstep(.10,.72,film*(.55+.9*mix(.5,nC,mid))+film*film*.35);onRoad*=1.-.86*film*hard;}
 vec3 col=mix(gCol,rc,onRoad);float rgh=mix(gRough,rr,onRoad),hh=mix(gH+.02,rh,onRoad);float mir=mix(gMirror,rm,onRoad);gEmit=re*onRoad;
 float kerbS=smoothstep(uKerbMin,uKerbMin*1.35,abs(kap))*(vW1.x+vW1.y);if(kerbS>.01){float kb=smoothstep(hw-.02,hw+.02,ad)*(1.-smoothstep(hw+.84,hw+.90,ad))*kerbS;float stp=smoothstep(-.06,.06,sin(sm*2.6));vec3 kc=mix(uKerbA,uKerbB,stp)*(.80+.25*nA)*(1.-.25*uWear*nC);col=mix(col,kc,kb);rgh=mix(rgh,.62,kb);hh=mix(hh,.05*smoothstep(hw,hw+.45,ad),kb);}
 float pud=0.;if(uWet>.01){float lvl=fbm3(w*.21+7.);pud=smoothstep(.54,.60,lvl+uWet*.13)*uPuddle*(1.-vW2.x);col*=mix(1.,.50,uWet*(vW1.x+vW1.y+vW1.z));rgh=mix(rgh,.20,uWet*.85);rgh=mix(rgh,.03,pud*uWet);hh*=1.-pud*uWet;mir=max(mir,uWet*(.34+.66*pud));}
 diffuseColor.rgb=col;gRough=rgh;gH=hh;gMirror=mir;gKeepN=1.-pud*uWet;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRough,.03,1.);')
        .replace(
          '#include <normal_fragment_maps>',
          `{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gN=sign(dt)*(hx*r1+hy*r2);normal=normalize((abs(dt)+1e-9)*normal-gN*smoothstep(140.,20.,far));}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `totalEmissiveRadiance+=gEmit;if(uReflOn>0.&&gMirror>.01){vec3 V=normalize(vViewPosition);float fr=pow(1.-max(dot(normal,V),0.),4.);vec3 nw=(vec4(normal,0.)*viewMatrix).xyz;vec3 rf=planarReflection(vWp,nw.xz*.09);totalEmissiveRadiance+=rf*gMirror*uReflOn*(.10+.90*fr);diffuseColor.rgb*=1.-.75*gMirror*uReflOn*fr;}`,
        );
  });
}
