// The young volcano in the middle of the loop. You see it over the narrows on the way down, straight ahead from the floor of the gorge, and from every switchback.
import * as THREE from 'three';
import { sat, smooth, TAU } from '../../core/math.js';
import { fountain, stream } from './lava.js';
import { Faces, LAVA_LIGHT, N, rock } from './stone.js';

export const CONE = { x: 510, z: 32, r: 84, top: 104, mouth: 13 };
const STREAMS = [2.5, 1.35, 0.15, 4.1]; // headings of the lava that runs down its sides, radians from +X towards +Z
const DARK = new THREE.Color('#2a2029'),
  RED = new THREE.Color('#5c2a2c'),
  ASH = new THREE.Color('#5d4a50');

/** A point on the mountainside: a = heading, t = 0 at the foot, 1 at the rim. */
function skin(a, t) {
  const gully = N.fbm(Math.cos(a) * 2.2, Math.sin(a) * 2.2 + 5, 3),
    fine = N.n3(Math.cos(a) * 5, Math.sin(a) * 5, t * 6);
  const near = Math.min(...STREAMS.map(s => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s)))));
  const r =
    CONE.mouth + (CONE.r - CONE.mouth) * Math.pow(1 - t, 1.75) * (1 + gully * 0.3) + fine * 2.4 - 3.4 * smooth(0.26, 0.05, near) * smooth(1, 0.7, t);
  return [CONE.x + Math.cos(a) * r, -4 + (CONE.top + 4 + gully * 9) * t, CONE.z + Math.sin(a) * r];
}

export async function cone(ctx, air, glows) {
  const f = new Faces(),
    around = 44,
    up = 15;
  const paint = (p, n, c) => {
    const t = p[1] / CONE.top,
      a = Math.atan2(p[2] - CONE.z, p[0] - CONE.x),
      near = Math.min(...STREAMS.map(s => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s)))));
    c.copy(DARK)
      .lerp(RED, sat(0.35 + N.n3(p[0] * 0.05, p[1] * 0.14, p[2] * 0.05)))
      .lerp(ASH, sat(n[1] * 1.1 - 0.35))
      .multiplyScalar(0.8 + 0.35 * n[1] - 0.12 * n[0]);
    const h = Math.max(smooth(0.34, 0.04, near) * 0.62, smooth(0.86, 1, t) * 0.8, smooth(0.16, 0, t) * 0.4);
    c.lerp(LAVA_LIGHT, h * 0.8);
    return h * h * 1.1;
  };
  for (let i = 0; i < around; i++)
    for (let j = 0; j < up; j++) {
      const a = (i / around) * TAU,
        b = ((i + 1) / around) * TAU,
        t = j / up,
        u = (j + 1) / up;
      f.quad(skin(b, t), skin(a, t), skin(a, u), skin(b, u), paint);
    }
  // inside of the mouth
  for (let i = 0; i < around; i++) {
    const a = skin((i / around) * TAU, 1),
      b = skin(((i + 1) / around) * TAU, 1);
    f.tri(a, [CONE.x, CONE.top - 9, CONE.z], b, (p, n, c) => {
      c.copy(LAVA_LIGHT);
      return 1.8;
    });
  }
  ctx.add(f.mesh(rock(), { cast: false }));

  for (const [i, a] of STREAMS.entries()) {
    const path = [];
    for (let j = 0; j <= 16; j++) {
      const t = 1 - j / 16,
        bend = Math.sin(t * 7 + i) * 0.05,
        p = skin(a + bend, t);
      path.push([p[0] + Math.cos(a) * 1.1, p[1] + 0.7, p[2] + Math.sin(a) * 1.1]);
    }
    ctx.add(stream(path, k => 2.2 + k * 3.4, 0.75 - i * 0.1));
  }
  ctx.add(fountain({ x: CONE.x, y: CONE.top - 6, z: CONE.z, height: 42, spread: 15, size: 1.5, n: ctx.quality.tier === 'low' ? 60 : 170 }));
  air.add(
    'smoke',
    { x: CONE.x, y: CONE.top + 6, z: CONE.z },
    { up: 9, rate: 3.2, size: 26, life: 9, spread: 6, reach: 900, side: [5, 2], color: '#6b4350' },
  );
  // a wide soft glow in the smoke and a small hot one in the mouth
  glows.push(
    { x: CONE.x, y: CONE.top + 22, z: CONE.z, w: 190, h: 140, power: 0.2 },
    { x: CONE.x, y: CONE.top + 4, z: CONE.z, w: 52, h: 44, power: 0.5, color: '#ff7a2a' },
  );
  await ctx.step(0.72);

  // sound the horn and the mountain answers
  const answer = ctx.add(fountain({ x: CONE.x, y: CONE.top - 4, z: CONE.z, height: 96, spread: 52, size: 2.6, n: 150 })),
    gain = answer.material.uniforms.uGain;
  let left = 0;
  gain.value = 0;
  answer.visible = false;
  ctx.update(dt => {
    if (left <= 0) return;
    left -= dt;
    gain.value = 1.3 * Math.min(1, (5.5 - left) * 2.5, left / 2.2);
    answer.visible = left > 0;
  });
  ctx.on('car:horn', () => {
    if (left > 0) return;
    left = 5.5;
    ctx.audio?.play?.('geyser', { gain: 0.35, rate: 0.5 });
  });
}
