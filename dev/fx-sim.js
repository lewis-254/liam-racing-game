// A pretend car, a pretend physics and a pretend road for judging effects. Fields follow the CarSim contract. Not shipped.
import * as THREE from 'three';
import { WingRig } from '/src/fx/wings.js';
import { Kit, propMaterial } from '/src/world/kit.js';
import { patch, GLSL_NOISE } from '/src/render/shared.js';
import { rng } from '/src/core/math.js';
import { num, params } from './harness.js';
import { bus } from '/src/core/bus.js';

/** A low red wedge, good enough to judge composition against. Same shape of object as the real CarModel. */
export function makeCar(paint = '#d81e1a') {
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06 }),
    k = new Kit();
  const P = (a, d, w, o) => k.slab(a, w, { bevel: 0.04, ry: Math.PI / 2, x: -w / 2, ...o });
  k.paint(paint);
  P(
    [
      [-2.1, 0.28],
      [2.05, 0.28],
      [2.12, 0.5],
      [2.0, 0.78],
      [1.35, 0.86],
      [0.2, 0.84],
      [-1.1, 0.72],
      [-2.05, 0.5],
    ],
    0,
    1.72,
  );
  k.paint(paint).slab(
    [
      [-0.62, 0.8],
      [1.25, 0.84],
      [0.62, 1.2],
      [-0.02, 1.21],
    ],
    1.18,
    { bevel: 0.05, ry: Math.PI / 2, x: -0.59 },
  );
  k.paint('#0c0f14', { gloss: 0.9 })
    .box(1.12, 0.02, 0.74, { x: 0, y: 1.0, z: -0.42, rx: 0.72 })
    .box(1.02, 0.02, 0.7, { x: 0, y: 1.02, z: 0.92, rx: -0.52 });
  k.paint('#101114').box(1.6, 0.2, 0.1, { y: 0.42, z: 2.1 }).box(1.7, 0.06, 0.3, { y: 0.24, z: 2.02 });
  for (const s of [-1, 1]) {
    k.paint('#ff2a1a', { glow: 1.4 })
      .cyl(0.085, 0.085, 0.05, { x: s * 0.62, y: 0.6, z: 2.12, rx: Math.PI / 2, seg: 14 })
      .cyl(0.085, 0.085, 0.05, { x: s * 0.4, y: 0.6, z: 2.12, rx: Math.PI / 2, seg: 14 });
    k.paint('#22242a').cyl(0.075, 0.085, 0.16, { x: s * 0.3, y: 0.36, z: 2.06, rx: Math.PI / 2, seg: 12, open: true });
    k.paint('#fff6dd', { glow: 1.2 }).box(0.34, 0.1, 0.06, { x: s * 0.6, y: 0.5, z: -2.06 });
    k.paint(paint)
      .box(1.9 * 0.16, 0.5, 1.02, { x: s * 0.82, y: 0.28, z: 1.28, bevel: 0.1 })
      .box(0.26, 0.42, 0.96, { x: s * 0.82, y: 0.28, z: -1.28, bevel: 0.1 });
  }
  k.paint(paint).box(1.6, 0.05, 0.34, { y: 0.88, z: 1.95, bevel: 0.02 });
  const shell = new THREE.Mesh(k.build(), m);
  shell.castShadow = shell.receiveShadow = true;
  body.add(shell);
  const wheels = [];
  for (const [x, z, front] of [
    [-0.82, -1.28, 1],
    [0.82, -1.28, 1],
    [-0.84, 1.28, 0],
    [0.84, 1.28, 0],
  ]) {
    const r = 0.34,
      w = new Kit();
    w.paint('#15151a')
      .cyl(r, r, 0.27, { rz: Math.PI / 2, base: false, seg: 24 })
      .paint('#b9bec7', { gloss: 0.7 });
    for (let i = 0; i < 5; i++) w.box(0.29, 0.05, r * 1.35, { base: false, rx: (i / 5) * Math.PI });
    const pivot = new THREE.Group(),
      spin = new THREE.Group(),
      me = new THREE.Mesh(w.build(), propMaterial());
    me.castShadow = true;
    spin.add(me);
    pivot.add(spin);
    pivot.position.set(x, r, z);
    root.add(pivot);
    wheels.push({ pivot, spin, r, x, z, front: !!front });
  }
  return {
    id: 'farasi',
    root,
    body,
    wheels,
    dims: { length: 4.25, width: 1.9, height: 1.22, wheelbase: 2.56, track: 1.66 },
    exhausts: [new THREE.Vector3(-0.3, 0.36, 2.16), new THREE.Vector3(0.3, 0.36, 2.16)],
    lamps: {
      head: [new THREE.Vector3(-0.6, 0.55, -2.08), new THREE.Vector3(0.6, 0.55, -2.08)],
      tail: [new THREE.Vector3(-0.51, 0.6, 2.15), new THREE.Vector3(0.51, 0.6, 2.15)],
    },
    set() {},
    dispose() {},
  };
}
const Y = new THREE.Vector3(0, 1, 0),
  _q = new THREE.Quaternion();
