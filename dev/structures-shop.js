// Test scene for workshop.js, lit and framed exactly as game/garage.js does it. Not shipped.   ?prop=workshop&car=<id>&angle=<rad>
import { Workshop, WORKSHOP_LIGHT } from '/src/world/props/workshop.js';
import * as THREE from 'three';
const LIGHT = {
  zenith: '#5b7d94',
  mid: '#d9b98a',
  horizon: '#ffdfa8',
  ground: '#7a5a40',
  sunGlow: '#ffcf86',
  sunDir: [0.62, 0.42, 0.66],
  sun: { color: '#ffd9a0', intensity: 4.2 },
  ambient: { sky: '#d8c3a4', ground: '#7a5234', intensity: 0.62 },
  env: 0.75,
  fog: { density: 0.0012, max: 0.35 },
  exposure: 1.02,
  clouds: null,
  grade: { contrast: 1.05, saturation: 1.06, warmth: 0.12, vignette: 0.4 },
  bloom: { threshold: 1, strength: 0.5, radius: 0.7 },
  rays: 0.3,
  wet: 0,
  snow: 0,
  night: 0,
};
export const props = {
  workshop: async ctx => {
    const { h, scene, num, params } = ctx,
      st = h.stage;
    const t0 = performance.now(),
      w = new Workshop(),
      ms = Math.round(performance.now() - t0);
    scene.add(w.group);
    for (const o of [...scene.children])
      if (o !== w.group && o.isMesh && (o.name === 'ground' || o.geometry?.type === 'PlaneGeometry' || o.geometry?.type === 'CircleGeometry'))
        o.visible = false;
    if (h.ground) h.ground.visible = false;
    const LT = params.get('light') === 'new' ? WORKSHOP_LIGHT : LIGHT;
    st.setAtmosphere(LT, 0);
    st.refreshEnvironment();
    window.__light = () => {
      st.setAtmosphere(LIGHT, 0);
      st.refreshEnvironment();
    };
    if (params.get('car') !== 'none')
      try {
        const { createCar } = await import('/src/car/models/index.js');
        const m = createCar(params.get('car') || 'safari', { detail: 'high' });
        m.root.position.copy(w.carSpot);
        m.root.rotation.y = num('angle', 0.7);
        m.set({ steer: 0.28, spin: 0, brake: 0, lights: 0.35, boost: 0, egg: 0.6, crack: 0, dirt: 0, ghost: 0, gold: 0, time: 0, dt: 0.016 });
        scene.add(m.root);
        window.__car = a => {
          m.root.rotation.y = a;
          w.turn(a);
        };
        if (params.has('turn')) w.turn(num('angle', 0.7));
      } catch (e) {
        console.warn('no car', e.message);
      }
    const c = h.camera;
    h.manualCamera = true;
    const view = (x, y, z, lx, ly, lz, fov) => {
      c.position.set(x, y, z);
      c.fov = fov;
      c.updateProjectionMatrix();
      c.lookAt(lx, ly, lz);
      h.target.set(0, 0, 0);
    };
    const std = () => {
      const wide = innerWidth / innerHeight > 1.15;
      view(0.4, 1.88, wide ? 8.4 : 11.5, wide ? -1.35 : 0, wide ? 0.85 : -0.22, 0, 36);
    };
    std();
    window.__std = std;
    window.__view = view;
    let t = num('t', 3);
    ctx.ticks.push(dt => {
      t += dt;
      w.update(dt, t);
    });
    window.__w = w;
    return { buildMsShop: ms, shopTris: w.triangles };
  },
};
export const views = {};
