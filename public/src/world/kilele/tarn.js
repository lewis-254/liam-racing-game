// The frozen tarn: black ice like glass, white cracks running through it, the sky lying in it.
import * as THREE from 'three';
import { patch, GLSL_NOISE, GLSL_REFLECT } from '../../render/shared.js';
import { smooth } from '../../core/math.js';
import { PaintKit, LightPools, solid } from '../props/signs.js';
import { crowd } from './folk.js';
import { within } from './near.js';
import { LAKE } from './ground.js';

function blackIce() {
  const m = new THREE.MeshStandardMaterial({ color: '#0a1a2a', roughness: 0.08, metalness: 0 });
  return patch(m, 'kilele-black-ice', s => {
    s.vertexShader =
      'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader =
      `varying vec3 vWp;${GLSL_NOISE}${GLSL_REFLECT}float gFrost;
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec2 w=vWp.xz;float px=fwidth(w.x)+fwidth(w.y),mid=smoothstep(2.4,.3,px);
        float wide=fbm3(w*.02);
        float c1=1.-smoothstep(0.,.012+px*.012,abs(fbm3(w*.045+4.)-.44));
        float c2=1.-smoothstep(0.,.02+px*.03,abs(fbm3(w*.16)-.44));
        float dust=smoothstep(.52,.72,wide+(vnoise(w*vec2(.12,.5))-.5)*.3);
        gFrost=clamp(c1*.85+c2*.35*mid+dust*.8,0.,1.);
        vec3 deep=mix(vec3(.004,.016,.034),vec3(.010,.060,.095),fbm3(w*.03+9.));
        diffuseColor.rgb=mix(deep,vec3(.74,.85,.94),gFrost);`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.06,.75,gFrost);')
        .replace(
          '#include <emissivemap_fragment>',
          `
        vec3 V=normalize(cameraPosition-vWp);
        float fr=.04+.96*pow(1.-max(V.y,0.),4.);
        vec2 breath=(vec2(vnoise(w*.35),vnoise(w*.35+7.))-.5)*.012;
        vec3 R=reflect(-V,vec3(0.,1.,0.));
        vec3 sky=mix(skyGradient(R),planarReflection(vWp,breath),uReflOn);
        totalEmissiveRadiance+=sky*fr*(1.-gFrost)*.9;`,
        );
  });
}

export function tarn(ctx) {
  const g = new THREE.CircleGeometry(1, 48);
  g.rotateX(-Math.PI / 2);
  const ice = new THREE.Mesh(g, blackIce());
  ice.name = 'tarn';
  ice.position.set(LAKE.x, LAKE.y, LAKE.z);
  ice.scale.set(LAKE.rx * 1.35, 1, LAKE.rz * 1.45);
  ice.receiveShadow = true;
  ctx.add(ice);
  // the live mirror is only worth its price on the ice: here, and on the floor of the tunnel
  const { track } = ctx,
    a = track.sAt(14.62),
    b = track.sAt(16.6),
    inA = track.sAt(11.25),
    inB = track.sAt(13.95);
  const on = (s, from, to) => smooth(from - 20, from + 25, s) * smooth(to + 10, to - 30, s);
  const tier = ctx.quality.tier;
  if (tier === 'low') return; // the ice shows the plain sky instead
  ctx.world.mirror = car => Math.max(0.85 * on(car.s, a, b), tier === 'medium' ? 0 : 0.9 * on(car.s, inA, inB));
}

/**
 * Somebody's favourite seat, far out on the ice: a bench, a lantern, a hole for fishing. And people out for a walk
 * where there is usually no floor.
 */
export function onTheIce(ctx) {
  const k = new PaintKit(),
    p = ctx.beside(15.42, { d: -21.5 });
  k.paint('#8a5a34', { gloss: -0.4 }).block(2.2, 0.09, 0.5, { b: 0.03, y: 0.44 }).block(2.2, 0.4, 0.07, { b: 0.03, y: 0.62, z: -0.26, rx: -0.16 });
  for (const x of [-0.9, 0.9]) k.paint('#3a2c26').block(0.1, 0.46, 0.46, { b: 0.02, x, y: 0 });
  k.paint('#c23b2a', { gloss: -0.6 }).block(1.0, 0.05, 0.54, { b: 0.02, x: 0.45, y: 0.52 }); // a folded blanket
  k.paint('#3a2c26', { gloss: 0.3 }).cyl(0.16, 0.19, 0.1, { x: -1.6, seg: 8 }).cone(0.19, 0.18, { x: -1.6, y: 0.54, seg: 8 });
  k.paint('#ffae4a', { glow: -7 }).cyl(0.13, 0.13, 0.44, { x: -1.6, y: 0.1, seg: 8 });
  k.paint('#04101c', { gloss: 0.9 }).cyl(0.42, 0.42, 0.03, { x: 0.2, y: 0, z: 1.5, seg: 14 }); // the hole
  k.paint('#dbe9f6', { gloss: -0.2 }).torus(0.5, 0.1, { x: 0.2, y: 0.03, z: 1.5, rx: Math.PI / 2, seg: 14, sides: 5 });
  k.paint('#6b4a30').tube(
    [
      [0.25, 0.5, 0.3],
      [0.25, 1.15, 1.35],
    ],
    0.02,
    { sides: 4 },
  );
  k.paint('#5d4230').cyl(0.05, 0.07, 3.4, { x: 1.7, z: -0.4, seg: 6 });
  k.paint('#ffb21a').slab(
    [
      [0, 0],
      [1.1, -0.28],
      [0, -0.56],
    ],
    0.02,
    { x: 1.74, y: 3.3, z: -0.4 },
  );
  const seat = solid(k.build());
  seat.position.set(p.x, LAKE.y, p.z);
  seat.rotation.y = p.ry - Math.PI / 2 - 0.5;
  seat.scale.setScalar(1.15);
  within(ctx, seat, 260);
  ctx.add(new LightPools([{ x: p.x, y: LAKE.y + 0.03, z: p.z, w: 9, l: 9, color: '#ff9a44', power: 0.7 }]).group);
  const walkers = [];
  for (const [at, d, turn] of [
    [14.95, -34, 0.4],
    [15.0, -35.4, 0.4],
    [15.7, -42, -0.5],
    [15.6, 36, 2.6],
    [15.63, 37.2, 2.6],
    [16.2, 31, 0.8],
  ]) {
    const w = ctx.beside(at, { d });
    walkers.push({ x: w.x, y: LAKE.y, z: w.z, ry: w.ry + turn, action: 'walk', range: 16 });
  }
  crowd(ctx, walkers, 6);
}
