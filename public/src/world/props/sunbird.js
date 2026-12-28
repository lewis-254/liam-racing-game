// The Sunbird. A bird of fire twelve metres across: every flight feather and covert is a real feather placed by wing anatomy, folding, spreading and bending
// as the joints move; light starts at the heart and runs out through each shaft to the tips.
//   const bird = new Sunbird(); scene.add(bird.group); bird.pose('fly'); bird.setGlow(1); bird.flyTo([p0, p1, ...], { speed: 18 }); bird.update(dt, t, camera);
import * as THREE from 'three';
import { G, GLSL_NOISE, GLSL_SKY } from '../../render/shared.js';
import { quality } from '../../core/quality.js';
import { rng, clamp, sat, lerp, smooth, damp, DEG, TAU } from '../../core/math.js';
import { Rig, Pose, qmul, qrot, qeuler } from './fauna_rig.js';
import { Sculpt } from './fauna_sculpt.js';

// ---------------------------------------------------------------- skeleton (metres; nose toward -Z; drawn gliding with the wings spread)
const ARM = [1.05, 1.55, 1.15],
  OPEN = [-18, 26, -14],
  SHUT = [-78, 72, -84],
  SHOULDER = [0.3, 0.27, -0.58],
  HIP = [0.15, -0.24, 0.16],
  TIBIA = 0.583,
  TARSUS = 0.569;
const joint = (() => {
  const p = [SHOULDER];
  for (let i = 0; i < 3; i++) p.push([p[i][0] + Math.cos(OPEN[i] * DEG) * ARM[i], p[i][1], p[i][2] - Math.sin(OPEN[i] * DEG) * ARM[i]]);
  return p;
})();
const BONES = [
  ['body', null, 0, 0, 0],
  ['chest', 'body', 0, 0.02, -0.45],
  ['n1', 'chest', 0, 0.12, -0.92],
  ['n2', 'n1', 0, 0.22, -1.24],
  ['n3', 'n2', 0, 0.33, -1.54],
  ['head', 'n3', 0, 0.43, -1.84],
  ['jaw', 'head', 0, 0.37, -2.2],
  ['tail', 'body', 0, 0.1, 1.0],
];
for (const [S, s] of [
  ['R', 1],
  ['L', -1],
])
  for (let i = 0; i < 3; i++) BONES.push(['a' + S + i, i ? 'a' + S + (i - 1) : 'chest', joint[i][0] * s, joint[i][1], joint[i][2]]);
for (const [S, s] of [
  ['R', 1],
  ['L', -1],
])
  BONES.push(
    ['l' + S + 0, 'body', HIP[0] * s, HIP[1], HIP[2]],
    ['l' + S + 1, 'l' + S + 0, HIP[0] * s, HIP[1] - 0.5, HIP[2] + 0.3],
    ['l' + S + 2, 'l' + S + 1, HIP[0] * s, HIP[1] - 1.04, HIP[2] + 0.12],
  );
const NB = BONES.length;

// ---------------------------------------------------------------- colour: fire (heat 0 wine .. 1 white gold) and jewel (structural colour that shifts with the angle)
const GLSL_FIRE =
  GLSL_NOISE +
  /* glsl */ `
uniform float uGlow,uBeat,uFlare,uNight;
vec3 fire(float h){h=clamp(h,0.,1.);vec3 a=vec3(.034,.002,.030),b=vec3(.40,.006,.036),c=vec3(1.,.080,.008),d=vec3(1.,.40,.026),e=vec3(1.,.82,.40);
 return h<.28?mix(a,b,h/.28):h<.52?mix(b,c,(h-.28)/.24):h<.78?mix(c,d,(h-.52)/.26):mix(d,e,(h-.78)/.22);}
vec3 jewel(float x){vec3 a=vec3(.10,.62,.05),b=vec3(.0,.50,.26),c=vec3(.0,.26,.62),d=vec3(.22,.05,.72),e=vec3(.72,.03,.42);x=clamp(x,0.,1.)*4.;return x<1.?mix(a,b,x):x<2.?mix(b,c,x-1.):x<3.?mix(c,d,x-2.):mix(d,e,x-3.);}
// light leaves the heart, runs outward at a few metres a second and dies away behind its front
float runner(float d,float speed,float gap,float jit){float x=fract((uBeat*speed-d)/gap+jit);return exp(-x*5.5)*smoothstep(0.,.035,x);}
vec3 dayLight(vec3 N,vec3 V,float wrap){float nl=dot(N,uSunDir);vec3 up=mix(uSkyHorizon,uSkyZenith,.45);return mix(uSkyGround*.6,up,N.y*.5+.5)*.62+uSunCol*max(0.,(nl+wrap)/(1.+wrap))*1.05;}
float dusk(){return 1.+.75*uNight;}
`;
const FRAG_HEAD = '#include <common>\n#include <fog_pars_fragment>\n#ifndef USE_FOG\n' + GLSL_SKY + '\n#endif\n' + GLSL_FIRE;
const uniforms = (o = {}) => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...G, ...o });

// feather space: shaft along +Z (0..1 of its length), top side +Y, +X is the leading vane
const FEATHER_VERT = /* glsl */ `
attribute vec4 iP,iQ,iA,iB,iL;uniform float uAir;
varying vec2 vU;varying vec3 vN,vS,vW;varying vec4 vL,vB;varying vec2 vDim;
#include <common>
#include <fog_pars_vertex>
uniform float uTime;
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){float u=position.x,s=position.y,len=iA.x,hw=iA.y;
 float wide=step(1.5,iA.z),pt=iA.z-2.*wide,t=max(0.,(s-.42)/.58),tip=pow(max(0.,1.-pow(t,mix(2.6,1.35,pt))),mix(.5,1.05,pt)),w=hw*tip*mix(mix(.12,.92,wide),1.,smoothstep(.02,.26,s));
 float x=u*w*(u>0.?1.+iA.w:1.-iA.w),b=iP.w+sin(uTime*(9.+iB.y*5.)+iB.y*40.+s*4.)*.035*uAir*s;
 vec3 p=vec3(x+iB.w*len*s*s,b*len*s*s*.5-iB.z*x*x/hw,len*s*(1.-b*b*s*s*.16));
 vec3 n=normalize(vec3(2.*iB.z*x/hw,1.,-b*s)),d=normalize(vec3(2.*iB.w*s,b*s,1.));
 p=qrot(iQ,p)+iP.xyz;vN=normalize(mat3(modelMatrix)*qrot(iQ,n));vS=normalize(mat3(modelMatrix)*qrot(iQ,d));vec4 wp=modelMatrix*vec4(p,1.);vW=wp.xyz;vU=vec2(u,s);vL=iL;vB=iB;vDim=vec2(len,w);
 vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const FEATHER_FRAG =
  FRAG_HEAD +
  /* glsl */ `
varying vec2 vU;varying vec3 vN,vS,vW;varying vec4 vL,vB;varying vec2 vDim;
void main(){float u=vU.x,s=vU.y,au=abs(u),len=vDim.x,across=au*vDim.y;vec3 V=normalize(cameraPosition-vW),N=normalize(vN),S=normalize(vS);float face=dot(N,V)<0.?-1.:1.;N*=face;float nv=clamp(dot(N,V),0.,1.);
 // barbs run out and forward from the shaft; clumps part a little at the edge
 float q=s*len-across*.95,fq=fwidth(q),clump=vnoise(vec2(q*26.+vB.y*50.,u>0.?3.:9.)),fine=.5+.5*sin(q*420.),kf=smoothstep(.0075,.0025,fq);
 float px=vDim.y/max(1e-5,fwidth(across)),kd=smoothstep(1.2,5.,px);float barb=mix(1.,mix(.86,1.1,clump),kd)*mix(1.,mix(.78,1.12,fine),kf);
 
 float shaft=smoothstep(1.4,.4,across/(.0035+.010*(1.-s)*clamp(len,.2,1.4)+fwidth(across)*.7))*(1.-.4*smoothstep(.8,1.,s));shaft=mix(.10,shaft,kd)*mix(.12,1.,smoothstep(.34,1.1,len));
 // light: distance from the heart, delayed out along the barbs, so every front is a chevron
 float d=vB.x+s*len+across*1.5,r1=runner(d,5.2,5.4,0.),r2=runner(d,3.1,2.9,vB.y*.12);float pulse=r1+.35*r2;
 float heat=mix(vL.x,vL.y,smoothstep(.02,1.,s+au*.10*s));float edge=mix(.14,smoothstep(.80,1.,au)*smoothstep(.12,.4,s)+smoothstep(.955,1.,s)*.6,kd);
 vec3 day=dayLight(N,V,.35);float back=max(0.,-dot(N,uSunDir)),through=back*pow(max(0.,dot(-V,uSunDir)*.5+.5),2.);
 vec3 base=fire(heat)*barb;float under=mix(.42,1.,smoothstep(.0,.55,s));float lap=mix(.84,mix(.60,1.,smoothstep(-1.,.2,u)),kd);
 vec3 c=base*day*.50*under*lap+fire(heat+.10)*uSunCol*through*.55;
 // structural colour: hue slides toward violet as the feather turns away, with a hard metallic glint down each barb
 if(vL.z>.01){vec3 H=normalize(uSunDir+V);float g=pow(max(0.,1.-abs(dot(H,S))),2.)*max(0.,dot(N,H)*.6+.4);float hue=vL.w+(1.-nv)*.30+(s-.5)*.10;vec3 j=jewel(hue);float lit=mix(.30,1.,smoothstep(.1,.95,s));
  vec3 k=j*(day*.62+uSunCol*pow(g,6.)*1.8)*barb*lit+j*uGlow*(.20+.28*pow(1.-nv,2.)+.5*pulse)*lit+fire(.86)*edge*.22*uGlow;c=mix(c,k,vL.z);}
 vec3 glow=fire(heat+.03)*(.16+.55*heat*heat)*barb*under*lap;glow+=fire(min(heat+.10,.78)+.20*smoothstep(.72,1.,r1))*pulse*(.45+.9*(1.-au))*.85*dusk();glow+=fire(.76+.2*pulse)*shaft*(.38+1.9*pulse)*(1.-.5*s);
 glow+=fire(heat*.5+.44)*edge*(.30+.9*pulse+.5*pow(1.-nv,2.));glow+=fire(1.)*uFlare*1.6;
 c+=glow*uGlow*dusk()*(1.-vL.z*.82);c=mix(c,vec3(.018,.010,.012)*(1.+day),(1.-uGlow)*.82*(1.-.35*shaft));gl_FragColor=vec4(c,1.);
 #include <fog_fragment>
}`;

const BODY_VERT = /* glsl */ `
attribute vec4 aBone,aWgt;attribute vec3 aPat,color;uniform vec4 uBQ[${NB}],uBP[${NB}];uniform vec3 uRest[${NB}];
varying vec3 vN,vW,vC,vP;varying float vG;
#include <common>
#include <fog_pars_vertex>
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 P=vec3(0.),N=vec3(0.);float w0=1.-aWgt.x-aWgt.y;for(int k=0;k<3;k++){float w=k==0?w0:k==1?aWgt.x:aWgt.y;if(w<.004)continue;int b=int((k==0?aBone.x:k==1?aBone.y:aBone.z)+.5);P+=w*(qrot(uBQ[b],position-uRest[b])+uBP[b].xyz);N+=w*qrot(uBQ[b],normal);}
 vN=normalize(mat3(modelMatrix)*N);vec4 wp=modelMatrix*vec4(P,1.);wp.xyz+=vN*aWgt.w*.0007*distance(cameraPosition,wp.xyz);vW=wp.xyz;vC=color;vP=aPat;vG=aWgt.z;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
