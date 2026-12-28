// The matatu stage: six painted minibuses with their noses to the road, pumping light, and behind them Achieng's wall of speakers.
import * as THREE from 'three';
import * as B from '../props/structures.js';
import * as V from '../props/vehicles.js';
import { PaintKit, prop, solid, structMaterial } from '../props/signs.js';
import { crowdOf, live, roadside } from '../props/scenes.js';
import { patch } from '../../render/shared.js';
import { REACH, RICH_PUDDLES, notInPuddles, onlyNear, sparing } from './thrift.js';
import { lightBeams } from './beams.js';

export const STAGE = { at: 11.98, side: -1 };
const PARTY = ['#ff2f8e', '#12d8d0', '#ffb21a', '#7a4bff', '#20e3a2', '#ff6a2a'];
const FLASH = 1.2; // seconds the headlamps answer a horn: two slow flashes

/** The open yard beside the road, in its own directions: x along the road, z out from the wall (towards the road is +z). */
function yard(ctx) {
  const R = roadside(ctx),
    a = R.stand(ctx.track.sAt(STAGE.at), STAGE.side, 30, 0),
    c = Math.cos(a.ry),
    q = Math.sin(a.ry);
  const put = (x, z, ry = 0, y = 0) => ({ x: a.x + x * c + z * q, y: a.y - 0.05 + y, z: a.z - x * q + z * c, ry: a.ry + ry });
  return { put, middle: put(0, -14) };
}

/** Room for the stage: what the market street must leave free. */
export const stageGround = ctx => {
  const { middle } = yard(ctx);
  return { x: middle.x, z: middle.z, r: 25 };
};

export async function matatuStage(ctx) {
  const { put } = yard(ctx),
    batch = new B.Batch({ name: 'matatu stage', cast: false, reach: 0.8 * REACH }),
    people = [],
    r = ctx.rng(12);
  // the yard floor and the painted bays
  batch.add(
    prop([
      [
        k => {
          k.paint('#33303c', { gloss: 0.5 }).box(52, 0.12, 27, { y: -0.01, z: -13.5 });
          k.paint('#ffd36a', { glow: -0.3 });
          for (let i = 0; i <= 6; i++) k.box(0.14, 0.02, 8, { x: -13.2 + i * 4.4, y: 0.07, z: -5.6, ry: 0.32 });
        },
        400,
      ],
    ]),
    put(0, 0),
  );

  // six matatus, noses out, a little turned towards the cars that come
  const buses = V.MATATU_IDS.map((id, i) => batch.add(V.matatu(id), put(-11 + i * 4.4, -5.8, Math.PI + 0.32)));
  buses.forEach((bus, i) => batch.add(roofLights(PARTY[i]), put(-11 + i * 4.4, -5.8, Math.PI + 0.32)));
  // the roof of the stage, its name in lights, and the benches under it
  batch.add(canopy(), put(0, -11.5));
  for (const [i, x] of [-17.5, 17.5].entries()) {
    const stop = B.busStage({ seed: i + 2 });
    batch.add(stop, put(x, -4.5, i ? -0.35 : 0.35));
  }
  batch.add(B.kiosk({ seed: 4 }), put(-22, -9, 0.5));
  batch.add(B.stall({ seed: 6 }), put(21.5, -9.5, -0.5));
  for (const [i, [x, z]] of [
    [-16, -2.2],
    [-19, -2.6],
    [15.4, -2.1],
  ].entries())
    batch.add(V.boda(['solo', 'pair', 'milk'][i], { seed: i }), put(x, z, Math.PI + 0.5));
  live(ctx, batch);
  await ctx.step(0.45);

  await soundSystem(ctx, put(0, -20.5));

  // the crowd: touts between the buses, travellers under the roof, dancers in front of the speakers
  const wet = ctx.variant === 'rain';
  for (let i = 0; i < 7; i++)
    people.push({ ...put(-13.4 + i * 4.4 + r.range(-0.2, 0.2), -1.6 - r() * 1.6), kind: 'youth', action: i % 2 ? 'wave' : 'cheer' });
  for (let i = 0; i < 26; i++)
    people.push({ ...put(r.range(-12, 12), -10.6 - r() * 2.6, r.range(-0.6, 0.6)), action: ['idle', 'phone', 'wave', undefined][i % 4] });
  for (let i = 0; i < 40; i++)
    people.push({
      ...put(r.range(-13, 13), -14.6 - r() * 3.2, Math.PI + r.range(-0.5, 0.5)),
      kind: i % 3 ? 'youth' : undefined,
      action: wet && i % 5 === 0 ? 'umbrella' : 'cheer',
    });
  for (let i = 0; i < 16; i++)
    people.push({ ...put(r.sign() * r.range(14.5, 24), -1 - r() * 2.4, r.range(-0.3, 0.3)), action: wet && i % 2 ? 'umbrella' : undefined });
  const crowd = sparing(crowdOf(ctx, people, { seed: 3, name: 'stage crowd', mood: 0.7 }), 9, 26, 150);

  partyLight(ctx, put, buses);
  headlamps(ctx, buses);
  partyBeams(ctx, put);
  // the matatus answer the horn, one after another
  ctx.on('car:horn', ({ car }) => {
    const m = put(0, -6),
      far = Math.hypot(car.pos.x - m.x, car.pos.z - m.z);
    if (far > 130) return;
    crowd.excitement(1);
    setTimeout(() => crowd.excitement(0.7), 3000);
    if (car.isPlayer)
      [0.25, 0.62, 0.8].forEach((delay, i) => ctx.audio?.play?.('matatu', { gain: 0.75 - far / 300, rate: [1, 1.12, 0.9][i], delay }));
  });
}

