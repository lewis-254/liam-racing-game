// From the rendered HDR frame to the screen: bloom, god rays, speed blur, focus, rain on the lens, grading, tone mapping.
// One Post serves every view in turn. Buffers are allocated once for the largest view; a smaller view or a lower resolution
// scale simply uses the lower-left corner of them, so the picture can change resolution without ever reallocating anything.
import * as THREE from 'three';
import { GLSL_NOISE } from './shared.js';
import { quality } from '../core/quality.js';

const TRI = new THREE.BufferGeometry();
TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const VERT = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';

/** Full-screen shader material: pass(fragment, uniforms, defines). Gets vUv (0..1 across the viewport). */
export const pass = (fragmentShader, uniforms = {}, defines = {}, more = {}) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    fog: false,
    toneMapped: false,
    ...more,
  });

/** Runs full-screen shaders with one triangle and no allocations. */
export class Passes {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.cam = new THREE.Camera();
    this.mesh = new THREE.Mesh(TRI, null);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }
  /** Draw mat into rt (null = canvas) at x,y,w,h. clear: tell the GPU the old contents do not matter (saves bandwidth on tiled GPUs). */
  draw(mat, rt, x, y, w, h, { layer = 0, mip = 0, clear = true } = NO) {
    const r = this.r;
    this.mesh.material = mat;
    if (rt) {
      rt.viewport.set(x, y, w, h);
      r.setRenderTarget(rt, layer, mip);
      if (clear) r.clear(true, false, false);
    } else {
      r.setRenderTarget(null);
      r.setViewport(x, y, w, h);
    }
    r.render(this.scene, this.cam);
  }
}
const NO = {};

/** A render target of which only the lower-left w x h pixels are in use. k = (scale x, scale y, last texel x, last texel y) for lookups. */
class Buf {
  constructor(o = {}) {
    this.o = o;
    this.rt = null;
    this.w = this.h = 1;
    this.k = new THREE.Vector4(1, 1, 1, 1);
  }
  alloc(w, h) {
    w = Math.max(1, w);
    h = Math.max(1, h);
    if (this.rt && this.rt.width === w && this.rt.height === h) return;
    this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, ...this.o });
    this.use(w, h);
  }
  use(w, h) {
    this.w = w = Math.max(1, Math.min(w, this.rt.width));
    this.h = h = Math.max(1, Math.min(h, this.rt.height));
    this.k.set(w / this.rt.width, h / this.rt.height, (w - 0.5) / this.rt.width, (h - 0.5) / this.rt.height);
  }
  get tex() {
    return this.rt.texture;
  }
  dispose() {
    this.rt?.dispose();
    this.rt = null;
  }
}

// ---- shaders ----------------------------------------------------------------------------------------------------------
export const LIB = /* glsl */ `
#define R(uv,k) min((uv)*(k).xy,(k).zw)
float mx(vec3 c){return max(c.r,max(c.g,c.b));}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// A single broken pixel (0/0 somewhere in a material) would spread through the glow and turn the whole picture black. Tested on the bits, because compilers may assume isnan() never happens.
vec3 noNaN(vec3 c){return mix(c,vec3(0.),greaterThan(floatBitsToUint(c)&uvec3(0x7fffffffu),uvec3(0x7f800000u)));}
`;

// Half resolution copy of the scene. rgb: colour with bright specks tamed. a: 1/distance (0 = sky, negative = the player's car or one travelling with it).
const HALF =
  LIB +
  /* glsl */ `varying vec2 vUv;uniform sampler2D tScene,tDepth;uniform vec4 uK;uniform vec2 uPx,uIz;uniform vec3 uF,uR,uU,uEye;uniform mat4 uCar[6];uniform vec3 uCarBox;uniform int uCars;
void main(){vec2 u=vUv*uK.xy;vec3 s=vec3(0.);float w=0.;
 for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;vec3 c=noNaN(texture2D(tScene,min(u+o*uPx,uK.zw)).rgb);c=min(max(c,0.),64.);float q=1./(1.+mx(c)*.5);s+=c*q;w+=q;}
 vec2 c0=u-uPx*.5;float d=0.,dn=1.;for(int i=0;i<4;i++){float z=texture2D(tDepth,min(c0+vec2(i&1,i>>1)*uPx,uK.zw)).r;dn=min(dn,z);d+=z>=1.?0.:mix(uIz.x,uIz.y,z);}
 float a=d*.25;
 if(uCars>0&&dn<1.){float z=1./mix(uIz.x,uIz.y,dn);if(z<50.){vec2 p=vUv*2.-1.;vec3 wp=uEye+(uF+p.x*uR+p.y*uU)*z;for(int i=0;i<uCars;i++){vec3 l=(uCar[i]*vec4(wp,1.)).xyz;if(abs(l.x)<uCarBox.x&&abs(l.z)<uCarBox.y&&l.y>.10&&l.y<uCarBox.z)a=-max(a,.001);}}}
 gl_FragColor=vec4(s/w,a);}`;

// Contact shade: how much of the sky each point loses to what stands within a metre or so. Read from the half-size distances, so it costs little.
const SHADE =
  LIB +
  /* glsl */ `varying vec2 vUv;uniform sampler2D tHalf;uniform vec4 uK;uniform vec2 uPx,uTan;uniform float uAspect,uRad;
vec3 P(vec2 u){float a=abs(texture2D(tHalf,R(u,uK)).a);return vec3((u*2.-1.)*uTan,-1.)/max(a,1e-4);}
void main(){float a=abs(texture2D(tHalf,R(vUv,uK)).a);if(a<.011){gl_FragColor=vec4(1.,a,0.,1.);return;}vec3 p=vec3((vUv*2.-1.)*uTan,-1.)/a;
 vec3 r=P(vUv+vec2(uPx.x,0.))-p,l=p-P(vUv-vec2(uPx.x,0.)),t=P(vUv+vec2(0.,uPx.y))-p,b=p-P(vUv-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
 float rad=min(uRad*a/(2.*uTan.y),.13),an=ign(gl_FragCoord.xy)*6.2832,occ=0.,bias=.012+.0022/a;
 for(int i=0;i<N;i++){float q=(float(i)+.6)/float(N);an+=2.39996323;vec3 v=P(vUv+vec2(cos(an)/uAspect,sin(an))*rad*q)-p;float d=length(v),f=max(1.-d/uRad,0.);occ+=f*max(dot(v,n)-bias,0.)/(d+.03);}
 gl_FragColor=vec4(clamp(1.-occ*3.1/float(N),0.,1.),a,0.,1.);}`;
