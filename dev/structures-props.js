// Test scenes for structures.js. Not shipped.
import * as B from '/src/world/props/structures.js';
import { PaintKit, solid, structMaterial, place, plant } from '/src/world/props/signs.js';
import * as THREE from 'three';
const show = (ctx, list, gap = 1.6) => {
  const info = {};
  let x = 0;
  const w = list.map(p => p.dims.w);
  const total = w.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
  x = -total / 2;
  list.forEach((p, i) => {
    ctx.scene.add(place(p, { x: x + w[i] / 2, lod: Math.min(ctx.lod, p.lods.length - 1) }));
    x += w[i] + gap;
    info[i] = p.lods.map(l => l.triangles);
  });
  return { tris: info, size: list.map(p => [p.dims.w, p.dims.h, p.dims.d].map(v => +v.toFixed(1))) };
};
export const props = {
  gate: ctx => {
    const g = new B.StartGate({ world: ctx.params.get('world') || 'pwani' });
    ctx.scene.add(g.group);
    ctx.ticks.push((dt, t) => g.update(dt, t));
    window.__gate = g;
    g.setLights(ctx.num('n', 2));
    ctx.cam(196, 30, 1, 0, 5.6, 0, 40);
  },
  furniture: ctx => {
    const r = show(
      ctx,
      [
        B.cornerBoard({}),
        B.cornerBoard({ dir: -1 }),
        B.distanceBoard({ n: 100 }),
        B.tyreStack(),
        B.strawBale(),
        B.strawBale({ round: true }),
        B.marshalPost({}),
        B.flagPole({}),
      ],
      0.8,
    );
    const c = new B.SpeedCamera();
    c.group.position.set(8.4, 0, 0);
    ctx.scene.add(c.group);
    ctx.ticks.push(dt => c.update(dt));
    window.__flash = () => c.flash();
    ctx.cam(200, 17, 3, 0, 1.6, 0, 40);
    return r;
  },
  checkpoint: ctx => {
    const r = show(ctx, [B.checkpointArch({})]);
    ctx.cam(200, 26, 1, 0, 3.6, 0, 40);
    return r;
  },
  stand: ctx => {
    const r = show(ctx, [B.stand({})]);
    ctx.cam(215, 24, 3, 0, 2.4, -2, 40);
    return r;
  },
  house: ctx => {
    const n = ctx.num('n', 5),
      list = Array.from({ length: n }, (_, i) => B.house({ seed: ctx.seed + i }));
    const r = show(ctx, list, 0.4);
    ctx.cam(ctx.num('angle', 200), ctx.num('dist', 34), ctx.num('height', 1), 0, 4.6, 0, 45);
    return r;
  },
  arch: ctx => {
    const r = show(ctx, [B.streetArch({ seed: ctx.seed }), B.streetArch({ seed: ctx.seed + 1, span: 12 })], 3);
    ctx.cam(202, 36, 1, 0, 5, 0, 45);
    return r;
  },
  fort: ctx => {
    const f = B.fort();
    ctx.scene.add(f.group);
    ctx.cam(205, 74, 3, 0, 6, 0, 50);
    return { tris: f.triangles };
  },
  lighthouse: ctx => {
    const f = new B.Lighthouse();
    ctx.scene.add(f.group);
    ctx.ticks.push((dt, t) => f.update(dt, t));
    ctx.cam(205, 60, 2, 0, 16, 0, 40);
  },
  jetty: ctx => {
    const r = show(ctx, [B.jetty({})]);
    ctx.cam(235, 26, 7, 0, 0, -8, 45);
    return r;
  },
  stalls: ctx => {
    const r = show(
      ctx,
      Array.from({ length: 5 }, (_, i) => B.stall({ seed: ctx.seed + i })),
      1,
    );
    ctx.cam(200, 17, 1.2, 0, 1.3, 0, 45);
    return r;
  },
  lines: ctx => {
    const a = B.kangaLine({ seed: ctx.seed }),
      b = B.lanternLine({});
    for (let i = 0; i < 3; i++) {
      ctx.scene.add(place(a, { y: 6, z: -i * 7 }));
      ctx.scene.add(place(b, { y: 7, z: -3.5 - i * 7 }));
    }
    ctx.cam(190, 16, -1, 0, 5, 0, 50);
  },
  profiles: ctx => {
    const k = new PaintKit();
    let z = 0;
    for (const n of Object.keys(B.PROFILES)) {
      B.run(
        k,
        n,
        Array.from({ length: 21 }, (_, i) => [-14 + i * 1.4, n === 'deck' || n === 'causeway' ? 1.8 : 0, z + Math.sin(i * 0.25) * 1.2]),
      );
      z -= 3;
    }
    ctx.scene.add(solid(k.build()));
    ctx.cam(215, 22, 9, 0, 0, -6, 45);
    return { tris: k.triangles };
  },
};
export const views = {};
