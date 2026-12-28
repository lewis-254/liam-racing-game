// Small ones: the cats of the old town (they sit, wash and stroll along walls) and rock hyraxes. Drawn with the shoulder at 1, `scale` makes them their real size.
import * as THREE from 'three';
import { Sculpt } from './fauna_sculpt.js';
import { ao } from './fauna_quads.js';
import { Legs, gait, stand, key, pulse, wave, clamp, lerp, smooth, DEG } from './fauna_gait.js';

const _c = new THREE.Color(),
  mixc = (c, hex, k) => c.lerp(_c.set(hex), clamp(k, 0, 1));
/** quick looks this way and that, held in between */
const glance = (p, list) => {
  const n = list.length,
    x = (p - Math.floor(p)) * n,
    i = Math.floor(x);
  return lerp(list[i], list[(i + 1) % n], smooth(0.8, 1, x - i));
};

// ---------------------------------------------------------------- cat
// a.x 1 = plain. Stripes, socks, bib and muzzle are drawn per pixel; white fur stays white whatever colour the cat is.
const TABBY = /* glsl */ `vec3 marking(vec3 c,vec3 p,vec3 a){if(a.x>.5)return c;float f=-p.z,u=abs(p.x),n=sin(p.y*9.+f*3.)*.35+sin(p.y*17.-f*7.)*.12,m=(vnoise(vec2(f*13.+p.x*5.,p.y*13.))-.5)*.06;
 float s=smoothstep(.25,.75,.5+.5*sin(f*19.+n*4.+u*3.)),b=smoothstep(.60,.78,p.y)*smoothstep(.86,.72,f),back=smoothstep(.05,.02,u)*smoothstep(.9,.97,p.y)*step(f,.6);
 float leg=smoothstep(.62,.5,p.y)*smoothstep(.35,.7,.5+.5*sin(p.y*38.)),brow=smoothstep(.82,.88,f)*smoothstep(1.21,1.26,p.y)*smoothstep(.3,.7,.5+.5*cos(u*62.));
 float cheek=smoothstep(.13,.16,u)*smoothstep(.98,.9,f)*smoothstep(.74,.8,f)*smoothstep(1.02,1.06,p.y)*smoothstep(1.2,1.16,p.y)*smoothstep(.2,.7,.5+.5*sin(p.y*75.+f*16.));
 float w=smoothstep(.012,-.012,p.y-1.135+u*.45+m)*smoothstep(.90,.93,f+m);w=max(w,smoothstep(.10,.085,u+m)*smoothstep(-.012,.012,f-.52-(p.y-.55)*.36+m)*smoothstep(1.10,1.06,p.y)*smoothstep(.47,.53,p.y));w=max(w,smoothstep(.61,.56,p.y+m)*smoothstep(.11,.08,u)*step(.45,p.y));w=max(w,smoothstep(.135,.12,p.y+m));
 c*=mix(vec3(1.),vec3(.40,.34,.30),max(max(s*b,back),max(max(leg,brow),cheek)*.8));return mix(c,c*0.+vec3(.95,.92,.86)*max(c.g,.35)*1.25/max(vTint,vec3(.06)),w);}`;
