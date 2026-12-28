// The expressway: fourteen metres up, towers on both sides, roof terraces at the height of the road, the grid under a screen of kanga light.
import * as THREE from 'three';
import * as B from '../props/structures.js';
import { PaintKit, bannerTexture, paintKanga, prop, solid, structMaterial } from '../props/signs.js';
import { crowdOf, expressway, hoardings, live, roadside } from '../props/scenes.js';
import { washing } from '../props/structures_city.js';
import { rect, tank } from '../props/structures_towers.js';
import { TAU } from '../../core/math.js';
import { leanPools } from './lamplight.js';
import { stretchAt } from './parapet.js';
import { STREET_LEVEL } from './plan.js';
import { lightBeams } from './beams.js';
import { noShadow, notInPuddles, plain, sparing, RICH_PUDDLES, onlyNear } from './thrift.js';

const ORANGE = new THREE.Color('#ff8a2a'),
  PURPLE = new THREE.Color('#7a4bff'),
  TEAL = new THREE.Color('#12c5be');

/** The two cloths on the screens: name, three colours, border, field, centre, saying. */
const SCREEN_CLOTHS = [
  ['karibu', '#5b3fd0', '#fffdf6', '#ffb21a', 'tri', 'dots', 'star', 'KARIBU JIJI'],
  ['twende', '#ff7a2a', '#17153b', '#fffdf6', 'leaf', 'star', 'sun', 'TWENDE PAMOJA'],
];

/** The raised road itself, from the ramp out of the tunnel round to the top of the way down. */
export async function raisedRoad(ctx) {
  const raised = await expressway(ctx, { from: 21, to: 8, gantries: [0.36, 0.56, 0.76], boards: [0.42, 0.6, 0.86] });
  plain(raised.parts, { mirror: RICH_PUDDLES });
  noShadow(leanPools(ctx, raised.lamps).group);
  // a line of light along both parapets that changes colour as you go: it draws the bend long before you reach it
  const colour = (s, i, d, h, c) => {
    const k = stretchAt(ctx, s);
    c.copy([ORANGE, PURPLE, TEAL][Math.floor(k)]).lerp([PURPLE, TEAL, ORANGE][Math.floor(k)], Math.max(0, (k % 1) * 4 - 3));
  };
  const lines = [
    [21, 8, -0.1, 0.56, 0.72],
    [8, 9.2, -0.05, 0.76, 0.9],
    [17, 17.6, -0.05, 0.76, 0.9],
    [20.62, 21, -0.05, 0.76, 0.9],
  ];
  for (const [from, to, d, low, top] of lines)
    for (const side of [1, -1]) {
      noShadow(
        ctx.ribbon({
          side,
          from,
          to,
          profile: [
            [d, top],
            [d, low],
          ],
          colors: colour,
          glow: 2.4,
          step: 6,
          chunk: 700,
          name: 'parapet light',
        }),
      );
    }
  // painted boards along the start, where the crowd is, and at the mouth of the long curve
  for (const [from, to] of [
    [23.45, 0.75],
    [3.3, 4.2],
  ])
    await hoardings(ctx, { from, to, seed: Math.round(from), y: 0.02, h: 0.5, len: 1.9, past: -0.42, fill: 0.75 });
}

/** The start line. */
export function startGate(ctx) {
  const gate = new B.StartGate({ world: 'jiji', width: 23.4 }),
    at = ctx.beside(0, { s: 0 });
  gate.group.position.set(at.x, at.y, at.z);
  gate.group.rotation.y = at.ry;
  onlyNear(ctx, ctx.add(noShadow(gate.group)), at, 520);
  ctx.update((dt, time) => gate.update(dt, time));
  ctx.on('race:light', ({ n }) => gate.setLights(n));
  ctx.on('race:go', () => gate.setLights(0));
  ctx.on('race:final-lap', () => gate.showFinish(true));
  ctx.on('race:gate', ({ finish }) => gate.showFinish(finish));
  ctx.onDispose(() => gate.dispose());
}

