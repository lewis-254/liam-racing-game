// The comet. It hangs beyond the first leap, and its tail blows right across the gap: whoever jumps goes through it.
import * as THREE from 'three';
import { G, GLSL_NOISE } from '../../render/shared.js';
import { quality } from '../../core/quality.js';
import { rng, smooth } from '../../core/math.js';

export const HEAD = [980, 262, -1090];
const INSIDE = 0.5; // how much of the tail's light is taken away while the player flies through it
// from the head to the leap (the middle of the gap is near x 478, z −884) and away under the road
const TAIL = [HEAD, [860, 214, -1050], [700, 142, -985], [560, 82, -915], [470, 56, -870], [330, 16, -770], [150, -30, -640]];

const SHEET_VERT = `attribute vec3 along;attribute vec3 aU;varying vec2 vU;varying float vSeed;uniform float uWide;
#include <common>
void main(){
  vU=aU.xy;vSeed=aU.z;
  vec3 look=normalize(cameraPosition-position);
  vec3 side=normalize(cross(along,look)+vec3(1e-4));
  float w=uWide*(.05+.95*pow(aU.x,.85));
  gl_Position=projectionMatrix*viewMatrix*vec4(position+side*aU.y*w,1.);
}`;
const SHEET_FRAG = `varying vec2 vU;varying float vSeed;uniform float uTime,uPower;uniform vec3 uHot,uWarm,uCool;
${GLSL_NOISE}
void main(){
  float u=vU.x,v=vU.y,edge=1.-v*v;
  float strands=fbm3(vec2(v*7.+vSeed*9.,u*3.-uTime*.12))*.6+fbm3(vec2(v*22.+vSeed*3.,u*5.-uTime*.3))*.6;
  float body=pow(max(edge,0.),1.6)*(.25+1.1*smoothstep(.35,.95,strands));
  float fade=smoothstep(1.,.45,u)*(.18+.82*exp(-u*3.2));
  vec3 c=mix(uHot,uWarm,smoothstep(0.,.25,u+abs(v)*.2));c=mix(c,uCool,smoothstep(.3,.95,u+abs(v)*.35));
  gl_FragColor=vec4(c*body*fade*uPower,1.);
}`;

function sheet(curve, wide, colours, seed, power) {
  const rows = 90,
    pos = [],
    along = [],
    u = [],
    ix = [],
    p = new THREE.Vector3(),
    t = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    curve.getPointAt(i / rows, p);
    curve.getTangentAt(i / rows, t);
    for (const v of [-1, -0.5, 0, 0.5, 1]) {
      pos.push(p.x, p.y, p.z);
      along.push(t.x, t.y, t.z);
      u.push(i / rows, v, seed);
    }
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < 4; j++) {
      const a = i * 5 + j;
      ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 3));
  g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 3));
  g.setIndex(ix);
  const [hot, warm, cool] = colours.map(c => new THREE.Color(c));
  return light(
    new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: SHEET_VERT,
        fragmentShader: SHEET_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: G.uTime,
          uWide: { value: wide },
          uPower: { value: power },
          uHot: { value: hot },
          uWarm: { value: warm },
          uCool: { value: cool },
        },
      }),
    ),
  );
}

/** Grains of ice that drift down the tail; close to, they stream past the car. */
function grains(curve, count) {
  const r = rng(77),
    pos = [],
    seed = [],
    p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    // half of them lie about the leap, where the player meets them
    const u = i % 2 ? 0.5 + r() * 0.3 : Math.pow(r(), 1.3),
      wide = 6 + u * 74,
      a = r() * 6.283,
      k = Math.sqrt(r()) * wide * 0.55;
    curve.getPointAt(Math.min(1, u), p);
    pos.push(p.x + Math.cos(a) * k, p.y + Math.sin(a) * k * 0.7, p.z + Math.sin(a * 1.7) * k * 0.5);
    seed.push(r(), r());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(seed, 2));
  return light(
    new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: G.uTime, uFlow: { value: new THREE.Vector3(-420, -170, 190).normalize() } },
        vertexShader: `attribute vec2 aS;varying vec3 vC;uniform float uTime;uniform vec3 uFlow;
void main(){float t=fract(aS.x+uTime*(.05+.05*aS.y));vec3 p=position+uFlow*(t-.5)*70.;vec4 mv=viewMatrix*vec4(p,1.);
 float f=smoothstep(0.,.2,t)*smoothstep(1.,.8,t),d=-mv.z;gl_PointSize=clamp(900.*(.25+.6*aS.y*aS.y)/d,1.6,26.);
 vC=mix(vec3(1.,.82,.5),mix(vec3(1.,.5,.72),vec3(.75,.8,1.),step(.6,aS.y)),aS.x)*f*(.5+.5*sin(uTime*(1.+2.*aS.y)+aS.x*40.))*smoothstep(1.5,9.,d);
 gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;gl_FragColor=vec4(vC*(exp(-r*r*7.)*1.6+.5*exp(-r*r*2.))*smoothstep(1.,.7,r),1.);}`,
      }),
    ),
  );
}

/** The burning heart: a disc that always faces the camera. */
function heart(size) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: G.uTime, uSize: { value: size } },
      vertexShader: `varying vec2 q;uniform float uSize;void main(){q=position.xy;vec4 c=viewMatrix*modelMatrix[3];c.xy+=position.xy*uSize;gl_Position=projectionMatrix*c;}`,
      fragmentShader: `varying vec2 q;uniform float uTime;void main(){float r=length(q),a=atan(q.y,q.x);
 float rays=.75+.25*sin(a*8.+uTime*.3)*sin(a*5.-uTime*.2);
 vec3 c=vec3(1.,.95,.82)*exp(-r*r*90.)*3.4+vec3(1.,.78,.42)*exp(-r*9.)*1.6*rays+vec3(1.,.45,.68)*exp(-r*4.2)*.5*rays;
 gl_FragColor=vec4(c*smoothstep(1.,.6,r),1.);}`,
    }),
  );
  m.position.set(...HEAD);
  return light(m);
}
function light(mesh) {
  mesh.name = 'comet';
  mesh.userData.ghost = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

export function comet(ctx) {
  const curve = new THREE.CatmullRomCurve3(
    TAIL.map(p => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  const parts = [
    sheet(curve, 62, ['#fff3d0', '#ffb45a', '#ff5f9c'], 1, 1.9),
    sheet(curve, 34, ['#ffffff', '#ffd9a0', '#9a8bff'], 2, 1.7),
    grains(curve, Math.round(5200 * quality.particles)),
    heart(230),
  ];
  parts.forEach(p => ctx.add(p));
  // from the far side of the lap it is behind everything else and costs nothing
  const { track } = ctx,
    from = track.sAt(9.6),
    to = track.sAt(17.2);
  // in the leap the cars are inside the tail: it thins there, so that the car keeps its colour and the landing can be seen
  const veils = parts.slice(0, 2).map(p => [p.material.uniforms.uPower, p.material.uniforms.uPower.value]);
  const leap = [13.6, 14.2, 14.75, 15.1].map(at => track.sAt(at));
  ctx.update((dt, time, { player }) => {
    const near = !player || (player.s > from && player.s < to) || player.s < track.sAt(2.5);
    for (const p of parts) p.visible = near;
    const inside = player ? smooth(leap[0], leap[1], player.s) * (1 - smooth(leap[2], leap[3], player.s)) : 0;
    for (const [power, full] of veils) power.value = full * (1 - INSIDE * inside);
  });
}
