// Boost flames. Each one is a real volume: a small box in which the shader walks through a burning jet with shock diamonds, so it looks right from behind, where the player is.
import * as THREE from 'three';
import { Batch, VS, FS, fxMaterial, fxMesh, rnd } from './common.js';
import { noiseTexture } from './atlas.js';
import { quality } from '../core/quality.js';

const JET_VS = `
attribute vec4 a0,a1,a2;varying vec3 vP,vO;varying vec4 vQ;varying vec2 vF;
void main(){vec3 D=a1.xyz,U=abs(D.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.);vec3 X=normalize(cross(U,D)),Y=cross(D,X);float R=a2.x*2.1,L=a1.w;vec3 l=vec3(position.xy*R,(position.z*.5+.5)*L*1.02-.02*L);
 vec3 wp=a0.xyz+X*l.x+Y*l.y+D*l.z,c=cameraPosition-a0.xyz;vP=l;vO=vec3(dot(c,X),dot(c,Y),dot(c,D));vQ=vec4(a2.x,L,a2.y,a0.w);vF=vec2(1.,a2.z);
 #ifdef USE_FOG
  vF.x=1.-fogAmount(wp-cameraPosition);
 #endif
 vec4 mv=viewMatrix*vec4(wp,1.);mv.xyz*=1.-.12/max(length(mv.xyz),.3);gl_Position=projectionMatrix*mv;}`;
const JET_FS = `
uniform sampler2D uNz;varying vec3 vP,vO;varying vec4 vQ;varying vec2 vF;
vec3 heat(float t){vec3 c=mix(vec3(.42,.012,.004),vec3(1.25,.17,.012),smoothstep(0.,.34,t));c=mix(c,vec3(1.8,.58,.04),smoothstep(.3,.62,t));return mix(c,vec3(2.3,1.55,.6),smoothstep(.62,1.,t));}
void main(){float R=vQ.x,L=vQ.y,pw=vQ.z,sd=vQ.w,B=R*2.1;vec3 rd=normalize(vP-vO);vec3 inv=1./(rd+vec3(1e-5));vec3 t0=(vec3(-B,-B,-.02*L)-vO)*inv,t1=(vec3(B,B,L)-vO)*inv;vec3 a=min(t0,t1),b=max(t0,t1);float n=max(max(a.x,a.y),max(a.z,0.)),f=min(min(b.x,b.y),b.z);if(f<=n)discard;
 float dt=(f-n)/float(STEPS),t=n+dt*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 sum=vec3(0.);float clear=1.,tm=uT*5.5+sd*7.;
 for(int i=0;i<STEPS;i++){vec3 p=vO+rd*t;t+=dt;float z=clamp(p.z/L,0.,1.);vec4 sw=texture2D(uNz,vec2(z*L*.16-tm*.3,sd*.37))-.5;p.xy-=sw.rg*R*3.*z*z;float r=length(p.xy)/R,th=atan(p.y,p.x)*.159;
  // Long threads that race down the jet. Each has its own reach, so the end is a bunch of tongues and not a cap.
  float lo=texture2D(uNz,vec2(z*L*.09-tm*.42,th+sd)).r-.5,hi=texture2D(uNz,vec2(z*L*.17-tm*.9,th*3.+sd*.7)).g-.5;float reach=.66+lo*1.5+hi*.5,u=z/max(reach,.2);if(u>=1.)continue;
  float w=(.5+.62*smoothstep(0.,.13,z))*pwr(1.-u,.72),q=r/max(w,.04)+hi*.7*smoothstep(0.,.3,z);
  float body=smoothstep(1.,.62,q),thread=smoothstep(-.16,.2,hi),k=abs(fract(p.z/(R*3.1)-.18)-.5)*2.,bead=smoothstep(.35,1.,k)*exp(-r*r*mix(26.,7.,k))*(1.-smoothstep(.35,.8,u));   // beads: where the jet pinches and burns white
  float core=smoothstep(.62,.05,q)*(1.-smoothstep(.3,.95,u));float T=clamp(core*.62+(.16+.5*thread)*(1.-.75*u)+.1*lo,0.,1.);
  float root=exp(-sqr((r-.55)*3.2))*(1.-smoothstep(.02,.2,z)),dens=body*(.35+1.15*thread+1.6*core)*(1.-.55*u)*smoothstep(0.,.045,z)*dt/R;
  vec3 c=mix(heat(T),vec3(2.,1.02,.17)*(.3+.95*T),vF.y);c+=vec3(2.6,1.9,1.)*bead*1.7;c=mix(c,vec3(.06,.36,2.1),root*.85*(1.-.6*vF.y));float al=1.-exp(-dens*1.9);sum+=clear*c*al;clear*=1.-al*.85;}
 gl_FragColor=vec4(sum*pw*vF.x,(1.-clear)*min(1.,pw));}`;

export class Jets {
  constructor(scene, air) {
    const box = new THREE.BoxGeometry(2, 2, 2),
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', box.attributes.position);
    g.setIndex(box.index);
    this.batch = new Batch(48, 12);
    this.batch.attrs(g, ['a0', 'a1', 'a2']);
    this.mesh = fxMesh(
      air,
      g,
      fxMaterial(air, {
        vertexShader: VS + JET_VS,
        fragmentShader: FS + JET_FS,
        side: THREE.FrontSide,
        defines: { STEPS: quality.particles < 0.5 ? 8 : quality.particles < 1 ? 11 : 16 },
        uniforms: { uNz: { value: noiseTexture() } },
      }),
      13,
      'fx:jets',
    );
    scene.add(this.mesh);
  }
  /** For this frame: a flame leaving (x,y,z) along unit d. gold: 0 orange, 1 the Sunbird's. */
  add(x, y, z, dx, dy, dz, length, radius, power, seed, gold = 0) {
    const a = this.batch.a,
      o = this.batch.next();
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = seed;
    a[o + 4] = dx;
    a[o + 5] = dy;
    a[o + 6] = dz;
    a[o + 7] = length;
    a[o + 8] = radius;
    a[o + 9] = power;
    a[o + 10] = gold;
  }
  flush() {
    this.batch.flush(this.mesh);
  }
  clear() {
    this.batch.n = 0;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
