// Car materials. One shader draws every solid part of a car (paint, plastic, metal, rubber, lamps, cabin), so a whole car is a handful of draw calls.
// Plus glass, the golden egg, the smear of a spinning wheel and the soft shadow underneath. All of a car's materials share one uniform block, U.
import * as THREE from 'three';
import { patch, GLSL_NOISE, GLSL_SKY } from '../../render/shared.js';

/** What a vertex is made of (attribute aFx.y). */
export const KIND = { plain: 0, paint: 1, second: 2, lens: 3, tyre: 4, carbon: 5, mesh: 6 };
/** Light channels (attribute aFx.x). CarModel.set() turns brake, lights, boost... into brightness per channel. */
export const LAMP = { none: 0, head: 1, tail: 2, brake: 3, reverse: 4, hazard: 5, boost: 6, pod: 7, led: 8, under: 9, on: 10, egg: 11 };
export const DEBUG = { off: 0, clay: 1, zebra: 2, normals: 3, ao: 4, atlas: 5, dirt: 6 };

const blank = (() => {
  let t;
  return () => {
    if (!t) {
      t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
      t.needsUpdate = true;
    }
    return t;
  };
})();
export const carUniforms = () => ({
  uArt: { value: blank() },
  uMarks: { value: blank() },
  uTyre: { value: blank() },
  uMain: { value: new THREE.Color('#E0221B') },
  uSecond: { value: new THREE.Color('#17153B') },
  uFlake: { value: 0.25 },
  uDirt: { value: 0 },
  uDirtCol: { value: new THREE.Color('#B06A3E') },
  uGhost: { value: 0 },
  uGhostCol: { value: new THREE.Color('#8FE8FF') },
  uGold: { value: 0 },
  uLamp: { value: new Float32Array(12) },
  uEggPos: { value: new THREE.Vector3() },
  uUnder: { value: new THREE.Color(0, 0, 0) },
  uWell: { value: 1 },
  uEggGlow: { value: 0 },
  uCrack: { value: 0 },
  uBlur: { value: 0 },
  uDebug: { value: 0 },
  uAir: { value: 0 },
  uMelt: { value: 0 },
  uHalf: { value: new THREE.Vector4(0.95, 2.1, 0, 0.33) },
  uAxles: { value: new THREE.Vector4(0.78, -1.25, 0.8, 1.25) },
});

// The world as the paint sees it: the live cube map when there is one, otherwise sky, a rolling horizon and ground that slide past as you drive.
const ENV = /* glsl */ `
#ifndef USE_FOG
${GLSL_SKY}
#endif
uniform samplerCube uCarCube;uniform float uCarCubeOn;uniform vec3 uPlayer;uniform float uTime,uWet;
float cHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cHash(i),cHash(i+vec2(1,0)),f.x),mix(cHash(i+vec2(0,1)),cHash(i+vec2(1,1)),f.x),f.y);}
float carSpread=0.; // how far the reflection swings across one pixel: tight curves mirror a softer world instead of a jagged one
vec3 carEnv(vec3 R,float rough){
  if(uCarCubeOn>.5)return min(textureLod(uCarCube,R,max(rough*6.,log2(max(carSpread*float(textureSize(uCarCube,0).x)*.8,1.)))).rgb,vec3(12.));
  float b=.030+rough*.75+carSpread*.7;vec3 sky=skyGradient(normalize(vec3(R.x,max(R.y,.0),R.z)));
  float az=atan(R.z,R.x);vec2 s=uPlayer.xz*.009;float land=.02+.13*cNoise(vec2(az*2.6+s.x,s.y+3.))+.05*cNoise(vec2(az*11.+s.x*4.,s.y*3.));
  vec3 hills=mix(uSkyGround,uSkyMid,.35)*.17,gnd=uSkyGround*mix(.40,.16,smoothstep(0.,.7,-R.y));sky*=1.+.45*smoothstep(.5,.0,R.y);
  vec3 c=mix(hills,sky,smoothstep(land-b,land+b,R.y));return mix(gnd,c,smoothstep(-b-.012,b*.5,R.y));}
vec3 toWorld(vec3 v){return normalize((vec4(v,0.)*viewMatrix).xyz);}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
`;

