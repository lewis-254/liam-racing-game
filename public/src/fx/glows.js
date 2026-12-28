// Light you can see: lamp halos, flares, rays, rings, and pools of light lying on the road. All additive, three draw calls (on the road / riding on cars / let go into the world).
import * as THREE from 'three';
import { Ring, Batch, VS, FS, fxMaterial, fxMesh, quadGeo, rnd } from './common.js';
import { noiseTexture } from './atlas.js';

/** Up to FACE these turn to the camera (X.x = half size, Y.x = height ratio, X.y = turn). After it they lie in the plane of X and Y. */
export const GLOW = { halo: 0, flare: 1, rays: 2, ring: 3, flash: 4, pool: 5, stained: 6, shock: 7, disc: 8, under: 9, ripple: 10, beam: 11 };
const GLOW_VS = `
attribute vec4 a0,a1,a2,a3;varying vec2 vUv;varying vec3 vC,vW;varying vec4 vP;
void main(){float ty=a0.w,age=uT-a1.w,u=-a2.w;if(a2.w>0.){u=age/a2.w;if(age<0.||u>=1.)CULL}                                          // life > 0: on its own clock. life <= 0: ridden by a car, which says how far along it is
 vec2 q=position.xy;vec3 p=a0.xyz;float k=1.,b=1.;float o=1.-(1.-u)*(1.-u)*(1.-u);if(a2.w>0.&&(ty<4.5||ty>10.5))p+=ty<4.5?vec3(a1.z,a2.yz)*age:vec3(0.);
 if(u>0.||a2.w>0.){if(ty<1.5){b=(1.-u)*(1.-u);k=.7+.5*o;}else if(ty<2.5){k=.35+.75*o;b=(1.-u)*(1.-u);}else if(ty<3.5||(ty>6.5&&ty<7.5)||(ty>9.5&&ty<10.5)){k=.06+.94*o;b=(1.-u)*sqrt(1.-u);}else if(ty<4.5){k=.55+.6*o;b=pwr(1.-u,2.5);}else b=(1.-u)*(1.-u);}
 vec4 mv;vUv=q;vW=p;float size;
 if(ty<4.5||ty>10.5){float c=cos(a1.y),s=sin(a1.y);mv=viewMatrix*vec4(p,1.);if(mv.z>-.3)CULL float d=-mv.z;size=a1.x;b*=smoothstep(.4,2.5,d);mv.xyz*=1.-min(.3,.3*d)/d;
  if(ty>10.5){vec3 ax=(viewMatrix*vec4(a2.xyz,0.)).xyz;vec2 e=normalize(ax.xy+1e-5);mv.xyz+=ax*(q.y*.5+.5);mv.xy+=vec2(e.y,-e.x)*q.x*size*(.35+.65*(q.y*.5+.5));}
  else{vec2 r=q*k*size*vec2(1.,a2.x);mv.xy+=vec2(r.x*c-r.y*s,r.x*s+r.y*c);}}
 else{vec3 n=normalize(cross(a2.xyz,a1.xyz)+1e-6);if(ty<7.5||ty>8.5)n*=sign(n.y+.001);vec3 w=p+(a1.xyz*q.x+a2.xyz*q.y)*k+n*.03;vW=w;mv=viewMatrix*vec4(w,1.);float d=max(-mv.z,.5);if(ty<7.5||ty>8.5)mv.xyz*=1.-min(.12,.02*d)/d;}
 vC=a3.rgb*b;
 #ifdef USE_FOG
  vC*=1.-fogAmount(p-cameraPosition);
 #endif
 vP=vec4(ty,u,a3.w,age);gl_Position=projectionMatrix*mv;if(ty<4.5){vec4 f=projectionMatrix*vec4(mv.xy,mv.z+min(size*k*1.3,-mv.z*.6),1.);gl_Position.z=f.z/f.w*gl_Position.w;}}`; // a glow is not a disc standing in the road: test its depth nearer to us
