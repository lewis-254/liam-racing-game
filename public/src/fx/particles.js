// Everything that flies. Three pools, three draw calls: puffs (smoke, dust, water, fire), sparks (streaks and motes of light), bits (petals, feathers, paper, shards).
// A particle is written once, 16 numbers, when it is born. After that the vertex shader works out where it is from its age.
import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { Ring, VS, FS, fxMaterial, fxMesh, quadGeo, stripGeo, rnd, rr, r1, lin } from './common.js';
import { puffAtlas, noiseTexture, ATLAS } from './atlas.js';

const pack = (x, y, z) => (((x * 0.5 + 0.5) * 255) | 0) * 65536 + (((y * 0.5 + 0.5) * 255) | 0) * 256 + (((z * 0.5 + 0.5) * 255) | 0);
const UNPACK = 'vec3 unpackN(float f){return normalize(vec3(floor(f/65536.),mod(floor(f/256.),256.),mod(f,256.))/127.5-1.);}';
const table = (kinds, rows) => {
  const out = [];
  for (const k of kinds)
    for (const r of rows) {
      const v = k[r];
      out.push(new THREE.Vector4(v[0], v[1], v[2], v[3]));
    }
  return out;
};

/* ---------------------------------------------------------------- puffs */
// move: drag, lift (m/s², + rises), turbulence (m), wind share.  grow: end size x, growth curve, fade-in share, fade-out start.
// look: edge softness, how far it has eroded by the end, spin, stretch along its path (s).  tile: first tile, tiles, mode (0 lit cloud, 1 fire, 2 a spray of specks), ground fade (m).
// light: glow when backlit, sky share, cover, then for specks: how much haze hangs between them, and for clouds: how evenly they are lit (1 = a veil with no lumps).  For specks look[0] is their size
const PUFF = [
  {
    id: 'smoke',
    move: [2.4, 0.75, 0.55, 0.5],
    grow: [5.8, 0.72, 0.05, 0.3],
    look: [0.56, 0.66, 1.1, 0],
    tile: [0, 3, 0, 0.5],
    light: [0.8, 1, 0.66, 0],
    size: 0.43,
    life: 1.5,
    color: '#dfe1e4',
  },
  {
    id: 'dust',
    move: [1.9, 0.22, 0.7, 0.7],
    grow: [5.6, 0.55, 0.04, 0.3],
    look: [0.55, 0.7, 0.7, 0],
    tile: [0, 3, 0, 0.55],
    light: [1.25, 1, 0.58, 0],
    size: 0.62,
    life: 2.3,
    color: '#b98658',
  },
  {
    id: 'grain',
    move: [1.1, -9, 0.05, 0.3],
    grow: [3.2, 0.8, 0.02, 0.45],
    look: [0.3, 0.35, 0.8, 0.02],
    tile: [6, 1, 2, 0.2],
    light: [0.35, 1, 0.95, 0.16],
    size: 0.42,
    life: 0.75,
    color: '#e3c38c',
  },
  {
    id: 'veil',
    move: [1.7, -0.35, 0.5, 0.9],
    grow: [5, 0.6, 0.05, 0.25],
    look: [0.7, 0.72, 0.6, 0],
    tile: [0, 4, 0, 0.4],
    light: [1.2, 1, 0.42, 0],
    size: 0.6,
    life: 1.5,
    color: '#e6cc9c',
  },
  {
    id: 'drops',
    move: [0.9, -10.5, 0.03, 0.2],
    grow: [3.6, 0.85, 0.02, 0.5],
    look: [0.44, 0.3, 0.4, 0.03],
    tile: [4, 1, 2, 0.35],
    light: [1.1, 1.25, 0.95, 0.22],
    size: 0.42,
    life: 0.7,
    color: '#e4eff4',
  },
  {
    id: 'fine',
    move: [1.6, -7, 0.1, 0.4],
    grow: [4.2, 0.75, 0.02, 0.4],
    look: [0.3, 0.35, 0.5, 0.02],
    tile: [5, 1, 2, 0.4],
    light: [1.2, 1.25, 0.85, 0.5],
    size: 0.5,
    life: 0.75,
    color: '#e4eff4',
  },
  {
    id: 'mist',
    move: [2.1, -0.5, 0.5, 0.8],
    grow: [5, 0.6, 0.05, 0.2],
    look: [0.75, 0.6, 0.5, 0],
    tile: [1, 3, 0, 0.3],
    light: [1.5, 1.15, 0.34, 0],
    size: 0.6,
    life: 1.1,
    color: '#e8f1f5',
  },
  {
    id: 'haze',
    move: [2.6, -0.35, 0.22, 0.7],
    grow: [5.2, 0.55, 0.04, 0.12],
    look: [0.95, 0.3, 0.25, 0.045],
    tile: [1, 3, 0, 0.22],
    light: [1.7, 1.2, 0.3, 0.8],
    size: 0.5,
    life: 0.85,
    color: '#e6eff4',
  },
  {
    id: 'powder',
    move: [1.9, -4.2, 0.15, 0.4],
    grow: [3.8, 0.7, 0.02, 0.4],
    look: [0.26, 0.6, 1, 0.012],
    tile: [7, 1, 2, 0.3],
    light: [0.8, 1.15, 0.85, 0.62],
    size: 0.42,
    life: 1,
    color: '#f3f8ff',
  },
  {
    id: 'steam',
    move: [1.3, 2.1, 0.8, 0.8],
    grow: [5, 0.7, 0.1, 0.3],
    look: [0.8, 0.66, 0.5, 0],
    tile: [1, 3, 0, 0.5],
    light: [1.5, 1.1, 0.4, 0],
    size: 0.8,
    life: 2.3,
    color: '#f4f6f8',
  },
  {
    id: 'flame',
    move: [2.2, 3.2, 0.2, 0.2],
    grow: [1.5, 0.5, 0.08, 0.5],
    look: [0.3, 0.95, 0, 0.03],
    tile: [0, 1, 1, 0],
    light: [0, 0, 1, 0],
    size: 0.4,
    life: 0.4,
    color: '#ffffff',
  },
  {
    id: 'plume',
    move: [1.1, -8.5, 0.35, 0.35],
    grow: [3, 0.75, 0.02, 0.38],
    look: [0.4, 0.74, 0.6, 0.035],
    tile: [0, 3, 0, 0.4],
    light: [1.1, 1.3, 0.92, 0],
    size: 0.62,
    life: 1.35,
    color: '#f2f9fc',
  },
  {
    id: 'soot',
    move: [1.6, 1.8, 0.7, 0.6],
    grow: [5, 0.6, 0.05, 0.3],
    look: [0.4, 0.68, 0.9, 0],
    tile: [0, 3, 0, 0.4],
    light: [0.5, 0.8, 0.72, 0],
    size: 0.7,
    life: 1.8,
    color: '#3a3535',
  },
];
/* ---------------------------------------------------------------- sparks */
// move: drag, gravity, bounce, exposure (s: how long a streak it draws).  look: width (m), brightness, mote (1 = a round speck that wanders), flicker.  hot / cool: colour at birth and at death
const SPARK = [
  { id: 'spark', move: [1.2, 15, 0.42, 0.045], look: [0.013, 11, 0, 0.3], hot: '#fff0c8', mid: '#ffae3d', cool: '#d8320a', life: 0.55 },
  { id: 'sparkWhite', move: [1.5, 13, 0.4, 0.036], look: [0.012, 10, 0, 0.25], hot: '#ffffff', mid: '#cfe4ff', cool: '#5f8fe0', life: 0.38 },
  { id: 'sparkGold', move: [1.3, 13, 0.45, 0.042], look: [0.014, 12, 0, 0.25], hot: '#fffbe0', mid: '#ffc22e', cool: '#e06a00', life: 0.48 },
  { id: 'sparkFlame', move: [1.1, 11, 0.5, 0.05], look: [0.017, 13, 0, 0.3], hot: '#fff3d0', mid: '#ff7a1c', cool: '#d4123a', life: 0.6 },
  { id: 'ember', move: [1.4, -1.1, 0, 0.004], look: [0.014, 5.5, 1, 0.6], hot: '#ffc860', mid: '#ff7a18', cool: '#a81206', life: 1.6 },
  { id: 'glint', move: [2.6, 1.5, 0, 0], look: [0.05, 5, 2, 0.5], hot: '#ffffff', mid: '#ffd768', cool: '#ff9a20', life: 0.6 },
  { id: 'frost', move: [2.4, 3.2, 0, 0], look: [0.036, 4.2, 2, 0.5], hot: '#ffffff', mid: '#cdebff', cool: '#6aa6f0', life: 0.75 },
];
/* ---------------------------------------------------------------- bits */
// move: drag, gravity, flutter (m), wind share.  look: aspect, tumble (rad/s), gloss, own glow.  shape: 0 feather 1 petal 2 paper 3 shard 4 shell
const BIT = [
  { id: 'feather', move: [2.6, -2.3, 0.5, 0.9], look: [0.36, 2.2, 0.15, 0.55], shape: [0, 0.55, 0, 0], size: 0.3, life: 2.6, color: '#ffc23d' },
  { id: 'petal', move: [2.4, -2.9, 0.35, 1], look: [0.72, 5, 0.1, 0.0], shape: [1, 0.8, 0, 0], size: 0.07, life: 3, color: '#8a6cf0' },
  { id: 'confetti', move: [2.1, -4.2, 0.3, 0.7], look: [0.58, 11, 0.9, 0.12], shape: [2, 0.12, 0, 0], size: 0.07, life: 3.4, color: '#ffb21a' },
  { id: 'debris', move: [0.5, -13, 0, 0.1], look: [0.85, 13, 0.35, 0], shape: [3, 0, 0.38, 0], size: 0.09, life: 1.4, color: '#4a4544' },
  { id: 'shell', move: [0.8, -9, 0.05, 0.1], look: [0.8, 9, 0.9, 0.5], shape: [4, 0.4, 0.35, 0], size: 0.16, life: 1.7, color: '#ffc83d' },
];
const index = list => Object.fromEntries(list.map((k, i) => [k.id, i]));
export const P = index(PUFF),
  S = index(SPARK),
  B = index(BIT);
