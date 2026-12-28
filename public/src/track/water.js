// Water for any world: sea, lake, lagoon or river. One flat sheet whose colour follows the depth of the ground under it,
// so shallows, reefs, shorelines and foam all come from the terrain itself.
import * as THREE from 'three';
import { patch, GLSL_NOISE, GLSL_REFLECT } from '../render/shared.js';
import { quality } from '../core/quality.js';
import { rng, TAU } from '../core/math.js';

let waves = null;
/** A tiling picture of small waves as slopes: many sines whose lengths all fit the tile, so it repeats without a seam. */
function waveMap() {
  if (waves) return waves;
  const N = 256,
    r = rng(77),
    H = new Float32Array(N * N),
    set = [];
  for (let i = 0; i < 46; i++) {
    const k = 1 + Math.pow(r(), 1.7) * 21,
      a = r() * TAU,
      x = Math.round(Math.cos(a) * k),
      z = Math.round(Math.sin(a) * k),
      l = Math.hypot(x, z);
    if (l >= 1) set.push([(x / N) * TAU, (z / N) * TAU, r() * TAU, 1 / Math.pow(l, 1.15)]);
  }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      let h = 0;
      for (const [x, z, p, a] of set) {
        const s = Math.sin(i * x + j * z + p);
        h += a * (s > 0 ? s * s * 0.6 + s * 0.4 : s);
      }
      H[j * N + i] = h;
    }
  const px = new Uint8Array(N * N * 4),
    at = (i, j) => H[((j + N) % N) * N + ((i + N) % N)];
  let top = 0;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) top = Math.max(top, Math.abs(at(i + 1, j) - at(i - 1, j)), Math.abs(at(i, j + 1) - at(i, j - 1)));
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const o = (j * N + i) * 4;
      px[o] = 127.5 - (127 * (at(i + 1, j) - at(i - 1, j))) / top;
      px[o + 1] = 127.5 - (127 * (at(i, j + 1) - at(i, j - 1))) / top;
      px[o + 2] = 128 + H[j * N + i] * 34;
      px[o + 3] = 255;
    }
  waves = new THREE.DataTexture(px, N, N);
  waves.wrapS = waves.wrapT = THREE.RepeatWrapping;
  waves.minFilter = THREE.LinearMipmapLinearFilter;
  waves.magFilter = THREE.LinearFilter;
  waves.generateMipmaps = true;
  waves.anisotropy = 8;
  waves.needsUpdate = true;
  return waves;
}

/** water(track, terrain, {
 *    y = 0,                                   height of the surface
 *    bed, shallow, deep,                      colours at 0 m, about `clarity` metres, and far below
 *    clarity = 2.2, reef = 0..1,              dark coral patches in the middle depths
 *    wave = 1, calm = false,                  size of the ripples; calm = a mirror with only a breath of wind on it
 *    foam = 1, caustics = 1, glitter = 1, flow: [x, z] metres per second for rivers,
 *    mirror = 0..1,                           how much of the live mirror (stage.setReflection) to show, for water you drive through
 *    margin = 320, size = 9000 })  -> Promise<THREE.Mesh>.  `mesh.userData.u` holds the uniforms if a variant wants other colours. */