/** A long butterfly roof on yellow legs, with the word STAGE's own sign along its edge. */
function canopy() {
  return prop([
    [
      k => {
        const W = 31,
          H = 5.4;
        k.paint('#ffb21a', { gloss: 0.3 });
        for (let i = 0; i < 6; i++) for (const z of [0, -3.6]) k.box(0.24, H, 0.24, { x: -W / 2 + 1 + (i * (W - 2)) / 5, y: H / 2, z });
        k.paint('#12a59e', { gloss: 0.2 })
          .box(W, 0.18, 3.6, { y: H + 0.42, z: 1, rx: -0.22 })
          .box(W, 0.18, 3.6, { y: H + 0.32, z: -2.9, rx: 0.16 });
        k.paint('#e8fbff', { glow: 2.4 });
        for (let i = 0; i < 5; i++) k.box(3.8, 0.06, 0.16, { x: -W / 2 + 3.6 + (i * (W - 7.2)) / 4, y: H - 0.02, z: -0.6 });
        k.paint('#2a2148').block(W, 1.5, 0.3, { y: H + 0.7, z: 2.7, b: 0.06 });
        k.paint('#ff2f8e', { glow: 2.6 }).box(W, 0.09, 0.1, { y: H + 2.25, z: 2.86 });
        k.paint('#12d8d0', { glow: 2.6 }).box(W, 0.09, 0.1, { y: H + 0.7, z: 2.86 });
        ['led:kasi', 'led:simba', 'led:bahari'].forEach((name, i) => k.print(name, 9, 0, { x: -10.2 + i * 10.2, y: H + 1.46, z: 2.88, glow: 2 }));
        k.paint('#5a4a78').block(24, 0.45, 0.7, { y: 0, z: -2.4, b: 0.08 });
      },
      500,
    ],
  ]);
}

