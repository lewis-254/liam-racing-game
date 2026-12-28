// Test scenes for the city files. Not shipped.
import * as B from '/src/world/props/structures.js';
import { place, PaintKit, solid, STREET } from '/src/world/props/signs.js';
import * as THREE from 'three';
export const row = (ctx, list, gap = 2, o = {}) => {
  const F = new B.Batch();
  const w = list.map(p => p.dims.w),
    T = w.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
  let x = -T / 2;
  list.forEach((p, i) => {
    F.add(p, { x: x + w[i] / 2, z: o.z || 0, ry: p.ry || 0 });
    x += w[i] + gap;
  });
  F.force = ctx.params.has('lod') ? ctx.lod : null;
  ctx.scene.add(F.group);
  ctx.ticks.push(() => F.update(ctx.h.camera));
  return { tris: list.map(p => p.lods.map(l => l.triangles)), size: list.map(p => [p.dims.w, p.dims.h, p.dims.d].map(v => +v.toFixed(1))) };
};
export const props = {
  blocks: ctx => {
    STREET.value = 1;
    const r = row(
      ctx,
      Array.from({ length: ctx.num('n', 6) }, (_, i) => B.midrise({ seed: ctx.seed + i })),
      0.3,
    );
    ctx.cam(ctx.num('angle', 196), ctx.num('dist', 44), ctx.num('height', -5), ctx.num('tx', 0), ctx.num('ty', 9), 0, ctx.num('fov', 60));
    return r;
  },
  arcade: ctx => {
    STREET.value = 1;
    const r = row(ctx, [B.arcade({ seed: ctx.seed }), B.arcade({ seed: ctx.seed + 1, bays: 4 })], 2);
    ctx.cam(ctx.num('angle', 200), ctx.num('dist', 24), ctx.num('height', 0), 0, 2.4, 0, 55);
    return r;
  },
  road: ctx => {
    STREET.value = 1;
    const r = row(
      ctx,
      [
        B.expresswayPier({ seed: ctx.seed }),
        B.busStage({ seed: ctx.seed }),
        B.kiosk({ seed: ctx.seed }),
        B.kiosk({ seed: ctx.seed + 1 }),
        B.utilityPole({}),
        B.neonSign({ name: 'kahawa' }),
        B.billboard({}),
      ],
      3,
    );
    ctx.cam(ctx.num('angle', 198), ctx.num('dist', 46), ctx.num('height', 0), 0, 5, 0, 55);
    return r;
  },
  over: ctx => {
    STREET.value = 1;
    const F = new B.Batch();
    F.add(B.gantry({}), { z: 0 });
    F.add(B.footbridge({ seed: ctx.seed }), { z: -24 });
    ctx.scene.add(F.group);
    if (ctx.params.has('lod')) F.force = ctx.lod;
    const L = new B.StreetLamps({
      items: [0, 1, 2, 3, 4].flatMap(i => [
        { x: -12, z: 14 - i * 22, ry: Math.PI / 2 },
        { x: 12, z: 14 - i * 22, ry: -Math.PI / 2 },
      ]),
    });
    ctx.scene.add(L.group);
    ctx.ticks.push(() => {
      F.update(ctx.h.camera);
      L.update(ctx.h.camera);
    });
    ctx.cam(ctx.num('angle', 188), ctx.num('dist', 34), ctx.num('height', -2), 0, 5, 0, 60);
    return { tris: F.items.map(i => i.prop.lods.map(l => l.triangles)) };
  },
  towers: ctx => {
    STREET.value = ctx.num('street', 1);
    const ids = ctx.params.get('ids'),
      list = ids ? ids.split(',').map((id, i) => B.tower({ id, seed: ctx.seed + i })) : B.towers({ seed: ctx.seed });
    const r = row(ctx, list, 8);
    ctx.cam(ctx.num('angle', 196), ctx.num('dist', 300), ctx.num('height', 20), ctx.num('tx', 0), ctx.num('ty', 70), 0, ctx.num('fov', 60));
    return r;
  },
};
