// Vents in the road. They bubble, then blow, and a car on top goes with them. Being thrown is not a punishment: a clean landing is worth a lot of warmth.
// On Ziwa they are boiling water, in the Moto gorge steam. In a duel with Naserian they wake just ahead of you.
import * as THREE from 'three';
import { bus } from '../../core/bus.js';
import { sat } from '../../core/math.js';
import { Marks } from './marks.js';

const WARN = 1.7,
  BLOW = 1.5,
  P = new THREE.Vector3();

/** how many to make this frame for so many a second: the same fire at 30 pictures a second as at 144 */
const per = (rate, dt) => {
  const x = rate * Math.min(dt, 0.05),
    n = Math.floor(x);
  return n + (Math.random() < x - n ? 1 : 0);
};
export default class Geysers {
  constructor(race) {
    this.race = race;
    this.track = race.track;
    this.duel = race.cfg.trick === 'geyser';
    this.steam = race.cfg.world === 'moto';
    this.color = new THREE.Color(this.steam ? '#ffb45a' : '#bff4ff');
    this.vents = this.track.vents.map((v, i) => ({ ...v, i, t: 2 + ((i * 1.7) % 6), state: 'rest', f: 0 }));
    this.marks = new Marks(race, Math.max(1, this.vents.length));
    this.hint = false;
  }
  update(dt, S) {
    if (S.state !== 'race') {
      for (const v of this.vents) {
        v.state = 'rest';
        v.f = 0;
      }
      return;
    }
    const p = S.player;
    for (const v of this.vents) {
      v.t -= dt;
      if (v.state === 'rest') {
        const ahead = this.track.gap(p.s, v.s),
          eta = ahead / Math.max(20, p.v);
        // awake ahead of the player, timed so that it blows about as they arrive; otherwise now and then by itself
        const aim = eta > WARN - 0.1 && eta < WARN + 0.5 && v.t < 2 && S.r() < (this.duel ? 0.06 : 0.022);
        if (v.t <= 0 || aim) {
          v.state = 'warn';
          v.t = WARN;
          bus.emit('hazard:warn', { kind: 'geyser', s: v.s, d: v.d, r: v.r, time: WARN, pos: this.where(v) });
        }
      } else if (v.state === 'warn') {
        if (v.t <= 0) {
          v.state = 'blow';
          v.t = BLOW;
          v.fresh = true;
          bus.emit('hazard:strike', { kind: 'geyser', r: v.r, pos: this.where(v) });
        }
      } else {
        for (const c of S.cars)
          if (!c.out && c.grounded && Math.abs(this.track.gap(c.s, v.s)) < v.r + 1.4 && Math.abs(c.d - v.d) < v.r + 0.5) this.launch(c, S);
        if (v.t <= 0) {
          v.state = 'rest';
          v.t = 5 + S.r() * 7;
        }
      }
      v.f = v.state === 'warn' ? 1 - v.t / WARN : v.state === 'blow' ? 1 : 0;
    }
  }
  launch(c, S) {
    c.y = Math.max(c.y, 0.15);
    c.vy = this.steam ? 11.5 : 13.5;
    c.leave();
    c.stats.geysers++;
    c.warm(c.isPlayer ? 0.16 : 0.05);
    if (!c.isPlayer) return;
    const r = this.race;
    r.huds[r.mine(c)]?.say(this.steam ? 'Steam lift' : 'Geyser ride', { kind: 'good' });
    r.app.input?.rumble(r.mine(c), 0.9, 0.5, 260);
    if (c === S.player) r.radio('geyser-ride');
  }
  where(v) {
    return this.track.toWorld(v.s, v.d, 0, P.clone());
  }
  frame(dt = 1 / 60) {
    const { fx, audio } = this.race.app,
      p = this.race.session.player;
    for (const v of this.vents) {
      if (v.fresh) {
        v.fresh = false;
        const at = this.where(v),
          far = p.pos.distanceTo(at);
        fx?.burst('geyser', at, { size: this.steam ? 0.85 : 1.15, color: this.steam ? '#ffe2bd' : undefined });
        if (far < 160) audio?.play('geyser', { gain: sat(1.2 - far / 150) });
        if (far < 60) this.race.radio('geyser');
      }
      if (v.state === 'rest') this.marks.set(v.i, v.s, v.d, v.r, 0, 0.3, this.color, 1);
      else this.marks.set(v.i, v.s, v.d, v.r, v.f, v.state === 'blow' ? 0.6 : 1, this.color, 1);
      if (v.state === 'warn' && per(18, dt)) {
        this.track.toWorld(v.s, v.d, 0.1, P);
        fx?.spawn(this.steam ? 'steam' : 'spray', P.x, P.y, P.z, 0, 2 + 3 * v.f, 0, { size: 0.7 + v.f, life: 0.7, spread: 1.6 });
      }
    }
  }
  dispose() {
    this.marks.dispose();
  }
}
