// The far distance: the mountain you are driving to (it is on the horizon of every world, and it grows), lines of hills, and a sea of cloud.
// Haze would swallow anything this far away, so these mix themselves into the sky by hand: haze 0 = clear as glass, 1 = gone.
import * as THREE from 'three';
import { G, GLSL_NOISE, GLSL_SKY } from '../render/shared.js';
import { quality } from '../core/quality.js';
import { TAU, clamp, lerp, makeNoise, smooth } from '../core/math.js';

const LIGHT =
  GLSL_SKY +
  /* glsl */ `
uniform float uNight,uFlash;
vec3 farLit(vec3 base,vec3 n,float warm){float nl=max(dot(n,uSunDir),0.);vec3 sky=skyGradient(vec3(n.x*.5,.55+.45*n.y,n.z*.5));vec3 sun=mix(vec3(1.),uSunCol/max(max(uSunCol.r,uSunCol.g),max(uSunCol.b,.001)),.55+.45*warm);
 return base*(sky*.62+sun*nl*mix(1.35,.22,uNight)+vec3(.55,.65,1.)*uFlash*.8);}
vec3 farAir(vec3 c,vec3 ray,float haze){vec3 d=normalize(ray);d.y=max(d.y,0.)*.7+.012;return mix(c,skyGradient(normalize(d)),haze);}`;
const bind = o => ({ ...G, ...o });
const VERT = `varying vec3 vP,vN,vC;varying float vH;attribute vec3 tint;attribute float high;void main(){vC=tint;vH=high;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `varying vec3 vP,vN,vC;varying float vH;uniform float uHaze,uFoot,uWarm;${LIGHT}
void main(){vec3 ray=vP-cameraPosition;float h=mix(1.,uHaze,smoothstep(0.,uFoot,vH));vec3 c=farLit(vC,normalize(vN),uWarm);gl_FragColor=vec4(farAir(c,ray,h),1.);}`;
const farMaterial = (haze, foot, warm = 0.5) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: bind({ uHaze: { value: haze }, uFoot: { value: foot }, uWarm: { value: warm } }),
    fog: false,
  });
const finish = (mesh, name) => {
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.userData.ghost = true;
  mesh.renderOrder = -5;
  mesh.geometry.addEventListener('dispose', () => mesh.material.dispose());
  return mesh;
}; // a world lets go of its geometries (world.dispose): the material made for this one mesh goes with it

let peak = null;
/** The shape of Kilele, one unit high: long easy shoulders, then a crown of black teeth with two that stand above the rest. */
function peakShape() {
  if (peak) return peak;
  const [rings, segs] = { low: [34, 72], medium: [46, 104] }[quality.tier] || [64, 150],
    n = makeNoise(4985),
    R = 2.35,
    pos = [],
    nor = [],
    tint = [],
    high = [],
    ix = [],
    c = new THREE.Color(),
    rock = new THREE.Color('#4a4350'),
    warm = new THREE.Color('#6e5a58'),
    moor = new THREE.Color('#59664a'),
    wood = new THREE.Color('#33483f'),
    snow = new THREE.Color('#f3f7fd');
  const spike = (x, z, px, pz, w, h) => h * Math.pow(Math.max(0, 1 - Math.hypot(x - px, (z - pz) * 1.25) / w), 1.5);
  const H = (x, z) => {
    const r = Math.hypot(x, z) / R,
      a = Math.atan2(z, x),
      gully = n.ridged(Math.cos(a) * 2.3 + x * 0.9 + 5, Math.sin(a) * 2.3 + z * 0.9),
      slope = Math.pow(1 - clamp(r, 0, 1), 2.15);
    let y = slope * 0.66 * (0.86 + 0.34 * gully) + n.fbm(x * 2.4, z * 2.4) * 0.035 * smooth(0, 0.3, slope);
    y +=
      spike(x, z, -0.035, 0, 0.2, 0.33) +
      spike(x, z, 0.085, 0.03, 0.15, 0.24) +
      spike(x, z, -0.21, 0.05, 0.12, 0.13) +
      spike(x, z, 0.24, -0.05, 0.13, 0.14) +
      spike(x, z, 0.02, 0.2, 0.13, 0.12) +
      spike(x, z, 0.36, 0.08, 0.1, 0.07) +
      spike(x, z, -0.35, -0.06, 0.11, 0.07);
    return y + Math.abs(n.fbm(x * 9, z * 9)) * 0.055 * smooth(0.42, 0.75, y);
  };
  for (let i = 0; i <= rings; i++) {
    const k = i / rings,
      r = R * Math.pow(k, 1.5);
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * TAU,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        y = i === rings ? -0.05 : H(x, z);
      pos.push(x, y, z);
      const e = 0.012,
        sx = (H(x + e, z) - H(x - e, z)) / (2 * e),
        sz = (H(x, z + e) - H(x, z - e)) / (2 * e),
        up = 1 / Math.sqrt(1 + sx * sx + sz * sz),
        steep = 1 - up,
        nse = n.fbm(x * 6 + 9, z * 6);
      nor.push(-sx * up, up, -sz * up); // from the shape itself: the slivers round the tip would give each other the oddest slopes
      c.copy(wood)
        .lerp(moor, smooth(0.1, 0.26, y + nse * 0.06))
        .lerp(warm, smooth(0.26, 0.42, y + nse * 0.08))
        .lerp(rock, smooth(0.42, 0.58, y + nse * 0.05));
      c.lerp(
        snow,
        clamp(
          smooth(0.5, 0.64, y + nse * 0.14) * (1 - smooth(0.44, 0.7, steep)) + smooth(0.7, 0.95, y) * 0.25 * (1 - smooth(0.55, 0.8, steep)),
          0,
          1,
        ),
      );
      tint.push(c.r, c.g, c.b);
      high.push(Math.max(0, y));
    }
  }
  const W = segs + 1;
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < segs; j++) {
      const a = i * W + j,
        b = a + 1,
        d = a + W,
        e = d + 1;
      if (i) ix.push(a, b, d);
      ix.push(b, e, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  g.setAttribute('high', new THREE.Float32BufferAttribute(high, 1));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(ix);
  return (peak = g);
}
/** mountain({ az, dist, height, y, haze, warm })
 *  az: compass bearing in radians, 0 = straight ahead (−Z), + = to the right. height in metres at that distance: 700 m at 7,000 m is about 6 degrees tall. haze 0..1 at the top; the foot always melts away. */
export function mountain({ az = 0, dist = 7000, height = 700, y = -20, haze = 0.5, warm = 0.6, turn = 0.35, center = [0, 0] } = {}) {
  const m = new THREE.Mesh(peakShape().clone(), farMaterial(haze, 0.42, warm));
  m.position.set(center[0] + Math.sin(az) * dist, y, center[1] - Math.cos(az) * dist);
  m.rotation.y = -az + turn;
  m.scale.setScalar(height);
  return finish(m, 'mountain');
}
/** hills({ layers: [{ dist, height, color, haze, seed, rough 0..1, flat 0..1 (tables and scarps) }], center, y, from, to }) -> Group of silhouettes one behind the other, near ones last.
 *  from / to (bearings, radians) limit them to part of the horizon. */
export function hills({ layers, center = [0, 0], y = -12, from = 0, to = TAU } = {}) {
  const group = new THREE.Group();
  group.name = 'hills';
  group.userData.ghost = true;
  for (const l of layers) {
    const { dist, height, color = '#5a6a70', haze = 0.6, seed = 1, rough = 0.5, flat = 0, top = null } = l,
      n = makeNoise(seed * 131 + 7),
      segs = Math.round((260 * (to - from)) / TAU),
      rows = 5,
      pos = [],
      tint = [],
      high = [],
      ix = [],
      a0 = new THREE.Color(color),
      a1 = new THREE.Color(top || color),
      c = new THREE.Color(),
      whole = to - from > TAU - 0.01;
    for (let j = 0; j <= segs; j++) {
      const a = from + ((to - from) * j) / segs,
        q = whole ? ((j % segs) / segs) * TAU : a,
        u = Math.cos(q) * 3.1,
        v = Math.sin(q) * 3.1;
      let h = 0.5 + n.fbm(u + seed, v) * 0.62 + (n.ridged(u * 2.6, v * 2.6 + seed) - 0.5) * rough * 0.75;
      h = clamp(h, 0.04, 1.4);
      if (flat) h = lerp(h, Math.round(h * 3.2) / 3.2, flat);
      if (!whole) h *= smooth(0, 0.12, j / segs) * smooth(1, 0.88, j / segs);
      for (let i = 0; i <= rows; i++) {
        const k = i / rows,
          back = k * height * h * 1.5 + n.fbm(u * 5 + k * 3, v * 5) * height * 0.25 * k,
          R = dist + back;
        pos.push(center[0] + Math.sin(a) * R, y + h * height * Math.pow(k, 0.85), center[1] - Math.cos(a) * R);
        c.copy(a0).lerp(a1, k);
        tint.push(c.r, c.g, c.b);
        high.push(k * h);
      }
    }
    const W = rows + 1;
    for (let j = 0; j < segs; j++)
      for (let i = 0; i < rows; i++) {
        const a = j * W + i,
          b = a + 1,
          d = a + W,
          e = d + 1;
        ix.push(a, d, b, b, d, e);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    g.setAttribute('high', new THREE.Float32BufferAttribute(high, 1));
    g.setIndex(ix);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, farMaterial(haze, 0.35));
    m.material.side = THREE.DoubleSide;
    group.add(finish(m, 'hill'));
  }
  return group;
}

const SEA_VERT = `varying vec3 vP;varying float vL;uniform float uTime,uY,uTall,uScale;uniform vec2 uHole;${GLSL_NOISE}
float puff(vec2 p){float a=0.,k=1.;for(int i=0;i<3;i++){float n=1.-abs(vnoise(p)*2.-1.);a+=k*n*n;p=p*2.1+vec2(7.3,3.1);k*=.46;}return a/1.67;}
void main(){vec2 w=position.xz+floor(cameraPosition.xz/60.)*60.;float r=length(position.xz);vec2 q=w/uScale+vec2(uTime*.0045,uTime*.0022);float h=puff(q)*(.55+.75*vnoise(q*.23+3.));vL=h;vP=vec3(w.x,uY+h*uTall,w.y);vP.y-=smoothstep(uHole.y,uHole.x,r)*uTall*1.2;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const SEA_FRAG = `varying vec3 vP;varying float vL;uniform float uTime,uY,uTall,uScale,uHaze;uniform vec3 uLit,uShade;${GLSL_NOISE}${LIGHT}
float puff(vec2 p,int o){float a=0.,k=1.;for(int i=0;i<6;i++){if(i>=o)break;float n=1.-abs(vnoise(p)*2.-1.);a+=k*n*n;p=p*2.1+vec2(7.3,3.1);k*=.46;}return a/1.67;}
float H(vec2 w,int o){vec2 q=w/uScale+vec2(uTime*.0045,uTime*.0022);return puff(q,o)*(.55+.75*vnoise(q*.23+3.));}
void main(){vec3 ray=vP-cameraPosition;float far=length(ray);int o=far<900.?6:far<2600.?5:4;float e=mix(9.,46.,smoothstep(200.,3000.,far));vec2 w=vP.xz;float h=H(w,o);vec3 n=normalize(vec3((h-H(w+vec2(e,0.),o))*uTall/e,1.,(h-H(w+vec2(0.,e),o))*uTall/e)*vec3(1.6,1.,1.6));
 float nl=dot(n,uSunDir);float lit=smoothstep(-.35,.85,nl);float crease=smoothstep(.12,.75,h);vec3 V=normalize(-ray);float rim=pow(max(dot(-V,uSunDir),0.),3.)*pow(1.-max(dot(n,V),0.),2.);
 vec3 sun=uSunCol/max(max(uSunCol.r,uSunCol.g),max(uSunCol.b,.001));vec3 c=mix(uShade,uLit,lit*(.35+.65*crease));c*=.42*skyGradient(vec3(0.,1.,0.))+mix(vec3(.55),sun,.8)*(.30+.80*lit*crease);c+=sun*rim*.9+vec3(.55,.62,1.)*uFlash*(.3+h);
 float a=1.-exp(-far*uHaze);gl_FragColor=vec4(farAir(c,ray,a),1.);}`;
/** cloudSea({ y, tall, scale, lit, shade, haze, hole: [inner, outer] })
 *  A floor of cloud that follows the camera out to the horizon. Keep it well below the road (tall is the height of the biggest billows). hole sinks it near the camera. */
export function cloudSea({
  y = -60,
  tall = 60,
  scale = 420,
  lit = '#ffffff',
  shade = '#8f8fc4',
  haze = 0.00022,
  hole = [0, 0.001],
  reach = 8200,
} = {}) {
  const rings = quality.tier === 'low' ? 60 : 96,
    segs = quality.tier === 'low' ? 96 : 160,
    pos = [0, 0, 0],
    ix = [];
  for (let i = 1; i <= rings; i++) {
    const r = 14 * i + (reach - 14 * rings) * Math.pow(i / rings, 3.2);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU + ((i & 1) * 0.5 * TAU) / segs;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
  }
  for (let j = 0; j < segs; j++) ix.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < segs; j++) {
      const a = 1 + i * segs + j,
        b = 1 + i * segs + ((j + 1) % segs),
        c = a + segs,
        d = b + segs;
      i & 1 ? ix.push(a, b, c, b, d, c) : ix.push(a, d, c, a, b, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      vertexShader: SEA_VERT,
      fragmentShader: SEA_FRAG,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: bind({
        uY: { value: y },
        uTall: { value: tall },
        uScale: { value: scale },
        uLit: { value: new THREE.Color(lit) },
        uShade: { value: new THREE.Color(shade) },
        uHaze: { value: haze },
        uHole: { value: new THREE.Vector2(...hole) },
      }),
    }),
  );
  m.matrixAutoUpdate = false;
  return finish(m, 'cloud sea');
}