const PC = PUFF.map(k => lin(k.color)),
  BC = BIT.map(k => lin(k.color)),
  WHITE = [1, 1, 1];
/** How long the named kinds live when nobody says otherwise, in seconds. */
const LIFE = { sand: 0.75, spray: 0.7, snow: 1 };
for (const k of [...SPARK, ...BIT, ...PUFF]) LIFE[k.id] ??= k.life;
export const lifeOf = kind => LIFE[kind] || 1;

const PUFF_VS = `
attribute vec4 a0,a1,a2,a3;uniform vec4 uK[${PUFF.length * 5}];
varying vec4 vUv,vC;varying vec3 vL,vU,vKey,vLoc;varying vec4 vFog,vP;varying float vH;
#ifdef AIR_SHADOW
#include <shadowmap_pars_vertex>
#endif
void main(){float age=uT-a0.w,u=age/a1.w;if(age<0.||u>=1.)CULL
 int k=int(a3.y)*5;float sd=fract(a3.y);vec4 M=uK[k],R=uK[k+1],Q=uK[k+2],T=uK[k+3],Z=uK[k+4];
 float E=(1.-exp(-M.x*age))/M.x;vec3 air=vec3(uWind.x,0.,uWind.y)*uWind.z*M.w*3.;vec3 g=vec3(0.,M.y,0.);
 vec3 p=a0.xyz+air*age+(a1.xyz-air)*E+g/M.x*(age-E);
 vec3 q=a0.xyz*.42+vec3(0.,age*.8,sd*2.);p+=M.z*pwr(u,.7)*(vec3(sin(q.y*1.3+q.z*1.9),.55*sin(q.x*1.7+q.z+age),cos(q.x*1.5-q.y*1.1))+.45*vec3(sin(sd*40.+age*2.1),cos(sd*70.+age*1.7),sin(sd*90.-age*1.9)));
 float s=a3.x*mix(1.,R.x,pwr(u,R.y))*(.8+.4*h11(sd*91.7));
 vec3 n=vec3(0.,1.,0.);float gy=a3.z;                                   // ground height where it was born
 p.y=max(p.y,gy+s*.12);
 vec4 mv=viewMatrix*vec4(p,1.);float vz=-mv.z;if(vz<.1)CULL
 float ang=sd*6.283+(sd-.5)*2.*Q.z*age,flip=fract(sd*7.31)<.5?-1.:1.;vec2 c=position.xy;vec2 ex,ey;float sx=s,sy=s;
 if(Q.w>0.){vec3 vel=(a1.xyz-air)*exp(-M.x*age)+air+g*E-uCamVel*.35;vec3 vw=(viewMatrix*vec4(vel,0.)).xyz;vec2 vv=vw.xy-mv.xy/mv.z*vw.z;float l=length(vv);ey=l>.01?vv/l:vec2(0.,1.);float wob=(sd-.5)*1.1;ey=vec2(ey.x*cos(wob)-ey.y*sin(wob),ey.x*sin(wob)+ey.y*cos(wob));ex=vec2(ey.y,-ey.x);sy=s+min(l*Q.w,s*1.6);}
 else{ey=vec2(-sin(ang),cos(ang));ex=vec2(cos(ang),sin(ang));}
 vec2 o=ex*c.x*sx+ey*c.y*sy;vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec3 wp=p+rt*o.x+up*o.y;
 // light and "up" seen from the sprite's own axes
 vec3 lv=(viewMatrix*vec4(uSunDir,0.)).xyz,uv3=up;uv3=vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]);
 vL=vec3(dot(lv.xy,ex)*flip,dot(lv.xy,ey),lv.z);vU=vec3(dot(uv3.xy,ex)*flip,dot(uv3.xy,ey),uv3.z);
 vec3 ray=p-cameraPosition;float dc=dot(ray/length(ray),uSunDir);float hg=.51/pwr(1.49-1.4*dc,1.5);           // forward scattering: air between us and the sun burns bright
 vKey=uKey*(.78+hg*.42*Z.x);vLoc=airLocal(p);vFog=airFog(p);
 float thin=1.-min(a2.w,1.);float a=mix(1.,.6,thin)*Z.z*smoothstep(0.,R.z,u)*(1.-smoothstep(R.w,1.,u));a*=T.z>.5?smoothstep(2.4,5.5,vz):smoothstep(.3*s+.25,1.15*s+1.7,vz)*mix(1.,.72*smoothstep(5.,17.,vz),a3.w);
 if(uHero.w>0.&&T.z<.5||uHero.w>0.&&T.z>1.5){vec3 hv=(viewMatrix*vec4(uHero.xyz,1.)).xyz;float hz=-hv.z;vec2 dl=(mv.xy/vz-hv.xy/hz)*hz/vec2(1.5,1.);a*=1.-smoothstep(1.5+.5*s,.5,length(dl))*smoothstep(hz+1.,hz-2.,vz)*mix(.45,.85,a3.w);
  vec3 hd=p-uHero.xyz;float lz=dot(hd,uHeroF.xyz)+uHeroF.w,lx=abs(dot(hd,uHeroR.xyz))/uHeroR.w;a*=1.-smoothstep(.95,.5,lx)*smoothstep(-1.15,-.1,lz)*smoothstep(2.*uHeroF.w+.6,2.*uHeroF.w-.4,lz)*step(hd.y,1.4);}   // nothing may hide the car you drive, and nothing may be sliced by its bumper
 if(a<.004)CULL
 float tl=T.x+floor(fract(sd*13.7)*T.y*.999);vUv=vec4((vec2(mod(tl,${ATLAS.cols}.),floor(tl/${ATLAS.cols}.))+vec2(c.x*flip,c.y)*.492+.5)/vec2(${ATLAS.cols}.,${ATLAS.rows}.),sd,u);
 vC=vec4(a2.rgb,a);vP=vec4(mix(.03,Q.y,pwr(u,1.35))+thin*.42,T.z>.5?Q.x:mix(Q.x,.95,a3.w*.6),T.z,T.z>.5&&T.z<1.5?u:Z.w);vU*=sqrt(Z.y);vH=T.w>0.?(wp.y-gy)/(T.w*min(1.,s)+.02):1.;
 #ifdef AIR_SHADOW
  vec4 worldPosition=vec4(mix(wp,p+uSunDir*(sd-.5)*s,.35),1.),mvPosition=mv;vec3 transformedNormal=vec3(0.);
  #include <shadowmap_vertex>
 #endif
 mv.xy+=o;mv.xyz*=1.-min(.3*s,.4*vz)/vz;gl_Position=projectionMatrix*mv;}`;