const cat = {
  scale: 0.25,
  height: 1.45,
  reach: [22, 70, 700],
  look: { marking: TABBY, fuzz: 0.9, rough: 0.92, key: 'cat' },
  habits: { walk: 0.45, run: 3.4, trotAt: 0.9, runAt: 2.2, space: 1.6, half: 0, alarm: 14, flee: 0, turn: 3.5, rest: 0.7, size: [0.9, 1.08] },
  variants: r => ({
    col: [
      [1.05, 0.6, 0.27],
      [0.6, 0.58, 0.56],
      [0.13, 0.12, 0.13],
      [1.12, 1.05, 0.95],
      [0.74, 0.6, 0.45],
    ][Math.floor(r() * 5)],
  }),
  J: {
    spine: [0, 0.8],
    pelvis: [-0.34, 0.84],
    chest: [0.3, 0.8],
    neck: [[0.56, 0.93]],
    head: [0.7, 1.1],
    ear: [0.75, 1.32, 0.12],
    tail: [
      [-0.7, 0.93],
      [-0.88, 0.87],
      [-1.06, 0.77],
      [-1.24, 0.69],
      [-1.42, 0.65],
    ],
    fore: [
      [0.38, 1.0, 0.1],
      [0.58, 0.74, 0.13],
      [0.37, 0.55, 0.13],
      [0.45, 0.2, 0.11],
      [0.46, 0.07, 0.11],
      [0.57, 0, 0.11],
    ],
    hind: [
      [-0.48, 0.88, 0.12],
      [-0.28, 0.58, 0.16],
      [-0.7, 0.3, 0.13],
      [-0.64, 0.07, 0.13],
      [-0.5, 0, 0.13],
    ],
  },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, paintCat),
      n = !lod,
      far = lod === 2;
    S.whole = !far;
    S.loft(
      'trunk',
      'x',
      [
        [-0.76, 0.87, 0.74, 0.05],
        [-0.71, 0.96, 0.63, 0.12],
        [-0.58, 1.01, 0.56, 0.172],
        [-0.38, 1.01, 0.55, 0.188],
        [-0.12, 0.97, 0.53, 0.19],
        [0.14, 0.96, 0.5, 0.188],
        [0.36, 1.0, 0.47, 0.178],
        [0.53, 0.99, 0.5, 0.152],
        [0.66, 0.93, 0.6, 0.105],
        [0.72, 0.86, 0.7, 0.05],
      ],
      { bones: ['pelvis', 'spine', 'chest'], soft: 0.2, cap: 0.08 },
    );
    S.loft(
      'neck',
      'perp',
      [
        [0.4, 0.82, 0.17, 0.2, 0.15],
        [0.56, 0.93, 0.155, 0.17, 0.14],
        [0.72, 1.08, 0.14, 0.15, 0.145],
      ],
      { bones: ['chest', 'neck1', 'head'], soft: 0.1 },
    );
    // round skull, wide cheeks, a face that drops almost straight from brow to a very short muzzle
    S.loft(
      'head',
      'perp',
      [
        [0.62, 1.17, 0.06, 0.07, 0.08],
        [0.67, 1.175, 0.14, 0.13, 0.15],
        [0.76, 1.185, 0.185, 0.165, 0.2],
        [0.85, 1.175, 0.185, 0.165, 0.215],
        [0.92, 1.15, 0.155, 0.145, 0.195],
        [0.97, 1.12, 0.115, 0.115, 0.15],
        [1.01, 1.1, 0.08, 0.092, 0.112],
        [1.05, 1.09, 0.058, 0.07, 0.082],
        [1.072, 1.085, 0.034, 0.042, 0.05],
      ],
      { bones: ['head'], cap: 0.06 },
    );
    S.loft(
      'fore',
      'y',
      [
        [1.0, 0.53, 0.28, 0.05, 0.095],
        [0.86, 0.66, 0.3, 0.075, 0.125],
        [0.72, 0.69, 0.35, 0.08, 0.14],
        [0.6, 0.6, 0.32, 0.066, 0.138],
        [0.5, 0.52, 0.35, 0.053, 0.132],
        [0.36, 0.515, 0.395, 0.046, 0.122],
        [0.22, 0.525, 0.425, 0.043, 0.112],
        [0.12, 0.545, 0.435, 0.048, 0.112],
        [0.05, 0.63, 0.43, 0.068, 0.112],
        [0, 0.655, 0.44, 0.064, 0.112],
      ],
      { mirror: true, bones: ['f#0', 'f#1', 'f#2', 'f#3', 'f#4'], soft: [0, 0.07, 0.06, 0.04, 0.03], cap: 0.05 },
    );
    S.loft(
      'hind',
      'y',
      [
        [1.0, -0.33, -0.6, 0.06, 0.09],
        [0.86, -0.22, -0.7, 0.105, 0.13],
        [0.72, -0.16, -0.73, 0.118, 0.155],
        [0.58, -0.18, -0.67, 0.098, 0.16],
        [0.46, -0.33, -0.69, 0.064, 0.148],
        [0.36, -0.5, -0.755, 0.047, 0.135],
        [0.3, -0.58, -0.77, 0.042, 0.13],
        [0.2, -0.605, -0.72, 0.039, 0.13],
        [0.1, -0.58, -0.69, 0.046, 0.13],
        [0.05, -0.46, -0.69, 0.064, 0.13],
        [0, -0.44, -0.68, 0.06, 0.13],
      ],
      { mirror: true, bones: ['h#0', 'h#1', 'h#2', 'h#3'], soft: [0, 0.08, 0.05, 0.03], cap: 0.05 },
    );
    S.fuse('trunk', 'neck', 0.13).fuse('trunk', 'fore', 0.08).fuse('trunk', 'hind', 0.08).fuse('neck', 'head', 0.1).fuse('neck', 'fore', 0.07);
    const q = [
        [20, 12],
        [9, 8],
        [4, 5],
      ][lod],
      l = [
        [20, 9],
        [9, 6],
        [[1, 4, 9], 4],
      ][lod];
    S.skin('trunk', { rows: q[0], ring: q[1] })
      .skin('neck', { rows: [6, 3, 1][lod], ring: q[1] })
      .skin('head', { rows: [18, 8, 4][lod], ring: [16, 10, 6][lod] })
      .skin('fore', { rows: l[0], ring: l[1] })
      .skin('hind', { rows: l[0], ring: l[1] });
    S.sheet(
      'ear',
      far ? 1 : n ? 5 : 2,
      far ? 1 : n ? 4 : 2,
      (u, v) => {
        const a = (u - 0.5) * 2,
          w = 0.108 * (1 - Math.pow(v, 1.25)) + 0.004;
        return [
          0.75 + 0.02 * v + 0.05 * a * a * (1 - v) - a * w * 0.62,
          1.285 + 0.205 * v - 0.05 * Math.abs(a) * (1 - v),
          0.122 + 0.05 * v + a * w * 0.84,
        ];
      },
      { bones: 'ear#', mirror: true, thick: 0.005 },
    );
    if (!far) {
      const e = S.surface('head', 0.73, 0.5);
      eyeN = e.n;
      S.ball('eye', [-e.p[2] + e.n[2] * 0.017, e.p[1] - e.n[1] * 0.017, e.p[0] - e.n[0] * 0.017], 0.036, {
        bones: 'head',
        seg: n ? 12 : 6,
        rows: n ? 9 : 5,
        mirror: true,
        gloss: 0.9,
      });
      S.ball('nose', [1.074, 1.105, 0], [0.018, 0.018, 0.028], { bones: 'head', seg: 6, rows: 4 });
    }
    if (n)
      for (const s of [1, -1])
        for (const k of [-0.05, 0, 0.05])
          S.tube(
            'whisk',
            [
              [1.04, 1.075 + k * 0.3, 0.06 * s],
              [1.03, 1.08 + k, 0.19 * s],
              [0.99, 1.06 + k * 2.1, 0.31 * s],
            ],
            [0.0035, 0.0012],
            { bones: 'head', sides: 3, seg: 2 },
          );
    S.tube(
      'tail',
      [
        [-0.67, 0.93, 0],
        [-0.88, 0.87, 0],
        [-1.06, 0.77, 0],
        [-1.24, 0.69, 0],
        [-1.42, 0.65, 0],
        [-1.6, 0.66, 0],
      ],
      t => 0.062 * (1 - 0.24 * t) * (1 - 0.6 * smooth(0.94, 1, t)),
      { bones: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], sides: far ? 3 : n ? 8 : 5, seg: far ? 4 : n ? 18 : 8, soft: 'spline', thin: 0.3 },
    );
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig, { recip: false, ks: 0.25 }));
    const tail = (P, base, curl, flick) => {
      for (let i = 0; i < 5; i++) P.rot('tail' + (i + 1), (base[i] || 0) * DEG, (curl[i] || 0) * DEG + (i > 2 ? flick * (i - 2) * 11 * DEG : 0));
    };
    // upright on its haunches, forelegs straight under the chest, tail laid round the side
    const sit = (P, look, nod, flick, br = 0) => {
      P.off('spine', 0, -0.262 + br, 0.02)
        .rot('spine', 50 * DEG)
        .rot('pelvis', 4 * DEG)
        .size('pelvis', 0.84)
        .off('tail1', 0, -0.01, -0.06)
        .rot('chest', -10 * DEG)
        .rot('neck1', (4 + nod * 0.4) * DEG, look * 0.45 * DEG)
        .rot('head', (-46 + nod) * DEG, look * 0.6 * DEG, look * 0.08 * DEG);
      tail(P, [-60, -8, 4, 6, 4], [34, 40, 40, 34, 26], flick);
      P.fk();
      for (const s of [-1, 1]) {
        L.hind(P, s, [0.02, 0, 0.2 * s], 0, 60 * DEG);
        L.fore(P, s, [0.36, 0, 0.075 * s], 0, 0);
      }
    };
    rig.clip('idle', { frames: 120, seconds: 12 }, (p, P) =>
      sit(
        P,
        glance(p, [0, 0, 46, 38, -20, -58, -50, 6]),
        glance(p + 0.1, [0, -5, 4, 0, 8, -8, 0, 0]) - 10 * pulse(p, 0.5, 0.03),
        wave(p * 5) * Math.pow(0.5 + 0.5 * wave(p * 2), 2),
        0.006 * wave(p * 5),
      ),
    );
    // washing: one paw up to the face, head dipping to meet it
    rig.clip('graze', { frames: 100, seconds: 9 }, (p, P) => {
      const on = key(p, [
          [0, 0],
          [0.08, 1],
          [0.62, 1],
          [0.72, 0],
          [1, 0],
        ]),
        lick = wave(p * 11) * on;
      sit(P, -16 * on + (1 - on) * 40 * wave(p * 2), -20 * on + 9 * lick, wave(p * 4) * 0.8, 0);
      L.fore(P, 1, [lerp(0.36, 0.7, on) + 0.02 * lick, lerp(0, 0.74, on) + 0.05 * lick, lerp(0.075, 0.03, on)], -40 * on * DEG, 80 * on * DEG);
    });
    rig.clip('look', { frames: 24, seconds: 1, loop: false }, (p, P) => sit(P, (0.5 - p) * 190, 5, 0));
    const up = { up: [-76, -26, 4, 20, 34], sway: 5 };
    rig.clip(
      'walk',
      { frames: 32, seconds: 0.9, stride: 1.6 },
      gait(L, {
        falls: 'walk',
        S: 1.6,
        dh: 0.62,
        df: 0.62,
        lift: [0.12, 0.12],
        fold: [46, 34],
        bob: [0.012, 0.1, 2],
        roll: [3, 0.25],
        yaw: [4, 0.05],
        narrow: [0.35, 0.4],
        neck: [[-10, 2, 0.1, 2]],
        head: [6, 2, 0.2, 2],
        tail: up,
      }),
    );
    rig.clip(
      'trot',
      { frames: 24, seconds: 0.46, stride: 2.4 },
      gait(L, {
        falls: 'trot',
        S: 2.4,
        dh: 0.42,
        df: 0.42,
        lift: [0.2, 0.2],
        fold: [70, 50],
        bob: [0.03, 0.36, 2],
        narrow: [0.35, 0.4],
        neck: [[-16, 2, 0.4, 2]],
        head: [12, 1, 0.1, 2],
        tail: { up: [10, 6, 4, 0, 0], sway: 8 },
      }),
    );
    rig.clip(
      'gallop',
      { frames: 28, seconds: 0.35, stride: 5 },
      gait(L, {
        falls: 'gallop',
        S: 5,
        dh: 0.2,
        df: 0.2,
        lift: [0.26, 0.26],
        fold: [92, 60],
        bob: [0.08, 0.85],
        pitch: [8, 0.04],
        flex: [22, 0.94, 2],
        narrow: [0.4, 0.5],
        neck: [[-20, 4, 0.9]],
        head: [20, 4, 0.5],
        tail: { up: [-10, -4, 0, 4, 6], sway: 6, bob: 8 },
      }),
    );
  },
};
let eyeN = [0.5, 0.1, -0.8];
function paintCat(v, c) {
  const { part, y, f, ny, t, side: s } = v;
  c.set('#cfc6ba');
  v.a = 0;
  v.b = 1;
  if (part === 'tail') {
    v.a = 1;
    c.multiplyScalar(0.62 + 0.38 * smooth(0.35, 0.65, 0.5 + 0.5 * Math.sin(t * 40)));
    if (t > 0.9) c.multiplyScalar(0.6);
  }
  if (part === 'ear') {
    v.a = 1;
    if (v.nz < -0.2) {
      c.set('#e7b0a2');
      v.a = 0;
      v.b = 0;
    }
  }
  if (part === 'nose') {
    v.a = 1;
    c.set('#d98d84');
    v.gloss = 0.5;
    return;
  }
  if (part === 'whisk') {
    v.a = 1;
    c.set('#ffffff');
    v.gloss = 0.6;
    return;
  }
  if (part === 'eye') {
    v.a = 1;
    v.gloss = 1;
    const k = v.nx * s * eyeN[0] + v.ny * eyeN[1] + v.nz * eyeN[2],
      h = Math.hypot(eyeN[0], eyeN[2]),
      side = (v.nx * s * eyeN[2] - v.nz * eyeN[0]) / h;
    c.set(k > 0.6 && Math.abs(side) < 0.26 ? '#0b0c09' : k > 0.35 ? '#a5a13c' : '#1a1612');
    return;
  }
  ao(v, c, 0.9);
}

