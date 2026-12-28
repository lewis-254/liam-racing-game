// The Sunbird. Two wings of glass and fire that open from the car's flanks: about sixty feathers a side in five overlapping rows, posed by a small bird skeleton,
// each one leaded into panes with light running through them and flame coming off the edge. All wings of all cars are one draw call; the tail streamers are another.
import * as THREE from 'three';
import { Batch, VS, FS, fxMaterial, fxMesh, stripGeo, rnd, rr, r1 } from './common.js';
import { noiseTexture } from './atlas.js';
import { sat, smooth, lerp, damp, DEG } from '../core/math.js';

// Rows from the long flight feathers forward to the small scales at the leading edge. t: where they sit along the arm (0 shoulder, 1 fingertip).
const ROWS = [
  { n: 9, t: [1, 0.63], len: [2.15, 2.5, 1.75], w: 0.18, lift: 0 },
  { n: 8, t: [0.58, 0.05], len: [1.55, 1.3, 0.95], w: 0.205, lift: 0.03 },
  { n: 13, t: [0.98, 0.05], len: [1.0, 0.84, 0.6], w: 0.165, lift: 0.06 },
  { n: 12, t: [0.95, 0.04], len: [0.54, 0.5, 0.4], w: 0.13, lift: 0.09 },
  { n: 12, t: [0.92, 0.03], len: [0.3, 0.29, 0.26], w: 0.098, lift: 0.12 },
];
const FEATHERS = [];
ROWS.forEach((R, row) => {
  for (let i = 0; i < R.n; i++) {
    const f = i / (R.n - 1),
      t = lerp(R.t[0], R.t[1], f),
      len = f < 0.5 ? lerp(R.len[0], R.len[1], f * 2) : lerp(R.len[1], R.len[2], f * 2 - 1);
    FEATHERS.push({ row, t, len, w: R.w, lift: R.lift, delay: 0.1 + t * 0.22 + (4 - row) * 0.035, seed: ((i * 0.618034 + row * 0.37) % 1) * 0.98 });
  }
});
export const N = FEATHERS.length;

const WING_VS = `
attribute vec4 a0,a1,a2,a3,a4;varying vec2 vUv;varying vec4 vA,vB,vFog;varying float vNV,vW;
void main(){float row=floor(a2.w),sd=fract(a2.w);if(a4.x<=0.||a4.y>=1.)CULL float g=clamp(a4.x,0.,1.);float ext=row<1.5?1.26:1.16,wide=1.75;float v=position.y*ext-.02,u=position.x*wide;float L=a0.w*mix(.35,1.,g),W=a1.w*mix(.55,1.,g);
 vec3 D=a1.xyz,S=a2.xyz,N=cross(D,S);float fl=sin(uT*17.+sd*40.+v*5.)*.012*v*v+sin(uT*7.3+sd*21.-v*3.)*.02*v*v;
 vec3 p=a0.xyz+(D*v+a3.xyz*v*v+(N+S*.6)*fl)*L+S*u*W-N*u*u*W*.13;
 vec4 mv=viewMatrix*vec4(p,1.);vec3 ray=p-cameraPosition;float d=length(ray);vNV=dot(normalize(cross(D+2.*a3.xyz*v,S)),ray/d);
 vUv=vec2(u,v);vA=vec4(row,sd,a4.x,a4.y);vB=vec4(a4.z*smoothstep(1.2,3.6,d),abs(a3.w),a4.w,L/W);vW=W;vFog=airFog(p);gl_Position=projectionMatrix*mv;}`;
