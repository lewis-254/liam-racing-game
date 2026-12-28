// The ice tunnel: a bore through the snout of the glacier, lit from inside like a blue lamp. Bubbles, white cracks
// and dark stones hang in the ice.
import * as THREE from 'three';
import { patch, GLSL_NOISE } from '../../render/shared.js';
import { iceShards, snowyBoulder } from '../props/flora.js';
import { makeNoise, smooth } from '../../core/math.js';
import { alpineMaterial } from './alpine.js';
import { within, withinEach } from './near.js';

const FROM = 11.28,
  TO = 14.02;
// Cracks in the roof where light comes down: metres from the entrance. Uneven on purpose, and never closer than thirty metres.
const LAMPS = [26, 62, 97, 141, 176, 219, 254, 297, 329];

/**
 * Clear ice several metres thick. The vertex colour carries metres along the tunnel, metres round the arch, and
 * height above the road.
 */
function iceMaterial(length) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0, side: THREE.DoubleSide });
  return patch(m, 'kilele-tunnel-ice', s => {
    s.uniforms.uLength = { value: length };
    s.uniforms.uLamps = { value: LAMPS };
    s.vertexShader =
      'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader =
      `varying vec3 vWp;uniform float uLength,uTime,uNight,uLamps[${LAMPS.length}];float gH;${GLSL_NOISE}
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec2 q=vColor.xy;                                   // metres along, metres round
        float h=vColor.z;
        vec3 V=normalize(vWp-cameraPosition);
        vec2 slide=vec2(dot(V,vec3(.6,0.,.8)),V.y)*1.7;       // deeper sheets slide past more slowly
        float far=length(vWp-cameraPosition),near=smoothstep(110.,12.,far);
        float cloudy=fbm3(q*vec2(.045,.09)),scoop=vnoise(q*vec2(.30,.42)+cloudy*2.);
        // light falls in through cracks in the roof and spreads through the ice
        float glow=0.,slit=0.;
        for(int i=0;i<${LAMPS.length};i++){
          float z=q.x-uLamps[i]-(q.y-16.5)*.35*sin(uLamps[i]);
          glow+=exp(-z*z*.0075);
          slit+=exp(-z*z*.55)*smoothstep(6.5,10.5,h+1.6*vnoise(q*vec2(.7,.3)));
        }
        float roof=smoothstep(0.,10.5,h);
        float ends=exp(-q.x*.05)+exp(-(uLength-q.x)*.04);
        float light=.10+glow*(.22+.62*roof*roof)+.30*cloudy*(.4+.6*roof)+ends*.7;
        vec3 deep=vec3(.003,.030,.120),blue=vec3(.010,.215,.560),pale=vec3(.36,.82,1.);
        vec3 ice=mix(deep,blue,smoothstep(.08,.58,light));
        ice=mix(ice,pale,smoothstep(.55,1.25,light)*.8);
        // what is frozen in it: fractures, trains of bubbles, dark stones
        vec2 fr=(q+slide*1.2)*vec2(.085,.13);
        float bend=fbm3(q*.05)*2.2;
        float f1=abs(vnoise(vec2(fr.x*1.6+fr.y*2.1+bend,fr.y*.25-fr.x*.3))-.5),f2=abs(vnoise(vec2(fr.y*2.6-fr.x*1.4+bend+9.,fr.x*.35))-.5);
        float cracks=((1.-smoothstep(0.,.022,f1))*.8+(1.-smoothstep(0.,.05,f1))*.25+(1.-smoothstep(0.,.018,f2))*.5)*
          smoothstep(.42,.66,cloudy+.1)*near;
        vec2 b=(q+slide*.9)*2.1,cell=floor(b),at=fract(b)-.5-(hash22(cell)-.5)*.6;
        float big=hash21(cell+3.),bubble=smoothstep(.05+.15*big,.02+.08*big,length(at))*step(.45,hash21(cell+7.))*
          smoothstep(.52,.66,vnoise(q*vec2(.06,.16)+31.))*smoothstep(48.,6.,far);
        vec2 t=(q+slide*2.2)*vec2(.13,.21),tc=floor(t),ta=fract(t)-.5-(hash22(tc+3.)-.5)*.5;
        float stone=smoothstep(.17,.11,length(ta*vec2(1.,1.3))+vnoise(t*5.)*.14)*step(.88,hash21(tc+19.));
        ice=mix(ice,deep*.4,stone*.6);
        ice+=pale*(cracks*.34+bubble*.5)*(.12+light*.8);
        ice+=vec3(.78,.95,1.)*slit*.9;
        ice*=.70+.60*scoop;
        vec3 out1=skyGradient(vec3(0.,.12,-1.));             // daylight, or starlight, leaking in from the mouths
        ice+=out1*ends*.35;
        gH=scoop*.62;
        diffuseColor.rgb=ice*.35;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.18+.25*cloudy;')
        .replace(
          '#include <normal_fragment_maps>',
          `{
        vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);
        vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);
        normal=normalize((abs(det)+1e-9)*normal-sign(det)*(hx*r1+hy*r2)*near);}`,
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=ice*.85;')
        // the air in here is blue whatever the sky outside is doing
        .replace('#include <fog_fragment>', '')
        .replace(
          '#include <opaque_fragment>',
          `outgoingLight=mix(outgoingLight,ice*1.15,.72);
        #include <opaque_fragment>`,
        );
  });
}

