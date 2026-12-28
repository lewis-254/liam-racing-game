// The loop. A wheel of light as big as a stadium stands round it, so that the first straight has a sun to drive into.
// Smaller hoops stand over the road on the way in and on the way out.
import { hoop, hoopMesh, Turning } from './hoops.js';
import { onRoad } from './frame.js';
import { GOLD, ROSE, CREAM } from './lap.js';
import { feather } from './feathers.js';
import { roadSpot } from './frame.js';

export const WHEEL = { x: 13, y: 66, z: -457, r: 84 };
// Between 2.7 and 10 the way in and the way out run side by side: a hoop there would cut into the other road.
const GATES = [
  [2.25, 'petals', GOLD, ROSE],
  [2.6, 'beads', ROSE, GOLD],
  [10.12, 'beads', ROSE, GOLD],
  [10.5, 'petals', GOLD, ROSE],
  [10.95, 'teeth', '#b79bff', GOLD],
];

// Up the side, over the top and down again the other road is far away, and a hoop fits: [control point, design, colours]
const OVER = [
  [6.2, 'beads', GOLD, ROSE],
  [7.1, 'teeth', ROSE, GOLD],
  [8, 'beads', CREAM, GOLD],
  [8.9, 'teeth', ROSE, GOLD],
  [9.7, 'beads', GOLD, ROSE],
];
const OVER_RADIUS = 13.5;

// A crown of feathers stands out from both rails all the way round, except low down where the way in and the way out pass each other.
const CROWN = { from: 3.45, to: 9.55, every: 13, long: 8, lean: 0.95, sweep: 0.38 };

export async function loop(ctx) {
  const turning = new Turning();
  // the wheel: three rings, turning against each other
  for (const [k, design, main, second, speed] of [
    [1, 'petals', GOLD, ROSE, 0.02],
    [0.885, 'beads', CREAM, '#b79bff', -0.035],
    [0.8, 'teeth', ROSE, GOLD, 0.02],
  ]) {
    const wheel = hoopMesh(hoop(WHEEL.r * k, design, main, second), 'great wheel');
    wheel.position.set(WHEEL.x, WHEEL.y, WHEEL.z);
    ctx.add(turning.add(wheel, speed));
    await ctx.step(0.36);
  }
  for (const [at, design, main, second] of GATES) {
    const gate = hoopMesh(hoop(15.5, design, main, second), 'hoop');
    ctx.add(turning.add(onRoad(ctx.track, gate, ctx.track.sAt(at), 0, 4.5), 0.12));
  }
  // a middling machine keeps the one at the top and the two at the sides, a small one does without
  const { tier } = ctx.quality,
    over = tier === 'low' ? [] : OVER.filter((gate, i) => tier === 'high' || i % 2 === 0);
  for (const [at, design, main, second] of over) {
    const gate = hoopMesh(hoop(OVER_RADIUS, design, main, second), 'hoop');
    ctx.add(turning.add(onRoad(ctx.track, gate, ctx.track.sAt(at), 0, 4), -0.1));
  }
  crown(ctx);
  ctx.audio?.along?.(
    ctx.track,
    GATES.map(([at], i) => ({ at, play: 'under', side: i % 2 ? 0.4 : -0.4, gain: 0.5 })),
  );
  ctx.update(dt => turning.update(dt));
}

/** Feathers as long as two cars, leaning out and swept back: they stream past inside the loop and make a headdress of it from far away. */
function crown(ctx) {
  const { track } = ctx,
    spots = [[], []],
    from = track.sAt(CROWN.from),
    to = track.sAt(CROWN.to);
  for (let s = from, i = 0; s < to; s += CROWN.every, i++)
    for (const side of [-1, 1]) {
      const wall = (side > 0 ? track.wr : track.wl)[Math.floor(s)],
        long = CROWN.long * (i % 3 ? 1 : 1.3);
      const pose = { rz: -side * CROWN.lean, rx: CROWN.sweep, size: long };
      spots[(i + (side > 0)) % 2].push(roadSpot(track, s, side * (wall + 0.9), 0.2, pose));
    }
  ['gold', 'rose'].forEach((tint, i) => ctx.field(feather(tint), spots[i], { cast: false, receive: false }));
}
