// The shape of the gorge. Outside the loop the land rises in orange cliffs; inside it falls to the lava.
import * as THREE from 'three';
import { makeNoise, sat, smooth, lerp } from '../../core/math.js';
import { patch } from '../../render/shared.js';
import { LAVA_Y, lavaDistance } from './river.js';

const N = makeNoise(51);
export const NARROWS = { from: 5.6, to: 10 };

// Outside the loop, along the lap: [control point, metres of flat ground, height of the cliff above the road, metres it takes to rise]
// Where the rock is cut (see CUT) the flat ground ends at the foot of the cut face.
const OUTSIDE = [
  [0, 120, 12, 120],
  [1.5, 80, 18, 80],
  [2.3, 5, 26, 20],
  [3, 3.4, 34, 18],
  [4, 3.4, 42, 18],
  [5.2, 3.4, 42, 18],
  [5.7, 9, 38, 14],
  [9.8, 9, 36, 14],
  [10.2, 14, 44, 24],
  [10.6, 64, 54, 28],
  [11, 110, 54, 28],
  [11.8, 112, 58, 28],
  [12.3, 146, 60, 30],
  [12.7, 181, 60, 30],
  [13, 181, 62, 30],
  [13.3, 110, 62, 34],
  [13.65, 56, 62, 34],
  [14.5, 58, 58, 36],
  [16, 34, 54, 30],
  [18.6, 24, 50, 28],
  [19.2, 5, 44, 20],
  [21, 3.4, 36, 18],
  [23, 3.4, 26, 18],
  [24, 20, 12, 50],
  [24.8, 100, 10, 100],
  [26, 120, 12, 120],
];

// Stretches where the outside wall is cut rock in beds (stone.js builds the face, the land only fills in behind it).
export const CUT = [
  [2.2, 5.75],
  [10.15, 23.9],
];
/** 0..1: how much of a cut cliff stands on the outside at control point u. */
export const cutAt = u => Math.max(...CUT.map(([a, b]) => smooth(a - 0.1, a + 0.2, u) * smooth(b + 0.1, b - 0.2, u)));
/** Metres from the outer wall to the foot of the cliff at control point u. */
export const footAt = u => along(OUTSIDE, u)[1];
/** True inside the cut rock, where nothing can grow. */
export const inRock = (u, side, past) => side < 0 && cutAt(u) > 0.5 && past > footAt(u) - 9 && past < footAt(u) + 34;

/** The row of a table at control point u, blended. */
export function along(table, u) {
  for (let i = 1; i < table.length; i++)
    if (u <= table[i][0]) {
      const a = table[i - 1],
        b = table[i],
        t = smooth(0, 1, (u - a[0]) / (b[0] - a[0]));
      return a.map((v, k) => lerp(v, b[k], t));
    }
  return table[table.length - 1];
}

/** Steps in the rock: the slope climbs in ledges of about `tall` metres. */
const ledges = (h, tall, k) => {
  const n = h / tall,
    i = Math.floor(n);
  return lerp(h, (i + smooth(0.35, 0.95, n - i)) * tall, k);
};

/** Control-point position of a track sample. */
export function controlOf(track) {
  const at = new Float32Array(track.n),
    n = track.def.points.length,
    step = 0.02;
  for (let u = 0; u < n; u += step) {
    const a = Math.floor(track.sAt(u) / track.ds),
      b = u + step >= n ? track.n : Math.floor(track.sAt(u + step) / track.ds);
    for (let i = a; i < b && i < track.n; i++) at[i] = u + (step * (i - a)) / Math.max(1, b - a);
  }
  return at;
}

// Places on the inner side of the climb where the ground runs on level for a few metres: room for a tent. [control point, half width]
export const LEDGES = [
  [20.15, 0.16],
  [21.1, 0.17],
  [22.1, 0.16],
  [24.15, 0.16],
];
const ledgeAt = u => Math.max(...LEDGES.map(([at, wide]) => smooth(wide * 1.5, wide, Math.abs(u - at))));

