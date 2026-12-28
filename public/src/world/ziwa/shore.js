// The shore road: the grid on a spit of sand, a lakeside camp on the right, a bird hide in the water on the left, and the mountain across the lake.
import { Color } from 'three';
import { rng } from '../../core/math.js';
import { feverTree } from '../props/flora.js';
import { StartGate, stand, flagPole, jetty, makuti, bar } from '../props/structures_coast.js';
import { Batch, prop, structMaterial } from '../props/signs.js';
import { ngalawa } from '../props/vehicles_boats.js';
import { crowdOf, live } from '../props/scenes.js';
import { SkyFlock } from '../props/fauna.js';
import { LEVEL, across, alive, along, beside, unmirrored, within } from './where.js';
import { canoe, tent } from './things.js';

export function shore(ctx) {
  const gate = startGate(ctx),
    built = new Batch({ name: 'shore' }),
    boats = new Batch({ name: 'shore boats' }),
    people = [];
  grandstand(ctx, built, people);
  camp(ctx, built, boats, people);
  birdHide(ctx, built);
  washing(ctx, built);
  beached(ctx, boats);

  // boats asleep on the lake, between the grid and the mountain
  for (const [at, past, turn, seed] of [
    [0.95, 34, 0.5, 1],
    [1.35, 62, -0.4, 2],
    [20.75, 46, 1.2, 3],
  ]) {
    boats.add(ngalawa({ seed, state: 'moored' }), beside(ctx, at, -1, past, { afloat: true, turn }));
  }
  live(ctx, built);
  live(ctx, boats);
  for (const batch of [built, boats]) within(ctx, batch.group, 480, across(ctx, 0.7));
  pennants(ctx);
  oldTrees(ctx);
  const gulls = new SkyFlock({ kind: 'gull', count: 9, at: [-52, 15, -150], r: 34, seed: 4 });
  alive(ctx, gulls);
  const crowd = crowdOf(ctx, people, { seed: 3, reach: 230, name: 'shore people', mood: 0.35 });
  unmirrored(crowd.group);
  return { gate, crowd, gulls };
}

function startGate(ctx) {
  const c = across(ctx, 0),
    gate = new StartGate({ world: 'ziwa', width: 35 });
  gate.group.position.set(c.x, c.y - 0.1, c.z);
  gate.group.rotation.y = c.ry;
  ctx.add(within(ctx, gate.group, 520));
  ctx.update((dt, time) => gate.update(dt, time));
  ctx.onDispose(() => gate.dispose());
  gate.setLights(null);
  ctx.on('race:light', ({ n }) => gate.setLights(n));
  ctx.on('race:go', () => gate.setLights(0));
  ctx.on('race:final-lap', () => gate.showFinish(true));
  ctx.on('race:gate', ({ finish }) => gate.showFinish(finish));
  return gate;
}

/** A small wooden stand on the right, just past the line, and people who prefer to stand at the stones. */
function grandstand(ctx, built, people) {
  const r = rng(21),
    small = stand({ width: 14, rows: 4, roof: true, colors: ['#ff7e98', '#ffe9d2', '#8fd0e8'], seed: 4 });
  const p = beside(ctx, 0.3, 1, 4.6, { h: -0.05 });
  built.add(small, p);
  const c = Math.cos(p.ry),
    s = Math.sin(p.ry);
  for (const q of small.seats || [])
    if (r() < 0.8) people.push({ x: p.x + q.x * c + q.z * s, y: p.y + q.y, z: p.z - q.x * s + q.z * c, ry: p.ry + q.ry });
  for (let i = 0; i < 26; i++) {
    const side = i % 3 ? 1 : -1,
      q = beside(ctx, side > 0 ? 0.5 + r() * 0.55 : 20.75 + r() * 0.5, side, 1.8 + r() * 1.6);
    people.push({ ...q, ry: q.ry + r.range(-0.4, 0.4) });
  }
  for (const [at, side] of [
    [0.12, 1],
    [0.5, 1],
    [20.9, -1],
    [20.6, 1],
  ])
    built.add(flagPole({ print: 'flag:rally', h: 6.5 }), beside(ctx, at, side, 2.6));
}

/** Slim poles with a scrap of kanga and, every third one, a lamp: they tick past on both sides all along the spit. */
function pennants(ctx) {
  const r = rng(44),
    kinds = [0, 1, 2].map(i => {
      const draw = far => k => {
        k.paint('#8a6f5c', { gloss: -0.4 }).cyl(0.04, 0.06, 3.9, { y: -0.4, seg: far ? 3 : 6 });
        k.cloth(['kanga:pink', 'kanga:jua', 'kanga:bahari'][i], 1.25, 0.8, { kind: 'flag', x: 0.05, y: 2.95, seg: far ? [2, 1] : [6, 3] });
        if (!i) k.paint('#ffb765', { glow: 1.3 }).ball(0.13, { y: 3.62, ico: far ? 0 : 1, sy: 1.2 });
      };
      return prop(
        [
          [draw(false), 60],
          [draw(true), 420],
        ],
        { material: structMaterial({ cloth: true }) },
      );
    });
  const spots = [];
  along(ctx, 20.55, 2.3, 21, 1.5, p =>
    spots.push({ x: p.x, y: p.y - 0.1, z: p.z + r.range(-2, 2), ry: r.range(-0.3, 0.3), rz: r.range(-0.05, 0.05), s: r.range(0.9, 1.1) }),
  );
  ctx.field(kinds, spots, { cell: 100 });
}

