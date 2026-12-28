// How creatures are shaded: one lit material whose vertex shader plays the rig, plus drawn markings worked out per pixel from the modelling pose,
// so stripes and patches stay crisp however few triangles an animal has, and fade to their average colour before they can shimmer.
import * as THREE from 'three';
import { patch, GLSL_NOISE } from '../../render/shared.js';
import { GLSL_RIG } from './fauna_rig.js';

/** Markings: vec3 marking(vec3 colour, vec3 r (modelling position: x right, y up, z back), vec3 a (aPat)) */
export const MARKINGS = {
  none: `vec3 marking(vec3 c,vec3 r,vec3 a){return c;}`,
  // a crisp second colour wherever aPat.z (metres inside the marking) is above zero
  two: `uniform vec3 uMark;vec3 marking(vec3 c,vec3 r,vec3 a){float w=max(fwidth(a.z),1e-4);return mix(c,uMark,smoothstep(-w,w,a.z));}`,
  // a.x: 0 body, 1 face, 2 tail, 3 plain. a.y: share of black. Stripes are the level lines of a field drawn over the side view: at the shoulder blade
  // they part (neck forward, barrel back) and the foreleg hangs chevrons in the fork; behind the ribs they fan into the bands of the haunch.
  zebra: `
float zebraBody(float f,float y){float ph=atan(f,2.2-y),s;if(ph>.36)s=-(ph-.36)*13.2;else{float c=f;for(int i=0;i<3;i++)c=f-(1.-y)*.376*smoothstep(-.05,.437,c);float b=.437-c;
  if(b<.5)s=-b*9.4;else{float Y=max(.001,y-.5+.05*(b-.5)),th=atan(b-.5,Y);s=-4.7-th*4.5-max(0.,.5-y)*12.5;}}
 s=-sqrt(s*s+.012)+.11;float g=smoothstep(.02,.3,f);float q=.92-y;if(q>0.)s=s*mix(1.,1.-smoothstep(0.,.24,q),g)+g*(q*12.5-.35*smoothstep(0.,.1,q));return s;}
vec3 marking(vec3 c,vec3 r,vec3 a){if(a.x>2.5||a.y<0.)return c;float f=-r.z,s;float n=vnoise(vec2(f*5.+r.x*2.,r.y*5.))-.5;
 if(a.x>1.5)s=r.y*16.;else if(f>1.43-r.y*.25){float d=(f-1.02)*.669-(r.y-1.69)*.743;s=.3+d*13.+abs(r.x)*32.+n*.25;}else s=zebraBody(f,r.y)+n*.42;
 float k=.5+.5*cos(s*6.2832),w=fwidth(s)*2.6;float e=1.-a.y;float v=smoothstep(e-.05-w*.5,e+.05+w*.5,k);v=mix(v,clamp(a.y,0.,1.),smoothstep(.9,2.2,w));return mix(c,vec3(.014,.0105,.0095),v);}`,
  // two crisp lines along the body: back / flank / belly colours. a.x 1 = plain, a.y = height band 0..1 (belly below .33, back above .66), a.z = metres inside a dark mark
  bands: `uniform vec3 uTop,uMid,uLow,uMark;vec3 marking(vec3 c,vec3 r,vec3 a){float n=(vnoise(vec2(r.z*9.,r.y*9.+r.x*4.))-.5)*.05,s=a.y+n,w=fwidth(s)*.8+.012;vec3 k=mix(mix(uLow,uMid,smoothstep(.33-w,.33+w,s)),uTop,smoothstep(.66-w,.66+w,s));
 c=a.x>.5?c:c*k;float m=a.z+n*.1,v=max(fwidth(m)*.8,.002);return mix(c,uMark,smoothstep(-v,v,m));}`,
  // the same, with the black sash of a Thomson's gazelle low on the flank, between elbow and stifle
  gazelle: `uniform vec3 uTop,uMid,uLow,uMark;vec3 marking(vec3 c,vec3 r,vec3 a){float f=-r.z,n=(vnoise(vec2(r.z*9.,r.y*9.+r.x*4.))-.5)*.05,s=a.y+n,w=fwidth(s)*.8+.012;vec3 k=mix(mix(uLow,uMid,smoothstep(.33-w,.33+w,s)),uTop,smoothstep(.62-w*3.,.62+w*3.,s));
 k=mix(k,uMark,smoothstep(-.45,-.33,f-n)*smoothstep(.38,.25,f+n)*step(.53,r.y)*smoothstep(.33-w,.33+w,s)*smoothstep(.49+w,.49-w,s+f*.06));c=a.x>.5?c:c*k;float m=a.z+n*.1,v=max(fwidth(m)*.8,.002);return mix(c,uMark,smoothstep(-v,v,m));}`,
  // plain coat powdered with the colour of the road
  dust: `uniform vec3 uDust;vec3 marking(vec3 c,vec3 r,vec3 a){if(a.x>.5)return c;float n=fbm3(vec2(-r.z,r.y+r.x*.6)*3.2);return mix(c,uDust*mix(.7,1.1,n*1.6),clamp(a.y+(n-.5)*.8,0.,1.));}`,
  // reticulated coat: chestnut cells parted by cream lines (a cell pattern in 3D, so it wraps the body without seams)
  giraffe: `
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec3 marking(vec3 c,vec3 r,vec3 a){if(a.x>.5)return c;float f=-r.z,y=r.y,k=mix(3.4,4.7,smoothstep(2.7,3.6,y));k=mix(k,6.2,smoothstep(2.,1.25,y));
 vec3 q=vec3(r.x*.45,(y-2.4)*.86,f*1.)*k;q+=(vnoise(q.yz*1.7)-.5)*.35;vec3 i=floor(q),g=fract(q);float A=9.,B=9.;vec3 id=vec3(0.);
 for(int x=-1;x<2;x++)for(int z=-1;z<2;z++)for(int w=-1;w<2;w++){vec3 o=vec3(x,z,w),h=h33(i+o),d=o+.12+h*.76-g;float l=dot(d,d);if(l<A){B=A;A=l;id=h;}else if(l<B)B=l;}
 A=sqrt(A);B=sqrt(B);float e=B-A,t=mix(1.,.115,smoothstep(0.,.9,a.y)),w=fwidth(e)*.9+.012;float m=smoothstep(t-w,t+w,e);vec3 p=mix(vec3(.36,.118,.032),vec3(.235,.07,.02),smoothstep(.5,.0,A))*mix(.82,1.16,id.x);
 m=mix(m,.78*smoothstep(0.,.6,a.y),smoothstep(.25,.7,fwidth(e)));return mix(c,p,m*step(.02,a.y));}`,
  // hide with creases, red dust where it settles, toenails
  elephant: `
#define RELIEF
uniform vec3 uDust;float hide(vec3 r,float y){vec2 p=vec2(-r.z*1.0+r.x*.7,r.y);p+=(vec2(vnoise(p*2.3),vnoise(p*2.3+31.))-.5)*.34;float a=abs(vnoise(p*vec2(8.,10.))-.5)*2.,b=abs(vnoise(p.yx*vec2(24.,20.)+7.)-.5)*2.;return smoothstep(0.,.55,a)*.6+smoothstep(0.,.6,b)*.4;}
float relief(vec3 r,vec3 a){return a.x>.5?0.:hide(r,r.y)*.0075;}
vec3 marking(vec3 c,vec3 r,vec3 a){if(a.x>.5)return c;float h=hide(r,r.y),n=fbm3(vec2(-r.z,r.y+r.x*.6)*1.7);c*=mix(.68,1.07,h);c=mix(c,uDust*mix(.76,1.07,h),clamp(a.y*1.15+(n-.5)*.9,0.,1.)*.92);
 if(r.y<.2&&a.z>0.){float s=r.z>0.?1.:-1.,fx=abs(r.x)-(s>0.?.4:.42),ff=-r.z-(s>0.?-1.07:1.03),t=atan(fx,ff);float q=abs(fract(t*1.55+.5)-.5)/1.55;float e=length(vec2(q*.25,r.y-.075)*vec2(1.,.8));c=mix(c,vec3(.52,.42,.33),smoothstep(.052,.04,e)*step(-.6,cos(t)-.35));}return c;}`,
};

