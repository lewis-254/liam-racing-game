// The film's cameras. A shot is a description of one camera at work, and Operator is the person behind it: every frame it is told where the
// cars are and answers where the camera stands, where it looks and how long the lens is. It never asks what is on screen, so the cutting room
// can rehearse a hundred shots against the log of a race in no time, and the replay films the best of them with the very same code.
//
// kinds of shot (lengths in metres, angles in degrees, [from, to] over the length of the shot)
//   tripod  { s, d, h, to: { s, d, h } }             stands beside the road and pans; `to` makes it a dolly or a crane,
//                                                    `still: { s, d, h }` a camera nobody holds, looking at that place on the road
//   ride    { ahead, side, h }                       drives along at the car's own speed, on the road
//   orbit   { r, az, h }                             circles the car. az 0 is in front of the nose, 90 is on its right
//   bolt    { on: 'you' | 'other', at, to }          bolted to a car: at and to are points in the car's own axes (right, up, forward)
//   air     { back, side, h }                        a helicopter: smooth, high, never in a hurry
//   top     { h, turn }                              straight down
//   view    { shot }                                 one of the world's own shots (camera.js, ShotCam)
// and for all of them: fov (of the shorter side of the picture), lead (seconds the look runs ahead of the car), lift (where on the car it looks).
// A tripod may have a zoom instead of a fov: fill, how large the car is to be, with the lens somewhere between least and most.
import * as THREE from 'three';
import { Track } from '../../track/track.js';
import { clamp, damp, lerp, sat, smooth, wrapAngle } from '../../core/math.js';

const UP = new THREE.Vector3(0, 1, 0),
  DEG = Math.PI / 180;
const A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  C = new THREE.Vector3(),
  L = new THREE.Vector3();
/** Nothing in the road may come closer to the lens than this. */
const EDGE = 0.75;

/** What a camera needs to know about itself. */
export class Eye {
  constructor() {
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.fov = 40;
    this.sway = 0; // how much it shakes in the hand
  }
}

const pair = v => (Array.isArray(v) ? v : [v, v]);
/** A move that starts and stops softly but is under way when the cut comes. */
const glide = u => lerp(u, smooth(0, 1, u), 0.45);
const mix = (v, k) => (Array.isArray(v) ? lerp(v[0], v[1], k) : v);

/** The lens that shows `fov` along the shorter side, as the vertical angle three.js wants. Upright pictures get a little more room to the sides. */
export function lens(fov, aspect) {
  if (aspect >= 1) return fov;
  return (2 * Math.atan(Math.tan((Math.min(100, fov * 1.14) * DEG) / 2) / aspect)) / DEG;
}

/**
 * A point that chases a moving target. It ends up exactly 1 / rate seconds behind, whether it is moved thirty times a second or a hundred and
 * twenty: what the cutting room has rehearsed is what the film shows.
 */
class Chase {
  constructor() {
    this.at = new THREE.Vector3();
    this.goal = new THREE.Vector3();
  }
  /** As if it had been chasing something this fast for a long time already. */
  start(goal, vel, rate) {
    this.goal.copy(goal);
    return this.at.copy(goal).addScaledVector(vel, -1 / rate);
  }
  to(goal, rate, dt) {
    if (!(dt > 1e-6)) return this.at;
    L.copy(goal)
      .sub(this.goal)
      .multiplyScalar(1 / (dt * rate)); // how far behind it runs at this speed
    this.at
      .sub(this.goal)
      .add(L)
      .multiplyScalar(Math.exp(-rate * dt))
      .add(goal)
      .sub(L);
    this.goal.copy(goal);
    return this.at;
  }
}

/** Size in the picture: the share of half its shorter side that a metre and a half takes up, so half a car. Which lens makes it so from this far away? */
export const fits = (away, size) => (2 * Math.atan(1.5 / (Math.max(1, away) * size))) / DEG;
export const sizeOf = (away, fov) => 1.5 / (Math.max(0.6, away) * Math.tan((fov * DEG) / 2));