const GLOW_FS = `
uniform sampler2D uNz;varying vec2 vUv;varying vec3 vC,vW;varying vec4 vP;
float grain(){vec4 a=texture2D(uNz,vW.xz*.11),b=texture2D(uNz,vW.xz*.9);return .45+.75*a.r+.5*(b.a-.5)+.35*(b.g-.5);}                 // light skating over a rough road
void main(){float t=vP.x,u=vP.y,sd=vP.z;vec2 q=vUv;float r=length(q);vec3 c=vec3(0.);
 if(t<.5){if(r>1.)discard;float e=1.-r;c=vC*(e*e*e*.55+exp(-r*r*34.)*1.6);}
 else if(t<1.5){if(r>1.)discard;float e=1.-r;float s=exp(-abs(q.y)*42.)*pwr(1.-abs(q.x),3.)+.35*exp(-abs(q.x)*60.)*pwr(1.-abs(q.y),4.);c=vC*(e*e*e*.3+exp(-r*r*90.)*2.6+s*.55);}
 else if(t<2.5){if(r>1.)discard;float a=atan(q.y,q.x+1e-5);float n=texture2D(uNz,vec2(a*.955+sd,sd+u*.12)).g*texture2D(uNz,vec2(a*.318-sd,.3+u*.2)).r;float ray=smoothstep(.2,.42,n);c=vC*(ray*pwr(1.-r,1.6)*1.5*smoothstep(.0,.16,r)+exp(-r*r*20.)*1.4);}
 else if(t<3.5){float w=mix(.3,.05,u),d=(r-(1.-w))/w;if(abs(d)>1.)discard;c=vC*sqr(1.-abs(d));}
 else if(t<4.5){if(r>1.)discard;float e=1.-r;float a=atan(q.y,q.x+1e-5),s=.75+.5*texture2D(uNz,vec2(a*.955+sd,.37)).g;c=vC*(e*e*e*s+exp(-r*r*30.)*1.8);}
 else if(t<5.5){if(r>1.)discard;float e=1.-r*r;c=vC*e*e*e*grain();}
 else if(t<6.5){                                                               // the Sunbird's light through its own glass: feather-shaped panes of colour laid on the road
  vec2 s=vec2(abs(q.x),q.y);vec2 w=s-vec2(.1,-.06);float a=atan(w.y+.12,w.x),d=length(w);float f=a*5.2+.4*sin(d*5.-vP.w*1.4),id=floor(f),x=abs(fract(f)-.5)*2.;float tip=.62+.2*sin(id*2.4+1.);
  float vane=smoothstep(1.,.72,x+smoothstep(tip-.25,tip+.12,d)*.9)*smoothstep(.02,.2,d);float bars=.72+.28*sin(d*46.-x*7.-vP.w*3.);float pulse=exp(-sqr(fract(d*1.1-vP.w*.75+id*.13)-.5)*26.);
  vec3 g=mix(vec3(1.,.78,.3),vec3(1.,.38,.08),smoothstep(.1,.75,d));g=mix(g,vec3(1.,.16,.2),smoothstep(.45,.95,d)*.75);float fall=max(0.,1.-r);c=vC*(g*(vane*bars*(.75+1.7*pulse)*fall*1.5+fall*fall*.6))*grain();}
 else if(t<7.5){float w=mix(.42,.1,u);if(r>1.)discard;float d=(r-(1.-w))/w;float e=d>0.?exp(-d*7.):exp(d*2.4);float n=.6+.8*texture2D(uNz,vec2(atan(q.y,q.x+1e-5)*.955,r*.4-u)).g;c=vC*e*n*smoothstep(1.,.96,r);}
 else if(t<8.5){if(r>1.)discard;float ring=smoothstep(.38,.46,r)*smoothstep(1.,.9,r);c=vC*(ring*(.75+.25*sin(r*60.))+(1.-r)*.1);}
 else if(t<9.5){vec2 a=abs(q);float d=length(max(a-vec2(.42,.62),0.));if(d>.38)discard;float e=1.-d/.38;c=vC*e*e*(.35+.65*smoothstep(.2,.75,max(a.x*1.5,a.y*1.1)))*grain();}
 else if(t<10.5){if(r>1.)discard;float w=sin((r-u*.4)*26.)*.5+.5;c=vC*w*w*smoothstep(1.,.6,r)*smoothstep(0.,.25,r)*.6;}
 else{float y=q.y*.5+.5;float x=1.-abs(q.x);c=vC*x*x*(1.-y)*(1.-y)*(.7+.5*texture2D(uNz,vec2(q.x*.2+sd,y*.3-vP.w*.2)).r);}
 gl_FragColor=vec4(max(c,0.),0.);}`;

