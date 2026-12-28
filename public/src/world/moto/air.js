// Everything that rises: steam from pipes and vents, sparks over the lava.
import { rng } from '../../core/math.js';

/** Collects the places where something comes out, and breathes for those near the camera. */
export class Air {
  constructor(ctx) {
    this.list = [];
    this.fx = ctx.fx;
    this.random = rng(5);
    this.few = { low: 0.3, medium: 0.6 }[ctx.quality.tier] || 1;
    ctx.update((dt, t, info) => this.update(dt, t, info.cameras));
  }

  /** at: { x, y, z }. up: metres per second. rate: puffs per second. beat: seconds between breaths (0 = always). reach: metres. */
  add(kind, at, { up = 3, side = [0, 0], rate = 5, size = 1, life = 0, color, spread = 0.4, beat = 0, reach = 170 } = {}) {
    const vent = {
      kind,
      x: at.x,
      y: at.y,
      z: at.z,
      up,
      vx: side[0],
      vz: side[1],
      rate,
      beat,
      reach,
      due: 0,
      shift: this.random() * 9,
      strength: 1,
      o: { size, spread, color, ground: at.y - 40 },
    };
    if (life) vent.o.life = life;
    this.list.push(vent);
    return vent;
  }

  update(dt, t, cameras) {
    if (!this.fx) return;
    const eye = cameras[0].matrixWorld.elements;
    for (const v of this.list) {
      const d = Math.hypot(v.x - eye[12], v.y - eye[13], v.z - eye[14]);
      if (d > v.reach) continue;
      if (v.beat && (t + v.shift) % v.beat > v.beat * 0.4 && v.strength <= 1) continue;
      v.due += dt * v.rate * this.few * v.strength;
      while (v.due > 1) {
        v.due -= 1;
        this.fx.spawn(v.kind, v.x, v.y, v.z, v.vx, v.up * (0.8 + this.random() * 0.4), v.vz, v.o);
      }
      if (v.strength > 1) v.strength = Math.max(1, v.strength - dt * 3);
    }
  }

  /** The horn: every vent within reach blows off at once. */
  blow(at, radius = 90) {
    for (const v of this.list) if (v.kind === 'steam' && Math.hypot(v.x - at.x, v.z - at.z) < radius) v.strength = 5;
  }
}
