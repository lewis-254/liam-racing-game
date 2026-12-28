// The storm variant: far lightning behind the cliffs. It only lights the scene for an instant; the bolts that matter to the driver belong to the race.
// The sky lets every flash flicker and die away by itself, and keeps it soft for anyone who asked for soft flashes.
import { G } from '../../render/shared.js';
import { rng } from '../../core/math.js';

export function farLightning(ctx) {
  const r = rng(88);
  let wait = 3,
    again = 0;
  ctx.update(dt => {
    wait -= dt;
    if (again > 0 && (again -= dt) <= 0) G.uFlash.value = Math.max(G.uFlash.value, 0.4); // the second flicker
    if (wait > 0) return;
    G.uFlash.value = Math.max(G.uFlash.value, 0.75);
    again = r() < 0.4 ? 0 : 0.5;
    ctx.audio?.play?.('thunder', { gain: r.range(0.3, 0.55), delay: r.range(0.8, 2.4), pan: r.range(-0.6, 0.6) });
    wait = r.range(5, 11);
  });
}
