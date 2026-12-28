// The tunnel: the held breath of the lap. Tiled walls, soft lamps, and one long painted kanga down both sides (see mural.js).
import * as THREE from 'three';
import * as B from '../props/structures.js';
import { archPts, prop, structMaterial } from '../props/signs.js';
import { live, roadside } from '../props/scenes.js';
import { patch } from '../../render/shared.js';
import { PANELS, muralTexture } from './mural.js';

export const TUNNEL = { from: 17.62, to: 20.6 };
const HALF = 10.9,
  LAMPS = 18,
  FOOT = 1,
  TOP = 5.4,
  PANEL_LENGTH = (TOP - FOOT) * 8;

/** How bright the wall is s metres into the tunnel: a soft pool under every lamp. */
const pool = s => 0.5 + 0.5 * Math.cos((s / LAMPS) * Math.PI * 2);

export async function tunnel(ctx) {
  const T = ctx.track,
    start = T.sAt(TUNNEL.from),
    end = T.sAt(TUNNEL.to),
    warm = new THREE.Color('#ffc98a');
  lining(ctx, start, warm);
  await ctx.step(0.36);
  mural(ctx, start, end);
  await ctx.step(0.38);
  lamps(ctx, start, end);
  await mouths(ctx);
}

/** Dark tiles at the foot, cream tiles above the painting, a concrete vault. */
function lining(ctx, start, warm) {
  const side = [
    [HALF, -0.8],
    [HALF, FOOT],
    [HALF - 0.18, FOOT],
    [HALF - 0.18, TOP],
    [HALF, TOP],
    [HALF, 5.8],
    [9.8, 7.1],
    [6.8, 7.9],
    [0, 8.2],
  ];
  const profile = [...side.map(([d, h]) => [-d, h]), ...side.slice(0, -1).reverse()],
    n = profile.length - 1;
  const base = ['#3a2a4a', '#ffb45a', '#8a6a5a', '#ffb45a', '#d8c4a4', '#d8c4a4', '#b9a48c', '#8d7c72'].map(c => new THREE.Color(c));
  const half = i => Math.min(i, n - 1 - i);
  ctx.ribbon({
    side: 0,
    base: 'centre',
    ...TUNNEL,
    profile,
    step: 3,
    chunk: 100,
    cast: false,
    name: 'tunnel lining',
    gloss: 0.5,
    colors: (s, i, d, h, c) => {
      const k = half(i),
        trim = k === 1 || k === 3;
      c.copy(base[k]);
      if (!trim) c.multiply(warm).multiplyScalar(0.5 + 0.6 * pool(s - start));
    },
    glow: (s, i) => {
      const k = half(i);
      return k === 1 || k === 3 ? 1.7 : k === 0 ? 0.1 : 0.2 + 0.32 * pool(s - start);
    },
  });
}

