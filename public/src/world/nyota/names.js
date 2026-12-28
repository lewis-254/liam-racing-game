// The names of the six worlds, written across the road in light where each stretch begins. The last one is where you are.
import * as THREE from 'three';
import { Track } from '../../track/track.js';
import { G } from '../../render/shared.js';
import { loadSigns } from '../props/signs.js';
import { TILE } from './kangas.js';
import { STRETCHES } from './lap.js';

// where each name starts (control points): Nyika's stands on the wall of the loop, where it can be read from far off
const PLACES = { pwani: 0.42, nyika: 3.42, jiji: 11.75, ziwa: 15.05, moto: 19.1, kilele: 27.2, nyota: 32.45 };
const WIDE = 12.6,
  LONG = 15,
  ROW = 128,
  ACROSS = 1024;

export async function names(ctx) {
  await loadSigns();
  const { track } = ctx,
    canvas = document.createElement('canvas'),
    count = STRETCHES.length;
  canvas.width = ACROSS;
  canvas.height = ROW * count;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.textBaseline = 'alphabetic';
  STRETCHES.forEach(({ id }, i) => {
    const word = id.toUpperCase();
    c.font = `100px "TD Semi"`;
    const box = c.measureText(word),
      high = box.actualBoundingBoxAscent;
    c.save();
    c.translate(20, ROW * i + ROW - 12);
    c.scale((ACROSS - 40) / box.width, (ROW - 24) / high);
    c.fillText(word, 0, 0);
    c.restore();
  });
  const print = new THREE.CanvasTexture(canvas);
  print.anisotropy = 8;
  const f = Track.frame(),
    tile = track.length / Math.round(track.length / TILE),
    pos = [],
    uv = [],
    tint = [],
    ix = [],
    rows = 10,
    colour = new THREE.Color();
  STRETCHES.forEach(({ id, second }, i) => {
    // centred on the seam between two tiles, where the cloth is quietest
    const s0 = Math.round((track.sAt(PLACES[id]) + LONG / 2) / tile) * tile - LONG / 2;
    colour.set(second).lerp(new THREE.Color('#fff6dc'), 0.55);
    for (let r = 0; r <= rows; r++) {
      const k = r / rows;
      track.at(track.wrap(s0 + k * LONG), f);
      for (const side of [-0.5, 0.5]) {
        const d = side * WIDE;
        pos.push(f.p.x + f.r.x * d + f.u.x * 0.05, f.p.y + f.r.y * d + f.u.y * 0.05, f.p.z + f.r.z * d + f.u.z * 0.05);
        uv.push(side + 0.5, 1 - (i + 1 - k) / count);
        tint.push(colour.r, colour.g, colour.b);
      }
      if (r) {
        const a = i * (rows + 1) * 2 + r * 2;
        ix.push(a - 2, a - 1, a, a - 1, a + 1, a);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 3));
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: { uPrint: { value: print }, uTime: G.uTime },
      vertexShader:
        'attribute vec3 aTint;varying vec2 vU;varying vec3 vC;void main(){vU=uv;vC=aTint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D uPrint;uniform float uTime;varying vec2 vU;varying vec3 vC;
void main(){float a=texture2D(uPrint,vU).a,glow=texture2D(uPrint,vU,3.5).a;float sweep=pow(.5+.5*sin(vU.x*5.-uTime*2.2),12.);
 // the letters stand on a patch of their own shade
 gl_FragColor=vec4(mix(vec3(.05,.015,.16),vC*(1.05+.7*sweep),a),max(a,smoothstep(.05,.6,glow)*.6));}`,
    }),
  );
  m.name = 'names';
  m.userData.ghost = true;
  ctx.add(m);
  ctx.onDispose(() => print.dispose());
}
