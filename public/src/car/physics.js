// CarSim: arcade car physics in track space.
// State is (s along, d right, y up from the surface). The car has a heading (psi) and a direction of travel (phi), both measured from the road's
// direction; the angle between them is the slide. On grip the travel chases the nose. In a drift the nose hangs out and steering bends the path.
// The road's own curvature feeds in exactly, so crests throw cars, banking holds them, and loops just work.
import * as THREE from 'three';
import { bus } from '../core/bus.js';
import { clamp, lerp, sat, damp, approach, wrapAngle, Spring, smooth } from '../core/math.js';
import { Track, SURFACES } from '../track/track.js';

export const GRAVITY = 21,
  BOOST_TOP = 0.26,
  SUNBIRD_TOP = 0.36,
  SUNBIRD_TIME = 5;
const TIER_AT = [0.75, 1.8, 3.1],
  KICK_T = [0, 0.75, 1.2, 1.8],
  KICK_WARM = [0, 0.05, 0.1, 0.17];
const GEARS = [0, 15, 27, 40, 53, 66, 200];
const F = new THREE.Vector3(),
  R = new THREE.Vector3(),
  U = new THREE.Vector3(),
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  X = new THREE.Vector3(1, 0, 0),
  Z = new THREE.Vector3(0, 0, 1);

/** What the ground does to this car. Loose ground (dirt, sand, water, snow) takes little from a car that is built for it and a lot from one that is not:
 *  the starter, with offroad .5, sits in the middle. Ice is glass for everybody. */
export function footing(spec, name, out = {}) {
  const S = SURFACES[name] || SURFACES.asphalt,
    loose = S.slide > 1.3;
  let grip = S.grip,
    top = S.top,
    drag = S.drag,
    slide = S.slide;
  if (loose) {
    const x = spec.offroad - 0.5,
      w = S.slide > 2.5 ? 0.2 : 1;
    grip = lerp(grip, 1, 0.225 + x * ROUGH.grip * w);
    top = Math.min(1, lerp(top, 1, 0.375 + x * ROUGH.top)) * (1 - Math.max(0, -x) * ROUGH.shy * w);
    drag *= clamp(0.575 - x * 0.85, 0.1, 1);
    slide = lerp(slide, 1, clamp(0.15 + x * ROUGH.slide * w, 0, 0.6));
  }
  out.grip = grip;
  out.top = top;
  out.drag = drag;
  out.slide = slide;
  out.loose = loose;
  return out;
}
export const ROUGH = { grip: 1.6, top: 1.4, shy: 0.2, slide: 0.5 };
export class CarSim {
  constructor(track, spec, o = {}) {
    this.track = track;
    this.spec = spec;
    this.carId = spec.id;
    this.index = o.index || 0;
    this.driver = o.driver || '';
    this.name = o.name || '';
    this.isPlayer = !!o.isPlayer;
    this.input = { steer: 0, gas: 0, brake: 0, drift: false, boost: false };
    this.f = Track.frame();
    this.g = { h: 0, hs: 0, ramp: null };
    this.pos = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.vel = new THREE.Vector3();
    this.fwd = new THREE.Vector3(0, 0, -1);
    this.up = new THREE.Vector3(0, 1, 0);
    this.sp = { pitch: new Spring(0, 90, 13), roll: new Spring(0, 80, 11), heave: new Spring(0, 170, 15) };
    this.heave = this.pitch = this.roll = 0;
    this.wheelY = [0, 0, 0, 0];
    this.scrape = { side: 0, force: 0 };
    this.held = 0; // where the wheel has been lately
    this.assist = o.assist ?? 0;
    this.power = 1;
    this.lapTimes = [];
    this.finished = false;
    this.put(0, 0, 0);
  }
  /** Put the car somewhere, at rest unless v is given. */
  put(s, d = 0, v = 0, lap = 0) {
    Object.assign(this, {
      s: this.track.wrap(s),
      d,
      y: 0,
      vy: 0,
      v,
      psi: 0,
      phi: 0,
      lap,
      steer: 0,
      held: 0,
      throttle: 0,
      brake: 0,
      yawRate: 0,
      lat: 0,
      long: 0,
      grounded: true,
      airTime: 0,
      landing: 0,
      drifting: false,
      driftDir: 1,
      charge: 0,
      driftTier: 0,
      driftCharge: 0,
      driftCool: 0,
      exitT: 0,
      boosting: false,
      boostAmt: 0,
      sunbird: 0,
      sunT: 0,
      kick: 0,
      kickLeft: 0,
      kickLen: 1,
      kickTier: 0,
      draft: 0,
      draftT: 0,
      warmth: this.warmth ?? 0,
      spinT: 0,
      spinDir: 1,
      falling: 0,
      safe: 0,
      trick: null,
      trickDone: 0,
      airPitch: 0,
      wheelSpin: 0,
      wallCool: 0,
      slowT: 0,
      slowK: 1,
      boostHeld: false,
      driftHeld: false,
      frozen: false,
      stunt: 0,
      ghosted: 0,
      steerAng: 0,
      bumpPhase: 0,
      gear: 1,
      rpm: 0.1,
    });
    this.scrape.side = 0;
    this.scrape.force = 0;
    this.track.at(this.s, this.f);
    this.pose(0);
  }
  get speed() {
    return Math.abs(this.v);
  }
  get kmh() {
    return Math.abs(this.v) * 3.6;
  }
  get slip() {
    return wrapAngle(this.psi - this.phi);
  }
  get progress() {
    return this.lap * this.track.length + this.s;
  }
  warm(x) {
    this.warmth = sat(this.warmth + x);
  }
  /** short burst of extra speed; tier 1..3 */
  giveKick(tier, warm = true) {
    this.kickTier = tier;
    this.kickLen = this.kickLeft = KICK_T[tier];
    if (warm) this.warm(KICK_WARM[tier]);
    bus.emit('car:kick', { car: this, tier });
  }
  spinOut(t = 0.9, keep = 0.55) {
    if (this.sunbird || this.spinT > 0 || this.safe > 0) return false;
    this.spinT = t;
    this.spinLen = t;
    this.spinDir = (this.slip || this.d) < 0 ? -1 : 1;
    this.v *= keep;
    this.warm(-0.15);
    this.endDrift(false);
    return true;
  }
  endDrift(reward = true) {
    if (!this.drifting) return;
    const tier = this.driftTier;
    this.drifting = false;
    this.driftCool = 0.12;
    this.exitT = 0.38;
    bus.emit('car:drift-end', { car: this, tier: reward ? tier : 0 });
    if (reward && tier > 0) this.giveKick(tier);
    this.charge = 0;
    this.driftTier = 0;
    this.driftCharge = 0;
  }