const SHADEBLUR =
  LIB +
  /* glsl */ `varying vec2 vUv;uniform sampler2D tA;uniform vec4 uK;uniform vec2 uDir;
void main(){vec2 c=texture2D(tA,R(vUv,uK)).rg;if(c.g<.011){gl_FragColor=vec4(1.,c.g,0.,1.);return;}float s=c.r,w=1.;for(int i=-2;i<=2;i++){if(i==0)continue;vec2 k=texture2D(tA,R(vUv+uDir*float(i),uK)).rg;float m=exp(-abs(k.g/c.g-1.)*38.)*(i==-2||i==2?.6:1.);s+=k.r*m;w+=m;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`;

// 13 taps. FIRST: keep only what is bright (soft knee) and weight groups by brightness so single hot pixels cannot flicker.
const DOWN =
  LIB +
  /* glsl */ `varying vec2 vUv;uniform sampler2D tA;uniform vec4 uK;uniform vec2 uPx,uKnee;
vec3 T(vec2 o){return texture2D(tA,min(vUv*uK.xy+o*uPx,uK.zw)).rgb;}
#ifdef FIRST
vec3 bright(vec3 c){float m=mx(c),k=uKnee.y,s=clamp(m-uKnee.x+k,0.,2.*k);s=s*s/(4.*k+1e-4);return c*max(s,m-uKnee.x)/max(m,1e-4);}
vec4 grp(vec3 a,vec3 b,vec3 c,vec3 d){vec3 s=bright((a+b+c+d)*.25);float w=1./(1.+mx(s)*.35);return vec4(s*w,w);}
#endif
void main(){vec3 a=T(vec2(-2,2)),b=T(vec2(0,2)),c=T(vec2(2,2)),d=T(vec2(-2,0)),e=T(vec2(0)),f=T(vec2(2,0)),g=T(vec2(-2,-2)),h=T(vec2(0,-2)),i=T(vec2(2,-2)),j=T(vec2(-1,1)),k=T(vec2(1,1)),l=T(vec2(-1,-1)),m=T(vec2(1,-1));
#ifdef FIRST
 vec4 s=grp(j,k,l,m)*.5+(grp(a,b,d,e)+grp(b,c,e,f)+grp(d,e,g,h)+grp(e,f,h,i))*.125;gl_FragColor=vec4(s.rgb/s.a,1.);
#else
 gl_FragColor=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.);
#endif
}`;

// Tent filter up, blended over the level below by "scatter": weights always add up to one, so glow never adds energy.
const UP = /* glsl */ `
#define R(uv,k) min((uv)*(k).xy,(k).zw)
varying vec2 vUv;uniform sampler2D tA,tB;uniform vec4 uK,uKb;uniform vec2 uPx;uniform float uScatter;
vec3 T(vec2 o){return texture2D(tA,min(vUv*uK.xy+o*uPx,uK.zw)).rgb;}
void main(){vec3 s=T(vec2(0))*4.+(T(vec2(1,0))+T(vec2(-1,0))+T(vec2(0,1))+T(vec2(0,-1)))*2.+T(vec2(1,1))+T(vec2(-1,1))+T(vec2(1,-1))+T(vec2(-1,-1));
 gl_FragColor=vec4(mix(texture2D(tB,R(vUv,uKb)).rgb,s*.0625,uScatter),1.);}`;

// God rays: what the sun shows through, smeared away from it twice (8 x 8 steps look like 64).
const RAYMASK =
  LIB +
  /* glsl */ `varying vec2 vUv;uniform sampler2D tHalf;uniform vec4 uK;uniform vec2 uSun,uPx;uniform float uAspect;
void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec4 c=texture2D(tHalf,min(vUv*uK.xy+(vec2(i&1,i>>1)*2.-1.)*uPx,uK.zw));s+=min(c.rgb,4.)*step(c.a,2e-5)*step(0.,c.a);}
 vec2 d=(vUv-uSun)*vec2(uAspect,1.);float r=dot(d,d);gl_FragColor=vec4(s*.25*(exp(-r*7.)+.25*exp(-r*1.6)),1.);}`;
const RAYBLUR = /* glsl */ `varying vec2 vUv;uniform sampler2D tA;uniform vec4 uK;uniform vec2 uSun;uniform float uLen;
void main(){vec2 dv=(uSun-vUv)*uLen/float(N);vec2 u=vUv;vec3 s=vec3(0.);float w=0.,k=1.;for(int i=0;i<N;i++){vec2 e=step(vec2(0.),u)*step(u,vec2(1.));s+=texture2D(tA,min(u*uK.xy,uK.zw)).rgb*(k*e.x*e.y);w+=k;k*=DECAY;u+=dv;}gl_FragColor=vec4(s/w,1.);}`;

// Speed blur: streaks away from the point the car is heading for. Close things streak more (they really do pass faster), the car itself never does.
// Two passes of a few taps: the second fills the gaps left by the first. a: how much of the blurred picture to show.
const BLUR =
  LIB +
  /* glsl */ `varying vec2 vUv;uniform sampler2D tA;uniform vec4 uK;uniform vec2 uVP;uniform vec4 uAmt;uniform float uAspect,uStep,uCA;
void main(){vec2 u=vUv;vec4 c=texture2D(tA,R(u,uK));
#ifdef SECOND
 float L=c.a;if(L<=0.){gl_FragColor=c;return;}
#else
 if(c.a<0.){gl_FragColor=vec4(c.rgb,0.);return;}
 vec2 q=(u-uVP)*vec2(uAspect,1.);float r=length(q);float L=min(uAmt.x*c.a,uAmt.y)+uAmt.z*smoothstep(.18,.95,r);L=min(L,uAmt.w);
#endif
 vec2 d=(u-uVP)*L*uStep;vec3 s=vec3(0.),w=vec3(1e-4);
 for(int i=0;i<N;i++){float t=(float(i)+.5)/float(N)-.5;vec2 v=u-d*t;vec4 k=texture2D(tA,R(v,uK));
#ifdef SECOND
  float ok=step(1e-5,k.a);vec3 m=vec3(ok);
#else
  float ok=step(0.,k.a);vec3 m=ok*max(vec3(1.+uCA*t,1.,1.-uCA*t),0.);
#endif
  s+=k.rgb*m;w+=m;}
 gl_FragColor=vec4(s/w,L);}`;

