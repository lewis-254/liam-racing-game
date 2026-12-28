// Radi's trick: lightning on marked ground. A circle fills on the road ahead of you; do not be in it when it closes.
import * as THREE from 'three';
import { bus } from '../../core/bus.js';
import { clamp, sat } from '../../core/math.js';
import { Marks } from './marks.js';

const MAX = 6,
  R = 3.3,
  P = new THREE.Vector3(),
  HOT = new THREE.Color('#ffe14a'),
  COLD = new THREE.Color('#b9a6ff');

// warn: seconds from circle to bolt. gap, least: seconds between waves at first and in the end. many: circles in a wave. spin, keep: what a bolt costs.
const LEVEL = {
  pole: { warn: 1.7, gap: 9, least: 6.5, many: 1, spin: 0.6, keep: 0.72 },
  haraka: { warn: 1.45, gap: 7.5, least: 5, many: 2, spin: 0.8, keep: 0.62 },
  moto: { warn: 1.3, gap: 6.2, least: 4, many: 3, spin: 0.9, keep: 0.55 },
};

export default class Lightning {
  constructor(race) {
    this.race = race;
    this.track = race.track;
    this.L = LEVEL[race.cfg.difficulty] || LEVEL.haraka;
    this.slow = 1 + 0.1 * (race.cfg.ease || 0);
    this.marks = new Marks(race, MAX);
    this.list = Array.from({ length: MAX }, () => ({ on: false }));
    this.t = 7;
    this.wave = 0;
    this.struck = [];
  }
  update(dt, S) {
    if (S.state !== 'race') {
      for (const m of this.list) m.on = false;
      return;
    }
    const p = S.player;
    this.t -= dt;
    if (this.t <= 0 && p.sunT <= 0 && p.v > 22) this.call(S, p);
    for (const m of this.list) {
      if (!m.on) continue;
      m.t -= dt;
      if (m.t > 0) continue;
      m.on = false;
      this.struck.push(this.where(m));
      const g = this.track.gap(p.s, m.s),
        dd = m.d - p.d;
      bus.emit('hazard:strike', { kind: 'lightning', r: R, pos: this.where(m) });
      if (Math.hypot(g, dd) < R && p.y < 3) {
        this.hit = m.wave;
        if (p.sunT > 0) continue;
        p.spinOut(this.L.spin, this.L.keep);
        this.race.fxs[0].hit = 1;
        this.race.app.input?.rumble(0, 1, 1, 350);
        this.race.radio('strike');
      } else if (Math.abs(g) < 18) this.close = m.wave;
      // the wave is past when its last circle has closed: only then is it known whether all of them missed
      if (this.close === m.wave && this.hit !== m.wave && !this.list.some(o => o.on && o.wave === m.wave)) {
        this.close = 0;
        p.stats.dodges++;
        p.warm(0.05);
        this.race.huds[0]?.say('Missed you', { kind: 'near' });
      }
    }
  }
  /** One to three circles, never a wall of them: the first where you are heading, the second between you and the nearer edge of the road, so that the way out
   *  is always the roomy side, the third further on in your own lane, for whoever swerves straight back. */
  call(S, p) {
    this.wave++;
    const L = this.L,
      n = this.wave < 3 ? 1 : this.wave < 8 ? Math.min(2, L.many) : L.many,
      hw = p.f.hw - 1.5,
      reach = p.v * L.warn;
    const line = this.race.world.line,
      bend = line ? line.d(p.s + reach) - line.d(p.s) : 0,
      lane = clamp(p.d + bend * 0.5 + Math.sin(p.phi) * reach * 0.3, -hw, hw),
      edge = lane > 0.05 ? 1 : lane < -0.05 ? -1 : S.r() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const m = this.list.find(x => !x.on);
      if (!m) break;
      m.on = true;
      m.wave = this.wave;
      m.t = L.warn + (i === 2 ? 0.42 : i * 0.16);
      m.s = this.track.wrap(p.s + reach + 2 + (i === 2 ? 26 : i * 10));
      m.d = clamp(lane + (i === 1 ? edge * R * 1.9 : 0) + S.r.range(-0.6, 0.6), -hw, hw);
      bus.emit('hazard:warn', { kind: 'lightning', s: m.s, d: m.d, r: R, time: m.t, pos: this.where(m) });
    }
    this.t = (Math.max(L.least, L.gap - this.wave * 0.15) + S.r() * 2) * this.slow;
  }
  where(m) {
    return this.track.toWorld(m.s, m.d, 0, P.clone());
  }
  frame() {
    const { fx, audio } = this.race.app;
    this.list.forEach((m, i) => {
      if (m.on) this.marks.set(i, m.s, m.d, R, sat(1 - m.t / this.L.warn), 1, m.t < 0.35 ? HOT : COLD);
      else this.marks.hide(i);
    });
    // kept apart from the circles, so that when a frame is drawn can never decide which circle is free
    for (const at of this.struck.splice(0)) {
      const k = this.race.settings.reducedFlashes;
      fx?.burst('lightning', at, { size: k ? 0.5 : 1 });
      audio?.play('bolt', { gain: sat(1.3 - this.race.session.player.pos.distanceTo(at) / 160) });
    }
  }
  dispose() {
    this.marks.dispose();
  }
}
