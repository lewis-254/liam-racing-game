// The fever trees: yellow trunks that seem to glow, sun falling between them in shafts, impala in the long grass, and a rope walk overhead.
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import { rng } from '../../core/math.js';
import { dryGrass, feverTree } from '../props/flora.js';
import { Herd, SkyFlock } from '../props/fauna.js';
import { PaintKit, prop, structMaterial, place } from '../props/signs.js';
import { crowdOf } from '../props/scenes.js';
import { alive, LEVEL, across, along, beside, within } from './where.js';

const BENCH = 9.02; // control point
const WALK = 8.12; // where the rope walk crosses
/** Brighter than white: the morning shines through these crowns. */
const LEAVES = [
  [1.9, 1.75, 1.05],
  [2.1, 1.75, 0.95],
  [1.7, 1.75, 1.1],
].map(c => new Color(...c));

export async function wood(ctx) {
  const land = ctx.world.terrain,
    dry = (x, z) => (land.heightAt(x, z) > LEVEL + 0.5 ? 1 : 0);
  trees(
    ctx,
    ctx.plant({
      count: { low: 26, medium: 46 }[ctx.quality.tier] || 74,
      seed: 303,
      from: 6.15,
      to: 9.75,
      near: 15,
      far: 110,
      bias: 1.5,
      gap: 7,
      cluster: { size: 42, keep: 0.75 },
      scale: [0.95, 1.5],
      sink: 0.15,
      mask: dry,
      colors: LEAVES,
    }),
    false,
  );
  await ctx.step(0.46);
  avenue(ctx);
  longGrass(ctx);
  const crowd = ropeWalk(ctx, WALK);
  shafts(ctx);
  bench(ctx);

  const ground = (x, z) => ctx.world.terrain.heightAt(x, z),
    herds = [];
  for (const [at, side, past, count, seed] of [
    [7.05, 1, 22, 9, 2],
    [7.75, -1, 20, 10, 5],
    [8.9, -1, 24, 8, 7],
  ]) {
    const p = beside(ctx, at, side, past);
    herds.push(alive(ctx, new Herd({ kind: 'impala', count, area: { x: p.x, z: p.z, r: 13 }, ground, seed, react: true, fx: ctx.fx })));
  }
  const p = beside(ctx, 7.6, 1, 14);
  alive(ctx, new SkyFlock({ kind: 'starling', count: 12, at: [p.x, 14, p.z], r: 26, seed: 6 }));
  return { herds, crowd };
}

/** The old ones beside the road. They lean in from both sides until their crowns touch over it, and the car drives through the stripes of their shadows. */
function avenue(ctx) {
  const r = rng(52),
    { track } = ctx,
    spots = [],
    gap = { low: 24, medium: 17 }[ctx.quality.tier] || 14;
  const start = track.sAt(6.55),
    bench = track.sAt(BENCH),
    walk = track.sAt(WALK);
  along(ctx, 6.55, 9.6, gap, 0, p => {
    const s = start + p.i * gap;
    if (p.side > 0 && Math.abs(track.gap(s, bench)) < 13) return;
    if (Math.abs(track.gap(s, walk)) < 9) return;
    const inside = track.at(s, track.constructor.frame()).kh * p.side > 0.003; // further back there, so that the next bend can be seen
    const past = inside ? r.range(8.5, 11) : r.range(2.6, 4.4),
      slide = r.range(-2.5, 2.5);
    const x = p.x - Math.sin(p.ry) * past + Math.cos(p.ry) * slide,
      z = p.z - Math.cos(p.ry) * past - Math.sin(p.ry) * slide;
    spots.push({
      x,
      y: ctx.world.terrain.heightAt(x, z) - 0.3,
      z,
      ry: p.ry + r.range(-0.45, 0.45),
      rx: inside ? r.range(0.3, 0.38) : r.range(0.24, 0.36),
      s: r.range(1.6, 2.05),
      color: r.pick(LEAVES),
    });
  });
  trees(ctx, spots, true);
}

