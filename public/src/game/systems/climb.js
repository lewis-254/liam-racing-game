// The climb: the higher you go the faster the egg cools. Driving well warms it, and so do the fires that people have lit beside the road.
import * as THREE from 'three';
import { damp, lerp, sat, smooth } from '../../core/math.js';
import { Kit, propMaterial } from '../../world/kit.js';

const COOL = { pole: 0.013, haraka: 0.024, moto: 0.031 },
  REACH = 7.5,
  P = new THREE.Vector3();

/** how many to make this frame for so many a second: the same fire at 30 pictures a second as at 144 */
const per = (rate, dt) => {
  const x = rate * Math.min(dt, 0.05),
    n = Math.floor(x);
  return n + (Math.random() < x - n ? 1 : 0);
};
export default class Climb {
  constructor(race) {
    this.race = race;
    const tr = (this.track = race.track),
      d = race.cfg.difficulty || 'haraka';
    const ease = race.cfg.ease || 0;
    this.cool = (COOL[d] || COOL.haraka) * (1 - 0.12 * ease);
    this.grace = (d === 'pole' ? 6 : 4.5) + ease;
    this.out = 0;
    this.low = tr.box.min.y;
    this.high = tr.box.max.y;
    this.low_ = false;
    this.fires = (race.world.def.fires || []).map((f, i) => ({
      s: tr.sAt(f.at),
      d: f.d,
      i,
      used: 0,
      flare: 0,
      pos: tr.toWorld(tr.sAt(f.at), f.d, 0, new THREE.Vector3()),
    }));
    const k = new Kit();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      k.paint(['#6d6a70', '#7c7780', '#5d5a62'][i % 3]);
      k.box(0.46, 0.3, 0.34, { x: Math.cos(a) * 0.85, z: Math.sin(a) * 0.85, y: 0.12, ry: -a, rz: 0.1 * ((i % 3) - 1), bevel: 0.07 });
    }
    k.paint('#3a2418');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.cyl(0.07, 0.09, 1.5, { x: Math.cos(a) * 0.3, z: Math.sin(a) * 0.3, y: 0.5, rx: Math.sin(a) * 0.5, rz: -Math.cos(a) * 0.5, seg: 6 });
    }
    this.mesh = new THREE.InstancedMesh(k.build(), propMaterial({ wind: 0 }), Math.max(1, this.fires.length));
    this.mesh.count = this.fires.length;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    const M = new THREE.Matrix4();
    this.fires.forEach((f, i) => this.mesh.setMatrixAt(i, M.makeTranslation(f.pos.x, f.pos.y, f.pos.z)));
    this.mesh.computeBoundingSphere();
    race.world.group.add(this.mesh);
  }
  init(S) {
    S.player.warmth = 0.8;
  }
  update(dt, S) {
    if (S.state !== 'race') return;
    const p = S.player,
      up = sat((p.pos.y - this.low) / Math.max(1, this.high - this.low));
    if (p.sunT <= 0) p.warm(-this.cool * lerp(0.75, 1.3, up) * dt);
    for (const f of this.fires) {
      f.used = Math.max(0, f.used - dt);
      const g = this.track.gap(p.s, f.s);
      if (Math.abs(g) > 9 || Math.abs(p.d - f.d) > REACH) continue;
      p.warm(1.15 * dt);
      if (f.used <= 0) {
        f.used = 12;
        f.flare = 1;
        f.fresh = true;
        this.race.radio('fire');
        this.race.huds[0]?.say('Warmer', { kind: 'gold' });
      }
    }
    if (p.warmth < 0.22 && !this.low_) {
      this.low_ = true;
      this.race.radio('cold');
      this.race.app.audio?.play('cold');
    } else if (p.warmth > 0.45) this.low_ = false;
    if (p.warmth <= 0.002) {
      this.out += dt;
      if (this.out > this.grace) this.race.fail('cold');
    } else this.out = Math.max(0, this.out - dt * 2);
  }
  frame(dt, race) {
    const { fx, audio } = race.app,
      p = race.session.player;
    for (const f of this.fires) {
      if (f.pos.distanceToSquared(p.pos) > 48400) {
        f.fresh = false;
        continue;
      }
      f.flare = damp(f.flare, 0, 1.4, dt);
      for (let n = per(60 * Math.min(1, 0.55 + f.flare), dt); n > 0; n--)
        fx?.spawn('flame', f.pos.x + (Math.random() - 0.5) * 0.6, f.pos.y + 0.5, f.pos.z + (Math.random() - 0.5) * 0.6, 0, 2.4 + 3 * f.flare, 0, {
          size: 1.1 + f.flare * 1.6,
          life: 0.8,
        });
      if (per(15, dt))
        fx?.spawn('ember', f.pos.x, f.pos.y + 1, f.pos.z, (Math.random() - 0.5) * 2, 3 + Math.random() * 3, (Math.random() - 0.5) * 2, { life: 1.4 });
      fx?.lamp?.(f.pos.x, f.pos.y + 1.5, f.pos.z, 1, 0.52, 0.18, 60 + 160 * f.flare);
      if (f.fresh) {
        f.fresh = false;
        audio?.play('nitro', { gain: 0.6 });
        fx?.burst('pickupNitro', P.copy(f.pos).setY(f.pos.y + 1), { size: 1.6 });
      }
    }
    const cold = p.sunT > 0 ? 0 : smooth(0.3, 0, p.warmth);
    this.k = damp(this.k || 0, cold, 2.5, dt);
    if (race.phase === 'race') {
      const f = race.views[0].fx;
      f.fadeColor = '#a9d4ee';
      f.fade = sat(this.out / this.grace) * 0.4;
      f.frost = this.k * 0.62 + sat(this.out / this.grace) * 0.38;
    }
  }
  hud(o, race, p) {
    const g = this.fires.map(f => {
        const x = this.track.gap(p.s, f.s);
        return x > 0 ? x : 1e9;
      }),
      next = Math.min(...g, 1e9);
    o.objective = this.out > 0 ? 'The egg is going cold' : next < 260 ? `Fire in ${Math.round(next / 10) * 10} m` : o.objective;
    if (this.out > 0) {
      o.timer = Math.max(0, this.grace - this.out);
      o.timerDanger = true;
    }
    o.cold = this.k || 0;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    const v = this.race.views?.[0];
    if (v) v.fx.frost = 0;
  }
}
