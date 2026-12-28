// The road of light. A long kanga that sleeps in dim threads and wakes under the cars: light runs ahead of the player,
// a glowing wake follows everybody, and the horn sends a ring of gold down the road.
import * as THREE from 'three';
import { patch, GLSL_NOISE } from '../../render/shared.js';
import { quality } from '../../core/quality.js';
import { ramps } from './ramps.js';
import { kangaTexture, TILE } from './kangas.js';
import { STRETCHES, PIECES, CREAM, stretchAt } from './lap.js';

const MOST_CARS = 8;
const AHEAD = 95; // metres of road that wake in front of the player
const STEP = { low: 7, medium: 4.5 }[quality.tier] || 3; // metres between the joints of the rail
const CHUNK = quality.tier === 'low' ? 300 : 190; // metres of rail in one piece: longer pieces, fewer things to draw
const BLUR = quality.tier === 'high' || quality.tier === 'ultra' ? 2 : 1; // which smaller copy of the picture is about 7 cm a thread
const CHASE = 210; // metres per second of the ring that the horn sends off
const SEAM = 12; // metres over which one cloth is stitched to the next

export async function lightRoad(ctx) {
  const { track } = ctx;
  const road = ctx.road({ kerbMin: 9, line: null, dash: null });
  const u = {
    uKanga: { value: await kangaTexture(ctx) },
    uBase: { value: STRETCHES.map(s => new THREE.Color(s.base)) },
    uMain: { value: STRETCHES.map(s => new THREE.Color(s.main)) },
    uSecond: { value: STRETCHES.map(s => new THREE.Color(s.second)) },
    uFrom: { value: STRETCHES.map(s => track.sAt(s.from)) },
    uLap: { value: track.length },
    uTile: { value: track.length / Math.round(track.length / TILE) },
    uCars: { value: Array.from({ length: MOST_CARS }, () => new THREE.Vector3(0, 0, 0)) },
    uRing: { value: new THREE.Vector2(-1e4, 0) },
    uAwake: { value: 0 },
  };
  const material = clothOfLight(u);
  road.traverse(o => {
    if (o.isMesh && o.name !== 'ramp') o.material = material;
  });
  ramps(track, road);
  edges(ctx);

  let ringFrom = 0,
    ringAge = 99,
    awake = 0;
  ctx.on('car:horn', ({ car }) => {
    ringFrom = car.s;
    ringAge = 0;
  });
  ctx.update((dt, time, { cars, player }) => {
    ringAge += dt;
    u.uRing.value.set(ringFrom + ringAge * CHASE, ringAge < 4 ? 1 - ringAge / 4 : 0);
    for (let i = 0; i < MOST_CARS; i++) {
      const car = cars?.[i],
        mine = car && car === player;
      // x: where, y: how far ahead it wakes the road, z: how brightly
      u.uCars.value[i].set(car ? car.s : 0, mine ? AHEAD : 7, car ? (mine ? 1 : 0.85) : 0);
    }
    // the road remembers: every lap it sleeps a little less deeply
    const want = Math.min(0.55, 0.12 * Math.max(0, player?.lap || 0));
    awake += (want - awake) * Math.min(1, dt);
    u.uAwake.value = awake;
  });
  ctx.onDispose(() => u.uKanga.value.dispose());
  return { road, uniforms: u };
}

