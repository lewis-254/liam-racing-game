// Rival drivers. They drive the same car physics as the player through the same inputs: no cheating with speed except a small, honest elastic band.
import { bus } from '../core/bus.js';
import { clamp, lerp, sat, smooth, rng, wrapAngle } from '../core/math.js';
import { Track } from '../track/track.js';
import { footing } from '../car/physics.js';

const MIDDLE = { offroad: 0.5 },
  A = {},
  B = {};

/** style: line = how close to the ideal line, nerve = corner speed, drift = love of sliding, boost = eagerness, push = how rude, wobble = small mistakes */
export const STYLES = {
  zawadi: { nerve: 1.02, drift: 0.9, boost: 0.9, push: 0.5, wobble: 0.35, wide: 0.3 },
  baraka: { nerve: 0.96, drift: 0.3, boost: 0.5, push: 0.9, wobble: 0.1, wide: 0 },
  achieng: { nerve: 0.99, drift: 0.6, boost: 1, push: 0.7, wobble: 0.2, wide: 0.2 },
  naserian: { nerve: 1.03, drift: 0.7, boost: 0.6, push: 0.2, wobble: 0.05, wide: 0 },
  radi: { nerve: 1.07, drift: 1, boost: 1, push: 0.8, wobble: 0.5, wide: 0.5 },
  kivuli: { nerve: 1.04, drift: 0.8, boost: 0.8, push: 0.3, wobble: 0, wide: 0 },
  filler: { nerve: 0.97, drift: 0.5, boost: 0.5, push: 0.4, wobble: 0.4, wide: 0.4 },
};
export class Driver {
  /** skill about .4 (gentle, after a few tries) to 1.06 (fierce): 1 drives at full pace, .8 a tenth slower. mimic: optional recorded lap { step, d: [], v: [] } to drive instead of the ideal line (Kivuli drives yours). */
  constructor(sim, line, { style = 'filler', skill = 0.95, seed = 1, mimic = null } = {}) {
    this.sim = sim;
    this.line = line;
    this.st = STYLES[style] || STYLES.filler;
    this.skill = skill;
    this.r = rng(seed * 977 + 13);
    this.phase = this.r() * 100;
    this.off = 0;
    this.offT = this.r.range(-1, 1) * 2 * this.st.wide;
    this.think = 0;
    this.mimic = mimic;
    this.pace = clamp(0.5 + 0.5 * skill, 0.7, 1.03);
    this.f = Track.frame();
    this.boostT = 0;
    this.elastic = 1;
    this.fire = 0;
    this.stuck = 0;
    this.retune();
    const tr = sim.track;
    this.jumps = tr.ramps.filter(r => {
      for (let g = 0; g < 45; g += 3) if (tr.has('gap', r.s + r.len + g)) return true;
      return false;
    });
  } // jumps that must not be missed
  retune() {
    const s = this.sim.spec;
    this.vAt = this.line.speeds({ ...s, vmax: s.vmax * 1.02 }, { grip: 0.97 * this.st.nerve, brake: 24 });
  }
  update(dt, session) {
    const c = this.sim,
      I = c.input,
      tr = c.track,
      v = Math.max(c.v, 4),
      t = session.time + this.phase;
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.07 + this.r() * 0.05;
      this.decide(session);
    }
    // elastic band (the rival has something better: company, below), fading over the last lap so that finishes are earned. Those ahead of you ease off, a little in sight and more once they are out of it;
    // fire runs from -1 (nobody to be seen: no hurry) to 1 (after you). Those behind drive harder, on the straights and after a while in the corners too, so that there is somebody in the mirror.
    const p = session.player;
    if (p && p !== c && session.elastic) {
      const gap = c.progress - p.progress,
        star = c.persona?.champion,
        near = star ? 30 : 60,
        last = p.finished ? 1 : session.lastLap ? sat(p.s / tr.length) : 0,
        late = 1 - 0.7 * last,
        k = session.elastic * (1 - 0.4 * last),
        chase = (session.chase ?? 1) * late * (star ? 1 : 0.6);
      const want =
        gap > 0 ? 1 - k * (0.075 * smooth(20, 160, gap) + 0.05 * smooth(150, 420, gap)) : 1 + 0.08 * chase * smooth(near - 15, 180 + near, -gap);
      this.elastic += (want - this.elastic) * dt * 0.8;
      this.fire = clamp(
        this.fire +
          dt *
            (gap < -near && session.running
              ? 0.07 * chase * smooth(near, 110 + near, -gap)
              : gap > 140
                ? -0.06 * k * smooth(140, 320, gap)
                : this.fire > 0
                  ? gap > -12
                    ? -0.25
                    : -0.02
                  : gap < 90
                    ? 0.15
                    : 0),
        -1,
        1,
      );
    }
    let pace = this.fire > 0 ? Math.max(this.pace, Math.min(this.pace + 0.09 * this.fire, 1.03)) : this.pace + 0.06 * this.fire;
    c.power = this.elastic * pace * (c.hurry || 1);
    const D = p && p !== c && session.elastic && session.rival === c ? this.company(dt, session, p) : null;
    if (D) {
      pace = clamp(D.pace, this.pace - 0.08, 1.06);
      c.power = Math.min(D.pace, 1) * (c.hurry || 1);
    }
    // where to be
    const look = 7 + v * 0.34,
      S = c.s + look;
    let dT, vT, k;
    if (this.mimic) {
      const m = this.mimic,
        at = (A, s) => {
          const x = tr.wrap(s) / m.step,
            i = Math.floor(x) % A.length,
            j = (i + 1) % A.length;
          return lerp(A[i], A[j], x - Math.floor(x));
        };
      dT = at(m.d, S);
      vT = at(m.v, c.s + v * 0.2) * (m.pace || 1);
      if (D?.need) vT = Math.max(vT, Math.min(this.vAt(c.s + v * 0.06), this.vAt(c.s + v * 0.22) + 3));
      k = this.line.k(c.s + v * 0.1);
    } else {
      dT = this.line.d(S);
      vT = Math.min(this.vAt(c.s + v * 0.06), this.vAt(c.s + v * 0.22) + 3);
      if (vT < c.spec.vmax) vT *= Math.sqrt(this.bite(tr.surfaceAt(c.s + v * 0.22, 0)));
      k = this.line.k(c.s + v * 0.1);
    }
    vT *= pace;
    if (c.sunT > 0) vT *= 1.28;
    this.vNow = vT;
    const out = D?.wide ? -Math.sign(k) * D.wide * sat(Math.abs(k) * 250) : 0;
    this.off += (this.offT + out + this.dodge + this.side - this.off) * Math.min(1, dt * (this.side ? 4.5 : 2.6));
    const wob = Math.sin(t * 0.7) * Math.sin(t * 0.31 + 2) * this.st.wobble * 0.9;
    tr.at(S, this.f);
    const wide = c.drifting || this.wantDrift ? 2.35 : 1.5,
      lo = -Math.min(this.f.hw - 1.2, this.f.wl - wide),
      hi = Math.min(this.f.hw - 1.2, this.f.wr - wide);
    dT = clamp(dT + this.off + wob, lo, hi); // a sliding car needs more room
    // a jump over a gap: line up with the middle of the ramp in good time and take off straight
    let jump = null;
    for (const j of this.jumps) {
      const g = tr.gap(c.s, j.s + j.len);
      if (g > -4 && g < v * 1.7) {
        jump = j;
        const m = Math.max(1, j.w / 2 - 6.5),
          near = sat(1.6 - g / v);
        dT = lerp(dT, clamp(dT, j.d - m, j.d + m), near > 0.3 ? 1 : near / 0.3);
        if (g < v * 0.7) dT = c.d + look * this.flight(j, v);
        break;
      }
    }
    // steer: road curvature first, then close the error
    const den = Math.max(0.3, 1 - c.f.kh * c.d),
      want = Math.atan2(dT - c.d, look),
      soon = c.d + v * Math.sin(c.phi) * 0.4,
      spill = soon > hi ? soon - hi : soon < lo ? soon - lo : 0;
    const need = v * (c.f.kh / den) + wrapAngle(want - c.phi) * (2.1 + 60 / v) - spill * 0.16;
    const S0 = c.spec.grip * ({ dirt: 0.9, snow: 0.85, ice: 0.7, water: 0.93, sand: 0.85 }[c.surface] || 1) * this.bite(c.surface),
      cap = Math.min(v / 7.5, 2.3, S0 / Math.max(v, 6));
    let st = clamp(need / cap, -1, 1);
    // drift through corners that need more than grip gives
    const kk = this.line.k(c.s + v * 0.28),
      latNeed = Math.abs(kk) * v * v,
      canDrift = c.grounded && v > 22 && c.spinT <= 0;
    if (!c.drifting) {
      this.wantDrift =
        canDrift &&
        !jump &&
        latNeed > S0 * lerp(1.0, 0.7, D?.need ? 1 : this.st.drift) &&
        Math.sign(kk) === Math.sign(st) &&
        Math.abs(st) > 0.35 &&
        !tr.tagged('nodrift', c.f.i);
    } else {
      const path = Math.min((S0 * 1.2) / v, 1.75),
        rel = clamp(((need * c.driftDir) / path - 0.24) / 0.9, 0, 1);
      st = c.driftDir * (rel * 2 - 1);
      if (
        jump ||
        (latNeed < S0 * 0.34 && c.driftTier >= 1) ||
        need * c.driftDir < -0.06 ||
        (Math.abs(c.d) > c.f.hw - 0.6 && c.d * c.driftDir < 0 && c.charge > 0.6)
      )
        this.wantDrift = false;
      if (!this.wantDrift) {
        const nose = c.phi + c.slip * 0.45,
          out = c.d + v * Math.sin(nose) * 0.55;
        if (
          (c.driftDir > 0 ? out > hi + 0.4 : out < lo - 0.4) &&
          !jump &&
          v * v * c.driftDir * Math.min(c.f.kh, this.line.k(c.s + v * 0.5)) > S0 * 0.4
        ) {
          this.wantDrift = true;
          st = -c.driftDir;
        }
      }
    } // letting go sends the car where its nose points: wait until that is along the road
    if (!c.grounded) st = clamp(wrapAngle(c.phi - c.psi) * 4, -1, 1); // in the air: nose into the wind, ready to land
    I.steer = st;
    I.drift = !!this.wantDrift;
    const lift = c.drifting ? 1.06 : 1,
      over = v - vT * lift;
    I.gas = over > 1 ? 0 : 1;
    I.brake = over > 2 ? sat((over - 1) / 6) : 0;
    if (this.lift > 0.25 && !c.sunT) {
      I.gas = Math.min(I.gas, 1 - this.lift);
      if (this.lift > 0.5) I.brake = Math.max(I.brake, (this.lift - 0.4) * (1.2 - this.st.push * 0.5));
    }
    // boost: a champion who is chasing you, and any champion on the fierce setting, spends the egg as a good driver would
    if (!c.isPlayer) c.warmth = Math.min(c.warmth, 0.97); // only the golden egg can call the Sunbird
    this.boostT -= dt;
    if (c.sunT <= 0) {
      const free = this.freeRoad(v);
      const keen = D ? D.need : c.persona?.champion ? Math.max(this.fire, session.D?.keen || 0) : 0;
      if (
        !I.boost &&
        this.boostT <= 0 &&
        !(D && !D.need) &&
        c.warmth > 0.3 - 0.1 * keen &&
        free > 1.6 - 0.6 * keen &&
        c.grounded &&
        this.r() < dt * (2.2 + 4 * keen) * this.st.boost
      ) {
        this.boostT = 0.7 + this.r() * 1.3 + keen;
        I.boost = true;
      } else if (I.boost && (this.boostT <= 0 || free < 0.7 || D?.wait)) {
        I.boost = false;
        this.boostT = (1.4 + this.r() * 3) * (1 - 0.75 * keen);
      }
    } else I.boost = false;
    if (D?.need && c.sunT <= 0) I.boost = c.warmth > (I.boost ? 0.03 : 0.2) && this.freeRoad(v) > 0.95 - 0.4 * c.warmth && c.grounded;
    // unstick
    if (Math.abs(c.v) < 3 && session.running) {
      this.stuck += dt;
      if (this.stuck > 2.4) {
        c.respawn();
        this.stuck = 0;
      }
    } else this.stuck = 0;
  }
  /** The rival of the race keeps you company: most of the time about two thirds of a second in front, where you can see them, and after you have passed, the same behind you.
   *  They learn how fast you are (match) and drive as fast as that, within what their car can do. In front for a while, they leave you an opening; behind for a while, they spend the egg to come past.
   *  Near the flag the better driver of the two gets away: pace against match, what they can do against what it took to stay with you. */
  company(dt, session, p) {
    const c = this.sim,
      D =
        this.duel ||
        (this.duel = {
          lead: true,
          t: 14 + this.r() * 8,
          match: this.pace,
          pace: this.pace,
          attack: false,
          gap: 0,
          sum: 0,
          n: 0,
          fair: this.pace,
          all: (this.vAt = this.line.speeds({ ...c.spec, vmax: c.spec.vmax * 1.34 }, { grip: 0.97 * this.st.nerve, brake: 24 })),
        }),
      gap = c.progress - p.progress,
      away = gap / clamp((gap > 0 ? p : c).v, 25, 90);
    D.gap = away;
    if (!session.running) {
      D.need = D.wide = c.wink = 0;
      D.wait = false;
      return D;
    }
    if (D.lead ? away < -0.12 : away > 0.12) {
      D.lead = !D.lead;
      this.greet(session);
      D.t = D.lead ? 12 + this.r() * 9 : 5 + this.r() * 5;
      D.attack = false;
    } else D.t -= dt;
    if (session.time > 6) {
      D.sum += D.pace * dt;
      D.n += dt;
      if (!session.lastLap || p.s < c.track.length * 0.4) D.fair = (D.sum / D.n) * (1 - away / (D.n + 6));
    } // the pace that would have been level with you, all race long
    const kind = session.cfg.difficulty === 'pole', // on the gentle setting they wait longer, and for longer
      end =
        session.kind === 'elimination'
          ? sat((5 - session.order.length) / 2)
          : session.lastLap
            ? kind
              ? smooth(0.7, 0.95, p.s / c.track.length)
              : smooth(this.st.wobble ? 0.3 : 0, this.st.wobble ? 0.6 : 0.4, p.s / c.track.length)
            : 0,
      better = clamp((this.pace - D.fair) / 0.02, -1, 1);
    D.attack = !D.lead && D.t < 0 && D.t > -9 && (end < 0.5 || better > 0);
    if (D.t < (D.lead ? -14 : -9)) D.t = D.lead ? 10 : 4;
    const open = D.lead && D.t < 0 && this.st.wobble > 0,
      slot = lerp(
        D.lead ? (open ? -0.25 : session.kind === 'storm' || session.traffic.length ? 0.75 : this.st.wobble ? 0.46 : 0.62) : D.attack ? 0.4 : -0.55,
        better > 0 ? 0.6 + 0.5 * better : -0.6 + 0.5 * better,
        end,
      ),
      e = clamp(slot - away, -3, 3),
      reach = Math.sqrt(session.chase ?? 1),
      hi = Math.min(
        1.06,
        lerp(this.pace + (0.25 + (this.best || this.pace) - this.pace) * reach, Math.max(this.pace + 0.03, better < 0 ? D.fair - 0.02 : 0), end),
      ),
      lo = Math.max(gap > 90 ? (kind ? 0.42 : 0.56) : 0.66, this.pace - lerp(gap > 90 && kind ? 0.55 : 0.4, 0.1, end));
    const want = clamp(
      D.match + clamp(e * 0.11, gap > 0 && gap < 80 ? -0.07 - 0.05 * Math.max(sat((gap - 30) / 30), better < 0 ? end : 0) : -0.3, 0.3),
      lo,
      hi,
    );
    if (!open && ((want > lo && want < hi) || (want === lo ? e > 0 : e < 0))) D.match = clamp(D.match + e * 0.012 * dt, 0.6, 1.05);
    D.pace += clamp(want - D.pace, (gap > 70 ? -0.14 : -0.07) * dt, 0.12 * dt);
    D.wait = e < -0.3;
    D.wide = (open || D.wait) && gap > 0 && !this.mimic ? 1.4 : 0;
    if (D.wink > 0) D.wink -= dt;
    c.wink = D.wink > 0 && D.wink % 0.26 > 0.11 ? 1 : 0;
    D.need = D.attack || e > (end > 0.5 && better > 0 ? 0.05 : 0.5) ? 1 : 0;
    return D;
  }
  /** A pass between the two of you does not go by without a word: two flashes of the lights (car.wink), and the horn from whoever has a hand to press it. */
  greet(session) {
    const D = this.duel;
    if (session.time < 6 || session.time - (D.met ?? -99) < 11) return;
    D.met = session.time;
    D.wink = 0.52;
    if (this.st.wobble) bus.emit('car:horn', { car: this.sim });
  }
  /** how much more, or less, this car holds on this ground than the car the line was worked out for */
  bite(surface) {
    const m = this.bites || (this.bites = {});
    return m[surface] ?? (m[surface] = footing(this.sim.spec, surface, A).grip / footing(MIDDLE, surface, B).grip);
  }
  /** the direction to leave a ramp in so as to land on the line: the road may bend away underneath */
  flight(j, v) {
    const tr = this.sim.track,
      L = Math.max(30, v * ((((2.8 * j.h) / j.len) * v) / 21 + 0.12)),
      n = 8;
    let a = 0,
      drop = 0;
    for (let i = 0; i < n; i++) {
      a += (tr.at(j.s + j.len + ((i + 0.5) * L) / n, this.f).kh * L) / n;
      drop += (a * L) / n;
    }
    return clamp((this.line.d(j.s + j.len + L * 1.1) * 0.5 - this.sim.d + drop) / L, -0.12, 0.12);
  }
  /** seconds of road ahead that can be taken flat out */
  freeRoad(v) {
    let t = 0;
    for (let i = 1; i <= 8; i++) {
      if (this.vAt(this.sim.s + v * i * 0.3) < v * 1.04) break;
      t = i * 0.3;
    }
    return t;
  }
  dodge = 0;
  side = 0;
  lift = 0;
  /** a few times a second: who is in the way, who is alongside, and which way round. A pass, once begun, is finished. */
  decide(session) {
    const c = this.sim,
      tr = c.track,
      here = this.line.d(c.s + 12),
      mine = Math.max(c.v, this.vNow || 0),
      was = this.passing;
    let dodge = 0,
      best = 1e9,
      side = 0,
      lift = 0,
      target = null,
      way = 0;
    const consider = (who, s, d, vo, w, soft) => {
      const g = tr.gap(c.s, s),
        od = d - c.d,
        need = 2.15 + w,
        near = Math.abs(od);
      if (g < -9 || g > 60) return;
      if (soft && g > 0 && g < 40 && near < 1.95 && c.v > vo) {
        const ttc = (g - 4.8) / Math.max(0.5, c.v - vo);
        lift = Math.max(lift, sat((0.95 - ttc) / 0.6));
      } // about to run into someone: ease off
      if (soft && Math.abs(g) < 5.2) {
        const room = need + 0.35 - near;
        if (room > 0) side += -Math.sign(od || 1) * room * 0.9;
        if (was !== who) return;
      } // alongside: give each other room
      const going = was === who && g > -6,
        reach = (soft ? 16 : 14) + Math.max(0, mine - vo) * 1.6;
      if (!going && (g < 1 || g > reach || near > need || (soft && mine < vo + 0.8))) return;
      if (g >= best) return;
      const rR = c.f.wr - 1.3 - d,
        rL = c.f.wl - 1.3 + d,
        want = going ? this.way : near > 0.5 ? -Math.sign(od) : rR > rL ? 1 : -1,
        room = want > 0 ? rR : rL,
        go = room > need + 0.2 ? want : -want;
      best = g;
      target = who;
      way = go;
      dodge = d + go * (need + 0.3) - here;
    };
    for (const o of session.cars) if (o !== c && !o.out && !(o.ghosted > 0)) consider(o, o.s, o.d, o.v, 0, true);
    for (const o of session.traffic || []) consider(o, o.s, o.d, o.v, 0.5, false);
    for (const o of session.obstacles || []) if (!o.gone) consider(o, o.s, o.d, 0, o.r || 0.6, false);
    for (const o of tr.islands) consider(o, o.s, o.d, 0, o.w / 2, false);
    this.passing = target;
    this.way = way;
    this.dodge = clamp(dodge, -11, 11);
    this.side = clamp(side, -3.2, 3.2);
    this.lift = lift;
    if (this.r() < 0.05) this.offT = this.r.range(-1, 1) * 2.2 * this.st.wide;
  }
}