/** Long yellow grass that stands at the very edge of the road and streams past. */
function longGrass(ctx) {
  const r = rng(88),
    spots = [],
    tones = ['#fff0c8', '#ffffff', '#f3e6b0', '#ffe2a8'];
  const rows = { low: 1, medium: 2 }[ctx.quality.tier] || 3;
  for (let row = 0; row < rows; row++)
    along(ctx, 6.3, 9.75, 1.7, 0.5 + row * 0.9, p => {
      if (r() < 0.25 + 0.35 * Math.sin(p.i * 0.21 + p.side * 2)) return; // in drifts, not in a hedge
      const out = r.range(0, 0.9),
        x = p.x - Math.sin(p.ry) * out,
        z = p.z - Math.cos(p.ry) * out;
      spots.push({
        x,
        y: ctx.world.terrain.heightAt(x, z) - 0.06,
        z,
        ry: r() * 6.28,
        s: r.range(1.1, 1.9),
        sy: r.range(0.9, 1.35),
        color: r.pick(tones),
      });
    });
  ctx.field([dryGrass(0), dryGrass(1), dryGrass(2)], spots, { cell: 90, cast: false, reach: ctx.quality.tier === 'high' ? 1 : 0.6 });
}

/** Fever trees on a list of places. Weaker machines see the simple ones sooner; the big ones beside the road stay sharp for longer. */
function trees(ctx, spots, big) {
  const reach = ({ low: 0.27, medium: 0.45 }[ctx.quality.tier] || 0.55) * (big ? 1.4 : 1);
  ctx.field(
    [0, 1, 2, 3].map(seed => feverTree(seed)),
    spots,
    { cell: 110, reach, cast: big },
  );
}

/** The bird counters' walk: planks and rope between two platforms, high over the road, with people on it. */
function ropeWalk(ctx, at) {
  const c = across(ctx, at),
    L = -c.wl - 3,
    R = c.wr + 3,
    H = 9.2,
    SAG = 1.1,
    k = new PaintKit(),
    people = [];
  const y = x => H - SAG * (1 - ((2 * (x - L)) / (R - L) - 1) ** 2),
    wood = '#a07c56';
  for (const x of [L - 1.4, R + 1.4]) {
    k.paint('#8a6a4a', { gloss: -0.4 });
    for (const dx of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) k.cyl(0.13, 0.19, H + 5.6, { x: x + dx, z, y: -3, seg: 7 });
    k.paint(wood).block(3.4, 0.16, 3.4, { x, y: H - 0.16, b: 0.02 });
    for (const z of [-1.25, 1.25]) k.paint(wood).block(3.2, 0.09, 0.09, { x, y: H + 1, z, b: 0.01 });
    for (let i = 0; i < 9; i++) k.paint(wood).box(0.7, 0.07, 0.09, { x, z: 1.32, y: i * (H / 9) + 0.3 });
  }
  const n = Math.round((R - L) / 0.62);
  for (let i = 0; i < n; i++) {
    const x = L + ((i + 0.5) * (R - L)) / n;
    k.paint(i % 3 ? wood : '#b58f66', { gloss: -0.4 }).box(0.5, 0.07, 1.5, { x, y: y(x) - 0.1 });
  }
  for (const z of [-0.78, 0.78]) {
    k.paint('#e6d6b8')
      .cable([L, H - 0.06, z], [R, H - 0.06, z], SAG, 0.04, { seg: 18 })
      .cable([L, H + 1.05, z], [R, H + 1.05, z], SAG, 0.035, { seg: 18 });
    for (let i = 1; i < 14; i++) {
      const x = L + (i * (R - L)) / 14;
      k.box(0.03, 1.1, 0.03, { x, y: y(x) - 0.04, z });
    }
  }
  k.bunting([L, H + 0.95, 0.82], [R, H + 0.95, 0.82], { sag: SAG + 0.1, size: 0.5, gap: 0.5, colors: ['#ff7e98', '#ffe9d2', '#c9d65b', '#12b5ae'] });
  ctx.add(within(ctx, place(prop([[d => d.add(k), 1e9]], { material: structMaterial({ cloth: true }) }), { x: c.x, y: c.y, z: c.z, ry: c.ry }), 420));

  const cos = Math.cos(c.ry),
    sin = Math.sin(c.ry);
  for (const [x, action] of [
    [-13, 'wave'],
    [-7.4, 'cheer'],
    [-6.4, 'kid'],
    [1.5, 'wave'],
    [3, 'phone'],
    [9, 'wave'],
    [10, 'kid'],
    [15, 'cheer'],
  ]) {
    people.push({ x: c.x + x * cos + 0.3 * sin, y: c.y + y(x) - 0.03, z: c.z - x * sin + 0.3 * cos, ry: c.ry, action });
  }
  return crowdOf(ctx, people, { seed: 8, reach: 200, thin: false, name: 'rope walk', mood: 0.5 });
}