// Shadow test: one hardware tap is plenty, the sprites blur it for us.
const AIR_SHADOW_FS = `
#ifdef AIR_SHADOW
#include <shadowmap_pars_fragment>
float airShadow(){
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vec4 c=vDirectionalShadowCoord[0];c.xyz/=c.w;vec2 e=abs(c.xy-.5);float edge=smoothstep(.5,.42,max(e.x,e.y));if(edge<=0.||c.z>1.)return 1.;
  #if defined(SHADOWMAP_TYPE_PCF)
   #ifdef USE_REVERSED_DEPTH_BUFFER
    float s=texture(directionalShadowMap[0],vec3(c.xy,c.z-directionalLightShadows[0].shadowBias));
   #else
    float s=texture(directionalShadowMap[0],vec3(c.xy,c.z+directionalLightShadows[0].shadowBias));
   #endif
  #else
   float s=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,1.,vec4(c.xyz,1.));
  #endif
  return mix(1.,s,edge);
 #elif defined(USE_SHADOWMAP) && NUM_SUN_LIGHT_SHADOWS > 0
  return getSunShadow(sunShadowMap[0],sunLightShadows[0],0);
 #else
  return 1.;
 #endif
}
#endif`;
const PUFF_FS = `
uniform sampler2D uPA,uPB,uNz;varying vec4 vUv,vC;varying vec3 vL,vU,vKey,vLoc;varying vec4 vFog,vP;varying float vH;
${AIR_SHADOW_FS}
// Grains and drops: one per cell of a grid, thinned by the shape of the cloud they fly in. When a cell shrinks below a pixel they melt into their average.
float specks(vec2 p,float dens,float sz){vec2 i=floor(p),f=fract(p)-.5;vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9)))+vUv.z*43.)*43758.5453);float r=sz*(.3+.7*h.z*h.z);float d=length(f-(h.xy-.5)*(1.-2.*r))/r;float w=max(fwidth(p.x),fwidth(p.y));return mix(smoothstep(1.,.5,d)*step(fract(h.x*7.7+h.y*3.3),dens),dens*sz*sz*1.2,smoothstep(.35,1.1,w));}
void main(){vec4 A=texture2D(uPA,vUv.xy),B=texture2D(uPB,vUv.xy);float ground=smoothstep(0.,1.,vH);float den=A.a+(B.a-.5)*(.2+1.5*vP.x)*A.a;
 if(vP.z>1.5){vec2 q=fract(vUv.xy*vec2(4.,2.)),m=q*2.-1.;float vg=smoothstep(1.,.5,length(m)),sz=vP.y*mix(1.2,.6,vUv.w),k=smoothstep(.08,.75,A.a)*vg;float s=max(specks(q*vec2(17.,9.),k*.75,sz),specks(q*vec2(29.,17.)+5.3,k*.6,sz*.9));float a=(s+vg*vg*(.2+.8*smoothstep(.1,.9,den))*vP.w*(1.-s))*vC.a*ground;if(a<.004)discard;                      // the haze between them is round and soft: the tile's own outline has corners
  vec3 n=vec3(m,sqrt(max(0.,1.-dot(m,m))));float nl=.5+.5*dot(n,vL),nu=.5+.5*dot(n,vU);                   // the cloud of drops is round, even if a drop is not
  vec3 c=vC.rgb*(vKey*(.12+.95*nl*nl)*(.8+.25*s)+uAmbU*(.35+.75*nu)+uAmbD*(.5-.4*nu)+vLoc);c=mix(c,vFog.rgb,vFog.a);gl_FragColor=vec4(c*a,a);return;}
 if(vP.z>.5){                                                              // fire: a tongue that licks upward and tears into wisps
  vec2 q=(fract(vUv.xy*vec2(4.,2.))-.5)*2.03;float u=vP.w,sd=vL.z*3.+vU.x;float y=q.y*.5+.5;vec2 n1=texture2D(uNz,vec2(q.x*.22+vP.x*9.,q.y*.2-uT*1.5+vP.x*5.)).rg,n2=texture2D(uNz,vec2(q.x*.5-vP.x*7.,q.y*.42-uT*2.7)).gr;
  float w=1.-length(vec2((q.x+(n1.r-.5)*.9*y)*(1.25+1.1*y),q.y*1.02));float h=w+(n1.g*.6+n2.x*.4-.5)*(1.+y)*.85-u*.62;if(h<=.0)discard;float a=smoothstep(0.,.22,h)*vC.a*(1.-vFog.a);
  vec3 c=mix(vec3(.55,.02,.0),vec3(1.05,.16,.008),smoothstep(.03,.22,h));c=mix(c,vec3(1.7,.6,.05),smoothstep(.18,.46,h));c=mix(c,vec3(2.5,1.5,.42),smoothstep(.45,.8,h));gl_FragColor=vec4(c*vC.rgb*a,a*.8);return;}
 float a=smoothstep(vP.x,vP.x+vP.y,den)*vC.a*ground;if(a<.004)discard;
 vec3 lp=max(vL,0.),ln=max(-vL,0.),up=max(vU,0.),dn=max(-vU,0.);lp*=lp;ln*=ln;up*=up;dn*=dn;
 float key=dot(A.rgb,lp)+dot(B.rgb,ln),au=dot(A.rgb,up)+dot(B.rgb,dn),ad=dot(B.rgb,up)+dot(A.rgb,dn);
 key=mix(key,.62*A.a,vP.w);au=mix(au,.55,vP.w);ad=mix(ad,.45,vP.w);
 #ifdef AIR_SHADOW
  key*=airShadow();
 #endif
 vec3 lit=vKey*key+uAmbU*(.3+.75*au)+uAmbD*(.2+.55*ad)+vLoc*(.55+.45*A.b);
 vec3 c=vC.rgb*lit;c=mix(c,vFog.rgb,vFog.a);gl_FragColor=vec4(c*a,a);}`;

