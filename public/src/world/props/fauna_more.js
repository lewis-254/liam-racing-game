// More animals on four legs: the Lamu donkey with its load and the horse (both on the zebra's plan with other proportions), and the warthog family.
import * as THREE from 'three';
import { Sculpt } from './fauna_sculpt.js';
import { QUADS, ao } from './fauna_quads.js';
import { Legs, gait, standing, stand, reach, key, pulse, wave, clamp, lerp, smooth, DEG } from './fauna_gait.js';

const _c = new THREE.Color(),
  TAU = Math.PI * 2,
  mixc = (c, hex, k) => c.lerp(_c.set(hex), clamp(k, 0, 1));

/** Other proportions for the zebra drawing. leg: longer (+) or shorter legs, neck, head: scale, wide: barrel, limb: thickness of the legs */
function equid({ leg = 0, neck = 1, head = 1, wide = 1, limb = 1 }) {
  const Y = y => (y < 0.8 ? y * (1 + leg) : y + 0.8 * leg),
    b = [0.5, Y(1.16)],
    body = p => [p[0], Y(p[1]), p[2] * wide],
    nk = p => [b[0] + (p[0] - 0.5) * neck, b[1] + (Y(p[1]) - b[1]) * neck, p[2] * wide],
    H = [1.03, 1.66],
    Hn = nk([...H, 0]),
    hd = p => [Hn[0] + (p[0] - H[0]) * head, Hn[1] + (p[1] - H[1]) * head, p[2] * head];
  const pt = (part, p) => (/ear|eye|nostril|head|jaw|halter/.test(part) ? hd(p) : /mane|neck|collar/.test(part) ? nk(p) : body(p));
  const row = (part, plane, r) => {
    r = r.slice();
    if (plane === 'x') {
      r[1] = Y(r[1]);
      r[2] = Y(r[2]);
      r[3] *= wide;
    } else if (plane === 'y') {
      const m = (r[1] + r[2]) / 2;
      r[0] = Y(r[0]);
      r[1] = m + (r[1] - m) * limb;
      r[2] = m + (r[2] - m) * limb;
      r[3] *= limb;
    } else {
      const k = part === 'head' ? head : neck,
        q = pt(part, [r[0], r[1], 0]);
      r[0] = q[0];
      r[1] = q[1];
      for (const i of [2, 3, 4]) r[i] *= k;
    }
    return r;
  };
  const J0 = QUADS.zebra.J,
    J = {};
  for (const k in J0) {
    const one = p => {
      const q = pt(k, [p[0], p[1], p[2] || 0]);
      return p.length > 2 ? q : q.slice(0, 2);
    };
    J[k] = Array.isArray(J0[k][0]) ? J0[k].map(one) : one(J0[k]);
  }
  return { mold: { pt, row }, J };
}

// ---------------------------------------------------------------- donkey, loaded the Lamu way: two palm baskets over a striped cloth
// drawn per pixel. a.x: 0 coat (dark line down the back, cross on the shoulders), 1 plain, 2 striped cloth (a.y across), 3 palm weave (a.y round, a.z up)
const CROSS = /* glsl */ `vec3 marking(vec3 c,vec3 p,vec3 a){float f=-p.z,u=abs(p.x);
 if(a.x<.5){float w=.013+.004*sin(f*40.),d=smoothstep(w+.007,w-.004,u)*smoothstep(.95,1.1,p.y)*step(f,.62),k=abs(f-.44+(1.2-p.y)*.13)-.012*smoothstep(.82,1.2,p.y)-.003;d=max(d,smoothstep(.006,-.006,k)*smoothstep(.84,.95,p.y)*step(.0,1.35-p.y));return mix(c,vec3(.045,.032,.026),d*.9*step(.86,p.y));}
 if(a.x<1.5)return c;
 if(a.x<2.5){float s=fract(a.y*3.),e=fwidth(a.y*3.)+.01;vec3 r=vec3(.56,.075,.03),w=vec3(.80,.70,.49),t=vec3(.028,.15,.165),o=vec3(.74,.36,.05);vec3 q=mix(r,w,smoothstep(.20,.20+e,s));q=mix(q,r,smoothstep(.34,.34+e,s));q=mix(q,t,smoothstep(.52,.52+e,s));q=mix(q,o,smoothstep(.70,.70+e,s));q=mix(q,w,smoothstep(.84,.84+e,s));q=mix(q,r,smoothstep(.93,.93+e,s));return mix(q,w,smoothstep(.055,.045,min(a.z,1.-a.z)))*(.88+.12*sin(a.y*220.))*c;}
 vec2 q=vec2(a.y*20.,a.z*13.);float ck=mod(floor(q.x)+floor(q.y),2.);vec2 g=abs(fract(q)-.5);float nearf=clamp(1.-(fwidth(q.x)+fwidth(q.y))*.8,0.,1.);float sh=mix(1.,mix(.66,1.,ck)*(1.-.45*smoothstep(.36,.5,max(g.x,g.y))),nearf);vec3 b=c*sh;float band=smoothstep(.02,.0,abs(a.z-.5)-.075)*step(.5,mod(floor(a.y*10.)+floor(a.z*13.),2.)+.4);return mix(b,vec3(.30,.04,.10)*sh,band*.85);}`;
