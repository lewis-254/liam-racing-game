// Weather that is always around the camera, whichever camera is drawing. Every flake has a fixed seed; the shader wraps it into a box that travels with cameraPosition, so there is nothing to simulate and split screen just works.
import * as THREE from 'three';
import { VS, FS, fxMaterial, fxMesh, quadGeo, lin } from './common.js';
import { puffAtlas, noiseTexture, ATLAS } from './atlas.js';
import { rng } from '../core/math.js';

const MODE = { streak: 0, flake: 1, card: 2, mote: 3, sheet: 4, splash: 5, curtain: 6, snake: 7 },
  BACK = new Set(['sheet', 'curtain', 'snake']);
// n: how many at full strength. box: metres. v: wind share, fall speed, own drift, spread of speeds.
// look: size m / exposure s / brightness or cover / wander m. card: second number is its shape (0 feather, 1 petal, 2 ash, 3 paper). curtain: half width, height. snake: half length, how tall for its length.
const KINDS = {
  rain: [
    { mode: 'streak', n: 2400, box: [26, 15, 26], v: [2, -17, 0, 0.25], look: [0.0075, 0.02, 0.62, 0], a: '#e8f1f8' },
    { mode: 'streak', n: 2800, box: [78, 26, 78], v: [2, -17, 0, 0.25], look: [0.0125, 0.03, 0.55, 0], a: '#e8f1f8' },
    { mode: 'splash', n: 1300, box: [34, 1, 34], v: [0, 0, 0, 0], look: [0.09, 0, 0.8, 0], a: '#eef5fa' },
    { mode: 'curtain', n: 15, box: [150, 1, 150], v: [2.5, 0, 0, 0.3], look: [24, 16, 0.42, 0], a: '#d6e2ee' },
  ],
  snow: [
    { mode: 'flake', n: 340, box: [13, 9, 13], v: [2.2, -1.5, 0, 0.5], look: [0.021, 0.006, 0.7, 0.5], a: '#ffffff', b: '#eef5ff' },
    { mode: 'flake', n: 2400, box: [36, 17, 36], v: [2.4, -1.7, 0, 0.5], look: [0.021, 0.007, 1, 0.7], a: '#ffffff', b: '#e4eeff' },
    { mode: 'flake', n: 2800, box: [100, 32, 100], v: [2.6, -1.8, 0, 0.5], look: [0.036, 0.008, 0.85, 0.7], a: '#ffffff', b: '#dfeaff' },
    { mode: 'snake', n: 80, box: [74, 1, 74], v: [8, 0, 0, 0.3], look: [3.6, 0.1, 0.5, 0], a: '#ffffff' },
  ],
  sand: [
    { mode: 'streak', n: 1000, box: [40, 4.4, 40], v: [15, -0.4, 1.5, 0.5], look: [0.017, 0.013, 0.34, 0.25], a: '#f0d3a0', b: '#d8a468' },
    { mode: 'snake', n: 150, box: [82, 1, 82], v: [14, 0, 0.6, 0.35], look: [4.4, 0.1, 0.62, 0], a: '#f0d2a0' },
    { mode: 'sheet', n: 44, box: [130, 9, 130], v: [12, 0, 1, 0.5], look: [13, 0, 0.3, 0.6], a: '#e6c08a', b: '#d9a566' },
  ],
  embers: [
    { mode: 'mote', n: 720, box: [38, 15, 38], v: [2.6, 1.15, 0.4, 0.8], look: [0.02, 0.008, 7, 1.3], a: '#ffb347', b: '#ff4a14' },
    { mode: 'card', n: 420, box: [34, 15, 34], v: [1.8, -0.5, 0.3, 0.6], look: [0.036, 2, 0.85, 1], a: '#f2e4da', b: '#5d565a' },
  ],
  petals: [{ mode: 'card', n: 640, box: [32, 13, 32], v: [2.2, -1.05, 0.3, 0.5], look: [0.062, 1, 0.9, 0.9], a: '#b39cff', b: '#7f58ea' }],
  mist: [
    { mode: 'sheet', n: 84, box: [150, 7, 150], v: [1.7, 0, 0.3, 0.5], look: [15, 0, 0.24, 0.5], a: '#eef3f6', b: '#e3ecf2' },
    { mode: 'snake', n: 64, box: [96, 1, 96], v: [1.5, 0, 0.2, 0.4], look: [7, 0.15, 0.3, 0], a: '#f2f6f8' },
  ],
  feathers: [{ mode: 'card', n: 260, box: [34, 14, 34], v: [1.3, -0.75, 0.3, 0.5], look: [0.17, 0, 0.9, 1.4], a: '#ff8fa6', b: '#ffdfe2' }],
  fireflies: [{ mode: 'mote', n: 190, box: [44, 4.2, 44], v: [0.25, 0.02, 0.1, 0.6], look: [0.024, 0, 7, 1.7], a: '#d8ff6a', b: '#ffe07a' }],
  confetti: [{ mode: 'card', n: 1500, box: [32, 15, 32], v: [1.6, -2.1, 0.4, 0.5], look: [0.066, 3, 0.95, 0.8], a: '#ffffff' }],
  ash: [
    { mode: 'flake', n: 2600, box: [40, 17, 40], v: [1.6, -0.8, 0.3, 0.5], look: [0.03, 0.006, 0.95, 1.1], a: '#efe6e0', b: '#8b8488' },
    { mode: 'card', n: 900, box: [30, 13, 30], v: [1.6, -0.65, 0.3, 0.6], look: [0.05, 2, 0.95, 1], a: '#efe6e0', b: '#7d767a' },
    { mode: 'mote', n: 60, box: [34, 13, 34], v: [2, 0.5, 0.3, 0.8], look: [0.017, 0.006, 6, 1.2], a: '#ffa53a', b: '#ff4a14' },
  ],
};
const MAX = 2800,
  PAPER = ['#ffb21a', '#e0221b', '#12b5ae', '#7a5be0', '#ff7e98', '#fffdf6']
    .map(
      c =>
        `vec3(${lin(c)
          .map(v => v.toFixed(4))
          .join()})`,
    )
    .join();

