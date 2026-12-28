// Measuring along the road of Ziwa: where things stand, which way they look, and how deep the lake is there.
import * as THREE from 'three';
import { Track } from '../../track/track.js';

/** Height of the open lake. The road lies on it, give or take the tilt of its bends. */
export const LEVEL = -0.06;

/** The three stretches where the road runs through the lake, in control points. */
export const WET = [
  [2.5, 6],
  [10, 12],
  [17.2, 20.4],
];

const F = Track.frame();

/** A place beside the road: side 1 right, -1 left; past metres beyond the wall. ry turns its front (+Z) to the road; turn adds to that. */
export function beside(ctx, at, side, past, { h = 0, turn = 0, s = 1, afloat = false } = {}) {
  const f = ctx.track.at(ctx.track.sAt(at), F);
  const d = side * ((side > 0 ? f.wr : f.wl) + past);
  const flat = Math.hypot(f.r.x, f.r.z) || 1;
  const x = f.p.x + (f.r.x / flat) * d,
    z = f.p.z + (f.r.z / flat) * d;
  const y = afloat ? LEVEL : ctx.world.terrain ? ctx.world.terrain.heightAt(x, z) : f.p.y;
  return { x, y: y + h, z, ry: Math.atan2(-side * f.r.x, -side * f.r.z) + turn, s };
}

/** Yaw of something that hangs across the road, seen square on by the driver, and the height of the road there. */
export function across(ctx, at, h = 0) {
  const f = ctx.track.at(ctx.track.sAt(at), F);
  return { x: f.p.x, y: f.p.y + h, z: f.p.z, ry: Math.atan2(-f.t.x, -f.t.z), wl: f.wl, wr: f.wr };
}

/** Everything every `gap` metres along both walls (or one side) from one control point to another. */
export function along(ctx, from, to, gap, past, visit, sides = [-1, 1]) {
  const { track } = ctx,
    a = track.sAt(from),
    len = track.wrap(track.sAt(to) - a),
    n = Math.floor(len / gap);
  for (let i = 0; i <= n; i++) {
    const f = track.at(track.wrap(a + i * gap), F);
    for (const side of sides) {
      const d = side * ((side > 0 ? f.wr : f.wl) + past);
      const p = new THREE.Vector3().copy(f.p).addScaledVector(f.r, d);
      visit({ x: p.x, y: p.y, z: p.z, ry: Math.atan2(-side * f.r.x, -side * f.r.z), side, i, k: i / Math.max(1, n) });
    }
  }
}

/** Adds something that lives (a herd, birds): it is given time to move in, every frame. For Batches use live() from props/scenes.js. */
export function alive(ctx, creature) {
  ctx.add(creature.group);
  ctx.update((dt, time, { cameras }) => creature.update(dt, time, cameras));
  ctx.onDispose(() => creature.dispose());
  return creature;
}

/** Leaves something out of the mirror in the lake: things too flat, too small or too far to be missed there. */
export function unmirrored(object) {
  object.traverse(o => o.layers.set(3));
  return object;
}

/** Metres from a place to the nearest camera. In the flyover before a race that is not where the player is. */
export function distance(cameras, x, z) {
  let near = Infinity;
  for (const { position } of cameras) near = Math.min(near, Math.hypot(position.x - x, position.z - z));
  return near;
}

/** Shows something only while a camera is within reach of it: beyond that the haze has taken it anyway. */
export function within(ctx, object, reach, at = object.position) {
  const { x, z } = at;
  ctx.update((dt, time, { cameras }) => {
    object.visible = distance(cameras, x, z) < reach;
  });
  return object;
}