/** The jump: lines of light up both edges and arrows on the slope, so that a child sees at once what it is for. */
export function rampLights(ctx) {
  const v = new THREE.Vector3(),
    k = new PaintKit();
  for (const { s, d, w, len, h } of ctx.track.ramps) {
    const on = (x, side, up = 0.05) => ctx.track.toWorld(s + x * len, d + (side * w) / 2, h * Math.pow(x, 1.4) + up, v).toArray();
    k.paint('#ff9a3d', { glow: 2.6 });
    for (const side of [-1, 1])
      k.tube(
        [0, 0.2, 0.4, 0.6, 0.8, 1].map(x => on(x, side * 0.985, 0.07)),
        0.07,
        { seg: 5 },
      );
    k.tube(
      [-1, -0.5, 0, 0.5, 1].map(q => on(1, q * 0.985, 0.07)),
      0.07,
      { seg: 5 },
    );
    k.paint('#12d8d0', { glow: 2.2 });
    for (const x of [0.16, 0.42, 0.68])
      for (const side of [-1, 1]) k.quad(on(x + 0.1, 0), on(x, side * 0.62), on(x + 0.09, side * 0.62), on(x + 0.2, 0), { two: true });
  }
  ctx.add(solid(k.build(), structMaterial(), { cast: false, receive: false })).name = 'ramp lights';
}

/** Screens of moving kanga cloth, made of light, hung across the road: one over the grid, one where the long curve begins to open. */
export function kangaScreens(ctx) {
  const WIDE = 21,
    HIGH = 3.4;
  const cloths = bannerTexture(1536, 512, (c, w, h) =>
    SCREEN_CLOTHS.forEach((cloth, i) => {
      c.save();
      c.translate(0, (i * h) / 2);
      paintKanga(c, w, h / 2, cloth);
      c.restore();
    }),
  );
  cloths.wrapS = THREE.RepeatWrapping;
  const uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uCloth: { value: cloths }, uNow: { value: 0 }, uHorn: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: `varying vec2 vUv; #include <fog_pars_vertex>
      void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
      }`.replace(/; #include/g, ';\n#include'),
    fragmentShader: `uniform sampler2D uCloth; uniform float uNow, uHorn; varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        // one cloth slides over into the other every six seconds
        float t = uNow / 6., wipe = smoothstep(.82, 1., fract(t)), which = mod(floor(t) + step(vUv.x, wipe), 2.);
        vec3 c = texture2D(uCloth, vec2(vUv.x + uNow * .02, (vUv.y + which) * .5)).rgb;
        vec2 dots = fract(vUv * vec2(210., 34.)) - .5; float lod = clamp(fwidth(vUv.x) * 210. - .3, 0., 1.);
        c *= mix(smoothstep(.62, .3, length(dots)) * 1.5, .8, lod);
        c *= 1.5 + uHorn * 1.4 * step(.5, fract(vUv.x * 4. - uNow * 2.));
        gl_FragColor = vec4(c, 1.);
        #include <fog_fragment>
      }`,
  });
  const frame = new PaintKit(),
    X = 12.3,
    LOW = 7.2;
  for (const s of [-1, 1]) {
    frame.paint('#3a3654', { gloss: 0.4 }).block(0.7, LOW + HIGH + 1.2, 0.9, { x: s * X, y: -0.4, b: 0.08 });
    frame.paint('#ff9a3d', { glow: 2.2 }).box(0.12, LOW + HIGH - 0.4, 0.12, { x: s * (X - 0.38), y: (LOW + HIGH) / 2, z: 0.46 });
  }
  frame.paint('#23203a', { gloss: 0.3 }).block(X * 2, HIGH + 0.5, 0.5, { y: LOW - 0.25, z: -0.35, b: 0.08 });
  frame.paint('#3a3654', { gloss: 0.4 }).block(X * 2 + 1.6, 0.4, 1.1, { y: LOW + HIGH + 0.25, b: 0.08 });
  const body = frame.build(),
    glass = new THREE.PlaneGeometry(WIDE, HIGH).translate(0, LOW + HIGH / 2, 0);
  for (const s of [ctx.track.length - 38, ctx.track.sAt(3.55)]) {
    const at = ctx.beside(0, { s }),
      group = new THREE.Group();
    group.add(solid(body, structMaterial(), { cast: false }), new THREE.Mesh(glass, material));
    group.position.set(at.x, at.y, at.z);
    group.rotation.y = at.ry;
    ctx.add(group);
  }
  ctx.update((dt, time) => {
    uniforms.uNow.value = time;
    uniforms.uHorn.value = Math.max(0, uniforms.uHorn.value - dt);
  });
  ctx.on('car:horn', () => {
    uniforms.uHorn.value = 1;
  });
  ctx.onDispose(() => {
    cloths.dispose();
    material.dispose();
  });
}

