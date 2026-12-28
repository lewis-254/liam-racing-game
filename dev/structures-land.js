// Test scenes for structures_land.js. Not shipped.
import * as B from '/src/world/props/structures.js';
import { place, PaintKit, solid } from '/src/world/props/signs.js';
import * as THREE from 'three';
import { Train } from '/src/world/props/vehicles.js';
const row = (ctx, list, gap = 2) => {
  const F = new B.Batch();
  const w = list.map(p => p.dims.w),
    T = w.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
  let x = -T / 2;
  list.forEach((p, i) => {
    F.add(p, { x: x + w[i] / 2, ry: p.ry || 0 });
    x += w[i] + gap;
  });
  F.force = ctx.params.has('lod') ? ctx.lod : null;
  ctx.scene.add(F.group);
  ctx.ticks.push(() => F.update(ctx.h.camera));
  return { tris: list.map(p => p.lods.map(l => l.triangles)), size: list.map(p => [p.dims.w, p.dims.h, p.dims.d].map(v => +v.toFixed(1))) };
};
export const props = {
  railway: ctx => {
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push([-300 + i * 30, ctx.num('y', 15) + Math.sin(i * 0.5) * 3, -14 + Math.sin(i * 0.22) * 16]);
    const R = new B.Railway({ path: pts, ground: x => (Math.abs(x) > 190 ? 6 : 0), cross: [[0, -10]] });
    ctx.scene.add(R.group);
    const T = new Train({ path: R.path, coaches: 6, speed: 0, s: ctx.num('s', 372) });
    ctx.scene.add(T.group);
    ctx.ticks.push((dt, t) => T.update(dt, t, ctx.h.camera));
    ctx.ticks.push(() => R.update(ctx.h.camera));
    ctx.cam(ctx.num('angle', 200), ctx.num('dist', 46), ctx.num('height', 1.4), ctx.num('tx', 0), 6, -10, 50);
    return { tris: R.batch.items.map(i => i.prop.lods.map(l => l.triangles)), piers: R.piers.length };
  },
  moto: ctx => {
    const r = row(ctx, [B.valveStation(), B.wellhead(), B.coolingTower(), B.turbineHall()], 5);
    const P = new B.SteamPipes({
      path: Array.from({ length: 14 }, (_, i) => [-85 + i * 13, 0, 16 + Math.sin(i * 0.4) * 5]),
      portals: [120],
      seed: 2,
    });
    ctx.scene.add(P.group);
    ctx.ticks.push(() => P.update(ctx.h.camera));
    ctx.cam(ctx.num('angle', 200), ctx.num('dist', 62), ctx.num('height', 8), 0, 5, 0, 55);
    return { ...r, pipes: P.batch.items.map(i => i.prop.lods.map(l => l.triangles)), vents: P.vents.length };
  },
  summit: ctx => {
    const r = row(ctx, [B.mountainHut({ seed: ctx.seed }), B.snowPole({}), B.snowPole({ seed: 1 }), B.roadSign({ name: 'warn:barafu' })], 3);
    const w = new B.WeatherStation();
    w.group.position.set(-13, 0, 0);
    ctx.scene.add(w.group);
    ctx.ticks.push((dt, t) => w.update(dt, t));
    ctx.scene.add(
      B.ropeLine([
        [-16, 0, 6],
        [-11, 0, 6.4],
        [-6, 0, 6.2],
        [-1, 0, 6.6],
        [4, 0, 6.2],
      ]),
    );
    ctx.G.uSnow.value = ctx.num('snow', 0.8);
    ctx.cam(ctx.num('angle', 200), ctx.num('dist', 24), 2, -2, 3, 0, 50);
    return r;
  },
  piers: ctx => {
    const k = new PaintKit();
    ['twiga', 'zebra', 'jua', 'twiga', 'nyota', null].forEach((art, i) =>
      k.group({ x: (i - 2.5) * 6, ry: i * 0.35 }, () => B.pier(k, 11, { art, seed: i + 1, lod: ctx.lod })),
    );
    ctx.scene.add(solid(k.build()));
    ctx.cam(ctx.num('angle', 195), ctx.num('dist', 30), 1, 0, 5, 0, 45);
    return { tris: k.triangles };
  },
  bush: ctx => {
    const r = row(
      ctx,
      [
        B.waterTower(),
        B.rangerPost({ seed: ctx.seed }),
        Object.assign(B.windsock(), { ry: B.downwind() }),
        B.roadSign({ name: 'warn:tembo' }),
        B.roadSign({ name: 'sign:uwanja' }),
      ],
      2,
    );
    const w = new B.WindPump();
    w.group.position.set(-26, 0, 1);
    ctx.scene.add(w.group);
    ctx.ticks.push((dt, t) => w.update(dt, t));
    ctx.cam(ctx.num('angle', 197), ctx.num('dist', 34), ctx.num('height', 2), 0, 4, 0, 50);
    return r;
  },
};
