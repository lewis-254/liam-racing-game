// Things that happen once: the egg cracking, geysers, bass rings, lightning, crashes, the finish. Everything is launched at the moment of the call,
// late births included, so a burst costs nothing to run afterwards.
import * as THREE from 'three';
import { G } from '../render/shared.js';
import { TAU, lerp, sat } from '../core/math.js';
import { Ring, VS, FS, fxMaterial, fxMesh, stripGeo, quadGeo, rnd, rr, r1, lin } from './common.js';
import { noiseTexture } from './atlas.js';
import { P, S, B } from './particles.js';
import { GLOW } from './glows.js';

/* ------------------------------------------------ lightning: short glowing capsules, placed end to end */
const BOLT_VS = `
attribute vec4 a0,a1,a2;varying vec2 vUv;varying vec4 vA;
void main(){float age=uT-a2.x;if(age<0.||age>a2.y)CULL float reach=smoothstep(0.,1.,age/.045);if(a2.z>reach)CULL                                  // the leader comes down first
 vec4 a=viewMatrix*vec4(a0.xyz,1.),b=viewMatrix*vec4(a1.xyz,1.);if(a.z>-1.||b.z>-1.)CULL vec2 pa=a.xy/-a.z,pb=b.xy/-b.z,e=pb-pa;float l=length(e);e=l>1e-6?e/l:vec2(0.,1.);vec4 m=mix(a,b,position.y*.5+.5);
 float w=max(mix(a0.w,a1.w,position.y*.5+.5),uPx*-m.z*.7);float R=w*16.+uPx*-m.z*6.;m.xy+=vec2(e.y,-e.x)*position.x*R+e*position.y*R*.9;vUv=position.xy;float len=length(b.xyz-a.xyz);vA=vec4(R/(len*.5+R*.9),w/R,0.,0.);
 float s=age-.045;float f=s<0.?.55:exp(-s*16.)*1.6+exp(-max(s-.09,0.)*20.)*step(.09,s)*1.1+exp(-max(s-.2,0.)*13.)*step(.2,s)*.8;vA.z=f*a2.w*(1.-smoothstep(.75,1.,age/a2.y));gl_Position=projectionMatrix*m;}`;
const BOLT_FS = `
varying vec2 vUv;varying vec4 vA;void main(){float y=max(abs(vUv.y)-(1.-vA.x),0.)/vA.x;float r=length(vec2(vUv.x,y));if(r>1.)discard;float k=r/max(vA.y,.02);float e=1.-r;gl_FragColor=vec4((vec3(1.,.97,1.)*exp(-k*k*.7)*16.+vec3(.5,.55,1.)*exp(-k*.55)*3.4+vec3(.24,.22,.85)*e*e*e*.55)*vA.z,0.);}`;

/* ------------------------------------------------ bass ring: a swell in the air that rolls out along the ground */
const BASS_VS = `
attribute vec4 a0,a1,a2;varying vec2 vUv;varying vec3 vC,vN,vR;varying vec4 vA,vFog;
void main(){float u=(uT-a0.w)/a1.w;if(u<0.||u>=1.)CULL float th=position.y*6.2832;float R=a2.x*(.04+.96*(1.-pwr(1.-u,1.6)));float wd=mix(.7,2.1,u)*a2.y;float x=position.x;float beat=sqr(.5+.5*sin(th*24.+a2.z))*.5+.5;float h=(1.-x*x)*mix(1.35,.75,u)*a2.y*(.82+.3*beat);
 vec3 o=vec3(cos(th),0.,sin(th));vec3 p=a0.xyz+o*(R+x*wd)+vec3(0.,h+.03,0.);vN=normalize(o*x*1.4+vec3(0.,1.,0.));vUv=vec2(x,position.y);vC=a1.xyz;vA=vec4(u,beat,a2.z,R);vR=p-cameraPosition;vFog=airFog(p);vA.z=smoothstep(2.5,11.,length(vR));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const BASS_FS = `