/** A house whose flat roof lies just below the road, so that you drive past other people's evening. kind: 'bar' | 'washing' | 'garden'. high: street to roof. */
function terrace({ high, kind, seed }) {
  const W = 21,
    D = 11,
    colour = ['#b5533a', '#3f7f86', '#c98a3a', '#7a5a8a'][seed % 4];
  const p = prop(
    [0, 1].map(lod => [
      k => {
        const P = rect(W, D);
        k.paint(colour, { gloss: -0.7, tint: 1 }).tower(P, 0, high, 'punch', { seed, storey: 3.2 });
        k.paint('#8a7f78', { gloss: -0.6 }).box(W, 0.12, D, { y: high + 0.06, z: -D / 2 });
        // parapet: low towards the road, higher behind
        k.paint('#d8c8b0', { gloss: -0.5 })
          .block(W, 0.5, 0.2, { y: high, z: -0.1, b: 0.04 })
          .block(0.2, 0.8, D, { x: -W / 2 + 0.1, y: high, z: -D / 2, b: 0.04 })
          .block(0.2, 0.8, D, { x: W / 2 - 0.1, y: high, z: -D / 2, b: 0.04 });
        k.block(W, 2.6, 0.25, { y: high, z: -D + 0.15, b: 0.04 });
        // four posts and strings of bulbs between them
        const y = high + 3.3,
          posts = [
            [-W / 2 + 0.4, -0.4],
            [W / 2 - 0.4, -0.4],
            [W / 2 - 0.4, -D + 0.5],
            [-W / 2 + 0.4, -D + 0.5],
          ];
        k.paint('#2a2632');
        for (const [x, z] of posts) k.box(0.09, 3.3, 0.09, { x, y: high + 1.65, z });
        const strings = [
          [0, 1],
          [0, 2],
          [1, 3],
        ];
        for (const [a, b] of strings) {
          const A = [posts[a][0], y, posts[a][1]],
            Z = [posts[b][0], y, posts[b][1]],
            n = lod ? 9 : 17;
          k.paint('#2a2632').cable(A, Z, 0.7, 0.018, { seg: 6 });
          for (let i = 1; i < n; i++) {
            const t = i / n;
            k.paint(['#ffd9a0', '#ff9a5a', '#ffe9b0', '#ff7ab0'][kind === 'bar' ? i % 4 : 0], { glow: 5 }).ball(lod ? 0.13 : 0.1, {
              x: A[0] + (Z[0] - A[0]) * t,
              y: y - 2.8 * t * (1 - t) - 0.08,
              z: A[2] + (Z[2] - A[2]) * t,
              ico: 0,
            });
          }
        }
        if (kind === 'bar') {
          k.paint('#4a2f5a').block(7, 1.1, 0.8, { x: -5, y: high, z: -D + 2, b: 0.06 });
          k.print('kikoi', 6.8, 0.9, { x: -5, y: high + 0.55, z: -D + 2.42, glow: 0.5 });
          k.print('neon:' + ['muziki', 'karibu', 'chapo'][seed % 3], 5.4, 0, { x: 3.6, y: high + 1.75, z: -D + 0.34, glow: 1.8 });
          for (const [x, c] of [
            [-6.5, '#e0301f'],
            [1.2, '#ffb21a'],
            [7.2, '#12b5ae'],
          ]) {
            k.paint('#3a3038')
              .cyl(0.04, 0.04, 2.3, { x, y: high + 1.15, z: -4.6, seg: 5 })
              .cyl(0.55, 0.5, 0.06, { x, y: high + 0.8, z: -4.6, seg: 10 });
            k.paint(c, { glow: 0.25 }).cone(1.5, 0.55, { x, y: high + 2.35, z: -4.6, seg: 8 });
          }
        } else if (kind === 'washing' && !lod) {
          const r = { range: (a, b) => a + (((b - a) * (((Math.sin(++n * 12.9898) * 43758.5453) % 1) + 1)) % 1), pick: l => l[++n % l.length] };
          let n = seed;
          for (const z of [-3.2, -5.6]) washing(k, [-W / 2 + 0.8, high + 2.3, z], [3.4, high + 2.3, z], r, 9);
        } else if (kind === 'garden') {
          for (let i = 0; i < 7; i++) {
            const x = -8.6 + i * 2.8,
              tall = 0.8 + ((i * 7) % 5) * 0.22;
            k.paint(['#c2451e', '#2f6f9a', '#8a7f78'][i % 3], { gloss: -0.4 }).cyl(0.42, 0.32, 0.6, { x, y: high + 0.4, z: -1.1, seg: 8 });
            k.paint(['#3f7f4a', '#5a8f3a', '#2f6d4b'][i % 3], { sway: 0.3 }).ball(0.62, {
              x,
              y: high + 0.75 + tall * 0.4,
              z: -1.1,
              s: [1, tall, 1],
              ico: 1,
            });
          }
        }
        if (kind !== 'bar') {
          tank(k, 7.6, high + 0.1, -7.6, 1.15, null, lod);
          tank(k, 5.4, high + 0.1, -8.2, 1, null, lod);
        }
      },
      [140, 900][lod],
    ]),
    { material: structMaterial({ facade: true }), dims: { w: W, h: high + 4, d: D } },
  );
  // where people stand: along the front rail, and in twos and threes behind
  p.spots = Array.from({ length: 22 }, (_, i) => ({
    x: -9.5 + i * 0.9,
    y: high + 0.12,
    z: i % 3 ? -0.75 : -1.7,
    action: i % 9 === 4 ? 'phone' : undefined,
  }));
  for (let i = 0; i < 9; i++) p.spots.push({ x: -8 + i * 1.9, y: high + 0.12, z: -4 - ((i * 5) % 4), action: 'idle' });
  return p;
}