/** Kasi FM on the road: a wall of speakers taller than a house. The cones and the light bars follow the music. */
async function soundSystem(ctx, at) {
  const k = new PaintKit(),
    glow = new PaintKit(),
    COLS = 7,
    ROWS = 4,
    BOX = 2.1;
  k.paint('#2a2530').block(COLS * BOX + 5, 1.1, 5, { z: -1.4, b: 0.08 });
  for (let x = 0; x < COLS; x++)
    for (let y = 0; y < ROWS; y++) {
      const X = (x - (COLS - 1) / 2) * BOX,
        Y = 1.1 + y * BOX,
        big = (x + y) % 3 !== 1;
      k.paint(['#1a1822', '#231f2e'][(x + y) % 2], { gloss: -0.2 }).block(BOX - 0.06, BOX - 0.06, 1.7, { x: X, y: Y, z: 0, b: 0.06 });
      const cones = big
        ? [[0, 0, 0.82]]
        : [
            [-0.45, 0.42, 0.36],
            [0.45, 0.42, 0.36],
            [-0.45, -0.45, 0.36],
            [0.45, -0.45, 0.36],
          ];
      for (const [u, v, rad] of cones) {
        k.paint('#0f0e14', { gloss: 0.4 }).cone(rad, 0.3, { x: X + u, y: Y + BOX / 2 + v, z: 0.78, rx: -Math.PI / 2, seg: 10 });
        glow.paint(PARTY[(x * 2 + y) % 6], { glow: 1 }).torus(rad + 0.05, 0.045, { x: X + u, y: Y + BOX / 2 + v, z: 0.88, seg: 12, ring: 3 });
      }
    }
  // the DJ's desk on top, the station's name behind it
  k.paint('#4a33b4', { gloss: 0.3 }).block(4.6, 1.2, 1.2, { y: 1.1 + ROWS * BOX, b: 0.08 });
  k.paint('#1a1822').block(9.4, 4.2, 0.3, { y: 1.1 + ROWS * BOX + 1.6, z: -1.2, b: 0.06 });
  k.print('neon:kasi', 8.8, 0, { y: 1.1 + ROWS * BOX + 3.7, z: -1, glow: 2.2 });
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      glow
        .paint(PARTY[i + (s > 0 ? 2 : 0)], { glow: 1 })
        .box(0.16, ROWS * BOX, 0.16, { x: s * ((COLS * BOX) / 2 + 0.35 + i * 0.42), y: 1.1 + (ROWS * BOX) / 2, z: 0.7 - i * 0.25 });
  const group = new THREE.Group();
  group.add(solid(k.build(), structMaterial(), { cast: false }));
  const beat = { value: 0 },
    shine = patch(new THREE.MeshBasicMaterial({ vertexColors: true }), 'jiji-beat', shader => {
      shader.uniforms.uBeat = beat;
      shader.fragmentShader =
        'uniform float uBeat;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= .5 + 2.6 * uBeat;');
    });
  group.add(new THREE.Mesh(glow.build(), shine));
  group.position.set(at.x, at.y, at.z);
  group.rotation.y = at.ry;
  onlyNear(ctx, ctx.add(group), at, 260);
  if (!RICH_PUDDLES) notInPuddles(group); // it stands behind the roof of the stage: the puddles hardly show it
  ctx.update((dt, time) => {
    const m = ctx.audio?.music?.beat,
      phase = m?.bpm ? (m.phase ?? 0) : (time * 1.6) % 1; // under two flashes a second, with a soft tail
    beat.value = Math.pow(1 - phase, 2);
  });
  ctx.onDispose(() => shine.dispose());
}

/** Pools of coloured light under and in front of the matatus, drifting from colour to colour. */
function partyLight(ctx, put, buses) {
  const pools = new B.LightPools(buses.length * 2 + 4),
    colours = PARTY.map(c => new THREE.Color(c)),
    c = new THREE.Color();
  ctx.add(pools.mesh);
  ctx.update((dt, time) => {
    pools.begin();
    const mix = (i, speed) => {
      const k = (time * speed + i) % 6,
        a = Math.floor(k);
      return c.copy(colours[a]).lerp(colours[(a + 1) % 6], k - a);
    };
    buses.forEach((bus, i) => {
      pools.put(bus.x, bus.y + 0.1, bus.z, bus.ry, 0, 0, 5, 9.5, mix(i, 0.35), 0.9);
      const f = put(-11 + i * 4.4 - 1.6, 3.6);
      pools.put(f.x, f.y + 0.12, f.z, f.ry, 0, 0, 5.5, 8, mix(i + 2, 0.35), 0.8);
    });
    for (let i = 0; i < 4; i++) {
      const f = put(-9 + i * 6, -16.4);
      pools.put(f.x, f.y + 0.1, f.z, f.ry, 0, 0, 9, 7, mix(i * 1.5, 0.5), 0.6);
    }
    pools.done();
  });
  ctx.onDispose(() => pools.dispose());
}