const W_VS = `
attribute vec4 a0;uniform vec3 uBox;uniform vec4 uV,uL;uniform vec3 uA,uB;uniform float uMode,uAmt;uniform vec4 uPlane,uPlaneN;
varying vec2 vUv;varying vec4 vC,vFog,vP;varying vec3 vL,vKey;
const vec3 PAPER[6]=vec3[6](${PAPER});
mat3 spin(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(k*a.x*a.x+c,k*a.x*a.y+s*a.z,k*a.x*a.z-s*a.y,k*a.x*a.y-s*a.z,k*a.y*a.y+c,k*a.y*a.z+s*a.x,k*a.x*a.z+s*a.y,k*a.y*a.z-s*a.x,k*a.z*a.z+c);}
float ground(vec3 p){return uPlane.y-(uPlaneN.x*(p.x-uPlane.x)+uPlaneN.z*(p.z-uPlane.z))/max(uPlaneN.y,.3);}
void main(){float id=float(gl_InstanceID),rank=fract(id*.61803);float on=smoothstep(rank*.97,rank*.97+.03,uAmt);if(on<=0.)CULL
 vec3 F=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);F.y*=.25;vec3 C=cameraPosition+F*uBox.z*.3;float sd=a0.w;float sp=1.+(sd-.5)*2.*uV.w;vec3 w=vec3(uWind.x,0.,uWind.y)*(.45+uWind.z)*uV.x;vec3 vel=(w+vec3(sin(sd*50.),0.,cos(sd*70.))*uV.z)*sp+vec3(0.,uV.y*(.8+.4*sd),0.);vec2 q=position.xy;vP=vec4(uMode,sd,1.,1.);vL=vec3(0.);vKey=uKey;vUv=q;
 if(uMode>4.5&&uMode<5.5){                                                     // splashes: each one hops to a new spot when it is done
  float rate=3.2+sd*1.8,c=floor(uT*rate+sd*17.),u=fract(uT*rate+sd*17.);vec2 h=vec2(h11(id*1.7+c*3.1),h11(id*2.3+c*7.7+5.))*uBox.xz;vec2 xz=C.xz+mod(h-C.xz,uBox.xz)-uBox.xz*.5;vec3 p=vec3(xz.x,0.,xz.y);p.y=ground(p)+.02;float up=step(.38,fract(sd*7.7)),run=length(uCamVel.xz),d=length(p-cameraPosition);float s=uL.x*(.6+.8*fract(sd*3.3))*(up>.5?1.:.5+1.6*u);s=max(s,uPx*d*2.2);vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  vec3 o=up>.5?rt*q.x*s+vec3(0.,(q.y*.5+.5)*s*2.,0.):vec3(q.x*s,0.,q.y*s);o+=vec3(uCamVel.x,0.,uCamVel.z)*q.y*.0035;vec3 wp=p+o;vC=vec4(uA*(uAmbU*1.6+uKey*(.4+1.2*pwr(max(dot((p-cameraPosition)/d,uSunDir),0.),6.))+airLocal(p)),on*uL.z*(1.-u*u)*smoothstep(1.,3.,d)*(1.-smoothstep(uBox.x*.3,uBox.x*.48,d))/(1.+run*.02));vFog=airFog(wp);vP=vec4(uMode,sd,u,up);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);return;}
 vec3 p=a0.xyz*uBox+vel*uT;float f=uT*(.6+sd*.9)+sd*40.;p+=uL.w*vec3(sin(f*1.7+sd*9.),.4*sin(f*1.1+sd*5.),cos(f*1.3));
 bool low=uMode>3.5||uBox.y<5.;vec3 r=p-C;r=mod(r,uBox)-uBox*.5;p=C+r;if(low){float gy=ground(p),h=mod(a0.y*uBox.y+vel.y*uT,uBox.y);p.y=uMode>5.5?gy:gy+h*(uMode>3.5?.5:1.)+(uMode>3.5?.6:.08);}
 vec2 e2=abs(r.xz)/uBox.xz;float edge=1.-smoothstep(.34,.49,max(e2.x,e2.y));if(!low)edge*=1.-smoothstep(.4,.5,abs(r.y)/uBox.y);
 vec3 toP=p-cameraPosition;float D=length(toP);vec3 ray=toP/max(D,.01);float dc=dot(ray,uSunDir),hg=.51/pwr(1.49-1.4*dc,1.5);vec3 alb=uL.y>2.5&&uMode>1.5&&uMode<2.5?PAPER[int(h11(sd*77.)*5.99)]:mix(uA,uB,h11(sd*77.));float a=on*edge;
 if(uMode>5.5){vFog=airFog(p);
  if(uMode<6.5){vec3 rt=normalize(vec3(-toP.z,0.,toP.x)+1e-4);float y=q.y*.5+.5;vec3 wp=p+rt*q.x*uL.x*(.6+.8*sd)+vec3(0.,y*uL.y*(.8+.5*sd),0.)-w*y*.9;a*=uL.z*smoothstep(12.,34.,D);vC=vec4(alb*(uAmbU*1.05+uKey*(.15+.5*hg)),a);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);return;}   // curtains of rain, far off
  vec3 A=normalize(vec3(uWind.x+.01,0.,uWind.y)+.25*vec3(sin(sd*61.),0.,cos(sd*83.)));float L=uL.x*(.55+.9*h11(sd*19.)),W=L*uL.y*(.7+.7*h11(sd*17.));float gy=p.y;p.y+=W*.75+.04*sin(f*2.);vec3 S=normalize(cross(ray,A)+vec3(0.,1e-3,0.));if(S.y<0.)S=-S;   // a low drift that runs over the road with the wind
  vec3 wp=p+A*q.x*L+S*q.y*W;vP.z=(wp.y-gy)/(W*.5);a*=uL.z*smoothstep(3.,8.,D);if(a<.004)CULL vC=vec4(alb*(uKey*(.42+.5*hg)+uAmbU*.8+airLocal(p)),a);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);return;}
 vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;if(d<.35)CULL
 if(uMode<.5){vec3 rel=vel-uCamVel*.92;vec4 tv=viewMatrix*vec4(p-rel*uL.y,1.);if(tv.z>-.25)CULL vec2 A=mv.xy/d,B=tv.xy/-tv.z,e=A-B;float l=length(e);e=l>1e-5?e/l:vec2(0.,1.);vec4 z=mix(tv,mv,q.y*.5+.5);float wd=max(uL.x*(.7+.6*sd),uPx*-z.z*.75);z.xy+=vec2(e.y,-e.x)*q.x*wd;
  a*=uL.z*min(1.,uL.x*1.6/wd+.15)*smoothstep(.6,2.4,d)*mix(.3,1.,smoothstep(0.,.035,l));vC=vec4(alb*(uAmbU*1.3+uKey*(.2+.42*hg)+airLocal(p)*1.3),a);vFog=airFog(p);vP.w=uL.w>0.?1.:.4;gl_Position=projectionMatrix*z;return;}   // drops are glints more than things: they add light, and cover little
 if(uMode<1.5||uMode>2.5&&uMode<3.5){vec3 rel=vel-uCamVel*.8;vec4 tv=viewMatrix*vec4(p-rel*uL.y,1.);vec2 e=mv.xy/d-tv.xy/max(-tv.z,.2);float l=length(e)*d;e=l>1e-4?e/(l/d):vec2(0.,1.);float own=uL.x*(.5+1.1*sd*sd),s=max(own,uPx*d*.95),k=own/s;float grow=uMode>2.5?4.6:1.35;mv.xy+=vec2(e.y,-e.x)*q.x*s*grow+e*q.y*(s*grow+l*.5);
  float blur=s/(s+l*.5);if(uMode<1.5){a*=uL.z*k*k*mix(.5,1.,blur)*smoothstep(.45,1.8,d);vC=vec4(alb*(uKey*(.45+.6*hg)+uAmbU+airLocal(p)),a);}
  else{float bl=uV.y<.1?pwr(max(0.,sin(uT*(.9+sd*.8)+sd*60.)),6.)+.02:.55+.45*sin(uT*(7.+sd*9.)+sd*90.)*sin(uT*3.1+sd*20.);vC=vec4(alb*uL.z*k*k*bl*a*mix(.5,1.,blur)*smoothstep(.8,3.,d)*mix(.22,1.,smoothstep(1.5,9.,d)),0.);}
  vFog=airFog(p);gl_Position=projectionMatrix*mv;return;}
 if(uMode<2.5){vec3 ax=normalize(vec3(h11(sd*311.)-.5,h11(sd*127.)-.5,h11(sd*59.)-.5)+1e-3);bool fe=uL.y<.5;mat3 R=fe?spin(vec3(0.,1.,0.),sd*6.3+uT*.4)*spin(vec3(1.,0.,0.),1.2+.7*sin(f*1.7))*spin(vec3(0.,1.,0.),.8*cos(f*1.3)):spin(ax,sd*30.+uT*(1.5+2.5*sd));float s=uL.x*(.65+.7*h11(sd*31.));vec2 asp=fe?vec2(.34,1.):uL.y>2.5?vec2(.6,1.):vec2(.74,1.);vec3 l=vec3(q*asp*s,(q.x*q.x*.4-q.y*q.y*.15)*s);vec3 wp=p+R*l,n=normalize(R*vec3(-.8*q.x,.3*q.y,1.)),vr=normalize(wp-cameraPosition);if(dot(n,vr)>0.)n=-n;float nl=dot(n,uSunDir);
  vC=vec4(alb*(uKey*(max(nl,0.)+max(-nl,0.)*.75)+mix(uAmbD,uAmbU,n.y*.5+.5)+airLocal(p)+(uL.y<1.5?.11:.03)),a*uL.z*(uL.y>1.5&&uL.y<2.5?smoothstep(1.2,3.,d):smoothstep(.4,1.4,d)));if(uL.y>2.5){vec3 m=reflect(vr,n);vC.rgb+=uKey*pwr(max(dot(m,uSunDir),0.),14.)*.9+uAmbU*.3*max(m.y,0.);}vP.z=uL.y;vFog=airFog(wp);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);return;}
 // sheets of mist or dust: wide, soft, lit like smoke, and gone before they reach the lens
 float s=uL.x*(.6+.8*sd);vec2 o=q*vec2(s*1.5,s*.42);float tl=1.+floor(h11(sd*13.)*2.99),fl=h11(sd*3.)<.5?-1.:1.;vUv=(vec2(mod(tl,${ATLAS.cols}.),floor(tl/${ATLAS.cols}.))+vec2(q.x*fl,q.y)*.492+.5)/vec2(${ATLAS.cols}.,${ATLAS.rows}.);vec3 lv=(viewMatrix*vec4(uSunDir,0.)).xyz;vL=vec3(lv.x*fl,lv.yz);vKey=uKey*(.6+.6*hg);
 a*=uL.z*smoothstep(s*.45+2.,s*1.3+7.,d);if(a<.003)CULL mv.xy+=o;vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP.w=(p.y+up.y*o.y-ground(p))/(2.2+2.6*h11(sd*41.));vP.z=.5+.5*sin(uT*.35+sd*30.);vC=vec4(alb,a);vFog=airFog(p);gl_Position=projectionMatrix*mv;}`;