/** Roof terraces beside the road, with people on them. [control point, side, kind] */
const TERRACES = [
  [23.62, 1, 'bar'],
  [23.62, -1, 'garden'],
  [23.88, 1, 'washing'],
  [23.88, -1, 'bar'],
  [0.18, 1, 'garden'],
  [0.18, -1, 'bar'],
  [1.78, 1, 'bar'],
  [2.95, 1, 'washing'],
  [3.95, 1, 'bar'],
  [4.12, -1, 'garden'],
  [4.42, 1, 'garden'],
  [5.02, 1, 'washing'],
  [5.3, -1, 'bar'],
  [6.2, 1, 'washing'],
  [6.62, 1, 'bar'],
];

export async function terraces(ctx) {
  const R = roadside(ctx),
    batch = new B.Batch({ name: 'roof terraces', cast: false }),
    people = [],
    wet = ctx.variant === 'rain',
    footprints = [],
    floors = [],
    r = ctx.rng(31),
    frame = ctx.track.constructor.frame();
  for (const [i, [at, side, kind]] of TERRACES.entries()) {
    const s = ctx.track.sAt(at),
      spot = R.stand(s, side, 21, 1.5);
    // a banked bend lowers the inside wall: the roof must stay below it, or its blank side shows
    ctx.track.at(s, frame);
    const tilt = Math.min(0, side * (side > 0 ? frame.wr : frame.wl) * frame.r.y);
    const high = Math.round((spot.y + tilt - STREET_LEVEL - 0.35) * 10) / 10,
      p = terrace({ high, kind, seed: i });
    batch.add(p, { x: spot.x, y: STREET_LEVEL, z: spot.z, ry: spot.ry });
    floors.push({
      x: spot.x + spot.ox * 5.4,
      y: STREET_LEVEL + high + 0.14,
      z: spot.z + spot.oz * 5.4,
      ry: spot.ry,
      w: 25,
      l: 14,
      color: ['#ffa850', '#ff8f6a', '#ffbf70'][i % 3],
      power: 0.8,
    });
    footprints.push({ x: spot.x + spot.ox * 6, z: spot.z + spot.oz * 6, r: 11 });
    const c = Math.cos(spot.ry),
      q = Math.sin(spot.ry),
      busy = at < 1 || at > 23 ? 1 : 0.6;
    for (const o of p.spots)
      if (r() < busy) {
        const umbrella = wet && r() < 0.45;
        people.push({
          x: spot.x + o.x * c + o.z * q,
          y: STREET_LEVEL + o.y,
          z: spot.z - o.x * q + o.z * c,
          ry: spot.ry + r.range(-0.3, 0.3),
          action: umbrella ? 'umbrella' : o.action,
        });
      }
    if (i % 4 === 3) await ctx.step(0.4);
  }
  plain(live(ctx, batch), { mirror: RICH_PUDDLES });
  // the warm light of the bulbs on every roof
  const glow = new B.LightPools(floors);
  notInPuddles(ctx.add(glow.mesh));
  ctx.onDispose(() => glow.dispose());
  const crowd = sparing(crowdOf(ctx, people, { seed: 7, name: 'terrace crowd', mood: 0.5 }), 9, 26, 170);
  ctx.on('car:horn', () => {
    crowd.excitement(1);
    setTimeout(() => crowd.excitement(0.5), 2600);
  });
  return footprints;
}

