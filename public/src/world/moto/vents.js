// The four places where steam breaks through the road. The race makes them blow; here is the ground they have stained: soot, sulphur and a warm crack.
import { Kit, propMaterial } from '../kit.js';
import { LightPools } from '../props/structures.js';

const RINGS = [
  [3, 2.1, '#1c161d'],
  [2.1, 1.75, '#5a4526'],
  [1.75, 1.5, '#a5822e'],
  [1.5, 0.45, '#1c141a'],
  [0.45, 0, '#ff5a1c'],
];

export function vents(ctx, air) {
  const k = new Kit(),
    pools = [],
    o = ctx.beside(ctx.track.def.vents[0].at),
    n = 44;
  for (const vent of ctx.track.def.vents) {
    const s = ctx.track.sAt(vent.at),
      at = (a, r) => {
        const p = ctx.beside(0, { s: s + Math.sin(a) * r, d: vent.d + Math.cos(a) * r, h: 0.035 });
        return [p.x - o.x, p.y - o.y, p.z - o.z];
      };
    const ragged = (a, r) => r * (1 + 0.07 * Math.sin(a * 3 + vent.at) + 0.035 * Math.sin(a * 7));
    for (const [outer, inner, color] of RINGS) {
      k.paint(color, { glow: inner ? 0 : 1.2, jitter: 0.15 });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283,
          b = ((i + 1) / n) * 6.283;
        k.quad(at(a, ragged(a, inner)), at(a, ragged(a, outer)), at(b, ragged(b, outer)), at(b, ragged(b, inner)), { two: true });
      }
    }
    const p = ctx.beside(vent.at, { d: vent.d });
    pools.push({ x: p.x, y: p.y + 0.09, z: p.z, ry: p.ry, w: 6, l: 6, color: '#ff6a24', power: 0.12 });
    air.add('steam', { x: p.x, y: p.y + 0.1, z: p.z }, { up: 1.4, rate: 2.5, size: 0.9, spread: 0.5, reach: 110 });
  }
  const material = propMaterial({ rough: 0.95, wind: 0, transparent: true, opacity: 0.66 });
  material.polygonOffset = true;
  material.polygonOffsetFactor = material.polygonOffsetUnits = -4;
  const mesh = ctx.place(k.build(), { x: o.x, y: o.y, z: o.z, cast: false });
  mesh.material = material;
  ctx.add(new LightPools(pools).group);
}
