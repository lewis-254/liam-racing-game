// Shared shader state. Importing this module patches three.js so EVERY material gets the same air:
// distance + height haze whose colour is the actual sky in that direction, so far things melt into the sky with no seam.
import * as THREE from 'three';

/** Global uniforms. Mutate .value; never replace the wrapper objects. */
export const G = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.6).normalize() }, // points TOWARD the sun (or moon)
  uSunCol: { value: new THREE.Color(1, 0.82, 0.55) }, // glow colour around the sun
  uSkyZenith: { value: new THREE.Color(0.12, 0.32, 0.62) },
  uSkyMid: { value: new THREE.Color(0.36, 0.62, 0.82) },
  uSkyHorizon: { value: new THREE.Color(0.95, 0.86, 0.72) },
  uSkyGround: { value: new THREE.Color(0.55, 0.52, 0.48) },
  uSkyBand: { value: new THREE.Vector2(0.18, 0.75) }, // height where mid / zenith take over (0..1 of dir.y)
  uSkyGlow: { value: new THREE.Vector4(6, 0.35, 90, 0.8) }, // wide glow power, amount, tight glow power, amount
  uFogDensity: { value: 0.0011 },
  uFogBase: { value: 0 },
  uFogFalloff: { value: 0.008 },
  uFogMax: { value: 1 },
  uWind: { value: new THREE.Vector4(0.8, 0.6, 0.6, 0) }, // xz direction, strength 0..1, gust phase
  uWet: { value: 0 },
  uSnow: { value: 0 },
  uNight: { value: 0 }, // 0..1 world state
  uPlayer: { value: new THREE.Vector3() }, // player car position (view 0)
  uFlash: { value: 0 }, // lightning: anyone may set it to 1, Stage lights sky + ambient with it and lets it decay
  uReflTex: { value: null },
  uReflMatrix: { value: new THREE.Matrix4() },
  uReflOn: { value: 0 }, // planar reflection, owned by Stage
  uCarCube: { value: null },
  uCarCubeOn: { value: 0 }, // live cube map around the player for car paint, owned by Stage (0 on low tiers)
};
export const bindGlobals = shader => Object.assign(shader.uniforms, G);

export const GLSL_NOISE = /* glsl */ `
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vnoise(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
`;

/** planarReflection(worldPos, distort) -> linear HDR colour of the mirrored world. Multiply by uReflOn and your own fresnel. */
export const GLSL_REFLECT = /* glsl */ `
uniform sampler2D uReflTex;uniform mat4 uReflMatrix;uniform float uReflOn;
vec3 planarReflection(vec3 wp,vec2 distort){vec4 p=uReflMatrix*vec4(wp,1.);vec2 u=clamp(p.xy/p.w+distort,.002,.998);return texture2D(uReflTex,u).rgb;}
`;

export const GLSL_SKY = /* glsl */ `
uniform vec3 uSunDir,uSunCol,uSkyZenith,uSkyMid,uSkyHorizon,uSkyGround;uniform vec2 uSkyBand;uniform vec4 uSkyGlow;
vec3 skyGradient(vec3 d){float y=d.y,h=max(y,0.);
  vec3 c=mix(uSkyHorizon,uSkyMid,smoothstep(0.,uSkyBand.x,h));c=mix(c,uSkyZenith,smoothstep(uSkyBand.x*.5,uSkyBand.y,h));c=mix(c,uSkyGround,smoothstep(0.,-.22,y));
  float s=max(dot(d,uSunDir),0.);return c+uSunCol*(pow(s,uSkyGlow.x)*uSkyGlow.y+pow(s,uSkyGlow.z)*uSkyGlow.w);}
`;
const GLSL_FOG =
  GLSL_SKY +
  /* glsl */ `
uniform float uFogDensity,uFogBase,uFogFalloff,uFogMax;
float fogAmount(vec3 ray){float dist=length(ray);float y0=cameraPosition.y-uFogBase,dy=ray.y;float k=uFogFalloff;
  float a=exp(-k*max(y0,-40.));float t=k*dy;float integ=abs(t)>1e-3?(1.-exp(-clamp(t,-6.,12.)))/t:1.;return min(1.-exp(-uFogDensity*dist*a*integ),uFogMax);}
vec3 fogColorFor(vec3 ray){vec3 d=normalize(ray);d.y=max(d.y,0.)*.6+.015;return skyGradient(normalize(d));}`;

const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogView;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogView = mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n varying vec3 vFogView;\n' + GLSL_FOG + '\n#endif';
// Additive materials (glows, sparks) should set  material.defines = { FOG_FADE: 1 }  so haze dims them instead of whitening them.
C.fog_fragment = `#ifdef USE_FOG
 { vec3 fogRay = ( vec4( vFogView, 0. ) * viewMatrix ).xyz; float fogF = fogAmount( fogRay );
 #ifdef FOG_FADE
  gl_FragColor.rgb *= 1. - fogF;
 #else
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColorFor( fogRay ), fogF );
 #endif
 }
#endif`;
THREE.Material.prototype.onBeforeCompile = function (shader) {
  bindGlobals(shader);
};

/** Patch a built-in material: patch(mat, 'cache-key', shader => {...edit shader.vertexShader / fragmentShader / uniforms...}). Globals are bound for you. */
export function patch(material, key, fn) {
  material.onBeforeCompile = shader => {
    bindGlobals(shader);
    fn(shader);
  };
  material.customProgramCacheKey = () => key;
  return material;
}
/** The one fog object every scene must carry so USE_FOG is on. */
export const sharedFog = () => new THREE.FogExp2(0xffffff, 0.001);
