// What need not be drawn. The ford has a live mirror and the player's car carries a small reflection of its surroundings: both
// only need the big shapes (trees, elephants, the viaduct and the train). And the small things of a place are put away while the
// player is on the far side of the plain.
import * as THREE from 'three';
import { hideFromMirror, cameraOnly } from '../../render/env.js';
import { sightOf } from './tools.js';

const IN_MIRROR = /^(storm|herd:elephant|birds|railway|train|acacia|doumPalm|road)/;
const IN_CAR = /^(terrain|road|acacia|baobab|kopje|railway|train|hills|mountain|start-gate|water|cutting)/;

/** Things that belong to one place: put away when the camera is further off than sightOf(ctx). */
const LOCAL = /^(the start|start-gate|reserve gate|the crest jump|airstrip|runway|train straight|wires|village|fence|river|cutting)/;

/** Batches are built with the first picture, so this waits for the second one. */
export function thriftyMirrors(ctx) {
  const sight = sightOf(ctx),
    local = [],
    box = new THREE.Box3();
  let frame = 0;
  ctx.update((dt, time, { cameras }) => {
    frame++;
    if (frame === 2)
      for (const child of ctx.scene.children) {
        if (!IN_CAR.test(child.name)) {
          if (!IN_MIRROR.test(child.name)) cameraOnly(child);
        } else if (!IN_MIRROR.test(child.name)) hideFromMirror(child);
        if (LOCAL.test(child.name) && !box.setFromObject(child).isEmpty()) {
          local.push({ child, ball: box.getBoundingSphere(new THREE.Sphere()) });
        }
      }
    if (!cameras?.length || frame % 4) return;
    for (const { child, ball } of local) {
      let d = Infinity;
      for (const camera of cameras) d = Math.min(d, camera.position.distanceTo(ball.center));
      child.visible = d < ball.radius + sight;
    }
  });
}