// Focus for cinematics: a golden-angle spiral whose size is the thin lens circle of confusion. A whole car fits into the sharp zone (uFoc: 1/distance of its near and far end).
// Sharp things in front do not smear over what is behind.
const FOCUS =
  LIB +
  /* glsl */ `varying vec2 vUv;uniform sampler2D tA;uniform vec4 uK;uniform float uAspect,uMaxR,uCoc;uniform vec2 uFoc;
float coc(float a){a=abs(a);return clamp((a>uFoc.x?a/uFoc.x-1.:a<uFoc.y?a/uFoc.y-1.:0.)*uCoc,-1.,1.);}
void main(){vec4 c=texture2D(tA,R(vUv,uK));float cc=coc(c.a),ac=abs(cc);vec3 s=c.rgb;float t=1.,big=ac;float a=ign(gl_FragCoord.xy)*6.2832;
 for(int i=1;i<N;i++){float r=sqrt(float(i)/float(N));a+=2.39996323;vec2 v=vUv+vec2(cos(a)/uAspect,sin(a))*r*uMaxR;vec4 k=texture2D(tA,R(v,uK));float kc=coc(k.a),ks=abs(kc);if(kc<cc)ks=min(ks,ac*2.);float m=smoothstep(r-.12,r+.12,ks);
  s+=mix(s/t,k.rgb*(1.+mx(k.rgb)*.35)/(1.+mx(s/t)*.35),m);t+=1.;big=max(big,m*ks);}
 gl_FragColor=vec4(s/t,smoothstep(.04,.22,big));}`;

// Rain on the glass, drawn once into its own picture. xy: where to look instead, z: inside a drop, w: glint.
const LENS =
  LIB +
  GLSL_NOISE +
  /* glsl */ `varying vec2 vUv;uniform vec2 uVP;uniform float uAspect,uT,uSpeed,uRain;
// Each drop is a little lens that shows the world upside down.
vec4 drops(vec2 uv){vec4 o=vec4(0.);vec2 mid=(uv-uVP)*vec2(uAspect,1.);float away=smoothstep(.10,.75,length(mid)),flow=.6+uSpeed*2.2;
 for(int L=0;L<3;L++){float fl=float(L),n=L==0?6.:L==1?15.:34.;vec2 g=vec2(uv.x*uAspect,uv.y)*n+fl*7.3;g.x+=.22*sin(g.y*1.7+fl);vec2 id=floor(g);vec3 h=vec3(hash21(id+fl*17.),hash22(id+3.1+fl));float t=uT*(.05+.09*h.x)*flow+h.y*7.,life=fract(t);
  float turn=hash21(id+floor(t)*5.7);if(turn>uRain*(L==0?.42:L==1?.62:.60)*(.18+.82*away))continue;                                          // fewer in the middle, where the road is
  vec2 c=.30+.40*vec2(fract(turn*37.),fract(turn*91.));float r=(L==0?mix(.10,.21,h.x):L==1?mix(.09,.22,h.x*h.x):mix(.13,.24,h.x))*smoothstep(0.,.04,life)*(1.-smoothstep(.86,1.,life));vec2 d=fract(g)-c;d.y*=.80+.25*h.y;float an=atan(d.y,d.x);r*=1.+.13*sin(an*2.+h.z*6.)+.08*sin(an*3.+h.y*9.);
  float q=length(d)/max(r,1e-3);if(q<1.){float z=sqrt(1.-q*q);o.xy=-d/n*vec2(1./uAspect,1.)*(L==0?6.:9.)*(1.35-z*.6)*smoothstep(1.,.84,q);o.z=max(o.z,smoothstep(1.,.80,q));float rim=smoothstep(.62,1.,q);o.w+=pow(max(dot(normalize(vec3(d/max(r,1e-3),z)),vec3(-.44,.60,.67)),0.),40.)*.55-rim*.10;}}
 // at speed the wind draws them out from the centre in thin runs
 float r=length(mid)+1e-4,an=atan(mid.y,mid.x);vec2 g=vec2(an*9.5493,log(r)*2.6-uT*(.15+uSpeed*2.4));vec2 id=floor(g),f=fract(g);id.x=mod(id.x,60.);float h=hash21(id+41.);
 if(h<uRain*.38*away*uSpeed){float cx=.3+.4*fract(h*53.),w=.05+.05*fract(h*91.),y=f.y-.80;float tail=y>0.?1.:smoothstep(-.62,0.,y);float q=abs(f.x-cx+.05*sin(f.y*9.))/(w*(.25+.75*tail))+max(y,0.)/.10;if(q<1.&&tail>0.){vec2 rad=mid/r,tg=vec2(-rad.y,rad.x);o.xy+=tg*sign(f.x-cx)*-.02*(1.-q);o.z=max(o.z,smoothstep(1.,.4,q)*.8*tail);o.w+=.10*smoothstep(.5,0.,q)*tail;}}
 return o;}
void main(){gl_FragColor=drops(vUv);}`;

// Value noise that repeats every n cells across, so it closes on itself around the picture.
const PN = /* glsl */ `float pn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,n),b=mod(i.x+1.,n);return mix(mix(hash21(vec2(a,i.y)),hash21(vec2(b,i.y)),f.x),mix(hash21(vec2(a,i.y+1.)),hash21(vec2(b,i.y+1.)),f.x),f.y);}
`;
// The Sunbird's fire: soft shapes, so a small picture is plenty. rgb: light, a: how deep inside the flames.
const FIRE =
  LIB +
  GLSL_NOISE +
  PN +
  /* glsl */ `varying vec2 vUv;uniform vec2 uVP;uniform float uAspect,uT,uSunbird;
void main(){vec2 q=(vUv-.5)*vec2(uAspect,1.),p=(vUv-uVP)*vec2(uAspect,1.);float rr=dot(q,q)/(.25*uAspect*uAspect+.25),w=max(uAspect/1.78,1.),r=length(p)/(w*w),an=atan(p.y,p.x)/6.2831853+.5,t=uT*1.5;
 float a=floor(26.*w*w+.5),b=floor(64.*w*w+.5),c=floor(150.*w*w+.5);                                                                       // a wide split view gets more tongues, not bigger ones
 float n=pn(vec2(an*a,r*1.7-t*1.9),a)*.42+pn(vec2(an*b+sin(r*9.-t*5.)*.35,r*3.1-t*3.2),b)*.34+pn(vec2(an*c,r*6.4-t*5.4),c)*.24;
 float I=smoothstep(.52,1.36,sqrt(rr)*1.02-.26*(1.-1./w)+(n-.5)*1.25+.03*sin(t*4.))*uSunbird,tip=smoothstep(.34,1.,I*(.30+n*1.25));
 vec3 heat=mix(vec3(.95,.14,.012),vec3(1.,.50,.06),smoothstep(.05,.55,I));heat=mix(heat,vec3(1.,.80,.30),tip*.8);
 gl_FragColor=vec4(heat*I*(.42+1.25*tip),I);}`;

