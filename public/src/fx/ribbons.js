// Ribbons that stream from a moving point: the Sunbird's gold, hot lamp trails, wing-tip vapour. Each frame adds one short piece per ribbon.
// Pieces keep most of the speed they were made with, so the silk hangs behind the car in view instead of being left on the road.
import * as THREE from 'three';
import { Ring, VS, FS, fxMaterial, fxMesh, stripGeo, rnd } from './common.js';
import { noiseTexture } from './atlas.js';

export const RIBBON = { gold: 0, heat: 1, air: 2 };
// life s, half width m, flutter m, twist turns/s, then: share of the car's speed it keeps, how fast it loses it
const DEF = [
  [0.95, 0.075, 0.34, 1.5, 0.955, 0.55],
  [0.34, 0.035, 0.015, 0, 0.93, 0.8],
  [0.34, 0.022, 0.05, 0, 0.8, 1.2],
];
const RIB_VS = `
attribute vec4 a0,a1,a2,a3,a4;uniform vec4 uK[${DEF.length}];uniform vec2 uM[${DEF.length}];varying vec2 vUv;varying vec3 vC;varying vec4 vP;varying float vS;
void main(){int k=int(a4.w);float sd=fract(a4.w);vec4 Q=uK[k];vec2 M=uM[k];if(uT-a1.w>Q.x)CULL float v=position.y,b=mix(a0.w,a1.w,v),age=uT-b,u=clamp(age/Q.x,0.,1.);
 vec3 V=mix(a2.xyz,a3.xyz,v);float K=M.x*(1.-exp(-M.y*age))/M.y,dt=max(a1.w-a0.w,1e-3);vec3 p=mix(a0.xyz,a1.xyz,v)+V*K;vec3 T=normalize(V+1e-4),run=(a1.xyz-a0.xyz+(a3.xyz-a2.xyz)*K)/dt-V*M.x*exp(-M.y*age);   // run: which way the ribbon really lies. In a bend that is sideways, not along the speed
 vec3 side=normalize(cross(T,vec3(0.,1.,0.))+1e-5),hi=cross(side,T);float ph=b*13.+sd*40.,f=smoothstep(0.,.55,u)*(.4+.6*u);
 p+=(side*(sin(ph-age*3.)+.45*sin(ph*2.1+age*2.+sd*9.))+hi*(.8*cos(ph*.83-age*2.4+1.)+.35*sin(ph*2.6+2.)))*Q.z*f;
 T=normalize(T*6.+run);vec3 r=p-cameraPosition;float d=length(r);if(d<.5)CULL vec3 S=normalize(cross(T,r/d)+1e-5),N=cross(S,T);float tw=Q.w*(b*6.283+sd*9.)+sin(ph*.7)*.6*step(.01,Q.w);vec3 W=S*cos(tw)+N*sin(tw)*.75;
 float w=Q.y*mix(a2.w,a3.w,v)*mix(.35,1.,smoothstep(0.,.18,u))*pwr(1.-u,.6);w=max(w,uPx*d*.8);p+=W*position.x*w;vUv=vec2(position.x,b);vS=sd;vP=vec4(float(k),u,abs(cos(tw)),smoothstep(1.4,5.5,d));vC=a4.rgb;
 #ifdef USE_FOG
  vC*=1.-fogAmount(r);
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const RIB_FS = `
uniform sampler2D uNz;varying vec2 vUv;varying vec3 vC;varying vec4 vP;varying float vS;
void main(){float x=abs(vUv.x),u=vP.y,t=vUv.y;
 if(vP.x<.5){float n=texture2D(uNz,vec2(vUv.x*.1+vS,t*1.9)).r;float torn=smoothstep(u*1.5-.75,u*1.5-.45,n+.1*(1.-x));float edge=smoothstep(.5,.78,x)*smoothstep(1.,.9,x),fold=.25+.75*vP.z;float pulse=exp(-sqr(fract(t*2.6+uT*1.1+vS)-.5)*50.);
  vec3 c=mix(vec3(1.,.74,.26),vec3(1.,.38,.05),smoothstep(0.,.4,u));c=mix(c,vec3(.9,.08,.08),smoothstep(.35,.95,u));vec3 e=c*(edge*1.7+.7*fold+pulse*1.5);float a=torn*(1.-smoothstep(.6,1.,u))*vP.w*smoothstep(1.,.88,x);gl_FragColor=vec4(e*vC*a,a*.5*min(vC.r,1.));}
 else{float g=exp(-x*x*(vP.x<1.5?4.:3.))-.03;float a=(1.-u)*(1.-u)*vP.w;vec3 c=vP.x<1.5?mix(vC,vC*vec3(.9,.18,.1),smoothstep(0.,.7,u)):vC;gl_FragColor=vec4(c*max(g,0.)*a,0.);}}`;

export class Ribbons {
  constructor(scene, air, q) {
    this.air = air;
    this.ring = new Ring(Math.round(1300 * Math.max(0.5, q)), 20);
    const geo = this.ring.attrs(stripGeo(2, 1), ['a0', 'a1', 'a2', 'a3', 'a4']);
    this.mesh = fxMesh(
      air,
      geo,
      fxMaterial(air, {
        vertexShader: VS + RIB_VS,
        fragmentShader: FS + RIB_FS,
        uniforms: {
          uK: { value: DEF.map(d => new THREE.Vector4(d[0], d[1], d[2], d[3])) },
          uM: { value: DEF.map(d => new THREE.Vector2(d[4], d[5])) },
          uNz: { value: noiseTexture() },
        },
      }),
      12,
      'fx:ribbons',
    );
    scene.add(this.mesh);
  }
  /** A handle for one ribbon. Call push every frame while it is being drawn, cut when it stops. */
  open(type) {
    return { type, on: false, seed: 0, x: 0, y: 0, z: 0, t: 0, vx: 0, vy: 0, vz: 0, w: 0 };
  }
  push(h, x, y, z, w, r, g, b, vx, vy, vz) {
    const t = this.air.time;
    if (h.on) {
      const L = Math.abs(x - h.x) + Math.abs(y - h.y) + Math.abs(z - h.z);
      if (L > 16 || t - h.t > 0.2) h.on = false;
      else if (L < 0.02) return;
    }
    if (h.on) {
      const a = this.ring.a,
        o = this.ring.next(t + DEF[h.type][0]);
      a[o] = h.x;
      a[o + 1] = h.y;
      a[o + 2] = h.z;
      a[o + 3] = h.t;
      a[o + 4] = x;
      a[o + 5] = y;
      a[o + 6] = z;
      a[o + 7] = t;
      a[o + 8] = h.vx;
      a[o + 9] = h.vy;
      a[o + 10] = h.vz;
      a[o + 11] = h.w;
      a[o + 12] = vx;
      a[o + 13] = vy;
      a[o + 14] = vz;
      a[o + 15] = w;
      a[o + 16] = r;
      a[o + 17] = g;
      a[o + 18] = b;
      a[o + 19] = h.type + h.seed;
    } else {
      h.on = true;
      h.seed = rnd() * 0.998;
      w = 0;
    }
    h.x = x;
    h.y = y;
    h.z = z;
    h.t = t;
    h.vx = vx;
    h.vy = vy;
    h.vz = vz;
    h.w = w;
  }
  cut(h) {
    h.on = false;
  }
  flush() {
    this.ring.flush(this.mesh, this.air.time);
  }
  clear() {
    this.ring.clear();
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
