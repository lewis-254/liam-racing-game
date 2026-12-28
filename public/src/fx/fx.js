// Effects, front door. new Fx(scene) then spawn / burst / car / weather / update. See docs/CONTRACTS.md.
import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { save } from '../core/save.js';
import { G } from '../render/shared.js';
import { Air, lin } from './common.js';
import { Particles, P, lifeOf } from './particles.js';
import { Glows } from './glows.js';
import { Ribbons } from './ribbons.js';
import { Skids, SKID, RUT } from './skids.js';
import { Jets } from './jets.js';
import { Wings } from './wings.js';
import { Draft } from './draft.js';
import { Bursts } from './bursts.js';
import { Weather } from './weather.js';
import { CarFx } from './car.js';
import { listen } from './listen.js';

/** Bursts that belong to a moving car, and ones that stand on the ground at pos. */
const RIDE = new Set(['pickupCoin', 'pickupNitro', 'pickupEgg', 'sunbirdIgnite', 'crash', 'splash']),
  STAND = new Set(['geyser', 'bassRing', 'lightning', 'splash', 'finish', 'sunbirdIgnite']);
const PARTS = ['particles', 'glows', 'ribbons', 'skids', 'jets', 'wings', 'draft', 'bursts'],
  NONE = {};
/** What each kind of ground does under a tyre. cloud / fan: how much hangs, how much is thrown. col is a default: worlds repaint it with fx.ground(). */
const SURFACES = {
  asphalt: { hard: true, skid: SKID.rubber },
  cobble: { hard: true, skid: SKID.rubber },
  dirt: { skid: SKID.rut, puff: P.dust, grit: P.grain, cloud: 1, dense: 0.95, fan: 0.8, up: 1, size: 0.8, col: '#c08a66', chip: '#7d4428' },
  sand: { skid: SKID.sandRut, puff: P.veil, grit: P.grain, cloud: 1.15, dense: 1, fan: 1.5, up: 1.05, size: 1.1, col: '#ecd3a4' },
  gravel: {
    skid: SKID.gravelRut,
    puff: P.dust,
    grit: P.grain,
    cloud: 0.75,
    dense: 0.75,
    fan: 0.9,
    up: 1.05,
    size: 0.8,
    col: '#b7ab98',
    chip: '#8b8275',
  },
  grass: { skid: SKID.grassRut, puff: P.dust, grit: P.grain, cloud: 0.3, dense: 0.5, fan: 0.5, up: 0.9, size: 0.6, col: '#9c8a5c', chip: '#6f8036' },
  water: { skid: -1, puff: P.mist, grit: P.drops, cloud: 1.1, dense: 0.8, fan: 1.9, up: 1.25, size: 1.15, col: '#e2eff4' },
  snow: { skid: SKID.snow, puff: P.veil, grit: P.powder, cloud: 1.2, dense: 1, fan: 1.8, up: 1, size: 1, col: '#f1f7ff' },
  ice: { skid: SKID.ice, puff: P.veil, grit: P.powder, cloud: 0.34, dense: 0.6, fan: 1.05, up: 0.85, size: 0.75, col: '#e4f3fb' },
  light: { skid: SKID.light, puff: P.mist, grit: -1, cloud: 0, dense: 0.3, fan: 0.8, up: 0.9, size: 0.4, col: '#ffd890' },
};