const DONKEY = equid({ leg: -0.07, neck: 0.92, head: 1.14, wide: 0.97, limb: 0.96 });
const donkey = {
  ...QUADS.zebra,
  ...DONKEY,
  scale: 0.82,
  young: null,
  earLen: 1.75,
  maneH: 0.55,
  paint: paintDonkey,
  look: { marking: CROSS, fuzz: 0.8, fuzzColor: '#ffe9cf', rough: 0.95, key: 'donkey' },
  habits: { walk: 1.0, run: 7, trotAt: 1.8, runAt: 5, space: 1.7, half: 0.4, file: true, alarm: 26, flee: 0, rest: 0.5 },
  variants: r => {
    const k = r.range(0.78, 1.12),
      w = r();
    return { hide: w < 0.34 ? 2 : w < 0.5 ? 3 : 0, col: w > 0.8 ? [k * 0.72, k * 0.62, k * 0.56] : [k, k * 0.99, k * 0.97] };
  },
  sculpt(rig, lod) {
    const S = QUADS.zebra.sculpt.call(this, rig, lod),
      n = !lod;
    S.mold = null;
    const Y = y => y - 0.8 * 0.07;
    // cloth and girth
    const hug = (t, a, k) => {
        const q = S.surface('trunk', t, a);
        return [-(q.p[2] + q.n[2] * k), q.p[1] + q.n[1] * k, q.p[0] + q.n[0] * k];
      },
      seen = new Map(),
      cloth = (u, v) => {
        const id = Math.round(u * 1e3) * 1e4 + Math.round(v * 1e3);
        if (!seen.has(id)) seen.set(id, hug(lerp(0.62, 0.36, v), Math.PI / 2 - (u - 0.5) * 2.7, 0.016 + 0.012 * Math.abs(u - 0.5) * 2));
        return seen.get(id);
      };
    S.sheet('cloth', [10, 6, 3][lod], [4, 2, 1][lod], cloth, { bones: ['chest', 'spine'], thick: 0.007, group: 1 });
    if (n)
      S.tube(
        'strap',
        Array.from({ length: 13 }, (_, i) => hug(0.5, (i / 12) * TAU, 0.01)),
        0.011,
        { bones: 'spine', sides: 4, seg: 26, group: 1 },
      );
    // baskets: round-bellied, a rolled rim, heaped with coconuts on one side and mangoes on the other
    for (const s of [1, -1]) {
      const X = 0.475 * s,
        P = 'basket';
      S.tube(
        P,
        [
          [-0.02, Y(0.7), X * 0.97],
          [-0.02, Y(0.8), X * 1.02],
          [-0.02, Y(0.95), X * 1.03],
          [-0.02, Y(1.11), X],
        ],
        t => lerp(0.05, 0.2, Math.sqrt(smooth(-0.02, 0.26, t))) * (1 - 0.1 * smooth(0.6, 0.95, t)) * (t > 0.985 ? 0.1 : 1),
        { bones: 'spine', sides: [14, 8, 5][lod], seg: [11, 5, 3][lod], squash: 0.82, group: 2 },
      );
      if (lod < 2) {
        S.tube(
          'rim',
          Array.from({ length: 13 }, (_, i) => {
            const a = (i / 12) * TAU;
            return [-0.02 + Math.cos(a) * 0.2, Y(1.115), X + Math.sin(a) * 0.165];
          }),
          0.017,
          { bones: 'spine', sides: n ? 5 : 3, seg: n ? 24 : 12, group: 2 },
        );
        const q = n ? 11 : 5;
        for (let i = 0; i < q; i++) {
          const a = i * 2.4,
            d = Math.sqrt(i / q) * 0.15;
          S.ball(
            s > 0 ? 'nut' : 'mango',
            [-0.02 + Math.cos(a) * d, Y(1.13) + 0.055 * (1 - i / q), X + Math.sin(a) * d * 0.8],
            s > 0 ? 0.064 : [0.052, 0.043, 0.045],
            { bones: 'spine', seg: n ? 7 : 4, rows: n ? 5 : 3, group: 2 },
          );
        }
      }
      if (n)
        S.tube(
          'strap',
          [
            [-0.12, Y(1.1), X * 0.98],
            [-0.11, Y(1.31), 0.2 * s],
            [-0.11, Y(1.345), 0],
          ],
          0.011,
          { bones: 'spine', sides: 4, seg: 6, group: 2 },
        ).tube(
          'strap',
          [
            [0.09, Y(1.1), X * 0.98],
            [0.09, Y(1.31), 0.2 * s],
            [0.09, Y(1.345), 0],
          ],
          0.011,
          { bones: 'spine', sides: 4, seg: 6, group: 2 },
        );
    }
    // rope halter
    S.mold = this.mold;
    if (lod < 2) {
      const ring = (c, up, r, w, k = 10) =>
        Array.from({ length: k + 1 }, (_, i) => {
          const a = (i / k) * TAU;
          return [c[0] + up[0] * Math.cos(a) * r, c[1] + up[1] * Math.cos(a) * r, Math.sin(a) * w];
        });
      S.tube('halter', ring([1.265, 1.39], [0.72, 0.69], 0.098, 0.073), 0.0085, { bones: 'head', sides: 4, seg: n ? 18 : 8, group: 1 });
      if (n)
        S.tube(
          'halter',
          [
            [1.255, 1.4, 0.078],
            [1.14, 1.53, 0.104],
            [1.045, 1.665, 0.088],
            [1.0, 1.74, 0],
          ],
          0.0085,
          { bones: 'head', sides: 4, seg: 10, mirror: true, group: 1 },
        );
    }
    return S;
  },
};
/** dun-grey with a pale muzzle, eye-ring and belly, a dark cross on the shoulders */
function paintDonkey(v, c) {
  const { part, f, y, x, ny, t } = v;
  c.set('#9a8c7c');
  v.a = part === 'trunk' || part === 'fore' || part === 'neck' ? 0 : 1;
  const u = Math.abs(x);
  if (part === 'trunk' || part === 'fore' || part === 'hind' || part === 'neck') {
    mixc(c, '#e6dccb', smooth(-0.25, -0.85, ny) * smooth(0.5, 0.8, y) * 0.9);
    if (part !== 'trunk') mixc(c, '#b8ab99', smooth(0.75, 0.3, y) * 0.5);
    if (y < 0.058) c.set('#3b332e');
    else if (part === 'hind' || part === 'fore')
      mixc(c, '#5d5148', 0.5 * smooth(0.03, 0.015, Math.abs(((y * 9.1) % 1) - 0.5) * 0.1) * smooth(0.75, 0.6, y) * smooth(0.3, 0.45, y));
  }
  if (part === 'head') {
    mixc(c, '#efe6d6', smooth(0.6, 0.74, t));
    mixc(c, '#6a5d55', smooth(0.9, 0.98, t) * 0.8);
    mixc(c, '#efe6d6', smooth(0.062, 0.034, Math.hypot(f - EYE[0], y - EYE[1])) * smooth(0.04, 0.06, u));
  }
  if (part === 'ear') {
    v.face < 0 ? c.set('#cdbfae') : c.set('#8d7f70');
    mixc(c, '#2e2622', smooth(0.78, 0.96, t) + 0.5 * smooth(0.38, 0.5, Math.abs(v.u - 0.5)));
  }
  if (part === 'mane') c.set('#3b322d');
  if (part === 'tail') {
    if (t > 0.6) c.set('#362d28');
  }
  if (part === 'eye' || part === 'nostril') {
    c.set('#17110e');
    if (part === 'eye') v.gloss = 1;
    return;
  }
  if (part === 'cloth') {
    c.set('#ffffff');
    v.a = 2;
    v.b = v.u;
    v.mark = v.t;
    v.face < 0 && c.multiplyScalar(0.5);
  }
  if (part === 'basket') {
    c.set('#d3ab69');
    if (t > 0.97) c.multiplyScalar(0.45);
    v.a = 3;
    v.b = v.ang / TAU;
    v.mark = t;
  }
  if (part === 'rim') c.set('#b98d50');
  if (part === 'nut') c.set(v.t < 0.3 ? '#7a9a45' : '#6b8f3e');
  if (part === 'mango') {
    c.set('#f0a52e');
    mixc(c, '#d9542b', smooth(0.2, 0.9, v.nx * 0.5 + 0.5));
    v.gloss = 0.3;
  }
  if (part === 'strap' || part === 'halter') c.set(part === 'halter' ? '#b9553a' : '#8b6a42');
  if (!/cloth|basket|rim|nut|mango|strap|halter|ear/.test(part)) ao(v, c, 0.9);
}
const EYE = DONKEY.mold.pt('eye', [1.128, 1.602, 0.094]);

