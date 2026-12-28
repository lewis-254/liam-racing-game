// Thin coloured skins on the ground: soda dried on the gravel, sand blown over the asphalt, rings round a vent.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { rng } from '../../core/math.js';
import { unmirrored } from './where.js';

const CORNERS = { low: 13, medium: 18, high: 26 }; // of one blot
const TOGETHER = 9; // blots in one mesh, so that those out of sight are not drawn

/** A see-through skin from corners, colours with alpha, and triangles. It lies on the ground without fighting with it. */
export function stain(pos, col, ix, name, order) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 4));
  g.setIndex(ix);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const m = new Mesh(
    g,
    new MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      roughness: 0.55,
      side: DoubleSide,
      forceSinglePass: true, // see-through and two-sided would be drawn twice

      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  m.receiveShadow = true;
  m.renderOrder = order;
  m.name = name;
  return unmirrored(m);
}

/** Uneven blots scattered over a stretch of road. bands: [share of the radius, colour, alpha]; inner and outer: metres from the middle of the road. */
export function blots(ctx, { from, to, count, seed, bands, inner, outer, long, wide, name }) {
  const { track } = ctx,
    r = rng(seed),
    n = CORNERS[ctx.quality.tier] || CORNERS.high,
    c = new Color(),
    p = new Vector3();
  const start = track.sAt(from),
    len = track.wrap(track.sAt(to) - start);
  let pos = [],
    col = [],
    ix = [];
  const lay = () => {
    ctx.add(stain(pos, col, ix, name, 0));
    pos = [];
    col = [];
    ix = [];
  };
  for (let k = 0; k < count; k++) {
    const s = start + ((k + r()) / count) * len,
      d = r.sign() * r.range(inner, outer);
    const l = r.range(...long),
      w = Math.min(r.range(...wide), 16 - Math.abs(d)),
      ph = r() * 6,
      first = pos.length / 3;
    bands.forEach(([share, tone, alpha], i) => {
      c.set(tone);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2,
          e = share * (1 + 0.2 * Math.sin(a * 2 + ph) + 0.13 * Math.sin(a * 5 + ph) + 0.06 * Math.sin(a * 11));
        track.toWorld(track.wrap(s + Math.cos(a) * e * l), d + Math.sin(a) * e * w, 0.008, p);
        pos.push(p.x, p.y, p.z);
        col.push(c.r, c.g, c.b, alpha);
        if (!i) continue;
        const o = first + (i - 1) * n,
          q = (j + 1) % n;
        ix.push(o + j, o + n + j, o + q, o + q, o + n + j, o + n + q);
      }
    });
    if (k % TOGETHER === TOGETHER - 1) lay();
  }
  if (ix.length) lay();
}