export class Operator {
  constructor(track, shot) {
    this.track = track;
    this.shot = shot;
    this.f = Track.frame();
    this.look = new Chase();
    this.body = new Chase();
    this.at = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.reset();
  }
  /** The next frame is the first one. */
  reset() {
    this.fresh = true;
  }

  /** you: the car it follows. dt: seconds of race since the last frame (in slow motion the camera is slow too). u: how far through the shot, 0 to 1. */
  frame(cast, dt, u, eye) {
    const { shot } = this,
      you = cast.you,
      k = glide(sat(u));
    eye.up.copy(UP);
    eye.fov = mix(shot.fov ?? 40, k);
    eye.sway = shot.sway ?? 1;
    this[shot.kind](shot, cast, you, dt, k, eye);
    this.fresh = false;
    return eye;
  }

  /** A place in the corridor: never closer to a wall than EDGE. */
  road(s, d, h, out, { keep = true } = {}) {
    const f = this.track.at(s, this.f);
    const side = keep ? clamp(d, -f.wl + EDGE, f.wr - EDGE) : d;
    out.copy(f.p).addScaledVector(f.r, side);
    return out.addScaledVector(f.u.y > 0.6 ? UP : f.u, h);
  }
  /** Look at the car the way a person does: a little late, a little ahead. rate: how quick the hand is. */
  follow(you, shot, dt, eye, k) {
    // a hand that chases a moving thing stays 1 / rate seconds behind it; `sure` is the share of that which the operator makes up for
    const rate = shot.hand ?? 11,
      sure = shot.sure ?? 0.9,
      lead = shot.lead ?? 0;
    A.copy(you.pos)
      .addScaledVector(you.up, mix(shot.lift ?? 0.6, k))
      .addScaledVector(you.vel, lead + sure / rate);
    if (shot.aim) A.addScaledVector(you.fwd, mix(shot.aim, k));
    eye.look.copy(this.fresh ? this.look.start(A, you.vel, rate) : this.look.to(A, rate, dt));
  }

  tripod(shot, cast, you, dt, k, eye) {
    const to = shot.to || shot,
      s = shot.s + (to.s !== undefined ? this.track.gap(shot.s, to.s) * k : 0);
    this.road(s, lerp(shot.d, to.d ?? shot.d, k), 0, eye.pos, { keep: !shot.off });
    if (shot.y !== undefined)
      eye.pos.y = lerp(shot.y, to.y ?? shot.y, k); // outside the road the height is given as it is
    else eye.pos.y += lerp(shot.h, to.h ?? shot.h, k);
    if (shot.still) {
      this.road(shot.still.s, shot.still.d, shot.still.h, eye.look);
      return;
    }
    this.follow(you, shot, dt, eye, k);
    if (shot.fill) eye.fov = clamp(fits(eye.pos.distanceTo(you.pos), mix(shot.fill, k)), shot.least ?? 4, shot.most ?? 58);
    // a car that flies over your head leaves the picture: nobody bends over backwards
    A.copy(eye.look).sub(eye.pos);
    const flat = Math.hypot(A.x, A.z),
      steep = shot.steep ?? 1.4;
    if (A.y > flat * steep) {
      eye.look.copy(eye.pos).add(this.last ? B.copy(this.last) : A);
    } else (this.last ||= new THREE.Vector3()).copy(A);
  }