export const FILM = /* glsl */ `
// The film. Colours up to middle brightness come out as authored; above that the brightest channel rolls off smoothly and the others follow it,
// so red stays red and yellow stays yellow. Only light far beyond white drifts to white, the way a lamp does in a photograph.
vec3 film(vec3 x){x=max(x,0.);float m=mx(x);const float a=.52;float t=m<a?m:a+(1.-a)*(1.-exp((a-m)/(1.-a)));vec3 r=x/max(m,1e-5);
 float w=1.-exp(-max(m-1.1,0.)*.05);vec3 h=t*mix(r,vec3(1.),w);
 vec3 c=mix(x,a+(1.-a)*(1.-exp((a-x)/(1.-a))),step(a,x));return mix(h,c,.22);}
vec3 toSRGB(vec3 c){return mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));}
`;
const FINAL =
  LIB +
  GLSL_NOISE +
  PN +
  /* glsl */ `
varying vec2 vUv;uniform sampler2D tScene,tHalf,tBloom,tRays,tBlur,tLens,tFire;uniform vec4 uKs,uKh,uKb,uKr,uKl;uniform vec2 uPx,uBpx,uRes,uVP,uGrainOff;
uniform float uAspect,uT,uExposure,uContrast,uSat,uVig,uGrain,uBloom,uRayAmt,uSoft,uSunbird,uHit,uWhite,uFade,uBars,uUnder,uHaze,uRain,uCAb,uFrost;
uniform vec2 uKnee;
#ifdef SHADED
uniform sampler2D tShade;uniform vec3 uShadeCol;
#endif
uniform vec3 uWB,uLift,uGamma,uGain,uBloomTint,uRayCol,uFadeCol,uF,uR,uU;

${FILM}
vec3 tap(vec2 u){return noNaN(texture2D(tScene,R(u,uKs)).rgb);}
#ifdef SMOOTH
// No multisampling on this tier: soften stair-steps along bright/dark edges instead.
float tl(vec3 c){float l=lum(c)*uExposure;return l/(1.+l);}
vec3 scene(vec2 u){vec2 p=uPx/uKs.xy;vec3 m=tap(u);float a=tl(tap(u+p*vec2(-1,-1))),b=tl(tap(u+p*vec2(1,-1))),c=tl(tap(u+p*vec2(-1,1))),d=tl(tap(u+p*vec2(1,1))),e=tl(m);
 float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<max(.05,hi*.12))return m;vec2 g=vec2((c+d)-(a+b),(a+c)-(b+d));g.x=-((a+b)-(c+d));float q=max((a+b+c+d)*.03,.008),k=1./(min(abs(g.x),abs(g.y))+q);g=clamp(g*k,-6.,6.)*p;
 vec3 A=.5*(tap(u-g/6.)+tap(u+g/6.)),B=A*.5+.25*(tap(u-g*.5)+tap(u+g*.5));float lb=tl(B);return lb<lo||lb>hi?A:B;}
#else
uniform float uSharp;
vec3 scene(vec2 u){if(uSharp<=0.)return tap(u);
 // resolution is scaled down: sharper than bilinear (Catmull-Rom in five taps)
 vec2 S=uRes*uSharp,p=u*S,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f;vec2 w0=f2-.5*(f3+f),w1=1.5*f3-2.5*f2+1.,w3=.5*(f3-f2),w2=1.-w0-w1-w3,wa=w1+w2,t0=(c-1.)/S,t3=(c+2.)/S,t1=(c+w2/wa)/S;
 vec3 s=tap(vec2(t1.x,t0.y))*(wa.x*w0.y)+tap(vec2(t0.x,t1.y))*(w0.x*wa.y)+tap(t1)*(wa.x*wa.y)+tap(vec2(t3.x,t1.y))*(w3.x*wa.y)+tap(vec2(t1.x,t3.y))*(wa.x*w3.y);float n=wa.x*w0.y+w0.x*wa.y+wa.x*wa.y+w3.x*wa.y+wa.x*w3.y;return max(s/n,0.);}
#endif
vec3 bright(vec3 c){float m=mx(c),k=uKnee.y,s=clamp(m-uKnee.x+k,0.,2.*k);s=s*s/(4.*k+1e-4);return c*max(s,m-uKnee.x)/max(m,1e-4);}


void main(){
 vec2 uv=vUv,px=1./uRes;vec2 q=(uv-.5)*vec2(uAspect,1.);float rr=dot(q,q)/(.25*uAspect*uAspect+.25);              // 0 centre .. 1 corner
 vec2 u=uv;float gl=0.,wet=0.;
#ifdef LENS
 if(uHaze>0.){vec2 p=uv*2.-1.;vec3 ray=uF+p.x*uR+p.y*uU;float el=ray.y/length(ray);float b=exp(-el*el*330.);if(b>.02){float iz=abs(texture2D(tHalf,R(uv,uKh)).a);b*=1.-smoothstep(.006,.022,iz);vec2 n=vec2(vnoise(vec2(uv.x*uAspect*34.,uv.y*90.-uT*3.1)),vnoise(vec2(uv.x*uAspect*52.+9.,uv.y*150.-uT*4.3)))-.5;vec2 o=n*vec2(.0042,.0060)*uHaze*b;o*=1.-smoothstep(.006,.022,abs(texture2D(tHalf,R(uv+o,uKh)).a));u+=o;}}
 if(uRain>0.){vec4 d=texture2D(tLens,R(uv,uKl));u+=d.xy;wet=d.z;gl=d.w;}
#endif
 if(uUnder>0.){u+=vec2(sin(uv.y*21.+uT*2.3)+sin(uv.y*9.-uT*1.7),cos(uv.x*17.+uT*2.))*.0035*uUnder;}
 if(uHit>0.)u+=(uv-.5)*uHit*(-.022+.03*sin(rr*9.-uHit*7.)*uHit);
 // frost: ferns of ice that grow in from the corners of the glass and bend what is behind them
 float ice=0.,vein=0.;
 if(uFrost>0.){vec2 p=(uv-.5)*vec2(uAspect,1.),w=vec2(vnoise(p*5.+3.),vnoise(p*5.+17.))-.5,g=p*11.+w*3.4;
  float a=1.-abs(2.*vnoise(g)-1.),b=1.-abs(2.*vnoise(g*2.3+a*1.7+5.)-1.),d=1.-abs(2.*vnoise(g*5.1+b*1.3+9.)-1.);vein=a*a*.46+b*b*.32+d*d*.22;
  float e=max(abs(uv.x-.5),abs(uv.y-.5))*2.,k=mix(e*e,rr*1.15,.6)+(vein-.42)*.62,at=1.34-uFrost*.78;ice=smoothstep(at,at+.30,k);u+=(vec2(b,d)-.5)*.022*ice;}
 u=clamp(u,0.,1.);

 vec3 c;if(uCAb>0.){vec2 o=(u-.5)*uCAb*(.25+rr);vec3 a=scene(u);c=vec3(tap(u+o).r,a.g,tap(u-o).b);}else c=scene(u);
 c=min(max(c,0.),160.);
 if(uSoft>0.){vec4 b=texture2D(tBlur,R(u,uKh));c=mix(c,b.rgb,uSoft>1.?smoothstep(1.2,5.,b.a*length((u-uVP)*uRes)):b.a*uSoft);}   // streaks shorter than a pixel or two stay out: the middle of the picture is always crisp
#ifdef SHADED
 {float o=1.-texture2D(tShade,R(u,uKh)).r;o*=1.-smoothstep(.55,2.2,mx(c)*uExposure);c*=mix(vec3(1.),uShadeCol,o);}   // coloured, never black, and never on lights
#endif
 if(wet>0.){vec3 b=texture2D(tHalf,R(u,uKh)).rgb;c=max(mix(c,b,wet*.9)+gl*(.08+b*.9),0.);}

 // bloom: take from each bright pixel exactly what the glow around it gives back
 {vec2 b=u*uKb.xy;vec2 o=uBpx;vec3 g=(texture2D(tBloom,min(b+o*vec2(.5,.5),uKb.zw)).rgb+texture2D(tBloom,min(b+o*vec2(-.5,.5),uKb.zw)).rgb+texture2D(tBloom,min(b+o*vec2(.5,-.5),uKb.zw)).rgb+texture2D(tBloom,min(b-o*.5,uKb.zw)).rgb)*.25;
  c+=(g*uBloomTint-bright(c)*min(uBloom,.5)/max(uBloom,1e-4))*uBloom;c=max(c,0.);}
 if(uRayAmt>0.)c+=texture2D(tRays,R(u,uKr)).rgb*uRayCol*(uRayAmt*mix(.10,1.,exp(-11.*abs(texture2D(tHalf,R(u,uKh)).a))));   // there is little lit air between the lens and the car

 // Sunbird: tongues of fire streaming past the edge of the glass
 if(uSunbird>0.){vec4 f=texture2D(tFire,R(uv,uKh));c=c*mix(vec3(1.),vec3(1.,.46,.13),min(f.a*1.5,.92))+f.rgb/uExposure;
  vec2 p=(uv-uVP)*vec2(uAspect,1.);float r=length(p),an=atan(p.y,p.x)*27.056+85.,id=floor(an);vec2 g=vec2(an,log(r+1e-3)*4.-uT*(3.3+1.2*sin(id*7.)));float h=hash21(vec2(mod(id,170.),floor(g.y))+3.);                    // embers
  if(h>.93){vec2 d=(fract(g)-.5-.5*(vec2(fract(h*131.),fract(h*877.))-.5))*vec2(1.,.30+.5*fract(h*37.));float sz=.05+.10*fract(h*313.);c+=vec3(1.,.50,.12)*smoothstep(sz,sz*.3,length(d))*smoothstep(.20,.75,r)*4.*uSunbird;}
  c=mix(c,c*vec3(1.06,1.,.88),uSunbird*.8);}

 // exposure, balance, contrast around middle grey
 c*=uExposure*uWB*uGain;c=.18*pow(max(c,1e-6)/.18,vec3(uContrast));
 if(uUnder>0.){float l=lum(c),ne=smoothstep(.03,.22,abs(texture2D(tHalf,R(u,uKh)).a));float ca=vnoise(uv*vec2(uAspect,1.)*9.+uT*.9)*vnoise(uv*vec2(uAspect,1.)*7.-uT*.7+5.),sh=pn(vec2((uv.x-.5)*(1.5-uv.y)*22.+40.,uT*.35),64.);   // water takes the colour out of things with distance; light comes down in shafts
  vec3 w=mix(vec3(.006,.13,.21),vec3(.03,.40,.46),uv.y*uv.y*.75+.25*uv.y)*(min(l,1.2)*.95+.16)*(1.+ca*1.3)+vec3(.02,.17,.17)*sh*sh*sh*uv.y;c=mix(c,mix(w,c*vec3(.50,.95,1.)*(.85+ca*.9),ne*.72),uUnder);}
 c+=uWhite*vec3(1.,.97,.90)*(1.6+rr);
 c*=1.-uVig*smoothstep(.12,1.15,rr)*.85;
 if(uHit>0.)c=mix(c,vec3(lum(c))*vec3(1.05,.30,.22),clamp(uHit*rr*1.05,0.,.8));
 c=film(c);
 // finishing touches in display space
 c=toSRGB(c);c=max(c+uLift*(1.-c),0.);if(uGamma!=vec3(1.))c=pow(c,uGamma);float l=dot(c,vec3(.299,.587,.114)),hi=mx(c),sx=(hi-min(c.r,min(c.g,c.b)))/max(hi,1e-3);c=max(mix(vec3(l),c,uSat>1.?1.+(uSat-1.)*(1.-.75*sx)*1.5:uSat),0.);
 if(ice>0.){c=mix(c,mix(vec3(.50,.71,.90),vec3(.97,.99,1.),vein*1.25),clamp(ice*(.26+.80*vein),0.,.94));c+=step(.9972,hash21(floor(uv*uRes*.5)))*ice*.5*(.5+.5*sin(uT*3.+uv.x*90.));}
 float n1=hash21(gl_FragCoord.xy*.7307+uGrainOff),n2=hash21(gl_FragCoord.yx*.6713+uGrainOff.yx+19.);
 c+=(n1+n2-1.)*uGrain*(.35+.65*(1.-l))*.11;
 c=mix(c,uFadeCol,uFade);
 float bar=max(abs(uv.y-.5)-(.5-uBars),0.);c=mix(c,vec3(.024,.022,.055),smoothstep(0.,1.5*px.y,bar));
 float n3=hash21(gl_FragCoord.xy*.9137+uGrainOff*1.7+7.);c+=(vec3(n1+n2,n2+n3,n3+n1)-1.)/255.;
 gl_FragColor=vec4(c,1.);}`;

