// The last leap. One great ring of light stands in the gap: you fly through the middle of it, and the Sunbird goes through beside you.
import { hoop, hoopMesh, Turning } from './hoops.js';
import { onRoad } from './frame.js';
import { GOLD, ROSE } from './lap.js';

const AT = 29.27; // the middle of the gap
const RADIUS = 24; // wide enough for a bird with its wings out, 14 m to the left of the car
const HEIGHT = 5; // of its middle above the road: about where a flying car is

export function lastLeap(ctx) {
  const turning = new Turning(),
    ring = hoopMesh(hoop(RADIUS, 'petals', GOLD, ROSE), 'hoop');
  ctx.add(turning.add(onRoad(ctx.track, ring, ctx.track.sAt(AT), 0, HEIGHT), -0.1));
  ctx.audio?.along?.(ctx.track, [{ at: AT, play: 'under', gain: 0.6 }]);
  ctx.update(dt => turning.update(dt));
}