const W_FS = `
uniform sampler2D uPA,uPB,uNz;varying vec2 vUv;varying vec4 vC,vFog,vP;varying vec3 vL,vKey;
float torn(vec2 q,float sd){float d=-9.;for(int i=0;i<5;i++){float a=(float(i)+.7*fract(sd*float(i*7+3)*9.7))*1.2566+sd*6.;d=max(d,dot(q,vec2(cos(a),sin(a)))-(.3+.5*fract(sd*float(i*13+5)*5.3)));}return d+.3*(texture2D(uNz,q*.4+sd).g-.4);}                 // a scrap of burnt paper
void main(){float m=vP.x,sd=vP.y;vec3 c=vC.rgb;float a=vC.a;vec2 q=vUv;
 if(m<.5){float x=1.-abs(q.x);a*=x*x*(3.-2.*x)*smoothstep(-1.,.3,q.y)*smoothstep(1.,.75,q.y);if(a<.003)discard;c=mix(c,vFog.rgb,vFog.a);gl_FragColor=vec4(c*a,a*vP.w);return;}
 else if(m<1.5){float r=dot(q,q);if(r>1.)discard;a*=sqr(1.-r)*1.15;}
 else if(m<2.5){float fx=q.x-.34*(1.-q.y*q.y)+.2,d=vP.z<.5?abs(fx)-.55*pwr(1.-q.y*q.y,.42)*smoothstep(-1.02,-.3,q.y)*(fx>0.?.75:1.)-.03:vP.z<1.5?length(vec2(q.x*(1.15-.35*q.y),q.y))-.94+.16*smoothstep(.25,0.,abs(q.x))*smoothstep(.6,1.,q.y):vP.z<2.5?torn(q,sd):max(abs(q.x),abs(q.y))-.95;a*=smoothstep(.5,-.5,d/max(fwidth(d),1e-4));if(vP.z<.5){float b=(q.y-abs(fx)*.8)*40.;c*=.85+.25*sin(b)*smoothstep(1.4,.4,fwidth(b))+.45*exp(-fx*fx*300.)*smoothstep(1.,.4,q.y);}else if(vP.z<1.5)c*=mix(1.15,.8,q.y*.5+.5);else if(vP.z<2.5)c*=mix(1.15,.45,smoothstep(-.3,0.,d));}
 else if(m<3.5){float r=dot(q,q);if(r>1.)discard;float e=1.-r;c*=exp(-r*46.)*3.+e*e*e*e*.2;gl_FragColor=vec4(c*(1.-vFog.a),0.);return;}
 else if(m<4.5){vec4 A=texture2D(uPA,vUv),B=texture2D(uPB,vUv);float er=.1+.35*vP.z,h=vP.w+(texture2D(uNz,vUv*vec2(1.6,.7)+sd).r-.5)*.9;a*=smoothstep(er,er+.6,A.a+(B.a-.5)*.3)*smoothstep(0.,1.,h)*smoothstep(0.,.25,vP.w);vec3 lp=max(vL,0.),ln=max(-vL,0.);lp*=lp;ln*=ln;c*=vKey*(dot(A.rgb,lp)+dot(B.rgb,ln))+uAmbU*(.35+.6*A.g)+uAmbD*.3*B.g;}   // no straight line where a sheet meets the ground
 else if(m<5.5){float u=vP.z;if(vP.w<.5){float r=length(q);a*=smoothstep(1.,.84,r)*smoothstep(.5,.8,r)*.55;}
  else{float s=exp(-q.x*q.x*(8.+20.*u)-sqr(q.y+.72)*22.)*(1.-u)*.7;for(int i=0;i<5;i++){float g=fract(sd*17.3+float(i)*.618),k=(float(i)-2.+(g-.5)*1.3)*.42,h=.35+.65*fract(g*7.7);vec2 e=q-vec2(k*(.2+.8*u),-.8+h*(.1+5.8*u*(1.-u)));s+=exp(-dot(e,e)*(70.+240.*g))*(.5+.5*g);}a*=min(s,1.);}}                  // a few drops thrown up in a ring
 else if(m<6.5){float y=q.y*.5+.5,n=texture2D(uNz,vec2(q.x*.8+sd*7.,y*.1+uT*.13+sd*3.)).r,g=texture2D(uNz,vec2(q.x*4.1+sd*3.,y*.2+uT*.27)).g;a*=smoothstep(.25,.85,n*.7+g*.35)*sqr(1.-q.x*q.x)*smoothstep(0.,.1,y)*smoothstep(1.,.3,y);}
 else{float k=1.-q.x*q.x,y=q.y-.45*sin(q.x*2.6+sd*40.+uT*1.2)*k,n=texture2D(uNz,vec2(q.x*.4-uT*.5+sd*9.,y*.14+sd*5.)).r,g=texture2D(uNz,vec2(q.x*1.2-uT*1.3+sd*3.,y*.35)).g;a*=k*k*exp(-y*y*4.5)*(1.-q.y*q.y)*smoothstep(.3,.8,n*.75+g*.35)*smoothstep(0.,1.,vP.z);}
 if(a<.003)discard;c=mix(c,vFog.rgb,vFog.a);gl_FragColor=vec4(c*a,a);}`;