/** Kangas drying in the wind along the camp, close enough to the road to flick past. */
function washing(ctx, built) {
  const prints = ['kanga:pink', 'kanga:jua', 'kanga:bahari'];
  const line = seed =>
    prop(
      [
        [
          k => {
            const n = 5,
              long = 11,
              y = 2.5;
            for (let i = 0; i <= 2; i++) k.paint('#8a6f5c', { gloss: -0.4 }).cyl(0.05, 0.08, y + 0.7, { x: ((i - 1) * long) / 2, y: -0.5, seg: 6 });
            k.paint('#e6d6b8')
              .cable([-long / 2, y, 0], [0, y, 0], 0.16, 0.02)
              .cable([0, y, 0], [long / 2, y, 0], 0.16, 0.02);
            for (let i = 0; i < n; i++)
              k.group({ x: ((i - 2) * long) / n, y: y - 0.12 }, () =>
                k.cloth(prints[(i + seed) % 3], 1.9, 1.35, { kind: 'hang', heavy: 0.3, seg: [4, 3] }),
              );
          },
          1e9,
        ],
      ],
      { material: structMaterial({ cloth: true }) },
    );
  [
    [0.56, 3.2],
    [0.82, 3],
    [1.12, 3.4],
    [1.62, 3],
    [20.72, 3.2],
  ].forEach(([at, past], i) => built.add(line(i % 3), beside(ctx, at, 1, past, { s: 1.1 })));
}

/** Canoes pulled up on the lake side, low enough to look over at the mountain. */
function beached(ctx, boats) {
  const r = rng(31),
    colors = ['#3c7f8a', '#c98a3c', '#a4553c', '#8a4a5c', '#12908b'];
  for (const [at, count] of [
    [20.66, 2],
    [0.36, 3],
    [0.72, 2],
    [1.18, 3],
    [1.56, 2],
    [2.02, 3],
  ]) {
    for (let i = 0; i < count; i++) {
      const p = beside(ctx, at + i * 0.022, -1, 2.6 + r.range(-0.3, 0.4), { h: 0.14, turn: Math.PI + r.range(-0.3, 0.3) });
      boats.add(canoe({ color: r.pick(colors) }), p);
    }
  }
}

/** Old fever trees: a few that shade the camp, and at the end of the spit a group that leans over the road from both sides. Behind them the land stops and the sky begins. */
function oldTrees(ctx) {
  const shine = new Color(1.8, 1.7, 1.1),
    spots = [];
  const camp = [
    [20.6, 1, 7, 0.12, 1.3],
    [0.46, 1, 5.5, 0.2, 1.5],
    [0.68, 1, 24, 0, 1.5],
    [0.79, 1, 5, 0.24, 1.6],
    [1.12, 1, 24, 0, 1.4],
    [1.4, 1, 12, 0.1, 1.45],
    [1.28, 1, 5, 0.22, 1.35],
  ];
  const end = [
    [1.7, 1, 13, 0.05, 1.3],
    [1.86, 1, 5, 0.16, 1.5],
    [1.98, -1, 3, 0.3, 1.75],
    [2.07, 1, 3.4, 0.32, 1.9],
    [2.2, -1, 3.6, 0.26, 1.6],
    [2.28, 1, 4.6, 0.2, 1.45],
  ];
  for (const [at, side, past, lean, s] of [...camp, ...end]) {
    const p = beside(ctx, at, side, past, { h: -0.3 });
    spots.push({ x: p.x, y: Math.max(p.y, -0.8), z: p.z, ry: p.ry, rx: lean, s, color: shine });
  }
  ctx.field(
    [0, 2].map(seed => feverTree(seed)),
    spots,
    { cell: 200, reach: { low: 0.4, medium: 0.6 }[ctx.quality.tier] || 0.6 },
  );
}