/** Half an ellipse, a little uneven, standing on the ground just outside the wall. */
const ARCH = 20;
/** It opens like a bell at both ends. mouth: metres to the nearer end. */
function arch(s, mouth) {
  const pts = [],
    bell = 1.8 * Math.exp(-mouth / 7);
  for (let k = 0; k <= ARCH; k++) {
    const a = (Math.PI * k) / ARCH,
      wide = 11.5 + bell + 0.4 * Math.sin(s * 0.07 + 1),
      tall = 10.6 + bell * 0.6 + 0.9 * Math.sin(s * 0.043);
    pts.push([Math.cos(a) * wide * (1 + 0.05 * Math.sin(a)), Math.sin(a) * tall - 0.6]);
  }
  return pts;
}

export function tunnel(ctx) {
  const { track } = ctx,
    s0 = track.sAt(FROM),
    length = track.sAt(TO) - s0;
  const material = iceMaterial(length);
  const bore = ctx.ribbon({
    name: 'ice tunnel',
    from: FROM,
    to: TO,
    side: 0,
    base: 'centre',
    step: 3,
    smooth: true,
    profile: s => arch(s, Math.max(0, Math.min(s - s0, s0 + length - s))),
    material,
    cast: true,
    chunk: 90,
    colors: (s, seg, d, h, c) => c.setRGB(s - s0, Math.atan2(h + 0.6, d) * 10.5, Math.max(0, h)),
  });
  for (const part of bore.children) within(ctx, part, 430);
  floorLight(ctx, s0, length);
  mouth(ctx, FROM, -1);
  mouth(ctx, TO, 1);
}

