// What tyres write on the ground: rubber on asphalt, ruts in dirt and snow, wet lines, scratches on ice, light on the Star Road. One ring of quads for every car.
import * as THREE from 'three';
import { Ring, VS, FS, fxMaterial, fxMesh, stripGeo } from './common.js';
import { noiseTexture } from './atlas.js';

export const SKID = { rubber: 0, rut: 1, snow: 2, wet: 3, ice: 4, light: 5, sandRut: 6, gravelRut: 7, grassRut: 8 };
/** Which entry of uRut each kind of loose ground uses. */
export const RUT = { dirt: 0, sand: 1, gravel: 2, grass: 3 };
const LIFE = [26, 30, 40, 2.6, 14, 1.5, 30, 24, 24];
const SKID_VS = `
attribute vec4 a0,a1,a2,a3;uniform float uHead,uCap,uLife[9];varying vec2 vUv;varying vec4 vP,vFog;varying vec3 vRay;
void main(){float v=position.y,ty=floor(a3.w/100.),len=a3.w-ty*100.;float age=uT-a2.w,life=uLife[int(ty)];if(age>life||a2.w<=0.)CULL
 vec3 A=a0.xyz,B=a1.xyz;float L=length(B-A);vec3 S=mix(a2.xyz,a3.xyz,v);vec3 p=mix(A,B,v)+S*position.x*((ty>.5&&ty<2.5)||ty>5.5?1.5:ty>4.5?.8:1.);vec3 r=p-cameraPosition;float d=length(r);
 float order=mod(uHead-1.-float(gl_InstanceID)+uCap,uCap)/uCap;float a=mix(a0.w,a1.w,v)*(1.-smoothstep(.55,1.,age/life))*(1.-smoothstep(.86,1.,order))*(1.-smoothstep(90.,170.,d));if(a<=0.&&a0.w+a1.w<=0.)CULL
 vUv=vec2(position.x,len+L*v);vP=vec4(ty,a,length(S),age);vRay=r;vFog=airFog(p);p.y+=.012;p-=r/d*min(.05,.004*d);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const SKID_FS = `