// color = heat, jewel share, jewel hue. aPat = metres along, metres around, distance from the heart. gloss: 0 plumage, .25 leg, .5 bill, 1 eye
const BODY_FRAG =
  FRAG_HEAD +
  /* glsl */ `
varying vec3 vN,vW,vC,vP;varying float vG;
void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);float nv=clamp(dot(N,V),0.,1.),rim=pow(1.-nv,3.);vec3 day=dayLight(N,V,.3),H=normalize(uSunDir+V),c;
 if(vG>.75){float sp=pow(max(dot(N,H),0.),90.);c=mix(vec3(.006,.003,.003),vec3(.10,.022,.004),smoothstep(.6,.2,nv))*(day+.3)+sp*uSunCol*2.+vec3(1.,.9,.7)*smoothstep(.982,.994,dot(N,normalize(V+vec3(0.,.55,0.))))*1.1;}
 else if(vG>.4){float sp=pow(max(dot(N,H),0.),40.);c=mix(vec3(.016,.010,.026),vec3(.075,.030,.026),smoothstep(-.1,.9,N.y))*(day*.8+.12)+sp*uSunCol*.7;c+=fire(.72)*(rim*.8+runner(vP.z,5.2,5.4,0.)*.5+.05)*uGlow;}
 else if(vG>.1){float ring=.5+.5*sin(vP.x*90.);c=mix(vec3(.12,.05,.02),vec3(.30,.15,.04),ring)*(day*.8+.1)+fire(.7)*rim*.7*uGlow;}
 else{ // small scale-like feathers in staggered rows
  vec2 g=vP.xy/vec2(.052,.062);float row=floor(g.x);g.y+=mod(row,2.)*.5;vec2 f=vec2(fract(g.x),fract(g.y)-.5);float e=f.x-(1.-f.y*f.y*2.6)*.86;float fw=fwidth(g.x)+fwidth(g.y);float k=smoothstep(.75,.2,fw);float lay=e>0.?.0:smoothstep(-.9,-.05,e);float lace=smoothstep(-.20,-.03,e)*step(e,0.);lay=mix(.62,lay,k);lace*=k;
  float pulse=runner(vP.z,5.2,5.4,0.),hh=hash21(vec2(row,floor(g.y)))*k;c=fire(vC.x)*day*.5*mix(.5,1.05,lay);c+=fire(vC.x+.03)*(.16+.45*vC.x*vC.x+pulse*.7)*mix(.45,1.1,lay)*uGlow*dusk();c+=fire(vC.x+.3)*(lace*.35+rim*.9)*uGlow*dusk();
  if(vC.y>.01){float g2=pow(max(dot(N,H),0.),14.),hue=vC.z+(1.-nv)*.30+(hh-.5)*.10;vec3 j=jewel(hue);vec3 q=j*(day*.6+uSunCol*g2*1.6)*mix(.35,1.1,lay)+j*uGlow*(.16+.7*rim+.45*pulse)*mix(.5,1.2,lay)+fire(.8)*lace*.12*uGlow;c=mix(c,q,vC.y);}
  c+=fire(1.)*uFlare*1.4;c=mix(c,vec3(.018,.010,.012)*(1.+day),(1.-uGlow)*.82);}
 gl_FragColor=vec4(c,1.);
 #include <fog_fragment>
}`;

const NODES = 26,
  SEG = 0.42;
const RIBBON_VERT = /* glsl */ `
uniform vec3 uNode[${NODES * 2}],uSide[${NODES * 2}];uniform float uTime,uSize;varying vec2 vU;varying vec3 vN,vW;varying float vAlong,vWide;
#include <common>
#include <fog_pars_vertex>
void main(){float k=position.x*float(${NODES - 1}),o=position.z*float(${NODES});float i=min(floor(k),float(${NODES - 2})),f=k-i;int a=int(o+i+.5);int z=int(o+.5),y=z+${NODES - 1};
 vec3 p0=uNode[max(a-1,z)],p1=uNode[a],p2=uNode[a+1],p3=uNode[min(a+2,y)];float g=f*f,h=g*f;vec3 p=.5*((2.*p1)+(p2-p0)*f+(2.*p0-5.*p1+4.*p2-p3)*g+(3.*p1-p0-3.*p2+p3)*h);vec3 T=normalize((p2-p0)*(1.-f)+(p3-p1)*f);
 vec3 S=normalize(mix(uSide[a],uSide[a+1],f));float s=position.x,tw=.55*sin(s*9.-uTime*1.7+position.z*2.)*s;vec3 B=normalize(cross(T,S));S=S*cos(tw)+B*sin(tw);vec3 N=cross(S,T);
 float w=mix(.10,.052,smoothstep(.0,.25,s))+.205*smoothstep(.70,.90,s);w*=pow(max(0.,1.-pow(max(0.,(s-.88)/.12),1.7)),.8);w*=uSize;w=max(w,.0011*distance(cameraPosition,p));
 p+=S*position.y*w-N*abs(position.y)*w*.22;vU=vec2(position.y,s);vN=N;vW=p;vAlong=s*float(${NODES - 1})*${SEG.toFixed(2)};vWide=w;vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const RIBBON_FRAG =
  FRAG_HEAD +
  /* glsl */ `
varying vec2 vU;varying vec3 vN,vW;varying float vAlong,vWide;
void main(){float u=vU.x,au=abs(u),s=vU.y;vec3 V=normalize(cameraPosition-vW),N=normalize(vN);N*=dot(N,V)<0.?-1.:1.;float nv=clamp(dot(N,V),0.,1.);float q=vAlong-au*vWide*1.1,clump=vnoise(vec2(q*22.,u>0.?2.:7.));
 float eye=smoothstep(.76,.93,s);
 float d=2.2+vAlong+au*vWide,pulse=runner(d,5.2,5.4,0.)+.35*runner(d,3.1,2.9,.1);float heat=mix(.66,.30,smoothstep(0.,.72,s));heat=mix(heat,.74-.5*au,eye);vec3 day=dayLight(N,V,.4);
 float shaft=smoothstep(1.3,.4,au*vWide/(.006+fwidth(au*vWide)*.8));vec3 c=fire(heat)*day*.45*mix(.8,1.1,clump);vec3 g=fire(heat+.08)*(.34+.4*heat)+fire(heat+.34)*pulse*1.5+fire(.85+.15*pulse)*shaft*(.6+1.8*pulse)+fire(.6)*smoothstep(.7,1.,au)*.5;
 vec3 j=jewel(.30+au*.35+(1.-nv)*.3);float iris=eye*smoothstep(.62,.40,au)*smoothstep(.12,.22,au)*smoothstep(.83,.88,s)*smoothstep(.985,.955,s);c=mix(c,j*(day*.6+.35*uGlow+uGlow*pulse),iris*.9);
 c+=(g+fire(1.)*uFlare)*uGlow*dusk()*(1.-iris*.8);c=mix(c,vec3(.018,.010,.012)*(1.+day),(1.-uGlow)*.82);gl_FragColor=vec4(c,1.);
 #include <fog_fragment>
}`;

// soft light round the heart, and sparks shaken loose from the wing tips and the tail
const AURA_VERT =
  '#include <common>\n#include <fog_pars_vertex>\nuniform vec3 uAt;uniform float uR;varying vec2 vU;void main(){vU=position.xy;vec4 mvPosition=viewMatrix*vec4(uAt,1.);mvPosition.xy+=position.xy*uR;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}';
const AURA_FRAG =
  FRAG_HEAD +
  'varying vec2 vU;void main(){float r=length(vU),a=pow(max(0.,1.-r),2.6);gl_FragColor=vec4(fire(.50+.30*a)*a*(.035+.075*uNight+1.1*uFlare)*uGlow,1.);\n#include <fog_fragment>\n}';
const SPARKS = 420,
  SPARK_VERT = /* glsl */ `
