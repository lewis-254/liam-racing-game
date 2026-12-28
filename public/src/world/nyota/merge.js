// Several geometries with the same attributes made into one.
import * as THREE from 'three';
import { weld } from '../kit.js';

export function mergeGeometries(list) {
  const flat = list.map(g => (g.index ? g.toNonIndexed() : g)),
    out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const size = flat.reduce((sum, g) => sum + g.attributes[name].array.length, 0),
      array = new Float32Array(size);
    let at = 0;
    for (const g of flat) {
      array.set(g.attributes[name].array, at);
      at += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, 3));
  }
  for (const g of list) g.dispose();
  return weld(out);
}