// ---------------------------------------------------------------- horse (its great use is among the stars)
const horse = {
  ...QUADS.zebra,
  ...equid({ leg: 0.13, neck: 1.17, head: 0.96, wide: 0.95, limb: 0.95 }),
  young: null,
  earLen: 0.8,
  maneH: 1.0,
  paint: paintHorse,
  look: { marking: 'none', fuzz: 0.6, rough: 0.7, key: 'horse' },
  variants: r => {
    const k = r.range(0.7, 1.15);
    return { col: [k, k * r.range(0.85, 1), k * r.range(0.7, 1)] };
  },
};
function paintHorse(v, c) {
  const { part, y, t } = v;
  c.set('#7d4526');
  if (part === 'fore' || part === 'hind') mixc(c, '#1c1310', smooth(0.62, 0.4, y));
  if (part === 'mane' || part === 'tail') c.set('#1a120f');
  if (part === 'head') mixc(c, '#2a1a14', smooth(0.8, 1, t));
  if (part === 'eye' || part === 'nostril') {
    c.set('#120c0a');
    return;
  }
  ao(v, c, 0.9);
}

const WP = [0.5, 0.575],
  WQ = [0.445, 0.575],
  WK = 1.17,
  wart = {
    pt: (part, p) => {
      const [f, y, x = 0] = p;
      if (/head|jaw|ear|eye|nostril|tusk/.test(part) || (part === 'mane' && f > 0.5))
        return [WQ[0] + (f - WP[0]) * WK, WQ[1] + (y - WP[1]) * WK, x * WK];
      if (part === 'fore') return [f - 0.045, y, x];
      if (part === 'hind') return [f + 0.062, y, x];
      return [f * 0.86 + (part === 'mane' ? 0.02 * smooth(0.3, 0.5, f) : 0), y, x * 1.05];
    },
    row: (part, plane, r) => {
      r = r.slice();
      if (plane === 'x') {
        r[0] *= 0.86;
        r[3] *= 1.06;
      } else if (plane === 'y') {
        const d = part === 'fore' ? -0.045 : 0.062;
        r[1] += d;
        r[2] += d;
      } else if (part === 'neck') r[0] = r[0] * 0.86;
      else {
        const q = wart.pt('head', [r[0], r[1]]);
        r[0] = q[0];
        r[1] = q[1];
        const deep = 1 + 0.16 * smooth(0.62, 0.85, r[0]);
        r[2] *= WK * deep;
        r[3] *= WK * deep;
        r[4] *= WK * 1.02;
      }
      return r;
    },
  };