const SPARK_VS = `
attribute vec4 a0,a1,a2,a3;uniform vec4 uK[${SPARK.length * 2}];uniform vec3 uCol[${SPARK.length * 3}];varying vec2 vUv;varying vec3 vC;varying float vM;
${UNPACK}
vec3 at(float t,vec3 n,vec4 M){float E=(1.-exp(-M.x*t))/M.x;
 if(M.z<=0.){float sd=fract(a3.y);vec3 w=vec3(uWind.x,0.,uWind.y)*uWind.z*2.;vec3 p=a0.xyz+w*(t-E)+a1.xyz*E-vec3(0.,M.y,0.)/M.x*(t-E);float k=min(t*1.2,1.);return p+k*(.22*vec3(sin(t*3.1+sd*50.),.6*sin(t*2.3+sd*80.),cos(t*2.7+sd*30.))+.09*vec3(sin(t*9.+sd*90.),cos(t*8.+sd*20.),sin(t*7.+sd*60.)));}
 float vn=dot(a1.xyz,n),h=a3.z,g=M.y;vec3 vt=a1.xyz-n*vn;float hit=sqrt(max(vn*vn+2.*g*h,0.)),t1=(vn+hit)/g,y;
 if(t<t1)y=h+vn*t-.5*g*t*t;else{float r=t-t1,v=hit*M.z;y=0.;for(int i=0;i<3;i++){float T=2.*v/g;if(r<T){y=v*r-.5*g*r*r;break;}r-=T;v*=M.z;}}
 return a0.xyz+vt*E+n*(y-h+.012);}
void main(){float age=uT-a0.w,u=age/a1.w;if(age<0.||u>=1.)CULL
 int k=int(a3.y);float sd=fract(a3.y);vec4 M=uK[k*2],L=uK[k*2+1];vec3 n=unpackN(a3.w);vec3 p=at(age,n,M);float d=min(M.w,age);
 vec4 mv=viewMatrix*vec4(p,1.);float vz=-mv.z;if(vz<.3)CULL
 float fl=1.-L.w*h11(floor(uT*38.)+sd*517.);vec3 hot=uCol[k*3],mid=uCol[k*3+1],cool=uCol[k*3+2];vec3 c=mix(hot,mid,smoothstep(0.,.3,u));c=mix(c,cool,smoothstep(.35,1.,u));
 float br=L.y*fl*a2.w*(1.-u*u)*smoothstep(.3,2.2,vz),w=L.x*a3.x;float lim=uPx*vz*1.15,th=max(w,lim);br*=w/th;                        // never thinner than a pixel: dim instead of shimmer
 vec2 q=position.xy;vM=L.z;
 if(L.z>.5){float tw=L.z>1.5?abs(sin(age*13.+sd*20.)):1.;th*=4.5*(L.z>1.5?1.6*tw+.2:1.);mv.xy+=q*th;vUv=q;}
 else{vec4 tv=viewMatrix*vec4(at(age-d,n,M)+uCamVel*d,1.);if(tv.z>-.2)CULL vec2 a=mv.xy/-mv.z,b=tv.xy/-tv.z,e=a-b;float l=length(e);e=l>1e-5?e/l:vec2(0.,1.);vec4 z=mix(tv,mv,q.y*.5+.5);float tw=th*z.z/mv.z;z.xy+=vec2(e.y,-e.x)*q.x*tw*mix(1.,2.3,q.y*.5+.5)+e*q.y*tw*1.2;mv=z;vUv=q;}
 vC=c*a2.rgb*br;
 #ifdef USE_FOG
  vC*=1.-fogAmount(p-cameraPosition);
 #endif
 gl_Position=projectionMatrix*mv;}`;