uniform sampler2D uNz;uniform vec3 uRut[4],uSunDir;varying vec2 vUv;varying vec4 vP,vFog;varying vec3 vRay;
void main(){float t=vP.x,x=abs(vUv.x),l=vUv.y;vec3 c;float a;vec2 nv=vec2(vUv.x*.14+t*.31,l*.09);float n=texture2D(uNz,nv).r,f=texture2D(uNz,vec2(vUv.x*.5,l*.05)).g,g=texture2D(uNz,vec2(vUv.x*.7,l*1.1)).a;
 if(t<.5){float e=smoothstep(1.,.72,x);float rib=.82+.18*sin(vUv.x*19.);a=e*rib*(.55+.6*f)*(.85+.3*g)*smoothstep(.05,.4,vP.y*(.5+n));a*=min(vP.y,1.)*.82;c=vec3(.012,.011,.013);}
 else if(t<2.5||t>5.5){vec3 soil=uRut[t>5.5?int(t-4.5):0];float tread=smoothstep(.25,.6,abs(fract(l*3.2+x*.6)-.5)*2.);float bed=smoothstep(.74,.56,x),lip=smoothstep(.55,.72,x)*smoothstep(1.,.78,x);vec3 lit=uKey*max(uSunDir.y,.08)*.8+uAmbU;float side=.5+.5*sign(vUv.x)*clamp(uSunDir.x*2.,-1.,1.);
  if(t<1.5||t>5.5){vec3 dark=soil*lit*(.42+.2*tread),ridge=soil*lit*(.95+.45*side);c=mix(dark,ridge,lip);a=max(bed*(.5+.3*n),lip*(.32+.3*n));}else{vec3 dark=vec3(.55,.68,.86)*lit*(.72+.18*tread),ridge=vec3(.95,.98,1.)*lit*(1.+.2*side);c=mix(dark,ridge,lip);a=max(bed*.72,lip*.7);}
  a*=min(vP.y,1.)*smoothstep(1.,.86,x+.25*(g-.5));}
 else if(t<3.5){vec3 r=normalize(vRay);float fr=pwr(1.-abs(r.y),4.);float e=smoothstep(1.,.7,x),edge=smoothstep(.35,.85,x)*e;float w=exp(-vP.w*1.2)*smoothstep(.25,.7,n+.35*f);c=uAmbU*(.09+.55*fr*edge)*(.6+.6*g)+uKey*.03*edge*n;a=e*vP.y*(.34+.12*edge)*w;}                                   // the tyre has wiped the shine off the road
 else if(t<4.5){a=smoothstep(.7,.95,texture2D(uNz,vec2(vUv.x*1.3,l*.012)).g+.25)*smoothstep(1.,.7,x)*vP.y*.7;c=(uKey*.8+uAmbU)*vec3(.9,.97,1.);}
 else{float e=exp(-x*x*22.)*1.5+(exp(-x*x*3.4)-.034)*.34,k=exp(-vP.w*3.2);c=mix(vec3(1.,.66,.2),vec3(.95,.24,.62),smoothstep(0.,.8,vP.w));c=mix(c,vec3(1.,.9,.7),exp(-x*x*40.)*.6)*e*k*(.55+.9*smoothstep(.3,.8,n))*1.15*vP.y*(1.-vFog.a);gl_FragColor=vec4(max(c,0.),0.);return;}
 if(a<.004)discard;c=mix(c,vFog.rgb,vFog.a);a=clamp(a,0.,1.);gl_FragColor=vec4(c*a,a);}`;

export class Skids {
  constructor(scene, air, q) {
    this.air = air;
    const cap = (this.cap = Math.round(3600 * Math.max(0.4, q)));
    this.ring = new Ring(cap, 16);
    this.u = {
      uHead: { value: 0 },
      uCap: { value: cap },
      uLife: { value: LIFE },
      uRut: {
        value: [
          new THREE.Vector3(0.36, 0.12, 0.05),
          new THREE.Vector3(0.62, 0.48, 0.3),
          new THREE.Vector3(0.36, 0.32, 0.27),
          new THREE.Vector3(0.2, 0.15, 0.08),
        ],
      },
      uNz: { value: noiseTexture() },
    };
    this.mesh = fxMesh(
      air,
      this.ring.attrs(stripGeo(2, 1), ['a0', 'a1', 'a2', 'a3']),
      fxMaterial(air, {
        vertexShader: VS + SKID_VS,
        fragmentShader: FS + SKID_FS,
        uniforms: this.u,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
      }),
      2,
      'fx:skids',
      3,
    );
    scene.add(this.mesh);
  }
  open() {
    return { slot: -1, ty: -1, x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, a: 0, len: 0, born: 0, dx: 0, dy: 0, dz: 0, seg: 0 };
  }
  /** Extend this wheel's mark to here. h.slot: -1 not marking, -2 about to start a piece, else the piece being stretched. (sx,sy,sz): half the tyre's width as a vector. a: how hard it marks. */
  push(h, ty, x, y, z, sx, sy, sz, a) {
    const t = this.air.time,
      A = this.ring.a;
    if (h.slot === -1 || h.ty !== ty) {
      this.lift(h);
      if (a <= 0.01) return;
      h.ty = ty;
      h.x = x;
      h.y = y;
      h.z = z;
      h.sx = sx;
      h.sy = sy;
      h.sz = sz;
      h.a = 0;
      h.slot = -2;
      h.dx = h.dy = h.dz = 0;
      return;
    }
    let dx = x - h.x,
      dy = y - h.y,
      dz = z - h.z;
    const L = Math.hypot(dx, dy, dz);
    if (L > 12) {
      h.slot = -1;
      return;
    }
    if (L < 0.1) return;
    dx /= L;
    dy /= L;
    dz /= L;
    if (h.slot === -2) {
      this._start(h, t);
      h.dx = dx;
      h.dy = dy;
      h.dz = dz;
    }
    // Straight running stretches the last piece; a bend, a change of pressure or 2.4 m starts a new one.
    const o = h.slot * 16,
      turn = dx * h.dx + dy * h.dy + dz * h.dz;
    A[o + 4] = x;
    A[o + 5] = y;
    A[o + 6] = z;
    A[o + 7] = a;
    A[o + 12] = sx;
    A[o + 13] = sy;
    A[o + 14] = sz;
    this.ring.touch(h.slot, t + LIFE[ty]);
    if (L > 2.4 || turn < 0.9994 || Math.abs(a - h.a) > 0.12) {
      h.x = x;
      h.y = y;
      h.z = z;
      h.sx = sx;
      h.sy = sy;
      h.sz = sz;
      h.a = a;
      h.len = (h.len + L) % 64;
      if (a <= 0.01) h.slot = -1;
      else {
        h.slot = -2;
      }
    }
    h.dx = dx;
    h.dy = dy;
    h.dz = dz;
  }
  _start(h, t) {
    const o = this.ring.next(t + LIFE[h.ty]),
      A = this.ring.a;
    h.slot = o / 16;
    A[o] = h.x;
    A[o + 1] = h.y;
    A[o + 2] = h.z;
    A[o + 3] = h.a;
    A[o + 8] = h.sx;
    A[o + 9] = h.sy;
    A[o + 10] = h.sz;
    A[o + 11] = t;
    A[o + 15] = h.ty * 100 + h.len;
  }
  lift(h) {
    if (h.slot >= 0) {
      this.ring.a[h.slot * 16 + 7] = 0;
      this.ring.touch(h.slot, 0);
    }
    h.slot = -1;
  }
  flush() {
    this.u.uHead.value = this.ring.head;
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