/** script(t) returns { v, yaw, slip, dir, tier, charge, boost, sunbird, draft, scrape, side, brake, y, up, surface }. */
export class FakeSim {
  constructor(script, surface) {
    this.script = script;
    this.t = 0;
    this.heading = 0;
    Object.assign(this, {
      index: 0,
      carId: 'farasi',
      driver: 'you',
      name: 'Liam',
      isPlayer: true,
      spec: {},
      s: 0,
      d: 0,
      y: 0,
      psi: 0,
      lap: 0,
      progress: 0,
      pos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      vel: new THREE.Vector3(),
      fwd: new THREE.Vector3(0, 0, -1),
      up: new THREE.Vector3(0, 1, 0),
      speed: 0,
      kmh: 0,
      gear: 3,
      rpm: 0.6,
      steer: 0,
      throttle: 1,
      brake: 0,
      grounded: true,
      airTime: 0,
      surface,
      offroad: false,
      wet: surface === 'wet' ? 1 : 0,
      drifting: false,
      driftDir: 1,
      driftTier: 0,
      driftCharge: 0,
      slip: 0,
      warmth: 1,
      boosting: false,
      boostAmt: 0,
      sunbird: 0,
      kick: 0,
      draft: 0,
      scrape: { side: 0, force: 0 },
      pitch: 0,
      roll: 0,
      heave: 0,
      wheelY: [0, 0, 0, 0],
      wheelSpin: 0,
      trick: null,
      place: 1,
      finished: false,
      lapTimes: [],
    });
    if (surface === 'wet') this.surface = 'asphalt';
  }
  step(dt) {
    const c = this.script((this.t += dt)) || {};
    const v = c.v ?? 40,
      dir = c.dir ?? Math.sign(c.yaw || 1),
      y0 = this.y;
    this.heading += (c.yaw || 0) * dt;
    this.slip = c.slip || 0;
    const yaw = this.heading + this.slip * dir;
    this.fwd.set(Math.sin(yaw), 0, -Math.cos(yaw));
    this.quat.setFromAxisAngle(Y, -yaw);
    this.y = c.y || 0;
    this.vel.set(Math.sin(this.heading) * v, (this.y - y0) / dt, -Math.cos(this.heading) * v);
    this.pos.addScaledVector(this.vel, dt);
    this.pos.y = this.y;
    this.s += v * dt;
    this.d = this.pos.x;
    this.speed = v;
    this.kmh = v * 3.6;
    this.steer = (c.yaw || 0) * 0.6 - this.slip * dir;
    const g = this.grounded;
    this.grounded = this.y <= 0.001;
    this.airTime = this.grounded ? (g ? 0 : this.airTime) : this.airTime + dt;
    if (this.grounded && !g) this.airTime = 0;
    this.brake = c.brake || 0;
    this.drifting = (c.slip || 0) > 0.15;
    this.driftDir = dir;
    this.driftTier = c.tier || 0;
    this.driftCharge = c.charge || 0;
    const b = c.boost || 0;
    this.boostAmt += (b - this.boostAmt) * Math.min(1, dt * 9);
    if (this.boostAmt < 0.01) this.boostAmt = 0;
    this.boosting = b > 0;
    this.sunbird = c.sunbird || 0;
    this.draft = c.draft || 0;
    this.scrape.side = c.side || 0;
    this.scrape.force = c.scrape || 0;
    this.kick = c.kick || 0;
    if (c.surface) this.surface = c.surface;
    this.offroad = c.offroad || false;
    this.roll = (c.yaw || 0) * 0.06;
    this.pitch = (c.brake || 0) * 0.02 - b * 0.012;
    this.wheelSpin += (v * dt) / 0.34;
  }
  pose(car, dt) {
    car.root.position.copy(this.pos);
    car.root.quaternion.copy(this.quat);
    car.body.rotation.set(-this.pitch, 0, this.roll);
    car.body.position.y = Math.sin(this.t * 23) * 0.004;
    car.wheels.forEach((w, i) => {
      w.pivot.rotation.y = w.front ? -this.steer * 0.7 : 0;
      w.spin.rotation.x = -this.wheelSpin;
    });
  }
}
/** A road that scrolls for ever, in whatever it is made of, with posts so speed can be read. */
export function makeGround(scene, surface, S) {
  const cols = {
    asphalt: ['#6a6864', '#8d7f63'],
    wet: ['#2a2c33', '#3a3f3a'],
    cobble: ['#8a7f73', '#7d8a5a'],
    dirt: ['#a4512c', '#a8814a'],
    sand: ['#d9bb84', '#e0c592'],
    gravel: ['#8c857a', '#8a8464'],
    grass: ['#7c8d46', '#6f8440'],
    snow: ['#dfe8f0', '#eef4fa'],
    ice: ['#a9cfdf', '#e6f1f7'],
    water: ['#6fa3b0', '#cbb98e'],
    light: ['#2c2160', '#1a1250'],
  }[surface] || ['#6a6864', '#8d7f63'];
  const m = new THREE.MeshStandardMaterial({
    color: '#fff',
    roughness: surface === 'wet' || surface === 'water' ? 0.28 : surface === 'ice' ? 0.18 : 0.93,
  });
  const u = {
    a: { value: new THREE.Color(cols[0]) },
    b: { value: new THREE.Color(cols[1]) },
    w: { value: S.pad || 6.5 },
    l: { value: ['asphalt', 'wet', 'cobble'].includes(surface) ? 1 : 0 },
  };
  patch(m, 'fx-ground', s => {
    s.uniforms.gA = u.a;
    s.uniforms.gB = u.b;
    s.uniforms.gW = u.w;
    s.uniforms.gL = u.l;
    s.vertexShader =
      'varying vec3 vWg;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vWg=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader =
      'varying vec3 vWg;uniform vec3 gA,gB;uniform float gW,gL;\n' +
      GLSL_NOISE +
      '\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `float ax=abs(vWg.x),e=fwidth(ax);float n=fbm3(vWg.xz*.35)*.5+vnoise(vWg.xz*9.)*.25+hash21(floor(vWg.xz*60.))*.12*smoothstep(40.,5.,length(vWg-cameraPosition));vec3 c=mix(gA,gB,smoothstep(gW,gW+.5,ax+n-.4));c*=.72+.56*n;float line=smoothstep(.09+e,.09,abs(ax-gW+.35))+smoothstep(.08+e,.08,ax)*step(.5,fract(vWg.z/9.))*step(gW,20.);c=mix(c,vec3(.82),line*gL*.8);diffuseColor.rgb=c;`,
      );
  });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 1, 1).rotateX(-Math.PI / 2), m);
  g.receiveShadow = true;
  scene.add(g);
  const k = new Kit(),
    r = rng(9);
  if (S.wall)
    k.paint('#c9c2b4')
      .box(0.5, 0.95, 900, { x: S.wall + 0.35, bevel: 0.06 })
      .paint('#d8452a')
      .box(0.52, 0.16, 900, { x: S.wall + 0.35, y: 0.62 });
  if (S.props !== false)
    for (let i = 0; i < 90; i++) {
      const z = 60 - i * 14;
      k.paint('#efe9dc')
        .box(0.12, 0.9, 0.12, { x: 9, z })
        .box(0.12, 0.9, 0.12, { x: -9, z })
        .paint('#e0221b')
        .box(0.13, 0.2, 0.13, { x: 9, y: 0.7, z })
        .box(0.13, 0.2, 0.13, { x: -9, y: 0.7, z });
      const s = r.sign();
      k.paint(r.pick(['#6c7a44', '#7f8a4c', '#5b6b40'])).ball(r.range(1.2, 3), {
        ico: 1,
        x: s * r.range(14, 60),
        y: 0.8,
        z: z + r.range(-6, 6),
        s: [1, 0.8, 1],
      });
      if (i % 3 === 0) k.paint('#574434').cyl(0.12, 0.22, 5, { x: -s * r.range(13, 34), z: z + 3, seg: 6 });
    }
  const mesh = new THREE.Mesh(k.build(), propMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return {
    follow(p) {
      g.position.x = Math.round(p.x / 100) * 100;
      g.position.z = Math.round(p.z / 100) * 100;
      mesh.position.z = Math.min(0, Math.round((p.z + 200) / 126) * 126);
      if (!S.pad) mesh.position.x = 0;
    },
  };
}
const still = () => ({ v: 0 });
const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * clamp01(t),
  LEFT = () => num('left', 5);
