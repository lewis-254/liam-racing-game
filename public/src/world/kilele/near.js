// Things that need not be drawn from the other side of the mountain.
import * as THREE from 'three';

/** Adds an object to the world and shows it only while a camera is within reach metres of it. */
export function within(ctx, object, reach) {
  const middle = new THREE.Vector3().copy(object.position);
  if (object.geometry && !object.position.lengthSq()) {
    object.geometry.computeBoundingSphere();
    middle.copy(object.geometry.boundingSphere.center);
  }
  if (!object.parent) ctx.add(object);
  ctx.update((dt, t, { cameras }) => {
    let seen = false;
    for (const c of cameras) seen ||= c.position.distanceToSquared(middle) < reach * reach;
    object.visible = seen;
  });
  return object;
}

/** The same for something built in pieces (a ribbon): each piece is shown only from within reach metres. */
export function withinEach(ctx, group, reach) {
  const pieces = [];
  group.traverse(o => {
    if (o.isMesh) pieces.push(o);
  });
  for (const piece of pieces) within(ctx, piece, reach);
  return group;
}