/** A bench under the trees with a lamp on a stick, for whoever is waiting to be picked up. */
function bench(ctx) {
  const draw = far => k => {
    k.paint('#a07c56', { gloss: -0.3 });
    for (const z of [-0.16, 0.06, 0.28]) k.block(2.3, 0.06, 0.18, { y: 0.5, z, b: 0.015 });
    for (const y of [0.78, 1]) k.block(2.3, 0.16, 0.05, { y, z: -0.32, b: 0.015 });
    for (const x of [-0.95, 0.95]) k.paint('#7d5d40').block(0.1, 0.5, 0.6, { x, b: 0.01 }).block(0.1, 0.7, 0.06, { x, y: 0.48, z: -0.36, b: 0.01 });
    k.cyl(0.04, 0.06, 2.7, { x: 1.7, seg: far ? 4 : 7 }).box(0.4, 0.04, 0.04, { x: 1.55, y: 2.6 });
    k.paint('#ffb765', { glow: 1.5 }).ball(0.17, { x: 1.4, y: 2.32, ico: 1, sy: 1.2 });
    if (!far) k.paint('#12b5ae').block(0.6, 0.16, 0.4, { x: -0.7, y: 0.56, b: 0.06 });
  };
  const p = beside(ctx, BENCH, 1, 2.3);
  ctx.add(place(prop([[draw(false), 1e9]], { material: structMaterial() }), p));
}

/** Sunlight standing between the trunks: tall slanting sheets that fade at every edge. */
function shafts(ctx) {
  if (ctx.quality.tier === 'low') return;
  const r = rng(14),
    sun = ctx.v.atmosphere.sunDir,
    flat = Math.hypot(sun[0], sun[2]),
    sx = sun[0] / flat,
    sz = sun[2] / flat,
    pos = [],
    uv = [],
    ix = [];
  along(ctx, 6.5, 9.5, 21, 5, p => {
    if (r() < 0.35) return;
    const w = r.range(1.6, 4.4),
      len = r.range(26, 36),
      rise = 0.62,
      past = r.range(-2, 16),
      ox = -Math.sin(p.ry) * past,
      oz = -Math.cos(p.ry) * past,
      i = pos.length / 3;
    for (const [side, k] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(
        p.x + ox - sz * side * w * 0.5 + sx * k * len * 0.78,
        p.y - 0.6 + k * len * rise,
        p.z + oz + sx * side * w * 0.5 + sz * k * len * 0.78,
      );
      uv.push(side * 0.5 + 0.5, k);
    }
    ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const material = new ShaderMaterial({
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      { uTint: { value: new ctx.THREE.Color('#ffd49a') }, uPower: { value: ctx.variant === 'mist' ? 0.3 : 0.2 } },
    ]),
    defines: { FOG_FADE: 1 },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    fog: true,
    vertexShader: `varying vec2 vUv; varying float vNear;
      #include <fog_pars_vertex>
      void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); vNear = smoothstep(3., 26., -mvPosition.z); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vUv; varying float vNear; uniform vec3 uTint; uniform float uPower;
      #include <fog_pars_fragment>
      void main() { float a = sin(vUv.x * 3.1416); a *= a * smoothstep(0., .22, vUv.y) * smoothstep(1., .45, vUv.y); gl_FragColor = vec4(uTint * a * uPower * vNear, 1.);
      #include <fog_fragment>
      }`,
  });
  const mesh = new Mesh(g, material);
  mesh.name = 'sun shafts';
  ctx.add(mesh);
}
