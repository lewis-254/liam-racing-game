// Dolphins: two pods wait beside the causeway and race the car along it, leaping between the parapet and the dhows.
import * as THREE from 'three';
import { Batch } from '../props/structures.js';
import { prop } from '../props/signs.js';
import { live } from '../props/scenes.js';
import { clamp, damp } from '../../core/math.js';

/** Where they swim: [control point where they join in, where they turn away, side of the road, how many,
 * metres past the parapet: nearest and furthest].
 * The road stands high over the water, so they keep far enough out to be seen over the kerb. */
const PODS = [
  [3.75, 5.5, -1, 5, 10, 19],
  [5.75, 7.2, 1, 5, 11, 20],
];
const LEAD = 32; // metres they keep ahead of the car
const LEAP = 9.4,
  REST = 0.42; // height of a jump above the water; how much of the time they are under it

/** Half a dolphin from above: [z, height of the middle, half width, half height]. The nose points to -Z. */
const BODY = [
  [-2.1, -0.06, 0.02, 0.02],
  [-1.86, -0.05, 0.09, 0.07],
  [-1.62, -0.02, 0.13, 0.11],
  [-1.42, 0.06, 0.28, 0.28],
  [-0.9, 0.1, 0.42, 0.42],
  [-0.2, 0.1, 0.46, 0.47],
  [0.6, 0.06, 0.34, 0.36],
  [1.3, 0.02, 0.17, 0.2],
  [1.85, 0.02, 0.07, 0.11],
  [2.05, 0.03, 0.04, 0.06],
];

function dolphin(sides) {
  return k => {
    const ring = ([z, y, w, h]) =>
      Array.from({ length: sides + 1 }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return [Math.sin(a) * w, y + Math.cos(a) * h, z];
      });
    const back = [],
      belly = [],
      rings = BODY.map(ring);
    for (let r = 0; r < rings.length - 1; r++)
      for (let i = 0; i < sides; i++) {
        const [a, b, c, d] = [rings[r][i], rings[r][i + 1], rings[r + 1][i + 1], rings[r + 1][i]];
        const low = Math.cos(((i + 0.5) / sides) * Math.PI * 2) < -0.3;
        (low ? belly : back).push(...a, ...d, ...b, ...b, ...d, ...c);
      }
    k.paint('#3f6f92', { gloss: 0.75 }).raw(back, { crease: 60 });
    k.paint('#e9f1f2', { gloss: 0.6 }).raw(belly, { crease: 60 });
    const fin = (...p) => k.raw([...p, ...p.slice(6, 9), ...p.slice(3, 6), ...p.slice(0, 3)]);
    k.paint('#335d7d', { gloss: 0.6 });
    fin(0, 0.5, -0.35, 0, 1.0, 0.42, 0, 0.45, 0.4); // the fin on its back
    for (const s of [-1, 1]) {
      fin(s * 0.34, -0.1, -0.85, s * 1.0, -0.42, -0.05, s * 0.34, -0.16, -0.35); // a flipper
      fin(0, 0.03, 1.85, s * 0.78, 0.03, 2.5, 0, 0.03, 2.2); // half the tail
    }
  };
}

export function dolphins(ctx) {
  const { track } = ctx,
    school = live(ctx, new Batch({ moving: true, name: 'dolphins' }));
  const p = new THREE.Vector3(),
    f = track.constructor.frame();
  const animal = prop([
    [dolphin(12), 60],
    [dolphin(6), 400],
  ]);
  // each swimmer keeps its own place in the pod, its own size and its own rhythm
  const swimmer = (i, j, close, far) => ({
    item: school.add(animal, { y: -5, visible: false, s: 1.75 + 0.25 * ((i * 7) % 3) }),
    ahead: [0, 11, -9, 22, 31][i],
    out: close + ((far - close) * ((i * 3 + j) % 5)) / 4,
    beat: 2.3 + 0.17 * i,
    t: i * 0.47,
    up: false,
  });
  const pods = PODS.map(([from, to, side, n, close, far], j) => ({
    from: track.sAt(from),
    to: track.sAt(to),
    side,
    s: track.sAt(from),
    v: 0,
    swimmers: Array.from({ length: n }, (_, i) => swimmer(i, j, close, far)),
  }));
  let glad = 0;
  ctx.on('car:horn', () => {
    glad = 2.5;
  });
  ctx.update((dt, time, { player }) => {
    if (!player) return;
    glad = Math.max(0, glad - dt);
    const speed = player.speed ?? player.v ?? 0,
      parked = speed < 4;
    for (const pod of pods) {
      if (parked) {
        stroll(pod, player.s, dt);
        continue;
      }
      const on = player.s > pod.from - 90 && player.s < pod.to + 30 && pod.s < pod.to;
      if (!on) {
        pod.s = pod.from;
        pod.v = 0;
        for (const w of pod.swimmers) w.item.visible = false;
        continue;
      }
      // a car dropped here by the camera or a restart finds them already beside it
      if (player.s + LEAD - pod.s > 140) {
        pod.s = Math.min(player.s + LEAD, pod.to - 1);
        pod.v = speed;
      }
      const hurry = clamp((player.s + LEAD - pod.s) * 1.2 + speed, 0, 78);
      pod.v = damp(pod.v, hurry, 3, dt);
      pod.s += pod.v * dt;
      for (const w of pod.swimmers) leap(w, pod, dt);
    }
  });

  /** While the car stands still, on the title screen or the grid, they just travel past it, again and again, with smaller jumps. */
  function stroll(pod, s, dt) {
    const near = s > pod.from - 40 && s < pod.to + 40;
    if (pod.s > s + 130 || pod.s < s - 60) pod.s = s - 50;
    pod.v = 13;
    pod.s += pod.v * dt;
    for (const w of pod.swimmers)
      if (near) leap(w, pod, dt, 0.5);
      else w.item.visible = false;
  }

  /** One animal: under the water for a moment, then a long arc through the air, nose first out and nose first in. */
  function leap(w, pod, dt, size = 1) {
    w.t += (dt / w.beat) * (glad ? 1.5 : 1);
    const u = ((w.t % 1) - REST) / (1 - REST),
      air = u > 0,
      it = w.item;
    const high = LEAP * size * (glad ? 1.25 : 1) * (0.8 + 0.1 * (w.ahead % 3));
    track.at(pod.s + w.ahead, f);
    track.toWorld(pod.s + w.ahead, pod.side * ((pod.side > 0 ? f.wr : f.wl) + w.out), 0, p);
    it.visible = true;
    it.x = p.x;
    it.z = p.z;
    it.ry = Math.atan2(-f.t.x, -f.t.z);
    it.y = air ? -0.9 + high * 4 * u * (1 - u) : -1.6;
    it.rx = air ? (1 - 2 * u) * 0.95 : 0;
    if (air !== w.up) {
      w.up = air;
      if (ctx.quality.tier !== 'low') ctx.fx?.burst('splash', p.setY(0.1), { size: 0.9 });
    }
  }
}