// The channel on the cliff top that feeds the lava fall: [x, z] from the edge backwards, and its floor.
export const SPRING = { from: [1160, -170], to: [1215, -262], y: 56, wide: 15 };
/** Metres from (x, z) to the middle of that channel. */
export function springDistance(x, z, out) {
  const [ax, az] = SPRING.from,
    [bx, bz] = SPRING.to,
    dx = bx - ax,
    dz = bz - az,
    t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
  if (out) out.t = t;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
const _spring = { t: 0 };
/** Unit vector up the channel, away from the fall. */
export const UP = (() => {
  const [ax, az] = SPRING.from,
    [bx, bz] = SPRING.to,
    l = Math.hypot(bx - ax, bz - az);
  return [(bx - ax) / l, (bz - az) / l];
})();
function spring(x, z) {
  const d = springDistance(x, z, _spring);
  return SPRING.y - 1.5 + _spring.t * 9 + Math.max(0, d - SPRING.wide) * 1.8;
}

/** Height of the land as if there were no road. */
export function landHeight(track) {
  const at = controlOf(track);
  return (x, z, q) => {
    const lava = lavaDistance(x, z),
      rough = N.fbm(x * 0.02, z * 0.02, 4),
      far = q.dist > 640,
      u = far ? 0 : at[q.i],
      right = !far && q.side > 0;
    const past = far ? q.dist : q.dist - (right ? track.wr[q.i] : track.wl[q.i]),
      road = far ? 40 : q.y;
    let y;
    if (right) {
      y = LAVA_Y + 5 + Math.min(9, Math.max(0, lava) * 0.06) + rough * 5;
      if (u > 5.5 && u < 10.3) {
        // the ridge between the narrows and the lava
        const wide = lerp(20, 34, smooth(6.8, 7.6, u)),
          k = smooth(5.5, 5.9, u) * smooth(10.3, 9.9, u);
        y = Math.max(y, y + (40 + rough * 12 - y) * k * smooth(wide + 20, wide, past) * smooth(10, 20, past)); // it starts behind the columns
      }
      if (u > 19 && u < 25) y = lerp(y, road - 0.5, ledgeAt(u) * smooth(13, 9, past));
      if (u > 11.9 && u < 16.6) y = lerp(y, Math.max(y, road - 2.2 + rough * 2), smooth(70, 20, past));
    } else {
      const [, flat, high, rise] = along(OUTSIDE, u),
        cut = cutAt(u),
        push = N.fbm(x * 0.013 + 40, z * 0.013, 3) * 16 * (1 - cut);
      const begin = flat + 12 * cut,
        climb = smooth(begin, begin + lerp(rise, 18, cut), past + push * smooth(6, 30, past));
      y = road + ledges(climb * high * (1 + rough * 0.5), 9, 0.75) + rough * 1.6 * smooth(4, 20, past);
      // on both sides of the broken bridge the land lies low, so that the river is in view long before the jump
      const low = smooth(10.3, 10.7, u) * smooth(12.9, 12.4, u) * smooth(flat + 18, flat - 4, past) * smooth(1, 14, past);
      y = lerp(y, Math.min(y, LAVA_Y + 3.4 + Math.max(0, lava) * 0.11 + rough * 3), low);
      y += smooth(90, 420, past) * (14 + N.ridged(x * 0.0042, z * 0.0042) * 62);
    }
    const across = springDistance(x, z, _spring),
      behind = (x - SPRING.from[0]) * UP[0] + (z - SPRING.from[1]) * UP[1];
    const head = smooth(2, 12, behind) * smooth(75, 50, across); // the cliff behind the lava fall is nearly upright
    const shore = lava + N.n2(x * 0.055, z * 0.055) * 4.5 + N.n2(x * 0.16, z * 0.16) * 1.8; // bays and spits, not a canal
    const bank = LAVA_Y - 3 + smooth(-3, 9, shore) * 7.5 + Math.max(0, lava - 5) * (right ? 9 : lerp(1.9, 7, head));
    return Math.min(Math.max(y, head * (62 + rough * 10)), bank, spring(x, z));
  };
}

const C = Object.fromEntries(
  Object.entries({
    ash: '#352b34',
    sand: '#1e191f',
    dust: '#7a5140',
    orange: '#9c5232',
    ochre: '#bd8458',
    wine: '#573040',
    violet: '#54405a',
    basalt: '#2f2833',
    soot: '#17111a',
  }).map(([k, v]) => [k, new THREE.Color(v)]),
);
const BANDS = [C.orange, C.ochre, C.orange, C.wine, C.orange, C.violet, C.ochre, C.wine];
const _a = new THREE.Color();

/** Colour of a cliff at height y: bands of orange, ochre and wine, bent a little. */
export function strata(x, y, z, out) {
  const t = (y + N.fbm(x * 0.008, z * 0.008, 3) * 14 + 200) / 6.5,
    i = Math.floor(t),
    f = smooth(0.7, 1, t - i),
    n = BANDS.length;
  return out.copy(BANDS[i % n]).lerp(BANDS[(i + 1) % n], f);
}

export function landColor(track) {
  const at = controlOf(track);
  return (x, z, y, slope, past, c, q) => {
    const u = q.dist < 640 ? at[q.i] : 0,
      lava = lavaDistance(x, z),
      n = N.fbm(x * 0.03, z * 0.03, 3);
    const high = smooth(20, 44, y + n * 8),
      steep = smooth(0.1, 0.34, slope);
    c.copy(C.ash)
      .lerp(C.sand, smooth(26, 8, y) * 0.8)
      .lerp(C.dust, high * 0.85);
    strata(x, y, z, _a);
    c.lerp(_a, steep * 0.95);
    const inside = smooth(5.2, 6, u) * smooth(10.6, 9.8, u) * smooth(70, 30, past);
    c.lerp(C.basalt, Math.max(inside, 0.0) * 0.9);
    c.lerp(C.soot, smooth(34, 0, lava) * 0.8);
    if (past < 6) c.lerp(C.ash, smooth(6, 0, past) * 0.5);
  };
}

/** Rock that faces the lava catches its light: heat is worked out per vertex, the direction in the shader. */
export function warmGround(terrain) {
  for (const mesh of terrain.group.children) {
    const p = mesh.geometry.attributes.position,
      heat = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) heat[i] = glowAt(p.getX(i), p.getY(i), p.getZ(i));
    mesh.geometry.setAttribute('aHeat', new THREE.BufferAttribute(heat, 1));
  }
  const m = terrain.material,
    before = m.onBeforeCompile;
  patch(m, 'moto-ground', s => {
    before.call(m, s);
    s.vertexShader =
      'attribute float aHeat;varying float vHeat;\n' + s.vertexShader.replace('vec3 transformed=position;', 'vHeat=aHeat;vec3 transformed=position;');
    s.fragmentShader =
      'varying float vHeat;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `float crackle=abs(vnoise(vWp.xz*.16+vnoise(vWp.xz*.5)*.7)-.5)*2.;
       totalEmissiveRadiance+=vec3(3.2,.55,.05)*smoothstep(.09,.0,crackle)*smoothstep(.5,.8,vHeat)*smoothstep(.35,.7,vnoise(vWp.xz*.045))*smoothstep(.75,.95,vUpN);
       totalEmissiveRadiance+=vec3(1.,.2,.035)*vHeat*vHeat*(.95-.72*vUpN)*(.5+1.2*diffuseColor.r)*(.75+.5*vnoise(vWp.xz*.2+vWp.y*.15));`,
      );
  });
}

/** How much lava light reaches a place, 0..1. */
export function glowAt(x, y, z) {
  const lava = lavaDistance(x, z);
  return sat(smooth(70, -6, lava) * smooth(46, -2, y - LAVA_Y));
}