export class Weather {
  constructor(scene, air, fx) {
    this.fx = fx;
    this.air = air;
    this.shelter = 0;
    const r = rng(808),
      seeds = new Float32Array(MAX * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = r();
    const buf = new THREE.InstancedBufferAttribute(seeds, 4),
      tex = puffAtlas(),
      nz = noiseTexture();
    this.layers = [];
    this.plane = { value: new THREE.Vector4(0, 0, 0, 0) };
    this.planeN = { value: new THREE.Vector4(0, 1, 0, 0) };
    for (const kind in KINDS)
      for (const L of KINDS[kind]) {
        const g = quadGeo(),
          back = BACK.has(L.mode);
        g.setAttribute('a0', buf);
        const u = {
          uBox: { value: new THREE.Vector3(...L.box) },
          uV: { value: new THREE.Vector4(...L.v) },
          uL: { value: new THREE.Vector4(...L.look) },
          uA: { value: new THREE.Vector3(...lin(L.a)) },
          uB: { value: new THREE.Vector3(...lin(L.b || L.a)) },
          uMode: { value: MODE[L.mode] },
          uAmt: { value: 0 },
          uPlane: this.plane,
          uPlaneN: this.planeN,
          uPA: { value: tex.A },
          uPB: { value: tex.B },
          uNz: { value: nz },
        };
        const m = fxMesh(
            air,
            g,
            fxMaterial(air, { vertexShader: VS + W_VS, fragmentShader: FS + W_FS, uniforms: u }),
            back ? 8 : 18,
            'fx:weather-' + kind,
            3,
          ),
          l = { kind, mesh: m, u, n: L.n, back, now: 0, goal: 0, rate: 1, until: 0 };
        m.onBeforeRender = (r, s, cam) => this._bind(r, s, cam, l);
        scene.add(m);
        this.layers.push(l);
      }
  }
  /** How many of everything, for this quality. */
  thin(q) {
    const k = Math.min(1.25, Math.max(0.4, q));
    for (const l of this.layers) l.mesh.geometry.instanceCount = Math.min(MAX, Math.round(l.n * (l.back ? Math.min(1, k) : k)));
  }
  /** Per view: camera speed, shelter (camera.userData.shelter, or the one for everybody), and the ground under the nearest car or under the player. */
  _bind(r, s, cam, l) {
    this.air.bind(r, s, cam);
    const sh = cam.userData.shelter ?? this.shelter;
    l.u.uAmt.value = l.now * (1 - Math.min(1, sh));
    let best = null,
      bd = 90000;
    const e = cam.matrixWorld.elements;
    for (const c of this.fx.cars) {
      const p = c.sim.pos,
        d = (p.x - e[12]) ** 2 + (p.z - e[14]) ** 2;
      if (d < bd) {
        bd = d;
        best = c.sim;
      }
    }
    if (best) {
      this.plane.value.set(best.pos.x, best.pos.y - (best.y || 0), best.pos.z, 0);
      this.planeN.value.set(best.up.x, Math.max(0.3, best.up.y), best.up.z, 0);
    } else {
      const p = this.fx.floor;
      this.plane.value.set(p.x, p.y, p.z, 0);
      this.planeN.value.set(0, 1, 0, 0);
    }
  }
  /** kind: a name, a list of names, a { name: amount } map, or null for clear skies. Whatever is not named fades out. */
  set(kind, amount = 1, seconds = 2, color) {
    const map = !kind ? {} : typeof kind === 'string' ? { [kind]: 1 } : Array.isArray(kind) ? Object.fromEntries(kind.map(k => [k, 1])) : kind;
    for (const k in map) if (!KINDS[k]) console.warn(`fx: no weather called "${k}"`);
    for (const l of this.layers) {
      if (l.until) continue;
      l.goal = Math.min(1, Math.max(0, (map[l.kind] || 0) * amount));
      l.rate = seconds > 0 ? Math.max(Math.abs(l.goal - l.now), 0.001) / seconds : 1e9;
      if (color && l.goal > 0) {
        const c = lin(color);
        l.u.uA.value.set(c[0], c[1], c[2]);
        l.u.uB.value.set(c[0] * 0.8, c[1] * 0.8, c[2] * 0.8);
      }
    }
  }
  /** A shower that comes and goes by itself, whatever the weather. */
  shower(kind, seconds = 4, amount = 1) {
    for (const l of this.layers)
      if (l.kind === kind) {
        l.goal = amount;
        l.rate = amount / 0.5;
        l.until = this.air.time + seconds;
      }
  }
  update(dt) {
    for (const l of this.layers) {
      if (l.until && this.air.time > l.until) {
        l.until = 0;
        l.goal = 0;
        l.rate = 0.6;
      }
      if (l.now !== l.goal) {
        const s = l.rate * dt;
        l.now = l.now < l.goal ? Math.min(l.goal, l.now + s) : Math.max(l.goal, l.now - s);
      }
      l.mesh.visible = l.now > 0.001;
    }
  }
  clear() {
    for (const l of this.layers)
      if (l.until) {
        l.until = 0;
        l.now = l.goal = 0;
        l.mesh.visible = false;
      }
  }
  dispose() {
    for (const l of this.layers) {
      l.mesh.removeFromParent();
      l.mesh.geometry.dispose();
      l.mesh.material.dispose();
    }
  }
}
