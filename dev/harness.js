// Dev harness: a Stage, an orbit camera, a neutral daylight set and __ready. Not shipped.
//   const h = await harness({ dist: 9, height: 2, target: [0,.7,0] });  h.scene.add(thing);  h.onFrame(dt => ...);  h.start();
// URL params: ?angle=35&dist=9&height=2&spin=0&q=high&sky=day|dusk|night|dawn&ground=1&fov=35
import * as THREE from 'three';
import { Stage } from '/src/render/stage.js';
import { quality } from '/src/core/quality.js';
export const params = new URLSearchParams(location.search);
export const num = (k, d) => (params.has(k) ? +params.get(k) : d);
export const SKIES = {
  day: {
    zenith: '#2e6fb5',
    mid: '#7db6dc',
    horizon: '#f2e6cf',
    ground: '#a89a86',
    sunGlow: '#ffd9a0',
    sunDir: [0.5, 0.62, 0.45],
    sun: { color: '#fff1d8', intensity: 3.6 },
    ambient: { sky: '#bcd9f5', ground: '#8f7f68', intensity: 1 },
    fog: { density: 0.0008 },
    exposure: 0.95,
  },
  dusk: {
    zenith: '#33406f',
    mid: '#c26a5a',
    horizon: '#ffb35c',
    ground: '#7a4a3a',
    sunGlow: '#ff9a4a',
    sunDir: [0.75, 0.16, -0.6],
    sun: { color: '#ffb070', intensity: 3.4 },
    ambient: { sky: '#a78bb0', ground: '#6b4636', intensity: 0.8 },
    fog: { density: 0.0013 },
    exposure: 1,
  },
  night: {
    zenith: '#060a1c',
    mid: '#101a38',
    horizon: '#263156',
    ground: '#0c1020',
    sunGlow: '#7f9cff',
    sunDir: [-0.4, 0.6, 0.5],
    sun: { color: '#9db4ff', intensity: 0.7 },
    ambient: { sky: '#33446f', ground: '#151826', intensity: 0.7 },
    fog: { density: 0.0014 },
    exposure: 1.15,
  },
  dawn: {
    zenith: '#5a7fb0',
    mid: '#e9b7b7',
    horizon: '#ffe0c0',
    ground: '#b48c8c',
    sunGlow: '#ffc9a0',
    sunDir: [0.8, 0.2, 0.35],
    sun: { color: '#ffd9b8', intensity: 2.8 },
    ambient: { sky: '#d9c6de', ground: '#a98880', intensity: 1 },
    fog: { density: 0.0016 },
    exposure: 1,
  },
};
export async function harness({ dist = 9, height = 2.2, target = [0, 0.7, 0], ground = true, sky = 'day', fov = 35, angle = 35 } = {}) {
  quality.set(params.get('q') || 'high');
  document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:block';
  document.body.append(cv);
  const stage = new Stage(cv),
    scene = stage.scene;
  stage.setAtmosphere(SKIES[params.get('sky') || sky]);
  stage.refreshEnvironment?.();
  if (num('ground', ground ? 1 : 0)) {
    const g = new THREE.Mesh(
      new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.92 }),
    );
    g.receiveShadow = true;
    scene.add(g);
  }
  const camera = new THREE.PerspectiveCamera(num('fov', fov), innerWidth / innerHeight, 0.1, 4000),
    t = new THREE.Vector3(...target);
  let a = (num('angle', angle) * Math.PI) / 180;
  const spin = num('spin', 0),
    D = num('dist', dist),
    H = num('height', height);
  const place = () => {
    camera.position.set(t.x + Math.sin(a) * D, t.y + H, t.z - Math.cos(a) * D);
    camera.lookAt(t);
  };
  place();
  stage.views = [{ camera, rect: [0, 0, 1, 1], fx: {} }];
  const subs = [];
  let frames = 0,
    last = performance.now();
  const h = {
    THREE,
    stage,
    scene,
    camera,
    target: t,
    params,
    onFrame: f => subs.push(f),
    orbit: deg => {
      a = (deg * Math.PI) / 180;
      place();
    },
    manualCamera: false,
    start() {
      addEventListener('resize', () => {
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
        stage.resize();
      });
      const loop = now => {
        const dt = Math.min(0.05, (now - last) / 1000) || 0.016;
        last = now;
        if (spin) a += spin * dt;
        if (!h.manualCamera) place();
        for (const f of subs) f(dt);
        stage.focus.copy(t);
        stage.render(dt);
        if (++frames === 12) window.__ready = true;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
  };
  window.__h = h;
  return h;
}
