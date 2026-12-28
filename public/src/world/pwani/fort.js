// The fort: ochre walls on the point where the causeway comes ashore. In through one gate, across a sunny courtyard
// with old guns, palm-thatch shade and kangas on the walls, out through the other.
import * as B from '../props/structures.js';
import { prop, archPts, structMaterial } from '../props/signs.js';
import { makuti } from '../props/structures_coast.js';
import { live } from '../props/scenes.js';

export const IN = 7.95,
  OUT = 9.3;
const OCHRE = '#dc9a54',
  DARK = '#b5753a',
  SAND = '#efcb94',
  GATE = [26, 12.5],
  WALL = 23.4,
  BAY = 11;
const FAR = 900; // metres: beyond this the fort is a speck behind the palms, and is not drawn
const KANGAS = ['haraka', 'bahari', 'coral', 'machungwa', 'zambarau', 'nyota'];

/** Eleven metres of courtyard wall: two blind arches, a buttress, battlements. Faces +Z. */
const curtain = detail => k => {
  const H = 6.6,
    arches = [-2.6, 2.6].map(x => archPts(x, -0.2, 3.6, 4.6, 'pointed', detail ? 7 : 3));
  k.paint(OCHRE, { gloss: -1 }).wall(
    [
      [-BAY / 2, -3],
      [BAY / 2, -3],
      [BAY / 2, H],
      [-BAY / 2, H],
    ],
    arches,
    { deep: 0.7, bevel: detail ? 0.08 : 0 },
  );
  k.paint(DARK, { gloss: -1 });
  for (const x of [-2.6, 2.6]) k.box(4, 5, 0.1, { x, y: -0.4, z: -0.72 });
  k.paint(SAND, { gloss: -0.8 }).box(BAY, 0.34, 0.5, { y: H - 0.8, z: 0.1 });
  k.paint(OCHRE, { gloss: -1 })
    .block(1.3, H + 1.6, 1.3, { b: 0.1, x: -BAY / 2, y: -1.4, z: 0.2, taper: 0.82 })
    .box(BAY, 9, 3.4, { y: H - 9.02, z: -2.4 });
  for (let x = -BAY / 2 + 1.1; x < BAY / 2; x += 1.83)
    k.slab(
      [
        [-0.62, 0],
        [-0.62, 0.8],
        [0, 1.25],
        [0.62, 0.8],
        [0.62, 0],
      ],
      0.5,
      { x, y: H - 0.05, z: -0.25, bevel: detail ? 0.05 : 0 },
    );
};
const banner = id =>
  prop(
    [
      [
        k => {
          k.paint('#5d3a1f').cyl(0.07, 0.07, 3, { rz: Math.PI / 2, x: 1.5, y: 6.05, z: 0.75, seg: 6 });
          k.cloth('kanga:' + id, 2.6, 4.4, { rot: true, kind: 'hang', heavy: 0.7, y: 6, z: 0.75, seg: [6, 10] });
        },
        260,
      ],
    ],
    { material: structMaterial({ cloth: true }) },
  );

/** An old bronze gun on a wooden carriage, looking out to sea. */
function cannon(k) {
  k.paint('#4a2c18').block(1.1, 0.5, 2, { b: 0.06, y: 0.3 });
  for (const x of [-0.62, 0.62]) for (const z of [-0.6, 0.7]) k.paint('#2b1a10').cyl(0.32, 0.32, 0.16, { x, y: 0.32, z, rz: Math.PI / 2, seg: 12 });
  k.paint('#4d6b5c', { gloss: 0.55 }).cyl(0.2, 0.32, 2.9, { y: 1.05, z: 0.55, rx: Math.PI / 2 - 0.06, seg: 12 });
  k.torus(0.24, 0.07, { y: 1.12, z: 1.95, seg: 12, sides: 5 }).ball(0.2, { y: 0.98, z: -1 });
}

export async function fort(ctx, R) {
  const people = [],
    turned = (m, turn, x, y, z) => {
      const a = m.ry + turn,
        c = Math.cos(a),
        q = Math.sin(a);
      return { x: m.x + x * c + z * q, y: m.y + y, z: m.z - x * q + z * c, ry: a };
    };
  const gates = [],
    middle = R.across(ctx.track.sAt((IN + OUT) / 2));
  for (const [at, turn, wing, seed] of [
    [IN, 0, 30, 3],
    [OUT, Math.PI, 9, 5],
  ]) {
    const m = R.across(ctx.track.sAt(at)),
      f = B.fort({ wing, seed, gate: GATE, foot: 13 });
    gates.push(f.group);
    ctx.place(f.group, { x: m.x, y: m.y, z: m.z, ry: m.ry + turn });
    // people on the wall walk, waving at the cars coming in
    for (const side of [-1, 1])
      for (let i = 0; i < Math.min(10, wing); i++)
        people.push({ ...turned(m, turn, side * (32.5 + i * 1.7 + (i % 3) * 0.3), 9.6, -0.8), action: i % 3 ? 'wave' : 'cheer' });
    await ctx.step(0.3);
  }
  ctx.update((dt, t, { cameras }) => {
    const near = cameras.some(c => Math.hypot(c.position.x - middle.x, c.position.z - middle.z) < FAR);
    for (const g of gates) g.visible = near;
  });
  const yard = live(ctx, new B.Batch({ name: 'fort yard' })),
    wall = prop([
      [curtain(true), 150],
      [curtain(false), FAR],
    ]),
    cloths = KANGAS.map(banner);
  const gun = prop([[cannon, 200]]),
    pole = B.flagPole({ h: 7 }),
    shade = prop([
      [k => makuti(k, 7, 4.6, 2.5, 2), 90],
      [k => makuti(k, 7, 4.6, 2.5, 2, { lod: 1 }), 500],
    ]);
  const [s0, s1] = R.span(IN, OUT),
    centre = side => WALL - (side > 0 ? 12.6 : 12.6);
  for (const side of [-1, 1]) {
    for (let s = s0 + 17.5, i = 0; s < s1 - 14; s += BAY * (1 + side * 0.02), i++) {
      const p = R.stand(s, side, BAY, centre(side));
      yard.add(wall, { x: p.x, y: p.y, z: p.z, ry: p.ry });
      if (i % 2 === 0) yard.add(cloths[(i / 2 + (side > 0 ? 3 : 0)) % 6], { x: p.x, y: p.y, z: p.z, ry: p.ry });
    }
    for (let s = s0 + 26, i = 0; s < s1 - 20; s += 17, i++) {
      const p = R.stand(s, side, 2, i % 3 === 1 ? 6.4 : 5),
        kind = [gun, shade, pole][i % 3];
      yard.add(kind, { x: p.x, y: p.y - 0.45, z: p.z, ry: kind === gun ? p.ry + Math.PI : p.ry });
      if (kind === shade)
        for (let j = 0; j < 5; j++)
          people.push({ x: p.x + (j - 2) * 1.1 * Math.cos(p.ry), y: p.y - 0.45, z: p.z - (j - 2) * 1.1 * Math.sin(p.ry), ry: p.ry });
    }
  }
  people.push(
    ...R.people(IN + 0.25, OUT - 0.25, 1, { rows: 2, gap: 1.6, past: 0.8, seed: 4 }),
    ...R.people(IN + 0.3, OUT - 0.3, -1, { rows: 1, gap: 2.2, past: 0.8, seed: 5 }),
  );
  return people;
}