const mapJ = (J, pt) => {
  const o = {};
  for (const k in J) {
    const one = p => {
      const q = pt(k, p);
      return p.length > 2 ? q : q.slice(0, 2);
    };
    o[k] = Array.isArray(J[k][0]) ? J[k].map(one) : one(J[k]);
  }
  return o;
};
// ---------------------------------------------------------------- warthog: big shovel head, tusks, a mane like a broom, the tail goes up when it trots
const WJ = {
  spine: [0, 0.52],
  pelvis: [-0.2, 0.54],
  chest: [0.16, 0.53],
  neck: [[0.3, 0.53]],
  head: [0.5, 0.56],
  jaw: [0.6, 0.47],
  ear: [0.5, 0.665, 0.085],
  tail: [
    [-0.505, 0.6],
    [-0.55, 0.5],
    [-0.56, 0.38],
  ],
  fore: [
    [0.27, 0.63, 0.08],
    [0.4, 0.48, 0.1],
    [0.245, 0.38, 0.11],
    [0.294, 0.2, 0.105],
    [0.291, 0.08, 0.105],
    [0.34, 0, 0.105],
  ],
  hind: [
    [-0.31, 0.5, 0.09],
    [-0.2, 0.36, 0.112],
    [-0.425, 0.215, 0.106],
    [-0.418, 0.08, 0.105],
    [-0.36, 0, 0.105],
  ],
};
const warthog = {
  scale: 1.02,
  J: mapJ(WJ, wart.pt),
  look: { marking: 'none', fuzz: 0.55, rough: 0.95, key: 'warthog' },
  reach: [16, 60, 900],
  young: 'piglet',
  youngShare: 0.55,
  habits: { walk: 0.9, run: 8.5, trotAt: 1.7, runAt: 5.5, space: 1.0, half: 0.3, file: true, alarm: 45, flee: 26, turn: 3.2, weave: 1.2 },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, paintWarthog),
      n = !lod,
      far = lod === 2,
      baby = this.baby;
    S.mold = wart;
    S.loft(
      'trunk',
      'x',
      [
        [-0.53, 0.54, 0.44, 0.02],
        [-0.51, 0.6, 0.37, 0.07],
        [-0.44, 0.655, 0.32, 0.12],
        [-0.32, 0.685, 0.295, 0.15, 0.5, 1.8],
        [-0.15, 0.695, 0.275, 0.165, 0.47, 1.7],
        [0.03, 0.705, 0.265, 0.17, 0.46, 1.7],
        [0.18, 0.725, 0.275, 0.16, 0.45, 1.6],
        [0.3, 0.73, 0.3, 0.14, 0.46, 1.6],
        [0.4, 0.7, 0.34, 0.11, 0.48],
        [0.47, 0.63, 0.42, 0.05],
      ],
      { bones: ['pelvis', 'spine', 'chest'], soft: 0.1, cap: 0.06, scale: 0.6 },
    );
    S.loft(
      'neck',
      'perp',
      [
        [0.28, 0.52, 0.19, 0.2, 0.12],
        [0.42, 0.53, 0.165, 0.18, 0.115],
        [0.54, 0.53, 0.14, 0.15, 0.11],
      ],
      { bones: ['chest', 'neck1', 'head'], soft: 0.06, scale: 0.6 },
    );
    S.loft(
      'head',
      'perp',
      [
        [0.48, 0.615, 0.05, 0.09, 0.07],
        [0.52, 0.59, 0.088, 0.12, 0.105],
        [0.58, 0.55, 0.104, 0.13, 0.126],
        [0.655, 0.5, 0.082, 0.12, 0.13],
        [0.752, 0.438, 0.062, 0.088, 0.098],
        [0.853, 0.373, 0.055, 0.062, 0.084],
        [0.925, 0.327, 0.054, 0.054, 0.076],
        [0.965, 0.302, 0.056, 0.054, 0.07],
        [0.978, 0.294, 0.05, 0.05, 0.062],
      ],
      { bones: ['head'], cap: 0.05, scale: 0.6 },
    );
    S.loft(
      'fore',
      'y',
      [
        [0.66, 0.36, 0.2, 0.04, 0.07],
        [0.56, 0.42, 0.16, 0.06, 0.1],
        [0.46, 0.43, 0.17, 0.065, 0.11],
        [0.38, 0.39, 0.2, 0.055, 0.112],
        [0.31, 0.345, 0.235, 0.042, 0.11],
        [0.24, 0.325, 0.255, 0.032, 0.107],
        [0.19, 0.33, 0.258, 0.032, 0.105],
        [0.14, 0.318, 0.264, 0.025, 0.105],
        [0.085, 0.32, 0.262, 0.026, 0.105],
        [0.045, 0.34, 0.27, 0.028, 0.105],
        [0, 0.362, 0.275, 0.032, 0.105],
      ],
      { mirror: true, bones: ['f#0', 'f#1', 'f#2', 'f#3', 'f#4'], soft: [0, 0.04, 0.035, 0.025, 0.02], cap: 0.03, scale: 0.6 },
    );
    S.loft(
      'hind',
      'y',
      [
        [0.62, -0.2, -0.38, 0.05, 0.07],
        [0.53, -0.15, -0.49, 0.075, 0.1],
        [0.44, -0.15, -0.52, 0.08, 0.112],
        [0.36, -0.2, -0.5, 0.066, 0.115],
        [0.29, -0.28, -0.47, 0.046, 0.11],
        [0.24, -0.34, -0.475, 0.036, 0.108],
        [0.2, -0.375, -0.475, 0.033, 0.106],
        [0.14, -0.39, -0.45, 0.025, 0.105],
        [0.085, -0.385, -0.448, 0.026, 0.105],
        [0.045, -0.362, -0.435, 0.028, 0.105],
        [0, -0.342, -0.432, 0.032, 0.105],
      ],
      { mirror: true, bones: ['h#0', 'h#1', 'h#2', 'h#3'], soft: [0, 0.035, 0.028, 0.02], cap: 0.03, scale: 0.6 },
    );
    S.fuse('trunk', 'neck', 0.07).fuse('trunk', 'fore', 0.035).fuse('trunk', 'hind', 0.04).fuse('neck', 'head', 0.05).fuse('neck', 'fore', 0.03);
    if (!baby)
      S.brush(wart.pt('head', [0.655, 0.505, 0.118]), [0.062, 0.058, 0.085], 0.068).brush(
        wart.pt('head', [0.8, 0.42, 0.08]),
        [0.045, 0.042, 0.06],
        0.034,
      );
    S.brush(wart.pt('head', [0.6, 0.615, 0.1]), 0.05, 0.016).brush(wart.pt('head', [0.73, 0.5, 0.09]), [0.08, 0.05, 0.05], -0.014);
    const q = [
        [20, 12],
        [9, 8],
        [4, 5],
      ][lod],
      h = [
        [22, 14],
        [8, 8],
        [4, 5],
      ][lod],
      l = [
        [22, 8],
        [[0, 2, 4, 6, 8, 10], 5],
        [[1, 4, 10], 4],
      ][lod];
    S.skin('trunk', { rows: q[0], ring: q[1] })
      .skin('neck', { rows: [8, 3, 1][lod], ring: q[1] })
      .skin('head', { rows: h[0], ring: h[1] })
      .skin('fore', { rows: l[0], ring: l[1] })
      .skin('hind', { rows: l[0], ring: l[1] });
    if (!baby && !far) {
      S.ball('eyewart', [0.655, 0.487, 0.15], [0.04, 0.032, 0.052], { bones: 'head', seg: n ? 9 : 5, rows: n ? 7 : 4, mirror: true });
      S.ball('eyewart', [0.79, 0.425, 0.112], [0.026, 0.022, 0.034], { bones: 'head', seg: n ? 8 : 4, rows: n ? 6 : 3, mirror: true });
    }
    if (n) S.ball('nostril', [0.982, 0.305, 0.026], [0.006, 0.015, 0.013], { bones: 'head', seg: 6, rows: 4, mirror: true, rot: -0.5 });
    if (!far) S.ball('eye', [0.585, 0.632, 0.101], [0.016, 0.014, 0.011], { bones: 'head', seg: n ? 7 : 4, rows: n ? 5 : 3, mirror: true, gloss: 1 });
    if (!baby) {
      S.tube(
        'tusk',
        [
          [0.855, 0.345, 0.062],
          [0.89, 0.335, 0.13],
          [0.885, 0.385, 0.178],
          [0.845, 0.455, 0.185],
          [0.8, 0.505, 0.165],
        ],
        t => lerp(0.021, 0.003, Math.pow(t, 1.6)),
        { bones: 'head', sides: [6, 4, 3][lod], seg: [11, 5, 2][lod], mirror: true, gloss: 0.5, thin: 0.4 },
      );
      if (!far)
        S.tube(
          'tusk',
          [
            [0.875, 0.325, 0.06],
            [0.905, 0.335, 0.1],
            [0.9, 0.375, 0.125],
          ],
          [0.012, 0.002],
          { bones: 'head', sides: 4, seg: 5, mirror: true, gloss: 0.5 },
        );
    }
    if (!far)
      S.sheet(
        'ear',
        n ? 4 : 2,
        n ? 5 : 2,
        (u, v) => {
          const w = 0.044 * Math.sin(Math.PI * Math.pow(clamp(v * 0.93 + 0.07, 0, 1), 0.75)) + 0.004,
            a = (u - 0.5) * 2.4 + 0.4;
          return [0.497 - 0.035 * v + (Math.cos(a) - 0.8) * w, 0.655 + v * 0.125, 0.088 + 0.055 * v + Math.sin(a) * w];
        },
        { bones: 'ear#', mirror: true },
      );
    // mane: long hair falling to both sides from the brow to the middle of the back; side whiskers
    const len = baby ? 0.035 : 0.2;
    if (!far)
      for (const s of [1, -1])
        S.sheet(
          'mane',
          n ? 2 : 1,
          n ? 22 : 7,
          (u, v) => {
            const f = lerp(0.56, -0.22, v),
              base = v < 0.12 ? 0.655 + v * 0.3 : v < 0.5 ? 0.72 : 0.715 - (v - 0.5) * 0.05,
              k =
                len *
                Math.sin(Math.PI * Math.min(0.97, 0.26 + v * 0.71)) *
                (n ? 0.72 + 0.42 * Math.abs(Math.sin(v * 39.7) * Math.sin(v * 17.3 + 1)) + 0.16 * (((v * 22 + 0.5) | 0) % 2) : 1);
            return [f - u * u * k * 0.62, base + lerp(0.05, 0.012, smooth(0.4, 1, v)) - 0.85 * u * u * k + u * k * 0.3, s * (0.004 + u * k * 0.74)];
          },
          { bones: ['head', 'neck1', 'chest', 'spine'], thick: 0.002 },
        );
    S.tube(
      'tail',
      [
        [-0.505, 0.6, 0],
        [-0.545, 0.51, 0],
        [-0.558, 0.4, 0],
        [-0.56, 0.29, 0],
      ],
      t => 0.011 * (1 - 0.3 * t) + 0.02 * smooth(0.72, 0.86, t) * (1 - 0.7 * smooth(0.88, 1, t)),
      { bones: ['tail1', 'tail2', 'tail3'], sides: n ? 5 : 3, seg: n ? 9 : 3, thin: 0.6 },
    );
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig)),
      up = [-128, -14, 4];
    standing(rig, L, {
      neckDown: [-34],
      headDown: -16,
      muzzle: wart.pt('head', [0.96, 0.25]).slice(0, 2),
      up: [10],
      headUp: 10,
      split: 0.12,
      drop: 0.02,
      idleNeck: [-6],
      turnShare: [1.4],
      tailUp: -60,
    });
    // grazing on its wrists, rump in the air
    const snout = wart.pt('head', [0.955, 0.255]),
      bow = (k, P, s = 0, u = 0, n = 0) =>
        P.off('spine', 0, -0.125 + 0.05 * u, 0)
          .rot('spine', (-14 + 5 * u) * DEG)
          .rot('neck1', (lerp(30, -30, k) + 16 * u + 2 * n) * DEG, 9 * s * DEG)
          .rot('head', (lerp(16, -16, k) + 14 * u + 4 * n * (1 - u)) * DEG, 7 * s * DEG);
    let kd = 0;
    rig.clip('graze', { frames: 110, seconds: 9 }, (p, P) => {
      if (!kd) {
        kd = reach(P, bow, 'head', snout, 0.012);
        P.reset();
      }
      const s = wave(p * 2),
        up2 = pulse(p, 0.82, 0.05),
        n = 0.5 + 0.5 * wave(p * 11);
      bow(kd, P, s, up2, n);
      P.rot('earR', 0, 16 * pulse(p, 0.2, 0.02) * DEG).rot('earL', 0, -18 * pulse(p, 0.45, 0.02) * DEG);
      for (let i = 1; i < 4; i++) P.rot('tail' + i, 0, 9 * wave(p * 9 - i * 0.15) * DEG);
      stand(L, P, [
        [0.02, 0],
        [-0.05, 0],
        [0, 0],
        [0, 0],
      ]);
      L.kneel(P, 1, [0.4 + 0.02 * s, 0.035, 0.105]);
      L.kneel(P, -1, [0.34 - 0.02 * s, 0.035, -0.105]);
    });
    rig.clip(
      'walk',
      { frames: 28, seconds: 0.72, stride: 0.78 },
      gait(L, {
        falls: 'walk',
        S: 0.78,
        dh: 0.6,
        df: 0.6,
        lift: [0.05, 0.05],
        fold: [46, 0],
        bob: [0.007, 0.1, 2],
        roll: [2, 0.25],
        yaw: [3, 0.05],
        neck: [[-6, 2, 0.1, 2]],
        head: [-2, 2.4, 0.2, 2],
        tail: { sway: 14 },
      }),
    );
    rig.clip(
      'trot',
      { frames: 24, seconds: 0.4, stride: 1.25 },
      gait(L, {
        falls: 'trot',
        S: 1.25,
        dh: 0.4,
        df: 0.4,
        lift: [0.09, 0.08],
        fold: [78, 0],
        bob: [0.014, 0.36, 2],
        neck: [[4, 1.4, 0.4, 2]],
        head: [6, 1.6, 0.1, 2],
        narrow: [0.7, 0.7],
        tail: { up, sway: 3, bob: 2 },
      }),
    );
    rig.clip(
      'gallop',
      { frames: 28, seconds: 0.33, stride: 2.8 },
      gait(L, {
        falls: 'gallop',
        S: 2.8,
        dh: 0.22,
        df: 0.21,
        lift: [0.15, 0.13],
        fold: [98, 6],
        bob: [0.03, 0.85],
        pitch: [5, 0.04],
        flex: [8, 0.94, 2],
        neck: [[-2, 4, 0.9]],
        head: [10, 4, 0.5],
        narrow: [0.5, 0.6],
        tail: { up, sway: 4, bob: 4 },
        ear: [18, 12],
        drag: 0.2,
      }),
    );
  },
};
function paintWarthog(v, c) {
  const { part, f, y, ny, t } = v;
  c.set('#766a61');
  mixc(c, '#a07860', 0.38 * smooth(-0.2, 0.8, ny));
  if (part === 'head') {
    mixc(c, '#6a594e', smooth(0.4, 0.8, t) * 0.5);
    mixc(c, '#8c7568', smooth(0.92, 0.97, t));
  }
  if (part === 'fore' || part === 'hind') {
    mixc(c, '#6b5a4e', smooth(0.4, 0.1, y) * 0.6);
    if (y < 0.04) c.set('#2c2420');
  }
  if (part === 'mane') {
    c.set('#3b2a21').lerp(_c.set('#8d674a'), v.u ** 1.6 * 0.8);
    return;
  }
  if (part === 'tusk') {
    c.set('#f0e6cd').lerp(_c.set('#b09468'), smooth(0.3, 0, t));
    return;
  }
  if (part === 'ear') {
    c.set(v.face < 0 ? '#9a7c6c' : '#6f5d50');
    return;
  }
  if (part === 'tail') {
    if (t > 0.72) c.set('#2b1f19');
    return;
  }
  if (part === 'eyewart') {
    c.set('#6a5b51');
    return;
  }
  if (part === 'eye' || part === 'nostril') {
    c.set('#1a120e');
    return;
  }
  ao(v, c, 0.9);
}
const piglet = { ...warthog, baby: true, scale: 0.46, young: null, youngShare: 0, habits: { ...warthog.habits, walk: 0.7 } };

export const MORE = { donkey, horse, warthog, piglet };