/** The round tower turns two long beams over the city like a lighthouse: the thing you look at all the way down the start straight. */
export function beacon(ctx, [x, y, z]) {
  const beams = lightBeams(ctx, 2, { length: 320, narrow: 1.5, wide: 15, power: 0.22, name: 'beacon' });
  const lamp = { x, y, z },
    way = { x: 0, y: -0.04, z: 0 };
  ctx.update((dt, time) => {
    for (let i = 0; i < 2; i++) {
      const turn = time * 0.5 + i * Math.PI;
      way.x = Math.sin(turn);
      way.z = Math.cos(turn);
      beams.aim(i, lamp, way, '#ffe2b0');
    }
    beams.done();
  });
}

/** Slow beams from the roofs of the tallest towers, sweeping the cloud. */
export function searchlights(ctx, from) {
  const beam = new THREE.CylinderGeometry(9, 0.5, 420, 12, 1, true).translate(0, 210, 0),
    uniforms = { uTint: { value: new THREE.Color('#b9a4ff') } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying float vUp, vEdge;
      void main() {
        vUp = uv.y; vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.);
        vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal); vEdge = abs(dot(n, normalize(cameraPosition - p.xyz)));
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `uniform vec3 uTint; varying float vUp, vEdge;
      void main() { gl_FragColor = vec4(uTint * pow(vEdge, 2.) * pow(1. - vUp, 1.6) * .17, 1.); }`,
  });
  const beams = new THREE.InstancedMesh(beam, material, from.length),
    o = new THREE.Object3D();
  beams.frustumCulled = false;
  beams.name = 'searchlights';
  ctx.update((dt, time) => {
    from.forEach(([x, y, z], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0.42 * Math.sin(time * 0.19 + i * 2.1), 0, 0.5 * Math.sin(time * 0.15 + i * TAU * 0.31));
      o.updateMatrix();
      beams.setMatrixAt(i, o.matrix);
    });
    beams.instanceMatrix.needsUpdate = true;
  });
  ctx.add(notInPuddles(beams));
  ctx.onDispose(() => material.dispose());
}
