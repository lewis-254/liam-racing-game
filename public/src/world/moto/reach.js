// The big built things are only drawn while a camera is near them: nobody misses a power station a kilometre away. Small machines look less far.
import * as THREE from 'three';

const BIG = ['steam-pipes', 'steam arches', 'valves', 'power station', 'rim', 'start-gate', 'stunt camp', 'ledge camps', 'bridge towers'];

/** Wraps every big thing in the world in a group that is shown within `reach` metres of its edge. */
export function drawNear(ctx, reach) {
  const found = [],
    shells = [];
  ctx.world.group.traverse(o => {
    if (BIG.includes(o.name)) found.push(o);
  });
  for (const thing of found) {
    if (found.includes(thing.parent)) continue; // already inside one that is wrapped
    const shell = new THREE.Group();
    shell.name = thing.name;
    thing.parent.add(shell);
    shell.add(thing);
    shells.push({ shell, sphere: null, measured: 0 });
  }
  const box = new THREE.Box3();
  // some of them only take shape in their first frames, so each is measured when it has something to show, and once more a little later
  const measure = (s, time) => {
    s.shell.visible = true;
    box.setFromObject(s.shell);
    if (box.isEmpty()) return;
    s.sphere = box.getBoundingSphere(s.sphere || new THREE.Sphere());
    s.measured = s.measured ? Infinity : time + 3;
  };
  ctx.update((dt, time, { cameras }) => {
    if (!cameras?.length) return;
    for (const s of shells) {
      if (!s.sphere || time > s.measured) measure(s, time);
      if (s.sphere) s.shell.visible = cameras.some(c => c.position.distanceTo(s.sphere.center) < s.sphere.radius + reach);
    }
  });
}
