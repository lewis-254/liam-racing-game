// The wet road shows the city a second time, and shadows draw it once more. These leave out what nobody would miss.
import { hideFromMirror } from '../../render/stage.js';
import { quality } from '../../core/quality.js';

/** Detail is given up nearer to the eye on slower machines. */
export const REACH = { low: 0.38, medium: 0.54 }[quality.tier] ?? 1;

/** On the middle tier the puddles show the towers, the signs and the cars, but not every small thing. */
export const RICH_PUDDLES = quality.tier !== 'medium';

/** Moonlight shadows of whole buildings are lost in the lamplight: do not draw them. */
export function noShadow(object) {
  object.traverse(o => {
    o.castShadow = false;
  });
  return object;
}

/** Things that lie below the road, or behind the wall as the puddles see it. */
export function notInPuddles(object) {
  hideFromMirror(object);
  return object;
}

/** A crowd that is drawn in full only from close by, and on the middle tier not a second time in the puddles. */
export function sparing(crowd, near = 8, mid = 22, reach = 150) {
  crowd.dist = [near * REACH, mid * REACH, reach * Math.sqrt(REACH)];
  noShadow(crowd.group);
  if (!RICH_PUDDLES) hideFromMirror(crowd.group);
  return crowd;
}

/** Batches make their meshes at the first update: call this once they have been built. */
export function plain(batch, { reach = 1, mirror = true } = {}) {
  batch.cast = false;
  batch.reach = reach * REACH;
  if (!mirror) batch.layer = 1;
  batch.dirty = true;
  return batch;
}

/** A heavy thing that is drawn only while a camera is within `reach` metres of it. It shows for the first frames, so that its materials are ready before the race. */
export function onlyNear(ctx, object, at, reach) {
  let warming = 40;
  ctx.update((dt, time, info) => {
    const close = info?.cameras?.some(camera => Math.hypot(camera.position.x - at.x, camera.position.z - at.z) < reach) ?? true;
    object.visible = warming-- > 0 || close;
  });
  return object;
}