// ---------------------------------------------------------------- rock hyrax: a furry loaf with a blunt nose, sunning itself on boulders
// grizzled fur (each hair banded dark and pale), a pale brow, the yellow patch in the middle of the back
const AGOUTI = /* glsl */ `vec3 marking(vec3 c,vec3 p,vec3 a){if(a.x>.5)return c;float f=-p.z;vec2 q=vec2(f*34.-p.y*14.,p.y*52.+p.x*30.);float n=vnoise(q)*.6+vnoise(q*2.3+7.)*.4,k=smoothstep(.9,.3,max(fwidth(q.x),fwidth(q.y)));c*=mix(1.,.55+.9*n,k);
 float d=length(vec2(f+.1,p.x*1.5))+ (n-.5)*.05;c=mix(c,vec3(.62,.36,.10),smoothstep(.085,.05,d)*smoothstep(.7,.85,p.y));float e=length(vec3(f-.965,p.y-.965,abs(p.x)-.125)*vec3(1.,1.4,1.));return mix(c,c*1.3+vec3(.05,.035,.02),smoothstep(.08,.03,e)*.8);}`;
const hyrax = {
  scale: 0.235,
  height: 1.2,
  reach: [22, 70, 600],
  look: { marking: AGOUTI, fuzz: 1, fuzzColor: '#ffdcae', rough: 1, key: 'hyrax' },
  habits: { walk: 0.4, run: 3, trotAt: 0.7, runAt: 1.8, space: 1.5, half: 0, alarm: 26, flee: 12, turn: 5, rest: 0.6, size: [0.82, 1.1] },
  variants: r => {
    const k = r.range(0.82, 1.14);
    return { col: [k, k * 0.98, k * 0.94] };
  },
  J: {
    spine: [0, 0.56],
    pelvis: [-0.38, 0.56],
    chest: [0.34, 0.56],
    neck: [[0.62, 0.7]],
    head: [0.82, 0.84],
    ear: [0.86, 0.98, 0.15],
    tail: [[-0.86, 0.55]],
    fore: [
      [0.4, 0.72, 0.16],
      [0.56, 0.5, 0.2],
      [0.38, 0.34, 0.2],
      [0.45, 0.14, 0.18],
      [0.45, 0.06, 0.18],
      [0.56, 0, 0.18],
    ],
    hind: [
      [-0.52, 0.58, 0.18],
      [-0.34, 0.38, 0.23],
      [-0.68, 0.2, 0.2],
      [-0.62, 0.06, 0.2],
      [-0.48, 0, 0.2],
    ],
  },
  sculpt(rig, lod) {
    const S = new Sculpt(rig, lod, paintHyrax),
      n = !lod,
      far = lod === 2;
    S.loft(
      'trunk',
      'x',
      [
        [-0.92, 0.6, 0.4, 0.07],
        [-0.86, 0.76, 0.26, 0.19],
        [-0.7, 0.9, 0.18, 0.3],
        [-0.45, 0.97, 0.15, 0.35],
        [-0.15, 0.97, 0.15, 0.36],
        [0.15, 0.94, 0.16, 0.34],
        [0.4, 0.92, 0.18, 0.3],
        [0.58, 0.9, 0.26, 0.24],
        [0.7, 0.84, 0.38, 0.15],
        [0.75, 0.74, 0.5, 0.06],
      ],
      { bones: ['pelvis', 'spine', 'chest'], soft: 0.2, cap: 0.08 },
    );
    S.loft(
      'neck',
      'perp',
      [
        [0.42, 0.62, 0.24, 0.26, 0.23],
        [0.62, 0.72, 0.2, 0.22, 0.2],
        [0.8, 0.82, 0.16, 0.18, 0.17],
      ],
      { bones: ['chest', 'neck1', 'head'], soft: 0.1 },
    );
    S.loft(
      'head',
      'perp',
      [
        [0.7, 0.9, 0.06, 0.1, 0.1],
        [0.78, 0.895, 0.14, 0.17, 0.175],
        [0.9, 0.875, 0.165, 0.18, 0.2],
        [1.02, 0.835, 0.135, 0.15, 0.165],
        [1.13, 0.785, 0.1, 0.115, 0.115],
        [1.21, 0.75, 0.075, 0.085, 0.085],
        [1.245, 0.735, 0.04, 0.05, 0.05],
      ],
      { bones: ['head'], cap: 0.06 },
    );
    S.loft(
      'fore',
      'y',
      [
        [0.72, 0.56, 0.28, 0.06, 0.14],
        [0.58, 0.62, 0.3, 0.09, 0.19],
        [0.44, 0.6, 0.31, 0.085, 0.2],
        [0.32, 0.52, 0.34, 0.065, 0.2],
        [0.18, 0.5, 0.39, 0.052, 0.18],
        [0.08, 0.53, 0.38, 0.055, 0.18],
        [0.03, 0.6, 0.38, 0.066, 0.18],
        [0, 0.61, 0.39, 0.062, 0.18],
      ],
      { mirror: true, bones: ['f#0', 'f#1', 'f#2', 'f#3', 'f#4'], soft: [0, 0.05, 0.04, 0.03, 0.02], cap: 0.05 },
    );
    S.loft(
      'hind',
      'y',
      [
        [0.74, -0.34, -0.7, 0.08, 0.15],
        [0.58, -0.24, -0.8, 0.13, 0.2],
        [0.42, -0.22, -0.8, 0.13, 0.23],
        [0.3, -0.34, -0.78, 0.09, 0.22],
        [0.2, -0.54, -0.76, 0.06, 0.2],
        [0.1, -0.56, -0.7, 0.055, 0.2],
        [0.03, -0.42, -0.7, 0.066, 0.2],
        [0, -0.42, -0.69, 0.062, 0.2],
      ],
      { mirror: true, bones: ['h#0', 'h#1', 'h#2', 'h#3'], soft: [0, 0.05, 0.04, 0.02], cap: 0.05 },
    );
    S.fuse('trunk', 'neck', 0.12).fuse('trunk', 'fore', 0.08).fuse('trunk', 'hind', 0.08).fuse('neck', 'head', 0.09).fuse('neck', 'fore', 0.05);
    const q = [
        [18, 14],
        [8, 9],
        [4, 6],
      ][lod],
      l = [
        [14, 8],
        [6, 6],
        [[1, 3, 7], 4],
      ][lod];
    S.skin('trunk', { rows: q[0], ring: q[1] })
      .skin('neck', { rows: [6, 3, 1][lod], ring: q[1] })
      .skin('head', { rows: [14, 6, 3][lod], ring: [12, 8, 5][lod] })
      .skin('fore', { rows: l[0], ring: l[1] })
      .skin('hind', { rows: l[0], ring: l[1] });
    if (!far) {
      S.sheet(
        'ear',
        n ? 5 : 2,
        n ? 3 : 1,
        (u, v) => {
          const a = (u - 0.5) * 2.7;
          return [0.84 + 0.02 * v, 0.985 + Math.cos(a) * 0.085 * v - 0.02, 0.145 + 0.02 * v + Math.sin(a) * 0.075 * (0.45 + 0.55 * v)];
        },
        { bones: 'ear#', mirror: true, thick: 0.012 },
      );
      S.ball('eye', [1.015, 0.905, 0.142], [0.03, 0.032, 0.022], { bones: 'head', seg: n ? 8 : 5, rows: n ? 6 : 3, mirror: true, gloss: 1 });
      S.ball('nose', [1.243, 0.752, 0], [0.022, 0.024, 0.04], { bones: 'head', seg: 6, rows: 4 });
    }
    if (n)
      for (const s of [1, -1])
        for (const k of [-0.05, 0.03])
          S.tube(
            'whisk',
            [
              [1.17, 0.74 + k * 0.4, 0.085 * s],
              [1.14, 0.74 + k * 1.6, 0.26 * s],
            ],
            [0.004, 0.0015],
            { bones: 'head', sides: 3, seg: 1 },
          );
    return S;
  },
  clips(rig) {
    const L = (this.legs = new Legs(rig, { recip: false, ks: 0.25 })),
      ear = (P, a) => {
        for (const s of ['R', 'L']) P.rot('ear' + s, a * DEG);
      };
    const loaf = (P, look, nod, chin, br = 0) => {
      P.off('spine', 0, -0.14 + br, 0)
        .rot('neck1', chin * 0.5 * DEG, look * 0.4 * DEG)
        .rot('head', (chin * 0.5 + nod) * DEG, look * 0.6 * DEG);
      stand(
        L,
        P,
        [
          [0.06, 0.03],
          [0.06, 0.03],
          [-0.04, 0.02],
          [-0.02, 0.02],
        ],
        [0, 0, 0, 0],
      );
    };
    rig.clip('idle', { frames: 110, seconds: 12 }, (p, P) => {
      ear(P, 6 * pulse(p, 0.4, 0.01) - 8 * pulse(p, 0.7, 0.012));
      loaf(P, glance(p, [0, 0, 40, 34, 0, -46, -40, 0]), 3 * wave(p * 2), 4, 0.01 * wave(p * 6));
    });
    rig.clip('graze', { frames: 90, seconds: 7 }, (p, P) => {
      const dip = key(p, [
          [0, 0],
          [0.1, 1],
          [0.45, 1],
          [0.55, 0],
          [1, 0],
        ]),
        chew = wave(p * 24);
      loaf(P, 14 * wave(p * 2), -8 * dip + 2.2 * chew, lerp(4, -30, dip), 0.006 * wave(p * 5));
    });
    // sentry: chest up, forelegs straight
    rig.clip('look', { frames: 24, seconds: 1, loop: false }, (p, P) => {
      ear(P, -8);
      P.off('spine', 0, -0.05, 0)
        .rot('spine', 17 * DEG)
        .size('pelvis', 0.86)
        .rot('chest', -2 * DEG)
        .rot('neck1', 15 * DEG, (0.5 - p) * 70 * DEG)
        .rot('head', -26 * DEG, (0.5 - p) * 100 * DEG);
      stand(L, P, [
        [0.16, 0.02],
        [0.16, 0.02],
        [-0.07, 0],
        [-0.05, 0],
      ]);
    });
    rig.clip(
      'walk',
      { frames: 24, seconds: 0.5, stride: 0.95 },
      gait(L, {
        falls: 'walk',
        S: 0.95,
        dh: 0.6,
        df: 0.6,
        lift: [0.08, 0.08],
        fold: [40, 26],
        bob: [0.012, 0.1, 2],
        roll: [4, 0.25],
        yaw: [5, 0.05],
        neck: [[0, 2, 0.1, 2]],
        head: [0, 2, 0.2, 2],
      }),
    );
    rig.clip(
      'trot',
      { frames: 20, seconds: 0.28, stride: 1.4 },
      gait(L, { falls: 'trot', S: 1.4, dh: 0.42, df: 0.42, lift: [0.13, 0.13], fold: [64, 40], bob: [0.03, 0.36, 2], neck: [[0, 0]], head: [2, 0] }),
    );
    rig.clip(
      'gallop',
      { frames: 24, seconds: 0.25, stride: 2.9 },
      gait(L, {
        falls: 'gallop',
        S: 2.9,
        dh: 0.24,
        df: 0.24,
        lift: [0.17, 0.17],
        fold: [80, 50],
        bob: [0.07, 0.85],
        pitch: [9, 0.04],
        flex: [12, 0.94, 2],
        neck: [[2, 5, 0.9]],
        head: [4, 4, 0.5],
      }),
    );
  },
};
function paintHyrax(v, c) {
  const { part, ny, f, t } = v;
  c.set('#8a6f52');
  mixc(c, '#c9ab82', smooth(0, -0.8, ny) * 0.9);
  mixc(c, '#6b553f', smooth(0.4, 1, ny) * 0.55);
  v.a = part === 'nose' || part === 'eye' || part === 'whisk' || part === 'ear' ? 1 : 0;
  if (part === 'head') {
    mixc(c, '#54422f', smooth(0.75, 0.98, t) * 0.7);
  }
  if (part === 'ear') c.set(v.nz < 0 ? '#a98d74' : '#7a624a');
  if (part === 'nose') {
    c.set('#2b211b');
    v.gloss = 0.5;
    return;
  }
  if (part === 'whisk') {
    c.set('#1d1611');
    return;
  }
  if (part === 'eye') {
    c.set('#120c08');
    return;
  }
  ao(v, c, 0.9);
}

export const SMALL = { cat, hyrax };
