// One car on screen: its model, what it trails and how it sounds. Reads the simulation, never writes it.
import * as THREE from 'three';
import { createCar } from '../car/models/index.js';
import { TAU, clamp, damp, sat } from '../core/math.js';
import { hideFromCarCube } from '../render/env.js';

const Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1),
  Q = new THREE.Quaternion(),
  U = new THREE.Vector3(),
  D = new THREE.Vector3(),
  R = new THREE.Vector3();
const swing = t => t * t * (3 - 2 * t);
const PALE = new THREE.Color('#c9b196'); // dust that has settled is paler than the ground it came from

export class CarView {
  /** night: 0..1, how dark it is (dark roads get the lamp pod). soil: the colour of this world's dirt. */
  constructor(sim, { scene, fx = null, audio = null, detail = 'high', ghost = 0, gold = 0, night = 0, soil = null, egg = detail !== 'low' }) {
    this.sim = sim;
    this.scene = scene;
    this.ghost = ghost;
    this.gold = gold;
    this.dirt = 0;
    this.audio = audio;
    this.engine = null;
    this.t = 0;
    this.model = createCar(sim.carId, {
      paint: sim.paint || undefined,
      paint2: sim.paint2 || undefined,
      number: sim.number ?? undefined,
      plate: sim.name || undefined,
      pod: night > 0.4,
      detail,
      egg,
    });
    if (soil) this.model.set({ dirtColor: new THREE.Color(soil).lerp(PALE, 0.3) });
    if (sim.isPlayer && !ghost) hideFromCarCube(this.model.root); // paint reflects the world, not itself
    this.wheelY = this.model.wheels.map(w => w.pivot.position.y);
    scene.add(this.model.root);
    this.fx = fx && !ghost ? fx.car(this.model, sim) : null;
    this.state = { steer: 0, spin: 0, brake: 0, lights: 0, boost: 0, egg: 0, crack: 0, dirt: 0, ghost, gold, time: 0, dt: 0 };
  }
  update(dt, { lights = 0, dirtRate = 0, crack = 0 } = {}) {
    const c = this.sim,
      m = this.model,
      r = m.root,
      o = this.state;
    this.t += dt;
    r.visible = !c.hidden;
    r.position.copy(c.pos);
    r.quaternion.copy(c.quat);
    // spins and tricks turn the whole car about its own middle, not about the ground
    let yaw = c.stunt || 0,
      roll = 0;
    if (c.trick) {
      const a = swing(c.trick.t) * TAU * c.trick.dir;
      c.trick.kind === 'roll' ? (roll = a) : (yaw += a);
    }
    if (yaw) r.quaternion.multiply(Q.setFromAxisAngle(Y, -yaw));
    if (roll) {
      U.set(0, 0.62, 0).applyQuaternion(r.quaternion);
      r.position.add(U);
      r.quaternion.multiply(Q.setFromAxisAngle(Z, -roll));
      U.set(0, 0.62, 0).applyQuaternion(r.quaternion);
      r.position.sub(U);
    }
    m.body.position.y = c.heave;
    m.body.rotation.x = c.pitch;
    m.body.rotation.z = c.roll;
    for (let i = 0; i < 4; i++) {
      const w = m.wheels[i];
      if (w) w.pivot.position.y = this.wheelY[i] + c.wheelY[i];
    }
    this.dirt = clamp(
      this.dirt + dirtRate * dt * sat(c.speed / 30) * (c.surface === 'dirt' || c.surface === 'sand' ? 1 : c.surface === 'water' ? -8 : 0.05),
      0,
      1,
    );
    o.air = c.falling > 0 || roll ? 6 : c.grounded ? 0 : clamp(c.y - (c.g?.h || 0), 0, 6);
    o.steer = c.steerAng;
    o.spin = c.wheelSpin;
    o.brake = c.brake > 0.1 ? 1 : 0;
    o.lights = c.wink ? (lights > 0.5 ? 0.15 : 1) : lights; // a rival flashes when passing
    o.boost = Math.max(c.boostAmt, c.kick * 0.6);
    o.egg = c.warmth;
    o.crack = crack;
    o.dirt = this.dirt;
    o.ghost = c.ghosted > 0 && !c.noDraft /* the race is over: no more shimmer */ ? 0.5 + 0.3 * Math.sin(this.t * 22) : this.ghost;
    o.gold = Math.max(this.gold, c.sunT > 0 ? 1 : 0);
    o.time = this.t;
    o.dt = dt;
    {
      const b = this.audio?.music?.beat;
      o.beat = b && (b.phase || b.beat || b.bar) ? b : null;
    }
    m.set(o);
    this.fx?.update(dt);
  }
  /** Engine note, placed around the listening camera. Pass cam null for the player's own car. */
  sound(dt, cam, camVel) {
    if (!this.audio) return;
    const c = this.sim;
    if (c.hidden || (c.out && !(c.retire > 0))) return this.hush();
    /* a car that is out is heard for as long as it rolls */ if (!this.engine)
      this.engine = this.audio.engine(c.carId, { player: c.isPlayer && !cam });
    if (!cam) return this.engine?.update(c, dt, { pan: 0, distance: 0, doppler: 1 });
    D.copy(c.pos).sub(cam.position);
    const dist = D.length() || 1;
    D.multiplyScalar(1 / dist);
    R.set(1, 0, 0).applyQuaternion(cam.quaternion);
    const closing = camVel ? (camVel.x - c.vel.x) * D.x + (camVel.y - c.vel.y) * D.y + (camVel.z - c.vel.z) * D.z : 0;
    this.engine?.update(c, dt, { pan: clamp(D.dot(R), -1, 1) * 0.8, distance: dist, doppler: clamp(1 + closing / 343, 0.75, 1.35) });
  }
  hush() {
    this.engine?.stop();
    this.engine = null;
  }
  dispose() {
    this.hush();
    this.fx?.dispose();
    this.scene.remove(this.model.root);
    this.model.dispose();
  }
}