const VERT_PARS = /* glsl */ `
attribute vec4 aMat,aFx;varying vec4 vMat,vFx;varying vec3 vObj;varying vec2 vArt;flat varying float vKind;uniform float uLamp[12];uniform vec3 uSunDir;
`;
const FRAG_PARS = /* glsl */ `
varying vec4 vMat,vFx;varying vec3 vObj;varying vec2 vArt;flat varying float vKind;
uniform sampler2D uArt,uMarks,uTyre;uniform vec3 uMain,uSecond,uDirtCol,uGhostCol,uEggPos;uniform float uFlake,uDirt,uGhost,uGold,uEggGlow,uBlur,uWell;uniform vec4 uHalf;uniform int uDebug;
float carDirt=0.,carGap=0.,carCoat=0.,carPx=.01,carGold=0.;vec3 carSun=vec3(0.),carHaze=vec3(0.);
vec3 bumpBy(vec3 N,float h){vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p),r1=cross(sy,N),r2=cross(N,sx);float det=dot(sx,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2),q=abs(det)*N-g;float l=length(q);return l>1e-12?q/l:N;}
`;
const DIRECT = /* glsl */ `
void RE_Direct_Car(const in IncidentLight l,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 cn,const in PhysicalMaterial m,inout ReflectedLight r){
  RE_Direct_Physical(l,p,n,v,cn,m,r);float nl=saturate(dot(n,l.direction)),nh=saturate(dot(n,normalize(l.direction+v)));carSun+=l.color*nl*ggx(nh,.07)*.024;carHaze+=l.color*nl*ggx(nh,.25)*.045;}
#undef RE_Direct
#define RE_Direct RE_Direct_Car
`;

// Look up the sun's shadow a few centimetres off the panel, or a car's own creases draw ragged shadows on it.
const LIFT = /* glsl */ `#include <shadowmap_vertex>
#ifdef USE_SHADOWMAP
 #if NUM_SUN_LIGHT_SHADOWS > 0
  vSunShadowWorldPosition.xyz+=normalize(shadowWorldNormal+1e-5)*.030+uSunDir*.020;
 #endif
#endif
`;

