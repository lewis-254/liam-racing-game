// The living picture behind the title and the menus: your car, parked in the furthest world you have reached, while the camera drifts.
import * as THREE from 'three';
import { G } from '../render/shared.js';
import { damp } from '../core/math.js';
import { CarSim } from '../car/physics.js';
import { tuned } from '../car/specs.js';
import { calm } from '../ui/dom.js';
import { slide } from '../ui/room.js';
import { CarView } from './carview.js';
import { ShotCam } from './camera.js';
import { playerEntry } from './goals.js';
const V = new THREE.Vector3(),
  R = new THREE.Vector3();
export class Backdrop {
  /** world.def.postcard: { at, d, yaw (radians from the road), shots: [{t, from, to, look, fov}] }. Compose for an empty window with the car right of the middle: the picture slides by itself when a menu would cover the car. */
  constructor(app, world) {
    this.app = app;
    this.world = world;
    this.t = 0;
    this.i = 0;
    this.k = 0;
    this.still = true;
    const pc = world.def.postcard || {},
      me = playerEntry(app.save),
      sim = (this.sim = new CarSim(world.track, tuned(me.carId), { isPlayer: true }));
    Object.assign(sim, { paint: me.paint, paint2: me.paint2, number: me.number });
    sim.put(world.track.sAt(pc.at ?? 0.3), pc.d ?? 2.4);
    sim.psi = pc.yaw ?? 0.35;
    sim.warmth = 0.6;
    sim.steerAng = -0.25;
    this.track = world.track;
    this.car = new CarView(sim, { scene: app.stage.scene, detail: 'high', night: world.v.lights || 0, soil: world.soil });
    this.shots = pc.shots || [{ t: 26, from: { car: 1, f: 6.6, r: 4.4, h: 1.0 }, to: { car: 1, f: 5.0, r: -5.4, h: 1.5 }, look: 'car', fov: 38 }];
    this.cam = new ShotCam(1);
    this.view = { camera: this.cam.cam, rect: [0, 0, 1, 1], fx: {} };
    app.stage.views = [this.view];
    app.stage.setReflection(null);
    this.layout();
    this.update(0);
  }
  layout() {
    this.cam.cam.aspect = innerWidth / innerHeight;
    this.still = true;
  }
  /** The car as the camera sees it before the lens slides: [left, top, right, bottom] in fractions of the window. Null when it is behind the camera. */
  carBox() {
    const c = this.sim,
      [w, l] = c.spec.half,
      cam = this.cam.cam,
      out = [9, 9, -9, -9];
    cam.updateMatrixWorld();
    R.crossVectors(c.fwd, c.up).normalize();
    for (let i = 0; i < 8; i++) {
      V.copy(c.pos)
        .addScaledVector(c.fwd, i & 1 ? l : -l)
        .addScaledVector(R, i & 2 ? w : -w)
        .addScaledVector(c.up, i & 4 ? c.spec.tall || 1.25 : 0)
        .applyMatrix4(cam.matrixWorldInverse);
      if (V.z > -0.4) return null;
      V.applyMatrix4(cam.projectionMatrix);
      const x = (V.x + 1) / 2,
        y = (1 - V.y) / 2;
      out[0] = Math.min(out[0], x);
      out[1] = Math.min(out[1], y);
      out[2] = Math.max(out[2], x);
      out[3] = Math.max(out[3], y);
    }
    return out;
  }
  /** Slide the picture so that whatever screen is open does not cover the car. */
  settle(dt) {
    const at = this.cam.slide,
      ui = this.app.ui;
    Object.assign((this.was ||= {}), at);
    at.x = at.y = 0;
    at.wide = 1;
    this.cam.lens();
    if (ui?.open) this.room = ui.room;
    const to = slide(this.carBox(), this.room, this.cam.cam.aspect);
    for (const k in to) at[k] = this.still || calm() ? to[k] : damp(this.was[k], to[k], 4.5, dt);
    if (ui?.open) this.still = false;
    this.cam.lens();
  }
  update(dt) {
    this.t += dt;
    this.k += dt;
    const s = this.shots[this.i % this.shots.length];
    if (this.k > s.t) {
      this.k = 0;
      this.i++;
      if (this.shots.length > 1) this.still = true;
    }
    const ping = this.shots.length === 1 ? 0.5 - 0.5 * Math.cos((this.t / s.t) * Math.PI) : this.k / s.t;
    this.sim.frozen = true;
    this.sim.step(dt || 1 / 60);
    this.car.update(dt, { lights: this.world.v.lights || 0 });
    this.cam.frame(this.track, this.shots[this.i % this.shots.length], ping, this.sim);
    this.settle(dt);
    G.uPlayer.value.copy(this.sim.pos);
    this.app.stage.focus.copy(this.sim.pos);
    this.world.update(dt, { cameras: [this.cam.cam], cars: [this.sim], player: this.sim, idle: true });
    const m = this.world.mirror ? this.world.mirror(this.sim) : null;
    if (m) this.app.stage.setReflection(m);
    else if (this.world.v.mirror) this.app.stage.setReflection({ point: this.sim.f.p, normal: this.sim.f.u, amount: this.world.v.mirror });
    this.app.fx?.update(dt, [this.cam.cam]);
  }
  dispose() {
    this.car.dispose();
    this.app.stage.setReflection(null);
  }
}
