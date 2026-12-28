// What the wind and the wheels have done to the road: polished lanes in the snow, and drifts lying across the black
// asphalt of the descent. One thin sheet over the road, so that it always reads.
import * as THREE from 'three';
import { patch, GLSL_NOISE } from '../../render/shared.js';
import { hideFromMirror } from '../../render/env.js';
import { smooth } from '../../core/math.js';
import { withinEach } from './near.js';

const HALF = 11.3; // metres from the middle of the road to where the banks begin

function trailMaterial() {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return patch(m, 'kilele-trail', s => {
    s.fragmentShader =
      `float gGloss;float sq(float x){return x*x;}${GLSL_NOISE}` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        float along=vColor.x,across=vColor.y,black=vColor.z,px=fwidth(across)+fwidth(along)*.3;
        float near=smoothstep(1.2,.12,px);
        // two lines that everybody drives, wandering a little, each with its pair of ruts
        float a1=(vnoise(vec2(along*.011,3.))-.5)*7.,a2=(vnoise(vec2(along*.009,17.))-.5)*11.;
        float w1=.34+px*.5;
        float ruts=exp(-sq((abs(across-a1)-.88)/w1))+.8*exp(-sq((abs(across-a2)-.88)/w1));
        ruts*=.55+.45*smoothstep(.3,.6,vnoise(vec2(along*.05,across*.2)));
        float lane=smoothstep(8.6,3.6,abs(across-(a1+a2)*.3)+2.2*(vnoise(vec2(along*.07,across*.35))-.5));
        float polish=clamp(lane*.46+ruts*.42*(.4+.6*near),0.,.86);
        vec3 packed=mix(vec3(.46,.60,.80),vec3(.30,.46,.70),clamp(ruts,0.,1.));
        // the black road: snow creeps in from both sides and lies in combed tongues where nobody drives
        vec2 q=vec2(along+across*1.3,across);
        float comb=vnoise(q*vec2(.09,.62)),big=fbm3(vec2(along*.021,across*.07)),grain=vnoise(q*vec2(1.3,2.9));
        float side=abs(across)/${HALF.toFixed(1)};
        float lie=.15+side*side*.60+(big-.45)*1.15+(comb-.5)*.55+(grain-.5)*.16*near-ruts*.22-lane*.07;
        float drift=smoothstep(.34,.42+px*.1,lie);
        float frost=smoothstep(.02,.40,lie)*(.16+.20*grain*near);
        float cover=max(drift*.95,frost);
        vec3 fallen=mix(vec3(.62,.72,.86),vec3(.88,.93,.99),drift);
        diffuseColor.rgb=mix(packed,fallen,black);
        diffuseColor.a=mix(polish,cover,black);
        gGloss=mix(clamp(ruts+.3*lane,0.,1.),0.,black);`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.78,.30,gGloss);');
  });
}

export function trail(ctx) {
  const { track } = ctx,
    low = ctx.quality.tier === 'low',
    a = track.sAt(3.45),
    b = track.sAt(3.75),
    c = track.sAt(10.95);
  const sheet = ctx.ribbon({
    name: 'trail',
    from: 17.0,
    to: 11.15,
    side: 0,
    base: 'centre',
    smooth: true,
    step: low ? 8 : 4,
    chunk: low ? 520 : 220,
    cast: false,
    material: trailMaterial(),
    profile: [
      [HALF, 0.035],
      [HALF / 2, 0.035],
      [0, 0.035],
      [-HALF / 2, 0.035],
      [-HALF, 0.035],
    ],
    // metres along, metres across, and whether the road underneath is asphalt
    colors: (s, seg, d, h, out) => out.setRGB(s, d, smooth(a, b, s) * smooth(c + 20, c - 20, s)),
  });
  hideFromMirror(sheet).traverse(o => {
    o.userData.ghost = true;
    o.renderOrder = 1;
  });
  withinEach(ctx, sheet, low ? 420 : 700); // nobody sees a drift from the far side of the mountain
}
