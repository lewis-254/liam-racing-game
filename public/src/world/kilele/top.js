// The top: the start gate, the climbers' hut with its windows lit, a weather mast, kanga pennants cracking in the
// wind, people round lanterns.
import * as THREE from 'three';
import { StartGate, mountainHut, WeatherStation, roadSign, flagPole } from '../props/structures.js';
import { PaintKit, LightPools, Batch, structMaterial, solid } from '../props/signs.js';
import { live } from '../props/scenes.js';
import { crowd } from './folk.js';
import { within } from './near.js';

const HUT = { at: 0.36, side: 1, past: 13 };
export const TOP_PADS = [
  { ...HUT, r: 17 },
  { at: 0.24, side: -1, past: 9, r: 12 },
  { at: 25.72, side: 1, past: 8, r: 10 },
];

/** Strings of pennants from post to post over the road. h: height of the posts; the string never hangs under 8 metres. */
export function pennants(ctx, places) {
  for (const { at, h = 10.4, skew = 0 } of places) {
    const k = new PaintKit(),
      s = ctx.track.sAt(at);
    const a = ctx.beside(at, { side: -1, past: 1.6, s: s + skew }),
      b = ctx.beside(at, { side: 1, past: 1.6, s: s - skew });
    const o = new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    for (const p of [a, b]) {
      k.paint('#5d4230', { gloss: -0.5 }).cyl(0.09, 0.15, h + 1, { x: p.x - o.x, y: p.y - o.y - 1, z: p.z - o.z, seg: 7 });
      k.paint('#e0221b', { gloss: 0.2 }).cyl(0.12, 0.12, 0.5, { x: p.x - o.x, y: p.y - o.y + h - 0.5, z: p.z - o.z, seg: 7 });
    }
    const end = p => [p.x - o.x, p.y - o.y + h - 0.15, p.z - o.z];
    k.bunting(end(a), end(b), { sag: 0.8, size: 0.75, gap: 0.22 });
    const m = solid(k.build(), structMaterial({ cloth: true }));
    m.name = 'pennants';
    m.position.copy(o);
    within(ctx, m, 330);
  }
}

export function top(ctx) {
  const { track } = ctx,
    pools = [];
  const line = ctx.beside(0),
    gate = new StartGate({ world: 'kilele', width: 24.4 });
  gate.group.position.set(line.x, line.y + 0.4, line.z);
  gate.group.rotation.y = line.ry;
  within(ctx, gate.group, 340);
  ctx.update((dt, t) => gate.update(dt, t));
  ctx.on('race:light', ({ n }) => gate.setLights(n));
  ctx.on('race:go', () => gate.setLights(0));
  ctx.on('race:final-lap', () => gate.showFinish(true));
  ctx.on('race:gate', ({ finish }) => gate.showFinish(finish));
  ctx.onDispose(() => gate.dispose());

  // the hut looks back at the grid, so that its lit windows are the first thing you see
  const hut = ctx.beside(HUT.at, HUT),
    yaw = hut.ry - 0.95;
  const things = new Batch({ name: 'the top' });
  things.add(mountainHut({ seed: 2 }), { ...hut, y: hut.y - 0.1, ry: yaw, s: 1.35 });
  const door = [Math.sin(yaw), Math.cos(yaw)];
  pools.push({ x: hut.x + door[0] * 4, y: hut.y + 0.1, z: hut.z + door[1] * 4, w: 15, l: 13, ry: yaw, color: '#ffa04a', power: 0.9 });
  // chimney smoke, carried off by the wind
  let puff = 0;
  ctx.update((dt, t, { player }) => {
    puff -= dt;
    if (puff > 0 || !ctx.fx || !player || Math.hypot(player.pos.x - hut.x, player.pos.z - hut.z) > 260) return;
    puff = 0.16;
    ctx.fx.spawn('steam', hut.x - door[0] * 6, hut.y + 10.4, hut.z - door[1] * 6, 1.6, 1.5, 0.6, { size: 1.5, life: 2.6 });
  });

  const mast = new WeatherStation(),
    m = ctx.beside(0.24, { side: -1, past: 8 });
  mast.group.position.set(m.x, m.y, m.z);
  mast.group.scale.setScalar(1.3);
  within(ctx, mast.group, 300);
  ctx.update((dt, t) => mast.update(dt, t));
  ctx.onDispose(() => mast.dispose());

  // how high you are, in case your lungs had not said so
  const sign = ctx.beside(0.62, { side: -1, past: 2.2 });
  things.add(roadSign({ name: 'sign:kilele', w: 3 }), { ...sign, ry: sign.ry + 0.35, s: 1.15 });

  // the people who came up to see the start, in groups with a lantern to each
  const folk = [];
  const groups = [
    [25.62, 1, 2.6, 9],
    [25.8, 1, 3, 10],
    [0.06, 1, 2.6, 8],
    [0.17, 1, 3.4, 9],
    [0.26, 1, 5, 7],
    [0.1, -1, 2.6, 8],
    [0.3, -1, 3, 6],
    [25.8, -1, 2.6, 7],
    [0.48, 1, 5, 6],
    [24.86, 1, 2.6, 8],
    [25.06, 1, 2.8, 9],
  ];
  const lamps = new PaintKit(),
    o = new THREE.Vector3(line.x, line.y, line.z);
  groups.forEach(([at, side, past, count], g) => {
    const s0 = track.sAt(at);
    for (let i = 0; i < count; i++) {
      const row = i % 2,
        p = ctx.beside(at, { s: track.wrap(s0 + (i - count / 2) * 0.72), side, past: past + row * 1.1 + ((i * 7) % 3) * 0.15 });
      folk.push({ x: p.x, y: p.y, z: p.z, ry: p.ry - (side * Math.PI) / 2 + ((i % 3) - 1) * 0.2 });
    }
    const l = ctx.beside(at, { s: s0, side, past: past - 0.8 });
    lamps.group({ x: l.x - o.x, y: l.y - o.y, z: l.z - o.z }, () => {
      lamps.paint('#3a2c26', { gloss: 0.3 }).cyl(0.17, 0.2, 0.1, { seg: 8 }).cone(0.2, 0.18, { y: 0.56, seg: 8 });
      lamps.paint('#ffae4a', { glow: -7 }).cyl(0.14, 0.14, 0.46, { y: 0.1, seg: 8 });
    });
    pools.push({ x: l.x, y: l.y + 0.04, z: l.z, w: 8, l: 8, color: '#ff9a44', power: 0.8 });
  });
  const lit = solid(lamps.build(), structMaterial(), { cast: false });
  lit.position.copy(o);
  within(ctx, lit, 260);
  crowd(ctx, folk, 4);

  things.addAll(
    flagPole({ print: 'flag:rally', h: 6.5 }),
    [
      [25.7, -1],
      [0.12, -1],
      [0.55, 1],
      [0.72, -1],
      [24.95, 1],
      [25.12, 1],
      [25.24, 1],
    ].map(([at, side]) => ctx.beside(at, { side, past: 2.4 })),
  );
  live(ctx, things);
  pennants(ctx, [
    { at: 0.16, skew: 3 },
    { at: 0.46, skew: -4 },
    { at: 0.74, skew: 4 },
    { at: 25.35, skew: -3, h: 11.4 },
    { at: 24.74, h: 11 },
    { at: 20.78, skew: 5 },
    { at: 6.82, skew: -4 },
  ]); // and two more, over the road at the camps
  ctx.add(new LightPools(pools).group);
}