/** The one solid-car shader. */
export function bodyMaterial(U, { ghost = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, transparent: ghost, depthWrite: true });
  return patch(m, 'car-body-v6' + (ghost ? 'g' : ''), s => {
    Object.assign(s.uniforms, U);
    s.vertexShader =
      VERT_PARS +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `vec3 transformed=position;vArt=uv;vKind=aFx.y;vMat=aMat;int ch=int(aFx.x+.5);vFx=vec4(ch>0?uLamp[ch]:0.,aFx.y,aFx.z/255.,aFx.w/255.);
      #ifdef USE_INSTANCING
       vObj=(instanceMatrix*vec4(position,1.)).xyz;
      #else
       vObj=position;
      #endif`,
        )
        .replace('#include <shadowmap_vertex>', LIFT);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <lights_physical_pars_fragment>',
        '#include <lights_physical_pars_fragment>\nuniform float uMelt;\n' + ENV + FRAG_PARS + DIRECT,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        if(uMelt>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<uMelt)discard;   // a rival between the camera and your car thins out to a fine screen of dots
        vec3 base=vColor.rgb;float rough=vMat.x,metal=vMat.y,ao=vMat.w;carCoat=vMat.z;carPx=max(length(fwidth(vObj)),1e-5);
        vec3 artC=texture2D(uArt,vArt).rgb,mk=texture2D(uMarks,vArt).rgb;float gapH=0.;
        if(vKind>.5&&vKind<2.5){if(vKind<1.5){base=artC;float d=(1.-mk.r)*.022,w=.0042;carGap=clamp((w+carPx*.5-d)/carPx,0.,1.)*min(1.,2.4*w/carPx)*step(.03,mk.r);gapH=-smoothstep(.011,.002,d)*.0016*step(.03,mk.r);
            ao*=1.-.34*smoothstep(.05,1.,mk.r)-.75*mk.g*.8;float matt=mk.b;rough=mix(rough,.62,matt);carCoat*=1.-matt*.88;}
          else base=uSecond;}
        else if(vKind>4.5&&vKind<5.5){vec2 q=vArt*110.;vec2 c=floor(q);float t=mod(c.x+c.y,2.);float th=t>.5?fract(q.x):fract(q.y);float fade=smoothstep(.006,.0015,carPx);base*=mix(1.,mix(.55,1.7,t)*(.7+.6*th*(1.-th)*2.),fade);}
        else if(vKind>5.5&&vKind<6.5){vec2 q=vArt*62.;q.x+=.5*mod(floor(q.y*1.1547),2.);vec2 f=vec2(fract(q.x),fract(q.y*1.1547))-.5;float hole=smoothstep(.40,.30,max(abs(f.x)*1.15,abs(f.y)*.75+abs(f.x)*.45));hole=mix(.62,hole,smoothstep(.02,.006,carPx));base*=1.-hole*.93;rough=mix(rough,1.,hole);ao*=1.-hole*.7;carCoat*=1.-hole;}
        #ifdef USE_INSTANCING
         ao*=mix(1.,mix(.42,1.,smoothstep(.30,-.02,vObj.y-uHalf.w)),uWell);
         if(vKind>3.5&&vKind<4.5){float still=1.-uBlur;if(vArt.y>1.2){float x=vArt.y-2.,q=fract(vArt.x*42.+abs(x)*2.2+step(0.,x)*.5),e=max(fwidth(vArt.x*42.),.02);float slot=smoothstep(.0,e+.03,q)*smoothstep(.24,.24-e-.03,q)*smoothstep(.10,.16,abs(x));slot=mix(.2,slot,still*smoothstep(.012,.004,carPx));base*=1.-slot*.75;ao*=1.-slot*.6;}
          else if(vArt.y>0.){vec2 q=vec2(vArt.x,(vArt.y-.30)/.44);float t=texture2D(uTyre,q).r*step(0.,q.y)*step(q.y,1.);base=mix(base,vec3(.62,.60,.55),t*(.2+.7*still));rough=mix(rough,.7,t);base*=1.-.35*smoothstep(.03,.0,abs(vArt.y-.24))-.35*smoothstep(.03,.0,abs(vArt.y-.80));}}
        #endif
        if(uDirt>.001){float wgt=vFx.w,n=cNoise(vObj.zy*vec2(3.1,4.7)+vObj.x*2.)*.6+cNoise(vObj.zy*vec2(17.,9.)+vObj.x*7.)*.28+cNoise(vObj.zx*41.+vObj.y*23.)*.12;
          float k=uDirt*.86,streak=cNoise(vec2(vObj.y*13.+vObj.x*3.,vObj.z*2.2))-.5;carDirt=smoothstep(.98-k-.16,.98-k+.34,wgt*.90+(n-.5)*.62+streak*.16)*min(1.,uDirt*2.4);carDirt*=vKind>2.5&&vKind<3.5?.45:.60;carDirt*=vFx.x>.0?.7:1.;
          base=mix(base,uDirtCol*(.58+.62*n),carDirt*(.80+.2*n));rough=mix(rough,.96,carDirt);metal*=1.-carDirt;carCoat*=1.-carDirt*.97;}
        base*=1.-carGap*.93;rough=mix(rough,1.,carGap);carCoat*=1.-carGap;
        if(uGold>.001&&vKind>.5&&vKind<2.5){float g=smoothstep(0.,.35,uGold*1.7-(vObj.z*.18+.5)-.2*cNoise(vObj.zy*5.));vec3 gd=artC-uMain;g*=vKind<1.5?smoothstep(.34,.10,length(gd)):1.;base=mix(base,vec3(1.,.55,.11),g*.94);metal=mix(metal,.9,g);rough=mix(rough,.25,g);carGold=g*(1.-carDirt*.8)*(1.-carGap);}
        if(uDebug>0){base=vec3(.42);rough=.55;metal=0.;carCoat=uDebug==1?.35:0.;}
        diffuseColor.rgb=base;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        float relief=gapH*(1.-smoothstep(.0025,.005,carPx))+(vKind>2.5&&vKind<3.5?sin(length(vArt)*34.)*.0011*smoothstep(.004,.0012,carPx):0.);vec3 bumped=bumpBy(normal,relief);if(relief!=0.)normal=bumped;
        float flakeOn=(vKind>.5&&vKind<2.5)?uFlake*(1.-carDirt)*smoothstep(.0034,.0012,carPx)*smoothstep(.00012,.0006,carPx):0.;vec3 flk=vec3(0.);
        if(flakeOn>.01){vec3 c=floor(vObj*760.);flk=vec3(cHash(c.xy+c.z*7.),cHash(c.yz+c.x*3.),cHash(c.zx+c.y*5.))-.5;}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        if(vFx.x>0.&&vKind>.5&&vKind<1.5)totalEmissiveRadiance+=artC*artC*vFx.x*(1.-carDirt*.6);else if(vFx.x>0.){vec3 e=vColor.rgb/max(max(vColor.r,vColor.g),max(vColor.b,.001));float r=vKind>2.5&&vKind<3.5?dot(vArt,vArt):0.;totalEmissiveRadiance+=e*vFx.x*mix(1.35,.62,r)*(1.-carDirt*.75);if(vKind>2.5&&vKind<3.5)totalEmissiveRadiance+=vec3(1.,.72,.5)*vFx.x*(vColor.g>.3?.16:.05)*exp(-r*7.);}
        if(vFx.z>0.&&uEggGlow>0.){vec3 te=uEggPos-vObj;float d2=dot(te,te);totalEmissiveRadiance+=vec3(1.,.55,.13)*(base+.12)*uEggGlow*vFx.z*3.2/(1.+d2*7.)*ao;}`,
      )
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
        float under=1.-.88*carCoat*(1.-metalnessFactor);reflectedLight.indirectSpecular*=under;reflectedLight.directSpecular*=mix(1.,.3,carCoat*(1.-metalnessFactor));reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(1.,ao,.35);reflectedLight.directSpecular*=ao;`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec3 V=geometryViewDir;float NV=saturate(dot(normal,V));vec3 wR=toWorld(reflect(-V,normal));carSpread=length(fwidth(wR));
        if(carCoat>.004){float F=.04+.88*pow(1.-NV,4.8);float so=saturate(pow(NV+ao,1.6)-1.+ao);vec3 refl=carEnv(wR,.02+.25*(1.-carCoat));refl*=mix(1.,smoothstep(-.05,.55,vObj.y/max(-wR.y,.05)*.55),step(wR.y,0.)*.75);
          float lum=dot(refl,vec3(.3,.55,.15));refl=mix(refl,lum*pow(max(base,vec3(.004)),vec3(.6))*1.2,(1.-F)*.45*(1.-smoothstep(.35,.8,min(base.r,min(base.g,base.b)))));
          outgoingLight=outgoingLight*(1.-F*carCoat)*(1.-.14*carCoat)+(lum*pow(max(base,vec3(.003)),vec3(.72))*.30*(1.-F)+refl*F)*carCoat*so+(carSun+carHaze*(vKind>.5&&vKind<2.5?1.:.22))*carCoat*ao;}
        if(carGold>0.){float l=dot(outgoingLight,vec3(.34,.5,.16)),e=dot(carEnv(wR,.10),vec3(.34,.5,.16));l=l*.62+min(e,1.6)*mix(.34,.95,pow(1.-NV,2.))*ao;l*=.72+l*.55;outgoingLight=mix(outgoingLight,l*mix(vec3(1.62,.90,.20),vec3(1.32,1.10,.74),smoothstep(.5,2.,l))+vec3(.13,.052,.004)*(.45+1.4*pow(1.-NV,2.))*ao+carSun*.5,carGold*.9);} // whatever the sky, gold stays gold
        if(flakeOn>.01){float k=pow(saturate(dot(normalize(normal+flk*.55),normalize(V+normalize((viewMatrix*vec4(uSunDir,0.)).xyz)))),90.);outgoingLight+=(base+.25)*k*flakeOn*1.1*(.2+carSun*2.+reflectedLight.directDiffuse);}
        #ifdef CAR_GHOST
         float rimG=pow(1.-NV,1.7)*smoothstep(.08,.45,ao);float scan=.72+.28*sin((vObj.y*70.-uTime*5.)+sin(vObj.z*3.+uTime*2.)*1.5);vec3 gc=uGhostCol*(rimG*2.1+.10)*scan+uGhostCol*carGap*.5+totalEmissiveRadiance*.35;outgoingLight=mix(outgoingLight,gc,uGhost);diffuseColor.a=mix(1.,saturate(rimG*.95+.10+carGap*.3)*(.75+.25*scan),uGhost);
        #endif
        if(uDebug==2){float a=asin(clamp(wR.y,-1.,1.))*20.;outgoingLight=vec3(smoothstep(-.25,.25,sin(a)))*.8+.02;}else if(uDebug==3)outgoingLight=toWorld(normal)*.5+.5;else if(uDebug==4)outgoingLight=vec3(ao*ao);else if(uDebug==5){vec2 q=step(.5,fract(vArt*vec2(44.,52.)));outgoingLight=vec3(vArt,abs(q.x-q.y))*.8;}else if(uDebug==6)outgoingLight=vec3(vFx.w);
        #include <opaque_fragment>`,
      );
    if (ghost) s.fragmentShader = '#define CAR_GHOST\n' + s.fragmentShader;
  });
}

