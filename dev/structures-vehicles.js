// Test scenes for vehicles.js. Not shipped.
import * as V from '/src/world/props/vehicles.js';
import { place, solid, structMaterial, PaintKit } from '/src/world/props/signs.js';
import * as THREE from 'three';
import { rng } from '/src/core/math.js';
const line = (ctx, list, gap = 0.8, o = {}) => {
  const F = V.Fleet ? new V.Fleet() : null,
    r = rng(ctx.seed),
    W = list.map(p => p.dims.width),
    T = W.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
  let x = -T / 2;
  list.forEach((p, i) => {
    const col = r.pick(V.CAR_COLORS),
      at = { x: x + W[i] / 2, z: 0, ry: o.ry ?? 0 };
    if (F) F.add(p, { ...at, color: col });
    else {
      const m = place(p, { ...at, lod: Math.min(ctx.lod, p.lods.length - 1) });
      ctx.scene.add(m);
    }
    x += W[i] + gap;
  });
  if (F) {
    F.force = ctx.params.has('lod') ? ctx.lod : null;
    ctx.scene.add(F.group);
    ctx.ticks.push(() => F.update(ctx.h.camera));
  }
  return { tris: list.map(p => p.lods.map(l => l.triangles)), dims: list.map(p => [p.dims.length, p.dims.width, p.dims.height]) };
};
const float = (ctx, list, xs, zs) => {
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(400, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#17929a', roughness: 0.16 }),
  );
  sea.position.y = 0.01;
  sea.receiveShadow = true;
  ctx.scene.add(sea);
  const F = new V.Fleet();
  list.forEach((p, i) => F.add(p, { x: xs[i], z: zs[i], ry: ctx.num('ry', 1.15) }));
  F.force = ctx.params.has('lod') ? ctx.lod : null;
  ctx.scene.add(F.group);
  ctx.ticks.push(() => F.update(ctx.h.camera));
  return { tris: list.map(p => p.lods.map(l => l.triangles)) };
};
export const props = {
  train: ctx => {
    const pts = [];
    for (let i = 0; i <= 14; i++) pts.push([-140 + i * 24, 0.55, -8 + Math.sin(i * 0.3) * 14]);
    const T = new V.Train({ path: pts, coaches: ctx.num('n', 5), speed: 0, s: ctx.num('s', 190) });
    ctx.scene.add(T.group);
    window.__train = T;
    if (ctx.params.has('lod')) T.batch.force = ctx.lod;
    ctx.ticks.push((dt, t) => T.update(dt, t, ctx.h.camera));
    ctx.cam(ctx.num('angle', 150), ctx.num('dist', 26), ctx.num('height', 2), ctx.num('tx', 38), 2.4, ctx.num('tz', 0), 45);
    return { tris: [T.batch.items[0], T.batch.items[1]].map(i => i.prop.lods.map(l => l.triangles)), length: T.length };
  },
  boats: ctx => {
    const r = float(
      ctx,
      [
        V.dhow({ seed: 1 }),
        V.dhow({ seed: 3 }),
        V.dhow({ seed: 2, state: 'moored' }),
        V.ngalawa({ seed: 1 }),
        V.ngalawa({ seed: 2, state: 'moored' }),
        V.buoy(),
      ],
      [-13, 1, 15, -6.5, 8, 2],
      [2, -4, 1, 9, 9, 10],
    );
    ctx.cam(ctx.num('angle', 205), ctx.num('dist', 34), ctx.num('height', 3), 0, 4, 0, 45);
    return r;
  },
  matatus: ctx => {
    const r = line(ctx, V.matatus(), 1.1);
    ctx.cam(ctx.num('angle', 28), ctx.num('dist', 17), 2.2, 0, 1.3, 0, 45);
    return r;
  },
  cars: ctx => {
    const r = line(
      ctx,
      [
        V.car('hatch'),
        V.car('saloon'),
        V.car('saloon', { taxi: true }),
        V.car('estate'),
        V.car('jeep'),
        V.car('pickup', { seed: 2 }),
        V.car('jeep', { safari: true }),
      ],
      0.9,
    );
    ctx.cam(ctx.num('angle', 28), ctx.num('dist', 14), 2.4, 0, 0.8, 0, 45);
    return r;
  },
  bigs: ctx => {
    const r = line(ctx, [V.van(), V.bus('city'), V.bus('shule'), V.bus('mbali'), V.lorry('kasuku'), V.lorry('maji'), V.lorry('ndizi')], 1.3);
    ctx.cam(ctx.num('angle', 30), ctx.num('dist', 25), 4, 0, 1.4, 0, 45);
    return r;
  },
  small: ctx => {
    const r = line(
      ctx,
      [
        V.tukTuk({}),
        V.tukTuk({ seed: 3 }),
        V.boda('solo'),
        V.boda('pair', { seed: 2 }),
        V.boda('eggs', { seed: 3 }),
        V.boda('milk', { seed: 4 }),
        V.handcart({}),
        V.handcart({ load: 'sacks', seed: 2 }),
      ],
      0.9,
    );
    ctx.cam(ctx.num('angle', 28), ctx.num('dist', 10), 1.2, 0, 0.8, 0, 45);
    return r;
  },
};
