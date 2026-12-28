// The Sunbird. It circles the great wheel until the last long straight; then it flies beside the player, wings lit,
// climbs away before the leap home and is back at the wheel by the time you cross the line.
import * as THREE from 'three';
import { Sunbird } from '../props/sunbird.js';
import { smooth, lerp } from '../../core/math.js';
import { quality } from '../../core/quality.js';
import { Track } from '../../track/track.js';
import { WHEEL } from './loop.js';

const MEET = 26.7,
  LEAVE = 30.2,
  GONE = 31.6;
const FRUGAL = quality.tier === 'low';
const BESIDE = { ahead: 15, d: -12.4, h: 6 }; // never closer than 9 m to the car
const SIZE = 1.3; // a little larger than life: it is the star of its own straight

export function companion(ctx) {
  const { track } = ctx,
    bird = new Sunbird(),
    f = Track.frame(),
    meet = track.sAt(MEET),
    leave = track.sAt(LEAVE),
    gone = track.sAt(GONE);
  const away = [track.sAt(11.2), track.sAt(25.6)],
    home = track.length - 20,
    side = new THREE.Vector3();
  let who = null;
  ctx.add(bird.group);
  bird.pose('fly');
  bird.setGlow(1);
  bird.group.scale.setScalar(SIZE);
  const beat = (out, t) => {
    const s = who?.s ?? 0,
      a = t * 0.16;
    // its own round, high in front of the great wheel
    out.set(WHEEL.x + Math.cos(a) * 60, WHEEL.y + 24 + Math.sin(a * 2) * 12, WHEEL.z + 130 + Math.sin(a) * 60);
    if (s <= meet) return out;
    // it comes in from behind, settles, breathes with the road, then draws ahead and up, and flies on to the wheel while you finish the lap
    const come = smooth(meet, meet + 160, s),
      go = smooth(leave, gone, s),
      leaving = smooth(gone, home, s);
    track.at(track.wrap(s + lerp(-20, BESIDE.ahead, come) + go * 90), f);
    const d = lerp(-42, BESIDE.d, come) + go * 9 + Math.sin(t * 0.7) * 1.4,
      h = lerp(26, BESIDE.h, come) + go * go * 75 + Math.sin(t * 1.1) * 0.9;
    side.copy(f.p).addScaledVector(f.r, d).addScaledVector(f.u, h);
    return out.lerpVectors(side, out, leaving);
  };
  bird.group.visible = false;
  ctx.update((dt, time, { cameras, player }) => {
    who = player;
    // between the loop and the roll it is behind everybody, a kilometre away; a small machine does without it until it comes alongside
    const far = player && (FRUGAL ? !(player.s > meet - 150 && player.s < (gone + home) / 2) : player.s > away[0] && player.s < away[1]);
    // when it comes back into the picture it is on its beat at once, not flying in from wherever it was left
    if (!far && !bird.group.visible) bird.flyTo(beat, { speed: 55 }).group.position.copy(beat(bird.group.position, time));
    bird.group.visible = !far;
    if (bird.group.visible) bird.update(dt, time, cameras?.[0]);
  });
  ctx.onDispose(() => bird.dispose());
  return bird;
}