export async function water(track, terrain, o = {}) {
  const {
    y = 0,
    bed = '#e9d8a6',
    shallow = '#35c9c0',
    deep = '#0a5f86',
    clarity = 2.2,
    reef = 0,
    wave = 1,
    calm = false,
    foam = 1,
    caustics = 1,
    glitter = 1,
    flow = [0, 0],
    mirror = 0,
    margin = 320,
    size = 9000,
  } = o;
  const b = track.box,
    x0 = b.min.x - margin,
    z0 = b.min.z - margin,
    W = b.max.x - b.min.x + 2 * margin,
    D = b.max.z - b.min.z + 2 * margin,
    res = quality.tier === 'low' ? 192 : 320,
    MAX = 14,
    map = new Uint8Array(res * res);
  let t0 = performance.now();
  if (terrain)
    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) {
        const d = y - terrain.heightAt(x0 + ((i + 0.5) / res) * W, z0 + ((j + 0.5) / res) * D);
        map[j * res + i] = d <= 0 ? 0 : 255 * Math.sqrt(Math.min(1, d / MAX));
      }
      if (performance.now() - t0 > 14) {
        await new Promise(r => setTimeout(r));
        t0 = performance.now();
      }
    }
  else map.fill(255);
  const depth = new THREE.DataTexture(map, res, res, THREE.RedFormat);
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  depth.unpackAlignment = 1;
  depth.needsUpdate = true;
  const col = c => ({ value: new THREE.Color(c) }),
    u = {
      uDepth: { value: depth },
      uBox: { value: new THREE.Vector4(x0, z0, 1 / W, 1 / D) },
      uMaxD: { value: MAX },
      uBed: col(bed),
      uShallow: col(shallow),
      uDeep: col(deep),
      uClear: { value: clarity },
      uReef: { value: reef },
      uWaves: { value: waveMap() },
      uWave: { value: calm ? wave * 0.22 : wave },
      uFoam: { value: foam },
      uCaus: { value: quality.tier === 'low' ? 0 : caustics },
      uGlit: { value: glitter },
      uFlow: { value: new THREE.Vector2(...flow) },
      uMir: { value: mirror },
    };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.09, metalness: 0 });
  patch(m, 'water-v1', s => {
    Object.assign(s.uniforms, u);
    s.vertexShader =
      'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader =
      `varying vec3 vWp;uniform sampler2D uDepth,uWaves;uniform vec4 uBox;uniform vec3 uBed,uShallow,uDeep;uniform vec2 uFlow;uniform float uTime,uMaxD,uClear,uReef,uWave,uFoam,uCaus,uGlit,uMir;
${GLSL_NOISE}${GLSL_REFLECT}
float gFoam,gFar,gDep;vec3 gNw;
` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 vec2 w=vWp.xz,p=w-uFlow*uTime;gFar=length(vWp-cameraPosition);float t=uTime;float nA=fbm3(w*.045),nB=vnoise(w*.31);
 vec2 q=(w+(vec2(nB,vnoise(w*.31+31.))-.5)*5.-uBox.xy)*uBox.zw;vec2 qe=min(q,1.-q);float in0=smoothstep(0.,.10,min(qe.x,qe.y));float dr=texture2D(uDepth,q).r;gDep=mix(uMaxD,dr*dr*uMaxD,in0);
 float dep=gDep*(1.+(nA-.45)*.7);
 vec2 s1=texture2D(uWaves,p/31.+vec2(t*.011,t*.017)).rg*2.-1.,s2=texture2D(uWaves,p.yx/11.3+vec2(-t*.031,t*.022)).gr*2.-1.;vec3 h3=texture2D(uWaves,p/3.7+vec2(t*.05,-t*.07)).rgb*2.-1.;
 vec2 sl=(s1*.32+s2*.22+h3.xy*.15*smoothstep(160.,25.,gFar))*uWave*mix(.35,1.,smoothstep(.05,1.2,dep));gNw=normalize(vec3(sl.x,1.,sl.y));
 vec3 c=mix(uBed*(.86+.25*nB),uShallow,smoothstep(0.,uClear*.75,dep));c=mix(c,uDeep,smoothstep(uClear*.8,uClear*4.2,dep));
 if(uReef>.01){float rf=smoothstep(.50,.66,fbm3(w*.021+4.))*smoothstep(uClear*.35,uClear*1.1,dep)*(1.-smoothstep(uClear*3.,uClear*5.,dep));c=mix(c,uDeep*vec3(.55,.85,.8)+vec3(.02,.03,.0),rf*uReef*.72);}
 if(uCaus>.01){float near=smoothstep(110.,20.,gFar)*(1.-smoothstep(uClear*.4,uClear*1.3,dep));if(near>.01){float k=abs(vnoise(w*1.15+vec2(t*.55,t*.31))-vnoise(w*1.5-vec2(t*.42,-t*.5)));c*=1.+uCaus*near*(pow(1.-min(k*1.7,1.),7.)*.85-.12);}}
 c*=1.+.10*s1.x;gFoam=0.;
 if(uFoam>.01&&gDep<4.){float lace=mix(.5,vnoise(p*2.1+s1*1.5),smoothstep(120.,20.,gFar)),fine=mix(.5,vnoise(p*6.3),smoothstep(45.,8.,gFar));float edge=smoothstep(.30,.03,gDep+(lace-.5)*.42);float roll=fract(gDep*.42+t*.085+nA*1.7);float line=smoothstep(0.,.05,roll)*smoothstep(.34,.06,roll)*smoothstep(2.6,.4,gDep)*smoothstep(.30,.62,lace*.7+fine*.3);gFoam=clamp(max(edge*(.55+.6*fine),line*.8),0.,1.)*uFoam;}
 c=mix(c,vec3(.93,.96,.95),gFoam);diffuseColor.rgb=c;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.07,.30,smoothstep(30.,900.,gFar)*min(uWave,1.)),.95,gFoam);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNw,0.)).xyz);')
        .replace(
          '#include <emissivemap_fragment>',
          `
 vec3 Vw=normalize(cameraPosition-vWp);
 if(uGlit>.01){vec2 g1=texture2D(uWaves,p/1.9+vec2(t*.09,t*.05),-1.).rg*2.-1.,g2=texture2D(uWaves,p.yx/2.9-vec2(t*.07,-t*.04),-1.).rg*2.-1.;vec3 gn=normalize(vec3((g1.x+g2.x)*.34*uWave+gNw.x*.6,1.,(g1.y+g2.y)*.34*uWave+gNw.z*.6));float sp=pow(max(dot(reflect(-Vw,gn),uSunDir),0.),420.);totalEmissiveRadiance+=uSunCol*sp*uGlit*9.*(1.-gFoam)*smoothstep(700.,60.,gFar);}
 if(uMir*uReflOn>.01){float fr=pow(1.-max(dot(gNw,Vw),0.),3.);vec3 rf=planarReflection(vWp,gNw.xz*.10);float a=uMir*uReflOn*(1.-gFoam);totalEmissiveRadiance+=rf*a*(.12+.88*fr);diffuseColor.rgb*=1.-.8*a*fr;}`,
        );
    if (!/uniform vec3 [^;]*uSunDir/.test(s.fragmentShader))
      s.fragmentShader = '#ifndef USE_FOG\nuniform vec3 uSunDir,uSunCol;\n#endif\n' + s.fragmentShader;
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), m);
  mesh.name = 'water';
  mesh.position.set((b.min.x + b.max.x) / 2, y, (b.min.z + b.max.z) / 2);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.u = u;
  mesh.userData.ghost = true;
  m.addEventListener('dispose', () => depth.dispose());
  return mesh;
}
