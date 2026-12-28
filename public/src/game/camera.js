// Cameras. The chase camera lives in track space too, so it can never end up inside a cliff, under a bridge or through a tunnel roof.
import * as THREE from 'three';
import { clamp, damp, lerp, sat, smooth, wrapAngle, Spring, ease } from '../core/math.js';
import { Track } from '../track/track.js';

const A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  D = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  G = { h: 0, hs: 0, ramp: null };
export const VIEWS = ['chase', 'far', 'bonnet', 'classic'];
export class ChaseCam {
  constructor(aspect = 1.6) {
    this.cam = new THREE.PerspectiveCamera(62, aspect, 0.25, 9000);
    this.f = Track.frame();
    this.g = Track.frame();
    this.view = 'chase';
    this.yaw = 0;
    this.dist = 6;
    this.h = 2.2;
    this.fov = 62;
    this.trauma = 0;
    this.t = 0;
    this.y = 0;
    this.side = 0;
    this.up = new THREE.Vector3(0, 1, 0);
    this.dip = new Spring(0, 130, 16);
    this.bank = 0;
    this.shake = 1;
    this.look = new THREE.Vector3();
    this.first = true;
  }
  hit(x) {
    this.trauma = Math.min(1, this.trauma + x * this.shake);
  }
  land(impact) {
    if (impact > 3) this.dip.kick(-Math.min(impact, 14) * 0.12);
  }
  snap(car) {
    this.first = true;
    this.update(car, 1 / 60);
    this.first = true;
    this.update(car, 1 / 60);
  }
  /** wide phones held upright still need to see the road: keep a minimum horizontal field of view */
  setFov(v) {
    const a = this.cam.aspect,
      minH = (58 * Math.PI) / 180,
      vf = (v * Math.PI) / 180,
      h = 2 * Math.atan(Math.tan(vf / 2) * a);
    this.cam.fov = clamp(h < minH ? (2 * Math.atan(Math.tan(minH / 2) / a) * 180) / Math.PI : v, 20, 96);
    this.cam.updateProjectionMatrix();
  }
  update(car, dt) {
    // a fall is watched from the road, never from the bonnet: down there is nothing but the inside of the ground
    const view = this.view === 'bonnet' && car.falling > 0 ? 'chase' : this.view;
    if (view !== this.now) {
      this.now = view;
      this.first = true;
      this.cam.near = 0.25;
    }
    const tr = car.track,
      k = this.first ? 1e3 : 1,
      sp = sat(car.speed / 78),
      bo = car.boostAmt,
      sun = car.sunT > 0 ? 1 : 0,
      roof = Math.max(0, (car.spec.tall || 1.25) - 1.25);
    this.t += dt; // roof: see over a van
    const slip = car.slip;
    this.dip.step(dt);
    if (view === 'classic') {
      const f = tr.at(car.s + 9, this.f),
        h = 40 + sp * 6,
        see = h * Math.tan((this.cam.fov * Math.PI) / 360);
      this.up.lerp(tr.tagged('mag', f.i) ? f.u : UP, 1 - Math.exp(-14 * k * dt)).normalize(); // in a loop, above is where the road says it is: from the sky there is nothing to see but its underside
      this.cam.position.copy(f.p).addScaledVector(this.up, h);
      this.cam.up.copy(f.t).addScaledVector(this.up, -f.t.dot(this.up)).normalize();
      this.cam.lookAt(f.p);
      this.open = damp(this.open || 0, tr.has('tunnel', car.s + 9 - see) || tr.has('tunnel', car.s + 9 + see) ? 1 : 0, 7 * k, dt);
      this.cam.near = Math.max(0.25, (h - 5) * this.open); // a tunnel loses its roof: from up here there would be nothing else to see
      this.setFov(46);
      this.first = false;
      return;
    }
    if (view === 'bonnet') {
      this.cam.position
        .copy(car.pos)
        .addScaledVector(car.up, 1.12 + roof * 0.5 + this.dip.x * 0.2)
        .addScaledVector(car.fwd, 0.1);
      A.copy(car.pos).addScaledVector(car.fwd, 30).addScaledVector(car.up, 0.7);
      this.cam.up.copy(car.up).lerp(UP, 0.3).normalize();
      this.cam.lookAt(A);
      this.fov = damp(this.fov, 66 + sp * 9 + bo * 9, 5 * k, dt);
      this.setFov(this.fov);
      this.jitter(sp, bo, dt);
      this.first = false;
      return;
    }
    const far = this.view === 'far' ? 1.5 : 1,
      wantYaw = car.phi * 0.62 + (car.phi + slip) * 0.22;
    this.yaw = this.first ? wantYaw : this.yaw + wrapAngle(wantYaw - this.yaw) * (1 - Math.exp(-7.5 * dt));
    this.dist = damp(this.dist, (5.3 + roof * 1.0 + sp * 0.95 + bo * 1.15 + sun * 0.7) * far * (car.spec.half[1] > 2.2 ? 1.08 : 1), 4.2 * k, dt);
    this.h = damp(
      this.h,
      (1.95 + roof * 1.3 + sp * 0.12 + (car.grounded ? 0 : 0.35)) *
        (far > 1 ? 1.4 : 1) *
        (car.spec.half[1] > 2.28 && car.carId !== 'duma' ? 1.12 : 1),
      4 * k,
      dt,
    );
    this.y = damp(this.y, car.falling > 0 ? 0 : car.y, (car.grounded ? 14 : 7) * k, dt);
    const cs = car.s - Math.cos(this.yaw) * this.dist;
    let cd = car.d - Math.sin(this.yaw) * this.dist;
    const f = tr.at(cs, this.f);
    cd = clamp(cd, -f.wl + 0.45, f.wr - 0.45);
    const loop = tr.tagged('mag', car.f.i) ? 1 : 0;
    const roadUp = this.first ? 1 : 0;
    this.up
      .lerp(
        A.copy(UP)
          .lerp(car.f.u, loop ? 1 : 0.35)
          .normalize(),
        1 - Math.exp(-(loop ? 14 : 5) * dt * (roadUp ? 99 : 1)),
      )
      .normalize();
    this.cam.position
      .copy(f.p)
      .addScaledVector(f.r, cd)
      .addScaledVector(loop ? f.u : UP, this.h + this.y * 0.8 + this.dip.x * 0.5);
    if (!loop) {
      const minY = car.pos.y - car.y + this.h * 0.55;
      if (this.cam.position.y < minY) this.cam.position.y = lerp(this.cam.position.y, minY, 0.8);
    }
    // look into the corner; inside a loop, look less far ahead, or the road curling up overhead drags the car off the bottom of the screen
    this.coil = damp(this.coil || 0, loop, 5, dt);
    const near = 1 - this.coil * 0.55,
      g = tr.at(car.s + (10 + car.speed * 0.28) * near, this.g);
    B.copy(g.p)
      .addScaledVector(g.r, car.d * 0.55)
      .addScaledVector(g.u, 0.6);
    A.copy(car.pos).addScaledVector(this.up, 1.05 + roof * 0.35 - this.y * 0.12);
    this.side = damp(this.side, 0.3 + sp * 0.1, 4, dt);
    A.lerp(B, this.side * (1 - this.coil * 0.45));
    this.first ? this.look.copy(A) : this.look.lerp(A, 1 - Math.exp(-16 * dt));
    this.cam.up.copy(this.up);
    this.bank = damp(this.bank, clamp(-car.lat * 0.0011 - slip * 0.05, -0.075, 0.075), 4, dt);
    this.cam.lookAt(this.look);
    if (this.cam.aspect < 1) this.hold(car);
    this.cam.rotateZ(this.bank);
    this.fov = damp(this.fov, 57 + sp * 9 + bo * 10 + sun * 5 + car.kick * 3 - (car.brake || 0) * 3, (bo > 0.5 ? 6 : 3.2) * k, dt);
    this.setFov(this.fov);
    this.jitter(sp, bo, dt);
    this.first = false;
  }
  /** An upright phone sees little to the sides: however far the camera looks into the bend, the car stays off the edges. */
  hold(car) {
    A.copy(car.pos).sub(this.cam.position).applyQuaternion(Q.copy(this.cam.quaternion).invert());
    const at = Math.atan2(A.x, -A.z),
      most = Math.atan(Math.tan((this.cam.fov * Math.PI) / 360) * this.cam.aspect * 0.4);
    if (Math.abs(at) > most) this.cam.rotateY(Math.sign(at) * most - at);
  }
  jitter(sp, bo, dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const a = (this.trauma * this.trauma * 0.055 + Math.pow(sp, 4) * 0.0016 + bo * 0.0022) * this.shake,
      t = this.t * 31;
    if (a > 1e-5) {
      this.cam.rotateX(Math.sin(t * 1.1) * Math.sin(t * 0.37) * a);
      this.cam.rotateY(Math.sin(t * 0.93 + 1) * Math.sin(t * 0.41 + 2) * a);
      this.cam.rotateZ(Math.sin(t * 0.77 + 4) * a * 0.7);
    }
  }
}