/** Tinted glass: mostly a mirror for the sky, dark enough to hide the cabin's simplicity, clear enough to see the egg. */
export function glassMaterial(U, { tint = '#0b0d12', opacity = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  m.userData.opacity = { value: opacity };
  return patch(m, 'car-glass-v3', s => {
    Object.assign(s.uniforms, U);
    s.uniforms.uClear = m.userData.opacity;
    s.vertexShader = 'varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vObj=position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <lights_physical_pars_fragment>',
        '#include <lights_physical_pars_fragment>\n' +
          ENV +
          'varying vec3 vObj;uniform float uClear,uDirt,uGhost,uEggGlow,uMelt;uniform vec3 uDirtCol,uGhostCol,uEggPos;vec3 carSun=vec3(0.),carHaze=vec3(0.);\n' +
          DIRECT,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec3 V=geometryViewDir;float NV=saturate(dot(normal,V));vec3 wR=toWorld(reflect(-V,normal));carSpread=length(fwidth(wR));float F=.055+.86*pow(1.-NV,4.2);vec3 refl=carEnv(wR,.01)*F+carSun*1.3+carHaze*.10;
        float a=mix(uClear,.97,F);float dn=0.;if(uDirt>.001){float n=cNoise(vObj.zx*9.+vObj.y*5.)*.65+cNoise(vObj.zx*31.)*.35;dn=smoothstep(.95-uDirt*.8,1.35-uDirt*.8,n+.25-vObj.y*.12)*.72;}
        vec3 dust=uDirtCol*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*9.;vec3 col=refl*(1.-dn)+diffuseColor.rgb*a*.35+dust*dn*.6+vec3(1.,.55,.13)*uEggGlow*.05;a=mix(a,1.,dn*.7);
        gl_FragColor=vec4(mix(col,uGhostCol*pow(1.-NV,2.)*.8,uGhost),mix(a,pow(1.-NV,2.)*.5,uGhost))*(1.-uMelt);`,
      )
      .replace(
        '#include <fog_fragment>',
        '#ifdef USE_FOG\n{vec3 fr=(vec4(vFogView,0.)*viewMatrix).xyz;float ff=fogAmount(fr);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColorFor(fr)*gl_FragColor.a,ff);}\n#endif',
      );
  });
}

/** The golden egg: warm metal that lights up from inside, with cracks that open as it gets ready to hatch. */
export function eggMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: '#F0A81C', roughness: 0.24, metalness: 0.85 });
  return patch(m, 'car-egg-v2', s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vEgg;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vEgg=position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <lights_physical_pars_fragment>',
        '#include <lights_physical_pars_fragment>\n' +
          ENV +
          'varying vec3 vEgg;uniform float uEggGlow,uCrack,uGhost;uniform vec3 uGhostCol;\nfloat vein(vec3 p,vec3 n,float k){float w=cNoise(p.xy*k+p.z*k)*.5+cNoise(p.yz*k*2.3)*.25-.37;return abs(dot(p,n)+w*.42);}\n',
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec3 p=normalize(vEgg*vec3(1.,.78,1.));float NV=saturate(dot(normal,geometryViewDir));vec3 wR=toWorld(reflect(-geometryViewDir,normal));carSpread=length(fwidth(wR));vec3 gold=vec3(1.,.60,.14);
        outgoingLight+=carEnv(wR,.12)*gold*(.55+.45*pow(1.-NV,3.))+vec3(1.,.50,.07)*(.10+.16*pow(NV,2.))+vec3(1.,.7,.25)*.5*pow(saturate(dot(normal,normalize(geometryViewDir+(viewMatrix*vec4(.25,1.,.1,0.)).xyz))),60.);float pulse=.86+.14*sin(uTime*(2.+3.*uEggGlow));
        float c=min(min(vein(p,normalize(vec3(.8,.5,.2)),5.),vein(p,normalize(vec3(-.4,.6,.7)),6.)),min(vein(p,normalize(vec3(.1,-.3,1.)),4.5),vein(p,normalize(vec3(-.9,.25,-.3)),5.5)));float open=uCrack*1.35-(1.-p.y)*.42;float line=uCrack>.001?smoothstep(.05*sat01(open)+.004,.0,c)*smoothstep(0.,.12,open):0.;float halo=uCrack>.001?exp(-c*13.)*sat01(open)*.8:0.;
        outgoingLight+=mix(vec3(1.,.44,.06),vec3(1.,.36,.03),NV)*uEggGlow*pulse*(.35+1.25*pow(NV,1.4))+vec3(1.,.74,.32)*(line*9.+halo*1.6)*(.45+.55*uEggGlow+uCrack*.4)*pulse;
        outgoingLight=mix(outgoingLight,uGhostCol*(.2+pow(1.-NV,2.)),uGhost);
        #include <opaque_fragment>`,
      )
      .replace('void main() {', 'float sat01(float x){return clamp(x,0.,1.);}\nvoid main() {');
  });
}

