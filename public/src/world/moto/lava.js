// The lava itself: the crusted river, the falls that feed it, the light that hangs in the air above it.
import * as THREE from 'three';
import { G, GLSL_NOISE, GLSL_SKY } from '../../render/shared.js';
import { rng } from '../../core/math.js';
import { LAVA_Y, RIVER } from './river.js';

/** Molten rock from dull red to white gold. t may go past 1. */
const HEAT = /* glsl */ `
vec3 heat(float t){t=max(t,0.);vec3 c=mix(vec3(.05,.004,.002),vec3(.95,.07,.008),smoothstep(0.,.38,t));
 c=mix(c,vec3(3.4,.62,.04),smoothstep(.3,.72,t));return mix(c,vec3(6.4,2.5,.36),smoothstep(.72,1.15,t));}
`;

/** Distance to the nearest crack between plates (x), and a number for the plate (y). */
const PLATES = /* glsl */ `
vec2 plates(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=hash22(i+g);float d=length(g+o*.86-f);
  if(d<a){b=a;a=d;id=hash21(i+g+7.);}else if(d<b)b=d;}
 return vec2(b-a,id);}
`;

const fogged = uniforms => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...G, ...uniforms });

/** Slow crust: dark plates riding on something very bright. uv is in metres: along the flow, across the flow. aHot adds heat. */
export const crustMaterial = (() => {
  let made;
  return () =>
    (made ||= new THREE.ShaderMaterial({
      fog: true,
      side: THREE.DoubleSide,
      uniforms: fogged({ uSpeed: { value: 1.5 } }),
      vertexShader: `attribute float aHot;varying vec2 vM;varying vec3 vP;varying float vHot;
      #include <fog_pars_vertex>
      void main(){vM=uv;vHot=aHot;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
      fragmentShader: `varying vec2 vM;varying vec3 vP;varying float vHot;uniform float uTime,uSpeed,uFlash;${GLSL_NOISE}
      #include <common>
      #include <fog_pars_fragment>
      ${HEAT}${PLATES}
      void main(){vec2 m=vM-vec2(uTime*uSpeed,0.);float px=length(fwidth(vP.xz));
        vec2 bend=vec2(fbm3(m*.05),fbm3(m*.05+31.))*2.6;
        vec2 big=plates(m*vec2(.046,.066)+bend),small=plates(m*.27+bend*1.7);
        float tide=fbm3(vM*.018-vec2(uTime*.03,uTime*.011));              // whole reaches brighten and cool
        float hot=vHot+smoothstep(.42,.75,tide)*.55;
        float wide=mix(.035,.24,sat1(hot));
        float crack=1.-smoothstep(0.,wide+px*.05,big.x),vein=(1.-smoothstep(0.,.1+hot*.1,small.x))*smoothstep(1.2,.25,px);
        float skin=vnoise(m*1.1)*.6+vnoise(m*3.7)*.4;
        float live=smoothstep(.55,.95,big.y+hot*.45);                    // only some plates are broken up
        float t=crack*(.5+.55*smoothstep(.1,.7,hot+big.y*.3))+vein*live*(.3+.4*hot)+hot*hot*.4*big.y+(1.-smoothstep(0.,.42,big.x))*(.1+.2*hot);
        t=mix(t,.3+.42*hot,smoothstep(.8,5.,px));                        // far away the cracks melt into one glow
        t+=.05*sin(uTime*.7+big.y*40.)*step(.6,big.y);
        vec3 rock=mix(vec3(.018,.012,.016),vec3(.06,.045,.05),skin)*smoothstep(.02,.35,big.x);
        vec3 up=skyGradient(vec3(0.,.8,0.))+vec3(.6,.7,1.)*uFlash;
        gl_FragColor=vec4(rock*up*1.6+heat(t),1.);
        #include <fog_fragment>
      }`.replace('sat1(hot)', 'clamp(hot,0.,1.)'),
    }));
})();

/** Fast lava: long bright ropes pouring down, crusting over at the edges. uv: across 0..1, metres down. */
export const fallMaterial = (() => {
  let made;
  return () =>
    (made ||= new THREE.ShaderMaterial({
      fog: true,
      side: THREE.DoubleSide,
      uniforms: fogged({}),
      vertexShader: `varying vec2 vM;
      #include <fog_pars_vertex>
      void main(){vM=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
      fragmentShader: `varying vec2 vM;uniform float uTime;${GLSL_NOISE}
      #include <common>
      #include <fog_pars_fragment>
      ${HEAT}
      void main(){float x=vM.x*2.-1.,down=vM.y;float edge=abs(x)+(.5-vnoise(vec2(down*.16-uTime*.35,x*2.)))*.34;if(edge>1.)discard;
        vec2 p=vec2(x*7.+vnoise(vec2(down*.08,x*2.))*2.,down*.075-uTime*.85);
        float rope=fbm3(p*vec2(2.2,.55)),fine=vnoise(p*vec2(9.,.9)),clot=smoothstep(.55,.8,fbm3(vec2(x*9.,down*.045-uTime*.5)+9.));
        float t=.3+rope*1.05+fine*.3-smoothstep(.4,1.,edge)*.6-clot*.75;
        gl_FragColor=vec4(heat(t),1.);
        #include <fog_fragment>
      }`,
    }));
})();

function surface(positions, uvs, hot, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (hot) g.setAttribute('aHot', new THREE.Float32BufferAttribute(hot, 1));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** The river and the lake, bank to bank and a little under the banks. */
export function lavaRiver() {
  const pos = [],
    uv = [],
    hot = [],
    ix = [],
    across = 8;
  RIVER.forEach((r, i) => {
    for (let k = 0; k <= across; k++) {
      const c = (k / across) * 2 - 1,
        d = c * (r.w + 9);
      pos.push(r.x + r.nx * d, LAVA_Y, r.z + r.nz * d);
      uv.push(r.s, d);
      hot.push((1 - c * c) * 0.16 + Math.max(0, 1 - r.s / 260) * 0.5);
    }
    if (i)
      for (let k = 0; k < across; k++) {
        const a = (i - 1) * (across + 1) + k,
          b = a + 1,
          c = a + across + 1;
        ix.push(a, b, c, b, c + 1, c);
      }
  });
  const mesh = new THREE.Mesh(surface(pos, uv, hot, ix), crustMaterial());
  mesh.name = 'lava river';
  return mesh;
}

/** A lava fall. top and foot: [x, y, z]; it leaves the edge in a curve. width in metres. */
export function lavaFall({ top, foot, width }) {
  const T = new THREE.Vector3(...top),
    F = new THREE.Vector3(...foot),
    out = F.clone().sub(T).setY(0),
    side = new THREE.Vector3(-out.z, 0, out.x).normalize();
  const pos = [],
    uv = [],
    ix = [],
    rows = 22,
    cols = 8,
    H = T.y - F.y;
  let run = 0,
    before = null;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows,
      reach = Math.min(1, t * 2.6),
      p = T.clone().addScaledVector(out, 1 - (1 - reach) ** 2 * 0.9 - 0.1 * (1 - t));
    p.y = T.y - H * Math.pow(t, 1.35);
    if (before) run += before.distanceTo(p);
    before = p;
    for (let k = 0; k <= cols; k++) {
      const c = (k / cols) * 2 - 1,
        w = width * (0.5 + 0.1 * t) * c,
        bulge = (1 - c * c) * 2.2;
      pos.push(p.x + side.x * w + (out.x / (out.length() || 1)) * bulge, p.y, p.z + side.z * w + (out.z / (out.length() || 1)) * bulge);
      uv.push(k / cols, run);
    }
    if (j)
      for (let k = 0; k < cols; k++) {
        const a = (j - 1) * (cols + 1) + k,
          b = a + 1,
          c = a + cols + 1;
        ix.push(a, b, c, b, c + 1, c);
      }
  }
  const mesh = new THREE.Mesh(surface(pos, uv, null, ix), fallMaterial());
  mesh.name = 'lava fall';
  return mesh;
}

/** Light hanging in the smoke: soft upright cards that turn to the camera. items: [{ x, y, z, w, h, power, color }]. One draw call. */
export function glowCards(items) {
  const g = new THREE.InstancedBufferGeometry(),
    at = [],
    size = [],
    tint = [],
    c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const i of items) {
    at.push(i.x, i.y, i.z);
    size.push(i.w / 2, i.h / 2);
    c.set(i.color || '#ff5a1f').multiplyScalar(i.power);
    tint.push(c.r, c.g, c.b);
  }
  g.setAttribute('iAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute('iSize', new THREE.InstancedBufferAttribute(new Float32Array(size), 2));
  g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 3));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    defines: { FOG_FADE: 1 },
    uniforms: fogged({}),
    vertexShader: `attribute vec3 iAt,iTint;attribute vec2 iSize;varying vec2 vQ;varying vec3 vC;varying float vNear;uniform float uTime;
      #include <fog_pars_vertex>
      void main(){vQ=position.xy;vec3 to=cameraPosition-iAt;float d=length(to.xz);vec3 r=vec3(to.z,0.,-to.x)/max(d,.01);
        vNear=smoothstep(iSize.x*.5,iSize.x*1.4,d);vC=iTint*(.9+.1*sin(uTime*1.3+iAt.x));
        vec4 mvPosition=viewMatrix*vec4(iAt+r*position.x*iSize.x+vec3(0.,position.y*iSize.y,0.),1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vQ;varying vec3 vC;varying float vNear;
      #include <common>
      #include <fog_pars_fragment>
      void main(){float a=max(0.,1.-dot(vQ,vQ));gl_FragColor=vec4(vC*a*a*a*1.3*vNear,1.);
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.name = 'glow in the smoke';
  return mesh;
}

/** Cards over the whole river. */
export function riverGlow() {
  const r = rng(12),
    items = [];
  for (let i = 4; i < RIVER.length - 3; i += 7) {
    const p = RIVER[i];
    items.push({
      x: p.x + r.range(-12, 12),
      y: LAVA_Y + 10,
      z: p.z + r.range(-12, 12),
      w: p.w * r.range(3, 4.4),
      h: r.range(52, 88),
      power: r.range(0.1, 0.17),
    });
  }
  // high over the lake, so that the edge of the rim glows for those on the start line
  for (const [x, z] of [
    [150, -230],
    [140, -150],
    [135, -70],
    [150, 10],
    [190, 70],
  ])
    items.push({ x, y: 24, z, w: 120, h: 74, power: 0.2 });
  return items;
}

/** A narrow stream over the ground. path: [[x, y, z], ...] downhill. width(0..1) is its half width in metres. */
export function stream(path, width, heat = 0.7) {
  const pos = [],
    uv = [],
    hot = [],
    ix = [],
    P = path.map(p => new THREE.Vector3(...p)),
    d = new THREE.Vector3();
  let run = 0;
  P.forEach((p, i) => {
    d.subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])
      .setY(0)
      .normalize();
    if (i) run += p.distanceTo(P[i - 1]);
    const w = width(i / (P.length - 1));
    for (const e of [-1, 0, 1]) {
      pos.push(p.x - d.z * w * e, p.y - Math.abs(e) * 0.5, p.z + d.x * w * e);
      uv.push(run, w * e);
      hot.push(heat * (e ? 0.7 : 1.3));
    }
    if (i)
      for (const k of [0, 1]) {
        const a = (i - 1) * 3 + k;
        ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
  });
  const mesh = new THREE.Mesh(surface(pos, uv, hot, ix), crustMaterial());
  mesh.name = 'lava stream';
  return mesh;
}

/** Drops of lava thrown up and falling back, for ever. height and spread in metres. One draw call, moved in the shader. material.uniforms.uGain dims them. */
export function fountain({ x, y, z, height = 20, spread = 6, size = 1, n = 120, pace = 1 }) {
  const g = new THREE.InstancedBufferGeometry(),
    seed = new Float32Array(n * 4),
    r = rng(n + Math.round(x));
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < seed.length; i++) seed[i] = r();
  g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    defines: { FOG_FADE: 1 },
    uniforms: fogged({ uSpan: { value: new THREE.Vector4(height, spread, size, pace) }, uGain: { value: 1 } }),
    vertexShader: `attribute vec4 iSeed;uniform vec4 uSpan;uniform float uTime;varying vec2 vQ;varying float vAge;
      #include <fog_pars_vertex>
      void main(){vQ=position.xy;float tall=uSpan.x*(.35+.65*iSeed.y),life=2.*sqrt(2.*tall/9.8),t=fract(uTime*uSpan.w/life+iSeed.x);vAge=t;
        float a=iSeed.z*6.283,far=uSpan.y*(.15+iSeed.w)*t;vec3 c=vec3(cos(a)*far,tall*4.*t*(1.-t),sin(a)*far);
        vec4 mvPosition=modelViewMatrix*vec4(c,1.);float s=uSpan.z*(.4+.8*iSeed.w)*(1.-.45*t);
        vec2 way=vec2(cos(a)*.3,(1.-2.*t)*1.6);float st=1.+abs(way.y)*.6;mvPosition.xy+=vec2(position.x*s,position.y*s*st);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vQ;varying float vAge;uniform float uGain;
      #include <common>
      #include <fog_pars_fragment>
      void main(){float a=max(0.,1.-dot(vQ,vQ));vec3 c=mix(vec3(7.,2.6,.4),vec3(2.2,.16,.02),vAge);gl_FragColor=vec4(c*a*a*uGain,1.);
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), height + spread * 1.3);
  mesh.renderOrder = 5;
  mesh.name = 'lava fountain';
  return mesh;
}