export class Glows {
  constructor(scene, air) {
    this.air = air;
    this.dim = 1;
    const mat = fxMaterial(air, {
      vertexShader: VS + GLOW_VS,
      fragmentShader: FS + GLOW_FS,
      uniforms: { uNz: { value: noiseTexture() } },
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.batch = new Batch(160, 16);
    this.low = new Batch(96, 16);
    this.ring = new Ring(160, 16);
    const names = ['a0', 'a1', 'a2', 'a3'];
    this.live = fxMesh(air, this.batch.attrs(quadGeo(), names), mat, 13, 'fx:glows');
    this.free = fxMesh(air, this.ring.attrs(quadGeo(), names), mat, 13, 'fx:flashes');
    this.road = fxMesh(air, this.low.attrs(quadGeo(), names), mat, 4, 'fx:pools', 3);
    this.mat = mat;
    scene.add(this.road, this.live, this.free);
  }
  _put(a, o, ty, x, y, z, Xx, Xy, Xz, Yx, Yy, Yz, r, g, b, sd, t0, life) {
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = ty;
    a[o + 4] = Xx;
    a[o + 5] = Xy;
    a[o + 6] = Xz;
    a[o + 7] = t0;
    a[o + 8] = Yx;
    a[o + 9] = Yy;
    a[o + 10] = Yz;
    a[o + 11] = life;
    a[o + 12] = r;
    a[o + 13] = g;
    a[o + 14] = b;
    a[o + 15] = sd;
  }
  /** For this frame only. Facing glow of half size s. at: 0, or how far (0..1) through its life it is. */
  face(ty, x, y, z, s, r, g, b, turn = 0, ratio = 1, sd = 0, at = 0) {
    this._put(this.batch.a, this.batch.next(), ty, x, y, z, s, turn, 0, ratio, 0, 0, r, g, b, sd, 0, -at);
  }
  /** For this frame only. Lies in the plane of X and Y (both half extents, world space). */
  flat(ty, x, y, z, Xx, Xy, Xz, Yx, Yy, Yz, r, g, b, sd = 0, at = 0) {
    this._put(this.low.a, this.low.next(), ty, x, y, z, Xx, Xy, Xz, Yx, Yy, Yz, r, g, b, sd, 0, -at);
  }
  /** Let go: plays itself out over life seconds, drifting with (vx,vy,vz). .dim turns all of these down for players who asked for fewer flashes. */
  pop(ty, x, y, z, s, life, r, g, b, vx = 0, vy = 0, vz = 0, late = 0, turn = 0, ratio = 1) {
    const t = this.air.time + late,
      k = this.dim;
    this._put(
      this.ring.a,
      this.ring.next(t + life),
      ty,
      x + vx * late,
      y + vy * late,
      z + vz * late,
      s,
      turn,
      vx,
      ratio,
      vy,
      vz,
      r * k,
      g * k,
      b * k,
      rnd() * 10,
      t,
      life,
    );
  }
  popFlat(ty, x, y, z, Xx, Xy, Xz, Yx, Yy, Yz, life, r, g, b, late = 0) {
    const t = this.air.time + late,
      k = this.dim;
    this._put(this.ring.a, this.ring.next(t + life), ty, x, y, z, Xx, Xy, Xz, Yx, Yy, Yz, r * k, g * k, b * k, rnd() * 10, t, life);
  }
  beam(x, y, z, dx, dy, dz, w, life, r, g, b, late = 0) {
    const t = this.air.time + late;
    this._put(this.ring.a, this.ring.next(t + life), GLOW.beam, x, y, z, w, 0, 0, dx, dy, dz, r, g, b, rnd() * 10, t, life);
  }
  flush() {
    this.low.flush(this.road);
    this.batch.flush(this.live);
    this.ring.flush(this.free, this.air.time);
  }
  clear() {
    this.batch.n = this.low.n = 0;
    this.ring.clear();
  }
  dispose() {
    for (const m of [this.road, this.live, this.free]) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.mat.dispose();
  }
}