const SPARK_FS = `
varying vec2 vUv;varying vec3 vC;varying float vM;
void main(){float g;if(vM>1.5){vec2 q=abs(vUv);float r=length(vUv);g=max(0.,.055/(q.x*q.y*9.+.05)-.1)*max(0.,1.-r)*.8+exp(-r*r*26.)*1.4;}else if(vM>.5){float r=dot(vUv,vUv);g=exp(-r*22.)*1.7+exp(-r*4.5)*.12-.0014;}
 else{float x=vUv.x*vUv.x,y=vUv.y*.5+.5;g=(exp(-x*20.)*1.15+exp(-x*5.)*.055-.0004)*y*y*(1.-smoothstep(.8,1.,y));}
 gl_FragColor=vec4(vC*max(g,0.),0.);}`;

const BIT_VS = `
attribute vec4 a0,a1,a2,a3;uniform vec4 uK[${BIT.length * 3}];varying vec2 vUv;varying vec3 vC,vN,vKey,vLoc,vRay;varying vec4 vFog,vP;
mat3 spin(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(k*a.x*a.x+c,k*a.x*a.y+s*a.z,k*a.x*a.z-s*a.y,k*a.x*a.y-s*a.z,k*a.y*a.y+c,k*a.y*a.z+s*a.x,k*a.x*a.z+s*a.y,k*a.y*a.z-s*a.x,k*a.z*a.z+c);}
void main(){float age=uT-a0.w,u=age/a1.w;if(age<0.||u>=1.)CULL
 int k=int(a3.y);float sd=fract(a3.y);vec4 M=uK[k*3],L=uK[k*3+1],H=uK[k*3+2];
 float E=(1.-exp(-M.x*age))/M.x;vec3 air=vec3(uWind.x,0.,uWind.y)*uWind.z*M.w*2.5;vec3 p=a0.xyz+air*age+(a1.xyz-air)*E+vec3(0.,M.y,0.)/M.x*(age-E);
 float f=age*(1.6+sd*1.4)+sd*20.,fo=min(age*1.5,1.);p+=M.z*fo*vec3(sin(f*1.7),.22*cos(f*3.4),cos(f*1.3+sd*9.));
 float gy=a3.z,low=p.y-gy,rest=smoothstep(.1,0.,low);
 if(H.z>0.&&low<0.){float g=-M.y,v0=a1.y,h=a0.y-gy,hit=sqrt(max(v0*v0+2.*g*h,0.)),r=age-(v0+hit)/g,v=hit*H.z,y=0.;for(int i=0;i<3;i++){float T=2.*v/g;if(r<T){y=max(0.,v*r-.5*g*r*r);break;}r-=T;v*=H.z;}p.y=gy+y;rest=smoothstep(.06,0.,y)*step(.3,u);}
 p.y=max(p.y,gy+.015+sd*.02);
 vec3 ax=normalize(vec3(h11(sd*311.)-.5,h11(sd*127.)-.5,h11(sd*59.)-.5)+1e-3);float sw=H.x<.5?1.:0.;                  // feathers rock like a cradle, everything else tumbles
 mat3 R=spin(ax,sd*30.+L.y*(.5+sd)*age);if(sw>.5)R=spin(vec3(0.,1.,0.),sd*6.283+age*.5)*spin(vec3(1.,0.,0.),1.35+.55*sin(f*1.7))*spin(vec3(0.,1.,0.),.7*cos(f*1.3));
 mat3 F=spin(vec3(0.,1.,0.),sd*6.283)*spin(vec3(1.,0.,0.),1.5708);R=mat3(mix(R[0],F[0],rest),mix(R[1],F[1],rest),mix(R[2],F[2],rest));
 vec2 q=position.xy;float s=a3.x*(.75+.5*h11(sd*77.))*smoothstep(0.,.04,u)*(1.-smoothstep(.85,1.,u));vec3 l=vec3(q.x*L.x,q.y,0.)*s;float cup=sw>.5?.22:H.x<1.5?.5:0.;l.z+=(q.x*q.x*L.x-q.y*q.y*.35)*cup*s;
 vec3 wp=p+R*l;vN=normalize(R*vec3(-2.*q.x*cup,.7*q.y*cup,1.));vUv=q;vec4 mv=viewMatrix*vec4(wp,1.);if(mv.z>-.25)CULL
 vRay=normalize(wp-cameraPosition);vKey=uKey;vLoc=airLocal(p);vFog=airFog(wp);vC=a2.rgb;vP=vec4(H.x,sd,L.z,L.w*a2.w);vFog.a=vFog.a;gl_Position=projectionMatrix*mv;}`;