/** A spinning wheel's rim smeared into rings, with the two still streaks of light that round-brushed metal shows. uv: x radius 0..1, y unused. */
export function blurMaterial(U) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U },
    vertexShader: `attribute vec3 color;varying vec3 vN,vV,vP,vC;varying float vR;\n#include <fog_pars_vertex>\nvoid main(){vR=uv.x;vC=color;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=mat3(modelMatrix)*mat3(instanceMatrix)*vec3(0.,position.yz);vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vec4 mvPosition=viewMatrix*w;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `uniform float uBlur,uGhost,uMelt;varying vec3 vN,vV,vP,vC;varying float vR;\n#include <fog_pars_fragment>\nvoid main(){vec3 N=normalize(vN),V=normalize(vV),T=normalize(cross(N,vP));float th=dot(T,normalize(uSunDir+V)),ts=dot(T,normalize(vec3(0.,1.,0.)+V));float streak=pow(max(0.,1.-th*th),70.),sky=pow(max(0.,1.-ts*ts),16.);
 vec3 amb=mix(uSkyGround,uSkyMid,N.y*.5+.5);vec3 c=vC*(amb*(.42+.7*sky)+uSunCol*(streak*1.6+max(0.,dot(N,uSunDir))*.45));gl_FragColor=vec4(c,uBlur*.86*(1.-uGhost)*(1.-uMelt)*smoothstep(1.,.965,vR));\n#include <fog_fragment>\n}`,
  });
}