  /** On the road beside, before or behind the car, at its speed. */
  ride(shot, cast, you, dt, k, eye) {
    this.lane = this.fresh ? you.d : damp(this.lane, you.d, shot.sticky ?? 5, dt);
    this.rise(you, 6, dt);
    this.stand(you.way + mix(shot.ahead, k), this.lane + mix(shot.side, k), mix(shot.h, k) + this.air * 0.7, you, eye);
    this.follow(you, shot, dt, eye, k);
    this.lean(you, dt, eye);
  }
  orbit(shot, cast, you, dt, k, eye) {
    const az = mix(shot.az, k) * DEG,
      r = mix(shot.r, k);
    // the car slides across its own path: circle the path, and let the car turn in the picture
    this.head = this.fresh ? you.phi : this.head + wrapAngle(you.phi - this.head) * (1 - Math.exp(-4 * dt));
    this.lane = this.fresh ? you.d : damp(this.lane, you.d, 8, dt);
    this.rise(you, 8, dt);
    const a = az + this.head;
    this.stand(you.way + Math.cos(a) * r, this.lane + Math.sin(a) * r, mix(shot.h, k) + this.air * 0.85, you, eye);
    this.follow(you, shot, dt, eye, k);
    this.lean(you, dt, eye);
  }
  /** Go up with a car that flies, but stay on the road when it falls off. */
  rise(you, rate, dt) {
    const y = Math.max(0, you.y);
    this.air = this.fresh ? y : damp(this.air, y, rate, dt);
  }
  /** Somewhere on the road near the car; upside down where the road is. */
  stand(way, d, h, you, eye) {
    this.road(way, d, h, eye.pos);
    this.over = this.f.u.y;
  }
  lean(you, dt, eye) {
    const turned = you.f.u.y < 0.75 || this.over < 0.75;
    A.copy(UP)
      .lerp(you.f.u, turned ? 1 : 0.25)
      .normalize();
    this.fresh ? this.up.copy(A) : this.up.lerp(A, 1 - Math.exp(-(turned ? 12 : 4) * dt)).normalize();
    eye.up.copy(this.up);
  }

  bolt(shot, cast, you, dt, k, eye) {
    const car = shot.on === 'other' ? cast.cars[shot.other] : you,
      [x, y, z] = shot.at;
    C.crossVectors(car.fwd, car.up).normalize();
    const out = (q, to) => to.copy(car.pos).addScaledVector(C, q[0]).addScaledVector(car.up, q[1]).addScaledVector(car.fwd, q[2]);
    out([x, y, z], eye.pos);
    if (shot.to) out(shot.to, A);
    else A.copy(you.pos).addScaledVector(you.up, 0.5); // from a rival's car, it looks for you
    // measured in the car's own axes, so that the picture is steady at any speed
    B.copy(A).sub(eye.pos);
    const far = B.length() || 1;
    B.multiplyScalar(1 / far);
    this.fresh ? this.at.copy(B) : this.at.lerp(B, 1 - Math.exp(-(shot.hand ?? 14) * dt)).normalize();
    eye.look.copy(eye.pos).addScaledVector(this.at, far);
    this.fresh ? this.up.copy(car.up) : this.up.lerp(car.up, 1 - Math.exp(-10 * dt)).normalize();
    eye.up.copy(this.up);
  }

  air(shot, cast, you, dt, k, eye) {
    // its own idea of where the car goes: the road, not the wobbles
    A.copy(you.vel).setY(0);
    if (A.lengthSq() < 4) A.copy(you.fwd).setY(0);
    A.normalize();
    this.fresh ? this.up.copy(A) : this.up.lerp(A, 1 - Math.exp(-(shot.turn ?? 0.9) * dt)).normalize();
    const at = this.fly(you, 0.92 / 2.4, 2.4, dt);
    C.crossVectors(this.up, UP).normalize();
    eye.pos.copy(at).addScaledVector(this.up, -mix(shot.back, k)).addScaledVector(C, mix(shot.side, k));
    eye.pos.y = at.y + mix(shot.h, k);
    this.follow(you, { hand: 5, sure: 0.95, ...shot }, dt, eye, k);
  }
  /** Where a thing in the air is that keeps up with the car, softly. */
  fly(you, ahead, rate, dt) {
    A.copy(you.pos).addScaledVector(you.vel, ahead);
    return this.fresh ? this.body.start(A, you.vel, rate) : this.body.to(A, rate, dt);
  }
  top(shot, cast, you, dt, k, eye) {
    A.copy(you.vel).setY(0);
    if (A.lengthSq() < 4) A.copy(you.fwd).setY(0);
    A.normalize();
    this.fresh ? this.up.copy(A) : this.up.lerp(A, 1 - Math.exp(-1.6 * dt)).normalize();
    const at = this.fly(you, 0.05 + 0.95 / 6, 6, dt); // a little of the road ahead, and the car well inside the picture
    eye.pos.copy(at).addScaledVector(UP, mix(shot.h, k));
    eye.look.copy(at);
    const a = mix(shot.turn ?? 0, k) * DEG;
    C.crossVectors(this.up, UP).normalize();
    eye.up.copy(this.up).multiplyScalar(Math.cos(a)).addScaledVector(C, Math.sin(a));
  }