#include <fog_pars_fragment>
uniform sampler2D uNz;
#ifndef USE_FOG
uniform vec3 uSunDir,uSkyMid;vec3 skyGradient(vec3 d){return uSkyMid;}
#endif
varying vec2 vUv;varying vec3 vC,vN,vR;varying vec4 vA,vFog;
void main(){float x=vUv.x,u=vA.x;vec3 r=normalize(vR),n=normalize(vN);if(dot(n,r)>0.)n=-n;float f=sqr(1.-abs(dot(n,r)));
 vec3 bent=refract(r,n,.72);bent.y=abs(bent.y);vec3 air=skyGradient(normalize(bent))*.85+skyGradient(reflect(r,n))*f*.6;                            // the sky, bent the wrong way: reads as a lens of air
 float env=(1.-u)*smoothstep(0.,.06,u);float comp=pwr(.5+.5*sin(x*11.-uT*26.),6.);float crest=exp(-sqr((x-.45)*4.2)),lip=smoothstep(.82,.97,abs(x))*.6;
 env*=vA.z;vec3 glow=vC*(crest*2.1+comp*.8*vA.y+lip*.7+f*.7);float a=(.16+.45*f+.18*comp)*(1.-smoothstep(.75,1.,abs(x)))*env;gl_FragColor=vec4((air*a+glow*env*(.35+.65*vA.y))*(1.-vFog.a),a);}`;

/* ------------------------------------------------ paper streamers for the finish */
const STREAM_VS = `
attribute vec4 a0,a1,a2,a3;varying vec2 vUv;varying vec3 vC;varying vec4 vFog;varying float vL;
vec3 at(float s,float age){float t=max(age-s*.42,0.),d=1.7,E=(1.-exp(-d*t))/d;vec3 w=vec3(uWind.x,0.,uWind.y)*uWind.z;vec3 p=a0.xyz+a1.xyz*E+w*(t-E)+vec3(0.,-3.6/d*(t-E),0.);float g=min(t*1.4,1.),th=s*a3.x*30.+a3.y*6.28+t*2.,r=(.05+.2*a3.y)*g*(.4+s);
 p+=vec3(cos(th)*r,sin(th*1.0)*r*.6,sin(th)*r)+g*.25*vec3(sin(s*5.+t*2.+a3.y*20.),0.,cos(s*4.-t*1.7+a3.y*30.));p.y=max(p.y,a3.z+.02+.05*fract(s*7.));return p;}