function clothOfLight(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide });
  return patch(m, 'nyota-road|' + BLUR, s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec4 aR;varying vec4 vR;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vR=aR;');
    s.fragmentShader =
      `varying vec4 vR;uniform highp sampler2DArray uKanga;uniform vec3 uBase[7],uMain[7],uSecond[7],uCars[${MOST_CARS}];
uniform float uFrom[7],uLap,uTile,uAwake,uTime;const float SEAM=${SEAM.toFixed(1)};uniform vec2 uRing;vec3 gLight;
${GLSL_NOISE}
// close up, a thread of the picture is larger than a dot of the screen: a cubic curve through its neighbours has no steps
vec2 smoothly(vec3 p,int level){vec2 n=vec2(textureSize(uKanga,level).xy),q=p.xy*n-.5,f=fract(q),e=1.-f;q-=f;float l=float(level);
 vec2 w0=e*e*e/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,g0=w0+w1,g1=1.-g0,a=(q-.5+w1/g0)/n,b=(q+1.5+w3/g1)/n;
 return g0.y*(g0.x*textureLod(uKanga,vec3(a,p.z),l).rg+g1.x*textureLod(uKanga,vec3(b.x,a.y,p.z),l).rg)
  +g1.y*(g0.x*textureLod(uKanga,vec3(a.x,b.y,p.z),l).rg+g1.x*textureLod(uKanga,vec3(b,p.z),l).rg);}
float sq(float x){return x*x;}
float away(float a,float b){return mod(a-b+uLap*.5,uLap)-uLap*.5;}
// Close to the eye the cloth is larger than its picture. There the threads are read through a soft lens (a cubic spline, four taps)
// and cut clean again, so that curves stay curves instead of turning into stairs. px: metres of road under one pixel of the screen.
vec2 crisp(vec3 spot,float px){
 vec2 size=vec2(textureSize(uKanga,0).xy),p=spot.xy*size-.5,i=floor(p),f=p-i;
 vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.+f*f*(3.*f-6.))/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
 vec2 g0=w0+w1,g1=w2+w3,t0=(i-.5+w1/g0)/size,t1=(i+1.5+w3/g1)/size;
 vec2 c=g0.y*(g0.x*textureLod(uKanga,vec3(t0.x,t0.y,spot.z),0.).rg+g1.x*textureLod(uKanga,vec3(t1.x,t0.y,spot.z),0.).rg)
  +g1.y*(g0.x*textureLod(uKanga,vec3(t0.x,t1.y,spot.z),0.).rg+g1.x*textureLod(uKanga,vec3(t1.x,t1.y,spot.z),0.).rg);
 float w=clamp(.33*px*size.x/9.,.03,.5);
 return smoothstep(.5-w,.5+w,c);
}
` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 float d=vR.x,along=vR.y,ad=abs(d),hw=vR.z;
 vec2 cell=floor(vec2(d*1.5,along));float grain=hash21(cell+11.);
 // one cloth is stitched to the next, square by square
 int k=6;float seam=mod(along+(grain-.5)*SEAM+uLap,uLap);for(int i=6;i>0;i--){if(seam<uFrom[i])k=i-1;}
 vec3 spot=vec3(min(ad,hw)/9.,along/uTile,float(k)),dx=vec3(.009,0.,0.),dy=vec3(0.,.0026,0.);
 float px=max(fwidth(d),fwidth(along));
 vec2 thread=texture(uKanga,spot).rg;
 if(px<.02)thread=mix(crisp(spot,px),thread,smoothstep(.01,.02,px));
 vec2 soft=.25*(texture(uKanga,spot+dx,1.6).rg+texture(uKanga,spot-dx,1.6).rg+texture(uKanga,spot+dy,1.6).rg+texture(uKanga,spot-dy,1.6).rg);
 vec2 wide=texture(uKanga,spot,4.6).rg;
 float dot1=max(fwidth(d),fwidth(along))/(9./float(textureSize(uKanga,0).x)),large=smoothstep(.9,.45,dot1);     // dots of the screen per thread of the picture
 if(large>0.){float w=clamp(.45*dot1,.04,.5);thread=mix(thread,smoothstep(.5-w,.5+w,smoothly(spot,0)),large);soft=mix(soft,smoothly(spot,${BLUR}),large);}
 // each shape is a quiet fill with a bright embroidered edge, and a little light spills onto the cloth round it
 vec2 hem=thread*smoothstep(.97,.45,soft),spill=wide*(1.-thread);
 // how wide awake the cloth is here
 float awake=uAwake,front=0.;
 for(int i=0;i<${MOST_CARS};i++){vec3 c=uCars[i];if(c.z<=0.)continue;float x=away(along,c.x),edge=c.y-grain*c.y*.55;
  float a=x>0.?1.-smoothstep(edge-9.,edge,x):exp(x/170.);awake=max(awake,a*c.z);front=max(front,exp(-sq((x-edge+4.)/3.5))*step(20.,c.y));}
 float ring=uRing.y*exp(-sq(away(along,uRing.x)/9.));awake=clamp(awake+ring,0.,1.4);
 float rim=smoothstep(hw-.10,hw,ad)*(1.-.88*smoothstep(hw+.08,hw+.7,ad)),flow=pow(.5+.5*sin((along-uTime*70.)*.10),6.);
 vec3 base=uBase[k],one=uMain[k],two=uSecond[k];
 // the weave itself, for as far as the eye can make out threads
 float near=smoothstep(.05,.008,px),weave=(.94+.12*grain)*(1.+near*.16*(sin(d*70.)*sin(along*70.)));
 float under=gl_FrontFacing?1.:.8;
 diffuseColor.rgb=base*.5*weave;
 gLight=base*weave*(.20+.20*awake);
 gLight+=mix(one*one,one,.25)*thread.r*(.12+.30*awake)+one*(hem.r*(.16+1.15*awake+.9*front)+spill.r*.16*awake);
 gLight+=mix(two*two,two,.25)*thread.g*(.11+.28*awake)+two*(hem.g*(.14+1.*awake+.9*front)+spill.g*.13*awake);
 gLight+=mix(one,vec3(1.,.85,.5),.35)*rim*(.45+.8*flow+.4*awake)+vec3(1.,.72,.30)*ring*.9;
 gLight*=under;`,
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gLight;');
  });
}

/** A rounded rail of light on each side and the hem of the cloth under it, so that the road has an edge from every side. */
function edges(ctx) {
  const { track } = ctx,
    c = { rail: {}, hem: {} };
  for (const s of STRETCHES) {
    c.rail[s.id] = new THREE.Color(s.main).lerp(new THREE.Color(CREAM), 0.35);
    c.hem[s.id] = [new THREE.Color(s.second), new THREE.Color(s.main), new THREE.Color(s.base)];
  }
  // a slim bright bead on top, a darker band under it, and the hem hanging below the road
  const profile = [
    [0.16, 0.02],
    [0.05, 0.46],
    [0.09, 0.58],
    [0.19, 0.6],
    [0.27, 0.5],
    [0.24, 0.05],
    [0.3, -0.3],
    [0.26, -0.75],
    [0.1, -1.1],
    [-0.3, -0.35],
  ];
  const glow = [0.16, 1.1, 1.5, 1.1, 0.2, 0.5, 0.35, 0.3, 0.2];
  const colors = (s, seg, d, h, out) => {
    const id = stretchAt(track, s).id;
    out.copy(seg > 0 && seg < 4 ? c.rail[id] : c.hem[id][seg === 5 ? 0 : seg === 6 ? 1 : 2]);
  };
  for (const [from, to] of PIECES)
    for (const side of [-1, 1]) {
      ctx.ribbon({ name: 'rail', from, to, side, base: 'wall', profile, colors, glow, gloss: 0.3, step: STEP, chunk: CHUNK, cast: false });
    }
}
