// The scenes behind dev/structures.html. Not shipped.
import { harness, params, num, SKIES } from './harness.js';
import * as THREE from 'three';
import { G } from '/src/render/shared.js';
import { rng } from '/src/core/math.js';
import * as S from '/src/world/props/signs.js';
const MODULES = [
  './structures-props.js',
  './structures-people.js',
  './structures-vehicles.js',
  './structures-land.js',
  './structures-city.js',
  './structures-shop.js',
  './structures-views.js',
];
const NIGHT = { day: 0, dawn: 0.12, dusk: 0.4, night: 1 };
export async function run() {
  await S.loadSigns();
  const name = params.get('prop') || 'tools',
    view = params.get('view'),
    seed = num('seed', 1),
    lod = num('lod', 0);
  const h = await harness({ dist: 12, height: 4, target: [0, 2, 0], angle: 205 });
  const sky = k => {
    h.stage.setAtmosphere({ ...SKIES[k], night: NIGHT[k], wet: num('wet', 0), snow: num('snow', 0) });
    h.stage.refreshEnvironment?.();
    G.uNight.value = NIGHT[k];
  };
  sky(params.get('sky') || 'day');
  window.__sky = sky;
  window.__cam = (a, d, y, tx, ty, tz, fov) => {
    h.manualCamera = true;
    const r = (a * Math.PI) / 180,
      t = new THREE.Vector3(tx ?? 0, ty ?? 2, tz ?? 0);
    h.camera.position.set(t.x + Math.sin(r) * d, t.y + y, t.z - Math.cos(r) * d);
    if (fov) {
      h.camera.fov = fov;
      h.camera.updateProjectionMatrix();
    }
    h.camera.lookAt(t);
    h.target.copy(t);
  };
  const ctx = { h, scene: h.scene, seed, lod, params, num, S, G, THREE, rng, fields: [], ticks: [], cam: (...a) => window.__cam(...a) };
  const reg = await registry();
  const f = view ? reg.views[view] : reg.props[name];
  if (!f) throw new Error('no such prop ' + name + '. have: ' + Object.keys(reg.props).join(' '));
  const t0 = performance.now();
  const r = (await f(ctx)) || {};
  const ms = performance.now() - t0;
  let t = 0;
  h.onFrame(dt => {
    t += dt;
    for (const f2 of ctx.fields) f2.update(h.camera);
    for (const f2 of ctx.ticks) f2(dt, t);
  });
  h.start();
  window.__info = () => ({ calls: h.stage.renderer.info.render.calls, tris: h.stage.renderer.info.render.triangles, buildMs: Math.round(ms), ...r });
}
async function registry() {
  const props = {
    tools: ({ scene }) => {
      const k = new S.PaintKit();
      k.paint('#e9dfca', { gloss: -0.9 }).wall(
        [
          [-4, 0],
          [4, 0],
          [4, 5],
          [-4, 5],
        ],
        [S.archPts(-2, 0, 1.4, 2.4, 'ogee'), S.archPts(1.6, 1.2, 1.2, 1.7, 'pointed'), S.archPts(3.2, 1.2, 0.8, 1.4, 'flat')],
        { deep: 0.45 },
      );
      k.paint('#3c2a20').box(8, 5, 0.1, { z: -0.5 });
      k.paint('#c2451e').block(1.2, 0.8, 0.8, { b: 0.07, x: -5.4 });
      k.paint('#c9ccd2', { gloss: 0.8 }).block(0.8, 2, 0.8, { b: 0.1, x: -5.4, y: 0.8, taper: 0.6 });
      k.print('shop:mama-pima', 3.2, 0, { x: 2, y: 4, z: 0.06, glow: -0.8 });
      k.print('door', 1.3, 2.3, { x: -2, y: 1.15, z: -0.35 });
      k.paint('#ffd27a', { glow: -2 }).ball(0.16, { x: 0, y: 3, z: 0.4 });
      k.paint('#556').sweep(
        [
          [-0.3, 0],
          [-0.3, 0.5],
          [-0.1, 0.9],
          [0.1, 0.9],
          [0.3, 0.5],
          [0.3, 0],
        ],
        [
          [-6, 0, 3],
          [-2, 0, 4],
          [2, 0, 4],
          [6, 0, 3],
        ],
        { caps: true },
      );
      scene.add(S.solid(k.build()));
      const c = new S.PaintKit();
      c.paint('#eee').cyl(0.05, 0.06, 5, { x: 5, z: 1 });
      c.cloth('flag:rally', 2.1, 1.4, { kind: 'flag', x: 5.05, y: 4.2, z: 1 });
      c.cloth('kanga:haraka', 2, 1.35, { x: -1.2, y: 4.6, z: 1.8 });
      c.cloth('kanga:bahari', 2, 1.35, { x: 1, y: 4.6, z: 1.8 });
      c.cable([-4, 4.7, 1.8], [4, 4.7, 1.8], 0.1, 0.02);
      c.cloth('banner:check', 6, 0.56, { kind: 'taut', x: 0, y: 5.6, z: 1 });
      scene.add(S.solid(c.build(), S.structMaterial({ cloth: true })));
      const t = new S.PaintKit();
      t.paint('#b9a58c').tower(
        [
          [-6, 5],
          [6, 5],
          [6, -5],
          [-6, -5],
        ],
        0,
        40,
        'grid',
        { seed: 3 },
      );
      t.paint('#8fa0a8').tower(
        [
          [-6, 5],
          [6, 5],
          [6, -5],
          [-6, -5],
        ].map(p => [p[0] + 14, p[1]]),
        0,
        60,
        'curtain',
        { seed: 5 },
      );
      t.paint('#c9b8a0').tower(
        [
          [-6, 5],
          [6, 5],
          [6, -5],
          [-6, -5],
        ].map(p => [p[0] - 14, p[1]]),
        0,
        30,
        'flats',
        { seed: 6 },
      );
      const m = S.solid(t.build(), S.structMaterial({ facade: true }));
      m.position.z = -26;
      scene.add(m);
    },
  };
  const views = {};
  for (const f of MODULES) {
    const m = await import(f);
    Object.assign(props, m.props || {});
    Object.assign(views, m.views || {});
  }
  return { props, views };
}