const BIT_FS = `
varying vec2 vUv;varying vec3 vC,vN,vKey,vLoc,vRay;varying vec4 vFog,vP;uniform vec3 uSunDir;uniform sampler2D uNz;
void main(){vec2 q=vUv;float d,tr=.35;vec3 alb=vC;float sd=vP.y,glow=vP.w;vec3 em=vec3(0.);
 if(vP.x<.5){float y=q.y;q.x-=.34*(1.-y*y)-.2;float w=.5*pwr(max(1.-y*y,0.),.42)*smoothstep(-1.02,-.3,y)*(q.x>0.?.75:1.)+.025;float nick=texture2D(uNz,vec2(y*.6+sd,sign(q.x)*.3)).g;w*=1.-.35*smoothstep(.62,.8,nick);d=abs(q.x)-w;
  float barb=.5+.5*sin((y-abs(q.x)*.8)*46.),shaft=exp(-q.x*q.x*500.)*smoothstep(1.,.5,y);alb=vC*(.72+.35*barb)*mix(vec3(1.),vec3(.75,.32,.2),smoothstep(.25,1.,abs(q.x)/w)*.7+.3*smoothstep(.2,1.,y));alb=mix(alb,vec3(1.,.93,.75),shaft);em=alb*(1.+3.*shaft+1.2*barb*smoothstep(1.,.0,abs(q.x)/w));tr=.8;}
 else if(vP.x<1.5){float y=q.y;d=length(vec2(q.x*(1.15-.35*y),y*.98))-.93+.16*smoothstep(.25,0.,abs(q.x))*smoothstep(.6,1.,y);alb=vC*mix(1.35,.8,smoothstep(-.9,.9,y));alb=mix(alb,vec3(.95,.92,1.),smoothstep(-.35,-1.,y)*.7);tr=.75;}
 else if(vP.x<2.5){d=max(abs(q.x),abs(q.y))-.94;tr=.2;}
 else{d=-9.;for(int i=0;i<5;i++){float a=(float(i)+.7*fract(sd*float(i*7+3)*9.7))*1.2566+sd*6.;d=max(d,dot(q,vec2(cos(a),sin(a)))-(.4+.42*fract(sd*float(i*13+5)*5.3)));}if(vP.x>3.5){float r=texture2D(uNz,q*.12+sd).r;alb=mix(vC,vec3(1.,.86,.5),smoothstep(.45,.6,r)*.5);em=vC*(gl_FrontFacing?.15:2.6);}else alb*=.7+.7*texture2D(uNz,q*.2+sd).g;tr=0.;}
 float a=smoothstep(.5,-.5,d/max(fwidth(d),1e-4));if(a<.02)discard;
 vec3 n=normalize(vN);if(dot(n,vRay)>0.)n=-n;float nl=dot(n,uSunDir);vec3 lit=vKey*(max(nl,0.)+max(-nl,0.)*tr*.9)+mix(uAmbD,uAmbU,n.y*.5+.5)+vLoc;
 vec3 h=reflect(vRay,n);float sp=pwr(max(dot(h,uSunDir),0.),24.)*vP.z;vec3 c=alb*lit+vKey*sp*1.6+uAmbU*vP.z*.25*max(h.y,0.)+em*glow+vC*glow*.35;
 c=mix(c,vFog.rgb,vFog.a);gl_FragColor=vec4(c*a,a);}`;

