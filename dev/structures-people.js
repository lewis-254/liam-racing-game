// Test scenes for people.js. Not shipped.
import * as H from '/src/world/props/people.js';
import { PaintKit, solid, structMaterial, place } from '/src/world/props/signs.js';
import * as THREE from 'three';
import { G } from '/src/render/shared.js';
import { rng } from '/src/core/math.js';
const crowd = (ctx, items, exc = 0.6, o = {}) => {
  const c = new H.Crowd({ items, seed: ctx.seed, ...o });
  ctx.scene.add(c.group);
  c.excitement(exc);
  c.exc.value = exc;
  ctx.ticks.push(dt => c.update(dt, ctx.h.camera));
  window.__crowd = c;
  return c;
};
export const props = {
  // one of each kind and action, side by side
  people: ctx => {
    const kinds = ['man', 'kanzu', 'kanga', 'dress', 'youth', 'child', 'marshal'],
      acts = ['idle', 'clap', 'wave', 'cheer', 'phone', 'flag', 'umbrella', 'kid', 'banner', 'sit'];
    const items = [];
    const n = ctx.num('n', 12);
    for (let i = 0; i < n; i++)
      items.push({
        x: (i - (n - 1) / 2) * 1.15,
        y: 0,
        z: 0,
        ry: 0,
        kind: ctx.params.get('kind') || kinds[i % kinds.length],
        action: ctx.params.get('act') || acts[i % acts.length],
      });
    G.uPlayer.value.set(ctx.num('px', 0), 0, 30);
    const c = crowd(ctx, items, ctx.num('exc', 0.7), { near: ctx.lod === 0 ? 999 : 0, mid: ctx.lod === 1 ? 999 : 0, thin: false });
    if (ctx.lod === 0) c.dist[1] = 1000;
    ctx.cam(180, ctx.num('dist', 13), 0.4, 0, 1.1, 0, 32);
    return { tris: c.meshes.map(m => m.geometry.index.count / 3) };
  },
  crowd: ctx => {
    const items = [];
    for (const s of [-1, 1]) items.push(...H.rowsOf([s * 11, -90], [s * 11, 10], { rows: 2, fill: 0.85, look: [-s, 0], seed: 3 + s }));
    G.uPlayer.value.set(0, 0, 0);
    const c = crowd(ctx, items, ctx.num('exc', 0.5));
    ctx.cam(0, 8, 1.3, 0, 1, 0, 60);
    window.__drive = z => {
      G.uPlayer.value.set(0, 0, z);
    };
    return { people: c.n };
  },
  posed: ctx => {
    const l = [H.marshal({}), H.fisherman({}), H.vendor({ seed: 2 }), H.baoPlayers({}), H.kidOnWall({ seed: 2 }), H.kidOnWall({ seed: 5 })];
    let x = -5.2;
    l.forEach((p, i) => {
      ctx.scene.add(place(p, { x, y: i > 3 ? 1.2 : 0, lod: ctx.lod }));
      x += [2, 2.4, 2.6, 2, 1, 1][i];
    });
    const k = new PaintKit();
    k.paint('#cbbfa8', { gloss: -0.9 }).block(2, 0.46, 0.5, { b: 0.06, x: 1.8, z: -0.05 }).block(2.6, 1.2, 0.4, { b: 0.06, x: 4.3, z: -0.16 });
    ctx.scene.add(solid(k.build()));
    ctx.cam(184, 13, 0.6, 0, 1, 0, 34);
    return { tris: l.map(p => p.lods.map(q => q.triangles)) };
  },
};
