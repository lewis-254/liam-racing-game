// Paint on the road. The night before a rally people come out with rollers and leftover paint: a start line, boxes for the cars,
// arrows before the bends, and then whatever they feel like writing. One texture, one mesh, one draw call for a whole world.
import * as THREE from 'three';
import { patch, GLSL_NOISE } from '../render/shared.js';
import { Track } from '../track/track.js';
import { quality } from '../core/quality.js';
import { rng } from '../core/math.js';
import { save } from '../core/save.js';
import { bannerTexture, setFanName } from './props/signs.js';

const CHALK = '#fffdf6',
  INK = '#17153b';
/** The tins they have (first, second, third colour), the words they know, and the little pictures they can draw. */
const TINS = {
  pwani: { tins: [CHALK, '#1fc7bd', '#ff7350'], words: ['KARIBU', 'TWENDE', 'HARAKA'], art: ['fish', 'heart', 'seven', 'hopscotch', 'sun', 'pitch'] },
  nyika: { tins: ['#f3e6cf', '#f3e6cf', '#f3e6cf'], words: [], art: [] },
  jiji: { tins: [CHALK, '#ffb21a', '#ff5fa2'], words: ['TWENDE', 'JIJI!', 'HARAKA'], art: ['heart', 'star', 'seven', 'hopscotch', 'sun'] },
  ziwa: { tins: [CHALK, '#ff8fa3', '#3fc1c9'], words: ['KARIBU', 'TWENDE', 'HARAKA'], art: ['fish', 'heart', 'seven', 'sun'] },
  moto: { tins: ['#ffd23a', CHALK, '#ff5a2e'], words: ['MOTO!', 'TWENDE', 'HARAKA'], art: ['flame', 'star', 'seven', 'heart'] },
  kilele: { tins: [CHALK, '#ff5a4a', '#59b8ff'], words: ['JUU!', 'TWENDE', 'HARAKA'], art: ['heart', 'star', 'seven', 'sun'] },
};
const PAVED = new Set(['asphalt', 'cobble']),
  BARE = new Set(['dirt', 'gravel', 'snow']);
/** Metres across and along, for everything that can be painted. Writing is drawn long, because you read it from very low down. */
const SIZE = {
  chequer: [18, 2.4],
  band: [18, 1.7],
  box: [2.9, 5.4],
  bend: [6.4, 7.4],
  slow: [6.6, 9],
  name: [7.4, 9.4],
  word0: [7, 6],
  word1: [7, 6],
  word2: [7, 6],
  seven: [4.4, 6.6],
  heart: [3.6, 5],
  star: [3.8, 5.2],
  sun: [4.6, 6],
  fish: [4.8, 5.4],
  flame: [3.6, 6],
  hopscotch: [2, 9.6],
  pitch: [13, 8],
  ring: [9, 9],
};
const PX = [62, 46]; // pixels per metre, across and along, before it is blown up
/** How much larger things are painted than they were drawn: [across, along]. You see the road from so low down that anything meant to be read has to be stretched, like the writing on real roads. */
const GROW = {
    word0: [1.5, 3.3],
    word1: [1.5, 3.3],
    word2: [1.5, 3.3],
    name: [1.5, 3],
    slow: [1.5, 2.8],
    bend: [1.5, 2.6],
    hopscotch: [1.3, 1.6],
    pitch: [1.15, 1.5],
    ring: [1.15, 1.15],
  },
  OTHERS = [1.4, 2.4];
const grow = art => GROW[art] || OTHERS;
const SHEET = 2048;

/** Where each painting sits on the sheet: rows of equal height, tallest first. */
const CELLS = (() => {
  const cells = {},
    names = Object.keys(SIZE).sort((a, b) => SIZE[b][1] - SIZE[a][1]);
  let x = 0,
    y = 0,
    tall = 0;
  for (const n of names) {
    const w = Math.round(SIZE[n][0] * PX[0]),
      h = Math.round(SIZE[n][1] * PX[1]);
    if (x + w + 16 > SHEET) {
      x = 0;
      y += tall + 16;
      tall = 0;
    }
    cells[n] = { x: x + 8, y: y + 8, w, h };
    x += w + 16;
    tall = Math.max(tall, h);
  }
  cells.height = Math.ceil((y + tall + 16) / 256) * 256;
  return cells;
})();