const PALE = [0.78, 0.66, 0.52]; // dust in the air is paler than the ground it came from
export class Fx {
  /** listen: false stops it from reacting to the game's own events (listen.js), for pages that want to fire everything by hand. */
  constructor(scene, o = NONE) {
    this.scene = scene;
    this.off = o.listen === false ? null : listen(this);
    this.last = { name: '', t: -1, x: 0, y: 0, z: 0 };
    this.reducedFlashes = undefined; // undefined: do what the saved settings say
    const q = (this.q = quality.particles),
      air = (this.air = new Air(scene));
    this.cars = new Set();
    this.particles = new Particles(scene, air);
    this.glows = new Glows(scene, air);
    this.ribbons = new Ribbons(scene, air, q);
    this.skids = new Skids(scene, air, q);
    this.jets = new Jets(scene, air);
    this.wings = new Wings(scene, air);
    this.draft = new Draft(scene, air);
    this.bursts = new Bursts(scene, air, this);
    this.sky = new Weather(scene, air, this);
    this.floor = new THREE.Vector3();
    this._tier();
    this.surf = {};
    for (const k in SURFACES) {
      const s = { id: k, hard: false, ...SURFACES[k] };
      if (s.col) s.col = lin(s.col);
      if (s.chip) s.chip = lin(s.chip);
      this.surf[k] = s;
    }
    // One real light that goes wherever the brightest effect is, so fire lights the car, the walls and the trees. It is always in the scene (its power drops to nothing) because adding a light later would rebuild every material.
    this.bulb = q >= 1 ? new THREE.PointLight(0xffffff, 0, 30, 1.7) : null;
    if (this.bulb) {
      this.bulb.name = 'fx:bulb';
      scene.add(this.bulb);
    }
    this.want = { w: 0, x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, i: 0 };
    this.ramp = 1;
  }
  /** Follow a change of quality while running: everything thins out or fills up, nothing is rebuilt. Smoke thins slower than sparks do, or it falls apart into balls. */
  _tier() {
    const q = (this.q = quality.particles);
    this.tier = quality.tier;
    this.thick = q < 1 ? Math.sqrt(q) : q;
    this.particles.fat = 1 + 0.4 * Math.max(0, 1 - q);
    this.sky.thin(q);
  }
  get night() {
    return G.uNight.value;
  }
  /** o: { size: times the usual size, life: seconds (else the kind's own), color, n, spread: m/s of scatter, ground: height } */
  spawn(kind, x, y, z, vx = 0, vy = 0, vz = 0, o = NONE) {
    this.particles.spawn(
      kind,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      o.ground ?? y - 0.3,
      o.size ?? 1,
      o.life ? o.life / lifeOf(kind) : 1,
      o.color ? lin(o.color) : null,
      o.n ?? 1,
      o.spread ?? 0,
    );
  }
  /** pos: Vector3. o: { size, color, dir: Vector3, vel: Vector3, ground: height }. Near a car the burst travels with it, so pickups are not left behind. */
  burst(name, pos, o = NONE) {
    const L = this.last,
      now = this.air.time;
    if (name === L.name && now - L.t < 0.08 && (pos.x - L.x) ** 2 + (pos.y - L.y) ** 2 + (pos.z - L.z) ** 2 < 9) return;
    L.name = name;
    L.t = now;
    L.x = pos.x;
    L.y = pos.y;
    L.z = pos.z; // the same thing announced twice
    let v = o.vel,
      gy = o.ground;
    const c = this._near(pos, 7);
    if (c) {
      if (!v && RIDE.has(name)) v = c.sim.vel;
      if (gy === undefined) gy = c.sim.pos.y - (c.sim.y || 0);
    }
    if (gy === undefined) gy = STAND.has(name) ? pos.y : pos.y - 0.5;
    this.bursts.run(name, pos.x, pos.y, pos.z, o.size ?? 1, o.color ? lin(o.color) : null, o.dir || null, v ? v.x : 0, v ? v.y : 0, v ? v.z : 0, gy);
  }
  _near(p, r) {
    let b = r * r,
      best = null;
    for (const c of this.cars) {
      const q = c.sim.pos,
        d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
      if (d < b) {
        b = d;
        best = c;
      }
    }
    return best;
  }
  /** rain snow sand embers petals mist feathers fireflies ash, or null. Also takes a list or { petals: .6, mist: .3 } to layer them. color repaints it. */
  weather(kind, amount = 1, seconds = 2, color) {
    this.sky.set(kind, amount, seconds, color);
  }
  car(model, sim, o) {
    const c = new CarFx(this, model, sim, o);
    this.cars.add(c);
    return c;
  }
  /** Repaint the ground for a world: fx.ground({ dirt: '#C2451E', sand: '#E8D3A8' }). Takes colours, or any of the numbers in SURFACES. */
  ground(map) {
    for (const k in map) {
      const s = this.surf[k];
      if (!s) continue;
      const v = map[k];
      let c = null;
      if (typeof v === 'string') {
        c = lin(v);
        s.col = c.map((x, i) => x + (PALE[i] - x) * 0.3);
        if (s.chip) s.chip = c.map(x => x * 0.55);
      } else {
        Object.assign(s, v, v.col ? { col: lin(v.col) } : null);
        c = s.col;
      }
      if (k in RUT) {
        this.skids.u.uRut.value[RUT[k]].set(c[0], c[1], c[2]).multiplyScalar(0.8);
      }
    }
  }
  /** Ask for the roaming light this frame. The strongest request near a camera wins. */
  lamp(x, y, z, r, g, b, i) {
    const p = this.bulb?.position;
    if (!p) return;
    const near = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 < 64,
      w = (i / (80 + this.air.near(x, y, z))) * (near ? 1.4 : 1),
      W = this.want;
    if (w > W.w) {
      W.w = w;
      W.x = x;
      W.y = y;
      W.z = z;
      W.r = r;
      W.g = g;
      W.b = b;
      W.i = i;
    }
  }
  /** Once a frame, after every car's update. */
  update(dt, cameras) {
    if (this.tier !== quality.tier) this._tier();
    this.glows.dim = (this.reducedFlashes ?? save.data.settings.reducedFlashes) ? 0.35 : 1;
    this.air.update(dt, Array.isArray(cameras) ? cameras : cameras ? [cameras] : null);
    this.air.follow(this.cars);
    const b = this.bulb,
      W = this.want;
    if (b) this._bulb(b, W, dt);
    this.floor.copy(G.uPlayer.value);
    this.sky.update(dt);
    for (let i = 0; i < PARTS.length; i++) this[PARTS[i]].flush();
  }
  /** The light lets go of one place before it lights the next, so it never jumps. Something far brighter (lightning) does not wait. */
  _bulb(b, W, dt) {
    const p = b.position,
      far = W.w > 0 && (p.x - W.x) ** 2 + (p.y - W.y) ** 2 + (p.z - W.z) ** 2 > 64;
    if (W.w <= 0 || (far && b.intensity > 3 && W.i < b.intensity * 4)) b.intensity *= Math.exp(-18 * dt);
    else {
      if (far) this.ramp = W.i > 500 || W.i < 6 ? 1 : 0.1;
      this.ramp = Math.min(1, this.ramp + dt * 7);
      p.set(W.x, W.y, W.z);
      b.color.setRGB(W.r, W.g, W.b);
      b.intensity = W.i * this.ramp;
    }
    if (b.intensity < 0.01) b.intensity = 0;
    W.w = 0;
  }
  clear() {
    for (const k of PARTS) this[k].clear();
    this.sky.clear();
    this.last.t = -1;
  }
  dispose() {
    this.off?.();
    for (const c of [...this.cars]) c.dispose();
    for (const k of PARTS) this[k].dispose();
    this.sky.dispose();
    if (this.bulb) this.bulb.removeFromParent();
  }
}