/** Every matatu has its headlamps on: two short beams each, out through the rain towards the road. */
function headlamps(ctx, buses) {
  const beams = lightBeams(ctx, buses.length * 2, { length: 6.5, narrow: 0.14, wide: 1.25, power: 0.5, name: 'stage headlamps' });
  buses.forEach((bus, i) => {
    const ahead = { x: -Math.sin(bus.ry), y: -0.07, z: -Math.cos(bus.ry) },
      right = { x: Math.cos(bus.ry), z: -Math.sin(bus.ry) };
    for (const side of [-1, 1]) {
      const lamp = { x: bus.x + ahead.x * 3.5 + right.x * side * 0.72, y: bus.y + 0.95, z: bus.z + ahead.z * 3.5 + right.z * side * 0.72 };
      beams.aim(i * 2 + (side > 0), lamp, ahead, '#ffe9c0');
    }
  });
  beams.done();
  // sound the horn near the stage and all six flash their lamps back at you, twice
  const middle = buses[buses.length >> 1];
  let flashing = 0;
  ctx.on('car:horn', ({ car }) => {
    if (Math.hypot(car.pos.x - middle.x, car.pos.z - middle.z) < 130) flashing = FLASH;
  });
  ctx.update(dt => {
    if (flashing <= 0) return;
    flashing = Math.max(0, flashing - dt);
    beams.power.value = 0.5 + 1.3 * Math.max(0, Math.sin(((FLASH - flashing) / FLASH) * Math.PI * 4));
  });
}

/** Five coloured beams from behind the speakers sweep the low cloud, so that the party shows from streets away; near it, its light falls on everything. */
function partyBeams(ctx, put) {
  const loud = ctx.variant === 'neon'; // Achieng's own night
  const N = 5,
    beams = lightBeams(ctx, N, { length: 150, narrow: 0.5, wide: 5.5, power: loud ? 0.34 : 0.22, name: 'party beams' });
  const feet = Array.from({ length: N }, (_, i) => put(-12 + i * 6, -23, 0, 9)),
    heart = put(0, -1.5, 0, 6.5);
  const colours = PARTY.map(c => new THREE.Color(c)),
    mix = new THREE.Color(),
    way = { x: 0, y: 1, z: 0 };
  ctx.update((dt, time, { cameras }) => {
    feet.forEach((foot, i) => {
      const swing = time * 0.5 + i * 1.3;
      way.x = Math.sin(swing) * 0.5;
      way.z = Math.cos(swing * 0.7 + i) * 0.32;
      beams.aim(i, foot, way, PARTY[i]);
    });
    beams.done();
    // the one real lamp of the game, borrowed while somebody is close enough to see it
    if (!cameras?.some(camera => Math.hypot(camera.position.x - heart.x, camera.position.z - heart.z) < 150)) return;
    const k = (time * 0.35) % 6,
      a = Math.floor(k);
    mix.copy(colours[a]).lerp(colours[(a + 1) % 6], k - a);
    ctx.fx?.lamp?.(heart.x, heart.y, heart.z, mix.r, mix.g, mix.b, loud ? 60 : 44);
  });
}

/** A frame of coloured light round the roof of a matatu and two bright headlamps: each bus shows from the far end of the street. */
function roofLights(colour) {
  return prop([
    [
      k => {
        k.paint(colour, { glow: 2.6 });
        for (const x of [-1.03, 1.03]) k.box(0.08, 0.08, 6.7, { x, y: 3.12 });
        for (const z of [-3.35, 3.35]) k.box(2.14, 0.08, 0.08, { y: 3.12, z });
        k.paint('#fff3d0', { glow: 3 });
        for (const x of [-0.72, 0.72]) k.box(0.36, 0.22, 0.06, { x, y: 0.95, z: -3.63 });
      },
      500,
    ],
  ]);
}