const GLASS = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
/* Stained glass. Jewel green at the leading edge, then gold, amber, vermilion, and crimson at the fingertips. */
vec3 glass(float row,float v,float h){vec3 gold=vec3(1.,.47,.035),amber=vec3(1.,.21,.012),red=vec3(.86,.05,.012),crim=vec3(.62,.012,.04);v+=(h-.5)*.2;
 if(row<.5){vec3 c=mix(gold,amber,smoothstep(.16,.4,v));c=mix(c,red,smoothstep(.46,.72,v));return mix(c,crim,smoothstep(.76,.95,v));}
 if(row<1.5){vec3 c=mix(gold,amber,smoothstep(.2,.5,v));return mix(c,red,smoothstep(.55,.95,v));}
 if(row<2.5)return mix(mix(gold,amber,.55),red,smoothstep(.35,1.,v)*.75+(h-.5)*.3);
 if(row<3.5)return mix(gold,amber,(h-.35)*.8);
 return mix(vec3(.0,.2,.13),vec3(.0,.1,.2),h);}`;
const WING_FS = `
uniform sampler2D uNz;uniform float uGlass;varying vec2 vUv;varying vec4 vA,vB,vFog;varying float vNV,vW;${GLASS}
void main(){float row=vA.x,sd=vA.y,v=vUv.y,u=vUv.x,lum=vB.x;if(v<0.)discard;
 float lead=u>0.?1.:0.;float ua=abs(u)*(row<1.5?mix(.94,1.2,lead):1.);
 // outline: a blade for the long feathers, a scale for the short ones
 float k=row<.5?.66:row<1.5?.6:.42;float w=mix(row<1.5?.5:.72,1.,smoothstep(0.,.34,v))*sqrt(max(0.,1.-pwr(max(v-k,0.)/(1.-k),2.2)));
 float dx=ua-w;float body=v<1.?smoothstep(.5,-.5,dx/max(fwidth(ua)*1.2,1e-4)):0.;
 vec4 fn=texture2D(uNz,vec2(u*.16+sd*3.,v*.55-uT*1.15+sd)),fm=texture2D(uNz,vec2(u*.34+sd,v*1.2-uT*2.1));float fire=fn.r*.65+fm.g*.35;
 // opening and burning off, both eat along the feather with a hot front
 float front=vA.z*1.45-v-(fire-.5)*.3;if(front<0.)discard;float burn=vA.w*2.15-(1.-v)*.75-fire*.95-(1.-vB.y)*.35+.02;if(burn>.06&&vA.w>0.)discard;
 float left=vA.w>0.?smoothstep(.06,-.02,burn):1.,char=vA.w>0.?smoothstep(-.3,-.02,burn):0.;                      // the glass darkens, then its edge glows and goes
 float seam=exp(-front*9.)*step(vA.z,.98);
 // panes
 float n=row<.5?6.2:row<1.5?4.3:row<2.5?2.7:1.7;float rel=ua/max(w,.05);float ch=v*n-ua*.95;float id=floor(ch),fr=fract(ch);float h=h21(vec2(id+lead*17.,floor(sd*97.)+row*7.));
 float px=fwidth(ch)*.75+.001,lw=.045;float came=1.-smoothstep(lw,lw+px*1.6,min(fr,1.-fr));came*=1.-smoothstep(.35,1.1,px);if(row>1.5)came*=row<2.5?.5:0.;
 float shaft=1.-smoothstep(.045*(1.15-v),.045*(1.15-v)+fwidth(u)*1.4,abs(u));shaft*=(1.-smoothstep(.86,.95,v))*(row<1.5?1.:row<2.5?.6:0.);
 float rim=smoothstep(.1+fwidth(ua)*1.3,.03,w-ua)*body;
 // light walks out along the arm and down every feather, pane by pane
 float vq=clamp((id+.5+ua*.95)/n,0.,1.);float s=vB.y*1.5+vq*.8;float p1=fract(s*.62-uT*.62),p2=fract(s*.62-uT*.62+.46);float pulse=exp(-sqr(p1-.5)*170.)+.55*exp(-sqr(p2-.5)*300.);
 vec3 c=glass(row,vq*.96,h);float lumi=(.62+.6*h+vB.z*.25)*mix(1.3,.62,rel*rel);vec3 e=mix(c*lumi*.95,mix(vec3(1.,.5,.07),vec3(1.,.72,.24),h)*2.5,min(pulse,1.)*.7);
 if(row>3.5)e=c*(1.+1.2*pulse)+vec3(.04,.62,.36)*sqr(max(0.,1.-length(vec2(u*1.1+.3,(v-.66)*2.6))))*(.7+1.2*pulse);
 e=mix(e,vec3(.05,.006,.008),came*.94);
 // the egg: a small sun leaded into the end of every long feather
 if(row<1.5){float r=length(vec2(u*1.05,(v-.79)*vB.w*(v<.79?.88:1.05)))/(row<.5?.5:.46);float ed=fwidth(r)*1.2+.01;float yolk=1.-smoothstep(.55,.55+ed,r),ring=1.-smoothstep(.86,.86+ed,r);e=mix(e,vec3(.07,.006,.012),ring*.92);e=mix(e,mix(vec3(1.,.46,.03),vec3(1.,.76,.26),smoothstep(.5,.0,r))*(1.05+1.5*pulse),yolk);came*=1.-ring;shaft*=1.-ring;}
 vec3 hot=vec3(1.,.66,.2);e=mix(e,hot*(1.1+2.*pulse),shaft*.85);e=mix(e,(row>3.5?vec3(1.,.6,.14):mix(vec3(1.,.5,.07),c,.35))*(1.05+1.4*pulse),rim*.85);
 float cover=mix(mix(.62,.9,smoothstep(.25,.75,vB.y)),.95,came)*uGlass;                                      // clearer near the car, so the road shows through
 cover=mix(cover,.6,shaft);
 // flame licking off the edge and streaming from the tip
 float tip=smoothstep(.62,1.05,v);float off=max(dx,0.)*.9+max(v-1.,0.)*4.2;float lick=smoothstep(.36+off*.5,.7+off*.34,fire+tip*.16)*exp(-off*2.4);float fr2=(row<1.5?.75+1.2*tip:.25)*lick*(1.-body);vec3 fc=mix(vec3(1.,.1,.005),vec3(1.,.42,.04),smoothstep(.5,.85,fire))*fr2*1.5;
 float halo=exp(-max(dx,0.)*3.4)*(1.-body)*smoothstep(1.2,.7,v)*.05*(row<1.5?1.:.4);fc+=vec3(1.,.4,.08)*halo;
 e+=vec3(1.,.42,.06)*smoothstep(.55,.8,fire)*tip*body*.8;                                              // embers inside the glass near the tips
 vec3 col=e*body+fc;col+=mix(vec3(1.,.35,.05),vec3(1.,.9,.6),clamp(seam,0.,1.))*seam*4.*(body+.3*fr2);
 if(vA.w>0.){float edge=exp(-sqr((burn-.0)*26.));col=mix(col,col*vec3(.55,.16,.08),char*.8)+vec3(1.,.36,.04)*edge*2.6*(body+.4*fr2);col*=left;}
 // the ghost at ignition carries negative light: glow without cover
 float air=1.-vFog.a;col*=abs(lum)*air;float al=min(1.,cover*body+fr2*.72)*clamp(lum*1.6,0.,1.)*left;if(al<.003&&dot(col,col)<1e-5)discard;gl_FragColor=vec4(col+vFog.rgb*vFog.a*al,al);}`;

const TAIL_VS = `
attribute vec4 a0,a1,a2,a3;varying vec2 vUv;varying vec4 vA,vFog;varying float vL;
vec3 path(float s){float L=a0.w,t=uT,ph=a2.w;vec3 X=a1.xyz,Z=a2.xyz,Y=cross(Z,X);float A=pwr(s,1.25)*L*.085;float x=a3.x*s*L*(1.-.35*s)+sin(s*6.2-t*6.4+ph)*A+a3.y*s*s*L,y=.06*s*L+cos(s*5.1-t*5.3+ph*1.7)*A*.7+a3.z*s*s;return a0.xyz+X*x+Y*y+Z*s*L*(1.-abs(a3.x)*.25);}
void main(){if(a1.w<=0.)CULL float s=position.y;vec3 p=path(s),T=normalize(path(s+.02)-path(s-.02));vec3 ray=p-cameraPosition;float d=length(ray);vec3 S=normalize(cross(T,ray/d)),Nn=cross(S,T);float tw=1.1*sin(s*3.6-uT*2.6+a2.w);vec3 W=S*cos(tw)+Nn*sin(tw);
 float w=(.012+.034*smoothstep(0.,.45,s))*sqrt(max(0.,1.-s*s*s));w=max(w,uPx*d*.8);p+=W*position.x*w;vUv=vec2(position.x,s);vL=a0.w;vA=vec4(abs(cos(tw)),fract(a2.w),a1.w*smoothstep(1.6,4.6,d),a3.w);vFog=airFog(p);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const TAIL_FS = `
uniform sampler2D uNz;uniform float uGlass;varying vec2 vUv;varying vec4 vA,vFog;varying float vL;${GLASS}
void main(){float s=vUv.y,x=abs(vUv.x);float n=texture2D(uNz,vec2(vUv.x*.1+vA.y,s*1.7-uT*.9)).r;float burn=vA.w*1.9-(1.-s)*.7-n*.9;if(burn>0.&&vA.w>0.)discard;float pulse=exp(-sqr(fract(s*1.4-uT*.95+vA.y)-.5)*60.);
 vec3 c=mix(vec3(1.,.6,.1),vec3(1.,.24,.02),smoothstep(.1,.55,s));c=mix(c,vec3(.8,.03,.05),smoothstep(.55,1.,s));float edge=smoothstep(.45,.8,x);vec3 e=c*(.7+.9*edge+2.2*pulse)*(.45+.55*vA.x);float a=smoothstep(1.,.75,x)*vA.z*smoothstep(1.,.6,s+(.5-n)*.35);e+=vec3(1.,.4,.1)*(vA.w>0.?exp(burn*10.):0.)*2.;gl_FragColor=vec4(e*a*(1.-vFog.a),a*.55*uGlass);}`;

// Right-hand wing, metres and degrees, car space (x out, y up, z back). The left one is its mirror.
const OPEN = { e: [45, 34, 12], s: [16, -10, 18] },
  FOLD = { e: [16, 12, 6], s: [82, 62, 84] },
  BONE = [0.92, 0.92, 0.6],
  FLAP = [10, 8, 11],
  BANK = [0.6, 0.3, 0.2],
  TAIL = { len: [4.4, 3.7, 2.9], x: [0.5, 0.66, 0.8], y: [0.5, 0.46, 0.42], out: [0.34, 0.72, 1.15] };

/** One car's wings: skeleton, timing, and what they shed. */
export class WingRig {
  constructor(sys) {
    this.sys = sys;
    this.x = new Float32Array(N);
    this.v = new Float32Array(N);
    this.J = new Float32Array(24);
    this.tips = new Float32Array(N * 2 * 3);
    this.reset();
  }
  reset() {
    this.on = false;
    this.live = false;
    this.t = 0;
    this.off = 0;
    this.phase = -0.6;
    this.turn = 0;
    this.turn2 = 0;
    this.glow = 0;
    this.x.fill(0);
    this.v.fill(0);
    this.beat = 0;
    this.lum = 1;
    this.shed = 0;
  }
  ignite() {
    this.reset();
    this.on = this.live = true;
  }
  release() {
    if (this.on) {
      this.on = false;
      this.off = 0;
    }
  }
  /** m: the car's world matrix elements. left: share of Sunbird time left. */
  update(dt, m, dims, steer, speed, left) {
    if (!this.live) return;
    this.t += dt;
    if (!this.on) {
      this.off += dt;
      if (this.off > 1.5) {
        this.reset();
        return;
      }
    }
    const T = this.t,
      gone = this.on ? 0 : this.off / 1.5,
      last = this.on ? sat((0.14 - left) / 0.14) : 1; // last: the closing half-second, when the light starts to gutter
    this.phase += dt * 6.283 * (T < 1.4 ? 1.25 : 0.92) * (this.on ? 1 : 0.45);
    this.turn = damp(this.turn, steer, 6, dt);
    this.turn2 = damp(this.turn2, this.turn, 5, dt);
    const amp = (T < 0.5 ? 0 : smooth(0.45, 0.8, T) * (1 + 0.9 * Math.exp(-(T - 0.5) * 1.6))) * (1 - gone * 0.5),
      beat = p => Math.sin(p) + 0.26 * Math.sin(2 * p + 0.4);
    this.beat = amp * Math.cos(this.phase);
    this.lum =
      damp(this.lum, (this.on ? 1 : 1 - gone * 0.3) * (1 - last * (0.25 + 0.3 * Math.sin(T * 41) * Math.sin(T * 23)) * (this.on ? 1 : 0.4)), 20, dt) +
      (T < 0.35 ? (1 - T / 0.35) * 1.6 * dt * 20 : 0);
    let mean = 0;
    for (let i = 0; i < N; i++) {
      const f = FEATHERS[i],
        goal = T > f.delay ? 1 : 0,
        a = (goal - this.x[i]) * 95 - this.v[i] * 11.5;
      this.v[i] += a * dt;
      this.x[i] += this.v[i] * dt;
      mean += this.x[i];
    }
    this.open = mean / N;
    this.steer = this.turn;
    this.speed = speed;
    this.dims = dims;
    this.emit(m, 1, 1, gone);
    if (T > 0.3 && T < 0.85) {
      const u = (T - 0.3) / 0.55;
      this.emit(m, 1 + u * 0.55, (1 - u) * (1 - u) * 0.34, 0, true);
    }
    // tail
    const S = this.sys,
      L = lerp(0.2, 1, smooth(0.25, 1.0, T)),
      a = S.tail.a;
    for (let i = 0; i < 6; i++) {
      const sd = i & 1 ? -1 : 1,
        k = i >> 1,
        len = TAIL.len[k] * L,
        x = sd * TAIL.x[k],
        y = dims.height * TAIL.y[k],
        z = dims.length * 0.5 - 0.25 - k * 0.12;
      const o = S.tail.next();
      a[o] = m[0] * x + m[4] * y + m[8] * z + m[12];
      a[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      a[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      a[o + 3] = len;
      a[o + 4] = m[0];
      a[o + 5] = m[1];
      a[o + 6] = m[2];
      a[o + 7] = this.lum * smooth(0.2, 0.7, T);
      a[o + 8] = m[8];
      a[o + 9] = m[9];
      a[o + 10] = m[10];
      a[o + 11] = i * 1.7 + 0.13;
      a[o + 12] = sd * TAIL.out[k];
      a[o + 13] = -this.turn2 * 0.5;
      a[o + 14] = 0;
      a[o + 15] = gone;
    }
  }
  /** Pose every feather and hand it to the GPU. echo: the ghost that flies outward at ignition. */
  emit(m, scale, light, burn, echo = false) {
    const { sys, dims, x, tips, phase } = this,
      A = sys.batch.a,
      T = this.t,
      amp = T < 0.45 ? 0 : smooth(0.45, 0.8, T) * (1 + 0.9 * Math.exp(-(T - 0.45) * 1.6)),
      lift = this.on ? 0 : smooth(0, 1.2, this.off) * 16,
      sx0 = dims.width * 0.5 - 0.1,
      sy0 = dims.height * 0.56,
      sweep = 6 + this.speed * 0.1;
    for (let sd = -1; sd <= 1; sd += 2) {
      const bank = -this.turn * sd * 9,
        o = sat(this.open),
        k = o * o * (3 - 2 * o);
      let px = sx0,
        py = sy0,
        pz = -0.05;
      const J = this.J;
      J[0] = px;
      J[1] = py;
      J[2] = pz;
      for (let j = 0; j < 3; j++) {
        const w = Math.sin(phase - j * 0.55) + 0.26 * Math.sin(2 * (phase - j * 0.55) + 0.4),
          e = (lerp(FOLD.e[j], OPEN.e[j], k) + (amp * w * FLAP[j] + bank * BANK[j] + lift) * k) * DEG,
          s = lerp(FOLD.s[j], OPEN.s[j] + sweep, k) * DEG,
          L = BONE[j] * scale * lerp(0.55, 1, k),
          c = Math.cos(e);
        px += c * Math.cos(s) * L;
        py += Math.sin(e) * L;
        pz += c * Math.sin(s) * L;
        J[j * 3 + 3] = px;
        J[j * 3 + 4] = py;
        J[j * 3 + 5] = pz;
      }
      for (let i = 0; i < N; i++) {
        const f = FEATHERS[i],
          t = f.t,
          oi = x[i],
          ok = oi < 0 ? 0 : oi;
        if (ok <= 0.001) continue;
        // where on the arm
        const q = t < 0.36 ? t / 0.36 : t < 0.7 ? 1 + (t - 0.36) / 0.34 : 2 + (t - 0.7) / 0.3,
          j = q >= 3 ? 2 : q | 0,
          u = q - j,
          j0 = Math.max(0, j - 1) * 3,
          j1 = j * 3,
          j2 = j * 3 + 3,
          j3 = Math.min(3, j + 2) * 3,
          u2 = u * u,
          u3 = u2 * u,
          h0 = -0.5 * u + u2 - 0.5 * u3,
          h1 = 1 - 2.5 * u2 + 1.5 * u3,
          h2 = 0.5 * u + 2 * u2 - 1.5 * u3,
          h3 = -0.5 * u2 + 0.5 * u3;
        let bx = J[j0] * h0 + J[j1] * h1 + J[j2] * h2 + J[j3] * h3,
          by = J[j0 + 1] * h0 + J[j1 + 1] * h1 + J[j2 + 1] * h2 + J[j3 + 1] * h3,
          bz = J[j0 + 2] * h0 + J[j1 + 2] * h1 + J[j2 + 2] * h2 + J[j3 + 2] * h3;
        // which way it points: tertials hang along the flank, the fingers reach up and out; each lags the arm a little
        const w = Math.sin(phase - 1.5 - t * 1.1) * amp,
          base = t < 0.62 ? lerp(-76, -16, Math.pow(t / 0.62, 1.1)) : lerp(-14, 74, Math.pow((t - 0.62) / 0.38, 0.92));
        let th = (base * (f.row > 1 ? 0.82 : 1) + (f.row > 1 ? 5 : 0) + w * 9 + lift * 1.4 * t + bank * 0.5) * DEG,
          zc = lerp(0.6, 0.34, t) + this.speed * 0.0022 + (f.row > 1 ? 0.1 : 0);
        let dx = Math.cos(th),
          dy = Math.sin(th),
          dz = zc;
        const fold = 1 - ok;
        if (fold !== 0) {
          dx = lerp(0.12, dx, ok);
          dy = lerp(0.14 + t * 0.1, dy, ok);
          dz = lerp(1, dz, ok);
        }
        let l = 1 / Math.hypot(dx, dy, dz);
        dx *= l;
        dy *= l;
        dz *= l;
        const tw = 0.2 + f.row * 0.03,
          nx = -0.12,
          ny = 0.24,
          nz = 1;
        let ex = ny * dz - nz * dy,
          ey = nz * dx - nx * dz,
          ez = nx * dy - ny * dx;
        l = 1 / Math.hypot(ex, ey, ez);
        ex *= l;
        ey *= l;
        ez *= l;
        const cx = dy * ez - dz * ey,
          cy = dz * ex - dx * ez,
          cz = dx * ey - dy * ex;
        ex = ex * Math.cos(tw) + cx * Math.sin(tw);
        ey = ey * Math.cos(tw) + cy * Math.sin(tw);
        ez = ez * Math.cos(tw) + cz * Math.sin(tw);
        const len = f.len * scale * (f.row > 1 ? 1 : lerp(0.9, 1.05, f.seed)),
          pull = f.row > 1 ? 0.1 * len : 0.04 * len;
        bx -= dx * pull;
        by -= dy * pull;
        bz += f.lift - dz * pull;
        const cu = f.row < 0.5 ? 0.16 : 0.06,
          bxx = -dy * cu * 0.5,
          byy = dx * cu + 0.02,
          bzz = 0.16 + this.speed * 0.0012 - w * 0.05;
        const X = bx * sd,
          DX = dx * sd,
          EX = ex * sd,
          BX = bxx * sd,
          a = sys.batch.next();
        A[a] = m[0] * X + m[4] * by + m[8] * bz + m[12];
        A[a + 1] = m[1] * X + m[5] * by + m[9] * bz + m[13];
        A[a + 2] = m[2] * X + m[6] * by + m[10] * bz + m[14];
        A[a + 3] = len;
        const wx = m[0] * DX + m[4] * dy + m[8] * dz,
          wy = m[1] * DX + m[5] * dy + m[9] * dz,
          wz = m[2] * DX + m[6] * dy + m[10] * dz;
        A[a + 4] = wx;
        A[a + 5] = wy;
        A[a + 6] = wz;
        A[a + 7] = f.w * scale;
        A[a + 8] = m[0] * EX + m[4] * ey + m[8] * ez;
        A[a + 9] = m[1] * EX + m[5] * ey + m[9] * ez;
        A[a + 10] = m[2] * EX + m[6] * ey + m[10] * ez;
        A[a + 11] = f.row + f.seed;
        const ux = m[0] * BX + m[4] * byy + m[8] * bzz,
          uy = m[1] * BX + m[5] * byy + m[9] * bzz,
          uz = m[2] * BX + m[6] * byy + m[10] * bzz;
        A[a + 12] = ux;
        A[a + 13] = uy;
        A[a + 14] = uz;
        A[a + 15] = t * sd;
        A[a + 16] = ok;
        A[a + 17] = burn;
        A[a + 18] = light * this.lum * (echo ? -1 : 1);
        A[a + 19] = Math.max(0, -this.beat);
        if (!echo) {
          const q2 = (sd > 0 ? N : 0) * 3 + i * 3;
          tips[q2] = A[a] + (wx + ux) * len;
          tips[q2 + 1] = A[a + 1] + (wy + uy) * len;
          tips[q2 + 2] = A[a + 2] + (wz + uz) * len;
        }
      }
    }
  }
  /** World position of feather i's tip on side 0 (left) or 1 (right), read from the last pose. */
  tip(i, side, out) {
    const q = (side * N + i) * 3;
    out.x = this.tips[q];
    out.y = this.tips[q + 1];
    out.z = this.tips[q + 2];
    return out;
  }
}

export class Wings {
  constructor(scene, air) {
    this.air = air;
    const u = { uNz: { value: noiseTexture() }, uGlass: { value: 1 } };
    this.u = u;
    this.batch = new Batch(N * 2 * 4, 20);
    this.tail = new Batch(24, 16);
    this.mesh = fxMesh(
      air,
      this.batch.attrs(stripGeo(2, 9), ['a0', 'a1', 'a2', 'a3', 'a4']),
      fxMaterial(air, { vertexShader: VS + WING_VS, fragmentShader: FS + WING_FS, uniforms: u }),
      15,
      'fx:wings',
      0,
    );
    this.streamers = fxMesh(
      air,
      this.tail.attrs(stripGeo(2, 44), ['a0', 'a1', 'a2', 'a3']),
      fxMaterial(air, { vertexShader: VS + TAIL_VS, fragmentShader: FS + TAIL_FS, uniforms: u }),
      14,
      'fx:streamers',
    );
    scene.add(this.mesh, this.streamers);
  }
  flush() {
    this.batch.flush(this.mesh);
    this.tail.flush(this.streamers);
  }
  clear() {
    this.batch.n = this.tail.n = 0;
  }
  dispose() {
    for (const m of [this.mesh, this.streamers]) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
