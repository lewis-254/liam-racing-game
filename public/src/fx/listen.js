// What the game announces, turned into effects without anyone having to ask: things picked up, walls and cars hit. The sound module listens to the same bus.
import * as THREE from 'three';
import { bus } from '../core/bus.js';
import { clamp, sat } from '../core/math.js';
import { rnd, rr } from './common.js';
import { S } from './particles.js';
import { GLOW } from './glows.js';

const PICK = { coin: 'pickupCoin', nitro: 'pickupNitro', egg: 'pickupEgg' },
  _p = new THREE.Vector3(),
  _r = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _o = { size: 1, dir: null, color: null };
/** Starts listening. Returns the function that stops it. */
export function listen(fx) {
  const seen = (p, r) => p && fx.air.n > 0 && fx.air.near(p.x, p.y, p.z) < r * r,
    right = c => _r.crossVectors(c.fwd, c.up),
    go = (name, size, dir, color) => {
      _o.size = size;
      _o.dir = dir;
      _o.color = color;
      fx.burst(name, _p, _o);
    };
  const offs = [
    bus.on('car:pickup', e => {
      const c = e.car,
        name = PICK[e.kind];
      if (!name || !c || !(c.isPlayer || e.kind !== 'coin') || !seen(c.pos, 130)) return;
      const side = e.d === undefined || c.d === undefined ? 0 : clamp(e.d - c.d, -1.5, 1.5);
      _p.copy(c.pos).addScaledVector(right(c), side).addScaledVector(c.up, 1).addScaledVector(c.fwd, 0.7);
      go(name, c.isPlayer ? 1 : 0.7, null, null);
    }),
    bus.on('car:wall', e => {
      const c = e.car,
        f = e.force || 0;
      if (!c || f < 4 || !seen(c.pos, 110)) return;
      const sd = e.side || 1,
        r = right(c);
      _p.copy(c.pos)
        .addScaledVector(r, sd * 0.95)
        .addScaledVector(c.up, 0.5)
        .addScaledVector(c.fwd, 0.8);
      _d.copy(r).multiplyScalar(-sd).addScaledVector(c.up, 0.3);
      go('crash', 0.4 + 0.7 * sat((f - 4) / 12), _d, c.paint || null);
    }),
    bus.on('car:bump', e => {
      const { a, b } = e,
        f = e.force || 0;
      if (!a || !b || !a.pos || !b.pos || f < 3 || !seen(a.pos, 110)) return;
      _p.copy(a.pos)
        .add(b.pos)
        .multiplyScalar(0.5)
        .addScaledVector(a.up || _d.set(0, 1, 0), 0.55);
      _d.set(0, 0.7, 0);
      go('crash', 0.3 + 0.6 * sat((f - 3) / 12), _d, (a.isPlayer ? b : a).paint || null);
    }),
    // a near miss: the air between the two cars is torn. White threads stream back through the gap, a crack of light where the paint nearly met, and for a moment the wind shows on your own car
    bus.on('car:nearmiss', e => {
      const c = e.car,
        o = e.other;
      if (!c?.pos || !o?.pos || !c.vel || !seen(c.pos, 60)) return;
      for (const x of fx.cars) if (x.sim === c) x.whip = 1;
      const r = right(c),
        sd = _d.copy(o.pos).sub(c.pos).dot(r) < 0 ? -1 : 1,
        v = c.vel,
        n = Math.round(30 * Math.min(1, fx.q));
      for (let i = 0; i < n; i++) {
        const back = rr(9, 26);
        _p.copy(c.pos)
          .addScaledVector(r, sd * rr(1.15, 2))
          .addScaledVector(c.fwd, rr(-1, 6))
          .addScaledVector(c.up, rr(0.15, 1.5));
        fx.particles.spark(
          S.sparkWhite,
          _p.x,
          _p.y,
          _p.z,
          v.x - c.fwd.x * back + r.x * sd * rr(0, 3),
          v.y + rr(-0.3, 1.2),
          v.z - c.fwd.z * back + r.z * sd * rr(0, 3),
          rr(1, 1.8),
          rr(0.8, 1.5),
          null,
          1.1,
          1,
        );
      }
      _p.copy(c.pos)
        .addScaledVector(r, sd * 1.25)
        .addScaledVector(c.up, 0.75)
        .addScaledVector(c.fwd, 0.4);
      fx.glows.pop(GLOW.flare, _p.x, _p.y, _p.z, 1.4, 0.26, 0.9, 1.05, 1.3, v.x, 0, v.z);
    }),
  ];
  return () => {
    for (const off of offs) off();
    offs.length = 0;
  };
}