/** Film shots placed in track space. shot: { t: seconds, from: {at|s, d, h}, to: {at|s, d, h}, look: {at|s, d, h} | 'car', lookTo, fov, fovTo, ease } */
export class ShotCam {
  constructor(aspect) {
    this.cam = new THREE.PerspectiveCamera(45, aspect, 0.25, 9000);
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.slide = { x: 0, y: 0, wide: 1 };
  }
  pt(tr, q, out, car) {
    if (q.world) return out.copy(q.world);
    if (q === 'car') return out.copy(car.pos).addScaledVector(UP, 0.7);
    if (q.car) {
      return out
        .copy(car.pos)
        .addScaledVector(car.fwd, q.f || 0)
        .addScaledVector(A.crossVectors(car.fwd, UP).normalize(), q.r || 0)
        .addScaledVector(UP, q.h || 0);
    }
    const s = q.s ?? tr.sAt(q.at);
    tr.toWorld(s, q.d || 0, 0, out);
    out.y += q.h || 0;
    return out;
  }
  frame(tr, shot, k, car) {
    const e = (ease[shot.ease] || (x => x))(sat(k));
    this.pt(tr, shot.from, this.a, car);
    if (shot.to) {
      this.pt(tr, shot.to, this.b, car);
      this.a.lerp(this.b, e);
    }
    this.cam.position.copy(this.a);
    this.pt(tr, shot.look, this.a, car);
    if (shot.lookTo) {
      this.pt(tr, shot.lookTo, this.b, car);
      this.a.lerp(this.b, e);
    }
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(this.a);
    const v = lerp(shot.fov || 45, shot.fovTo || shot.fov || 45, e);
    this.cam.fov = this.cam.aspect < 1 ? Math.min(85, v * 1.45) : v;
    this.lens();
  }
  /** A shifted lens moves the picture across the screen without turning the camera. shift: up, to make room for a conversation below; slide: { x, y, wide }, to put the car where a menu leaves space */
  lens() {
    const { x, y, wide: z } = this.slide,
      up = (this.shift || 0) - y,
      a = this.cam.aspect * 1000;
    if (x || up || z !== 1) this.cam.setViewOffset(a, 1000, a * ((1 - z) / 2 - x * z), 1000 * ((1 - z) / 2 + up * z), a * z, 1000 * z);
    else if (this.cam.view) this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }
}
/** Television, for the winner: a camera that rides ahead of the car and turns round it slowly, from the flag until the next race. It puts the car where the picture is free: under the place
 *  and the time at first, then beside the results, by sliding the lens and not by turning away. The road under the lens is the car's own, so no wall ever comes between them. */