/** The painting, lit by the lamps it passes under. The two walls tell the story half a journey apart. */
function mural(ctx, start, end) {
  const map = muralTexture(),
    v = new THREE.Vector3(),
    group = new THREE.Group();
  const material = patch(
    new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.95, vertexColors: true, roughness: 0.38 }),
    'jiji-mural',
    shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;',
      );
    },
  );
  const count = Math.round((end - start) / PANEL_LENGTH),
    long = (end - start) / count,
    STEPS = 12;
  for (const side of [1, -1])
    for (let first = 0; first < count; first += 4) {
      const pos = [],
        uv = [],
        col = [],
        index = [];
      for (let p = first; p < Math.min(count, first + 4); p++) {
        // always painted from left to right as the driver passes: mirrored on the right-hand wall would read backwards
        const row = (p + (side > 0 ? 3 : 0)) % PANELS;
        for (let i = 0; i <= STEPS; i++) {
          const k = i / STEPS,
            s = start + (p + k) * long,
            u = side < 0 ? k : 1 - k,
            light = 0.42 + 0.7 * pool(s - start);
          for (const [h, w] of [
            [FOOT, 0],
            [TOP, 1],
          ]) {
            ctx.track.toWorld(s, side * (HALF - 0.2), h, v);
            pos.push(v.x, v.y, v.z);
            uv.push(u, 1 - (row + 1 - w * 0.996 - 0.002) / PANELS);
            col.push(light, light * 0.97, light * 0.9);
          }
          if (i < STEPS) {
            const a = pos.length / 3 - 2;
            side < 0 ? index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      group.add(new THREE.Mesh(g, material));
    }
  ctx.add(group);
  ctx.onDispose(() => {
    map.dispose();
    material.dispose();
  });
}

/** Long soft lamps in the vault, a pair every eighteen metres. */
function lamps(ctx, start, end) {
  const lamp = prop([
    [
      k => {
        for (const x of [-4.2, 4.2]) {
          k.paint('#3a3440').block(1.1, 0.22, 5.2, { x, y: -0.12, b: 0.06 });
          k.paint('#ffd9a0', { glow: 2.6 }).box(0.7, 0.08, 4.8, { x, y: -0.28 });
        }
      },
      400,
    ],
  ]);
  const at = [];
  for (let s = start + LAMPS; s < end - 4; s += LAMPS) {
    const p = ctx.beside(0, { s, h: 7.95 });
    at.push({ ...p, y: p.y });
  }
  const field = B.plant(lamp, at, { cast: false, receive: false });
  ctx.add(field.group);
  ctx.update((dt, t, info) => field.update(info.cameras));
  ctx.onDispose(() => field.dispose());
}

/** Both ends of the tunnel: the road runs in under a street of houses and comes out from under another. */
async function mouths(ctx) {
  const R = roadside(ctx),
    batch = new B.Batch({ name: 'tunnel mouths', cast: false });
  const front = prop([[k => mouth(k), 400]], { material: structMaterial() });
  const houses = [5, 4, 6, 5, 7].map((storeys, i) => B.midrise({ seed: 300 + i, storeys }));
  for (const [at, turn] of [
    [TUNNEL.from, 0],
    [TUNNEL.to, Math.PI],
  ]) {
    const a = R.across(ctx.track.sAt(at)),
      y = a.y,
      ry = a.ry + turn,
      c = Math.cos(ry),
      q = Math.sin(ry);
    batch.add(front, { x: a.x, y, z: a.z, ry });
    // houses on top, their fronts a little behind the parapet
    let x = -29;
    for (const h of houses) {
      const mid = x + h.dims.w / 2,
        back = -5;
      batch.add(h, { x: a.x + mid * c + back * q, y: y + 10.2, z: a.z - mid * q + back * c, ry });
      x += h.dims.w + 0.4;
      if (x > 27) break;
    }
  }
  live(ctx, batch);
  await ctx.step(0.4);
}

/** The wall round the mouth, facing the driver: plaster, two big kangas, a ring of warm lamps, and a word of welcome. */
function mouth(k) {
  const W = 32,
    TOP_Y = 11.4,
    hole = archPts(0, -1, HALF * 2 - 0.2, 8.9, 'seg', 14);
  k.paint('#b0593a', { gloss: -0.6 }).wall(
    [
      [-W, -4],
      [W, -4],
      [W, TOP_Y],
      [-W, TOP_Y],
    ],
    [hole],
    { deep: 1.2 },
  );
  k.paint('#d9a066', { gloss: -0.6 }).block(W * 2, 0.5, 1.1, { y: TOP_Y - 0.3, z: 0.2, b: 0.1 });
  // the ring of light
  for (const [grow, color, glow] of [
    [0.35, '#ff9a3d', 2.6],
    [0.95, '#8a5cff', 2.2],
  ]) {
    const ring = archPts(0, -1, (HALF + grow) * 2, 8.9 + grow, 'seg', 18);
    for (let i = 1; i < ring.length; i++)
      k.paint(color, { glow }).tube(
        [
          [...ring[i - 1], 0.16],
          [...ring[i], 0.16],
        ],
        0.09,
        { seg: 5 },
      );
  }
  for (const s of [-1, 1]) {
    k.print(s < 0 ? 'kanga:jua' : 'kanga:nyota', 11.4, 7.6, { x: s * 19.4, y: 5.2, z: 0.1, glow: 0.45 });
    k.paint('#3a2a4a', { gloss: -0.3 }).block(12.2, 0.3, 0.5, { x: s * 19.4, y: 1.1, z: 0.2, b: 0.06 });
  }
  k.print('neon:karibu', 7.4, 7.4 / 3.3, { x: 0, y: 9.7, z: 0.5, glow: 1.6 });
}