/** The key light in view space, whichever kind of light the Stage uses. */
const KEY = `
#if NUM_SUN_LIGHTS > 0
 #define KEY_DIR sunLights[0].direction
 #define KEY_COL sunLights[0].color
#elif NUM_DIR_LIGHTS > 0
 #define KEY_DIR directionalLights[0].direction
 #define KEY_COL directionalLights[0].color
#else
 #define KEY_DIR vec3(0.,1.,0.)
 #define KEY_COL vec3(0.)
#endif
`;
const HEAD = n => GLSL_RIG(n) + 'attribute vec4 aAnim;attribute vec3 aPat;varying vec3 vRest,vPat,vTint;varying float vGloss;uniform float uThin;\n';
/** Lit material + matching shadow material for one rig. marking: name in MARKINGS or GLSL source. fuzz: how strongly the coat catches light from behind.
 *  uniforms: extra ones for the marking. rough, tint (share of the per-animal colour applied). */
export function creatureMaterial(
  rig,
  {
    marking = 'none',
    uniforms = {},
    rough = 0.88,
    fuzz = 0.5,
    fuzzColor = '#ffe2b8',
    tint = 1,
    double = false,
    emissive = 0,
    key = marking,
    place = null,
  } = {},
) {
  const U = {
    ...rig.uniforms(),
    uThin: { value: 0.00042 },
    uFuzz: { value: new THREE.Color(fuzzColor).multiplyScalar(fuzz) },
    uTintK: { value: tint },
    uSelf: { value: emissive },
  };
  for (const k in uniforms) U[k] = { value: typeof uniforms[k] === 'string' ? new THREE.Color(uniforms[k]) : uniforms[k] };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, side: double ? THREE.DoubleSide : THREE.FrontSide });
  m.userData.u = U;
  patch(m, `fauna|${rig.n}|${key}`, s => {
    Object.assign(s.uniforms, U);
    s.vertexShader =
      (place ? HEAD(rig.n).replace('attribute vec4 aAnim;', place) : HEAD(rig.n)) +
      s.vertexShader
        .replace(
          '#include <color_vertex>',
          `vColor=vec4(color,1.);vRest=position;vPat=aPat;vGloss=aWgt.z;\n#ifdef USE_INSTANCING_COLOR\n vTint=instanceColor.rgb;\n#else\n vTint=vec3(1.);\n#endif`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 objectNormal=vec3(normal);vec3 rigP=position;' +
            (place
              ? 'place();vTint=gTint;rigPose(aAnim,rigP,objectNormal);rigP=gM*(rigP*gS)+gP;objectNormal=gM*objectNormal;'
              : 'rigPose(aAnim,rigP,objectNormal);'),
        )
        .replace(
          '#include <begin_vertex>',
          place
            ? 'vec3 transformed=rigP;if(aWgt.w>0.)transformed+=objectNormal*aWgt.w*uThin*distance(cameraPosition,(modelMatrix*vec4(rigP,1.)).xyz);'
            : `vec3 transformed=rigP;\n#ifdef USE_INSTANCING\n if(aWgt.w>0.)transformed+=objectNormal*aWgt.w*uThin*distance(cameraPosition,(modelMatrix*instanceMatrix*vec4(rigP,1.)).xyz)/max(.02,length(instanceMatrix[0].xyz));\n#endif`,
        );
    s.fragmentShader =
      'varying vec3 vRest,vPat,vTint;varying float vGloss;uniform vec3 uFuzz;uniform float uTintK,uSelf;\n' +
      GLSL_NOISE +
      (MARKINGS[marking] || marking) +
      '\n' +
      s.fragmentShader
        .replace('#include <lights_pars_begin>', '#include <lights_pars_begin>\n' + KEY)
        .replace(
          '#include <color_fragment>',
          'diffuseColor.rgb*=vColor.rgb;diffuseColor.rgb=marking(diffuseColor.rgb,vRest,vPat);diffuseColor.rgb*=mix(vec3(1.),vTint,uTintK*(1.-vGloss));',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `\n#ifdef RELIEF\n {vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);float near=smoothstep(.02,.004,length(px)+length(py));if(near>0.){float h0=relief(vRest,vPat);vec2 dh=vec2(relief(vRest+dFdx(vRest),vPat)-h0,relief(vRest+dFdy(vRest),vPat)-h0)*near;vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2));}}\n#endif`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.12,vGloss);')
        .replace(
          '#include <emissivemap_fragment>',
          `{vec3 fv=normalize(vViewPosition);float fz=1.-clamp(dot(normal,fv),0.,1.);fz*=fz*fz;float fb=clamp(-dot(fv,KEY_DIR),0.,1.),fw=clamp(dot(normal,KEY_DIR)*.6+.5,0.,1.);totalEmissiveRadiance+=uFuzz*KEY_COL*(diffuseColor.rgb+.06)*fz*fw*(.10+.9*fb)*(1.-vGloss)+diffuseColor.rgb*uSelf;}`,
        );
  });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  patch(d, `fauna-depth|${rig.n}|${place ? key : ''}`, s => {
    Object.assign(s.uniforms, U);
    s.vertexShader =
      GLSL_RIG(rig.n) +
      (place || 'attribute vec4 aAnim;') +
      '\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position,rigN=normal;' +
          (place ? 'place();' : '') +
          'rigPose(aAnim,transformed,rigN);' +
          (place ? 'transformed=gM*(transformed*gS)+gP;' : ''),
      );
  });
  m.userData.depth = d;
  return m;
}