// ---- the chain --------------------------------------------------------------------------------------------------------
const NOFOCUS = { distance: 10, amount: 0.1 },
  SH = { format: THREE.RGFormat },
  U = v => ({ value: v }),
  V2 = () => new THREE.Vector2(),
  V3 = () => new THREE.Vector3(),
  V4 = () => new THREE.Vector4();

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.passes = new Passes(renderer);
    this.W = this.H = 0;
    this.rt = null;
    this.used = { w: 1, h: 1 };
    this.kScene = V4();
    this.half = new Buf();
    this.mid = new Buf();
    this.soft = new Buf();
    this.rayA = new Buf();
    this.rayB = new Buf();
    this.shA = new Buf(SH);
    this.shB = new Buf(SH);
    this.lens = new Buf();
    this.div = 2;
    this.down = [];
    this.up = [];
    this.frame = 0;
    this.warm = false;
    this.calm = false;
    this.build(); // warm: run every pass once, also those nothing asks for yet, so that none compiles during a race
  }
  /** Shader variants that depend on the quality tier. */
  build() {
    for (const m of this.mats || []) m.dispose();
    const t = quality.post,
      taps = [5, 7, 8, 10][t],
      dof = [12, 20, 30, 44][t];
    const M = (this.m = {
      half: pass(HALF, {
        tScene: U(null),
        tDepth: U(null),
        uK: U(this.kScene),
        uPx: U(V2()),
        uIz: U(V2()),
        uF: U(V3()),
        uR: U(V3()),
        uU: U(V3()),
        uEye: U(V3()),
        uCar: U(Array.from({ length: 6 }, () => new THREE.Matrix4())),
        uCarBox: U(new THREE.Vector3(1.35, 2.85, 2.5)),
        uCars: U(0),
      }),
      shade: pass(SHADE, { tHalf: U(null), uK: U(null), uPx: U(V2()), uTan: U(V2()), uAspect: U(1), uRad: U(1.25) }, { N: [6, 6, 9, 14][t] }),
      shadeBlur: pass(SHADEBLUR, { tA: U(null), uK: U(null), uDir: U(V2()) }),
      first: pass(DOWN, { tA: U(null), uK: U(null), uPx: U(V2()), uKnee: U(V2()) }, { FIRST: 1 }),
      down: pass(DOWN, { tA: U(null), uK: U(null), uPx: U(V2()), uKnee: U(V2()) }),
      up: pass(UP, { tA: U(null), tB: U(null), uK: U(null), uKb: U(null), uPx: U(V2()), uScatter: U(0.7) }),
      mask: pass(RAYMASK, { tHalf: U(null), uK: U(null), uSun: U(V2()), uPx: U(V2()), uAspect: U(1) }),
      ray: pass(RAYBLUR, { tA: U(null), uK: U(null), uSun: U(V2()), uLen: U(0.5) }, { N: [6, 7, 8, 10][t], DECAY: '.93' }),
      blur: pass(BLUR, { tA: U(null), uK: U(null), uVP: U(V2()), uAmt: U(V4()), uAspect: U(1), uStep: U(1), uCA: U(0) }, { N: taps }),
      blur2: pass(BLUR, { tA: U(null), uK: U(null), uVP: U(V2()), uAmt: U(V4()), uAspect: U(1), uStep: U(1), uCA: U(0) }, { N: taps, SECOND: 1 }),
      focus: pass(FOCUS, { tA: U(null), uK: U(null), uAspect: U(1), uFoc: U(V2()), uMaxR: U(0.02), uCoc: U(8) }, { N: dof }),
      lens: pass(LENS, { uVP: U(V2()), uAspect: U(1), uT: U(0), uSpeed: U(0), uRain: U(0) }),
      fire: pass(FIRE, { uVP: U(V2()), uAspect: U(1), uT: U(0), uSunbird: U(0) }),
      final: pass(
        FINAL,
        {
          tScene: U(null),
          tHalf: U(null),
          tBloom: U(null),
          tRays: U(null),
          tBlur: U(null),
          tLens: U(null),
          tFire: U(null),
          uKs: U(this.kScene),
          uKh: U(null),
          uKb: U(null),
          uKr: U(null),
          uKl: U(null),
          uPx: U(V2()),
          uBpx: U(V2()),
          uRes: U(V2()),
          uVP: U(new THREE.Vector2(0.5, 0.5)),
          uGrainOff: U(V2()),
          uAspect: U(1),
          uT: U(0),
          uSharp: U(0),
          uExposure: U(1),
          uContrast: U(1),
          uSat: U(1),
          uVig: U(0.3),
          uGrain: U(0.2),
          uBloom: U(0.2),
          uKnee: U(V2()),
          uRayAmt: U(0),
          uSoft: U(0),
          uSunbird: U(0),
          uHit: U(0),
          uWhite: U(0),
          uFade: U(0),
          uBars: U(0),
          uUnder: U(0),
          uHaze: U(0),
          uRain: U(0),
          uCAb: U(0),
          uFrost: U(0),
          uWB: U(V3()),
          uLift: U(V3()),
          uGamma: U(V3()),
          uGain: U(V3()),
          uBloomTint: U(V3()),
          uRayCol: U(V3()),
          uFadeCol: U(new THREE.Color()),
          tShade: U(null),
          uShadeCol: U(new THREE.Vector3(0.2, 0.2, 0.3)),
          uF: U(V3()),
          uR: U(V3()),
          uU: U(V3()),
        },
        { ...(t > 0 ? { LENS: 1 } : {}), ...(t > 1 ? { SHADED: 1 } : {}), ...(quality.msaa ? {} : { SMOOTH: 1 }) },
      ),
    });
    this.mats = Object.values(M);
  }
  /** w, h: the largest view in pixels at full scale. dense: a high-density screen, where half the samples and smaller helper pictures look the same and save a third of the frame. */
  setSize(w, h, dense = false) {
    w = Math.max(2, w | 0);
    h = Math.max(2, h | 0);
    const samples = dense && quality.tier !== 'ultra' ? Math.min(2, quality.msaa) : quality.msaa,
      dv = (this.div = dense ? 3 : 2);
    if (this.rt && this.W === w && this.H === h && this.rt.samples === samples && this.n === quality.bloom) return;
    this.W = w;
    this.H = h;
    this.n = quality.bloom;
    this.rt?.depthTexture?.dispose();
    this.rt?.dispose();
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples,
      depthTexture: dt,
      storeMultisampledDepthBuffer: false,
      generateMipmaps: false,
    });
    const hw = Math.ceil(w / dv),
      hh = Math.ceil(h / dv);
    this.lens.dispose();
    for (const b of [this.half, this.mid, this.soft]) b.alloc(hw, hh);
    if (quality.post > 1) {
      this.shA.alloc(hw, hh);
      this.shB.alloc(hw, hh);
    } else {
      this.shA.dispose();
      this.shB.dispose();
    }
    for (const b of [this.rayA, this.rayB]) b.alloc(Math.ceil(w / dv / 2), Math.ceil(h / dv / 2));
    for (const b of this.down.concat(this.up)) b.dispose();
    this.down = [];
    this.up = [];
    for (let i = 0; i < this.n; i++) {
      const b = new Buf(),
        a = new Buf(),
        s = (2 * dv) << i;
      b.alloc(Math.ceil(w / s), Math.ceil(h / s));
      this.down.push(b);
      if (i < this.n - 1) {
        a.alloc(Math.ceil(w / s), Math.ceil(h / s));
        this.up.push(a);
      }
    }
  }
  /** Bind the HDR target for a view of w x h pixels (already scaled). Render the scene after this. */
  begin(w, h) {
    w = Math.max(2, Math.min(w | 0, this.W));
    h = Math.max(2, Math.min(h | 0, this.H));
    this.used.w = w;
    this.used.h = h;
    const rt = this.rt;
    this.kScene.set(w / rt.width, h / rt.height, (w - 0.5) / rt.width, (h - 0.5) / rt.height);
    rt.viewport.set(0, 0, w, h);
    rt.scissor.set(0, 0, w, h);
    rt.scissorTest = w < rt.width || h < rt.height;
    this.r.setRenderTarget(rt);
    this.r.clear(true, true, false);
  }
  /** Finish the frame: v = { camera, fx, vp (Vector2), cars (world matrices of cars to keep sharp), sun: { x, y, k, color } }, a = blended atmosphere, out = [x, y, w, h] on the canvas. */
  end(v, a, out, time) {
    const { rt, m, passes: P, used } = this,
      { w, h } = used,
      fx = v.fx,
      cam = v.camera,
      e = cam.matrixWorld.elements,
      p = cam.projectionMatrix.elements,
      asp = out[2] / out[3];
    this.frame++;
    rt.scissorTest = false;
    const dv = this.div,
      hw = Math.ceil(w / dv),
      hh = Math.ceil(h / dv),
      tx = 1 / rt.width,
      ty = 1 / rt.height;
    this.half.use(hw, hh);
    this.mid.use(hw, hh);
    this.soft.use(hw, hh);
    // half-size copy with distance
    const H = m.half.uniforms;
    H.tScene.value = rt.texture;
    H.tDepth.value = rt.depthTexture;
    H.uPx.value.set(tx, ty);
    const ty2 = 1 / p[5],
      tx2 = 1 / p[0];
    H.uIz.value.set(1 / cam.near, 1 / cam.far);
    H.uF.value.set(-e[8], -e[9], -e[10]);
    H.uR.value.set(e[0] * tx2, e[1] * tx2, e[2] * tx2);
    H.uU.value.set(e[4] * ty2, e[5] * ty2, e[6] * ty2);
    H.uEye.value.set(e[12], e[13], e[14]);
    const foc = fx.focus && fx.focus.amount > 0.01 ? fx.focus : null,
      spd = Math.min(1, fx.speed || 0),
      bst = Math.min(1, fx.boost || 0),
      sb = Math.min(1, fx.sunbird || 0),
      hit = Math.min(1, fx.hit || 0),
      blurOn = !foc && (spd > 0.02 || bst > 0.02 || sb > 0.02);
    H.uCars.value = blurOn && v.cars ? Math.min(6, v.cars.length) : 0;
    for (let i = 0; i < H.uCars.value; i++) H.uCar.value[i].copy(v.cars[i]).invert();
    const mark = this.mark;
    mark?.('half');
    P.draw(m.half, this.half.rt, 0, 0, hw, hh);
    // contact shade
    if (quality.post > 1) {
      mark?.('shade');
      const S = m.shade.uniforms,
        B = m.shadeBlur.uniforms,
        px = 1 / hw,
        py = 1 / hh,
        A = this.shA,
        C = this.shB;
      A.use(hw, hh);
      C.use(hw, hh);
      S.tHalf.value = this.half.tex;
      S.uK.value = this.half.k;
      S.uPx.value.set(px, py);
      S.uTan.value.set(tx2, ty2);
      S.uAspect.value = asp;
      P.draw(m.shade, A.rt, 0, 0, hw, hh);
      B.tA.value = A.tex;
      B.uK.value = A.k;
      B.uDir.value.set(px, 0);
      P.draw(m.shadeBlur, C.rt, 0, 0, hw, hh);
      B.tA.value = C.tex;
      B.uK.value = C.k;
      B.uDir.value.set(0, py);
      P.draw(m.shadeBlur, A.rt, 0, 0, hw, hh);
    }
    mark?.('bloom');
    // bloom
    const th = a.bloomT,
      knee = Math.max(0.05, th * 0.6),
      D = this.down,
      Up = this.up,
      n = D.length;
    let src = this.half;
    for (let i = 0; i < n; i++) {
      const b = D[i],
        M = i ? m.down : m.first,
        u = M.uniforms;
      b.use(Math.max(1, Math.ceil(w / ((2 * dv) << i))), Math.max(1, Math.ceil(h / ((2 * dv) << i))));
      u.tA.value = src.tex;
      u.uK.value = src.k;
      u.uPx.value.set(1 / src.rt.width, 1 / src.rt.height);
      u.uKnee.value.set(th, knee);
      P.draw(M, b.rt, 0, 0, b.w, b.h);
      src = b;
    }
    for (let i = n - 2; i >= 0; i--) {
      const lo = i === n - 2 ? D[n - 1] : Up[i + 1],
        b = Up[i],
        u = m.up.uniforms;
      b.use(D[i].w, D[i].h);
      u.tA.value = lo.tex;
      u.uK.value = lo.k;
      u.uPx.value.set(1 / lo.rt.width, 1 / lo.rt.height);
      u.tB.value = D[i].tex;
      u.uKb.value = D[i].k;
      u.uScatter.value = 0.3 + 0.55 * a.bloomR;
      P.draw(m.up, b.rt, 0, 0, b.w, b.h);
    }
    const bloom = n > 1 ? Up[0] : D[0];
    // god rays
    const warm = this.warm,
      rays = quality.post > 0 && v.sun && (v.sun.k > 0.003 || warm);
    if (rays) {
      mark?.('rays');
      const A = this.rayA,
        B = this.rayB,
        rw = Math.ceil(w / dv / 2),
        rh = Math.ceil(h / dv / 2);
      A.use(rw, rh);
      B.use(rw, rh);
      const M = m.mask.uniforms,
        L = m.ray.uniforms,
        N = m.ray.defines.N;
      M.tHalf.value = this.half.tex;
      M.uK.value = this.half.k;
      M.uPx.value.set(1 / this.half.rt.width, 1 / this.half.rt.height);
      M.uSun.value.set(v.sun.x, v.sun.y);
      M.uAspect.value = asp;
      P.draw(m.mask, A.rt, 0, 0, rw, rh);
      L.uSun.value.set(v.sun.x, v.sun.y);
      L.tA.value = A.tex;
      L.uK.value = A.k;
      L.uLen.value = 0.78;
      P.draw(m.ray, B.rt, 0, 0, rw, rh);
      L.tA.value = B.tex;
      L.uK.value = B.k;
      L.uLen.value = (0.78 / N) * 1.15;
      P.draw(m.ray, A.rt, 0, 0, rw, rh);
    }
    // speed or focus blur
    let soft = 0;
    if (blurOn || foc) mark?.('blur');
    if (blurOn || warm) {
      const B = m.blur.uniforms,
        C = m.blur2.uniforms,
        s2 = spd * spd;
      B.uVP.value.copy(v.vp);
      C.uVP.value.copy(v.vp);
      B.uAspect.value = C.uAspect.value = asp;
      B.uAmt.value.set(
        0.1 * s2 + 0.85 * s2 * spd + bst * 0.55,
        0.055 * s2 + bst * 0.1,
        0.03 * s2 + bst * 0.17 + sb * 0.05,
        quality.post > 0 ? 0.26 : 0.15,
      );
      B.uCA.value = 0.5 * bst + 0.3 * sb;
      B.uStep.value = 1;
      B.tA.value = this.half.tex;
      B.uK.value = this.half.k;
      P.draw(m.blur, this.mid.rt, 0, 0, hw, hh);
      C.uStep.value = 1.15 / m.blur.defines.N;
      C.tA.value = this.mid.tex;
      C.uK.value = this.mid.k;
      P.draw(m.blur2, this.soft.rt, 0, 0, hw, hh);
      soft = 2;
    }
    if (foc || warm) {
      const u = m.focus.uniforms,
        F = foc || NOFOCUS;
      u.tA.value = this.half.tex;
      u.uK.value = this.half.k;
      u.uAspect.value = asp;
      {
        const D = Math.max(0.2, F.distance),
          r = F.depth ?? Math.min(2.4, D * 0.36);
        u.uFoc.value.set(1 / (D - r), 1 / (D + r));
      }
      u.uMaxR.value = F.radius ?? 0.022 * F.amount;
      u.uCoc.value = F.strength ?? 1.3;
      P.draw(m.focus, this.soft.rt, 0, 0, hw, hh);
      soft = Math.min(1, F.amount * 4);
    }
    // rain on the glass (full size on ordinary screens, half on dense ones), then the fire, in a buffer the blur no longer needs
    const L = this.lens,
      rain = (a.lensRain > 0 || warm) && quality.post > 0;
    if (rain) {
      mark?.('lens');
      const k = dv === 3 ? 2 : 1,
        u = m.lens.uniforms;
      if (!L.rt) L.alloc(Math.ceil(this.W / k), Math.ceil(this.H / k));
      L.use(Math.ceil(out[2] / k), Math.ceil(out[3] / k));
      u.uVP.value.copy(v.vp);
      u.uAspect.value = asp;
      u.uT.value = time % 1000;
      u.uSpeed.value = spd;
      u.uRain.value = a.lensRain;
      P.draw(m.lens, L.rt, 0, 0, L.w, L.h);
    }
    if (sb > 0 || warm) {
      mark?.('fire');
      const u = m.fire.uniforms;
      u.uVP.value.copy(v.vp);
      u.uAspect.value = asp;
      u.uT.value = time % 1000;
      u.uSunbird.value = sb;
      P.draw(m.fire, this.mid.rt, 0, 0, hw, hh);
    }
    // everything else in one go
    const F = m.final.uniforms;
    F.tScene.value = rt.texture;
    F.tHalf.value = this.half.tex;
    F.tBloom.value = bloom.tex;
    F.tRays.value = this.rayA.tex;
    F.tBlur.value = this.soft.tex;
    F.tFire.value = this.mid.tex;
    F.tLens.value = rain ? L.tex : null;
    F.uKl.value = L.k;
    if (quality.post > 1) {
      F.tShade.value = this.shA.tex;
      const q = a.ambSky,
        g = Math.max(q[0], q[1], q[2], 0.01);
      F.uShadeCol.value.set(0.1 + (0.2 * q[0]) / g, 0.1 + (0.2 * q[1]) / g, 0.1 + (0.2 * q[2]) / g);
    }
    F.uKh.value = this.half.k;
    F.uKb.value = bloom.k;
    F.uKr.value = this.rayA.k;
    F.uPx.value.set(tx, ty);
    F.uBpx.value.set(1 / bloom.rt.width, 1 / bloom.rt.height);
    F.uRes.value.set(out[2], out[3]);
    F.uSharp.value = w < out[2] * 0.97 ? w / out[2] : 0;
    F.uAspect.value = asp;
    F.uT.value = time % 1000;
    F.uVP.value.copy(v.vp);
    F.uGrainOff.value.set((this.frame * 37.7) % 211, (this.frame * 71.3) % 197);
    F.uF.value.copy(H.uF.value);
    F.uR.value.copy(H.uR.value);
    F.uU.value.copy(H.uU.value);
    F.uExposure.value = a.exposure;
    F.uContrast.value = a.contrast;
    F.uSat.value = a.saturation * (1 - (fx.desat || 0));
    F.uVig.value = Math.min(1, a.vignette + 0.22 * bst + 0.12 * spd);
    F.uGrain.value = a.grain;
    F.uBloom.value = a.bloomS * (1 + 0.5 * sb + 0.15 * bst);
    F.uKnee.value.set(th, knee);
    F.uBloomTint.value.set(1 + 0.25 * sb, 1 + 0.02 * sb, 1 - 0.3 * sb);
    F.uRayAmt.value = rays ? v.sun.k : 0;
    if (rays) F.uRayCol.value.setFromColor(v.sun.color);
    F.uSoft.value = soft;
    F.uSunbird.value = sb;
    F.uHit.value = hit;
    F.uFrost.value = Math.min(1, fx.frost || 0);
    {
      const w = Math.min(1, fx.flash || 0) * (this.calm ? 0.4 : 1);
      F.uWhite.value = w * w * (0.5 + 0.85 * w);
    }
    F.uFade.value = Math.min(1, fx.fade || 0);
    F.uFadeCol.value.set(fx.fadeColor || '#000000').convertLinearToSRGB();
    F.uUnder.value = fx.underwater || 0;
    const lb = fx.letterbox || 0;
    F.uBars.value = lb > 0 ? Math.min(0.13, Math.max(0, 0.5 - (0.5 * asp) / 2.39)) * lb : 0;
    if (lb > 0 && asp >= 2.2) F.uBars.value = 0.06 * lb;
    F.uHaze.value = a.haze;
    F.uRain.value = rain ? a.lensRain : 0;
    F.uCAb.value = 0.0045 * bst + 0.016 * hit + 0.002 * sb;
    const wm = a.warmth,
      tn = a.tint;
    F.uWB.value.set(1 + 0.13 * wm + 0.05 * tn, 1 - 0.05 * tn + 0.01 * wm, 1 - 0.18 * wm + 0.05 * tn);
    F.uLift.value.fromArray(a.lift);
    F.uGamma.value.set(1 / a.gamma[0], 1 / a.gamma[1], 1 / a.gamma[2]);
    F.uGain.value.fromArray(a.gain);
    // into: a render target that takes the finished picture instead of the canvas (photo mode)
    mark?.('final');
    P.draw(m.final, this.into || null, out[0], out[1], out[2], out[3]);
    if (warm && a.lensRain <= 0) L.dispose();
  }
  /** Give the memory back; setSize allocates again. */
  free() {
    this.W = 0;
    this.rt?.depthTexture?.dispose();
    this.rt?.dispose();
    for (const b of [this.half, this.mid, this.soft, this.rayA, this.rayB, this.shA, this.shB, this.lens, ...this.down, ...this.up]) b.dispose();
    this.rt = null;
  }
  dispose() {
    this.free();
    for (const m of this.mats) m.dispose();
  }
}