  /** The world's own shots: from one place on the road to another, looking at a third. */
  view(shot, cast, you, dt, k, eye) {
    const q = shot.shot,
      e = smooth(0, 1, k) * 0.5 + k * 0.5;
    this.place(q.from, eye.pos, you);
    if (q.to) eye.pos.lerp(this.place(q.to, A, you), e);
    this.place(q.look, eye.look, you);
    if (q.lookTo) eye.look.lerp(this.place(q.lookTo, A, you), e);
    eye.fov = lerp(q.fov || 45, q.fovTo || q.fov || 45, e);
  }
  place(q, out, you) {
    if (q.world) return out.copy(q.world);
    if (q === 'car' || q.car)
      return out
        .copy(you.pos)
        .addScaledVector(UP, q.h ?? 0.7)
        .addScaledVector(you.fwd, q.f || 0)
        .addScaledVector(C.crossVectors(you.fwd, UP).normalize(), q.r || 0);
    const f = this.track.at(q.s ?? this.track.sAt(q.at), this.f);
    out.copy(f.p).addScaledVector(f.r, q.d || 0);
    out.y += q.h || 0;
    return out;
  }
}

const F = new THREE.Vector3(),
  R = new THREE.Vector3(),
  U = new THREE.Vector3();
/** Where a point falls in the picture: x and y from -1 to 1, z metres in front of the lens. */
export function project(eye, p, aspect, out = { x: 0, y: 0, z: 0 }) {
  F.copy(eye.look).sub(eye.pos).normalize();
  R.crossVectors(F, eye.up).normalize();
  U.crossVectors(R, F);
  A.copy(p).sub(eye.pos);
  const z = A.dot(F),
    v = Math.tan((lens(eye.fov, aspect) * DEG) / 2),
    w = Math.max(0.01, Math.abs(z));
  out.x = A.dot(R) / (w * v * aspect);
  out.y = A.dot(U) / (w * v);
  out.z = z;
  return out;
}
/** Put a three.js camera where the eye is. time: for the small unrest of a hand, still: none of it. */
export function aim(cam, eye, time, still = false) {
  cam.position.copy(eye.pos);
  cam.up.copy(eye.up);
  cam.lookAt(eye.look);
  const fov = lens(eye.fov, cam.aspect);
  if (cam.fov !== fov) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  if (still || !eye.sway) return;
  const a = eye.sway * 0.00125 * Math.min(1.4, eye.fov / 34),
    t = time;
  cam.rotateX((Math.sin(t * 2.3) + Math.sin(t * 5.9 + 1) * 0.5 + Math.sin(t * 13.1 + 2) * 0.22) * a);
  cam.rotateY((Math.sin(t * 1.9 + 4) + Math.sin(t * 5.1 + 3) * 0.55 + Math.sin(t * 11.7) * 0.22) * a);
  cam.rotateZ(Math.sin(t * 1.3 + 2) * a * 0.8);
}
