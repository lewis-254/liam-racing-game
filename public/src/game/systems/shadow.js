// Kivuli's trick: it feeds on the heat of whoever sits behind it. Its slipstream still pulls you along, but the egg pays for it. Go round.
import * as THREE from 'three';
import { damp, sat } from '../../core/math.js';

const A = new THREE.Vector3(),
  B = new THREE.Vector3();

/** how many to make this frame for so many a second: the same fire at 30 pictures a second as at 144 */
const per = (rate, dt) => {
  const x = rate * Math.min(dt, 0.05),
    n = Math.floor(x);
  return n + (Math.random() < x - n ? 1 : 0);
};
export default class Shadow {
  constructor(race) {
    this.race = race;
    this.k = 0;
    this.total = 0;
    this.say = 0;
  }
  update(dt, S) {
    if (S.state !== 'race') {
      this.pull = 0;
      return;
    }
    const p = S.player,
      k = this.kv || (this.kv = S.cars.find(c => c.driver === 'kivuli' || c.carId === 'kivuli'));
    if (!k || k.out) return;
    const g = S.track.gap(p.s, k.s),
      side = Math.abs(p.d - k.d);
    const hold = g > 3 && g < 34 && side < 2.6 && p.sunT <= 0 ? sat((34 - g) / 14) * sat((2.6 - side) / 1.1) : 0;
    this.pull = hold;
    if (hold > 0) {
      const rate = (S.cfg.difficulty === 'pole' ? 0.07 : 0.13) + 0.055;
      p.warm(-rate * hold * dt);
      k.warm(rate * 0.35 * hold * dt);
      this.total += dt * hold;
      if (this.total > 0.8) {
        this.race.radio('shadow');
      }
    }
    this.say -= dt;
    if (hold > 0.5 && p.warmth > 0.05 && this.say <= 0) {
      this.say = 9;
      this.race.huds[0]?.say('It is taking your heat. Go round', { kind: 'bad' });
      this.sound = true;
    }
  }
  frame(dt, race) {
    const was = this.k;
    this.k = damp(this.k, this.pull || 0, 6, dt);
    if (this.sound) {
      this.sound = false;
      race.app.audio?.play('drain', { gain: 0.7 });
    }
    if (this.k < 0.05 || !this.kv) return;
    const p = race.session.player,
      fx = race.app.fx,
      gold = per(60, dt),
      n = gold + per(60 * this.k, dt);
    // heat leaves your car and runs forward into Kivuli
    for (let i = 0; i < n; i++) {
      A.copy(p.pos).addScaledVector(p.up, 0.7).addScaledVector(p.fwd, 1.6);
      B.copy(this.kv.pos).addScaledVector(this.kv.up, 0.8).sub(A);
      const T = 0.42;
      fx?.spawn(
        i < gold ? 'sparkGold' : 'ember',
        A.x + (Math.random() - 0.5) * 1.4,
        A.y + Math.random() * 0.4,
        A.z + (Math.random() - 0.5) * 1.4,
        p.vel.x + B.x / T,
        p.vel.y + B.y / T + 1,
        p.vel.z + B.z / T,
        { life: T, size: 1 },
      );
    }
    const f = race.views[0].fx;
    f.desat = Math.max(f.desat || 0, this.k * 0.55);
  }
  hud(o) {
    o.drain = this.k;
  }
}