void main(){float age=uT-a0.w,u=age/a1.w;if(age<0.||u>=1.)CULL float s=position.y;vec3 p=at(s,age),T=normalize(at(s+.015,age)-at(s-.015,age)+vec3(1e-5));vec3 S=normalize(cross(T,vec3(.2,1.,.1))),N=cross(S,T);float w=max(.055,uPx*length(p-cameraPosition)*.8)*(1.-smoothstep(.9,1.,u));vec3 wp=p+S*position.x*w;
 vec3 r=normalize(wp-cameraPosition);if(dot(N,r)>0.)N=-N;float nl=dot(N,uSunDir);vC=a2.rgb*(uKey*(max(nl,0.)+max(-nl,0.)*.45)+mix(uAmbD,uAmbU,N.y*.5+.5)+airLocal(p))+uKey*pwr(max(dot(reflect(r,N),uSunDir),0.),18.)*.7;vFog=airFog(wp);vUv=vec2(position.x,s);vL=smoothstep(.3,2.,length(wp-cameraPosition));gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
const STREAM_FS = `varying vec2 vUv;varying vec3 vC;varying vec4 vFog;varying float vL;void main(){float a=vL*smoothstep(1.,.85,abs(vUv.x));vec3 c=mix(vC,vFog.rgb,vFog.a);gl_FragColor=vec4(c*a,a);}`;

const PAPER = ['#ffb21a', '#e0221b', '#12b5ae', '#7a5be0', '#ff7e98', '#fffdf6'].map(lin),
  GOLD = lin('#ffc83d');
const GREY = lin('#cbc8c5'),
  seg = new Float32Array(4 * 400);

export class Bursts {
  constructor(scene, air, fx) {
    this.fx = fx;
    this.air = air;
    this.strike = 0;
    this.struck = false;
    this.power = 1;
    this.hit = new THREE.Vector3();
    const nz = { value: noiseTexture() };
    this.bolt = new Ring(900, 12);
    this.boltMesh = fxMesh(
      air,
      this.bolt.attrs(quadGeo(), ['a0', 'a1', 'a2']),
      fxMaterial(air, { vertexShader: VS + BOLT_VS, fragmentShader: FS + BOLT_FS, fog: false }),
      17,
      'fx:bolts',
    );
    this.bass = new Ring(6, 12);
    this.bassMesh = fxMesh(
      air,
      this.bass.attrs(stripGeo(10, 120), ['a0', 'a1', 'a2']),
      fxMaterial(air, { vertexShader: VS + BASS_VS, fragmentShader: FS + BASS_FS, uniforms: { uNz: nz } }),
      9,
      'fx:bass',
    );
    this.paper = new Ring(72, 16);
    this.paperMesh = fxMesh(
      air,
      this.paper.attrs(stripGeo(1, 46), ['a0', 'a1', 'a2', 'a3']),
      fxMaterial(air, { vertexShader: VS + STREAM_VS, fragmentShader: FS + STREAM_FS }),
      11,
      'fx:streams',
    );
    scene.add(this.boltMesh, this.bassMesh, this.paperMesh);
  }
  run(name, x, y, z, k, col, dir, vx, vy, vz, gy) {
    const f = this[name];
    if (typeof f !== 'function' || !NAMES.has(name)) {
      console.warn(`fx: no burst called "${name}"`);
      return;
    }
    f.call(this, x, y, z, k, col, dir, vx, vy, vz, gy);
  }

  /* The egg opens: light finds the cracks first, then the shell goes. */
  eggCrack(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx,
      c = col || GOLD;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + rnd() * 0.5,
        e = rr(-0.5, 0.95),
        l = rr(1.6, 3.4) * k,
        h = Math.sqrt(1 - e * e);
      g.beam(x, y, z, Math.cos(a) * h * l, e * l, Math.sin(a) * h * l, 0.16 * k, rr(0.7, 1.15), 2.2, 1.35, 0.45, rnd() * 0.12);
    }
    g.pop(GLOW.flash, x, y, z, 1.5 * k, 0.5, 3.2, 1.9, 0.7, vx, vy, vz, 0.12);
    g.pop(GLOW.rays, x, y, z, 3.4 * k, 1.2, 1.5, 0.85, 0.28, vx, vy, vz, 0.1);
    g.pop(GLOW.ring, x, y, z, 2.4 * k, 0.55, 1.4, 0.85, 0.3, vx, vy, vz, 0.14);
    for (let i = 0; i < 20 * q; i++) {
      const a = rnd() * TAU,
        e = rr(-0.3, 1),
        h = Math.sqrt(1 - e * e),
        s = rr(1.8, 5) * k;
      p.bit(
        B.shell,
        x + Math.cos(a) * h * 0.16 * k,
        y + e * 0.2 * k,
        z + Math.sin(a) * h * 0.16 * k,
        vx + Math.cos(a) * h * s,
        vy + e * s + 1.6,
        vz + Math.sin(a) * h * s,
        rr(0.35, 1) * k,
        rr(0.7, 1.2),
        c,
        1,
        gy,
        0.1,
      );
    }
    for (let i = 0; i < 46 * q; i++) {
      const a = rnd() * TAU,
        s = rr(0.3, 3.4) * k;
      p.spark(
        rnd() < 0.8 ? S.ember : S.glint,
        x,
        y,
        z,
        vx + Math.cos(a) * s,
        vy + rr(-0.4, 3.4) * k,
        vz + Math.sin(a) * s,
        rr(0.6, 1.5),
        rr(0.6, 1.5),
        null,
        1.1,
        1,
        0,
        1,
        0,
        0.08 + rnd() * 0.3,
      );
    }
    for (let i = 0; i < 7; i++)
      p.bit(B.feather, x, y, z, vx + r1() * 1.6 * k, vy + rr(1, 3) * k, vz + r1() * 1.6 * k, rr(0.7, 1.1) * k, 1.2, null, 1, gy, 0.16 + rnd() * 0.3);
  }

  /* Ignition: a ring of fire that jumps off the road, a spiral of sparks, the first loose feathers. The flash itself rides with the car (see car.js). */
  ignite(x, y, z, vx, vy, vz, k) {
    const { particles: p, q } = this.fx;
    for (let i = 0; i < 44 * q; i++) {
      const a = (i / (44 * q)) * TAU + r1() * 0.1,
        c = Math.cos(a),
        s = Math.sin(a),
        r = 1.05 * k,
        o = rr(2.5, 7) * k,
        l = rnd() * 0.08;
      p.puff(
        P.flame,
        x + c * r + vx * l,
        y + 0.25,
        z + s * r * 1.6 + vz * l,
        vx * 0.97 + c * o,
        rr(1.5, 5.5),
        vz * 0.97 + s * o,
        rr(1.2, 2.3) * k,
        rr(0.8, 1.4),
        null,
        0.8,
        y,
        l,
      );
    }
    for (let i = 0; i < 95 * q; i++) {
      const a = rnd() * TAU,
        h = rnd(),
        c = Math.cos(a),
        s = Math.sin(a),
        sw = rr(3, 8) * k,
        l = rnd() * 0.16;
      p.spark(
        rnd() < 0.55 ? S.sparkGold : S.ember,
        x + c * 0.9 + vx * l,
        y + 0.3 + h,
        z + s * 1.4 + vz * l,
        vx * 0.92 - s * sw + c * sw * 0.7,
        rr(1.5, 8.5) * k,
        vz * 0.92 + c * sw + s * sw * 0.7,
        rr(0.8, 1.6),
        rr(0.7, 1.5),
        null,
        1.15,
        3,
        0,
        1,
        0,
        l,
      );
    }
    for (let i = 0; i < 10 * q; i++) {
      const l = rnd() * 0.2;
      p.bit(
        B.feather,
        x + r1() + vx * l,
        y + 1 + rnd(),
        z + r1() + vz * l,
        vx * 0.9 + r1() * 4,
        rr(1, 4.5),
        vz * 0.9 + r1() * 4,
        rr(0.8, 1.4),
        rr(0.8, 1.2),
        null,
        1.1,
        y,
        l,
      );
    }
  }
  sunbirdIgnite(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const g = this.fx.glows;
    g.pop(GLOW.flash, x, y + 0.8, z, 3.6 * k, 0.42, 2.6, 1.35, 0.42, vx, vy, vz);
    g.pop(GLOW.rays, x, y + 0.8, z, 6 * k, 0.85, 1.9, 0.95, 0.28, vx, vy, vz);
    const R = 12 * k;
    g.popFlat(GLOW.shock, x, gy, z, R, 0, 0, 0, 0, R, 0.8, 1.9, 0.95, 0.26);
    this.ignite(x, gy, z, vx, vy, vz, k);
  }

  /* A geyser: a white-hot plume of water shouldering up, spray peeling off the top, and rain on the way down. About a second and a half. */
  geyser(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx;
    const c = col;
    for (let i = 0; i < 4; i++) g.popFlat(GLOW.ripple, x, gy, z, (2.6 + i * 0.7) * k, 0, 0, 0, 0, (2.6 + i * 0.7) * k, 0.9, 0.5, 0.56, 0.6, i * 0.16);
    const h = Math.sqrt(k);
    for (let i = 0; i < 64 * q; i++) {
      const f = i / (64 * q),
        a = rnd() * TAU,
        r = rnd() * 0.22 * k,
        s = rnd() * rnd() * 1.5 * k;
      p.puff(
        P.plume,
        x + Math.cos(a) * r,
        gy + 0.1,
        z + Math.sin(a) * r,
        Math.cos(a) * s,
        (31 - 9 * f - rnd() * rnd() * 17) * h,
        Math.sin(a) * s,
        rr(0.95, 1.75) * k,
        rr(0.85, 1.15),
        c,
        1,
        gy,
        f * 0.72 + rnd() * 0.03,
      );
    } // the column
    for (let i = 0; i < 58 * q; i++) {
      const f = i / (58 * q),
        a = rnd() * TAU,
        s = rr(0.6, 4.2) * k;
      p.puff(
        i & 1 ? P.drops : P.fine,
        x + Math.cos(a) * 0.2 * k,
        gy + 0.3,
        z + Math.sin(a) * 0.2 * k,
        Math.cos(a) * s,
        (rr(16, 30) - 6 * f) * h,
        Math.sin(a) * s,
        rr(1.4, 2.5) * k,
        rr(2, 2.7),
        c,
        0.95,
        gy,
        f * 0.7,
      );
    } // fingers and falling spray
    for (let i = 0; i < 16 * q; i++) {
      const a = rnd() * TAU,
        s = rr(0.4, 2.2) * k;
      p.puff(
        P.mist,
        x + Math.cos(a) * s * 0.5,
        gy + rr(7, 13) * k,
        z + Math.sin(a) * s * 0.5,
        Math.cos(a) * s,
        rr(-2, 3),
        Math.sin(a) * s,
        rr(2.2, 3.4) * k,
        rr(1.1, 1.6),
        c,
        1.5,
        gy,
        rr(0.55, 1.05),
      );
    } // what the wind takes
    for (let i = 0; i < 30 * q; i++) {
      const a = rnd() * TAU,
        s = rr(1.6, 6) * k;
      p.puff(
        i & 1 ? P.drops : P.steam,
        x + Math.cos(a) * 0.4 * k,
        gy + 0.2,
        z + Math.sin(a) * 0.4 * k,
        Math.cos(a) * s,
        rr(1.5, 7),
        Math.sin(a) * s,
        rr(1, 1.9) * k,
        rr(0.8, 1.2),
        c,
        1,
        gy,
        rnd() * 0.8,
      );
    }
  }

  /* Achieng's sound system. */
  bassRing(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx,
      c = col || lin('#7a5be0'),
      t = this.air.time;
    for (let i = 0; i < 2; i++) {
      const o = this.bass.next(t + i * 0.13 + 1.25),
        a = this.bass.a;
      a[o] = x;
      a[o + 1] = gy;
      a[o + 2] = z;
      a[o + 3] = t + i * 0.13;
      a[o + 4] = c[0] * (0.8 - i * 0.4);
      a[o + 5] = c[1] * (0.8 - i * 0.4);
      a[o + 6] = c[2] * (0.8 - i * 0.4);
      a[o + 7] = 1.25;
      a[o + 8] = 22 * k;
      a[o + 9] = k * (1 - i * 0.35);
      a[o + 10] = rnd() * 6;
      a[o + 11] = 0;
    }
    g.popFlat(GLOW.shock, x, gy, z, 22 * k, 0, 0, 0, 0, 22 * k, 1.2, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6);
    g.popFlat(GLOW.pool, x, gy, z, 6 * k, 0, 0, 0, 0, 6 * k, 0.4, c[0] * 2, c[1] * 2, c[2] * 2);
    for (let i = 0; i < 46 * q; i++) {
      const a = (i / (46 * q)) * TAU,
        s = rr(17, 23) * k;
      p.puff(
        P.dust,
        x + Math.cos(a) * 1.5,
        gy + 0.1,
        z + Math.sin(a) * 1.5,
        Math.cos(a) * s,
        rr(0.6, 1.8),
        Math.sin(a) * s,
        rr(0.8, 1.4) * k,
        rr(0.45, 0.7),
        [0.42, 0.4, 0.4],
        0.55,
        gy,
        0.04,
      );
    }
  }

  /* A bolt from the cloud to the marked ground. Lights the whole sky through G.uFlash. */
  lightning(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx;
    this.strike = this.air.time + 0.04;
    this.struck = false;
    this.power = Math.min(1, k * k) * (g.dim < 1 ? 0.3 : 1);
    this.hit.set(x, gy + 3, z);
    const H = 130;
    this._bolt(x + r1() * 26, gy + H, z + r1() * 26, x, gy, z, 0.085 * k, 7, 1, 0, 1);
    g.pop(GLOW.flash, x, gy + 0.6, z, 5.5 * k, 0.3, 4, 4.4, 7, 0, 0, 0, 0.04);
    g.pop(GLOW.flare, x, gy + 0.5, z, 9 * k, 0.42, 1.8, 2, 3.4, 0, 0, 0, 0.04);
    g.popFlat(GLOW.pool, x, gy, z, 12 * k, 0, 0, 0, 0, 12 * k, 0.5, 3.2, 3.5, 5.6, 0.04);
    g.popFlat(GLOW.shock, x, gy, z, 7 * k, 0, 0, 0, 0, 7 * k, 0.45, 1.4, 1.5, 2.6, 0.05);
    g.popFlat(GLOW.pool, x, gy, z, 1.5 * k, 0, 0, 0, 0, 1.5 * k, 2.4, 2.6, 0.8, 0.2, 0.1);
    for (let i = 0; i < 60 * q; i++) {
      const a = rnd() * TAU,
        s = rr(3, 13) * k;
      p.spark(
        rnd() < 0.5 ? S.sparkWhite : S.spark,
        x,
        gy + 0.1,
        z,
        Math.cos(a) * s,
        rr(2, 11),
        Math.sin(a) * s,
        rr(0.9, 1.8),
        rr(1, 1.8),
        null,
        1.2,
        0.1,
        0,
        1,
        0,
        0.045,
      );
    }
    for (let i = 0; i < 14 * q; i++) {
      const a = rnd() * TAU;
      p.bit(B.debris, x, gy + 0.1, z, Math.cos(a) * rr(2, 7), rr(3, 9), Math.sin(a) * rr(2, 7), rr(0.6, 1.6) * k, 1, null, 0, gy, 0.05);
    }
    for (let i = 0; i < 16 * q; i++) {
      const a = rnd() * TAU,
        s = rr(1, 4) * k;
      p.puff(
        i & 1 ? P.soot : P.steam,
        x,
        gy + 0.2,
        z,
        Math.cos(a) * s,
        rr(0.6, 3),
        Math.sin(a) * s,
        rr(1, 1.7) * k,
        rr(0.8, 1.2),
        null,
        0.75,
        gy,
        0.06,
      );
    }
  }
  /** Midpoint displacement without garbage: positions go through a small static array. */
  _bolt(x0, y0, z0, x1, y1, z1, w, depth, bright, s0, s1) {
    const n = 1 << depth,
      L = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    seg[0] = x0;
    seg[1] = y0;
    seg[2] = z0;
    seg[n * 3] = x1;
    seg[n * 3 + 1] = y1;
    seg[n * 3 + 2] = z1;
    let j = L * (depth > 5 ? 0.1 : 0.15);
    for (let st = n; st > 1; st >>= 1) {
      const h = st >> 1;
      for (let i = h; i < n; i += st) {
        const a = (i - h) * 3,
          b = (i + h) * 3,
          c = i * 3;
        seg[c] = (seg[a] + seg[b]) / 2 + r1() * j;
        seg[c + 1] = (seg[a + 1] + seg[b + 1]) / 2 + r1() * j * 0.3;
        seg[c + 2] = (seg[a + 2] + seg[b + 2]) / 2 + r1() * j;
      }
      j *= 0.58;
    }
    const t = this.air.time,
      A = this.bolt.a,
      life = 0.52,
      forks = [];
    for (let i = 0; i < n; i++) {
      const o = this.bolt.next(t + life),
        c = i * 3,
        f = i / n;
      A[o] = seg[c];
      A[o + 1] = seg[c + 1];
      A[o + 2] = seg[c + 2];
      A[o + 3] = w * lerp(1, depth > 5 ? 0.8 : 0.25, f);
      A[o + 4] = seg[c + 3];
      A[o + 5] = seg[c + 4];
      A[o + 6] = seg[c + 5];
      A[o + 7] = w * lerp(1, depth > 5 ? 0.8 : 0.25, (i + 1) / n);
      A[o + 8] = t;
      A[o + 9] = life;
      A[o + 10] = lerp(s0, s1, f);
      A[o + 11] = bright * (depth > 5 ? 1 : lerp(1, 0.2, f));
      if (depth > 3 && f > 0.12 && f < 0.86 && rnd() < (depth > 5 ? 0.1 : 0.07) && forks.length < (depth > 5 ? 44 : 12))
        forks.push(seg[c], seg[c + 1], seg[c + 2], lerp(s0, s1, f));
    }
    for (let i = 0; i < forks.length; i += 4) {
      const a = rnd() * TAU,
        l = L * rr(0.12, 0.3) * (depth > 5 ? 1 : 0.6),
        d = rr(0.35, 0.8);
      this._bolt(
        forks[i],
        forks[i + 1],
        forks[i + 2],
        forks[i] + Math.cos(a) * l * (1 - d * 0.4),
        forks[i + 1] - l * d,
        forks[i + 2] + Math.sin(a) * l * (1 - d * 0.4),
        w * 0.55,
        depth > 5 ? 5 : 3,
        bright * 0.5,
        forks[i + 3],
        Math.min(1, forks[i + 3] + 0.25),
      );
    }
  }

  crash(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx,
      dx = dir ? dir.x : 0,
      dy = dir ? dir.y : 0.3,
      dz = dir ? dir.z : 0;
    g.pop(GLOW.flash, x, y, z, 1.4 * k, 0.16, 2.6, 1.7, 0.9, vx * 0.85, 0, vz * 0.85);
    g.pop(GLOW.ring, x, y, z, 1.25 * k, 0.17, 0.5, 0.4, 0.3, vx * 0.85, 0, vz * 0.85);
    this.fx.lamp(x, y + 0.3, z, 1, 0.7, 0.35, 60 * k);
    for (let i = 0; i < 44 * k * q; i++) {
      const s = rr(1.5, 9);
      p.spark(
        rnd() < 0.7 ? S.spark : S.sparkWhite,
        x,
        y,
        z,
        vx * 0.6 + (dx * 0.8 + r1() * 0.8) * s,
        vy * 0.5 + (dy * 0.7 + rr(-0.2, 0.8)) * s,
        vz * 0.6 + (dz * 0.8 + r1() * 0.8) * s,
        rr(0.8, 1.5),
        rr(0.7, 1.3),
        null,
        1.1,
        y - gy,
      );
    }
    for (let i = 0; i < 12 * k * q; i++) {
      const s = rr(1, 5.5);
      p.bit(
        B.debris,
        x,
        y,
        z,
        vx * 0.65 + (dx + r1()) * s,
        rr(1.5, 5.5),
        vz * 0.65 + (dz + r1()) * s,
        rr(0.5, 1.4),
        rr(0.8, 1.2),
        col && rnd() < 0.5 ? col : null,
        0,
        gy,
      );
    }
    for (let i = 0; i < 6 * k * q; i++)
      p.puff(
        P.smoke,
        x + r1() * 0.3,
        y + r1() * 0.2,
        z + r1() * 0.3,
        vx * 0.5 + (dx + r1()) * 1.6,
        rr(0.3, 1.6),
        vz * 0.5 + (dz + r1()) * 1.6,
        rr(0.8, 1.3) * k,
        0.7,
        GREY,
        0.42,
        gy,
      );
  }

  splash(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx;
    for (let i = 0; i < 3; i++) g.popFlat(GLOW.ripple, x, gy, z, (2.2 + i) * k, 0, 0, 0, 0, (2.2 + i) * k, 0.9, 0.4, 0.46, 0.5, i * 0.13);
    const n = 40 * q;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r1() * 0.12,
        s = rr(2.2, 5) * k,
        c = Math.cos(a),
        d = Math.sin(a);
      p.puff(
        i & 1 ? P.drops : P.fine,
        x + c * 0.5 * k,
        gy + 0.1,
        z + d * 0.5 * k,
        vx * 0.45 + c * s,
        rr(3.4, 8) * Math.sqrt(k),
        vz * 0.45 + d * s,
        rr(1, 1.7) * k,
        rr(0.95, 1.35),
        col,
        0.95,
        gy,
        rnd() * 0.05,
      );
      if (i % 3 === 0)
        p.puff(
          P.mist,
          x + c * 0.4 * k,
          gy + 0.2,
          z + d * 0.4 * k,
          vx * 0.4 + c * s * 0.8,
          rr(1.4, 4),
          vz * 0.4 + d * s * 0.8,
          rr(1.1, 1.8) * k,
          1,
          col,
          1,
          gy,
        );
    }
  }

  /* Paper cannons in pairs, one each side of the road, the later pairs further on so that the car drives down an avenue of paper. dir: the way the road runs. */
  finish(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx,
      fx = dir ? dir.x : 0,
      fz = dir ? dir.z : -1,
      rx = -fz,
      rz = fx,
      t = this.air.time,
      car = this.fx._near(this.hit.set(x, y, z), 60),
      gap = Math.max(15, (car ? car.sim.speed : 0) * 0.64);
    for (let n = 0; n < 3; n++)
      for (let sd = -1; sd <= 1; sd += 2) {
        const X = x + rx * sd * 7 * k + fx * gap * n,
          Z = z + rz * sd * 7 * k + fz * gap * n,
          w = n * 0.26 + (sd > 0 ? 0.05 : 0),
          th = Math.sqrt(k);
        g.pop(GLOW.flash, X, gy + 1, Z, 1.7, 0.22, 2.4, 1.7, 0.8, 0, 0, 0, w);
        for (let i = 0; i < 3; i++)
          p.puff(P.smoke, X, gy + 1, Z, -sd * rx * 2 + r1(), rr(2, 6), -sd * rz * 2 + r1(), rr(1, 1.5), 0.8, null, 0.5, gy, w);
        for (let i = 0; i < 105 * q; i++) {
          const u = rr(6, 19) * th,
            o = -sd * rr(-2, 13) * th,
            f = rr(-8, 8);
          p.bit(
            B.confetti,
            X,
            gy + 1,
            Z,
            rx * o + fx * f,
            u,
            rz * o + fz * f,
            rr(1.3, 2.5),
            rr(0.85, 1.25),
            PAPER[(rnd() * 6) | 0],
            1,
            gy,
            w + rnd() * rnd() * 0.45,
          );
        }
        for (let i = 0; i < 11 * q; i++) {
          const late = w + rnd() * 0.3,
            life = rr(3.2, 4.6),
            o = this.paper.next(t + late + life),
            a = this.paper.a,
            c = PAPER[(rnd() * 6) | 0],
            u = rr(11, 21) * th,
            s = -sd * rr(2, 14) * th,
            f = rr(-8, 8);
          a[o] = X;
          a[o + 1] = gy + 1;
          a[o + 2] = Z;
          a[o + 3] = t + late;
          a[o + 4] = rx * s + fx * f;
          a[o + 5] = u;
          a[o + 6] = rz * s + fz * f;
          a[o + 7] = life;
          a[o + 8] = c[0];
          a[o + 9] = c[1];
          a[o + 10] = c[2];
          a[o + 11] = 1;
          a[o + 12] = rr(0.7, 1.5);
          a[o + 13] = rnd();
          a[o + 14] = gy;
          a[o + 15] = 0;
        }
        for (let i = 0; i < 16 * q; i++)
          p.spark(
            S.glint,
            X,
            gy + 1,
            Z,
            -sd * rx * rr(0, 7) + r1() * 3,
            rr(4, 13),
            -sd * rz * rr(0, 7) + r1() * 3,
            rr(0.9, 1.8),
            rr(1, 2.4),
            null,
            1,
            1,
            0,
            1,
            0,
            w + rnd() * 0.3,
          );
      }
    this.fx.sky.shower('confetti', 5, sat(k));
  }

  pickupCoin(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx;
    g.pop(GLOW.flash, x, y, z, 0.55 * k, 0.16, 2, 1.25, 0.35, vx, vy, vz);
    g.pop(GLOW.ring, x, y, z, 0.7 * k, 0.28, 1.3, 0.82, 0.2, vx, vy, vz);
    for (let i = 0; i < 6 * q; i++) {
      const a = (i / 6) * TAU + rnd(),
        s = rr(1, 2.2);
      p.spark(
        S.glint,
        x,
        y,
        z,
        vx * 0.97 + Math.cos(a) * s,
        vy + Math.sin(a) * s + 0.8,
        vz * 0.97 + r1(),
        rr(0.6, 1) * k,
        rr(0.5, 0.9),
        null,
        0.9,
        1,
      );
    }
  }
  pickupNitro(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx;
    g.pop(GLOW.flash, x, y, z, 1.5 * k, 0.24, 2.6, 1.05, 0.22, vx, vy, vz);
    g.pop(GLOW.ring, x, y, z, 1.9 * k, 0.38, 1.8, 0.7, 0.15, vx, vy, vz);
    g.pop(GLOW.ring, x, y, z, 1.4 * k, 0.38, 1.4, 0.95, 0.3, vx, vy, vz, 0.08);
    for (let i = 0; i < 26 * q; i++) {
      const a = rnd() * TAU,
        s = rr(2, 6);
      p.spark(
        i % 3 ? S.sparkGold : S.sparkFlame,
        x,
        y,
        z,
        vx * 0.93 + Math.cos(a) * s,
        vy + rr(-0.5, 4.5),
        vz * 0.93 + Math.sin(a) * s,
        rr(0.8, 1.4),
        rr(0.6, 1),
        null,
        1.1,
        y - gy,
      );
    }
    for (let i = 0; i < 7 * q; i++) {
      const a = rnd() * TAU;
      p.puff(P.flame, x, y, z, vx * 0.97 + Math.cos(a) * 2.4, rr(0.4, 2), vz * 0.97 + Math.sin(a) * 2.4, rr(0.45, 0.8) * k, 0.85, null, 0.7, gy);
    }
  }
  pickupEgg(x, y, z, k, col, dir, vx, vy, vz, gy) {
    const { particles: p, glows: g, q } = this.fx;
    g.pop(GLOW.flash, x, y, z, 2.1 * k, 0.4, 2.6, 1.5, 0.5, vx, vy, vz);
    g.pop(GLOW.rays, x, y, z, 3.4 * k, 0.85, 1.7, 1, 0.32, vx, vy, vz);
    g.pop(GLOW.ring, x, y, z, 2.6 * k, 0.5, 1.7, 1.05, 0.35, vx, vy, vz);
    for (let i = 0; i < 44 * q; i++) {
      const a = (i / 44) * TAU * 2,
        r = 0.5 * k,
        s = rr(1.5, 3.5),
        l = rnd() * 0.15;
      p.spark(
        i % 4 ? S.ember : S.glint,
        x + Math.cos(a) * r + vx * l,
        y + r1() * 0.4,
        z + Math.sin(a) * r + vz * l,
        vx * 0.97 - Math.sin(a) * s,
        vy + rr(0.6, 3.6),
        vz * 0.97 + Math.cos(a) * s,
        rr(0.7, 1.4),
        rr(0.6, 1.1),
        null,
        1.1,
        2,
        0,
        1,
        0,
        l,
      );
    }
    for (let i = 0; i < 6; i++) p.bit(B.feather, x, y, z, vx * 0.95 + r1() * 2, rr(1, 3.4), vz * 0.95 + r1() * 2, rr(0.7, 1.1), 1, null, 1.1, gy);
  }

  flush() {
    const t = this.air.time;
    if (this.strike > 0) {
      const s = this.air.U.uT.value - this.strike;
      if (s >= 0) {
        if (!this.struck) {
          this.struck = true;
          G.uFlash.value = Math.max(G.uFlash.value, this.power);
        }
        this.fx.lamp(this.hit.x, this.hit.y, this.hit.z, 0.7, 0.78, 1, 900 * this.power * Math.exp(-s * 9) * (s > 0.05 && s < 0.09 ? 0.3 : 1));
        if (s > 0.4) this.strike = 0;
      }
    }
    this.bolt.flush(this.boltMesh, t);
    this.bass.flush(this.bassMesh, t);
    this.paper.flush(this.paperMesh, t);
  }
  clear() {
    this.strike = 0;
    this.bolt.clear();
    this.bass.clear();
    this.paper.clear();
  }
  dispose() {
    for (const m of [this.boltMesh, this.bassMesh, this.paperMesh]) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
const NAMES = new Set([
  'eggCrack',
  'sunbirdIgnite',
  'geyser',
  'bassRing',
  'lightning',
  'crash',
  'splash',
  'finish',
  'pickupCoin',
  'pickupNitro',
  'pickupEgg',
]);