export const shows = {
  sunbird: {
    loop: 9,
    script: t => ({
      v: 40 + 32 * clamp01(t - 1),
      yaw: 0.1 * Math.sin(t * 0.8),
      boost: t > 1 && t < 1 + LEFT() ? 1 : 0,
      sunbird: t < 1 ? 0 : Math.max(0, 1 - (t - 1) / LEFT()),
    }),
  },
  sunslide: {
    loop: 9,
    pad: 90,
    props: false,
    script: t => ({
      v: 52,
      yaw: 0.62 * clamp01((t - 1) * 2),
      dir: 1,
      slip: 0.4 * clamp01((t - 1) * 3),
      tier: t < 2 ? 1 : 2,
      boost: 1,
      sunbird: t < 0.2 ? 0 : Math.max(0, 1 - (t - 0.2) / 7),
    }),
  },
  drift: {
    loop: 7,
    pad: 90,
    props: false,
    script: t => ({
      v: 27,
      yaw: 0.62,
      dir: 1,
      slip: 0.5 * clamp01(t * 3) * (t < 5.4 ? 1 : 0),
      tier: t < 1.2 ? 0 : t < 2.4 ? 1 : t < 3.8 ? 2 : t < 5.4 ? 3 : 0,
      charge: (t * 0.8) % 1,
      boost: t > 5.4 && t < 6.6 ? 0.6 : 0,
    }),
  },
  boost: { loop: 5, script: t => ({ v: 34 + 40 * clamp01(t - 0.6), yaw: 0.06 * Math.sin(t), boost: t > 0.8 ? 1 : 0 }) },
  drive: { loop: 12, script: t => ({ v: num('v', 42), yaw: 0.16 * Math.sin(t * 0.9) }) },
  slide: { loop: 8, pad: 90, props: false, script: t => ({ v: 30, yaw: 0.55, dir: 1, slip: 0.42 * clamp01(t * 2) }) },
  scrape: { loop: 5, wall: 1.0, script: t => ({ v: 44, side: t > 0.4 ? 1 : 0, scrape: t > 0.4 ? 0.9 : 0 }) },
  jump: { loop: 4, script: t => ({ v: 40, y: t < 0.6 ? 0 : t < 1.7 ? Math.max(0, 6.2 * (t - 0.6) - 5.64 * (t - 0.6) ** 2) : 0 }) },
  brake: { loop: 5, script: t => ({ v: Math.max(4, 55 - 20 * Math.max(0, t - 0.3)), brake: t > 0.3 && t < 3 ? 1 : 0 }) },
  draft: { loop: 5, script: t => ({ v: 60, draft: clamp01(t) }) },
  launch: { loop: 4, script: t => ({ v: t < 0.5 ? 0.5 : 14 * (t - 0.5) }) },
  burst: {
    loop: 3,
    script: t => ({ v: num('v', 0) }),
    cam: 'chase',
    tick({ fx, sim, state, t }) {
      const n = params.get('name') || 'geyser';
      if (!state.done && t > 0.2) {
        state.done = true;
        const d = num('ahead', 14);
        const p = new THREE.Vector3(sim.pos.x + sim.fwd.x * d, num('up', 0), sim.pos.z + sim.fwd.z * d);
        fx.burst(n, p, { size: num('size', 1), dir: n === 'finish' ? sim.fwd : undefined, color: params.get('color') || undefined });
      }
    },
  },
  weather: {
    script: t => ({ v: num('v', 30), yaw: 0.08 * Math.sin(t) }),
    start({ fx }) {
      const k = params.get('kind') || 'rain';
      fx.weather(k.includes(',') ? k.split(',') : k, num('amount', 1), 0);
    },
  },
  enter: { loop: 4, surface: 'water', script: t => ({ v: num('v', 46), yaw: 0.1 * Math.sin(t), surface: t < 0.5 ? 'asphalt' : 'water' }) },
  events: {
    loop: 5,
    script: t => ({ v: num('v', 40) }),
    tick({ sim, state, t }) {
      const L = [
        [0.3, 'car:pickup', { kind: 'coin' }],
        [0.8, 'car:pickup', { kind: 'nitro' }],
        [1.4, 'car:pickup', { kind: 'egg' }],
        [2.2, 'car:wall', { force: 12, side: 1 }],
        [3, 'car:wall', { force: 6, side: -1 }],
      ];
      state.n ??= 0;
      while (state.n < L.length && t > L[state.n][0]) {
        const e = L[state.n++];
        bus.emit(e[1], { car: sim, d: sim.d + 0.6, ...e[2] });
      }
    },
  },
  marks: {
    loop: 9,
    pad: 90,
    props: false,
    script: t => ({ v: 22, yaw: 0.5 * Math.sin(t * 1.1), slip: 0.4 * clamp01(t), dir: Math.sign(Math.sin(t * 1.1)) }),
  },
  wings: {
    script: t => ({ v: 60 * num('move', 1), yaw: 0.12 * Math.sin(t * 0.9), sunbird: t < 0.2 ? 0 : Math.max(0, 1 - (t - 0.2) / num('last', 5)) }),
    dist: 7,
    tick({ fx, sim, car, state, dt }) {
      const r = (state.rig ||= new WingRig(fx.wings));
      if (sim.sunbird > 0 && !r.on && !r.live) r.ignite();
      if (sim.sunbird <= 0) r.release();
      car.root.updateMatrixWorld();
      r.update(dt, car.root.matrixWorld.elements, car.dims, sim.steer, sim.speed, sim.sunbird);
    },
  },
  kinds: {
    car: false,
    script: still,
    cam: 'fixed',
    fixed: [0, 2.6, 13, 0, 1.6, 0],
    props: false,
    pad: 60,
    tick({ fx, dt }) {
      const K = ['smoke', 'dust', 'sand', 'spray', 'snow', 'steam', 'flame'];
      K.forEach((k, i) => {
        const x = (i - (K.length - 1) / 2) * 2.7;
        for (let j = 0; j < 1; j++)
          if (Math.random() < 26 * dt)
            fx.spawn(k, x, 0.15, 0, 0.9, k === 'steam' || k === 'smoke' || k === 'dust' ? 1.4 : 4.6, 0, { n: 1, spread: 0.6, ground: 0 });
      });
    },
  },
  sparks: {
    car: false,
    script: still,
    cam: 'fixed',
    fixed: [0, 1.8, 8, 0, 1, 0],
    props: false,
    pad: 60,
    tick({ fx, dt }) {
      const K = ['spark', 'sparkWhite', 'sparkGold', 'sparkFlame', 'ember', 'glint'];
      K.forEach((k, i) => {
        const x = (i - (K.length - 1) / 2) * 2;
        const n = Math.random() < 90 * dt ? 2 : 1;
        if (Math.random() < (i > 3 ? 20 : 60) * dt * 2)
          fx.spawn(k, x, i > 3 ? 0.8 : 0.12, 0, i > 3 ? 0 : 1.2, i > 3 ? 0.6 : 4, 0, { n, spread: i > 3 ? 1 : 2.4, ground: 0 });
      });
    },
  },
  bits: {
    car: false,
    script: still,
    cam: 'fixed',
    fixed: [0, 1.6, 4.4, 0, 1.1, 0],
    props: false,
    pad: 60,
    tick({ fx, dt }) {
      const K = ['feather', 'petal', 'confetti', 'debris', 'shell'];
      const C = ['#ffb21a', '#e0221b', '#12B5AE', '#7A5BE0', '#FF7E98', '#fffdf6'];
      K.forEach((k, i) => {
        const x = (i - (K.length - 1) / 2) * 1.35;
        if (Math.random() < 9 * dt * (i ? 2 : 1))
          fx.spawn(k, x, i < 3 ? 2.2 : 0.3, 0, 0, i < 3 ? 0.3 : 4.5, 0, {
            spread: 0.8,
            ground: 0,
            size: i === 1 || i === 2 ? 2 : 1.4,
            color: k === 'confetti' ? C[(Math.random() * 6) | 0] : undefined,
          });
      });
    },
  },
};