export class Particles {
  constructor(scene, air) {
    this.air = air;
    const q = quality.particles,
      tex = puffAtlas(),
      nz = noiseTexture(),
      shadow = q >= 1;
    this.crowd = 0;
    this.fat = 1;
    const make = (cap, geo, vs, fs, uniforms, order, name, extra = {}, see = 2) => {
      const ring = new Ring(cap, 16);
      ring.attrs(geo, ['a0', 'a1', 'a2', 'a3']);
      geo.instanceCount = 0;
      const mesh = fxMesh(air, geo, fxMaterial(air, { vertexShader: VS + vs, fragmentShader: FS + fs, uniforms, ...extra }), order, name, see);
      scene.add(mesh);
      return { ring, mesh, a: ring.a };
    };
    this.puffs = make(
      Math.round(2200 * Math.sqrt(q)),
      quadGeo(),
      PUFF_VS,
      PUFF_FS,
      { uK: { value: table(PUFF, ['move', 'grow', 'look', 'tile', 'light']) }, uPA: { value: tex.A }, uPB: { value: tex.B }, uNz: { value: nz } },
      10,
      'fx:puffs',
      shadow ? { lights: true, defines: { AIR_SHADOW: 1 } } : {},
      3,
    );
    this.puffs.mesh.receiveShadow = shadow;
    this.bits = make(
      Math.round(1100 * q),
      stripBit(),
      BIT_VS,
      BIT_FS,
      { uK: { value: table(BIT, ['move', 'look', 'shape']) }, uNz: { value: nz } },
      11,
      'fx:bits',
    );
    this.sparks = make(
      Math.round(2600 * q),
      quadGeo(),
      SPARK_VS,
      SPARK_FS,
      {
        uK: { value: table(SPARK, ['move', 'look']) },
        uCol: { value: SPARK.flatMap(k => [k.hot, k.mid, k.cool].map(c => new THREE.Vector3(...lin(c)))) },
      },
      14,
      'fx:sparks',
    );
  }
  /** One puff. gy: height of the ground under it. late: seconds to wait before it appears. While .crowd is 1 (cars that are not yours) puffs are smaller, shorter and stay out of the lens. */
  puff(k, x, y, z, vx, vy, vz, size, life, col, alpha, gy, late = 0) {
    const { ring, a } = this.puffs,
      K = PUFF[k],
      t = this.air.time + late;
    life *= K.life;
    const w = k === P.flame ? 0 : this.crowd;
    if (w) {
      size *= 1 - 0.2 * w;
      life *= 1 - 0.35 * w;
    }
    const o = ring.next(t + life);
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = t;
    a[o + 4] = vx;
    a[o + 5] = vy;
    a[o + 6] = vz;
    a[o + 7] = life;
    const c = col || PC[k];
    a[o + 8] = c[0];
    a[o + 9] = c[1];
    a[o + 10] = c[2];
    a[o + 11] = alpha;
    a[o + 12] = size * K.size * this.fat;
    a[o + 13] = k + rnd() * 0.998;
    a[o + 14] = gy;
    a[o + 15] = w;
  }
  /** One spark. h: height above the ground plane with normal n. */
  spark(k, x, y, z, vx, vy, vz, size, life, col, bright, h, nx = 0, ny = 1, nz = 0, late = 0) {
    const { ring, a } = this.sparks,
      K = SPARK[k],
      t = this.air.time + late;
    life *= K.life;
    const o = ring.next(t + life);
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = t;
    a[o + 4] = vx;
    a[o + 5] = vy;
    a[o + 6] = vz;
    a[o + 7] = life;
    const c = col || WHITE;
    a[o + 8] = c[0];
    a[o + 9] = c[1];
    a[o + 10] = c[2];
    a[o + 11] = bright;
    a[o + 12] = size;
    a[o + 13] = k + rnd() * 0.998;
    a[o + 14] = h > 0 ? h : 0;
    a[o + 15] = pack(nx, ny, nz);
  }
  bit(k, x, y, z, vx, vy, vz, size, life, col, glow, gy, late = 0) {
    const { ring, a } = this.bits,
      K = BIT[k],
      t = this.air.time + late;
    life *= K.life;
    const o = ring.next(t + life);
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = t;
    a[o + 4] = vx;
    a[o + 5] = vy;
    a[o + 6] = vz;
    a[o + 7] = life;
    const c = col || BC[k];
    a[o + 8] = c[0];
    a[o + 9] = c[1];
    a[o + 10] = c[2];
    a[o + 11] = glow;
    a[o + 12] = size * K.size;
    a[o + 13] = k + rnd() * 0.998;
    a[o + 14] = gy;
    a[o + 15] = 0;
  }
  /** The public one: any of the named kinds, n at a time, thrown about by spread (m/s, and a tenth of it in metres). */
  spawn(kind, x, y, z, vx, vy, vz, gy, size, life, col, n, spread) {
    const s = spread,
      e = s * 0.1;
    for (let i = 0; i < n; i++) {
      const X = x + r1() * e,
        Y = y + r1() * e * 0.6,
        Z = z + r1() * e,
        a = vx + r1() * s,
        b = vy + r1() * s,
        c = vz + r1() * s,
        k = size * rr(0.75, 1.25),
        l = life * rr(0.75, 1.25);
      switch (kind) {
        case 'sand':
          this.puff(P.grain, X, Y, Z, a, b, c, k, l, col, 1, gy);
          if (rnd() < 0.6) this.puff(P.veil, X, Y, Z, a * 0.7, b * 0.5, c * 0.7, k, l, col, 1, gy);
          break;
        case 'spray':
          this.puff(rnd() < 0.5 ? P.drops : P.fine, X, Y, Z, a, b, c, k, l, col, 1, gy);
          if (rnd() < 0.5) this.puff(P.mist, X, Y, Z, a * 0.7, b * 0.6, c * 0.7, k, l, col, 1, gy);
          break;
        case 'snow':
          this.puff(P.powder, X, Y, Z, a, b, c, k, l, col, 1, gy);
          if (rnd() < 0.5) this.puff(P.veil, X, Y, Z, a * 0.6, b * 0.5, c * 0.6, k, l * 1.2, col || PC[P.powder], 0.9, gy);
          break;
        case 'smoke':
        case 'dust':
        case 'steam':
        case 'flame':
        case 'soot':
          this.puff(P[kind], X, Y, Z, a, b, c, k, l, col, 1, gy);
          break;
        case 'spark':
        case 'sparkWhite':
        case 'sparkGold':
        case 'sparkFlame':
        case 'ember':
        case 'glint':
        case 'frost':
          this.spark(S[kind], X, Y, Z, a, b, c, k, l, col, 1, Y - gy);
          break;
        case 'feather':
        case 'petal':
        case 'confetti':
        case 'debris':
        case 'shell':
          this.bit(B[kind], X, Y, Z, a, b, c, k, l, col, 1, gy);
          break;
        default:
          if (!warned.has(kind)) {
            warned.add(kind);
            console.warn(`fx: no particle called "${kind}"`);
          }
      }
    }
  }
  flush() {
    const t = this.air.time;
    this.puffs.ring.flush(this.puffs.mesh, t);
    this.bits.ring.flush(this.bits.mesh, t);
    this.sparks.ring.flush(this.sparks.mesh, t);
  }
  clear() {
    this.puffs.ring.clear();
    this.bits.ring.clear();
    this.sparks.ring.clear();
  }
  dispose() {
    for (const p of [this.puffs, this.bits, this.sparks]) {
      p.mesh.removeFromParent();
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
  }
}
const warned = new Set();
const stripBit = () => {
  const g = stripGeo(2, 2),
    a = g.attributes.position;
  for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) * 2 - 1);
  return g;
};