function drawSheet(c, w, h, { T, star, circ, rays, poly, fonts }, { tins: [a, b, d], words }, name) {
  c.clearRect(0, 0, w, h);
  c.scale(w / SHEET, w / SHEET);
  const on = (cell, fn) => {
    const q = CELLS[cell];
    c.save();
    c.beginPath();
    c.rect(q.x, q.y, q.w, q.h);
    c.clip();
    c.translate(q.x, q.y);
    fn(q.w, q.h);
    c.restore();
  };
  const stroke = (pts, width, color, close) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'butt';
    c.lineJoin = 'miter';
    c.beginPath();
    pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    if (close) c.closePath();
    c.stroke();
  };
  const write = (text, x, y, W, H, o) => T(c, text, x, y, W, H, { font: fonts.TAC, stretch: 9, fill: a, ...o });
  on('chequer', (W, H) => {
    const n = 20,
      q = W / n,
      r = H / 3;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 3; j++) {
        c.fillStyle = (i + j) % 2 ? INK : CHALK;
        c.fillRect(i * q, j * r, q + 1, r + 1);
      }
  });
  on('band', (W, H) => {
    c.fillStyle = b;
    c.fillRect(0, 0, W, H * 0.16);
    c.fillRect(0, H * 0.84, W, H * 0.16);
    const n = 26,
      q = W / n;
    for (let i = 0; i < n; i++) {
      poly(
        c,
        [
          [i * q, H * 0.78],
          [(i + 0.5) * q, H * 0.24],
          [(i + 1) * q, H * 0.78],
        ],
        i % 2 ? d : a,
      );
    }
  });
  on('box', (W, H) =>
    stroke(
      [
        [W * 0.05, H * 0.94],
        [W * 0.05, H * 0.03],
        [W * 0.95, H * 0.03],
        [W * 0.95, H * 0.94],
      ],
      9,
      a,
    ),
  );
  on('bend', (W, H) => {
    // three chevrons pointing left; turned over for the right
    for (let i = 0; i < 3; i++) {
      const x = W * (0.04 + i * 0.31),
        t = W * 0.17;
      poly(
        c,
        [
          [x, H * 0.5],
          [x + W * 0.2, H * 0.04],
          [x + W * 0.2 + t, H * 0.04],
          [x + t, H * 0.5],
          [x + W * 0.2 + t, H * 0.96],
          [x + W * 0.2, H * 0.96],
        ],
        i ? a : d,
      );
    }
  });
  on('slow', (W, H) => {
    write('POLE', W / 2, H * 0.27, W * 0.92, H * 0.42, { block: [5, 7, d] });
    write('POLE', W / 2, H * 0.75, W * 0.92, H * 0.42, { block: [5, 7, d] });
  });
  on('name', (W, H) => {
    write('TWENDE', W / 2, H * 0.2, W * 0.9, H * 0.3, { fill: b });
    write(name, W / 2, H * 0.68, W * 0.94, H * 0.52, { block: [6, 9, d] });
  });
  words.forEach((word, i) =>
    on('word' + i, (W, H) =>
      write(word, W / 2, H / 2, W * 0.94, H * 0.86, { font: i === 1 ? fonts.DAN : fonts.TAC, block: [5, 8, i === 2 ? b : d] }),
    ),
  );
  on('seven', (W, H) => {
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(1, H / W);
    circ(c, 0, 0, W * 0.48, a);
    circ(c, 0, 0, W * 0.4, INK);
    c.restore();
    write('7', W * 0.49, H * 0.5, W * 0.44, H * 0.52, { fill: a });
  });
  on('heart', (W, H) => {
    c.fillStyle = d;
    c.beginPath();
    c.moveTo(W / 2, H * 0.96);
    c.bezierCurveTo(-W * 0.28, H * 0.5, W * 0.08, -H * 0.12, W / 2, H * 0.24);
    c.bezierCurveTo(W * 0.92, -H * 0.12, W * 1.28, H * 0.5, W / 2, H * 0.96);
    c.fill();
  });
  on('star', (W, H) => {
    c.translate(W / 2, H * 0.53);
    c.scale(1, H / W);
    star(c, 0, 0, W * 0.5, b);
    star(c, 0, 0, W * 0.26, a);
  });
  on('sun', (W, H) => {
    c.translate(W / 2, H / 2);
    c.scale(1, H / W);
    rays(c, 0, 0, W * 0.3, W * 0.49, 12, b, 0.5);
    circ(c, 0, 0, W * 0.25, d);
  });
  on('fish', (W, H) => {
    c.translate(W / 2, H / 2);
    c.scale(W / 100, H / 100);
    c.fillStyle = b;
    c.beginPath();
    c.moveTo(-46, 0);
    c.bezierCurveTo(-20, -44, 16, -40, 28, -4);
    c.lineTo(47, -30);
    c.lineTo(47, 30);
    c.lineTo(28, 4);
    c.bezierCurveTo(16, 40, -20, 44, -46, 0);
    c.fill();
    circ(c, -25, -5, 5, INK);
    stroke(
      [
        [-8, -22],
        [-2, 0],
        [-8, 22],
      ],
      5,
      a,
    );
    stroke(
      [
        [8, -18],
        [13, 0],
        [8, 18],
      ],
      5,
      a,
    );
  });
  on('flame', (W, H) => {
    c.translate(W / 2, H / 2);
    c.scale(W / 84, H / 100);
    c.fillStyle = d;
    c.beginPath();
    c.moveTo(0, 48);
    c.bezierCurveTo(-42, 42, -42, 4, -16, -12);
    c.bezierCurveTo(-18, 4, -8, 6, -8, -4);
    c.bezierCurveTo(-10, -26, 4, -40, 14, -48);
    c.bezierCurveTo(10, -26, 42, -10, 36, 18);
    c.bezierCurveTo(34, 40, 18, 48, 0, 48);
    c.fill();
    c.fillStyle = a;
    c.beginPath();
    c.moveTo(2, 42);
    c.bezierCurveTo(-20, 36, -20, 12, -6, 4);
    c.bezierCurveTo(-4, 14, 4, 12, 4, 2);
    c.bezierCurveTo(16, 8, 24, 18, 20, 30);
    c.bezierCurveTo(18, 38, 10, 42, 2, 42);
    c.fill();
  });
  on('hopscotch', (W, H) => {
    // drawn by somebody about seven years old
    const r = H / 8,
      box = (x, i, n) => {
        stroke(
          [
            [x + 4, i * r + 4],
            [x + W / 2 - 4, i * r + 4],
            [x + W / 2 - 4, (i + 1) * r - 3],
            [x + 4, (i + 1) * r - 3],
          ],
          6,
          a,
          true,
        );
        write(String(n), x + W / 4, (i + 0.5) * r, W * 0.22, r * 0.56);
      };
    [
      [W / 4, 7, 1],
      [W / 4, 6, 2],
      [0, 5, 3],
      [W / 2, 5, 4],
      [W / 4, 4, 5],
      [0, 3, 6],
      [W / 2, 3, 7],
      [W / 4, 2, 8],
    ].forEach(q => box(...q));
    c.strokeStyle = b;
    c.lineWidth = 6;
    c.beginPath();
    c.ellipse(W / 2, r * 1.96, W * 0.4, r * 1.7, 0, Math.PI, 0);
    c.stroke();
  });
  on('pitch', (W, H) => {
    // when nobody is racing, this is a football pitch
    stroke(
      [
        [W * 0.02, H * 0.985],
        [W * 0.98, H * 0.985],
      ],
      8,
      CHALK,
    );
    stroke(
      [
        [W * 0.2, H],
        [W * 0.2, H * 0.5],
        [W * 0.8, H * 0.5],
        [W * 0.8, H],
      ],
      8,
      CHALK,
    );
    circ(c, W / 2, H * 0.66, 9, CHALK);
    c.strokeStyle = CHALK;
    c.lineWidth = 8;
    c.beginPath();
    c.ellipse(W / 2, H * 0.66, W * 0.15, H * 0.34, 0, Math.PI * 1.17, Math.PI * 1.83);
    c.stroke();
  });
  on('ring', (W, H) => {
    // somebody has been practising
    for (const [r, t, o] of [
      [0.4, 13, 0.5],
      [0.33, 12, 0.42],
      [0.43, 8, 0.3],
    ]) {
      c.strokeStyle = `rgba(14,12,18,${o})`;
      c.lineWidth = t;
      c.beginPath();
      c.ellipse(W * (0.5 + (t - 11) * 0.012), H * 0.5, W * r, H * r, t, t * 0.7, t * 0.7 + 5.6);
      c.stroke();
    }
  });
}