const PLATE = [0.06, 0.5, 0.94, 0.86]; // under the place and the time, over the black bar
export class TvCam {
  /** Where the screen on top leaves the picture open: { box } as in ui/room.js, or null. The race says how to find out; the film's replay stands behind the same results. */
  static open = null;
  constructor(aspect) {
    this.cam = new THREE.PerspectiveCamera(30, aspect, 0.25, 9000);
    this.f = Track.frame();
    this.up = new THREE.Vector3(0, 1, 0);
    this.t = 0;
    this.side = 0;
    this.lift = 0;
    this.box = null;
  }
  update(car, dt) {
    const tr = car.track,
      { cam, box: was } = this,
      first = !was,
      want = TvCam.open?.()?.box || PLATE,
      k = first ? 1 : 1 - Math.exp(-4.5 * dt);
    this.t += dt;
    const box = (this.box = first ? want.slice() : was.map((v, i) => lerp(v, want[i], k))),
      w = (box[2] - box[0]) * cam.aspect,
      h = box[3] - box[1];
    // round the front of the car and back again, on the side where there is more road
    const turn = 0.74 + 0.34 * Math.cos(this.t * 0.21),
      here = tr.at(car.s, this.f),
      roomy = here.wr - car.d > here.wl + car.d + (this.side < 0 ? 1.5 : -1.5) ? 1 : -1;
    this.side = first ? roomy : damp(this.side, roomy, 1.1, dt);
    const [half, long] = car.spec.half,
      tall = Math.max(1.25, car.spec.tall || 1.25),
      size = across => Math.min((w * 0.8) / (2 * (long * Math.max(0.5, across) + half * Math.sqrt(1 - across * across))), (h * 0.66) / tall, 0.2),
      far = clamp(1 / (0.68 * size(Math.sin(turn))), 5.6, 12);
    // where the road is narrow the camera cannot stand out to the side: it keeps its distance and looks more from the front
    const side = clamp(car.d + this.side * far * Math.sin(turn), 0.6 - here.wl, here.wr - 0.6) - car.d,
      s = car.s + Math.sqrt(far * far - side * side),
      f = tr.at(s, this.f),
      loop = !!tr.tagged('mag', f.i);
    const under = tr.ground(s, car.d + side, G).h;
    this.lift = first ? under : damp(this.lift, under, 5, dt); // up a ramp and off its edge without a jolt
    this.up.lerp(loop ? f.u : UP, first ? 1 : 1 - Math.exp(-9 * dt)).normalize();
    cam.position
      .copy(f.p)
      .addScaledVector(f.r, clamp(car.d + side, 0.6 - f.wl, f.wr - 0.6))
      .addScaledVector(loop ? f.u : UP, this.lift + 0.95 + 0.25 * Math.sin(this.t * 0.17) + (car.falling > 0 ? 0 : car.y * 0.6));
    A.copy(car.pos).addScaledVector(car.up, tall * 0.42);
    const away = Math.max(2, cam.position.distanceTo(A)),
      across = Math.min(1, D.copy(cam.position).sub(A).divideScalar(away).cross(car.fwd).length());
    cam.up.copy(this.up);
    cam.lookAt(A);
    cam.fov = clamp((2 * Math.atan(1 / (2 * size(across) * (away - half))) * 180) / Math.PI, 10, 74);
    const W = cam.aspect * 1000,
      x = (box[0] + box[2]) / 2 - 0.5,
      y = (box[1] + box[3]) / 2 - 0.5;
    cam.setViewOffset(W, 1000, -x * W, -y * 1000, W, 1000);
  }
}