  step(dt) {
    const tr = this.track,
      I = this.input,
      sp = this.spec,
      f = this.f,
      g = this.g;
    if (this.frozen) {
      this.pose(dt);
      return;
    }
    tr.at(this.s, f);
    tr.ground(this.s, this.d, g);
    // ── ground under the wheels
    this.surface = tr.surfaceAt(this.s, this.d);
    this.offroad = Math.abs(this.d) > f.hw + 0.6;
    const S = footing(sp, this.surface, this._ft || (this._ft = {})),
      sun = this.sunT > 0;
    const loose = S.loose;
    let grip = S.grip,
      top = S.top,
      drag = S.drag,
      slide = S.slide;
    if (sun) {
      top = Math.max(top, 1);
      drag = 0;
      grip = Math.max(1, grip) * 1.7;
      slide = Math.min(slide, 1.1);
    } // the Sunbird goes where you point it
    // ── timers
    this.driftCool = Math.max(0, this.driftCool - dt);
    this.wallCool = Math.max(0, this.wallCool - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.ghosted = Math.max(0, this.ghosted - dt);
    this.exitT = Math.max(0, this.exitT - dt);
    this.slowT = Math.max(0, this.slowT - dt);
    if (this.kickLeft > 0) this.kickLeft = Math.max(0, this.kickLeft - dt);
    this.kick = this.kickLeft > 0 ? sat((this.kickLeft / this.kickLen) * 1.6) * (0.55 + 0.15 * this.kickTier) : 0;
    this.draft = damp(this.draft, this.draftT, 3, dt);
    if (this.draft > 0.4) this.warm(0.055 * dt);
    // ── steering input, with weight
    let st = this.spinT > 0 ? 0 : clamp(I.steer, -1, 1),
      ease = 0;
    if (this.assist > 0 && this.isPlayer && !this.auto) {
      st = this.helpSteer(st);
      ease = this.helpSlow();
    }
    const same = Math.sign(st) === Math.sign(this.steer) || !this.steer;
    const keen = this.isPlayer && !this.auto ? I.keen || 1 : 0; // the sensitivity a person has chosen: how fast the wheel follows, and how hard the nose bites as it turns
    this.steer = approach(this.steer, st, dt * (Math.abs(st) > Math.abs(this.steer) && same ? (keen ? 12 * keen : 5.2) : keen ? 20 * keen : 8.5));
    this.held = damp(this.held, this.steer, 4, dt);
    const bite = 1 + keen * (0.1 + 0.8 * Math.min(1.4, Math.abs(this.steer - this.held)));
    const v = this.v,
      av = Math.abs(v);
    // ── boost and Sunbird: one button
    if (I.boost && !this.boostHeld && this.warmth >= 0.995 && !sun) {
      this.sunT = SUNBIRD_TIME * sp.sunbird;
      this.sunLen = this.sunT;
      this.v = Math.max(this.v, sp.vmax * 0.92);
      this.safe = Math.max(this.safe, 0.5);
      this.spinT = 0;
      bus.emit('car:sunbird', { car: this, on: true });
    }
    this.boostHeld = I.boost;
    if (sun) {
      this.sunT -= dt;
      this.warmth = Math.max(0.12, this.sunT / this.sunLen);
      if (this.sunT <= 0) {
        this.sunT = 0;
        this.warmth = 0.12;
        bus.emit('car:sunbird', { car: this, on: false });
      }
    }
    this.sunbird = this.sunT > 0 ? this.sunT / this.sunLen : 0;
    const want = !sun && I.boost && this.warmth > (this.boosting ? 0.001 : 0.04) && this.spinT <= 0;
    if (want !== this.boosting) {
      this.boosting = want;
      bus.emit('car:boost', { car: this, on: want });
    }
    if (want) this.warmth = Math.max(0, this.warmth - (0.215 / (sp.nest || 1)) * dt);
    this.boostAmt = damp(this.boostAmt, want || sun ? 1 : 0, want ? 9 : 4, dt);
    // ── forward force
    const gas = this.spinT > 0 ? 0.2 : I.gas * (1 - sat(ease * 3));
    this.throttle = damp(this.throttle, gas, 12, dt);
    this.brake = damp(this.brake, Math.max(I.brake, ease), 16, dt);
    let vtop = sp.vmax * this.power * top * (1 + this.draft * 0.075 + (sun ? SUNBIRD_TOP : this.boostAmt * BOOST_TOP * sp.boost) + this.kick * 0.15);
    if (this.slowT > 0) vtop *= this.slowK;
    if (this.drifting) vtop *= 0.975;
    const pull = sp.accel * (1 + 0.4 * smooth(14, 0, av)) + (sun ? 30 : this.boostAmt * 15 * sp.boost) + this.kick * 26 + this.draft * 3;
    let a = 0;
    if (this.grounded) {
      if (v < vtop) a += pull * this.throttle * (1 - Math.pow(clamp(v / vtop, 0, 1), 2.2)) * lerp(1, 0.75, sat(slide - 1));
      else a -= (v - vtop) * (1.1 + drag * 0.12) + 0.8;
      if (this.brake > 0.05) a -= (v > 0.5 ? 31 * lerp(1, grip, 0.6) : 9 * smooth(-11, -8, v)) * this.brake;
      if (gas < 0.1 && this.brake < 0.1) a -= Math.sign(v) * Math.min(3.2 + v * v * 0.0006, av / dt);
      a -= drag * sat(v / 12);
      a -= Math.abs(this.steer) * sat(v / 60) * (this.drifting ? 1.2 : 2.6);
      a -= f.t.y * 9.8 * 0.75;
    } else a -= 0.4;
    this.v += a * dt;
    if (this.v < 0 && this.brake < 0.1) this.v = Math.min(0, this.v + 14 * dt);
    this.long = damp(this.long, a, 9, dt);
    // ── load on the tyres (crests lighten, dips and banking press)
    const N = GRAVITY * f.u.y + v * v * f.kv,
      mag = tr.tagged('mag', f.i),
      load = clamp(N / GRAVITY, 0, 2);
    const gripAcc = sp.grip * grip * (0.5 + 0.5 * Math.min(load, 1.5)) * (this.boosting ? 1.05 : 1);
    // ── turning
    const lim = Math.min(av / 7.5, 2.3, gripAcc / Math.max(av, 6));
    let dPhi = 0,
      dPsi = 0;
    if (this.grounded) {
      if (!this.drifting && I.drift && Math.abs(st) > 0.3 && v > 15 && this.driftCool <= 0 && this.spinT <= 0) {
        this.drifting = true;
        this.driftDir = Math.sign(st);
        this.charge = 0;
        this.driftTier = 0;
        bus.emit('car:drift-start', { car: this });
        if (this.isPlayer) this.sp.heave.kick(0.55);
      }
      if (this.drifting) {
        const rel = this.steer * this.driftDir,
          k = rel * 0.5 + 0.5,
          path = Math.min((gripAcc * 1.2) / Math.max(av, 8), 1.75) * lerp(0.24, 1.14, Math.pow(k, 0.85));
        dPhi = this.driftDir * path;
        const beta = this.driftDir * lerp(0.24, 0.6, k) * smooth(8, 30, av) * (loose ? 1.18 : 1);
        const cur = this.slip;
        dPsi = dPhi + (beta - cur) * (5.4 / Math.sqrt(slide));
        this.charge += dt * (0.62 + 0.42 * sat(rel) + 0.3 * sat(av / 70)) * sp.drift;
        let tier = 0;
        while (tier < 3 && this.charge >= TIER_AT[tier]) tier++;
        if (tier > this.driftTier) {
          this.driftTier = tier;
          bus.emit('car:drift-tier', { car: this, tier });
        }
        const lo = tier ? TIER_AT[tier - 1] : 0,
          hi = TIER_AT[Math.min(tier, 2)];
        this.driftCharge = tier >= 3 ? 1 : (this.charge - lo) / (hi - lo);
        this.warm((0.026 + 0.016 * tier) * dt * sp.drift);
        if (!I.drift || av < 11) this.endDrift(I.drift ? false : true);
      } else {
        const loosen = 1 + (slide - 1) * 0.42,
          yaw = this.steer * lim * bite * loosen * (v < 0 ? -1 : 1);
        dPsi = yaw;
        const sl = this.slip;
        let follow = sl * (10.5 / slide);
        const cap = (gripAcc * 1.1) / Math.max(av, 6);
        if (this.exitT > 0) {
          const e = this.exitT / 0.38;
          follow = sl * lerp(8, 3.4, e);
          dPsi -= sl * 4.6 * e;
        } else follow = clamp(follow, -cap * 1.35, cap * 1.35);
        dPhi = follow + yaw * (1 - Math.min(1, Math.abs(sl) * 2)) * (slide > 1.3 ? 0.35 : 0.75);
        if (Math.abs(this.steer) < 0.15) dPsi -= sl * 2.8;
      }
    } else {
      dPsi = this.steer * 0.9 * (Math.abs(this.slip) < 0.5 ? 1 : 0);
      dPhi = this.steer * 0.16;
    }
    if (this.spinT > 0) {
      this.spinT -= dt;
      if (this.spinT <= 0) {
        this.spinT = 0;
        this.stunt = 0;
      } else this.stunt = this.spinDir * (1 - this.spinT / this.spinLen) * Math.PI * 2;
    }
    // ── move, in the curved coordinates of the road
    const cp = Math.cos(this.phi),
      sinp = Math.sin(this.phi),
      den = Math.max(0.25, 1 - f.kh * this.d);
    let ds = ((v * cp) / den) * dt,
      dd = v * sinp * dt;
    this.phi = wrapAngle(this.phi + dPhi * dt - f.kh * ds);
    this.psi = wrapAngle(this.psi + dPsi * dt - f.kh * ds);
    this.lat = damp(this.lat, dPhi * v, 10, dt);
    this.yawRate = dPsi;
    const s1 = this.s + ds;
    if (s1 >= tr.length) {
      this.s = s1 - tr.length;
      this.lap++;
      this.crossed = 1;
    } else if (s1 < 0) {
      this.s = s1 + tr.length;
      this.lap--;
      this.crossed = -1;
    } else this.s = s1;
    this.d += dd;
    // ── up and down
    const wasGround = this.grounded;
    this.landing = 0;
    tr.ground(this.s, this.d, g);
    if (this.grounded) {
      if (g.h > 0 || this.y > 0) {
        const ny = g.h;
        if (ny < this.y - 0.12) this.leave();
        else {
          this.vy = g.hs * v * cp;
          this.y = ny;
        }
      } else {
        this.y = 0;
        this.vy = 0;
      }
      if (this.grounded && N < 0 && !mag && av > 22) {
        this.vy = Math.max(this.vy, 0.2);
        this.leave();
      }
    }
    if (!this.grounded) {
      this.airTime += dt;
      this.vy -= (mag ? Math.max(N, 12) : N) * dt;
      this.vy = clamp(this.vy, -60, 40);
      this.y += this.vy * dt;
      this.airPitch += (-f.kv * v * 0.55 - this.airPitch * 0.5 - 0.18) * dt;
      if (this.trick) {
        this.trick.t += dt / 0.62;
        if (this.trick.t >= 1) {
          this.trickDone++;
          if (!this.falling) bus.emit('car:trick', { car: this, kind: this.trick.kind });
          this.trick = null;
        }
      } else if (this.airTime > 0.16 && this.y > 0.7 && I.drift && !this.driftHeld)
        this.trick = { kind: Math.abs(I.steer) > 0.3 ? 'roll' : 'spin', dir: I.steer > 0.3 ? 1 : I.steer < -0.3 ? -1 : 1, t: 0 };
      if (!this.falling && this.y <= g.h && this.vy <= g.hs * v + 0.01) tr.tagged('gap', f.i) && this.sunT <= 0 ? this.fall(1) : this.land(g, v);
    } // there is nothing to land on in a gap
    this.driftHeld = I.drift;
    // ── edges and walls
    this.scrape.force = damp(this.scrape.force, 0, 9, dt);
    if (this.scrape.force < 0.03) this.scrape.side = 0;
    const ext = sp.half[0] * Math.abs(Math.cos(this.psi)) + sp.half[1] * Math.abs(Math.sin(this.psi));
    if (this.falling > 0) {
      this.falling += dt;
      // back on the road at the latest where the road goes on: below it there is nothing to see
      if (this.falling > 1.05 || (this.hole && this.falling > 0.12 && !tr.tagged('gap', f.i))) this.respawn();
    } else if (this.grounded && tr.tagged('gap', f.i) && this.y < 0.05) this.fall(1);
    else if (this.d + ext > f.wr) tr.tagged('edgeR', f.i) ? this.fall(this.d - f.wr) : this.wall(1, this.d + ext - f.wr);
    else if (this.d - ext < -f.wl) tr.tagged('edgeL', f.i) ? this.fall(-this.d - f.wl) : this.wall(-1, -this.d + ext - f.wl);
    this.pose(dt);
    return wasGround;
  }
  leave() {
    this.grounded = false;
    this.airTime = 0;
    this.trickDone = 0;
    this.airPitch = 0;
    if (this.drifting) this.endDrift(true);
    bus.emit('car:jump', { car: this });
  }
  land(g, v) {
    const impact = Math.max(0, g.hs * v - this.vy);
    this.y = g.h;
    this.vy = 0;
    this.grounded = true;
    this.landing = impact;
    const clean = !this.trick && Math.abs(this.slip) < 0.4;
    const t = this.airTime;
    this.airTime = 0;
    if (impact > 1.2) {
      this.sp.heave.kick(-Math.min(impact, 16) * 0.16);
      this.sp.pitch.kick(-Math.min(impact, 14) * 0.05);
      bus.emit('car:land', { car: this, impact, clean, air: t });
    }
    if (this.trick) {
      this.trick = null;
      this.v *= 0.84;
      this.sp.roll.kick(1.6);
    } else if (this.trickDone > 0) this.giveKick(Math.min(3, 1 + this.trickDone));
    else if (t > 0.55 && clean) {
      this.kickTier = 1;
      this.kickLen = this.kickLeft = 0.45;
      this.warm(0.05);
    }
    this.trickDone = 0;
  }
  wall(side, pen) {
    this.d -= side * pen;
    let vs = this.v * Math.cos(this.phi),
      vd = this.v * Math.sin(this.phi);
    const hit = Math.max(0, vd * side);
    this.scrape.side = side;
    this.scrape.force = Math.max(this.scrape.force, sat(0.25 + hit / 10) * sat(Math.abs(vs) / 12));
    if (hit > 0) {
      const sunny = this.sunT > 0;
      vd = -side * hit * (sunny ? 0.1 : 0.24);
      vs *= 1 - (sunny ? 0.004 : Math.min(0.42, hit * 0.016 + 0.0035));
      if (hit > 2.2 && this.wallCool <= 0) {
        this.wallCool = 0.22;
        this.sp.roll.kick(-side * Math.min(hit, 12) * 0.09);
        if (hit > 5) this.warm(-Math.min(0.08, hit * 0.006));
        bus.emit('car:wall', { car: this, force: hit, side });
      }
      if (hit > 7.5) this.endDrift(false);
    }
    const sg = Math.sign(this.v) || 1;
    this.v = sg * Math.hypot(vs, vd);
    this.phi = sg > 0 ? Math.atan2(vd, vs) : wrapAngle(Math.atan2(-vd, -vs));
    const into = this.psi * side;
    if (into > -0.02) this.psi -= side * Math.min(into + 0.05, 0.05 + hit * 0.012);
  }
  fall(over) {
    if (over < 0.35) return;
    if (this.sunT > 0) {
      // the Sunbird does not fall
      if (this.track.tagged('gap', this.f.i)) return;
      this.d -= Math.sign(this.d) * over;
      this.phi *= -0.4;
      return;
    }
    this.falling = 0.001;
    this.hole = this.track.tagged('gap', this.f.i);
    this.grounded = false;
    this.vy = Math.min(this.vy, 0);
    this.endDrift(false);
    bus.emit('car:fall', { car: this });
  }
  respawn() {
    const w = this.warmth * 0.7,
      tr = this.track;
    let keepLap = this.lap,
      s = this.s;
    while (tr.has('gap', s) || tr.has('gap', s - tr.ds / 2) || tr.has('gap', s + 6)) {
      s += 4;
      if (s >= tr.length) {
        s -= tr.length;
        keepLap++;
      }
    }
    this.put(s, 0, 26, keepLap);
    this.warmth = w;
    this.safe = 1.6;
    this.ghosted = 1.6;
    bus.emit('car:reset', { car: this });
  }
  /** gentle help for new drivers: blends toward the road's direction and away from walls */
  helpSteer(st) {
    const f = this.f,
      look = this.track.at(this.s + 8 + this.v * 0.32, this._h || (this._h = Track.frame())),
      k = this.assist,
      need =
        (look.kh * this.v * 1.02 - this.phi * 2.4 - (this.d / f.hw) * 0.55) / Math.max(0.05, Math.min(2.3, this.spec.grip / Math.max(this.v, 6)));
    const edge = smooth(0.55, 1, Math.abs(this.d) / f.hw);
    return clamp(st * (1 - k * 0.25) + clamp(need, -1, 1) * k * (Math.abs(st) < 0.1 ? 1.1 : 0.34 + edge * 0.4), -1, 1);
  }
  /** ...and lifts off for corners that are coming too fast. Returns how hard to brake, 0..1 */
  helpSlow() {
    if (!this.grounded || this.drifting || this.sunT > 0 || this.v < 24) return 0;
    const tr = this.track,
      h = this._h2 || (this._h2 = Track.frame()),
      v = this.v;
    let over = 0;
    for (const t of [0.25, 0.6, 1, 1.45]) {
      const f = tr.at(this.s + v * t, h),
        k = Math.max(1e-4, Math.abs(f.kh) - 0.0012),
        with_ = sat(this.input.steer * Math.sign(f.kh)),
        safe = Math.sqrt((this.spec.grip * (0.66 + 0.36 * with_) * SURFACES[tr.surfaceAt(this.s + v * t, 0)].grip) / k),
        allow = Math.sqrt(safe * safe + 2 * 20 * v * Math.max(0, t - 0.25));
      over = Math.max(over, v - allow);
    }
    return this.assist * sat(over / 9);
  }
  /** derive the world pose and the parts you see move */
  pose(dt) {
    const f = this.track.at(this.s, this.f),
      c = Math.cos(this.psi),
      s = Math.sin(this.psi),
      g = this.g,
      slope = this.grounded ? Math.atan(g.hs || 0) : 0,
      av = Math.abs(this.v);
    if (this.falling > 0) this.y -= this.falling * 26 * dt;
    F.copy(f.t).multiplyScalar(c).addScaledVector(f.r, s);
    R.copy(f.r).multiplyScalar(c).addScaledVector(f.t, -s);
    U.copy(f.u);
    M.makeBasis(R, U, F.clone().negate());
    this.quat.setFromRotationMatrix(M);
    this._slope = damp(this._slope || 0, slope, 22, dt);
    const pitch = this._slope + (this.grounded ? 0 : this.airPitch);
    if (Math.abs(pitch) > 1e-4) this.quat.multiply(Q.setFromAxisAngle(X, pitch));
    this.pos.copy(f.p).addScaledVector(f.r, this.d).addScaledVector(f.u, this.y);
    this.fwd.copy(F);
    this.up.copy(U);
    const cp = Math.cos(this.phi),
      spn = Math.sin(this.phi);
    this.vel
      .copy(f.t)
      .multiplyScalar(cp * this.v)
      .addScaledVector(f.r, spn * this.v)
      .addScaledVector(f.u, this.vy);
    if (dt <= 0) return;
    // chassis: leans out of corners, squats and dives, chatters on rough ground
    this.bumpPhase += av * dt;
    const rough = this.grounded
        ? ({ cobble: 0.01, dirt: 0.016, gravel: 0.024, sand: 0.018, grass: 0.026, snow: 0.01, water: 0.006 }[this.surface] || 0.002) * sat(av / 25)
        : 0,
      b = this.bumpPhase;
    const n1 = Math.sin(b * 1.13) + Math.sin(b * 2.71 + 1),
      n2 = Math.sin(b * 1.71 + 2) + Math.sin(b * 3.3);
    this.pitch = this.sp.pitch.step(dt, clamp(this.long * 0.0021, -0.06, 0.05) + n1 * rough * 0.35);
    this.roll = this.sp.roll.step(dt, clamp(this.lat * 0.0034, -0.12, 0.12) + n2 * rough * 0.5);
    this.heave = this.sp.heave.step(dt, (this.grounded ? 0 : 0.05) + n1 * rough * 0.7);
    for (let i = 0; i < 4; i++) this.wheelY[i] = this.grounded ? Math.sin(b * 1.9 + i * 1.7) * rough * 1.6 : damp(this.wheelY[i], -0.09, 8, dt);
    this.wheelSpin += (this.v * dt) / 0.33;
    this.steerAng = damp(this.steerAng, this.drifting ? -this.slip * 0.8 + this.steer * 0.15 : this.steer * lerp(0.5, 0.1, sat(av / 60)), 14, dt);
    let gr = 1;
    while (gr < 6 && av > GEARS[gr]) gr++;
    this.gear = gr;
    const lo = GEARS[gr - 1],
      hi = gr === 6 ? this.spec.vmax * 1.3 : GEARS[gr];
    const r = gr === 1 ? 0.15 + 0.85 * sat(av / hi) : 0.52 + 0.48 * sat((av - lo) / (hi - lo));
    this.rpm = damp(this.rpm, this.grounded ? r : Math.min(1, r + 0.2), 14, dt);
    this.wet = this.surface === 'water' ? 1 : 0;
  }
}
