// Feathers of light, as long as a car. Some float about the road, some stand in rows.
import * as THREE from 'three';
import { propMaterial } from '../kit.js';

// across a feather, from edge to edge: the shaft in the middle has its own columns so that its colour stops short
const ACROSS = [-1, -0.16, -0.1, 0, 0.1, 0.16, 1],
  SHAFT = 0.12;
const TINTS = { gold: ['#ff8a3c', '#ffc83d', '#fff0c4'], rose: ['#8a4bff', '#ff7ea8', '#ffe0d0'] };

/** One feather, lying along +Y from its quill at 0 to its tip at 1. */
export function feather(tint = 'gold') {
  const [low, mid, high] = TINTS[tint].map(c => new THREE.Color(c)),
    rows = 24,
    pos = [],
    nor = [],
    col = [],
    fx = [],
    ix = [],
    c = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      wide = t < 0.12 ? 0.012 : 0.155 * Math.pow(Math.sin(Math.PI * Math.min(1, (t - 0.1) / 0.92)), 0.6),
      bend = 0.22 * t * t;
    for (const v of ACROSS) {
      const notch = Math.abs(v) === 1 && i % 2 ? 0.78 : 1; // the barbs: a saw-toothed edge
      pos.push(v * wide * notch + 0.06 * Math.sin(t * 3), t - Math.abs(v) * 0.07, bend + Math.abs(v) * 0.035);
      nor.push(0, 0, 1);
      // the vane keeps its colour from quill to tip; only the shaft is pale
      c.copy(low).lerp(mid, Math.min(1, t * 1.5));
      if (Math.abs(v) < SHAFT) c.copy(high);
      col.push(c.r, c.g, c.b);
      fx.push(Math.abs(v) < SHAFT ? 2 : 0.45, t * 0.5, 0, 0); // the shaft shines, the vane glows quietly
    }
  }
  const n = ACROSS.length;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  const g = new THREE.BufferGeometry();
  const parts = [
    ['position', pos, 3],
    ['normal', nor, 3],
    ['color', col, 3],
    ['aFx', fx, 4],
  ];
  for (const [name, array, size] of parts) g.setAttribute(name, new THREE.Float32BufferAttribute(array, size));
  g.setIndex(ix);
  return { lods: [{ geometry: g }], height: 1, radius: 0.5, material: propMaterial({ double: true, rough: 0.6 }) };
}
