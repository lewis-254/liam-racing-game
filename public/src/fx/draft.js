// Slipstream: short threads of air that part at the nose and rush back along the body, like smoke in a wind tunnel. Drawn only while a car is drafting.
import * as THREE from 'three';
import { Batch, VS, FS, fxMaterial, fxMesh, stripGeo } from './common.js';

const DRAFT_VS = `
attribute vec4 a0,a1,a2,a3;varying vec2 vUv;varying vec4 vA;
// z: -1 at the nose, 1 at the tail.  The shell is the car's outline a hand's breadth out, drawn in at the nose and closing behind.
vec3 shell(float z,float th,float w,float h,float L,float id){float k=mix(.5,1.,smoothstep(-1.15,-.3,z))*mix(1.,.86,smoothstep(.8,2.6,z))*(1.+.22*h11(id*9.1));th+=.1*z*cos(th)+.03*sin(z*2.3+id*4.-uT*3.);float c=cos(th),s=sin(th);
 return vec3(sign(c)*pwr(abs(c),.72)*(w*.5+.09)*k,.12+pwr(max(s,0.),.8)*(h*.98+.05)*k*(1.-.14*smoothstep(.2,1.4,z)),z*L);}
void main(){float amt=a0.w,L=a1.w,w=a2.w,h=a3.w,id=a3.x,t=position.y;vec3 X=a1.xyz,Y=a2.xyz,Z=cross(X,Y);float n=floor(a3.y+uT*a3.z),f=fract(a3.y+uT*a3.z),r=h11(id*3.7+n*1.3);
 float th=3.1416*mix(.03,.97,fract(id*.618034+r*.21)),len=.42+.5*r,z=mix(-1.3,2.9,f)-(1.-t)*len;vec3 l=shell(z,th,w,h,L,id),l2=shell(z+.03,th,w,h,L,id);
 vec3 p=a0.xyz+X*l.x+Y*l.y+Z*l.z,q=a0.xyz+X*l2.x+Y*l2.y+Z*l2.z;vec3 ray=p-cameraPosition;float d=length(ray);vec3 S=normalize(cross(q-p,ray)+1e-6);float wd=.011+.02*smoothstep(-.6,2.2,z);float lim=uPx*d*1.4,k=min(1.,wd/lim);p+=S*position.x*max(wd,lim);
 vUv=vec2(position.x,t);vA=vec4(amt*k*smoothstep(-.95,-.25,z)*(1.-smoothstep(1.1,2.5,z))*smoothstep(1.,3.4,d)*(.5+.5*r),0.,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const DRAFT_FS = `
varying vec2 vUv;varying vec4 vA;void main(){float x=exp(-vUv.x*vUv.x*4.)-.018,y=sin(3.1416*pwr(vUv.y,1.4));float a=max(x,0.)*y*vA.x*.5;gl_FragColor=vec4((uAmbU*.8+uKey*.5+.14)*a,a*.6);}`;

export class Draft {
  constructor(scene, air) {
    this.batch = new Batch(72, 16);
    this.mesh = fxMesh(
      air,
      this.batch.attrs(stripGeo(2, 22), ['a0', 'a1', 'a2', 'a3']),
      fxMaterial(air, { vertexShader: VS + DRAFT_VS, fragmentShader: FS + DRAFT_FS, fog: false }),
      16,
      'fx:draft',
      3,
    );
    scene.add(this.mesh);
  }
  /** m: car world matrix. */
  add(m, dims, amt, speed) {
    const a = this.batch.a;
    for (let i = 0; i < 36; i++) {
      const o = this.batch.next();
      a[o] = m[12];
      a[o + 1] = m[13];
      a[o + 2] = m[14];
      a[o + 3] = amt;
      a[o + 4] = m[0];
      a[o + 5] = m[1];
      a[o + 6] = m[2];
      a[o + 7] = dims.length * 0.5;
      a[o + 8] = m[4];
      a[o + 9] = m[5];
      a[o + 10] = m[6];
      a[o + 11] = dims.width;
      a[o + 12] = i;
      a[o + 13] = (i * 0.381966) % 1;
      a[o + 14] = 1.5 + (i % 5) * 0.22;
      a[o + 15] = dims.height;
    }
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