/** The blue of the walls lying on the floor, brighter under every crack in the roof. */
function floorLight(ctx, s0, length) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { uLamps: { value: LAMPS }, uLength: { value: length } },
    vertexShader:
      'attribute vec3 color;varying vec3 vC,vP;void main(){vC=color;vP=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vC,vP;uniform float uLength,uLamps[${LAMPS.length}];
      void main(){
        float glow=0.;
        for(int i=0;i<${LAMPS.length};i++){float z=(vC.x-uLamps[i])/7.5;glow+=exp(-z*z-vC.y*vC.y*.022);}
        float inside=smoothstep(0.,26.,vC.x)*smoothstep(0.,30.,uLength-vC.x);
        vec3 c=mix(vec3(.003,.036,.135),vec3(.09,.50,.92),clamp(glow,0.,1.)*.5);
        // looked at along the floor, even the reflections are blue
        float flat_=smoothstep(.30,.04,normalize(cameraPosition-vP).y);
        gl_FragColor=vec4(c,inside*(.60+.34*flat_-.06*clamp(glow,0.,1.)));}`,
  });
  const sheet = ctx.ribbon({
    name: 'tunnel floor light',
    from: FROM,
    to: TO,
    side: 0,
    base: 'centre',
    step: 3,
    smooth: true,
    profile: [
      [9.6, 0.035],
      [0, 0.035],
      [-9.6, 0.035],
    ],
    material,
    cast: false,
    colors: (s, seg, d, h, c) => c.setRGB(s - s0, d, 0),
  });
  sheet.traverse(o => {
    o.receiveShadow = false;
    o.userData.ghost = true;
    o.renderOrder = 1;
  });
  withinEach(ctx, sheet, 430);
}

/**
 * The broken front of the glacier round each end of the tunnel: towers of blue ice, cut by fractures from top to
 * bottom, with snow on their heads. out: -1 faces cars coming in, 1 faces the way out.
 */
function mouth(ctx, at, out) {
  const n = makeNoise(at * 10),
    f = ctx.track.at(ctx.track.sAt(at), ctx.track.constructor.frame());
  const around = 96,
    rings = 13,
    HALF = 58,
    pos = [],
    col = [],
    index = [],
    v = new THREE.Vector3();
  const blue = new THREE.Color('#0a55b0'),
    pale = new THREE.Color('#2f93e0'),
    frost = new THREE.Color('#c4e4ff'),
    c = new THREE.Color();
  // towers side by side, each with a height of its own, each in two or three storeys that do not quite line up
  const tower = x => Math.floor(x / 8.5 + n.fbm(x * 0.05, 3) * 1.1);
  const topOf = x => (24 + 26 * n.fbm(tower(x) * 2.7, 5)) * smooth(HALF + 34, 12, Math.abs(x));
  const storey = (x, y) => Math.floor(y / 9.5 + n.fbm(tower(x) * 1.9, 9) * 1.4);
  const root = (q, p) => Math.sign(q) * Math.pow(Math.abs(q), p);
  for (let r = 0; r <= rings; r++)
    for (let i = 0; i <= around; i++) {
      const a = Math.PI * (1.08 - (1.16 * i) / around),
        k = Math.max(0, (r - 1) / (rings - 2));
      const edge = r < 2 ? n.fbm(i * 0.33, 8) * 0.7 : 0; // the ragged rim of the hole
      // squarer than an ellipse, so that the rim stands clear of the cars that come in along the walls
      const inX = root(Math.cos(a), 0.78) * (12.4 + edge),
        inY = root(Math.sin(a), 0.78) * (10 + edge);
      const outX = HALF * root(Math.cos(a), 0.42),
        outY = topOf(outX) * root(Math.sin(a), 0.32);
      const roof = r === rings,
        u = roof ? 1 : Math.pow(k, 1.15);
      const x = inX + (outX - inX) * u,
        y = inY + (outY - inY) * u;
      const stand = (n.fbm(tower(x) * 3.7, storey(x, y) * 5.1) + 0.3) * 11 + n.fbm(x * 0.3, y * 0.3) * 1.3;
      const lean = -Math.pow(Math.abs(x) / HALF, 2) * 9;
      const forward = r === 0 ? -6 : r === 1 ? 1.6 + n.fbm(i * 0.4, 2) * 1.6 : roof ? -16 : 2.6 + stand * smooth(0, 0.22, u) + lean;
      v.copy(f.p)
        .addScaledVector(f.r, x)
        .addScaledVector(f.u, y - (roof ? 2 : 0.6))
        .addScaledVector(f.t, out * forward);
      pos.push(v.x, v.y, v.z);
      c.copy(blue).lerp(pale, smooth(-0.35, 0.5, n.fbm(tower(x) * 2.1, storey(x, y) * 3)));
      c.lerp(frost, smooth(0.8, 1, u)); // the brow is white with new snow
      col.push(c.r, c.g, c.b);
    }
  const W = around + 1;
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < around; i++) {
      const a = r * W + i,
        b = a + 1,
        d = a + W,
        e = d + 1;
      out < 0 ? index.push(a, d, b, b, d, e) : index.push(a, b, d, b, e, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, alpineMaterial({ snow: -0.1, facet: 0.95, glow: 3, double: true }));
  mesh.name = 'glacier front';
  mesh.castShadow = mesh.receiveShadow = true;
  within(ctx, mesh, 480);
  // blocks that have fallen off it
  const fallen = [];
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1,
      p = ctx.beside(at, { s: ctx.track.sAt(at) + out * (7 + ((i * 5) % 22)), d: side * (14 + ((i * 7) % 5) * 0.55) });
    fallen.push({ x: p.x, y: Math.min(p.y - 0.5, ctx.world.terrain.heightAt(p.x, p.z) - 0.2), z: p.z, ry: i * 2.1, s: 0.8 + ((i * 3) % 5) * 0.28 });
  }
  ctx.field([iceShards(0), snowyBoulder(1), iceShards(1)], fallen, { cell: 200 });
}