/** Tents round a fire, canoes pulled up on the sand, a jetty into the lagoon. */
function camp(ctx, built, boats, people) {
  const r = rng(9);
  const tents = [
    [0.62, 9, 0.35],
    [0.74, 16, 0.1],
    [0.86, 9.5, -0.2],
    [1.05, 17, -0.3],
    [1.2, 9, -0.6],
    [0.95, 27, 0.2],
  ];
  tents.forEach(([at, past, turn], i) =>
    built.add(
      tent({ canvas: ['#efe0c4', '#e6d2b4', '#f3e8d6'][i % 3], trim: ['#ff7e98', '#12b5ae', '#ffb21a'][i % 3] }),
      beside(ctx, at, 1, past, { turn }),
    ),
  );

  const fire = beside(ctx, 1.02, 1, 7.5);
  built.add(campfire(), fire);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28 + r() * 0.4;
    const x = fire.x + Math.sin(a) * 2.5,
      z = fire.z + Math.cos(a) * 2.5;
    people.push({ x, y: ctx.world.terrain.heightAt(x, z), z, ry: a + Math.PI, action: i % 3 ? 'idle' : 'sit' });
  }
  let smoke = 0;
  ctx.update(dt => {
    smoke += dt * 5;
    for (; smoke > 1; smoke--) ctx.fx?.spawn('smoke', fire.x, fire.y + 0.9, fire.z, 0.3, 1.5, 0.2, { size: 0.8, life: 3.2, color: '#c8b8c0' });
  });

  built.add(jetty({ length: 24, width: 2.6, depth: 2.5, seed: 3 }), {
    ...beside(ctx, 1.32, 1, 20, { afloat: true, h: 0.75 }),
    ry: beside(ctx, 1.32, 1, 0).ry,
  });
  const colors = ['#a4553c', '#3c7f8a', '#c98a3c', '#8a4a5c'];
  for (let i = 0; i < 4; i++)
    built.add(canoe({ color: colors[i] }), beside(ctx, 1.44 + i * 0.035, 1, 5 + i * 1.1, { h: 0.16, turn: 1.3 + r.range(-0.15, 0.15) }));
  boats.add(canoe({ color: '#3c7f8a' }), beside(ctx, 1.27, 1, 34, { afloat: true, turn: 0.1 }));
}

function campfire() {
  const draw = far => k => {
    for (let i = 0; i < 8; i++) k.paint('#8c7f7a').ball(0.2, { x: Math.sin(i * 0.785) * 0.72, z: Math.cos(i * 0.785) * 0.72, y: 0.06, ico: 0 });
    for (let i = 0; i < 5 && !far; i++)
      k.paint('#4a3028').cyl(0.05, 0.07, 1.1, {
        x: Math.sin(i * 1.26) * 0.22,
        z: Math.cos(i * 1.26) * 0.22,
        y: 0.02,
        rx: Math.cos(i * 1.26) * -0.45,
        rz: Math.sin(i * 1.26) * 0.45,
        seg: 5,
      });
    k.paint('#ff8a2c', { glow: 1.8 }).cone(0.26, 0.75, { y: 0.08, seg: 6 }).paint('#ffd27a', { glow: 2 }).cone(0.14, 0.5, { y: 0.1, x: 0.1, seg: 5 });
  };
  return prop(
    [
      [draw(false), 60],
      [draw(true), 260],
    ],
    { material: structMaterial() },
  );
}

/** A hut on stilts with a slot to look through, and the boardwalk that leads to it. */
function birdHide(ctx, built) {
  const draw = far => k => {
    k.paint('#9a7d62', { gloss: -0.4 });
    for (const x of [-2.6, 2.6]) for (const z of [-1.8, 1.8]) k.cyl(0.12, 0.14, 5.4, { x, z, y: -2.6, seg: far ? 4 : 7 });
    k.block(5.8, 0.18, 4.4, { y: 1.75, b: 0.02 });
    const wall = (w, x, z, ry) =>
      k.group({ x, z, ry }, () => {
        k.paint('#a98a6a', { gloss: -0.4 }).block(w, 1.05, 0.12, { y: 1.9, b: 0.02 }).block(w, 0.5, 0.12, { y: 3.4, b: 0.02 });
        if (!far) for (let i = 1; i < w / 0.5; i++) k.paint('#7d6450').box(0.03, 1, 0.02, { x: -w / 2 + i * 0.5, y: 1.93, z: 0.07 });
        k.paint('#2f2622').box(w - 0.1, 0.5, 0.04, { y: 2.92, z: -0.05 });
      });
    wall(5.2, 0, 1.8, 0);
    wall(5.2, 0, -1.8, Math.PI);
    wall(3.6, 2.6, 0, Math.PI / 2);
    wall(3.6, -2.6, 0, -Math.PI / 2);
    makuti(k, 5.8, 4.4, 3.95, 1.9, { lod: far ? 1 : 0, poles: false });
    k.paint('#9a7d62', { gloss: -0.4 });
    for (let i = 0; i < 9; i++) {
      const x = 3.6 + i * 1.55;
      k.block(1.5, 0.1, 1.9, { x, y: 1.72, z: 0.4, ry: Math.PI / 2 + (i % 2) * 0.02, b: 0.01 });
      if (i % 2) for (const z of [-0.5, 1.3]) k.cyl(0.07, 0.08, 4.6, { x, z, y: -2, seg: 5 });
    }
    if (!far) for (const z of [-0.5, 1.3]) bar(k, [3, 2.75, z], [17, 2.75, z], 0.035, 4);
  };
  const p = beside(ctx, 1.78, -1, 17, { afloat: true });
  built.add(
    prop(
      [
        [draw(false), 110],
        [draw(true), 700],
      ],
      { material: structMaterial() },
    ),
    { ...p, ry: p.ry - Math.PI / 2 - 0.3, y: LEVEL },
  );
}