const material = (map, wear) => {
  const m = new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    depthWrite: false,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
  });
  return patch(m, 'road-paint-v2', s => {
    s.uniforms.uWorn = { value: wear };
    s.vertexShader =
      'attribute float aFade;varying float vFade;varying vec3 vWp;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp=(modelMatrix*vec4(position,1.)).xyz;vFade=aFade;');
    s.fragmentShader =
      `varying float vFade;varying vec3 vWp;uniform float uWet,uWorn;\n${GLSL_NOISE}\n` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
 {vec2 w=vWp.xz;float far=length(vWp-cameraPosition),near=smoothstep(80.,14.,far);float n=vnoise(w*1.05)*.5+mix(.5,vnoise(mat2(.6,.8,-.8,.6)*w*5.7),near)*.34+mix(.5,clamp(.5+(vnoise(mat2(.8,-.6,.6,.8)*w*19.)*.6+vnoise(mat2(.28,.96,-.96,.28)*w*37.)*.4-.5)*2.4,0.,1.),smoothstep(24.,7.,far))*.16;   // old rollers, thin paint, and a year of tyres. The fine grain is soft and lies askew: in square cells it read as large pixels with the car on top of it
 diffuseColor.a*=(1.-uWorn*vFade*smoothstep(.62,.34,n))*(1.-.3*uWet);diffuseColor.rgb*=(.80+.26*n)*mix(1.,.6,uWet);}`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.8,.22,uWet);');
  });
};

/** def.paint = false: this world has no paint on its road. { more: [{ art, at, d, turn, k }], none: [[from, to]] }: things to add, and stretches to leave alone. */
export function roadPaint(world) {
  const { id, track, line, def } = world,
    own = def.paint ?? {},
    tins = TINS[id],
    name = (save.data.name || 'Liam').toUpperCase().slice(0, 12);
  setFanName(name); // the banners in the crowd carry it too
  if (def.paint === false || !tins) return null;
  const { length: L } = track,
    r = rng(id.length * 977 + id.charCodeAt(0)),
    jobs = [],
    f = Track.frame();
  const surface = s => track.surfaceAt(s, 0),
    none = (own.none || []).map(([a, b]) => [track.sAt(a), track.wrap(track.sAt(b) - track.sAt(a))]);
  /** Is this stretch paved, whole, away from ramps, and not painted yet? */
  const free = (s, long, room = 14) => {
    for (let x = -long / 2; x <= long / 2; x += 2) {
      const q = track.wrap(s + x);
      if (!PAVED.has(surface(q)) || track.has('gap', q) || track.has('float', q)) return false;
    }
    for (const p of track.ramps) {
      const g = track.gap(p.s, s);
      if (g > -long / 2 - 16 && g < p.len + long / 2 + 4) return false;
    }
    for (const [a, b] of none) if (track.wrap(s - a) < b) return false;
    return jobs.every(j => Math.abs(track.gap(j.s, s)) > (j.l + long) / 2 + room);
  };
  const paint = (art, s, { d = 0, turn = 0, w = SIZE[art][0] * grow(art)[0], l = SIZE[art][1] * grow(art)[1], k = 1, flip = false, fade = 1 } = {}) =>
    jobs.push({ art, s: track.wrap(s), d, turn, w: w * k, l: l * k, flip, fade });

  // the start: a chequered line, a border on either side of it, and a box for every car
  const at0 = surface(0),
    width = 2 * track.hw[0];
  if (PAVED.has(at0) || BARE.has(at0)) {
    paint('chequer', 0, { w: width, l: SIZE.chequer[1], fade: 0.7 });
    if (PAVED.has(at0)) {
      for (const s of [2.9, -2.9]) paint('band', s, { w: width, l: SIZE.band[1], fade: 0.8 });
    }
    for (let i = 0; i < 8; i++)
      paint('box', -(9 + i * 6.5) + 0.1, { d: (i % 2 ? 1 : -1) * Math.min(3, track.hw[0] * 0.4), w: SIZE.box[0], l: SIZE.box[1], fade: 0.8 });
  }
  // the bends: chevrons just before each one, and a word of advice before the tightest
  const bends = [];
  for (let s = 0, run = null; s < L + 200; s += 4) {
    const q = track.wrap(s),
      k = line.k(q);
    if (Math.abs(k) > 0.0105 && (!run || Math.sign(k) === run.side)) {
      run ||= { from: s, side: Math.sign(k), turn: 0, top: 0 };
      run.turn += Math.abs(k) * 4;
      run.top = Math.max(run.top, Math.abs(k));
    } else if (run) {
      if (run.turn > 0.55 && run.from < L) bends.push(run);
      run = null;
    }
  }
  for (const b of bends) if (free(b.from - 48, 19, 5)) paint('bend', b.from - 48, { flip: b.side > 0, d: -b.side * 0.6 });
  const tight = bends
    .filter(b => b.top > 0.019)
    .sort((x, y) => y.top - x.top)
    .slice(0, 2);
  for (const b of tight) if (free(b.from - 88, 25, 5)) paint('slow', b.from - 88, { turn: r.range(-0.04, 0.04) });
  // the player's own name, twice: as soon as the race is under way, and once more far out on the road where nobody expects it
  if (tins.words.length) {
    for (const s of [30, 36, 44])
      if (free(s, 28, 6)) {
        paint('name', s, { fade: 0.7 });
        break;
      }
    for (let i = 0; i < 40; i++) {
      const s = L * (0.5 + 0.012 * i);
      if (Math.abs(line.k(s)) < 0.006 && free(s, 28)) {
        paint('name', s, { d: r.range(-1.5, 1.5), turn: r.range(-0.04, 0.04), fade: 0.7 });
        break;
      }
    }
  }
  for (const m of own.more || []) paint(m.art, track.sAt(m.at), m);
  // and in between, whatever came to mind
  const ideas = [...tins.words.map((w, i) => 'word' + i), ...tins.art, 'ring'];
  for (let s = 100, i = 0; s < L - 75; s += r.range(38, 86)) {
    const art = ideas[i % ideas.length],
      w = SIZE[art][0] * grow(art)[0],
      l = SIZE[art][1] * grow(art)[1],
      bend = Math.abs(line.k(s));
    if (bend > (art === 'ring' ? 0.03 : 0.008) || !free(s, l)) continue;
    const side = Math.max(0, track.hw[Math.round(track.wrap(s) / track.ds) % track.n] - w / 2 - 1);
    paint(art, s, { d: art === 'hopscotch' ? side * r.pick([-1, 1]) : r.range(-side, side) * 0.6, turn: art === 'pitch' ? 0 : r.range(-0.07, 0.07) });
    i++;
  }
  if (!jobs.length) return null;

  // everything into one mesh that lies on the road
  const pos = [],
    nor = [],
    uv = [],
    fade = [],
    ix = [],
    v = new THREE.Vector3(),
    H = CELLS.height;
  for (const j of jobs) {
    const q = CELLS[j.art],
      n = Math.max(2, Math.ceil(j.l / 1.1)),
      c = Math.cos(j.turn),
      t = Math.sin(j.turn),
      base = pos.length / 3;
    for (let i = 0; i <= n; i++)
      for (const e of [0, 1]) {
        const x = (e - 0.5) * j.w,
          y = (i / n - 0.5) * j.l,
          u = j.flip ? 1 - e : e;
        track.at(track.wrap(j.s + x * t + y * c), f);
        v.copy(f.p)
          .addScaledVector(f.r, j.d + x * c - y * t)
          .addScaledVector(f.u, 0.018);
        pos.push(v.x, v.y, v.z);
        nor.push(f.u.x, f.u.y, f.u.z);
        fade.push(j.fade);
        uv.push((q.x + u * q.w) / SHEET, 1 - (q.y + (1 - i / n) * q.h) / H);
      }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aFade', new THREE.Float32BufferAttribute(fade, 1));
  g.setIndex(ix);
  g.computeBoundingSphere();
  const k = quality.tier === 'low' ? 0.5 : 1,
    map = bannerTexture(SHEET * k, H * k, (c, w, h, tools) => drawSheet(c, w, h, tools, tins, name));
  map.anisotropy = 16;
  const mesh = new THREE.Mesh(g, material(map, BARE.has(at0) ? 0.95 : 0.62));
  mesh.name = 'road paint';
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1; // over the road, under tyre marks and dust
  mesh.userData.jobs = jobs;
  mesh.userData.dispose = () => {
    map.dispose();
    mesh.material.dispose();
  };
  return mesh;
}