attribute vec4 aFrom,aGo;uniform float uClock,uPx,uSize;varying float vH,vA;
#include <common>
#include <fog_pars_vertex>
void main(){float age=uClock-aFrom.w,life=1.1+1.5*fract(aGo.w*7.3),k=age/life;vec3 p=aFrom.xyz+aGo.xyz*(1.-exp(-age*1.7))/1.7;p+=vec3(sin(age*3.+aGo.w*40.),.55*age+.4*sin(age*2.1+aGo.w*70.),cos(age*2.6+aGo.w*90.))*.22*age*uSize;
 vH=.92-.5*k;vA=(k<0.||k>1.)?0.:smoothstep(0.,.08,k)*(1.-k)*(.6+.4*sin(uClock*(14.+aGo.w*9.)+aGo.w*50.));vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;gl_PointSize=vA>0.?max(1.5,uPx*uSize*(.022+.055*fract(aGo.w*13.7)*fract(aGo.w*13.7))*(1.-.5*k)/max(.5,-mvPosition.z)):0.;if(vA<=0.)gl_Position=vec4(2.,2.,2.,1.);
 #include <fog_vertex>
}`,
  SPARK_FRAG =
    FRAG_HEAD +
    'varying float vH,vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),1.6)*vA;gl_FragColor=vec4(fire(vH)*a*4.4*uGlow*(.7+.6*uNight),1.);\n#include <fog_fragment>\n}';

// ---------------------------------------------------------------- plumage plan
/** Coat by region: heat, jewel share, jewel hue. f forward, up = how far the skin faces up (-1..1). */
function coat(f, up, y) {
  const head = smooth(1.62, 1.8, f),
    neck = smooth(0.86, 1.05, f),
    front = smooth(0.15, -0.45, up);
  let heat = lerp(0.56, 0.7, smooth(0.2, -0.7, up)),
    j = 0,
    hue = 0;
  const mantle = smooth(0.1, 0.55, up) * smooth(-0.75, -0.1, f);
  j = Math.max(j, mantle * 0.95);
  hue = lerp(0.16, 0.06, smooth(0, 0.9, f));
  heat = lerp(heat, 0.5, mantle);
  if (neck > 0) {
    const bib = front,
      nh = lerp(0.1, 0.7, bib);
    j = lerp(j, 1, neck);
    hue = lerp(hue, nh, neck);
  }
  if (head > 0) {
    hue = lerp(hue, lerp(0.02, 0.82, smooth(0.1, -0.35, up)), head);
    j = lerp(j, 1, head);
  }
  const band = smooth(0.5, 0.66, f) * smooth(1.0, 0.86, f) * smooth(0.35, -0.1, up);
  j *= 1 - band;
  heat = lerp(heat, 0.36, band);
  return [heat, j, hue];
}
const PRIM_PSI = [14, 20, 26.5, 33.5, 41, 49, 57, 65, 73, 80.5],
  PRIM_LEN = [1.55, 1.7, 1.88, 2.08, 2.3, 2.5, 2.66, 2.68, 2.5, 2.08];
/** angle a feather makes with the body line, for a place a on the arm (0 shoulder, 1 elbow, 2 wrist, 3 finger tip) */
const fan = a =>
  a < 2
    ? lerp(-13, 12, sat(a / 2)) + (a < 0.5 ? -4 * (1 - a * 2) : 0)
    : lerp(PRIM_PSI[Math.min(8, Math.floor((a - 2) * 10))], PRIM_PSI[Math.min(9, Math.floor((a - 2) * 10) + 1)], ((a - 2) * 10) % 1);
/** One wing: list of feathers. a, v: place on the arm (v 0 = on the bone, 1 = leading edge), h: height above it, psi/shut: angle open and folded, len, hw, tip, asym, camber, curve, heat0, heat1, jewel, hue, droop, roll, bend, load, slot */
function wingPlan() {
  const L = [],
    put = o =>
      L.push({
        v: 0,
        h: 0,
        tip: 0.4,
        asym: -0.15,
        camber: 0.16,
        curve: -0.03,
        jewel: 0,
        hue: 0,
        droop: 2,
        roll: 0,
        bend: 0.05,
        load: 0.1,
        slot: 0,
        ...o,
      });
  const row = (n, a0, a1, fn) => {
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) : 0;
      fn(lerp(a0, a1, k), k, i);
    }
  };
  // flight feathers
  for (let i = 0; i < 10; i++) {
    const k = i / 9;
    put({
      rank: 0,
      a: 2.05 + i * 0.099,
      h: -0.012 + i * 0.006,
      psi: PRIM_PSI[i],
      shut: lerp(1, 5, k),
      len: PRIM_LEN[i],
      hw: lerp(0.142, 0.122, k),
      tip: lerp(0.22, 0.55, k),
      asym: lerp(-0.3, -0.5, k),
      camber: 0.2,
      curve: lerp(-0.03, -0.13, k),
      heat0: 0.8,
      heat1: lerp(0.2, 0.04, k),
      droop: lerp(1.5, -1, k),
      bend: lerp(0.06, 0.16, k),
      load: lerp(0.22, 0.5, k * k),
      slot: lerp(0.2, 1, k),
    });
  }
  row(12, 1.04, 1.95, (a, k, i) =>
    put({
      rank: 0,
      a,
      h: -0.02 - i * 0.001,
      psi: fan(a),
      shut: lerp(-5, 3, k),
      len: lerp(1.26, 1.46, k),
      hw: 0.122,
      tip: lerp(0.12, 0.22, k),
      asym: -0.22,
      camber: 0.24,
      curve: -0.02,
      heat0: 0.78,
      heat1: lerp(0.32, 0.2, k),
      bend: 0.1,
      load: 0.16,
    }),
  );
  row(6, 0.02, 0.92, (a, k) =>
    put({
      rank: 0,
      a,
      h: -0.01,
      psi: fan(a),
      shut: -7,
      len: lerp(0.98, 1.24, k),
      hw: 0.13,
      tip: 0.15,
      asym: -0.1,
      camber: 0.3,
      heat0: 0.74,
      heat1: 0.32,
      bend: 0.08,
      load: 0.1,
    }),
  );
  // rows of coverts above, each lying on the one behind it. tip + 2 = broad from the root, so rows close like tiles
  const tile = o => put({ ...o, tip: 2 + (o.tip ?? 0.16) });
  row(10, 2.02, 2.96, (a, k) =>
    tile({
      rank: 1,
      a,
      v: 0.12,
      h: 0.03,
      psi: fan(a) * 0.97,
      shut: 3,
      len: lerp(0.8, 0.72, k) * lerp(1, 1.18, Math.sin(k * 3)),
      hw: 0.092,
      tip: 0.3,
      asym: -0.3,
      heat0: 0.56,
      heat1: 0.66,
      bend: 0.06,
      load: 0.12,
    }),
  );
  row(18, 0.05, 1.97, (a, k) =>
    tile({
      rank: 1,
      a,
      v: 0.12,
      h: 0.046,
      psi: fan(a) + 1,
      shut: -2,
      len: lerp(0.62, 0.72, k),
      hw: 0.096,
      camber: 0.26,
      heat0: 0.54,
      heat1: 0.7,
      droop: 4,
      bend: 0.04,
    }),
  );
  row(24, 0.04, 2.72, (a, k) =>
    tile({
      rank: 1,
      a,
      v: 0.38,
      h: 0.076,
      psi: fan(a) + 2,
      shut: -2,
      len: lerp(0.49, 0.42, k),
      hw: 0.08,
      camber: 0.28,
      heat0: 0.34,
      heat1: 0.5,
      droop: 6,
      bend: 0.03,
    }),
  );
  row(24, 0.02, 2.6, (a, k) =>
    tile({
      rank: 2,
      a,
      v: 0.58,
      h: 0.094,
      psi: fan(a) + 3,
      shut: -2,
      len: lerp(0.4, 0.33, k),
      hw: 0.068,
      camber: 0.3,
      heat0: 0.5,
      heat1: 0.5,
      jewel: 0.96,
      hue: 0.4,
      droop: 8,
      bend: 0.02,
    }),
  );
  row(24, 0.05, 2.5, (a, k) =>
    tile({
      rank: 2,
      a,
      v: 0.76,
      h: 0.1,
      psi: fan(a) + 3,
      shut: -2,
      len: lerp(0.34, 0.28, k),
      hw: 0.06,
      camber: 0.3,
      heat0: 0.5,
      heat1: 0.5,
      jewel: 0.97,
      hue: 0.22,
      droop: 7,
      bend: 0.02,
    }),
  );
  row(26, 0.02, 2.45, (a, k) =>
    tile({
      rank: 2,
      a,
      v: 0.93,
      h: 0.084,
      psi: fan(a) + 3,
      shut: -2,
      len: lerp(0.28, 0.23, k),
      hw: 0.054,
      camber: 0.3,
      heat0: 0.5,
      heat1: 0.5,
      jewel: 1,
      hue: 0.09,
      droop: 0,
      bend: 0.02,
    }),
  );
  row(30, 0.0, 2.5, (a, k) =>
    tile({
      rank: 2,
      a,
      v: 1.08,
      h: 0.028,
      psi: fan(a) + 2,
      shut: 0,
      len: 0.21,
      hw: 0.048,
      camber: 0.34,
      heat0: 0.5,
      heat1: 0.5,
      jewel: 1,
      hue: 0.0,
      droop: -18,
      bend: 0.02,
    }),
  );
  for (let i = 0; i < 3; i++)
    put({
      rank: 1,
      a: 2.06 + i * 0.05,
      v: 0.8,
      h: 0.06 + i * 0.012,
      psi: 58 + i * 8,
      shut: 6,
      len: 0.72 - i * 0.13,
      hw: 0.062,
      tip: 0.4,
      asym: -0.3,
      heat0: 0.62,
      heat1: 0.16,
      jewel: 0.2,
      hue: 0.3,
      droop: -2,
      bend: 0.08,
      load: 0.2,
      alula: 1,
    });
  // and below, lit from inside
  row(24, 0.05, 2.86, (a, k) =>
    tile({
      rank: 1,
      a,
      v: 0.1,
      h: -0.036,
      psi: fan(a),
      shut: 0,
      len: lerp(0.64, 0.62, k),
      hw: 0.092,
      heat0: 0.62,
      heat1: 0.76,
      droop: -3,
      roll: Math.PI,
      bend: -0.02,
    }),
  );
  row(22, 0.05, 2.6, (a, k) =>
    tile({
      rank: 1,
      a,
      v: 0.42,
      h: -0.056,
      psi: fan(a),
      shut: 0,
      len: lerp(0.48, 0.42, k),
      hw: 0.08,
      heat0: 0.52,
      heat1: 0.68,
      droop: -5,
      roll: Math.PI,
      bend: -0.02,
    }),
  );
  row(28, 0.02, 2.62, (a, k) =>
    tile({
      rank: 2,
      a,
      v: 0.7,
      h: -0.068,
      psi: fan(a),
      shut: 0,
      len: 0.35,
      hw: 0.078,
      heat0: 0.4,
      heat1: 0.54,
      droop: -5,
      roll: Math.PI,
      bend: -0.02,
    }),
  );
  row(32, 0.0, 2.62, (a, k) =>
    tile({
      rank: 2,
      a,
      v: 1.0,
      h: -0.034,
      psi: fan(a),
      shut: 0,
      len: 0.27,
      hw: 0.062,
      heat0: 0.5,
      heat1: 0.42,
      jewel: 0.9,
      hue: 0.12,
      droop: 8,
      roll: Math.PI,
      bend: -0.02,
    }),
  );
  return L;
}

function buildBody(rig, lod) {
  const S = new Sculpt(rig, lod, (v, c) => {
    const { part, f, y } = v;
    let k = coat(f, v.ny, y),
      g = 0,
      heart = Math.hypot(f - 0.35, y, v.x);
    v.a = 0;
    v.b = 0;
    if (part === 'arm') {
      k = [lerp(0.8, 0.6, v.t), smooth(0.2, 0.7, v.ny), 0.1];
      heart = 0.4 + Math.abs(v.x);
    }
    if (part === 'bill' || part === 'jaw') g = 0.5;
    if (part === 'eye') g = 1;
    if (part === 'shin' || part === 'toe') g = 0.25;
    if (part === 'thigh') k = [lerp(0.7, 0.5, v.t), 0, 0];
    if (part === 'ring') g = 0.25;
    if (part === 'gape') {
      k = [0.9, 0, 0];
    }
    v.a = part === 'trunk' || part === 'neck' || part === 'head' ? -f * 1 + y * 0.3 : v.t * 1.2;
    v.b =
      Math.atan2(v.x, y - (part === 'trunk' ? 0 : lerp(0.1, 0.45, smooth(0.8, 1.9, f)))) * (part === 'head' ? 0.13 : part === 'neck' ? 0.22 : 0.42);
    v.mark = heart;
    v.gloss = g;
    c.setRGB(k[0], k[1], k[2], THREE.LinearSRGBColorSpace);
  });
  S.loft(
    'trunk',
    'x',
    [
      [-1.16, 0.16, 0.06, 0.03],
      [-1.05, 0.205, -0.03, 0.1],
      [-0.8, 0.275, -0.17, 0.2],
      [-0.45, 0.35, -0.33, 0.3, 0.46],
      [-0.05, 0.42, -0.44, 0.375, 0.46],
      [0.32, 0.455, -0.475, 0.4, 0.46],
      [0.62, 0.45, -0.43, 0.365, 0.47],
      [0.86, 0.415, -0.31, 0.29, 0.48],
      [1.05, 0.37, -0.14, 0.2, 0.5],
      [1.18, 0.32, 0.02, 0.1, 0.5],
    ],
    { bones: ['body', 'chest'], soft: 0.35, cap: 0.1 },
  );
  S.loft(
    'neck',
    'perp',
    [
      [0.66, 0.04, 0.37, 0.42, 0.33],
      [0.92, 0.1, 0.29, 0.33, 0.262],
      [1.18, 0.185, 0.215, 0.235, 0.192],
      [1.42, 0.27, 0.168, 0.175, 0.15],
      [1.64, 0.355, 0.142, 0.145, 0.128],
      [1.82, 0.415, 0.125, 0.13, 0.118],
      [1.94, 0.44, 0.1, 0.1, 0.1],
    ],
    { bones: ['chest', 'n1', 'n2', 'n3', 'head'], soft: 0.16, cap: 0.1 },
  );
  S.loft(
    'head',
    'perp',
    [
      [1.7, 0.4, 0.08, 0.1, 0.08],
      [1.79, 0.43, 0.135, 0.145, 0.125],
      [1.91, 0.458, 0.162, 0.158, 0.148],
      [2.05, 0.458, 0.158, 0.148, 0.146],
      [2.18, 0.435, 0.125, 0.118, 0.116],
      [2.29, 0.405, 0.086, 0.082, 0.08],
      [2.38, 0.378, 0.058, 0.054, 0.052],
      [2.44, 0.36, 0.035, 0.035, 0.034],
    ],
    { bones: ['head'], cap: 0.06, scale: 0.6 },
  );
  S.fuse('trunk', 'neck', 0.12).fuse('neck', 'head', 0.05);
  S.brush([2.06, 0.56, 0.1], [0.13, 0.05, 0.07], 0.016).brush([2.1, 0.44, 0.15], [0.1, 0.08, 0.06], -0.012);
  const near = lod === 0;
  S.skin('trunk', { rows: near ? 22 : 10, ring: near ? 18 : 9 })
    .skin('neck', { rows: near ? 18 : 8, ring: near ? 16 : 8 })
    .skin('head', { rows: near ? 18 : 8, ring: near ? 18 : 9 });
  // the long bill, drawn down in one curve, and its lower half with a thread of light between
  const bill = [
    [2.26, 0.405],
    [2.5, 0.372],
    [2.78, 0.3],
    [3.05, 0.185],
    [3.28, 0.03],
    [3.42, -0.12],
  ];
  S.tube(
    'bill',
    bill.map(p => [p[0], p[1] + 0.008, 0]),
    t => lerp(0.062, 0.01, Math.pow(t, 0.8)),
    { thin: 1, bones: 'head', sides: near ? 10 : 5, seg: near ? 26 : 8, gloss: 0.5, squash: 0.8 },
  );
  S.tube(
    'jaw',
    bill.map((p, i) => [p[0] - 0.006 * i, p[1] - 0.04 + 0.0062 * i, 0]),
    t => lerp(0.04, 0.004, Math.pow(t, 0.75)),
    { thin: 0.5, bones: 'jaw', sides: near ? 8 : 4, seg: near ? 22 : 6, gloss: 0.5, squash: 0.85 },
  );
  S.ball('eye', [2.085, 0.478, 0.128], [0.049, 0.044, 0.028], { bones: 'head', seg: near ? 14 : 6, rows: near ? 10 : 5, mirror: true, gloss: 1 });
  if (near)
    S.tube(
      'ring',
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * TAU;
        return [2.085 + Math.cos(a) * 0.053, 0.478 + Math.sin(a) * 0.047, 0.137 - 0.012 * Math.cos(a)];
      }),
      0.0042,
      { bones: 'head', sides: 5, seg: 24, mirror: true },
    );
  S.tube(
    'arm',
    [
      [0.4, 0.22, 0.12],
      [0.47, 0.245, 0.28],
      [0.44, 0.25, 0.44],
      [0.39, 0.252, 0.58],
    ],
    t => lerp(0.13, 0.02, Math.pow(t, 0.9)),
    { squash: 0.5, bones: ['chest', 'a#0'], sides: near ? 9 : 6, seg: near ? 8 : 4, mirror: true, soft: 0.3 },
  );
  const [hx, hy, hz] = HIP;
  S.tube(
    'thigh',
    [
      [-hz + 0.02, hy + 0.16, hx - 0.01],
      [-hz - 0.06, hy - 0.14, hx],
      [-hz - 0.26, hy - 0.44, hx],
      [-hz - 0.3, hy - 0.52, hx],
    ],
    t => lerp(0.15, 0.034, Math.pow(t, 0.7)),
    { bones: 'l#0', sides: near ? 10 : 6, seg: 8, mirror: true },
  );
  S.tube(
    'shin',
    [
      [-hz - 0.3, hy - 0.49, hx],
      [-hz - 0.21, hy - 0.78, hx],
      [-hz - 0.12, hy - 1.03, hx],
    ],
    [0.032, 0.026],
    { bones: 'l#1', sides: 6, seg: 5, mirror: true },
  );
  for (const [a, l] of [
    [0, 0.34],
    [26, 0.29],
    [-26, 0.29],
    [180, 0.2],
  ]) {
    const c = Math.cos(a * DEG),
      n = Math.sin(a * DEG),
      F = -hz - 0.12,
      Y = hy - 1.04;
    S.tube(
      'toe',
      [
        [F, Y + 0.015, hx],
        [F + c * l * 0.45, Y + 0.03, hx + n * l * 0.45],
        [F + c * l * 0.82, Y - 0.01, hx + n * l * 0.82],
        [F + c * l * 1.05, Y - 0.055, hx + n * l * 1.05],
      ],
      t => lerp(0.026, 0.007, t),
      { bones: 'l#2', sides: 5, seg: near ? 7 : 3, mirror: true },
    );
  }
  return S;
}

/** Feathers that grow on the body itself: shingled rows found on the sculpted skin, crest, scapulars, tail and its coverts. */
function bodyPlan(S, rig, dense) {
  const L = [],
    r = rng(77),
    id = b => rig.id(b),
    put = o => L.push({ tip: 0.2, asym: 0, camber: 0.5, curve: 0, bend: -0.04, rank: 2, flutter: 0, ...o });
  const c = [0, 0, 0];
  const cover = (part, t0, t1, size, tip = 0.2) => {
    const l = S.lofts[part],
      total = l.L[l.n - 1];
    let t = t1;
    let k = 0;
    while (t > t0) {
      const sz = size(t),
        s = l.at(t * (l.n - 1), {}),
        round = Math.PI * (s.w + (s.up + s.dn) / 2) * 1.02,
        n = Math.max(6, Math.round(round / (sz * 0.5)));
      for (let i = 0; i < n; i++) {
        const a = ((i + (k % 2) * 0.5) / n) * TAU + Math.PI / 2,
          q = S.surface(part, t, a);
        if (q.own < 0.5) continue;
        const f = -q.p[2],
          h = coat(f, q.n[1], q.p[1]);
        const sc = sz * r.range(0.92, 1.1);
        put({
          p: q.p,
          n: q.n,
          dir: q.dir,
          bones: q.bones,
          len: sc,
          hw: sc * 0.31,
          tip: 2 + tip,
          heat0: h[0] - 0.16,
          heat1: h[0] + 0.02,
          jewel: h[1],
          hue: h[2],
          heart: Math.hypot(f - 0.35, q.p[1], q.p[0]),
          lift: 0.006,
          droop: -5,
          size: sz,
        });
      }
      t -= (sz * (dense ? 0.4 : 0.56)) / total;
      k++;
    }
  };
  cover('trunk', 0.03, 0.95, t => lerp(0.34, 0.22, smooth(0.2, 0.95, t)));
  cover('neck', 0.22, 0.98, t => lerp(0.2, 0.085, smooth(0.2, 0.95, t)));
  // crest: seven slender plumes swept back from the crown
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) / 4,
      l = lerp(1.15, 0.55, Math.abs(x));
    put({
      rank: 0,
      p: [x * 0.045, 0.592 - 0.016 * x * x, -1.92 + Math.abs(x) * 0.06],
      n: [x * 0.35, 0.93, 0.2],
      dir: [x * 0.15, 0.22 - Math.abs(x) * 0.06, 0.96],
      bones: [[id('head'), 1]],
      len: l,
      hw: 0.027,
      tip: 0.5,
      camber: 0.1,
      curve: x * 0.05,
      bend: 0.26,
      heat0: 0.4,
      heat1: 0.76,
      jewel: 0.0,
      hue: 0.1,
      heart: 1.8,
      lift: 0,
      droop: 0,
      flutter: 1,
    });
  }
  // scapulars bridge back and wing
  for (const s of [1, -1])
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        put({
          rank: 1,
          p: [s * (0.17 + 0.055 * k + u * 0.05), 0.425 - 0.035 * k - 0.05 * u, -0.62 + u * 0.62 + k * 0.03],
          n: [s * (0.35 + 0.18 * k), 0.9, 0],
          dir: [s * (0.2 - 0.06 * u), -0.05, 1],
          bones: [[id('chest'), 1]],
          len: lerp(0.42, 0.62, u),
          hw: 0.095,
          camber: 0.3,
          heat0: 0.5,
          heat1: 0.46,
          jewel: 0.95,
          hue: 0.08 + 0.07 * k,
          heart: 0.5,
          lift: 0.03 + 0.012 * (2 - k),
          droop: 2,
          tuck: s,
        });
      }
  // a tuft of pure light under each shoulder, as on the living bird
  for (const s of [1, -1])
    for (let i = 0; i < 7; i++)
      put({
        rank: 2,
        p: [s * (0.33 + 0.01 * i), -0.02 + 0.045 * i, -0.62 + 0.02 * i],
        n: [s * 0.9, -0.2, -0.3],
        dir: [s * (0.35 + 0.05 * i), -0.25 + 0.07 * i, 0.85],
        bones: [[id('chest'), 1]],
        len: 0.34,
        hw: 0.034,
        tip: 0.5,
        bend: 0.3,
        heat0: 0.74,
        heat1: 0.8,
        jewel: 0,
        hue: 0,
        heart: 0.3,
        lift: 0.0,
        droop: 0,
        flutter: 1,
        tuft: 1,
      });
  // tail fan, longest in the middle, with its coverts above and below
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) / 5.5;
    put({
      rank: 0,
      tail: x,
      p: [x * 0.1, 0.105 - 0.012 * Math.abs(x), 1.02],
      n: [0, 1, 0],
      dir: [0, 0, 1],
      bones: [[id('tail'), 1]],
      len: lerp(2.55, 1.5, Math.pow(Math.abs(x), 1.15)),
      hw: 0.135,
      tip: 0.25,
      asym: Math.sign(x) * 0.3,
      camber: 0.18,
      curve: x * 0.05,
      bend: 0.1,
      heat0: 0.78,
      heat1: lerp(0.1, 0.22, Math.abs(x)),
      jewel: 0,
      hue: 0,
      heart: 1.25,
      lift: (0.012 * (1 - Math.abs(x)) * 5.5) / 5.5,
      droop: 0,
    });
  }
  for (const up of [1, -1])
    for (let k = 0; k < 2; k++) {
      const n = 9 - k * 2;
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1) - 0.5) * 2;
        put({
          rank: 1,
          tail: x * 0.72,
          p: [x * 0.11, up > 0 ? 0.15 + 0.03 * k : 0.055 - 0.03 * k, 0.92 - k * 0.16],
          n: [0, up, 0],
          dir: [0, 0, 1],
          bones: [
            [id('tail'), 0.7],
            [id('body'), 0.3],
          ],
          len: 0.92 - 0.2 * k - 0.14 * Math.abs(x),
          hw: 0.11,
          tip: 2.2,
          camber: 0.3,
          bend: -0.03,
          heat0: up > 0 ? 0.4 : 0.56,
          heat1: up > 0 ? 0.56 : 0.7,
          jewel: 0,
          hue: 0,
          heart: 1.15,
          lift: 0.0,
          droop: up > 0 ? 3 : -3,
        });
      }
    }
  return L;
}

// ---------------------------------------------------------------- postures. Angles in degrees
const POSTURE = {
  fly: {
    amp: 37,
    base: 7,
    freq: 0.8,
    fold: 0.03,
    gather: 0.4,
    sweep: 2,
    pitch: 3,
    n1: 7,
    n2: 5,
    n3: -5,
    head: -9,
    tail: 3,
    spread: 15,
    legs: 0,
    air: 15,
    heave: 0.17,
    perch: 0,
    wrap: 0,
    rate: 1,
    y: 0,
    twist: 1,
    cant: 0,
  },
  glide: {
    amp: 1.8,
    base: 7,
    freq: 0.24,
    fold: 0.0,
    gather: 0,
    sweep: 0,
    pitch: 1,
    n1: 6,
    n2: 4,
    n3: -4,
    head: -6,
    tail: 1,
    spread: 23,
    legs: 0,
    air: 13,
    heave: 0.05,
    perch: 0,
    wrap: 0,
    rate: 1,
    y: 0,
    twist: 0.3,
    cant: 0,
  },
  dive: {
    amp: 0.8,
    base: 2,
    freq: 1.3,
    fold: 0.36,
    gather: 0,
    sweep: 24,
    pitch: -4,
    n1: -4,
    n2: -3,
    n3: 2,
    head: 2,
    tail: -2,
    spread: 5,
    legs: 0,
    air: 30,
    heave: 0.02,
    perch: 0,
    wrap: 0,
    rate: 1.6,
    y: 0,
    twist: 0.3,
    cant: 0,
  },
  perch: {
    amp: 0,
    base: -62,
    freq: 0.28,
    fold: 1,
    gather: 0,
    sweep: 3,
    pitch: 34,
    n1: 30,
    n2: 12,
    n3: -22,
    head: -50,
    tail: -12,
    spread: 6,
    legs: 1,
    air: 1.6,
    heave: 0,
    perch: 1,
    wrap: 0,
    rate: 0.8,
    y: 1.24,
    twist: 0,
    cant: -13,
  },
  rise: {
    amp: 50,
    base: 20,
    freq: 0.92,
    fold: 0.02,
    gather: 0.5,
    sweep: -8,
    pitch: 44,
    n1: 14,
    n2: 2,
    n3: -20,
    head: -30,
    tail: -22,
    spread: 36,
    legs: 0.45,
    air: 3,
    heave: 0.3,
    perch: 0,
    wrap: 0,
    rate: 1.2,
    y: 0,
    twist: 1.2,
    cant: 0,
  },
  curl: {
    amp: 0,
    base: 18,
    freq: 0.3,
    fold: 0.92,
    gather: 0,
    sweep: -46,
    pitch: 38,
    n1: -46,
    n2: -58,
    n3: -62,
    head: -58,
    tail: -70,
    spread: 4,
    legs: 0.5,
    air: 0.5,
    heave: 0,
    perch: 0,
    wrap: 1,
    rate: 2.2,
    y: 0,
    twist: 0,
    cant: 0,
  },
};
const KEYS = Object.keys(POSTURE.fly);
const beat = p => {
  p -= Math.floor(p);
  return p < 0.55 ? Math.cos((Math.PI * p) / 0.55) : -Math.cos((Math.PI * (p - 0.55)) / 0.45);
}; // 1 = wings up, -1 = down; the push down takes a little longer
const lift = p => {
  p -= Math.floor(p);
  if (p < 0.55) return 0;
  const k = Math.sin((Math.PI * (p - 0.55)) / 0.45);
  return k * k;
}; // only while the wing comes back up
const push = p => {
  p -= Math.floor(p);
  return p < 0.55 ? Math.sin((Math.PI * p) / 0.55) : -0.55 * Math.sin((Math.PI * (p - 0.55)) / 0.45);
};
const nl = (o, i, a, j, b, k, t) => {
  let d = 0;
  for (let n = 0; n < 4; n++) d += a[j + n] * b[k + n];
  const u = d < 0 ? -t : t,
    v = 1 - t;
  let l = 0;
  for (let n = 0; n < 4; n++) {
    o[i + n] = a[j + n] * v + b[k + n] * u;
    l += o[i + n] * o[i + n];
  }
  l = 1 / Math.sqrt(l);
  for (let n = 0; n < 4; n++) o[i + n] *= l;
};
const basis = (() => {
  const m = new THREE.Matrix4(),
    x = new THREE.Vector3(),
    y = new THREE.Vector3(),
    z = new THREE.Vector3(),
    q = new THREE.Quaternion();
  return (dir, n) => {
    z.fromArray(dir).normalize();
    y.fromArray(n);
    y.addScaledVector(z, -y.dot(z)).normalize();
    x.crossVectors(y, z);
    q.setFromRotationMatrix(m.makeBasis(x, y, z));
    return [q.x, q.y, q.z, q.w];
  };
})();

const grid = (nu, ns, pow = 1.25) => {
  const P = [],
    ix = [];
  for (let j = 0; j <= ns; j++) for (let i = 0; i <= nu; i++) P.push((i / nu) * 2 - 1, 1 - Math.pow(1 - j / ns, pow), 0);
  for (let j = 0; j < ns; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        b = a + 1,
        c = a + nu + 1,
        d = c + 1;
      ix.push(a, c, b, b, c, d);
    }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(ix);
  return g;
};

const _q = new Float64Array(4),
  _r = new Float64Array(4),
  _t = new Float64Array(3),
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _Q = new THREE.Quaternion(),
  _m = new THREE.Matrix4(),
  _b = new THREE.Vector3(),
  _b2 = new THREE.Vector3();
let shared = null;
function build() {
  if (shared) return shared;
  const rig = new Rig(BONES),
    near = buildBody(rig, 0),
    far = buildBody(rig, 1),
    low = quality.tier === 'low',
    wing = wingPlan(),
    body = bodyPlan(near, rig, !low);
  for (const f of body) {
    f.q0 = basis(f.dir, f.n);
    f.p0 = f.p.map((v, i) => v + f.n[i] * f.lift);
    f.b0 = f.bones[0][0];
    f.b1 = f.bones[1]?.[0] ?? f.b0;
    f.w1 = f.bones[1]?.[1] ?? 0;
  }
  return (shared = { rig, geo: [near.build(), far.build()], wing, body });
}

// little helpers for the joints, out here so that nothing is allocated per frame
const SIDES = [1, -1],
  ANG = new Float64Array(3);
const turn = (W, o, a, yaw, roll, pitch) => {
  qeuler(_q, 0, 0, yaw * DEG, roll * DEG);
  qmul(_r, 0, W, a, _q, 0);
  qeuler(_q, 0, pitch * DEG, 0, 0);
  qmul(W, o, _r, 0, _q, 0);
};
const hinge = (P, b, ang, x, y, z) => {
  P.Q[b * 4] = Math.sin(ang / 2);
  P.Q[b * 4 + 1] = P.Q[b * 4 + 2] = 0;
  P.Q[b * 4 + 3] = Math.cos(ang / 2);
  P.P[b * 3] = x;
  P.P[b * 3 + 1] = y;
  P.P[b * 3 + 2] = z;
};
const send = (a, i, n) => {
  a.addUpdateRange(i, n);
  a.needsUpdate = true;
};

export class Sunbird {
  /** seed only changes the small random movements. */
  constructor({ seed = 5 } = {}) {
    const B = build(),
      rig = (this.rig = B.rig);
    this.group = new THREE.Group();
    this.group.name = 'sunbird';
    this.model = new THREE.Group();
    this.group.add(this.model);
    this.r = rng(seed);
    this.P = new Pose(rig);
    this.time = 0;
    this.phase = 0;
    this.size = 1;
    /** height of the ground the streamers may lie on, or null */ this.floor = null;
    const U = (this.U = { uGlow: { value: 1 }, uBeat: { value: 0 }, uFlare: { value: 0 }, uAir: { value: 1 } });
    // body
    const rest = Array.from({ length: NB }, (_, i) => new THREE.Vector3(rig.rest[i * 3], rig.rest[i * 3 + 1], rig.rest[i * 3 + 2]));
    this.bq = Array.from({ length: NB }, () => new THREE.Vector4(0, 0, 0, 1));
    this.bp = Array.from({ length: NB }, () => new THREE.Vector4());
    const bodyMat = (this.bodyMat = new THREE.ShaderMaterial({
      vertexShader: BODY_VERT,
      fragmentShader: BODY_FRAG,
      fog: true,
      uniforms: uniforms({ ...U, uBQ: { value: this.bq }, uBP: { value: this.bp }, uRest: { value: rest } }),
    }));
    this.body = B.geo.map(g => {
      const m = new THREE.Mesh(g, bodyMat);
      m.frustumCulled = false;
      this.model.add(m);
      return m;
    });
    // feathers: two meshes (long ones with more segments), most important first so that distance can drop the rest
    const mat = (this.featherMat = new THREE.ShaderMaterial({
      vertexShader: FEATHER_VERT,
      fragmentShader: FEATHER_FRAG,
      fog: true,
      side: THREE.DoubleSide,
      uniforms: uniforms(U),
    }));
    const all = [];
    for (const s of [1, -1]) for (const f of B.wing) all.push({ ...f, wing: s });
    for (const f of B.body) all.push({ ...f });
    this.r2 = rng(11);
    for (const f of all) f.seed = this.r2();
    const sets = [all.filter(f => f.rank === 0), all.filter(f => f.rank > 0).sort((a, b) => a.rank - b.rank || a.seed - b.seed)];
    this.sets = sets.map((list, k) => {
      const n = list.length,
        g = grid(k ? 2 : 4, k ? 6 : 16),
        A = (name, s) => {
          const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s);
          g.setAttribute(name, a);
          return a;
        };
      const iP = A('iP', 4),
        iQ = A('iQ', 4),
        iA = A('iA', 4),
        iB = A('iB', 4),
        iL = A('iL', 4);
      iP.setUsage(THREE.DynamicDrawUsage);
      iQ.setUsage(THREE.DynamicDrawUsage);
      list.forEach((f, i) => {
        const s = f.wing || 1,
          heart = f.heart ?? 0.35 + (f.a < 1 ? f.a * ARM[0] : f.a < 2 ? ARM[0] + (f.a - 1) * ARM[1] : ARM[0] + ARM[1] + (f.a - 2) * ARM[2]);
        iA.setXYZW(i, f.len, f.hw, f.tip, (f.roll ? -1 : 1) * f.asym * s);
        iB.setXYZW(i, heart, f.seed, f.camber, f.curve * s * (f.roll ? -1 : 1));
        iL.setXYZW(i, f.heat0, f.heat1, f.jewel, f.hue);
      });
      g.instanceCount = n;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9);
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      this.model.add(m);
      return { list, n, iP, iQ, mesh: m, mid: list.filter(f => f.rank < 2).length };
    });
    // streamers
    const rg = new THREE.BufferGeometry(),
      RP = [],
      RI = [],
      NS = 84;
    for (let k = 0; k < 2; k++) for (let j = 0; j <= NS; j++) for (let i = 0; i <= 4; i++) RP.push(j / NS, i / 2 - 1, k);
    for (let k = 0; k < 2; k++)
      for (let j = 0; j < NS; j++)
        for (let i = 0; i < 4; i++) {
          const a = (k * (NS + 1) + j) * 5 + i;
          RI.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
        }
    rg.setAttribute('position', new THREE.Float32BufferAttribute(RP, 3));
    rg.setIndex(RI);
    this.node = Array.from({ length: NODES * 2 }, () => new THREE.Vector3());
    this.side = Array.from({ length: NODES * 2 }, () => new THREE.Vector3(1, 0, 0));
    this.rel = new Float64Array(NODES * 6);
    this.vel = new Float64Array(NODES * 6);
    this.ribbonMat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      fog: true,
      side: THREE.DoubleSide,
      uniforms: uniforms({ ...U, uNode: { value: this.node }, uSide: { value: this.side }, uSize: { value: 1 } }),
    });
    this.ribbon = new THREE.Mesh(rg, this.ribbonMat);
    this.ribbon.frustumCulled = false;
    this.group.add(this.ribbon);
    const glow = o =>
      new THREE.ShaderMaterial({ fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { FOG_FADE: 1 }, ...o });
    this.aura = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      glow({
        vertexShader: AURA_VERT,
        fragmentShader: AURA_FRAG,
        uniforms: uniforms({ ...U, uAt: { value: (this.heart = new THREE.Vector3()) }, uR: { value: 8 } }),
      }),
    );
    this.aura.frustumCulled = false;
    this.aura.renderOrder = -1;
    this.group.add(this.aura);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    this.sFrom = new THREE.BufferAttribute(new Float32Array(SPARKS * 4).fill(-99), 4);
    this.sGo = new THREE.BufferAttribute(new Float32Array(SPARKS * 4), 4);
    this.sFrom.setUsage(THREE.DynamicDrawUsage);
    this.sGo.setUsage(THREE.DynamicDrawUsage);
    sg.setAttribute('aFrom', this.sFrom);
    sg.setAttribute('aGo', this.sGo);
    this.sparks = new THREE.Points(
      sg,
      glow({
        vertexShader: SPARK_VERT,
        fragmentShader: SPARK_FRAG,
        uniforms: uniforms({ ...U, uClock: { value: 0 }, uPx: { value: 900 }, uSize: { value: 1 } }),
      }),
    );
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
    this.sNext = 0;
    this.sDue = 0;
    this.W = [new Float64Array(64), new Float64Array(64)];
    this.cur = { ...POSTURE.fly };
    this.goal = POSTURE.fly;
    this.name = 'fly';
    this.fade = 1;
    this.glow = this.glowTo = 1;
    this.prev = new THREE.Vector3();
    this.speed = new THREE.Vector3();
    this.beak = new THREE.Vector3();
    this.bank = this.bankTo = 0;
    this.nod = 0;
    this.path = null;
    this.fresh = true;
    this.lookYaw = this.lookPitch = this.lookRoll = 0;
    this.hatchT = -1;
    this.lod = -1;
    this.tips = [new THREE.Vector3(), new THREE.Vector3()];
  }
  /** 'fly' | 'glide' | 'dive' | 'perch' (group origin = what it stands on) | 'rise' (rearing up, wings high) | 'hatch' (plays once: a spark uncurls, grows to full size and rises). fade: seconds, 0 = at once */
  pose(name, fade = 0.9) {
    if (name === 'hatch') {
      this.hatchT = 0;
      this.name = 'hatch';
      this.goal = POSTURE.curl;
      Object.assign(this.cur, POSTURE.curl);
      this.fresh = true;
      this.U.uFlare.value = 1;
      return this;
    }
    if (!POSTURE[name]) return this;
    this.hatchT = -1;
    this.name = name;
    this.goal = POSTURE[name];
    this.fade = Math.max(0.01, fade);
    if (!fade) {
      Object.assign(this.cur, this.goal);
      this.fresh = true;
    }
    return this;
  }
  /** 0 = cold and dark, 1 = full fire. seconds to get there. */
  setGlow(v, seconds = 0) {
    this.glowTo = sat(v);
    this.glowRate = seconds > 0 ? 3 / seconds : 0;
    if (!this.glowRate) this.glow = this.glowTo;
    return this;
  }
  /** Light everything up for a moment. */
  /** Someone sounds a horn: the bird answers with light. */
  horn() {
    return this.flare(1);
  }
  flare(v = 1) {
    this.U.uFlare.value = Math.max(this.U.uFlare.value, v);
    return this;
  }
  /** path: list of Vector3 / [x,y,z], or a THREE.Curve: fly along it at speed (m/s), once or in a loop. Or a function (out, t) => out giving a moving point (for example beside the car): the bird chases it and stays with it. null = stop following. */
  flyTo(path, { speed = 18, loop = false, onDone = null } = {}) {
    if (!path) {
      this.path = null;
      return this;
    }
    if (typeof path === 'function') {
      this.path = {
        fn: path,
        at: new THREE.Vector3(),
        was: new THREE.Vector3(),
        off: new THREE.Vector3(),
        ov: new THREE.Vector3(),
        fresh: true,
        t: 0,
      };
      return this;
    }
    const curve = path.getPointAt
      ? path
      : new THREE.CatmullRomCurve3(
          path.map(p => (p.isVector3 ? p : new THREE.Vector3(...p))),
          loop,
          'centripetal',
        );
    this.path = { curve, len: curve.getLength(), s: 0, speed, loop, onDone };
    return this;
  }
  follow(dt, t) {
    const F = this.path,
      g = this.group;
    if (F.curve) {
      F.s += F.speed * dt;
      let u = F.s / F.len;
      if (F.loop) u -= Math.floor(u);
      else if (u >= 1) {
        u = 1;
        if (F.onDone) {
          const f = F.onDone;
          F.onDone = null;
          f(this);
        }
      }
      F.curve.getPointAt(u, g.position);
      F.curve.getTangentAt(u, _w);
      if (u < 1 || F.loop) this.head(_w, dt);
      return;
    }
    F.fn(F.at, t);
    if (F.fresh) {
      F.was.copy(F.at);
      F.off.subVectors(g.position, F.at);
      F.fresh = false;
    }
    _v.subVectors(F.at, F.was);
    F.was.copy(F.at);
    if (_v.length() > 60) {
      F.off.set(0, 0, 0);
    } else if (dt > 0) {
      F.off.addScaledVector(F.ov, dt);
      F.ov.addScaledVector(F.off, -3.2 * dt).multiplyScalar(Math.exp(-3.4 * dt));
      _w.copy(_v).divideScalar(dt);
      if (_w.lengthSq() > 4) this.head(_w, dt, 3);
    }
    g.position.copy(F.at).add(F.off);
  }
  /** turn toward a direction of travel, leaning into the turn */
  head(dir, dt, rate = 6) {
    const yaw = Math.atan2(-dir.x, -dir.z),
      pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    if (this.yaw === undefined) {
      this.yaw = yaw;
      this.climb = pitch;
    }
    let d = yaw - this.yaw;
    d -= Math.round(d / TAU) * TAU;
    const k = dt > 0 ? 1 - Math.exp(-rate * dt) : 1;
    this.yaw += d * k;
    this.climb += (pitch - this.climb) * k;
    if (dt > 0) this.bankTo = clamp(((d * k) / dt) * 0.9, -0.95, 0.95);
    this.group.rotation.set(this.climb * 0.8, this.yaw, 0, 'YXZ');
  }

  /** One wing. Everything is worked out as a right wing; the left is its mirror image. */
  wing(sd, c, t) {
    const P = this.P,
      W = this.W[sd > 0 ? 0 : 1],
      ci = this.rig.id('chest'),
      p = this.phase,
      amp = c.amp,
      bk = this.bank * sd;
    W[0] = P.Q[ci * 4];
    W[1] = P.Q[ci * 4 + 1] * sd;
    W[2] = P.Q[ci * 4 + 2] * sd;
    W[3] = P.Q[ci * 4 + 3];
    const r = this.rig.rest,
      R = ci * 3;
    qrot(_t, 0, W, 0, SHOULDER[0] - 0, SHOULDER[1] - r[R + 1], SHOULDER[2] - r[R + 2]);
    W[16] = P.P[R] * sd + _t[0];
    W[17] = P.P[R + 1] + _t[1];
    W[18] = P.P[R + 2] + _t[2];
    const up = lift(p - 0.05),
      dn = push(p),
      k = clamp(c.fold + up * c.gather, 0, 1),
      kh = clamp(c.fold + lift(p - 0.02) * c.gather * 1.25 - bk * 0.08, 0, 1),
      g = this.name === 'glide' || this.name === 'dive' ? 1 : 0,
      bob = Math.sin(t * 0.9 + sd) * 0.6 * g;
    const flap = c.base + amp * beat(p) + bk * 14 + bob,
      elbow = amp * 0.26 * beat(p - 0.07) + 3.5 * (1 - c.fold),
      wrist = amp * 0.46 * beat(p - 0.15) + 4 * (1 - c.fold) + Math.sin(t * 1.7 + sd * 2) * 0.8 * g,
      sweep = c.sweep + amp * 0.2 * Math.sin(TAU * p) + bk * 4;
    turn(W, 4, 0, -sweep, flap, (3 - dn * 6) * c.twist);
    turn(W, 8, 4, 0, elbow - c.wrap * 30, (-dn * 5 + up * 8) * c.twist);
    turn(W, 12, 8, 0, wrist - c.wrap * 40, (-dn * 11 + up * 22) * c.twist);
    const cant = c.cant * k,
      A = ANG,
      a0 = this.rig.id(sd > 0 ? 'aR0' : 'aL0');
    A[0] = lerp(OPEN[0], SHUT[0], k);
    A[1] = lerp(OPEN[1], SHUT[1], k);
    A[2] = lerp(OPEN[2], SHUT[2], kh);
    for (let i = 0; i < 3; i++) {
      const a = (A[i] + cant) * DEG,
        o = 16 + i * 3,
        len = ARM[i] * (i === 1 ? 1 - 0.24 * k : 1);
      qrot(_t, 0, W, 4 + i * 4, Math.cos(a) * len, 0, -Math.sin(a) * len);
      W[o + 3] = W[o] + _t[0];
      W[o + 4] = W[o + 1] + _t[1];
      W[o + 5] = W[o + 2] + _t[2];
      const b = a0 + i;
      qeuler(_q, 0, 0, a - OPEN[i] * DEG, 0);
      qmul(_r, 0, W, 4 + i * 4, _q, 0);
      P.Q[b * 4] = _r[0];
      P.Q[b * 4 + 1] = _r[1] * sd;
      P.Q[b * 4 + 2] = _r[2] * sd;
      P.Q[b * 4 + 3] = _r[3];
      P.P[b * 3] = W[o] * sd;
      P.P[b * 3 + 1] = W[o + 1];
      P.P[b * 3 + 2] = W[o + 2];
    }
    // leading edge: from in front of the shoulder to the wrist
    qrot(_t, 0, W, 4, 0.02, 0, -0.17 * (1 - k * 0.5));
    for (let i = 0; i < 3; i++) W[28 + i] = W[16 + i] + _t[i];
    qrot(_t, 0, W, 12, 0.02, 0, -0.08);
    for (let i = 0; i < 3; i++) W[31 + i] = W[22 + i] + _t[i];
    W[34] = k;
    W[35] = kh;
    W[39] = cant;
    W[36] = up;
    W[37] = (push(p - 0.14) * amp) / 37;
    W[38] = (up * amp) / 37;
  }
  /** place one wing feather into its instance slot */
  plume(f, i, P, Q, c) {
    const s = f.wing,
      W = this.W[s > 0 ? 0 : 1],
      a = f.a,
      b = a < 1 ? 0 : a < 2 ? 1 : 2,
      u = Math.min(1, a - b),
      o = 16 + b * 3;
    let x = W[o] + (W[o + 3] - W[o]) * u,
      y = W[o + 1] + (W[o + 4] - W[o + 1]) * u,
      z = W[o + 2] + (W[o + 5] - W[o + 2]) * u;
    if (a < 0.55) nl(_r, 0, W, 0, W, 4, smooth(-0.35, 0.5, a));
    else if (a < 1.55) nl(_r, 0, W, 4, W, 8, smooth(0.6, 1.4, a));
    else nl(_r, 0, W, 8, W, 12, smooth(1.6, 2.2, a));
    if (f.v) {
      let lx, ly, lz;
      if (a < 2) {
        const e = a / 2;
        lx = W[28] + (W[31] - W[28]) * e;
        ly = W[29] + (W[32] - W[29]) * e;
        lz = W[30] + (W[33] - W[30]) * e;
      } else {
        const e = 0.08 * (1 - (a - 2) * 0.6);
        qrot(_t, 0, _r, 0, 0, 0, -e);
        lx = x + _t[0];
        ly = y + _t[1];
        lz = z + _t[2];
      }
      x += (lx - x) * f.v;
      y += (ly - y) * f.v;
      z += (lz - z) * f.v;
    }
    qrot(_t, 0, _r, 0, 0, f.h, 0);
    x += _t[0];
    y += _t[1];
    z += _t[2];
    const k = a > 2 ? W[35] : W[34],
      sl = f.slot * W[38],
      psi = f.psi + (f.shut - f.psi) * k + W[39];
    qeuler(_q, 0, (f.droop - sl * 6) * DEG, psi * DEG, f.roll + sl * 0.62 + (f.roll ? 0 : -0.03));
    qmul(_q, 0, _r, 0, _q, 0);
    P[i * 4] = x * s;
    P[i * 4 + 1] = y;
    P[i * 4 + 2] = z;
    P[i * 4 + 3] = (f.roll ? -1 : 1) * (f.bend * (1 - k * 0.5) + f.load * W[37] * (1 - k));
    Q[i * 4] = _q[0];
    Q[i * 4 + 1] = _q[1] * s;
    Q[i * 4 + 2] = _q[2] * s;
    Q[i * 4 + 3] = _q[3];
  }
  legs(c) {
    const P = this.P,
      bi = this.rig.id('body'),
      k = c.legs;
    for (const s of SIDES) {
      const a = this.rig.id(s > 0 ? 'lR0' : 'lL0'),
        r = this.rig.rest;
      qrot(_t, 0, P.Q, bi * 4, r[a * 3], r[a * 3 + 1], r[a * 3 + 2]);
      const x = P.P[bi * 3] + _t[0],
        y = P.P[bi * 3 + 1] + _t[1],
        z = P.P[bi * 3 + 2] + _t[2];
      // standing: two-bone reach to a foot on the ground; flying: folded back under the tail
      const fy = -y + 0.03,
        fz = -0.16 - z,
        d = Math.min(Math.hypot(fy, fz), TIBIA + TARSUS - 0.01),
        w = Math.atan2(-fz, -fy),
        e = Math.acos(clamp((TIBIA * TIBIA + d * d - TARSUS * TARSUS) / (2 * TIBIA * d), -1, 1));
      const t0 = Math.atan2(-0.3, 0.5),
        n0 = Math.atan2(0.18, 0.54),
        pitch = 2 * Math.atan2(P.Q[bi * 4], P.Q[bi * 4 + 3]);
      const stand = w - e,
        kx = Math.sin(stand) * TIBIA,
        ky = Math.cos(stand) * TIBIA,
        n1 = Math.atan2(-fz - kx, -fy - ky);
      const T = lerp(pitch - 1.66, stand, smooth(0, 1, k)),
        N = lerp(pitch - 1.6, n1, smooth(0, 1, k)),
        F = lerp(pitch - 2.5, 0, smooth(0.4, 1, k)); // angles of tibia, tarsus, foot from straight down (+ = forward)
      hinge(P, a, T - t0, x, y, z);
      const ay = y - Math.cos(T) * TIBIA,
        az = z - Math.sin(T) * TIBIA;
      hinge(P, a + 1, N - n0, x, ay, az);
      hinge(P, a + 2, F, x, ay - Math.cos(N) * TARSUS, az - Math.sin(N) * TARSUS);
    }
  }
  hatching(dt) {
    const T = (this.hatchT += dt),
      m = this.model;
    this.size = 0.05 + 0.95 * smooth(0.2, 4, T) ** 1.2;
    if (T < 1.1) this.goal = POSTURE.curl;
    else {
      this.goal = POSTURE.rise;
      this.fade = T < 2.2 ? 1.5 : 0.9;
    }
    m.position.y = smooth(0.2, 4.6, T) * 6;
    const F = this.U.uFlare;
    F.value = Math.max(F.value, (1 - smooth(0.4, 2.2, T)) * 0.9);
    if (T > 0.2 && T - dt <= 1.6 && T > 1.6) F.value = 1.4;
    if (T > 6) {
      this.hatchT = -1;
      this.name = 'rise';
    }
  }
  update(dt, t = this.time + dt, camera = null) {
    dt = Math.min(dt, 0.1);
    this.time = t;
    const c = this.cur,
      U = this.U;
    if (this.hatchT >= 0) this.hatching(dt);
    else {
      this.size = damp(this.size, 1, 2, dt);
      this.model.position.y = damp(this.model.position.y, 0, 0.8, dt);
      if (this.name !== 'rise') this.model.position.y = damp(this.model.position.y, 0, 1.2, dt);
    }
    const k = 1 - Math.exp((-dt * 3) / this.fade);
    for (const n of KEYS) c[n] += (this.goal[n] - c[n]) * k;
    if (this.glowRate) this.glow = damp(this.glow, this.glowTo, this.glowRate, dt);
    U.uGlow.value = this.glow;
    U.uBeat.value += dt * (0.75 + 0.25 * c.rate);
    U.uFlare.value = damp(U.uFlare.value, 0, 1.6, dt);
    U.uAir.value = clamp(c.air / 14, 0.1, 1.6);
    if (this.path) this.follow(dt, t);
    else this.bankTo = damp(this.bankTo, 0, 2, dt);
    this.bank = damp(this.bank, this.bankTo + (this.name === 'glide' ? 0.13 * Math.sin(t * 0.37) : 0), 2.4, dt);
    this.phase += dt * c.freq * (1 + sat(this.climb || 0) * 0.5);
    // spine, from the body outward: each joint answers a little later than the one before
    const P = this.P.reset(),
      p = this.phase,
      amp = c.amp / 37,
      hv = -Math.cos(TAU * (p - 0.06)) * c.heave * (c.amp > 5 ? 1 : 0.6),
      nod = Math.cos(TAU * (p - 0.16)) * amp,
      breath = Math.sin(t * 1.7) * c.perch;
    if (dt > 0 && c.perch > 0.5) {
      const s = Math.floor(t * 0.55),
        a = Math.sin(s * 91.7) * 43758.5,
        b = Math.sin(s * 37.1) * 24634.6,
        e = Math.sin(s * 12.3) * 9871.1;
      this.lookYaw = damp(this.lookYaw, (a - Math.floor(a) - 0.5) * 95, 7, dt);
      this.lookPitch = damp(this.lookPitch, (b - Math.floor(b) - 0.4) * 26, 7, dt);
      this.lookRoll = damp(this.lookRoll, (e - Math.floor(e) - 0.5) * 26, 7, dt);
    } else {
      this.lookYaw = damp(this.lookYaw, -this.bank * 16, 2, dt);
      this.lookPitch = damp(this.lookPitch, 0, 2, dt);
      this.lookRoll = damp(this.lookRoll, this.bank * 22, 2, dt);
    }
    const ly = this.lookYaw,
      lp = this.lookPitch,
      wr = c.wrap;
    P.off('body', 0, c.y + hv, 0).rot('body', (c.pitch + nod * 1.6 + breath * 0.5) * DEG, 0, this.bank);
    P.rot('chest', (-nod * 1.5 + breath) * DEG, 0, 0)
      .rot('n1', (c.n1 + nod * 2.6 + lp * 0.1) * DEG, ly * 0.2 * DEG)
      .rot('n2', (c.n2 + nod * 1.2 + lp * 0.2) * DEG, ly * 0.25 * DEG)
      .rot('n3', (c.n3 - nod * 1.8 + lp * 0.2) * DEG, ly * 0.25 * DEG)
      .rot('head', (c.head - nod * 2.4 + lp * 0.5) * DEG, ly * 0.3 * DEG, this.lookRoll * DEG)
      .rot('jaw', -(this.U.uFlare.value > 0.3 ? 9 : 1.2 + breath) * DEG);
    P.rot('tail', (c.tail + Math.cos(TAU * (p - 0.32)) * 5 * amp + Math.sin(t * 1.1) * 1.2) * DEG, 0, -this.bank * 0.55 + Math.sin(t * 0.8) * 0.03);
    P.fk();
    this.wing(1, c, t);
    this.wing(-1, c, t);
    this.legs(c);
    for (let i = 0; i < NB; i++) {
      this.bq[i].set(P.Q[i * 4], P.Q[i * 4 + 1], P.Q[i * 4 + 2], P.Q[i * 4 + 3]);
      this.bp[i].set(P.P[i * 3], P.P[i * 3 + 1], P.P[i * 3 + 2], 1);
    }
    this.model.scale.setScalar(this.size);
    this.group.updateMatrixWorld(true);
    this.tend(camera);
    const spread = c.spread + 3 * Math.abs(this.bank) * 10 + Math.sin(TAU * (p - 0.2)) * 2.5 * amp;
    for (const S of this.sets) {
      const A = S.iP.array,
        B = S.iQ.array,
        n = S.mesh.geometry.instanceCount;
      for (let i = 0; i < n; i++) {
        const f = S.list[i];
        if (f.wing) {
          this.plume(f, i, A, B, c);
          continue;
        }
        this.quill(f, i, A, B, spread, t);
      }
      S.iP.clearUpdateRanges();
      S.iQ.clearUpdateRanges();
      send(S.iP, 0, n * 4);
      send(S.iQ, 0, n * 4);
    }
    this.stream(dt, t, c);
    this.heart.set(0, 0.05, -0.35).applyMatrix4(this.model.matrixWorld);
    P.point('head', 0, -0.12, -3.42, _t);
    this.beak.set(_t[0], _t[1], _t[2]).applyMatrix4(this.model.matrixWorld);
    for (let i = 0; i < 2; i++) this.tips[i].set(this.W[i][25] * (i ? -1 : 1), this.W[i][26], this.W[i][27]).applyMatrix4(this.model.matrixWorld);
    this.shed(dt, t, c, camera);
    this.fresh = false;
    return this;
  }
  /** sparks: a few leave the wing tips, tail and streamers every frame and stay behind in the air */
  shed(dt, t, c, camera) {
    const u = this.sparks.material.uniforms,
      A = this.sFrom,
      B = this.sGo,
      S = this.size;
    u.uClock.value = t;
    u.uSize.value = S;
    this.aura.material.uniforms.uR.value = 8 * S;
    if (camera) u.uPx.value = camera.projectionMatrix.elements[5] * (globalThis.innerHeight || 720) * 0.5 * quality.dpr;
    const rate = (c.perch > 0.5 ? 22 : 70 + c.amp * 2.2) * this.glow * (quality.particles || 1) + this.U.uFlare.value * 160;
    this.sDue = Math.min(24, this.sDue + rate * dt);
    let n = Math.floor(this.sDue);
    this.sDue -= n;
    const r = this.r,
      i0 = this.sNext;
    const spread = n;
    for (; n > 0; n--) {
      const i = this.sNext;
      this.sNext = (i + 1) % SPARKS;
      const q = r(),
        w = r() < 0.5 ? 0 : 1;
      if (q < 0.55) {
        const L = this.sets[0].list,
          k = (w * 28 + Math.floor(r() * 22)) % L.length,
          P = this.sets[0].iP.array,
          Q = this.sets[0].iQ.array,
          f = L[k];
        _q[0] = Q[k * 4];
        _q[1] = Q[k * 4 + 1];
        _q[2] = Q[k * 4 + 2];
        _q[3] = Q[k * 4 + 3];
        qrot(_t, 0, _q, 0, 0, 0, f.len * r.range(0.6, 1));
        _v.set(P[k * 4] + _t[0], P[k * 4 + 1] + _t[1], P[k * 4 + 2] + _t[2]).applyMatrix4(this.model.matrixWorld);
      } else if (q < 0.8) _v.copy(this.node[w * NODES + Math.floor(r() * NODES)]);
      else {
        this.P.point('body', r.range(-0.4, 0.4), r.range(-0.3, 0.4), r.range(-0.8, 1.6), _t);
        _v.set(_t[0], _t[1], _t[2]).applyMatrix4(this.model.matrixWorld);
      }
      A.setXYZW(i, _v.x, _v.y, _v.z, t - r() * dt);
      B.setXYZW(
        i,
        this.speed.x * 0.25 + r.range(-1, 1) * S,
        this.speed.y * 0.25 + r.range(-0.8, 1) * S,
        this.speed.z * 0.25 + r.range(-1, 1) * S,
        r(),
      );
    }
    if (spread) {
      const over = Math.max(0, i0 + spread - SPARKS);
      A.clearUpdateRanges();
      B.clearUpdateRanges();
      send(A, i0 * 4, (spread - over) * 4);
      send(B, i0 * 4, (spread - over) * 4);
      if (over) {
        send(A, 0, over * 4);
        send(B, 0, over * 4);
      }
    }
  }
  /** a feather growing on the body or tail */
  quill(f, i, A, B, spread, t) {
    const P = this.P,
      r = this.rig.rest,
      q = f.q0,
      a = f.b0,
      b = f.b1;
    qrot(_t, 0, P.Q, a * 4, f.p0[0] - r[a * 3], f.p0[1] - r[a * 3 + 1], f.p0[2] - r[a * 3 + 2]);
    let x = _t[0] + P.P[a * 3],
      y = _t[1] + P.P[a * 3 + 1],
      z = _t[2] + P.P[a * 3 + 2];
    if (f.w1 > 0.01) {
      const w = f.w1;
      qrot(_t, 0, P.Q, b * 4, f.p0[0] - r[b * 3], f.p0[1] - r[b * 3 + 1], f.p0[2] - r[b * 3 + 2]);
      x += (_t[0] + P.P[b * 3] - x) * w;
      y += (_t[1] + P.P[b * 3 + 1] - y) * w;
      z += (_t[2] + P.P[b * 3 + 2] - z) * w;
      nl(_r, 0, P.Q, a * 4, P.Q, b * 4, w);
    } else for (let k = 0; k < 4; k++) _r[k] = P.Q[a * 4 + k];
    let yaw = 0,
      pitch = f.droop * DEG,
      roll = 0;
    if (f.tuft) {
      const k = this.W[0][34];
      x *= 1 - 0.55 * k;
      y -= 0.05 * k;
    }
    if (f.tail !== undefined) {
      yaw = f.tail * spread * DEG;
      roll = -f.tail * 0.1;
      pitch += Math.abs(f.tail) * 0.03;
    }
    if (f.flutter) {
      yaw += Math.sin(t * 5.1 + f.seed * 30) * 0.05;
      pitch += Math.sin(t * 4.3 + f.seed * 50) * 0.07;
    }
    qeuler(_q, 0, pitch, yaw, roll);
    const o = i * 4;
    qmul(_n, 0, q, 0, _q, 0);
    qmul(B, o, _r, 0, _n, 0);
    A[o] = x;
    A[o + 1] = y;
    A[o + 2] = z;
    A[o + 3] = f.bend;
  }
  /** detail by distance */
  tend(camera) {
    const d = camera ? _v.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.group.position) / Math.max(0.1, this.size) : 10,
      k = quality.tier === 'low' ? 0.5 : quality.tier === 'medium' ? 0.75 : 1,
      l = d < 55 * k ? 0 : d < 130 * k ? 1 : 2;
    this.dist = d;
    if (l === this.lod) return;
    this.lod = l;
    this.body[0].visible = l === 0;
    this.body[1].visible = l > 0;
    const s = this.sets[1];
    s.mesh.geometry.instanceCount = l === 0 ? s.n : l === 1 ? Math.round((s.n + s.mid) / 2) : s.mid;
  }
  /** Streamers: every knot drifts with the air and is towed by the one before it, so they trace the path of the tail and wave in the flow. Kept relative to the bird, with the towing speed
   *  capped, so that flying at 300 km/h beside a car does not pull them straight as wires. */
  stream(dt, t, c) {
    const M = this.model.matrixWorld,
      g = this.group.position,
      R = this.rel,
      V = this.vel,
      P = this.P,
      ti = this.rig.id('tail'),
      seg = SEG * this.size,
      fresh = this.fresh;
    _v.subVectors(g, this.prev);
    this.prev.copy(g);
    if (fresh || _v.length() > 40) _v.set(0, 0, 0);
    if (dt > 0) this.speed.copy(_v).divideScalar(dt);
    _w.copy(_v);
    const lim = 24 * dt;
    if (_w.length() > lim) _w.setLength(lim);
    this.group.getWorldQuaternion(_Q);
    const v = Math.min(24, this.speed.length()),
      still = 1 - sat(v / 6),
      air = Math.max(c.air * still, v),
      steps = fresh ? 120 : dt > 0 ? Math.max(1, Math.round(dt * 90)) : 0,
      h = fresh ? 1 / 60 : steps ? dt / steps : 0,
      hang = c.perch * 2.6 + 0.5; // on a title screen it hangs in one place but still flies through air
    _b.set(0, 0, 1).applyQuaternion(_Q);
    const bx = _b.x,
      by = _b.y,
      bz = _b.z,
      wx = _w.x / (steps || 1),
      wy = _w.y / (steps || 1),
      wz = _w.z / (steps || 1),
      wave = 0.5 + air * 0.36,
      w2 = 2.2 + air * 0.1,
      fl = this.floor === null ? -1e9 : this.floor - g.y + 0.04;
    for (let s = 0; s < 2; s++) {
      const sg = s ? -1 : 1,
        o = s * NODES * 3;
      P.point(ti, sg * 0.05, 0.125, 1.12, _t);
      _v.set(_t[0], _t[1], _t[2]).applyMatrix4(M).sub(g);
      const x0 = _v.x,
        y0 = _v.y,
        z0 = _v.z;
      P.point(ti, sg * 0.3, 0.16, 2.0, _t);
      _v.set(_t[0], _t[1], _t[2]).applyMatrix4(M).sub(g);
      let dx = _v.x - x0,
        dy = _v.y - y0,
        dz = _v.z - z0;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx *= seg / dl;
      dy *= seg / dl;
      dz *= seg / dl;
      if (fresh)
        for (let i = 0; i < NODES; i++) {
          const j = o + i * 3;
          R[j] = x0 + dx * i;
          R[j + 1] = y0 + dy * i;
          R[j + 2] = z0 + dz * i;
        }
      for (let n = 0; n < steps; n++) {
        const T = t - (steps - 1 - n) * h;
        R[o] = x0;
        R[o + 1] = y0;
        R[o + 2] = z0;
        for (let i = 1; i < NODES; i++) {
          const j = o + i * 3,
            q = j - 3,
            u = i / (NODES - 1),
            a = wave * u * (1.25 - 0.25 * u),
            sa = Math.sin(i * 0.4 - T * w2 + s * 1.7) + 0.35 * Math.sin(i * 0.73 - T * w2 * 1.6 + s * 4.1),
            sb = Math.sin(i * 0.31 - T * w2 * 0.74 + s * 2.6 + 1.2),
            dr = 1 - Math.exp(-h * 9);
          V[j] += (bx * c.air * still + bz * sa * a - V[j]) * dr;
          V[j + 1] += (by * c.air * still + sb * a * 0.75 - hang - V[j + 1]) * dr;
          V[j + 2] += (bz * c.air * still - bx * sa * a - V[j + 2]) * dr;
          let nx = R[j] + V[j] * h - wx,
            ny = R[j + 1] + V[j + 1] * h - wy,
            nz = R[j + 2] + V[j + 2] * h - wz;
          const st = i < 2 ? 0.85 : 0.3 * Math.exp(-i * 0.28) + 0.05,
            tx = i > 1 ? R[q] - R[q - 3] : dx,
            ty = i > 1 ? R[q + 1] - R[q - 2] : dy,
            tz = i > 1 ? R[q + 2] - R[q - 1] : dz;
          nx += (R[q] + tx - nx) * st;
          ny += (R[q + 1] + ty - ny) * st;
          nz += (R[q + 2] + tz - nz) * st;
          const l = seg / (Math.hypot(nx - R[q], ny - R[q + 1], nz - R[q + 2]) || 1);
          R[j] = R[q] + (nx - R[q]) * l;
          R[j + 1] = Math.max(R[q + 1] + (ny - R[q + 1]) * l, fl);
          R[j + 2] = R[q + 2] + (nz - R[q + 2]) * l;
        }
      }
      // carry a side vector down the ribbon
      _b2.set(1, 0, 0).applyQuaternion(_Q);
      let sx = _b2.x,
        sy = _b2.y,
        sz = _b2.z;
      for (let i = 0; i < NODES; i++) {
        const j = o + i * 3,
          e = Math.min(i, NODES - 2) * 3 + o;
        let ux = R[e + 3] - R[e],
          uy = R[e + 4] - R[e + 1],
          uz = R[e + 5] - R[e + 2];
        const l = Math.hypot(ux, uy, uz) || 1;
        ux /= l;
        uy /= l;
        uz /= l;
        const d = sx * ux + sy * uy + sz * uz;
        sx -= ux * d;
        sy -= uy * d;
        sz -= uz * d;
        const m = Math.hypot(sx, sy, sz) || 1;
        sx /= m;
        sy /= m;
        sz /= m;
        this.side[s * NODES + i].set(sx, sy, sz);
        this.node[s * NODES + i].set(R[j] + g.x, R[j + 1] + g.y, R[j + 2] + g.z);
      }
    }
    this.ribbonMat.uniforms.uSize.value = this.size;
  }
  info() {
    return {
      feathers: this.sets.map(s => s.n),
      lod: this.lod,
      tris: this.sets.reduce((a, s) => a + (s.mesh.geometry.index.count / 3) * s.mesh.geometry.instanceCount, 0),
      bodyTris: this.body.map(b => b.geometry.index.count / 3),
    };
  }
  dispose() {
    this.group.removeFromParent();
    for (const s of this.sets) s.mesh.geometry.dispose();
    for (const o of [this.ribbon, this.aura, this.sparks]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    this.bodyMat.dispose();
    this.featherMat.dispose();
  }
}
const _n = new Float64Array(4);