/** Soft shadow under the car: a rounded box with darker feet where the tyres touch. Keeps a car on the ground even where the sun's shadow does not. uUnder adds a glow for cars with lights underneath. */
export function shadowMaterial(U) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U },
    vertexShader:
      'varying vec2 vQ;\n#include <fog_pars_vertex>\nuniform vec4 uHalf;void main(){vQ=vec2(0.,uHalf.z)+position.xz*(uHalf.xy+.7);vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `varying vec2 vQ;uniform vec4 uHalf,uAxles;uniform vec3 uUnder;uniform float uAir,uGhost;\n#include <fog_pars_fragment>\nvoid main(){vec2 q=vec2(vQ.x,vQ.y-uHalf.z);float soft=.34+uAir*.5;vec2 d=abs(q)-uHalf.xy+vec2(.30,.34);float b=length(max(d,0.))+min(max(d.x,d.y),0.);float a=smoothstep(soft+.12,-soft*.55,b)*.86;
      float f=0.;f+=exp(-dot(vec2((abs(vQ.x)-uAxles.x)*5.5,(vQ.y-uAxles.y)*4.),vec2((abs(vQ.x)-uAxles.x)*5.5,(vQ.y-uAxles.y)*4.)));f+=exp(-dot(vec2((abs(vQ.x)-uAxles.z)*5.,(vQ.y-uAxles.w)*4.),vec2((abs(vQ.x)-uAxles.z)*5.,(vQ.y-uAxles.w)*4.)));
      a=1.-(1.-a)*(1.-min(1.,f)*.8);a*=(1.-uGhost)/(1.+uAir*2.2);float g=b>0.?exp(-b*b*7.):1.-.45*smoothstep(0.,-.45,b);vec2 e=(uHalf.xy+.7-abs(q))/.4;e=clamp(e,0.,1.);g*=e.x*e.y;
      gl_FragColor=vec4(uSkyGround*.02*a+uUnder*g*(1.-.75*min(1.,f)),a*(1.-.35*min(1.,dot(uUnder,vec3(.5)))));\n#ifdef USE_FOG\n{vec3 fr=(vec4(vFogView,0.)*viewMatrix).xyz;float ff=fogAmount(fr);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColorFor(fr)*gl_FragColor.a,ff);}\n#endif\n}`,
  });
}
